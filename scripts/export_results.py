"""Calcule les résultats affichés sur le site à partir des CSV du dépôt.

Les filtres, les indicateurs et le Serve Score sont ceux du notebook `notebooks/analyse_atp.ipynb`.
Les tests vérifient que les valeurs exportées sont égales à celles que le notebook affiche.

    python scripts/export_results.py            écrit site/data/*.json
    python scripts/export_results.py --check    échoue si les fichiers publiés ne sont pas à jour
"""

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
OUTPUT_DIR = ROOT / "site" / "data"

SERVE_STATS = ["ace", "df", "svpt", "1stIn", "1stWon", "2ndWon", "bpSaved", "bpFaced"]
SERVE_COLS = [f"{side}_{stat}" for side in ("w", "l") for stat in SERVE_STATS]
SURFACES = ["Grass", "Hard", "Clay"]
INDICATORS = ["first_serve_win", "second_serve_win", "bp_saved_rate", "ace_rate", "df_rate", "first_serve_in"]
WEIGHTS = {"first_serve_win": 0.4, "second_serve_win": 0.3, "ace_rate": 0.2, "df_rate": -0.1}
HEIGHT_BANDS = {"180 et moins": (0, 180), "181 à 185": (180, 185), "186 à 190": (185, 190),
                "191 à 195": (190, 195), "plus de 195": (195, 250)}
MIN_MATCHES = 10


def pct(value, digits=1):
    """Part (0 à 1) convertie en pourcentage arrondi, comme dans les tableaux du notebook."""
    return round(100 * float(value), digits)


def load_matches():
    """Applique le nettoyage du notebook et renvoie (matchs bruts, matchs conservés, effectifs)."""
    raw = pd.read_csv(DATA_DIR / "atp_matches_2023.csv")
    has_stats = raw[SERVE_COLS].notna().all(axis=1)
    incomplete = raw["score"].str.contains("RET|W/O|DEF", na=False)
    clean = raw[has_stats & ~incomplete]
    clean = clean[clean["surface"].isin(SURFACES)]
    clean = clean[(clean["w_svpt"] > 0) & (clean["l_svpt"] > 0)].reset_index(drop=True)
    counts = {
        "total": len(raw),
        "without_stats": int((~has_stats).sum()),
        "without_stats_davis_cup": int((~has_stats & (raw["tourney_level"] == "D")).sum()),
        "incomplete": int((has_stats & incomplete).sum()),
        "kept": len(clean),
        "kept_share": pct(len(clean) / len(raw)),
        "by_surface": {s: int((clean["surface"] == s).sum()) for s in SURFACES},
    }
    return raw, clean, counts


def add_indicators(df):
    """Six taux par joueur et par match. Aucune balle de break concédée : taux vide, pas zéro."""
    df = df.copy()
    for side in ("w", "l"):
        svpt, first_in = df[f"{side}_svpt"], df[f"{side}_1stIn"]
        df[f"{side}_ace_rate"] = df[f"{side}_ace"] / svpt
        df[f"{side}_df_rate"] = df[f"{side}_df"] / svpt
        df[f"{side}_first_serve_in"] = first_in / svpt
        df[f"{side}_first_serve_win"] = df[f"{side}_1stWon"] / first_in
        df[f"{side}_second_serve_win"] = df[f"{side}_2ndWon"] / (svpt - first_in)
        df[f"{side}_bp_saved_rate"] = df[f"{side}_bpSaved"] / df[f"{side}_bpFaced"].replace(0, np.nan)
        df[f"{side}_serve_won"] = (df[f"{side}_1stWon"] + df[f"{side}_2ndWon"]) / svpt
    return df


def winner_is_better(df, indicator):
    """1 si le vainqueur fait strictement mieux, 0 sinon, NaN si la comparaison est impossible."""
    winner, loser = df[f"w_{indicator}"], df[f"l_{indicator}"]
    better = winner < loser if indicator == "df_rate" else winner > loser
    return better.astype(float).where(winner.notna() & loser.notna())


def compare(df, indicator):
    winner, loser = df[f"w_{indicator}"], df[f"l_{indicator}"]
    better = winner_is_better(df, indicator)
    return {
        "winner": pct(winner.mean()),
        "loser": pct(loser.mean()),
        "gap": pct(winner.mean() - loser.mean()),
        "better": pct(better.mean()),
        "better_count": int(better.sum()),
        "comparable": int(better.notna().sum()),
    }


def add_serve_score(df):
    """Somme pondérée de z-scores, standardisés sur les vainqueurs et les perdants réunis."""
    df = df.copy()
    df["w_score"], df["l_score"] = 0.0, 0.0
    for indicator, weight in WEIGHTS.items():
        values = pd.concat([df[f"w_{indicator}"], df[f"l_{indicator}"]])
        for side in ("w", "l"):
            df[f"{side}_score"] += weight * (df[f"{side}_{indicator}"] - values.mean()) / values.std()
    df["score_right"] = df["w_score"] > df["l_score"]
    return df


def surface_level(df, surface):
    """Niveau moyen du service sur une surface, vainqueurs et perdants confondus."""
    sub = df[df["surface"] == surface]
    breaks = sum((sub[f"{s}_bpFaced"] - sub[f"{s}_bpSaved"]).sum() for s in ("w", "l"))
    games = sum(sub[f"{s}_SvGms"].sum() for s in ("w", "l"))
    return {
        "ace_rate": pct((sub["w_ace_rate"].mean() + sub["l_ace_rate"].mean()) / 2),
        "first_serve_win": pct((sub["w_first_serve_win"].mean() + sub["l_first_serve_win"].mean()) / 2),
        "service_games_held": pct(1 - breaks / games),
    }


def upset_results(df):
    """Victoires du favori et victoires du moins bien classé, quand les deux classements existent."""
    ranked = df.dropna(subset=["winner_rank", "loser_rank"])
    upset = ranked["winner_rank"] > ranked["loser_rank"]

    def group(sub):
        winner, loser = sub["w_first_serve_win"].mean(), sub["l_first_serve_win"].mean()
        return {"matches": len(sub), "winner": pct(winner), "loser": pct(loser),
                "gap": pct(winner - loser), "score_accuracy": pct(sub["score_right"].mean())}

    return {"ranked_matches": len(ranked), "share": pct(upset.mean()),
            "favourite": group(ranked[~upset]), "upset": group(ranked[upset])}


def height_results(df):
    """Taux d'aces sur la période, par joueur, croisé avec la taille."""
    players = pd.read_csv(DATA_DIR / "atp_players.csv", low_memory=False).set_index("player_id")
    long = pd.concat([
        df[["winner_id", "w_ace", "w_svpt"]].set_axis(["player_id", "ace", "svpt"], axis=1),
        df[["loser_id", "l_ace", "l_svpt"]].set_axis(["player_id", "ace", "svpt"], axis=1),
    ])
    stats = long.groupby("player_id").agg(matches=("ace", "size"), ace=("ace", "sum"), svpt=("svpt", "sum"))
    stats["ace_rate"] = stats["ace"] / stats["svpt"]
    stats = stats.join(players[["name_first", "name_last", "height"]])
    kept = stats[(stats["matches"] >= MIN_MATCHES) & stats["height"].notna()].sort_values(["height", "ace_rate"])
    slope, intercept = np.polyfit(kept["height"], kept["ace_rate"], 1)

    bands = {}
    for label, (low, high) in HEIGHT_BANDS.items():
        sub = kept[(kept["height"] > low) & (kept["height"] <= high)]
        bands[label] = {"players": len(sub), "ace_rate": pct(sub["ace_rate"].mean())}
    return {
        "players": len(kept),
        "r": round(float(kept["height"].corr(kept["ace_rate"])), 2),
        "points_per_10cm": round(1000 * float(slope), 1),
        "trend": [[int(h), pct(slope * h + intercept, 2)] for h in (kept["height"].min(), kept["height"].max())],
        "bands": bands,
        "points": [[f"{p.name_first} {p.name_last}", int(p.height), pct(p.ace_rate), int(p.matches)]
                   for p in kept.itertuples()],
    }


def build_results():
    raw, clean, counts = load_matches()
    df = add_serve_score(add_indicators(clean))
    results = {
        "period": {"first_tournament": str(raw["tourney_date"].min()),
                   "last_tournament": str(raw["tourney_date"].max()),
                   # Matchs du fichier selon le mois de début du tournoi, de janvier à décembre.
                   "matches_by_month": [int((raw["tourney_date"] // 100 % 100 == m).sum()) for m in range(1, 13)]},
        "matches": counts,
        "players": int(pd.concat([df["winner_id"], df["loser_id"]]).nunique()),
        "no_break_point_faced": {"winners": int(df["w_bp_saved_rate"].isna().sum()),
                                 "winners_share": pct(df["w_bp_saved_rate"].isna().mean()),
                                 "losers": int(df["l_bp_saved_rate"].isna().sum())},
        "indicators": {
            name: compare(df, name) | {"by_surface": {s: compare(df[df["surface"] == s], name) for s in SURFACES}}
            for name in INDICATORS
        },
        "surface_level": {s: surface_level(df, s) for s in SURFACES},
        "score": {
            "accuracy": pct(df["score_right"].mean()),
            "right": int(df["score_right"].sum()),
            "wrong": int((~df["score_right"]).sum()),
            "by_surface": {s: pct(df.loc[df["surface"] == s, "score_right"].mean()) for s in SURFACES},
            "serve_points_won_accuracy": pct((df["w_serve_won"] > df["l_serve_won"]).mean()),
        },
        "upsets": upset_results(df),
        "height": height_results(df),
    }
    return results, build_match_list(df)


def build_match_list(df):
    """Un enregistrement compact par match, pour les graphiques où chaque point est un match."""
    names = pd.concat([df["winner_name"], df["loser_name"]]).unique().tolist()
    tournaments = df["tourney_name"].unique().tolist()
    name_index = {n: i for i, n in enumerate(names)}
    tournament_index = {t: i for i, t in enumerate(tournaments)}
    better = {name: winner_is_better(df, name) for name in INDICATORS}

    rows = []
    for i, m in df.iterrows():
        # Un caractère par indicateur : 1 vainqueur meilleur, 0 sinon, x comparaison impossible.
        flags = "".join("x" if np.isnan(better[n][i]) else str(int(better[n][i])) for n in INDICATORS)
        values = [None if np.isnan(m[f"{side}_{n}"]) else pct(m[f"{side}_{n}"])
                  for n in INDICATORS for side in ("w", "l")]
        rows.append([tournament_index[m["tourney_name"]], name_index[m["winner_name"]], name_index[m["loser_name"]],
                     flags, values, round(float(m["w_score"]), 2) + 0.0,
                     round(float(m["l_score"]), 2) + 0.0, int(m["score_right"])])
    return {"indicators": INDICATORS, "tournaments": tournaments, "players": names, "rows": rows}


def serialise(results, matches):
    return {
        "results.json": json.dumps(results, ensure_ascii=False, indent=2) + "\n",
        "matches.json": json.dumps(matches, ensure_ascii=False, separators=(",", ":")) + "\n",
    }


def main():
    parser = argparse.ArgumentParser(description="Exporte les résultats affichés sur le site.")
    parser.add_argument("--check", action="store_true", help="compare sans écrire")
    args = parser.parse_args()

    outdated = []
    for name, content in serialise(*build_results()).items():
        path = OUTPUT_DIR / name
        if args.check:
            if not path.exists() or json.loads(path.read_text(encoding="utf-8")) != json.loads(content):
                outdated.append(name)
        else:
            OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8", newline="\n")
            print(f"{path.relative_to(ROOT).as_posix()} : {len(content) / 1024:.0f} Ko")
    if outdated:
        sys.exit(f"Fichiers à régénérer avec scripts/export_results.py : {', '.join(outdated)}")
    if args.check:
        print("Les résultats publiés correspondent aux données.")


if __name__ == "__main__":
    main()
