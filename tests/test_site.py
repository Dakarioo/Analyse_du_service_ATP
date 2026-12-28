"""Vérifie que le site dit la même chose que les données et que le notebook.

    python -m unittest discover tests
"""

import json
import re
import sys
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
sys.path.insert(0, str(ROOT / "scripts"))

import export_results  # noqa: E402

RESULTS = json.loads((SITE / "data" / "results.json").read_text(encoding="utf-8"))
MATCHES = json.loads((SITE / "data" / "matches.json").read_text(encoding="utf-8"))
NOTEBOOK = json.loads((ROOT / "notebooks" / "analyse_atp.ipynb").read_text(encoding="utf-8"))

VOID = {"meta", "link", "input", "br", "img", "path"}
EMOJI = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F]")


def notebook_output(marker):
    """Texte produit par la cellule de code dont le source contient `marker`."""
    for cell in NOTEBOOK["cells"]:
        if cell["cell_type"] == "code" and marker in "".join(cell["source"]):
            return "\n".join("".join(out.get("text") or out.get("data", {}).get("text/plain", []))
                             for out in cell["outputs"])
    raise AssertionError(f"Cellule introuvable : {marker}")


def numbers_after(label, output):
    """Nombres affichés à droite de chaque ligne contenant `label`."""
    return [[float(n) for n in re.findall(r"-?\d+\.\d+", line.split(label, 1)[1])]
            for line in output.splitlines() if label in line]


class Page(HTMLParser):
    """Relève les valeurs balisées, les identifiants, les liens et les titres de la page."""

    def __init__(self, source):
        super().__init__()
        self.values, self.ids, self.links, self.assets, self.headings = [], [], [], [], []
        self._open = []
        self.feed(source)

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        if tag == "a":
            self.links.append(attrs.get("href", ""))
        if tag in ("script", "link", "img"):
            self.assets.append(attrs.get("src") or attrs.get("href"))
        if re.fullmatch("h[1-6]", tag):
            self.headings.append(int(tag[1]))
        if tag not in VOID:
            self._open.append((tag, attrs, []))

    def handle_data(self, data):
        for _, attrs, text in self._open:
            if "data-v" in attrs:
                text.append(data)

    def handle_endtag(self, tag):
        while self._open:
            name, attrs, text = self._open.pop()
            if "data-v" in attrs:
                self.values.append((attrs["data-v"], attrs.get("data-arrondi"), "".join(text)))
            if name == tag:
                break


HTML = (SITE / "index.html").read_text(encoding="utf-8")
PAGE = Page(HTML)


def lookup(path):
    node = RESULTS
    for key in path.split("."):
        node = node[int(key)] if isinstance(node, list) else node[key]
    return node


class ResultsMatchData(unittest.TestCase):
    def test_exported_files_are_up_to_date(self):
        results, matches = export_results.build_results()
        self.assertEqual(RESULTS, json.loads(json.dumps(results)))
        self.assertEqual(MATCHES, json.loads(json.dumps(matches)))

    def test_match_list_agrees_with_the_totals(self):
        self.assertEqual(len(MATCHES["rows"]), RESULTS["matches"]["kept"])
        self.assertEqual(sum(row[5] for row in MATCHES["rows"]), RESULTS["score"]["right"])

    def test_the_two_groups_cover_every_comparable_match(self):
        for name, r in RESULTS["indicators"].items():
            self.assertEqual(r["better_count"] + r["not_better_count"], r["comparable"], name)
            self.assertAlmostEqual(r["better"] + r["not_better"], 100, places=6, msg=name)


class ResultsMatchNotebook(unittest.TestCase):
    LABELS = {"ace_rate": "Taux d'aces", "df_rate": "Taux de doubles fautes", "first_serve_in": "% 1res balles",
              "first_serve_win": "% pts gagnés 1re balle", "second_serve_win": "% pts gagnés 2e balle",
              "bp_saved_rate": "% balles de break sauvées"}

    def test_cleaning(self):
        output = notebook_output("n_start = len(df)")
        matches = RESULTS["matches"]
        self.assertIn(f": {matches['without_stats']}\n", output)
        self.assertIn(f": {matches['incomplete']}\n", output)
        self.assertIn(f": {matches['kept']} sur {matches['total']} ({matches['kept_share']}%)", output)

    def test_winner_and_loser_means(self):
        output = notebook_output('"Vainqueur meilleur (% des matchs)": 100')
        for name, label in self.LABELS.items():
            r = RESULTS["indicators"][name]
            means, better = numbers_after(label, output)
            self.assertEqual(means + better, [r["winner"], r["loser"], r["gap"], r["better"]], label)

    def test_surfaces(self):
        output = notebook_output("KEY_INDICATORS = [")
        for name in ("ace_rate", "first_serve_win", "second_serve_win", "bp_saved_rate"):
            means, better = [], []
            for line in numbers_after(self.LABELS[name], output):
                (means if len(line) == 2 else better).append(line)
            for i, surface in enumerate(export_results.SURFACES):
                r = RESULTS["indicators"][name]["by_surface"][surface]
                self.assertEqual(means[i], [r["winner"], r["loser"]], (name, surface))
        gaps = [[float(n) for n in line.split()[1:]] for line in output.split("Vainqueur meilleur (%)")[1].splitlines()
                if re.match(r"\d+ ", line)]
        expected = [[RESULTS["indicators"][n]["by_surface"][s][k] for k in ("gap", "better")]
                    for s in export_results.SURFACES
                    for n in ("ace_rate", "first_serve_win", "second_serve_win", "bp_saved_rate")]
        self.assertEqual(gaps, expected)

    def test_score(self):
        output = notebook_output("accuracy = df_service")
        score, upsets = RESULTS["score"], RESULTS["upsets"]
        self.assertIn(f"Accuracy du Serve Score : {score['accuracy']}%", output)
        for surface, value in score["by_surface"].items():
            self.assertEqual(numbers_after(surface, output), [[value]])
        self.assertIn(f"{upsets['upset']['score_accuracy']:.3f}", output)
        self.assertIn(f"{upsets['favourite']['score_accuracy']:.3f}", output)
        self.assertIn(f"{score['serve_points_won_accuracy']}%", notebook_output("w_spw ="))

    def test_upsets(self):
        upsets = RESULTS["upsets"]
        output = notebook_output('df_rank["upset"] =')
        self.assertIn(f": {upsets['ranked_matches']}\n", output)
        self.assertIn(f"{upsets['upset']['matches']} ({upsets['share']}%)", output)
        table = notebook_output("upset_cols =")
        for side, label in (("winner", "Vainqueur"), ("loser", "Perdant")):
            self.assertEqual(numbers_after(f"{label} - % pts gagnés 1re balle", table),
                             [[upsets["favourite"][side], upsets["upset"][side]]])

    def test_height(self):
        height = RESULTS["height"]
        output = notebook_output("bands = pd.cut")
        self.assertIn(f"r = {height['r']}", output)
        self.assertIn(f"soit +{height['points_per_10cm']} pts pour 10 cm", output)
        bands = re.findall(r"(\d+)\s+(0\.\d{3})", output)
        self.assertEqual([(int(n), round(100 * float(v), 1)) for n, v in bands],
                         [(b["players"], b["ace_rate"]) for b in height["bands"].values()])
        self.assertIn(f": {height['players']}\n", notebook_output("height_df = player_stats"))


class PageMatchesResults(unittest.TestCase):
    def test_every_marked_number(self):
        self.assertGreater(len(PAGE.values), 80)
        for path, rounding, text in PAGE.values:
            shown = float(re.sub(r"[\s+%]", "", text).replace("−", "-").replace(",", "."))
            expected = lookup(path)
            with self.subTest(path=path, text=text):
                if rounding == "bas":
                    self.assertEqual(shown, int(expected))
                elif rounding == "proche":
                    self.assertAlmostEqual(shown, expected, delta=0.5)
                else:
                    self.assertEqual(shown, expected)

    def test_main_visual(self):
        """Les deux segments de la barre ont la largeur des parts qu'ils affichent."""
        r = RESULTS["indicators"]["first_serve_win"]
        self.assertIn(f'id="segment-oui" class="oui" width="{r["better"]}%"', HTML)
        self.assertIn(f'id="segment-non" class="non" x="{r["better"]}%" width="{r["not_better"]}%"', HTML)
        labels = [float(n.replace(",", ".")) for n in re.findall(r'<text id="texte-[^>]+>(\d+,\d)', HTML)]
        self.assertEqual(labels, [r["better"], r["not_better"]])

    def test_readme_table(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        labels = {"Points gagnés sur 1re balle": "first_serve_win", "Points gagnés sur 2e balle": "second_serve_win",
                  "Balles de break sauvées": "bp_saved_rate", "Taux d'aces": "ace_rate",
                  "Taux de doubles fautes": "df_rate", "1res balles réussies": "first_serve_in"}
        for label, name in labels.items():
            row = re.search(rf"^\| {re.escape(label)} \|(.+)$", readme, re.M).group(1)
            shown = [float(n.replace(",", ".")) for n in re.findall(r"\d+,\d+", row)]
            self.assertEqual(shown, [RESULTS["indicators"][name][k] for k in ("winner", "loser", "better")], label)

    def test_no_unmarked_decimal(self):
        """Un nombre décimal ajouté à la main dans la page doit être relié aux résultats."""
        body = HTML.split("<body>")[1]
        body = re.sub(r'<(\w+)[^>]*data-v="[^"]*"[^>]*>[^<]*</\1>', "", body)
        body = re.sub(r"<svg role=.*?</svg>", "", body, flags=re.S)  # vérifié par test_main_visual
        text = re.sub(r"<[^>]+>", "", body)
        weights = {"0,4", "0,3", "0,2", "0,1"}  # poids du Serve Score et effet de la disqualification
        self.assertEqual(set(re.findall(r"\d+,\d+", text)) - weights, set())

    def test_ranking_is_the_same_on_every_surface(self):
        """« Les quatre premiers indicateurs se classent dans le même ordre »."""
        top = export_results.INDICATORS[:4]
        for surface in export_results.SURFACES:
            ranked = sorted(RESULTS["indicators"], reverse=True,
                            key=lambda n: RESULTS["indicators"][n]["by_surface"][surface]["better"])
            self.assertEqual(ranked[:4], top, surface)

    def test_score_weights(self):
        shown = [float(w.replace(",", ".")) for w in re.findall(r"(\d,\d)\s×", HTML)]
        self.assertEqual(shown, [abs(w) for w in export_results.WEIGHTS.values()])


class PageStructure(unittest.TestCase):
    def test_links_and_assets(self):
        self.assertEqual(len(PAGE.ids), len(set(PAGE.ids)))
        for link in PAGE.links:
            if link.startswith("#"):
                self.assertIn(link[1:], PAGE.ids)
            else:
                self.assertTrue(link.startswith("https://"), link)
        css = (SITE / "style.css").read_text(encoding="utf-8")
        assets = [a for a in PAGE.assets if not a.startswith("https://")] + re.findall(r'url\("([^"]+)"\)', css)
        for asset in assets + ["images/partage.png"]:
            self.assertFalse(asset.startswith("/"), f"Chemin absolu : {asset}")
            self.assertTrue((SITE / asset).is_file(), asset)

    def test_headings(self):
        self.assertEqual(PAGE.headings.count(1), 1)
        for previous, current in zip(PAGE.headings, PAGE.headings[1:]):
            self.assertLessEqual(current - previous, 1)

    def test_readme_images_and_links(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        for target in re.findall(r"\]\((?!https?://|#)([^)]+)\)", readme):
            self.assertTrue((ROOT / target).exists(), target)

    def test_author_name(self):
        """Le nom s'écrit avec deux tirets, partout."""
        name = "Antonin CAVORY--DUPUIS"
        self.assertIn(f'<meta name="author" content="{name}">', HTML)
        self.assertIn(f'<h3 class="nom-auteur">{name}</h3>', HTML)
        self.assertIn(name, HTML.split("<footer")[1])
        for path in [ROOT / "README.md", SITE / "index.html", *ROOT.glob("docs/*.md")]:
            text = path.read_text(encoding="utf-8")
            self.assertIn(name, text, path.name)
            self.assertEqual(len(re.findall("cavory", text, re.I)), text.count(name), path.name)

    def test_no_emoji(self):
        files = [ROOT / "README.md", ROOT / "notebooks" / "analyse_atp.ipynb", *ROOT.glob("docs/*.md"),
                 *(p for p in SITE.rglob("*") if p.suffix in {".html", ".css", ".js", ".json", ".svg"})]
        for path in files:
            self.assertIsNone(EMOJI.search(path.read_text(encoding="utf-8")), path.name)


if __name__ == "__main__":
    unittest.main()
