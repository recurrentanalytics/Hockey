// The small things on the ground, and the ground in the weather. Nothing here is placed by hand: every piece follows
// a rule from the data, as the houses do (rules in assets/welt/boden/boden.json, `kleinteile`):
//   gullies        along the kerb, in the gutter, every so many metres
//   tree pits      round every tree that stands in a paved area (street, pavement)
//   parking bays   where OpenStreetMap says a street side has a parking lane, its bays marked along the kerb
//   lowered kerbs  where a footpath or a drive crosses the kerb, and at mapped crossings
//   chalk drawings on the square round the court, a few, never in a doorway or under a trunk
// and with the weather and the season (src/intro/environment.js): wet ground and puddles in the rain, leaves under
// the trees in autumn, snow in winter. The upper part is pure (tests/bodenzier.test.mjs), the lower part paints the
// tiles of the drawn ground (boden.js, bodenKacheln).
import { streuung as fnv } from '../bau/streuung.js';

/** streuung() with a final mix (murmur3 fmix32): keys that differ only in a number in the middle spread evenly too. */
export function streuung(text) {
  let h = Math.floor(fnv(text) * 4294967296);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// ------------------------------------------------------------------ geometry (UTM metres)

const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const laenge = (v) => Math.hypot(v[0], v[1]);
const einheit = (v) => { const l = laenge(v) || 1; return [v[0] / l, v[1] / l]; };
const vieleck = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

/** Is a point inside a polygon given as [outer ring, hole, …]? (even-odd, as the ground is painted) */
export function innen([x, y], ringe) {
  let drin = false;
  for (const ring of ringe) for (let i = 0; i < ring.length - 1; i++) { const [x1, y1] = ring[i], [x2, y2] = ring[i + 1]; if ((y1 > y) !== (y2 > y) && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)) drin = !drin; }
  return drin;
}
/** A test "inside any of these polygons" with a box per polygon, so most polygons are skipped at once. */
function flaechenTest(vielecke) {
  const mit = vielecke.map((v) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of v[0]) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return { v, b }; });
  return (p) => mit.some(({ v, b }) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3] && innen(p, v));
}

/** Points along a line every `schritt` metres from `start`: { p, t (unit tangent), s (metres along) }. */
export function entlang(linie, schritt, start = 0) {
  const aus = [];
  let s0 = 0, naechster = start;
  for (let i = 0; i + 1 < linie.length; i++) {
    const d = sub(linie[i + 1], linie[i]), l = laenge(d);
    if (!l) continue;
    const t = [d[0] / l, d[1] / l];
    while (naechster <= s0 + l) { const u = naechster - s0; aus.push({ p: [linie[i][0] + t[0] * u, linie[i][1] + t[1] * u], t, s: naechster, i }); naechster += schritt; }
    s0 += l;
  }
  return aus;
}
const linienLaenge = (l) => l.slice(1).reduce((s, p, i) => s + laenge(sub(p, l[i])), 0);

/** Where two segments cross: the point, or null. */
function kreuzung(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c), q = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(q) < 1e-9) return null;
  const ca = sub(c, a), t = (ca[0] * s[1] - ca[1] * s[0]) / q, u = (ca[0] * r[1] - ca[1] * r[0]) / q;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}
/** The nearest point on a set of lines: { p, t, d, linie }. */
function naechsterPunkt(q, linien) {
  let best = null;
  for (const linie of linien) for (let i = 0; i + 1 < linie.length; i++) {
    const a = linie[i], v = sub(linie[i + 1], a), l2 = v[0] * v[0] + v[1] * v[1];
    if (!l2) continue;
    const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * v[0] + (q[1] - a[1]) * v[1]) / l2)), p = [a[0] + v[0] * u, a[1] + v[1] * u], d = laenge(sub(q, p));
    if (!best || d < best.d) best = { p, t: einheit(v), d, linie };
  }
  return best;
}

// ------------------------------------------------------------------ the rules

/**
 * Every small thing of the ground, in UTM metres. `plan` is bodenplan()'s result (carriageway and kerb lines),
 * `baeume` the grove (en, stamm), `frame` the court's frame. Returns { gullys, scheiben, absenkungen, buchten, kreide, pfuetzen }.
 */
export function kleinteile({ plan, nutzung, wege, ausstattung, baeume = [], frame, tueren = [] }, regeln) {
  const r = regeln, inFahrbahn = flaechenTest(plan.fahrbahn);
  const wegFlaechen = nutzung.features.filter((f) => f.properties.nutzart === 'Weg' || (f.properties.nutzart === 'Straßenverkehr' && f.properties.bezeichnung)).flatMap((f) => vieleck(f.geometry));
  const aufWeg = flaechenTest(wegFlaechen);
  const platzFlaeche = flaechenTest(nutzung.features.filter((f) => f.properties.nutzart?.startsWith('Sport')).flatMap((f) => vieleck(f.geometry)));
  const kanten = plan.kanten ?? [];
  // the side of a kerb the carriageway is on: a unit normal pointing into the street
  const zurStrasse = (p, t) => { const n = [-t[1], t[0]]; return inFahrbahn([p[0] + n[0] * 0.6, p[1] + n[1] * 0.6]) ? n : inFahrbahn([p[0] - n[0] * 0.6, p[1] - n[1] * 0.6]) ? [-n[0], -n[1]] : null; };
  // a kerb point near a corner (the kerb turns) gets nothing that wants a straight kerb
  const gerade = (linie, s, um = 3) => { const [a, b] = [entlang(linie, 1e9, Math.max(0, s - um))[0], entlang(linie, 1e9, Math.min(linienLaenge(linie), s + um))[0]]; return a && b && a.t[0] * b.t[0] + a.t[1] * b.t[1] > Math.cos((25 * Math.PI) / 180); };
  const [e0, n0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
  const vomPlatz = ([a, b]) => [e0 + a * A[0] + b * B[0], n0 + a * A[1] + b * B[1]];
  const zumPlatz = ([e, n]) => [(e - e0) * A[0] + (n - n0) * A[1], (e - e0) * B[0] + (n - n0) * B[1]];

  // 1. lowered kerbs: footpaths and drives across the kerb, and the mapped crossings
  const absenkungen = [];
  const neu = (p, t, breite, art) => { if (!absenkungen.some((x) => laenge(sub(x.p, p)) < 3)) { const n = zurStrasse(p, t); if (n) absenkungen.push({ p, t, n, breite, art }); } };
  for (const f of wege.features) {
    const art = r.absenkung.arten[f.properties.highway];
    if (!art || f.geometry.type !== 'LineString') continue;
    const l = f.geometry.coordinates;
    for (const k of kanten) for (let i = 0; i + 1 < k.length; i++) for (let j = 0; j + 1 < l.length; j++) {
      const x = kreuzung(k[i], k[i + 1], l[j], l[j + 1]);
      if (x) neu(x, einheit(sub(k[i + 1], k[i])), art.breite, art.art);
    }
  }
  for (const f of ausstattung.features) {
    const p = f.properties;
    if (!(p.kerb === 'lowered' || p.highway === 'crossing')) continue;
    for (const k of kanten) { const q = naechsterPunkt(f.geometry.coordinates, [k]); if (q && q.d < r.absenkung.fang) neu(q.p, q.t, r.absenkung.arten.footway.breite, 'fussweg'); }
  }
  const frei = (p, um) => !absenkungen.some((x) => laenge(sub(x.p, p)) < x.breite / 2 + um);

  // 2. tree pits: every tree on a paved area
  const scheiben = baeume.filter((b) => inFahrbahn(b.en) || aufWeg(b.en)).map((b) => ({ p: b.en, r: Math.min(r.baumscheibe.max, Math.max(r.baumscheibe.min, (b.stamm ?? 0.3) * 2 + 0.45)), id: String(b.id) }));
  const keinBaum = (p, um) => !scheiben.some((s) => laenge(sub(s.p, p)) < s.r + um);

  // 3. gullies in the gutter, every `abstand` metres along each kerb
  const gullys = [];
  kanten.forEach((k, ki) => {
    for (const q of entlang(k, r.gully.abstand, r.gully.abstand * (0.3 + 0.5 * streuung(`${ki}|gully`)))) {
      const n = zurStrasse(q.p, q.t);
      if (!n || !frei(q.p, 1) || !gerade(k, q.s, 1.5)) continue;
      const p = [q.p[0] + n[0] * r.gully.vomBord, q.p[1] + n[1] * r.gully.vomBord];
      if (keinBaum(p, 0.5)) gullys.push({ p, t: q.t, n });
    }
  });

  // 4. parking bays: the street a kerb belongs to says, side by side, whether cars park along it and how
  const strassen = wege.features.filter((f) => f.geometry.type === 'LineString' && r.parken.strassen.includes(f.properties.highway));
  const parkenAn = (p) => {
    let best = null;
    for (const f of strassen) { const q = naechsterPunkt(p, [f.geometry.coordinates]); if (q && q.d < r.parken.fang && (!best || q.d < best.q.d)) best = { f, q }; }
    if (!best) return null;
    const d = sub(p, best.q.p), seite = best.q.t[0] * d[1] - best.q.t[1] * d[0] > 0 ? 'left' : 'right', t = best.f.properties;
    const wie = t[`parking:${seite}`] ?? t['parking:both'], richtung = t[`parking:${seite}:orientation`] ?? t['parking:both:orientation'] ?? 'parallel';
    return r.parken.markiert.includes(wie) && r.parken.bucht[richtung] ? { wie, richtung, ...r.parken.bucht[richtung] } : null;
  };
  const buchten = [];
  kanten.forEach((k, ki) => {
    const art = parkenAn(entlang(k, 1e9, linienLaenge(k) / 2)[0]?.p ?? k[0]);
    if (!art) return;
    let vorher = null;
    for (const q of entlang(k, art.laenge, art.laenge / 2)) {
      const n = zurStrasse(q.p, q.t), passt = n && frei(q.p, art.laenge / 2) && keinBaum(q.p, 1.2) && gerade(k, q.s, art.laenge) && parkenAn(q.p);
      if (!passt) { vorher = null; continue; }
      buchten.push({ p: q.p, t: q.t, n, tiefe: art.tiefe, laenge: art.laenge, richtung: art.richtung, schraeg: art.schraeg ?? 0, rand: art.wie === 'lane' && vorher ? vorher : null, kante: ki });
      vorher = q.p;
    }
  });

  // 5. chalk on the square round the court
  const kreide = [];
  if (r.kreide.anzahl) {
    const kandidaten = [];
    for (let a = -r.kreide.weit[1] - 12.6; a <= 12.6 + r.kreide.weit[1]; a += 1.3) for (let b = -9 - r.kreide.weit[1]; b <= 9 + r.kreide.weit[1]; b += 1.3) {
      const d = Math.hypot(Math.max(0, Math.abs(a) - 12.6), Math.max(0, Math.abs(b) - 9));
      if (d < r.kreide.weit[0] || d > r.kreide.weit[1]) continue;
      if (tueren.some(([ta, tb]) => Math.hypot(a - ta, b - tb) < 3)) continue;
      const p = vomPlatz([a, b]);
      if (!platzFlaeche(p) || baeume.some((t) => laenge(sub(t.en, p)) < 1.8)) continue;
      kandidaten.push({ p, ab: [a, b], los: streuung(`${a.toFixed(1)}|${b.toFixed(1)}|kreide`) });
    }
    kandidaten.sort((x, y) => x.los - y.los);
    for (const k of kandidaten) {
      if (kreide.length >= r.kreide.anzahl) break;
      if (kreide.some((x) => laenge(sub(x.p, k.p)) < r.kreide.abstand)) continue;
      kreide.push({ p: k.p, ab: k.ab, motiv: r.kreide.motive[kreide.length % r.kreide.motive.length], farbe: r.kreide.farben[Math.floor(k.los * 1e4) % r.kreide.farben.length] });
    }
  }

  // 6. where water stays when it rains: in the gutter, and in hollows of the square
  const pfuetzen = [];
  kanten.forEach((k, ki) => {
    for (const q of entlang(k, r.pfuetzen.rinne, r.pfuetzen.rinne * streuung(`${ki}|pfuetze`))) {
      const z = streuung(`${q.p[0].toFixed(1)}|${q.p[1].toFixed(1)}|rinne`);
      if (z < r.pfuetzen.anteil) continue;
      const n = zurStrasse(q.p, q.t);
      if (!n || !frei(q.p, 0.5)) continue;
      const ra = 0.4 + 0.7 * streuung(`${ki}|${q.s}|lang`), rb = 0.18 + 0.16 * streuung(`${ki}|${q.s}|breit`);
      pfuetzen.push({ p: [q.p[0] + n[0] * (rb + 0.15), q.p[1] + n[1] * (rb + 0.15)], t: q.t, ra, rb });
    }
  });
  const box = plan.rahmen;
  for (let e = Math.ceil(box[0] / r.pfuetzen.feld) * r.pfuetzen.feld; e < box[2]; e += r.pfuetzen.feld) for (let n = Math.ceil(box[1] / r.pfuetzen.feld) * r.pfuetzen.feld; n < box[3]; n += r.pfuetzen.feld) {
    const z = streuung(`${e}|${n}|mulde`);
    if (z < 1 - r.pfuetzen.mulden) continue;
    const p = [e + (streuung(`${e}|${n}|x`) - 0.5) * r.pfuetzen.feld, n + (streuung(`${e}|${n}|y`) - 0.5) * r.pfuetzen.feld], [a, b] = zumPlatz(p);
    if (!platzFlaeche(p) || Math.hypot(Math.max(0, Math.abs(a) - 12.6), Math.max(0, Math.abs(b) - 9)) < 2.5 || kreide.some((x) => laenge(sub(x.p, p)) < 2)) continue;
    const w = streuung(`${e}|${n}|w`) * Math.PI;
    pfuetzen.push({ p, t: [Math.cos(w), Math.sin(w)], ra: 0.6 + 0.8 * streuung(`${e}|${n}|ra`), rb: 0.35 + 0.35 * streuung(`${e}|${n}|rb`) });
  }
  // 7. the street lamps: their light lies on the ground at night
  const lampen = ausstattung.features.filter((f) => f.properties.highway === 'street_lamp' && f.geometry.type === 'Point').map((f) => ({ p: f.geometry.coordinates }));
  return { gullys, scheiben, absenkungen, buchten, kreide, pfuetzen, lampen };
}

/** How many leaves lie on the ground on a day of the year (0 … 1): from early October, most in November, swept by January. */
export function laubAmBoden(tag) {
  const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return s(268, 305, tag) * (1 - 0.7 * s(338, 362, tag)) + (tag < 20 ? 0.3 * (1 - s(0, 20, tag)) : 0);
}

/** The state of the ground from the environment's visuals, in a few steps (the tiles are only painted again when it changes): wet, snow, leaves, night. */
export function bodenZustand(v) {
  const stufe = (x, n) => Math.round(Math.min(1, Math.max(0, x)) * n) / n;
  const schnee = stufe((v?.snow ?? 0) / 0.85, 2);
  return { nass: schnee ? 0 : stufe(v?.wet ?? 0, 2), schnee, laub: schnee ? 0 : stufe(laubAmBoden(v?.season?.tag ?? 172), 4), nacht: stufe((0.55 - (v?.day ?? 1)) / 0.45, 2) };
}

// ------------------------------------------------------------------ painting (browser, canvas)

const LAMPE = 3.4; // radius of a lamp's pool of light on the ground, m
const FARBE = {
  umriss: '#2a1d1a', gitter: '#4b4a52', gitterHell: '#7d7868', stein: '#8f8b86', steinHell: '#b9b3a4',
  erde: '#6b4a2f', erdeDunkel: '#4a3322', erdeHell: '#7d5a3a', weiss: '#f7efdc', taktil: '#d9d4c8', taktilPunkt: '#a9a397',
  wasser: '#4f5c6b', wasserRand: '#6f7e8e', spiegel: '#cfdbe3', schnee: '#f4f6f8', schneeSchatten: '#dde5ee', matsch: '#c9ccd0',
  laub: ['#e2a742', '#c8553d', '#a8763f', '#8a3324', '#d9a23a', '#b4542a'],
};

/** Motifs for chalk, as pixel pictures (12.5 px a metre): '#' a stroke. Children's drawings: thick, a little crooked. */
const MOTIVE = {
  sonne: ['....#..#....', '.#...##...#.', '..#.####.#..', '...######...', '.##########.', '#.########.#', '..########..', '...######...', '..#.####.#..', '.#...##...#.', '....#..#....'],
  blume: ['...###...', '..#...#..', '.#.###.#.', '.#.#.#.#.', '..#...#..', '...###...', '....#....', '.##.#....', '..###.##.', '....###..', '....#....'],
  stern: ['.....#.....', '....###....', '....#.#....', '#####.#####', '.#.......#.', '..#.....#..', '...#...#...', '..#..#..#..', '.#..#.#..#.', '.###...###.'],
  herz: ['.###...###.', '#...#.#...#', '#....#....#', '#.........#', '.#.......#.', '..#.....#..', '...#...#...', '....#.#....', '.....#.....'],
  schnecke: ['...#####....', '..#.....#...', '.#..###..#..', '.#.#...#.#..', '.#.#.#.#.#..', '.#.#..##.#..', '.#..#....#..', '..#..####...', '#..#.......#', '############'],
};
/** Hopscotch: boxes of about 0.5 m, 1 – 2 – 1 – 2 – 1 – round top. */
function hickelkasten() {
  const k = 7, reihen = [[1], [2], [1], [2], [1]], w = 2 * k + 1, bild = [];
  const leer = () => Array(w).fill('.');
  for (const zeile of reihen.reverse()) {
    const oben = leer(); for (let x = 0; x < w; x++) if (zeile.length === 2 || (x >= k / 2 && x <= k / 2 + k)) oben[x] = '#';
    bild.push(oben.join(''));
    for (let y = 1; y < k; y++) { const z = leer(); if (zeile.length === 2) { z[0] = z[k] = z[w - 1] = '#'; } else { z[Math.floor(k / 2)] = z[Math.floor(k / 2) + k] = '#'; } bild.push(z.join('')); }
  }
  bild.push(Array.from({ length: w }, (_, x) => (x >= k / 2 && x <= k / 2 + k ? '#' : '.')).join(''));
  const halb = ['....#######....', '..##.......##..', '.#...........#.'].reverse();
  return [...halb.reverse(), ...bild];
}
MOTIVE.hickelkasten = hickelkasten();

/**
 * The painter of the small things and the weather on the drawn ground. `zuBild(en)` gives the pixel of a UTM point on
 * the finest level, `plan` the carriageway (for snow cleared from the street). `male(g, x0, y0, x1, y1, s, zustand)`
 * paints into a tile whose canvas is already transformed to finest-level pixels; everything goes only where ground is.
 */
export function bodenZier({ teile, baeume = [], zuBild, pxJeM, fahrbahnPfad }) {
  const m = pxJeM;
  const px = (g, farbe, x, y, w = 1, h = 1) => { g.fillStyle = farbe; g.fillRect(x, y, w, h); };
  const box = (p, r) => { const [x, y] = zuBild(p); return [x - r * m - 2, y - r * m - 2, x + r * m + 2, y + r * m + 2]; };
  const trifft = (b, x0, y0, x1, y1) => b[2] >= x0 && b[0] <= x1 && b[3] >= y0 && b[1] <= y1;
  // a shape in its own frame, pixel by pixel: u metres along t, w metres along n; farbe(u, w, x, y) gives a colour or null
  const form = (g, p, t, n, r, farbe) => {
    const [cx, cy] = zuBild(p), [bx0, by0, bx1, by1] = box(p, r);
    for (let y = Math.floor(by0); y <= by1; y++) for (let x = Math.floor(bx0); x <= bx1; x++) {
      const dE = (x + 0.5 - cx) / m, dN = -(y + 0.5 - cy) / m, f = farbe(dE * t[0] + dN * t[1], dE * n[0] + dN * n[1], x, y);
      if (f) px(g, f, x, y);
    }
  };
  const quer = (t) => [-t[1], t[0]];
  const teil = (liste, r) => liste.map((x) => ({ ...x, box: box(x.p, typeof r === 'function' ? r(x) : r) }));
  const T = {
    gullys: teil(teile.gullys, 0.45), scheiben: teil(teile.scheiben, (s) => s.r + 0.1), absenkungen: teil(teile.absenkungen, (a) => a.breite / 2 + 0.8),
    buchten: teil(teile.buchten.map((b) => ({ ...b, ende: [b.p[0] + b.n[0] * b.tiefe + b.t[0] * b.schraeg, b.p[1] + b.n[1] * b.tiefe + b.t[1] * b.schraeg] })), (b) => Math.hypot(b.tiefe, b.schraeg) + 0.3),
    kreide: teil(teile.kreide, 2.2), pfuetzen: teil(teile.pfuetzen, (q) => q.ra + 0.2), lampen: teil(teile.lampen ?? [], LAMPE),
  };
  for (const b of T.buchten) if (b.rand) { const a = [b.rand[0] + b.n[0] * b.tiefe, b.rand[1] + b.n[1] * b.tiefe], e = b.ende; const bx = [box(a, 0.3), box(e, 0.3)]; b.box = [Math.min(b.box[0], bx[0][0]), Math.min(b.box[1], bx[0][1]), Math.max(b.box[2], bx[0][2]), Math.max(b.box[3], bx[0][3])]; }
  const B = baeume.map((t) => ({ ...t, box: box(t.en, t.krone * 1.15) }));
  const strich = (g, a, e, farbe, dicke = 1.5, luecke = null, abnutzung = 0.12) => { // a painted line, pixel by pixel, worn
    const [ax, ay] = zuBild(a), [ex, ey] = zuBild(e), l = Math.hypot(ex - ax, ey - ay), schritte = Math.ceil(l * 2);
    for (let i = 0; i <= schritte; i++) {
      const s = i / schritte, x = Math.floor(ax + (ex - ax) * s), y = Math.floor(ay + (ey - ay) * s);
      if (luecke && Math.floor((s * l) / m / luecke) % 2) continue;
      if (streuung(`${x}|${y}|abrieb`) < abnutzung) continue;
      px(g, farbe, x, y, Math.ceil(dicke), Math.ceil(dicke));
    }
  };
  const muster = new Map(); // snow lies as a blanket with loose flecks: one 48 × 48 tile per cover, flecks of 2 or 3 pixels at no fixed spacing
  // (a regular 4 × 4 dither read as a grid of dots over the whole street)
  const schneeMuster = (g, deckung, farbe) => {
    const k = `${deckung}|${farbe}`;
    if (!muster.has(k)) {
      const N = 48, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), cg = c.getContext('2d');
      let z = 12345 + Math.round(deckung * 1000); const zufall = () => { z = (Math.imul(z, 1103515245) + 12345) & 0x7fffffff; return z / 0x7fffffff; };
      cg.fillStyle = farbe;
      for (let flaeche = 0; flaeche < N * N * deckung;) { const w = zufall() < 0.5 ? 2 : 3, h = zufall() < 0.6 ? 1 : 2; cg.fillRect(Math.floor(zufall() * N), Math.floor(zufall() * N), w, h); flaeche += w * h; }
      muster.set(k, g.createPattern(c, 'repeat'));
    }
    return muster.get(k);
  };

  function male(g, x0, y0, x1, y1, s, zustand = {}) {
    const { nass = 0, schnee = 0, laub = 0, nacht = 0 } = zustand, nah = s >= 0.25; // far out, small things are not worth a pixel
    g.save();
    g.globalCompositeOperation = 'source-atop'; // only where there is ground: the court and the photo beyond stay as they are
    if (nah) {
      for (const a of T.absenkungen) if (trifft(a.box, x0, y0, x1, y1)) {
        form(g, a.p, a.t, a.n, a.breite / 2 + 0.8, (u, w, x, y) => { // w > 0: towards the street
          if (Math.abs(u) > a.breite / 2) return null;
          if (w > -0.2 && w < 0.18) return Math.abs(u) > a.breite / 2 - 0.25 ? FARBE.stein : FARBE.steinHell; // the kerb, flush
          if (a.art === 'fussweg' && w <= -0.2 && w > -0.8) return (x + y) % 3 === 0 ? FARBE.taktilPunkt : FARBE.taktil; // tactile paving for the blind
          return null;
        });
      }
      for (const b of T.buchten) if (trifft(b.box, x0, y0, x1, y1)) {
        strich(g, b.p, b.ende, FARBE.weiss);
        if (b.rand) strich(g, [b.rand[0] + b.n[0] * b.tiefe, b.rand[1] + b.n[1] * b.tiefe], [b.p[0] + b.n[0] * b.tiefe, b.p[1] + b.n[1] * b.tiefe], FARBE.weiss, 1.5, 0.5);
      }
      for (const q of T.gullys) if (trifft(q.box, x0, y0, x1, y1)) {
        form(g, q.p, q.t, q.n, 0.45, (u, v) => {
          if (Math.abs(u) > 0.3 || Math.abs(v) > 0.22) return null;
          if (Math.abs(u) > 0.22 || Math.abs(v) > 0.14) return FARBE.umriss;
          return Math.floor((u + 0.3) * m) % 2 ? FARBE.umriss : FARBE.gitter;
        });
      }
      for (const sc of T.scheiben) if (trifft(sc.box, x0, y0, x1, y1)) {
        const [cx, cy] = zuBild(sc.p), r = sc.r * m;
        for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d > r) continue;
          const z = streuung(`${x}|${y}|erde`);
          if (d > r - 2) px(g, Math.floor(Math.atan2(y - cy, x - cx) * r / 2) % 2 ? FARBE.stein : FARBE.steinHell, x, y);
          else if (d > r - 3) px(g, FARBE.umriss, x, y);
          else px(g, z < 0.2 ? FARBE.erdeDunkel : z > 0.85 ? FARBE.erdeHell : FARBE.erde, x, y);
        }
      }
      for (const k of T.kreide) if (trifft(k.box, x0, y0, x1, y1)) {
        const bild = MOTIVE[k.motiv] ?? MOTIVE.sonne, z = k.motiv === 'hickelkasten' ? 1 : 2, [cx, cy] = zuBild(k.p); // a child's drawing: about 1.5 m, hopscotch as long as it is
        const ox = Math.round(cx - (bild[0].length * z) / 2), oy = Math.round(cy - (bild.length * z) / 2);
        g.globalAlpha = 0.9 * (1 - 0.65 * nass); // the rain washes the chalk away
        bild.forEach((zeile, y) => [...zeile].forEach((c, x) => { if (c === '#' && streuung(`${ox + x}|${oy + y}|kreide`) > 0.12) px(g, k.farbe, ox + x * z, oy + y * z, 2, 2); }));
        g.globalAlpha = 1;
      }
    }
    if (laub && nah) for (const t of B) if (trifft(t.box, x0, y0, x1, y1)) {
      const [cx, cy] = zuBild(t.en), r = t.krone * 1.1 * m, n = Math.round(laub * t.krone * t.krone * 26);
      for (let i = 0; i < n; i++) {
        const w = streuung(`${t.id}|${i}|w`) * 2 * Math.PI, d = Math.sqrt(streuung(`${t.id}|${i}|d`)) * r, f = streuung(`${t.id}|${i}|f`);
        const x = Math.floor(cx + Math.cos(w) * d), y = Math.floor(cy + Math.sin(w) * d);
        px(g, FARBE.laub[Math.floor(f * FARBE.laub.length)], x, y, f < 0.5 ? 2 : 1, f < 0.5 ? 1 : 2);
      }
    }
    if (nass) { // wet ground is darker and a little blue
      g.fillStyle = `rgba(34, 44, 62, ${(0.34 * nass).toFixed(3)})`; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      if (nah && nass >= 0.5) for (const q of T.pfuetzen) if (trifft(q.box, x0, y0, x1, y1)) {
        const wachs = nass >= 1 ? 1 : 0.6;
        form(g, q.p, q.t, quer(q.t), q.ra + 0.2, (u, v, x, y) => {
          const ra = q.ra * wachs, rb = q.rb * wachs, e = (u / ra) ** 2 + (v / rb) ** 2 + (streuung(`${x}|${y}|rand`) - 0.5) * 0.25;
          if (e > 1) return null;
          if (e > 0.72) return FARBE.wasserRand;
          return streuung(`${x}|${y}|spiegel`) > 0.93 || (v < -rb * 0.35 && Math.abs(u) < ra * 0.4 && (x + y) % 2) ? FARBE.spiegel : FARBE.wasser;
        });
      }
    }
    if (schnee) { // snow: everything white with a little blue stipple, the street cleared to grey slush with white flecks
      const rest = new Path2D(); rest.rect(x0, y0, x1 - x0, y1 - y0); if (fahrbahnPfad) rest.addPath(fahrbahnPfad);
      g.fillStyle = `rgba(244, 246, 248, ${(0.92 * schnee).toFixed(3)})`; g.fill(rest, 'evenodd');
      if (nah) { g.fillStyle = schneeMuster(g, 0.05, FARBE.schneeSchatten); g.fill(rest, 'evenodd'); }
      if (fahrbahnPfad) {
        g.fillStyle = `rgba(201, 204, 208, ${(0.55 * schnee).toFixed(3)})`; g.fill(fahrbahnPfad, 'evenodd');
        if (nah) { g.fillStyle = schneeMuster(g, 0.12, FARBE.schnee); g.fill(fahrbahnPfad, 'evenodd'); }
      }
    }
    if (nacht) for (const l of T.lampen) if (trifft(l.box, x0, y0, x1, y1)) { // a pool of warm light under each lamp, dithered to its edge
      const [cx, cy] = zuBild(l.p), r = LAMPE * m, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      g.fillStyle = `rgba(255, 210, 130, ${(0.38 * nacht).toFixed(3)})`;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
        if (d < 1 && (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < (1 - d) * 1.3) g.fillRect(x, y, 1, 1);
      }
    }
    g.restore();
  }
  return { male, teile: T };
}
