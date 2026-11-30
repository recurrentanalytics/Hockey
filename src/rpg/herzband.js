// Das Herzband der Familienwahl: derselbe rote Faden mit denselben Pixel-Herzen wie auf der Straße (src/drei/herzfaden3.js),
// hier als Bild: Links (am Handy oben) beginnt das Band in einer weichen
// Welle und läuft an jeder Figur der Familie vorbei; der Puck ist der Zeiger: er fliegt am Band entlang zur gewählten Person und kreist um sie (mal hinter, mal vor ihr, wie an der Hand gehalten), die Herzen wandern im Takt
// von Person zu Person. Oben rein gerechnet (Reihe, Pfad, tests/baukasten.test.mjs), unten gezeichnet auf zwei Leinwänden
// (eine hinter, eine vor den Figuren). Kein Bild, keine Bibliothek.
import { HERZ, herzStrecken } from '../drei/herzfaden3.js';
import { herzschlag } from '../drei/puck3.js';

// ---------------------------------------------------------------- rein

/**
 * The row of the family: `breiten` the figures' own widths (px), `vorn` the index of the chosen one (big), the others
 * smaller. Fits [x0, x1]: if too wide, all shrink together. → [{ x (middle), s (scale) }].
 */
export function reihe(breiten, { x0 = 0, x1 = 600, luecke = 10, vorn = 0, sVorn = 1, sAndere = 0.6 } = {}) {
  const n = breiten.length; if (!n) return [];
  const skala = breiten.map((_, i) => (i === vorn ? sVorn : sAndere)), luft = luecke * (n - 1);
  const summe = breiten.reduce((a, b, i) => a + b * skala[i], 0), f = Math.min(1, Math.max(0.2, (x1 - x0 - luft) / Math.max(1, summe)));
  let x = (x0 + x1) / 2 - (summe * f + luft) / 2;
  return breiten.map((b, i) => { const w = b * skala[i] * f, mitte = x + w / 2; x += w + luecke; return { x: mitte, s: skala[i] * f }; });
}

/** A smooth curve through the points (Catmull-Rom): `proSeg` samples between neighbours. */
function kurve(pts, proSeg) {
  const aus = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(pts.length - 1, k + 2)];
    for (let j = k ? 1 : 0; j <= proSeg; j++) {
      const t = j / proSeg, t2 = t * t, t3 = t2 * t, f = (u, v, w, z) => 0.5 * (2 * v + (w - u) * t + (2 * u - 5 * v + 4 * w - z) * t2 + (3 * v - u - 3 * w + z) * t3);
      aus.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y), segment: k + 1, knoten: j === proSeg });
    }
  }
  return aus;
}

/**
 * The band's path: from the puck through every figure's hand height `anker` ([{ x, y, schicht }], schicht 0 = behind the
 * figure, 1 = in front), sagging a little between two figures. → { p: [{ x, y, schicht }], s: [length from the puck],
 * laenge, ankerS: [length at each anchor] }. A sample's `schicht` is the layer of the piece of path that ends at it.
 */
export function bandPfad(puck, anker, { sag = 12, proSeg = 12 } = {}) {
  if (!anker.length) return { p: [{ x: puck.x, y: puck.y, schicht: 1 }], s: [0], laenge: 0, ankerS: [] };
  const ctrl = [{ x: puck.x, y: puck.y, schicht: anker[0].schicht }];
  anker.forEach((a, i) => {
    ctrl.push({ x: a.x, y: a.y, schicht: a.schicht }); // (the anchor i is control point 1 + 2 i)
    const n = anker[i + 1]; if (n) ctrl.push({ x: (a.x + n.x) / 2, y: (a.y + n.y) / 2 + sag, schicht: a.schicht });
  });
  const roh = kurve(ctrl, proSeg), p = roh.map((q) => ({ x: q.x, y: q.y, schicht: ctrl[q.segment].schicht }));
  const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y));
  const ankerS = anker.map((_, i) => { const j = roh.findIndex((q) => q.segment === 1 + 2 * i && q.knoten); return s[j < 0 ? s.length - 1 : j]; });
  return { p, s, laenge: s.at(-1), ankerS };
}

/** The point at `l` px along the path (null beyond its ends): { x, y, schicht }. */
export function punktBei(pfad, l) {
  const { p, s } = pfad; if (l < 0 || l > s.at(-1) || p.length < 2) return null;
  let lo = 0, hi = s.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= l) lo = m; else hi = m; }
  const t = (l - s[lo]) / ((s[hi] - s[lo]) || 1);
  return { x: p[lo].x + (p[hi].x - p[lo].x) * t, y: p[lo].y + (p[hi].y - p[lo].y) * t, schicht: p[hi].schicht };
}

// ---------------------------------------------------------------- Browser

const ROT = '#e8242c', FUELLUNG = '#ff7f86'; // (the same two reds as the hearts on the street)
/** The pixel heart as a picture: `px` canvas pixels for each of its pixels. */
export function herzBild(px = 2, dokument = document) {
  const c = dokument.createElement('canvas'); c.width = 11 * px; c.height = 9 * px;
  const g = c.getContext('2d');
  HERZ.forEach((z, y) => [...z].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = ch === '#' ? ROT : FUELLUNG; g.fillRect(x * px, y * px, px, px); }));
  return c;
}

/**
 * Draw the band on two canvases' contexts [behind, in front] (cleared first). `pfad`: bandPfad; `bis`: how much of it is
 * tied so far (px); `t`: seconds; `puck`: { x, y, schicht, spur: [{ x, y, alter, schicht }] } (the pointer, flying along the band to the chosen one and circling it); `blitze`: [{ x, y, alter (s) }]; `u`: size factor; `still`: no moving hearts.
 */
export function zeichneBand(ctx, pfad, { bis, t, puck, blitze = [], herz, u = 1, still = false }) {
  const puls = still ? 0.5 : herzschlag(t), w = ctx[0].canvas.width, h = ctx[0].canvas.height;
  for (const c of ctx) { c.clearRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round'; }
  const { p, s } = pfad, ende = Math.min(bis, pfad.laenge);
  for (let L = 0; L < 2; L++) {
    const c = ctx[L], weg = new Path2D(); let ein = -1;
    for (let i = 1; i < p.length && s[i - 1] < ende; i++) {
      if (p[i].schicht !== L) { ein = -1; continue; }
      const f = s[i] > ende ? (ende - s[i - 1]) / ((s[i] - s[i - 1]) || 1) : 1, x = p[i - 1].x + (p[i].x - p[i - 1].x) * f, y = p[i - 1].y + (p[i].y - p[i - 1].y) * f;
      if (ein !== i - 1) weg.moveTo(p[i - 1].x, p[i - 1].y);
      weg.lineTo(x, y); ein = i;
    }
    c.strokeStyle = 'rgba(232,36,44,0.2)'; c.lineWidth = 13 * u; c.stroke(weg);
    c.strokeStyle = ROT; c.globalAlpha = 0.82 + 0.18 * puls; c.lineWidth = 4 * u; c.stroke(weg); c.globalAlpha = 1;
    c.strokeStyle = FUELLUNG; c.lineWidth = 1.3 * u; c.stroke(weg);
  }
  // the hearts wander along the band in the beat of the heart (the same rhythm as on the street)
  const abstand = 92 * u, aus = herzStrecken(still ? 0 : t, 0, { abstand, lang: ende, max: 48 });
  for (const l of aus) {
    const q = punktBei(pfad, l); if (!q) continue;
    const c = ctx[q.schicht], gr = (1 + 0.28 * puls) * (herz.width / 11), a = Math.max(0, Math.min(1, l / 40, (ende - l) / 40));
    c.globalAlpha = a; c.imageSmoothingEnabled = false;
    c.drawImage(herz, Math.round(q.x - (11 * gr) / 2), Math.round(q.y - (9 * gr) / 2) - 5 * u, Math.round(11 * gr), Math.round(9 * gr)); c.globalAlpha = 1;
  }
  // where the band begins: a small glowing knot
  const k0 = ctx[1], st = pfad.p[0];
  k0.fillStyle = `rgba(255,90,90,${0.5 + 0.3 * puls})`; k0.beginPath(); k0.arc(st.x, st.y, 5 * u, 0, Math.PI * 2); k0.fill();
  k0.strokeStyle = FUELLUNG; k0.lineWidth = 1.5 * u; k0.stroke();
  // the puck is the pointer: dark, a red rim, glowing in the beat, a glowing trail behind it; on its orbit behind the figure it is drawn behind
  const spur = puck.spur ?? [];
  for (const q of spur) { const a = 1 - q.alter / 0.55; if (a <= 0) continue; const c = ctx[q.schicht ?? 1]; c.fillStyle = `rgba(255,80,90,${0.55 * a})`; c.beginPath(); c.arc(q.x, q.y, (4 + 6 * a) * u, 0, Math.PI * 2); c.fill(); }
  const c = ctx[puck.schicht ?? 1], r = 15 * u, rg = r * (2.2 + 0.9 * puls), glut = c.createRadialGradient(puck.x, puck.y, 2, puck.x, puck.y, rg);
  glut.addColorStop(0, `rgba(255,70,70,${0.55 + 0.3 * puls})`); glut.addColorStop(1, 'rgba(232,36,44,0)');
  c.fillStyle = glut; c.beginPath(); c.arc(puck.x, puck.y, rg, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#17171d'; c.beginPath(); c.ellipse(puck.x, puck.y + 2 * u, r, r * 0.55, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2b2b35'; c.beginPath(); c.ellipse(puck.x, puck.y - 1 * u, r, r * 0.55, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(puck.x - r * 0.3, puck.y - 2 * u, r * 0.35, r * 0.14, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = `rgba(255,${90 + 70 * puls | 0},${90 + 50 * puls | 0},0.95)`; c.lineWidth = 2 * u; c.stroke();
  // a brief flash where the band has just been tied to a new figure
  for (const b of blitze) { const k = Math.min(1, b.alter / 0.45), c = ctx[1]; c.strokeStyle = `rgba(255,150,150,${1 - k})`; c.lineWidth = 3 * u; c.beginPath(); c.arc(b.x, b.y, (10 + 34 * k) * u, 0, Math.PI * 2); c.stroke(); }
}
