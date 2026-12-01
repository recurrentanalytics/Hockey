// Das Herzband der Familienwahl: derselbe rote Faden mit denselben Pixel-Herzen wie auf der Straße (src/drei/herzfaden3.js).
// Die Familie steht auf einer flachen Ellipse (der Kreis entsteht nur aus dem Band). Der Puck ist der Auswahlzeiger: er
// fliegt auf dem Kreis zur nächsten Person und kreist dort klein um sie. Unterwegs zieht er einen verblassenden Schweif
// und lässt Knäuel (lose Schlingen mit Herzen) zurück; das Stück Band zwischen zwei Personen, das er durchflogen hat, wird
// fest (kräftig, mit wandernden Herzen). Sind alle Stücke fest, ist der Ring geschlossen. Oben rein gerechnet (Winkel,
// Stücke, Festwerden; tests/baukasten.test.mjs), unten gezeichnet auf zwei Leinwänden (eine hinter, eine vor den
// Figuren). Kein Bild, keine Bibliothek.
import { HERZ, herzStrecken } from '../drei/herzfaden3.js';
import { herzschlag } from '../drei/puck3.js';

// ---------------------------------------------------------------- rein

const ZWEI = 2 * Math.PI;
const mod = (x) => ((x % ZWEI) + ZWEI) % ZWEI;

/**
 * Where the `n` figures stand on the ellipse, as angles (0 right, π/2 front and down): evenly round, the figure `k0` in the
 * middle at the front (with an even number nobody stands straight at the front or the back, and no two stand in the same column); a higher index stands further right.
 */
export function personenWinkel(n, k0 = 0) {
  const off = n % 2 === 0 ? 0.25 : 0; // (with an even number a quarter step off: nobody at the front or back, and no two share a column)
  return Array.from({ length: n }, (_, k) => mod(Math.PI / 2 - (ZWEI * (k - k0 + off)) / n));
}

/**
 * The pieces of band between neighbours: [{ a, b (indices of the two figures), A, B (angles, A < B, the last one wraps) }]
 * in the order of the angle. One figure: one piece all the way round.
 */
export function segmente(winkel) {
  const n = winkel.length; if (!n) return [];
  const ord = winkel.map((w, i) => i).sort((x, y) => winkel[x] - winkel[y]);
  return ord.map((i, j) => { const k = ord[(j + 1) % n], A = winkel[i]; let B = winkel[k]; if (B <= A) B += ZWEI; return { a: i, b: k, A, B }; });
}

/**
 * The puck flew over the angles `s0` → `s1` (any direction): what each piece has got fest. `fest`: [{ f (0 … 1), dir (+1 tied
 * from A, −1 from B) }] per piece (changed in place). A piece the puck crossed whole is f = 1.
 */
export function knuepfe(seg, fest, s0, s1) {
  const lo = Math.min(s0, s1), hi = Math.max(s0, s1), d = s1 >= s0 ? 1 : -1;
  seg.forEach((g, k) => {
    const f = fest[k] ?? (fest[k] = { f: 0, dir: 1 }), span = g.B - g.A || 1;
    for (const sh of [-ZWEI, 0, ZWEI]) {
      const a = g.A + sh, b = g.B + sh, o0 = Math.max(a, lo), o1 = Math.min(b, hi); if (o1 <= o0) continue;
      const frac = d > 0 ? (o1 - a) / span : (b - o0) / span;
      if (f.f <= 0 || f.dir === d) { f.f = Math.max(f.f, Math.min(1, frac)); f.dir = d; } else f.f = Math.min(1, f.f + Math.min(1, frac));
    }
  });
  return fest;
}

/** Is the band fest at the angle `phi`? (`seg`, `fest` as above.) */
export function festBei(seg, fest, phi) {
  const w = mod(phi);
  for (let k = 0; k < seg.length; k++) {
    const g = seg[k], f = fest[k]; if (!f || f.f <= 0) continue;
    for (const sh of [-ZWEI, 0]) {
      const x = w + sh + (w + sh < g.A ? ZWEI : 0); if (x < g.A - 1e-9 || x > g.B + 1e-9) continue;
      const span = g.B - g.A; return f.dir > 0 ? x <= g.A + f.f * span + 1e-9 : x >= g.B - f.f * span - 1e-9;
    }
  }
  return false;
}

/** The ring is closed when every piece is fest. */
export const ringGeschlossen = (seg, fest) => seg.length > 0 && seg.every((_, k) => (fest[k]?.f ?? 0) >= 0.999);

/** A point of the ring at the angle `phi`: { x, y, schicht } with schicht 1 in front of the figures (the near half), 0 behind them. */
export const ringPunkt = (ring, phi) => ({ x: ring.cx + ring.rx * Math.cos(phi), y: ring.cy + ring.ry * Math.sin(phi), schicht: Math.sin(phi) > 0 ? 1 : 0 });

/** The ring as a path of `n` samples (closed: the last is the first): { p: [{ x, y, schicht, phi }], s (length so far), laenge }. */
export function ringPfad(ring, n = 160) {
  const p = [], s = [0];
  for (let i = 0; i <= n; i++) { const phi = (ZWEI * (i % n)) / n, q = ringPunkt(ring, phi); p.push({ ...q, phi }); if (i) s.push(s[i - 1] + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y)); }
  for (let i = n; i > 0; i--) p[i].schicht = ringPunkt(ring, (ZWEI * (i - 0.5)) / n).schicht; // (a sample's layer is the one of the piece that ends at it)
  return { p, s, laenge: s[n] };
}

/** The point at `l` px along a path (null beyond its ends): { x, y, schicht }. */
export function punktBei(pfad, l) {
  const { p, s } = pfad; if (l < 0 || l > s.at(-1) || p.length < 2) return null;
  let lo = 0, hi = s.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= l) lo = m; else hi = m; }
  const t = (l - s[lo]) / ((s[hi] - s[lo]) || 1);
  return { x: p[lo].x + (p[hi].x - p[lo].x) * t, y: p[lo].y + (p[hi].y - p[lo].y) * t, schicht: p[hi].schicht };
}

/** The shortest way from angle `von` to `nach` as a signed angle (plus: counter-clockwise on the screen's maths, i.e. towards the left at the front). */
export const kuerzester = (von, nach) => mod(nach - von + Math.PI) - Math.PI;

// ---------------------------------------------------------------- Browser

const ROT = '#e8242c', FUELLUNG = '#ff7f86'; // (the same two reds as the hearts on the street)
/** The pixel heart as a picture: `px` canvas pixels for each of its pixels. */
export function herzBild(px = 2, dokument = document) {
  const c = dokument.createElement('canvas'); c.width = 11 * px; c.height = 9 * px;
  const g = c.getContext('2d');
  HERZ.forEach((z, y) => [...z].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = ch === '#' ? ROT : FUELLUNG; g.fillRect(x * px, y * px, px, px); }));
  return c;
}

const pixelEllipse = (c, x, y, rx, ry, px) => { for (let dy = -ry; dy < ry; dy += px) { const h = Math.sqrt(Math.max(0, 1 - ((dy + px / 2) / ry) ** 2)) * rx; c.fillRect(Math.round(x - h), Math.round(y + dy), Math.round(2 * h), px); } };

/**
 * Draw on two canvases' contexts [behind, in front] (cleared first). `pfad`: the ring's path; `fest(phi)`: is the band fest
 * there; `puck`: { x, y, schicht, spur: [{ x, y, alter, schicht }] }; `knaeuel`: [{ x, y, alter, saat, schicht }];
 * `warm`: { x, y, rx } a warm light under the chosen one; `blitze`: [{ x, y, alter }]; `glanz` 0 … 1: the ring lights up (it closed);
 * `u`: size factor; `still`: nothing moves.
 */
export function zeichneBand(ctx, pfad, { fest, t, puck, knaeuel = [], warm = null, blitze = [], glanz = 0, herz, u = 1, still = false }) {
  const puls = still ? 0.5 : herzschlag(t), w = ctx[0].canvas.width, h = ctx[0].canvas.height, { p } = pfad;
  for (const c of ctx) { c.clearRect(0, 0, w, h); c.lineJoin = 'round'; c.lineCap = 'butt'; }
  if (warm) { const c = ctx[0], g = c.createRadialGradient(warm.x, warm.y, 2, warm.x, warm.y, warm.rx); g.addColorStop(0, `rgba(255,196,120,${0.6 + 0.15 * puls})`); g.addColorStop(1, 'rgba(255,196,120,0)'); c.save(); c.translate(warm.x, warm.y); c.scale(1, 0.3); c.translate(-warm.x, -warm.y); c.fillStyle = g; c.beginPath(); c.arc(warm.x, warm.y, warm.rx, 0, ZWEI); c.fill(); c.restore(); }
  // the ring: the pieces still open as a faint thread, the fest ones strong with a soft glow
  const mitte = (i) => (p[i - 1].phi + (i === p.length - 1 ? ZWEI : p[i].phi)) / 2; // (the angle in the middle of a piece of the path)
  const offen = [new Path2D(), new Path2D()], dicht = [new Path2D(), new Path2D()], ende = [[-1, -1], [-1, -1]];
  for (let i = 1; i < p.length; i++) {
    const L = p[i].schicht, f = fest(mitte(i)), pf = f ? dicht[L] : offen[L], k = f ? 1 : 0;
    if (ende[L][k] !== i - 1) pf.moveTo(p[i - 1].x, p[i - 1].y);
    pf.lineTo(p[i].x, p[i].y); ende[L][k] = i;
  }
  for (const L of [0, 1]) {
    const c = ctx[L];
    c.lineWidth = 2 * u; c.strokeStyle = 'rgba(255,150,150,0.28)'; c.setLineDash([5 * u, 7 * u]); c.stroke(offen[L]); c.setLineDash([]);
    for (const [breite, farbe, a] of [[26 * u, '232,36,44', 0.16 + 0.2 * glanz], [13 * u, '255,70,70', 0.32 + 0.3 * glanz], [6 * u, '232,36,44', 0.92 * (0.85 + 0.15 * puls)], [2.2 * u, '255,170,170', 0.9]]) { c.lineWidth = breite; c.strokeStyle = `rgba(${farbe},${Math.min(1, a)})`; c.stroke(dicht[L]); }
  }
  // the hearts wander round the ring in the beat of the heart, only where the band is fest
  const anzahl = 12, abstand = pfad.laenge / anzahl;
  for (const l of herzStrecken(still ? 0 : t, 0, { abstand, lang: pfad.laenge, max: anzahl + 1 })) {
    const q = punktBei(pfad, l % pfad.laenge); if (!q) continue;
    const i = Math.max(1, pfad.s.findIndex((v) => v >= l % pfad.laenge)); if (!fest(mitte(i))) continue;
    const c = ctx[q.schicht], gr = (1 + 0.28 * puls) * (herz.width / 11);
    c.imageSmoothingEnabled = false; c.drawImage(herz, Math.round(q.x - (11 * gr) / 2), Math.round(q.y - (9 * gr) / 2) - 6 * u, Math.round(11 * gr), Math.round(9 * gr));
  }
  // the tangles the puck leaves: loose loops of red thread with a little heart, fading slowly
  for (const k of knaeuel) {
    const a = Math.max(0, 1 - k.alter / 2.6), c = ctx[k.schicht ?? 1]; if (a <= 0) continue;
    c.strokeStyle = `rgba(232,36,44,${0.8 * a})`; c.lineWidth = 2 * u;
    for (let j = 0; j < 3; j++) { c.beginPath(); c.ellipse(k.x + (j - 1) * 3 * u, k.y + Math.sin(k.saat + j) * 3 * u, (7 + 3 * j) * u, (4 + 2 * ((j + 1) % 3)) * u, k.saat + j * 1.1, 0, ZWEI * 0.85); c.stroke(); }
    if (k.saat % 2 < 1) { c.globalAlpha = a; c.imageSmoothingEnabled = false; c.drawImage(herz, Math.round(k.x - 5.5 * 1.3), Math.round(k.y - 4.5 * 1.3), Math.round(11 * 1.3), Math.round(9 * 1.3)); c.globalAlpha = 1; }
  }
  // the puck: pixel style, dark with a bright red rim, glowing in the beat, a glowing trail behind it that fades
  for (const q of puck.spur ?? []) { const a = 1 - q.alter / 0.7; if (a <= 0) continue; const c = ctx[q.schicht ?? 1]; c.fillStyle = `rgba(255,90,90,${0.45 * a})`; c.beginPath(); c.arc(q.x, q.y, (5 + 11 * a) * u, 0, ZWEI); c.fill(); }
  const c = ctx[puck.schicht ?? 1], rx = 22 * u, ry = 11 * u, px = Math.max(2, Math.round(2.5 * u)), rg = rx * (2.1 + 0.8 * puls), glut = c.createRadialGradient(puck.x, puck.y, 2, puck.x, puck.y, rg);
  glut.addColorStop(0, `rgba(255,80,80,${0.7 + 0.25 * puls})`); glut.addColorStop(0.5, `rgba(232,36,44,${0.3 + 0.15 * puls})`); glut.addColorStop(1, 'rgba(232,36,44,0)');
  c.fillStyle = glut; c.beginPath(); c.arc(puck.x, puck.y, rg, 0, ZWEI); c.fill();
  c.fillStyle = `rgb(255,${130 + 60 * puls | 0},${130 + 40 * puls | 0})`; pixelEllipse(c, puck.x, puck.y + 3 * u, rx + px, ry + px, px);
  c.fillStyle = '#15151c'; pixelEllipse(c, puck.x, puck.y + 3 * u, rx, ry, px);
  c.fillStyle = '#3a3a48'; pixelEllipse(c, puck.x, puck.y - 1 * u, rx - px, ry - px * 0.6, px);
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(Math.round(puck.x - rx * 0.55), Math.round(puck.y - 3 * u), Math.round(rx * 0.5), px);
  for (const b of blitze) { const k = Math.min(1, b.alter / 0.45), cc = ctx[1]; cc.strokeStyle = `rgba(255,170,170,${1 - k})`; cc.lineWidth = 3 * u; cc.beginPath(); cc.arc(b.x, b.y, (10 + 36 * k) * u, 0, ZWEI); cc.stroke(); }
}
