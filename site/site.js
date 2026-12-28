"use strict";

// Graphiques du site. Toutes les valeurs viennent de data/results.json et data/matches.json,
// produits par scripts/export_results.py. Rien n’est calculé ni estimé ici.

const css = getComputedStyle(document.documentElement);
const color = (name) => css.getPropertyValue(`--${name}`).trim();
const FONT = "Archivo, Arial, sans-serif";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const LABELS = {
  first_serve_win: "Points gagnés sur 1re balle",
  second_serve_win: "Points gagnés sur 2e balle",
  bp_saved_rate: "Balles de break sauvées",
  ace_rate: "Taux d’aces",
  df_rate: "Taux de doubles fautes",
  first_serve_in: "1res balles réussies",
};
const SURFACES = [["Grass", "Gazon", "gazon"], ["Hard", "Dur", "dur"], ["Clay", "Terre battue", "terre"]];
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/* Nombres à la française, avec des espaces insécables présentes dans les polices du site */
function num(value, digits = 0) {
  return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(value).replace(/\u202f/g, "\u00a0").replace("-", "\u2212");
}
const pct = (value) => `${num(value, 1)}\u00a0%`;
const signed = (value) => (value > 0 ? "+" : "") + num(value, 1);

/* Éléments SVG */
function svg(name, attributes = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}
const text = (x, y, content, attributes = {}) => svg("text", { x, y, ...attributes }, content);
const line = (x1, y1, x2, y2, stroke, width = 1, more = {}) =>
  svg("line", { x1, y1, x2, y2, stroke, "stroke-width": width, ...more });

/* Infobulle unique : elle suit le pointeur, et sert aussi à la navigation au clavier */
const tooltip = document.createElement("div");
tooltip.className = "bulle";
tooltip.setAttribute("role", "status");

function showTooltip(x, y, title, ...lines) {
  const strong = document.createElement("strong");
  strong.textContent = title;
  tooltip.replaceChildren(strong, ...lines.map((content) => {
    const span = document.createElement("span");
    span.textContent = content;
    return span;
  }));
  tooltip.classList.add("visible");
  const { width, height } = tooltip.getBoundingClientRect();
  const left = Math.min(Math.max(12, x - width / 2), innerWidth - width - 12);
  const top = y - height - 14 > 8 ? y - height - 14 : y + 18;
  tooltip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
}
const hideTooltip = () => tooltip.classList.remove("visible");

/* Rend un nuage de points lisible au survol, au toucher et aux flèches du clavier.
   chart = { count, position(i) -> [x, y] | null, describe(i) -> [titre, ...lignes], mark(i) } */
function explorable(node, getChart) {
  let current = -1;

  function select(index) {
    const chart = getChart();
    current = index;
    chart.mark(index);
    if (index < 0) return hideTooltip();
    const [x, y] = chart.position(index);
    const box = node.getBoundingClientRect();
    showTooltip(box.left + x, box.top + y, ...chart.describe(index));
  }

  function nearest(event) {
    const chart = getChart();
    const box = node.getBoundingClientRect();
    const px = event.clientX - box.left, py = event.clientY - box.top;
    let best = -1, bestDistance = 24 ** 2;
    for (let i = 0; i < chart.count; i++) {
      const point = chart.position(i);
      if (!point) continue;
      const distance = (point[0] - px) ** 2 + (point[1] - py) ** 2;
      if (distance < bestDistance) { bestDistance = distance; best = i; }
    }
    return best;
  }

  node.addEventListener("pointermove", (event) => {
    const index = nearest(event);
    if (index !== current) select(index);
  });
  node.addEventListener("pointerdown", (event) => select(nearest(event)));
  node.addEventListener("pointerleave", () => select(-1));
  node.addEventListener("blur", () => select(-1));
  node.addEventListener("keydown", (event) => {
    if (event.key === "Escape") return select(-1);
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const { count, position } = getChart();
    let index = current < 0 && step < 0 ? 0 : current;
    do { index = (index + step + count) % count; } while (!position(index));
    select(index);
  });
  addEventListener("scroll", () => { if (current >= 0) select(-1); }, { passive: true });
}

/* Prépare un canvas net sur les écrans à haute densité */
function sizeCanvas(canvas, width, height) {
  const ratio = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.height = `${height}px`;
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return context;
}

/* Redessine quand la largeur change */
function onWidth(node, draw) {
  let previous = 0;
  new ResizeObserver(([entry]) => {
    const width = Math.floor(entry.contentRect.width);
    if (width && width !== previous) { previous = width; draw(width); }
  }).observe(node);
}

function renderSvg(id, height, label, draw) {
  const holder = document.querySelector(`#${id} .trace`);
  onWidth(holder, (width) => {
    const h = typeof height === "function" ? height(width) : height;
    const root = svg("svg", { width, height: h, viewBox: `0 0 ${width} ${h}`, role: "img", "aria-label": label });
    draw(root, width, h);
    holder.replaceChildren(root);
  });
}

/* Zone de survol d’une ligne entière : plus facile à viser qu’une marque */
function hoverRow(root, x, y, width, height, title, ...lines) {
  const zone = svg("rect", { x, y, width, height, fill: "transparent" });
  zone.addEventListener("pointermove", (event) => showTooltip(event.clientX, event.clientY, title, ...lines));
  zone.addEventListener("pointerleave", hideTooltip);
  root.append(zone);
}

/* ---------- Le court ---------- */

const LENGTH = 23.77, WIDTH = 10.97; // Dimensions réglementaires en mètres
const COLUMNS = 68, ROWS = 32;       // Une case par match, le filet tombe entre deux colonnes

function drawCourt(results, matches) {
  const figure = document.getElementById("court");
  const canvas = document.createElement("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  figure.querySelector(".etat").replaceWith(canvas);

  const count = matches.rows.length;
  const state = { indicator: "first_serve_win", from: null, to: null, progress: 1, selected: -1 };
  let context, w, h, portrait, mx, my, frame;

  /* Place les matchs : d’abord ceux où le vainqueur fait mieux, puis les autres.
     L’ensemble est centré, pour que le filet partage toujours les matchs comparables en deux moitiés. */
  function arrange(indicator) {
    const flag = matches.indicators.indexOf(indicator);
    const yes = [], no = [];
    matches.rows.forEach((row, i) => { (row[3][flag] === "1" ? yes : row[3][flag] === "0" ? no : []).push(i); });
    const places = new Array(count).fill(null);
    const offset = Math.floor((COLUMNS * ROWS - yes.length - no.length) / 2);
    [...yes, ...no].forEach((match, rank) => {
      const cell = rank + offset;
      places[match] = { u: (Math.floor(cell / ROWS) + .5) / COLUMNS, v: (cell % ROWS + .5) / ROWS, yes: rank < yes.length };
    });
    return places;
  }

  const toPixels = (u, v) => (portrait
    ? [mx + v * w, my + (1 - u) * h]
    : [mx + u * w, my + v * h]);

  function strokeCourt() {
    const segment = (u1, v1, u2, v2) => {
      context.beginPath();
      context.moveTo(...toPixels(u1, v1));
      context.lineTo(...toPixels(u2, v2));
      context.stroke();
    };
    const alley = 4 / ROWS, service = 18 / COLUMNS, mark = .2 / LENGTH;
    context.strokeStyle = "rgba(255,255,255,.8)";
    context.lineWidth = 1.5;
    context.strokeRect(mx, my, w, h);
    segment(0, alley, 1, alley);
    segment(0, 1 - alley, 1, 1 - alley);
    segment(.5 - service, alley, .5 - service, 1 - alley);
    segment(.5 + service, alley, .5 + service, 1 - alley);
    segment(.5 - service, .5, .5 + service, .5);
    segment(0, .5, mark, .5);
    segment(1, .5, 1 - mark, .5);

    // Le filet dépasse des lignes de côté, comme les poteaux
    const post = 11 / (portrait ? w : h);
    context.strokeStyle = "#fff";
    context.lineWidth = 3;
    segment(.5, -post, .5, 1 + post);
  }

  function pointAt(i) {
    const a = state.from?.[i], b = state.to[i];
    if (!a && !b) return null;
    const t = state.progress;
    const start = a ?? b, end = b ?? a;
    const [x, y] = toPixels(start.u + (end.u - start.u) * t, start.v + (end.v - start.v) * t);
    const alpha = a && b ? 1 : b ? t : 1 - t;
    return { x, y, alpha, yes: t < .5 ? start.yes : end.yes };
  }

  function paint() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = color("court");
    context.fillRect(mx, my, w, h);
    strokeCourt();
    const radius = Math.max(1.3, (portrait ? w / ROWS : w / COLUMNS) * .31);
    for (const yes of [false, true]) {
      context.fillStyle = color(yes ? "balle" : "balle-pale");
      for (let i = 0; i < count; i++) {
        const p = pointAt(i);
        if (!p || p.yes !== yes || p.alpha <= 0) continue;
        context.globalAlpha = p.alpha * (yes ? 1 : .8);
        context.beginPath();
        context.arc(p.x, p.y, radius, 0, 7);
        context.fill();
      }
    }
    context.globalAlpha = 1;
    if (state.selected >= 0) {
      const p = pointAt(state.selected);
      context.strokeStyle = "#fff";
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(p.x, p.y, radius + 4, 0, 7);
      context.stroke();
    }
    context.fillStyle = "#fff";
    context.font = `600 14px ${FONT}`;
    context.textBaseline = "middle";
    context.textAlign = portrait ? "left" : "center";
    if (portrait) context.fillText("50\u00a0%", mx + w + 16, my + h / 2);
    else context.fillText("50\u00a0%", mx + w / 2, 8);
  }

  function animate(duration) {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches || !duration) { state.progress = 1; return paint(); }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      state.progress = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      paint();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function describeCourt() {
    const r = results.indicators[state.indicator];
    document.getElementById("lecture-part").textContent = pct(r.better);
    const missing = count - r.comparable;
    document.getElementById("lecture-detail").textContent =
      `Le vainqueur fait mieux dans ${num(r.better_count)} matchs sur ${num(r.comparable)}.` +
      (missing ? ` Dans ${num(missing)} autres, au moins un joueur n’a concédé aucune balle de break.` : "");
    canvas.setAttribute("aria-label",
      `Court de tennis rempli d’un point par match. ${LABELS[state.indicator]} : le vainqueur fait mieux dans ` +
      `${pct(r.better)} des matchs. Flèches du clavier pour parcourir les matchs.`);
  }

  document.getElementById("choix-indicateur").addEventListener("change", (event) => {
    state.indicator = event.target.value;
    state.from = state.to;
    state.to = arrange(state.indicator);
    state.selected = -1;
    describeCourt();
    animate(800);
  });

  explorable(canvas, () => ({
    count,
    position: (i) => { const p = state.to[i] && pointAt(i); return p ? [p.x, p.y] : null; },
    mark: (i) => { state.selected = i; paint(); },
    describe: (i) => {
      const [tournament, winner, loser, , values] = matches.rows[i];
      const k = matches.indicators.indexOf(state.indicator) * 2;
      return [`${matches.players[winner]} bat ${matches.players[loser]}`, matches.tournaments[tournament],
        `${LABELS[state.indicator]} : ${pct(values[k])} contre ${pct(values[k + 1])}`];
    },
  }));

  // Le formulaire peut avoir été restauré par le navigateur sur un autre choix
  state.indicator = document.querySelector("#choix-indicateur input:checked")?.value ?? state.indicator;
  state.to = arrange(state.indicator);
  describeCourt();
  onWidth(figure, (width) => {
    portrait = width < 560;
    // Autour du court : la place des poteaux et du libellé du filet
    mx = portrait ? 12 : 1;
    my = portrait ? 2 : 32;
    w = portrait ? Math.min(width, 380) - mx - 60 : width - 2 * mx;
    h = portrait ? w * LENGTH / WIDTH : w * WIDTH / LENGTH;
    context = sizeCanvas(canvas, width, h + 2 * my);
    paint();
  });
}

/* ---------- Graphiques des sections ---------- */

function drawCalendar(results) {
  const values = results.period.matches_by_month;
  const max = 450;
  renderSvg("g-calendrier", 210, `Matchs par mois de début du tournoi, de janvier (${values[0]}) à août (${values[7]}). ` +
    "De septembre à décembre, les matchs sont absents du fichier.", (root, width, height) => {
    const base = height - 28, slot = width / 12, bar = Math.min(24, slot * .6);
    root.append(line(0, base + .5, width, base + .5, color("encre-2")));
    values.forEach((value, i) => {
      const x = slot * (i + .5);
      const label = width < 480 ? MONTHS[i][0].toUpperCase() : MONTHS[i];
      root.append(text(x, height - 8, label, { "text-anchor": "middle" }));
      if (!value) return;
      const h = (base - 24) * value / max;
      root.append(svg("path", {
        d: `M${x - bar / 2} ${base}v${4 - h}q0 -4 4 -4h${bar - 8}q4 0 4 4v${h - 4}z`, fill: color("vainqueur"),
      }), text(x, base - h - 7, num(value), { "text-anchor": "middle", class: "valeur" }));
    });
    const left = slot * 8 + 4;
    root.append(
      svg("rect", { x: left, y: 24, width: width - left, height: base - 24, fill: "#eef3f9" }),
      text((left + width) / 2, base / 2 + 8, width < 480 ? "absents" : "absents du fichier", { "text-anchor": "middle" }),
    );
  });
}

/* Deux points par ligne, vainqueur et perdant, reliés par leur écart */
function drawGaps(id, rows, { domain, ticks, rowHeight = 58, label }) {
  const top = 4, bottom = 28;
  renderSvg(id, rows.length * rowHeight + top + bottom, label, (root, width, height) => {
    const right = 92, x = (v) => 8 + (width - right - 8) * (v - domain[0]) / (domain[1] - domain[0]);
    ticks.forEach((tick) => root.append(
      line(x(tick), top, x(tick), height - bottom, color("filet")),
      text(x(tick), height - 6, `${tick}\u00a0%`, { "text-anchor": "middle" }),
    ));
    root.append(text(width, 18, "Écart", { "text-anchor": "end" }));
    rows.forEach((row, i) => {
      const y = top + rowHeight * i + 40;
      root.append(
        text(0, y - 20, row.name, { class: "nom", stroke: "#fff", "stroke-width": 5, "paint-order": "stroke" }),
        line(x(row.loser), y, x(row.winner), y, color("perdant"), 2),
        svg("circle", { cx: x(row.loser), cy: y, r: 5.25, fill: "#fff", stroke: color("perdant"), "stroke-width": 2.5 }),
        svg("circle", { cx: x(row.winner), cy: y, r: 6.5, fill: color("vainqueur") }),
        text(width, y + 5, `${signed(row.gap)}${width < 480 ? "" : " pts"}`, { "text-anchor": "end", class: "valeur" }),
      );
      hoverRow(root, 0, y - 36, width, rowHeight, row.name, `Vainqueur : ${pct(row.winner)}`, `Perdant : ${pct(row.loser)}`);
    });
  });
}

function drawSurfaceRanking(results) {
  const rows = Object.entries(results.indicators);
  const rowHeight = 64, top = 20, bottom = 28, domain = [48, 86];
  renderSvg("g-surfaces", rows.length * rowHeight + top + bottom,
    "Part des matchs où le vainqueur fait mieux, par indicateur et par surface. La première balle arrive en tête partout, " +
    "entre 81,6 et 82,6 %.", (root, width, height) => {
      const x = (v) => 8 + (width - 24) * (v - domain[0]) / (domain[1] - domain[0]);
      [50, 60, 70, 80].forEach((tick) => root.append(
        line(x(tick), top, x(tick), height - bottom, tick === 50 ? color("encre-2") : color("filet"), tick === 50 ? 1.5 : 1,
          tick === 50 ? { "stroke-dasharray": "6 4" } : {}),
        text(x(tick), height - 6, `${tick}\u00a0%`, { "text-anchor": "middle" }),
      ));
      root.append(text(x(50) + 8, 14, "50\u00a0% : l’indicateur ne distingue rien"));
      rows.forEach(([key, result], i) => {
        const y = top + rowHeight * i + 45;
        root.append(
          text(x(50) + 8, y - 23, LABELS[key], { class: "nom", stroke: "#fff", "stroke-width": 5, "paint-order": "stroke" }),
          line(x(50), y, width, y, color("filet")),
        );
        // Un léger décalage vertical garde les trois marques visibles quand leurs valeurs se touchent
        SURFACES.forEach(([surface, , token], s) => {
          const cx = x(result.by_surface[surface].better), cy = y + (s - 1) * 8;
          const shape = { fill: color(token), stroke: "#fff", "stroke-width": 1.5 };
          root.append(token === "gazon" ? svg("circle", { cx, cy, r: 6.5, ...shape })
            : token === "dur" ? svg("rect", { x: cx - 6, y: cy - 6, width: 12, height: 12, ...shape })
              : svg("path", { d: `M${cx} ${cy - 8}l8 14h-16z`, ...shape }));
        });
        hoverRow(root, 0, y - 40, width, rowHeight, LABELS[key],
          ...SURFACES.map(([surface, name]) => `${name} : ${pct(result.by_surface[surface].better)}`));
      });
    });
}

function drawSurfaceLevel(results) {
  const panels = [["ace_rate", "Taux d’aces", 12], ["first_serve_win", "Points gagnés sur 1re balle", 100],
    ["service_games_held", "Jeux de service tenus", 100]];
  const panelHeight = 112;
  renderSvg("g-niveau", panels.length * panelHeight + 4,
    "Taux d’aces, points gagnés sur première balle et jeux de service tenus : le gazon devance le dur, puis la terre battue.",
    (root, width) => {
      panels.forEach(([key, name, max], p) => {
        const top = p * panelHeight, x0 = 100, scale = (width - x0 - 64) / max;
        root.append(text(0, top + 16, name, { class: "nom" }));
        SURFACES.forEach(([surface, label, token], i) => {
          const y = top + 28 + i * 22, value = results.surface_level[surface][key], w = value * scale;
          root.append(
            text(0, y + 13, label),
            svg("path", { d: `M${x0} ${y}h${w - 4}q4 0 4 4v8q0 4 -4 4h${4 - w}z`, fill: color(token) }),
            text(x0 + w + 8, y + 13, pct(value), { class: "valeur" }),
          );
        });
        root.append(line(x0, top + 24, x0, top + 92, color("encre-2")));
      });
    });
}

function drawScore(matches) {
  const holder = document.querySelector("#g-score .trace");
  const canvas = document.createElement("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Nuage de 2 075 matchs. La grande majorité se trouve sous la diagonale, là où le " +
    "vainqueur a le meilleur Serve Score. Flèches du clavier pour parcourir les matchs.");
  holder.replaceChildren(canvas);
  const limit = 3, left = 44, bottom = 46;
  let context, side, selected = -1, width;
  const x = (v) => left + (v + limit) / (2 * limit) * side;
  const y = (v) => 8 + (limit - v) / (2 * limit) * side;

  function paint() {
    context.clearRect(0, 0, width, side + bottom + 8);
    context.font = `400 14px ${FONT}`;
    context.lineWidth = 1;
    for (let tick = -limit; tick <= limit; tick++) {
      context.strokeStyle = color("filet");
      context.beginPath();
      context.moveTo(x(tick), y(limit)); context.lineTo(x(tick), y(-limit));
      context.moveTo(x(-limit), y(tick)); context.lineTo(x(limit), y(tick));
      context.stroke();
      context.fillStyle = color("encre-2");
      context.textAlign = "center"; context.textBaseline = "top";
      context.fillText(num(tick), x(tick), y(-limit) + 7);
      context.textAlign = "right"; context.textBaseline = "middle";
      context.fillText(num(tick), left - 8, y(tick));
    }
    context.textAlign = "center"; context.textBaseline = "top";
    context.fillText("Score du vainqueur", left + side / 2, y(-limit) + 27);
    context.save();
    context.translate(8, 8 + side / 2); context.rotate(-Math.PI / 2); context.textBaseline = "middle";
    context.fillText("Score du perdant", 0, 0);
    context.restore();

    const radius = side < 400 ? 2.2 : 3;
    for (const row of matches.rows) {
      context.beginPath();
      context.arc(x(row[5]), y(row[6]), radius, 0, 7);
      if (row[7]) { context.fillStyle = color("vainqueur"); context.globalAlpha = .45; context.fill(); }
      else { context.strokeStyle = color("perdant"); context.lineWidth = 1.5; context.globalAlpha = 1; context.stroke(); }
    }
    context.globalAlpha = 1;
    context.strokeStyle = color("encre");
    context.lineWidth = 1.5;
    context.beginPath(); context.moveTo(x(-limit), y(-limit)); context.lineTo(x(limit), y(limit)); context.stroke();
    if (selected >= 0) {
      context.lineWidth = 2.5;
      context.beginPath(); context.arc(x(matches.rows[selected][5]), y(matches.rows[selected][6]), radius + 4, 0, 7); context.stroke();
    }
  }

  explorable(canvas, () => ({
    count: matches.rows.length,
    position: (i) => [x(matches.rows[i][5]), y(matches.rows[i][6])],
    mark: (i) => { selected = i; paint(); },
    describe: (i) => {
      const [tournament, winner, loser, , , winnerScore, loserScore] = matches.rows[i];
      return [`${matches.players[winner]} bat ${matches.players[loser]}`, matches.tournaments[tournament],
        `Serve Score : ${num(winnerScore, 2)} contre ${num(loserScore, 2)}`];
    },
  }));
  onWidth(holder, (available) => {
    width = available;
    side = Math.min(width - left - 8, 520);
    context = sizeCanvas(canvas, width, side + bottom + 8);
    paint();
  });
}

function drawHeight(results) {
  const { points, trend } = results.height;
  const named = [...points].sort((a, b) => b[2] - a[2]).slice(0, 3);
  renderSvg("g-taille", 380, "Nuage de 118 joueurs : le taux d’aces augmente avec la taille. Flèches du clavier pour parcourir les joueurs.",
    (root, width, height) => {
      const left = 44, bottom = 48;
      const x = (v) => left + (width - left - 14) * (v - 168) / 40;
      const y = (v) => 10 + (height - bottom - 10) * (25 - v) / 25;
      for (const tick of [0, 5, 10, 15, 20, 25]) {
        root.append(line(left, y(tick), width, y(tick), color(tick ? "filet" : "encre-2")),
          text(left - 8, y(tick) + 5, `${tick}\u00a0%`, { "text-anchor": "end" }));
      }
      for (const tick of [170, 180, 190, 200]) root.append(text(x(tick), height - 27, tick, { "text-anchor": "middle" }));
      root.append(text(left + (width - left) / 2, height - 5, "Taille en centimètres", { "text-anchor": "middle" }));
      points.forEach(([, h, rate]) => root.append(svg("circle", {
        cx: x(h), cy: y(rate), r: 5, fill: color("vainqueur"), "fill-opacity": .6, stroke: "#fff", "stroke-width": 1,
      })));
      root.append(line(x(trend[0][0]), y(trend[0][1]), x(trend[1][0]), y(trend[1][1]), color("encre"), 2));
      // Les trois taux les plus élevés sont nommés ; le deuxième, trop proche du troisième, passe au-dessus
      named.forEach(([name, h, rate], i) => root.append(
        text(x(h) - (i === 1 ? 0 : 10), y(rate) + (i === 1 ? -11 : 5), name, { "text-anchor": "end", stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" })));
      const ring = svg("circle", { r: 9, fill: "none", stroke: color("encre"), "stroke-width": 2.5, visibility: "hidden" });
      root.append(ring);
      root.setAttribute("tabindex", "0");
      explorable(root, () => ({
        count: points.length,
        position: (i) => [x(points[i][1]), y(points[i][2])],
        mark: (i) => {
          ring.setAttribute("visibility", i < 0 ? "hidden" : "visible");
          if (i >= 0) { ring.setAttribute("cx", x(points[i][1])); ring.setAttribute("cy", y(points[i][2])); }
        },
        describe: (i) => [points[i][0], `Taille : ${points[i][1]} cm`, `Taux d’aces : ${pct(points[i][2])}`,
          `${points[i][3]} matchs analysés`],
      }));
    });
}

/* ---------- Chargement ---------- */

async function load(name) {
  const response = await fetch(`data/${name}`);
  if (!response.ok) throw new Error(`${name} : réponse ${response.status}`);
  return response.json();
}

function reportMissing(selector, where) {
  document.querySelectorAll(selector).forEach((node) => {
    node.textContent = `Les données de ce graphique n’ont pas pu être chargées. Les valeurs restent lisibles ${where}.`;
  });
}

function highlightNavigation() {
  const links = new Map([...document.querySelectorAll(".barre nav a")].map((a) => [a.hash.slice(1), a]));
  const nav = document.querySelector(".barre nav");
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    const link = links.get(entry.target.id);
    if (!entry.isIntersecting) return link?.removeAttribute("aria-current");
    link?.setAttribute("aria-current", "true");
    // Sur petit écran, le menu défile pour garder la section en cours visible
    nav.scrollLeft = link ? link.offsetLeft - nav.offsetLeft - 40 : 0;
  }), { rootMargin: "-40% 0px -59% 0px" });
  document.querySelectorAll("main > section").forEach((section) => observer.observe(section));
}

async function start() {
  document.body.append(tooltip);
  highlightNavigation();
  await document.fonts.ready;
  try {
    const results = await load("results.json");
    drawCalendar(results);
    drawGaps("g-ecarts", Object.entries(results.indicators).map(([key, r]) => ({ name: LABELS[key], ...r })), {
      domain: [0, 100], ticks: [0, 25, 50, 75, 100],
      label: "Moyennes des vainqueurs et des perdants sur les six indicateurs. L’écart le plus grand porte sur les balles de break sauvées.",
    });
    drawSurfaceRanking(results);
    drawSurfaceLevel(results);
    drawGaps("g-surprises", [
      { name: "Le mieux classé gagne", ...results.upsets.favourite },
      { name: "Le moins bien classé gagne", ...results.upsets.upset },
    ], {
      domain: [60, 80], ticks: [60, 65, 70, 75, 80],
      label: "Points gagnés sur première balle : l’écart entre vainqueur et perdant est plus faible quand le moins bien classé gagne.",
    });
    drawHeight(results);
    const matches = await load("matches.json");
    drawCourt(results, matches);
    drawScore(matches);
  } catch (error) {
    console.error(error);
    reportMissing(".trace .etat", "dans le tableau ci-dessous");
    reportMissing(".court .etat", "dans les tableaux de la section Résultats");
  }
}

start();
