// Wo das Zuhause liegt (Anfang der Geschichte) und wie das rote Licht dorthin führt. Rein, unter Node getestet.
// Das Zuhause ist immer die eingegebene Adresse (oder das gewählte Haus). Drei Fälle:
//   'haus' – ein Haus der Nachbarschaft (wohnorte.js): die Tür ist bekannt;
//   'nah'  – eine Adresse im begehbaren Viertel, die nicht in der Liste steht: die Tür wird an der nächsten Straße gesucht;
//   'fern' – außerhalb des begehbaren Viertels: das Kind steigt an einer Haltestelle am Rand aus, die Fahrt führt
//            beim Heimweg von dort zur echten Adresse.
// Alle Punkte sind lokale Meter (Ost, Nord vom Ursprung des Viertels), außer wo anders gesagt.

import { drinnen } from './wohnorte.js';

/** The walkable quarter: the detailed model reaches 200 m round the court (rahmen.json, ausschnitt_utm32); a margin keeps the child off the edge. */
export const BEGEHBAR = { halb: 200, rand: 12 };
/** Whether p (local metres) lies where one can walk. */
export const begehbar = (p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) <= BEGEHBAR.halb - BEGEHBAR.rand;

const abstand = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
function amStueck(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return [a[0] + t * dx, a[1] + t * dy];
}
const ringAbstand = (p, ring) => ring.reduce((m, a, i) => Math.min(m, abstand(p, amStueck(p, a, ring[(i + 1) % ring.length]))), Infinity);

/** The street segments (local metres) of wege.geojson (UTM) round `ursprung` [E, N]. */
export function segmente(wege, ursprung) {
  const [e0, n0] = ursprung, aus = [];
  for (const f of wege?.features ?? []) {
    const g = f.geometry, linien = g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : [];
    for (const l of linien) for (let i = 1; i < l.length; i++) aus.push([[l[i - 1][0] - e0, l[i - 1][1] - n0], [l[i][0] - e0, l[i][1] - n0]]);
  }
  return aus;
}
/** The footprints (local rings) of all buildings of gebaeude.geojson, not only the homes. */
export function ringe(gebaeude, ursprung) {
  const [e0, n0] = ursprung;
  return (gebaeude?.features ?? []).filter((f) => f.geometry?.type === 'Polygon').map((f) => f.geometry.coordinates[0].map(([x, y]) => [x - e0, y - n0]));
}
/**
 * A point in front of the door of the building at `ort`: from the address point straight towards the street until out
 * of the footprint (`ringe`), then a little further (2 m, never past the street).
 */
export function tuerVor(ort, strassenPunkt, ringe = []) {
  const d = abstand(ort, strassenPunkt);
  if (d < 1e-6) return [...ort];
  const u = [(strassenPunkt[0] - ort[0]) / d, (strassenPunkt[1] - ort[1]) / d], ring = ringe.find((r) => drinnen(ort, r));
  let t = 0;
  if (ring) while (t < d && drinnen([ort[0] + u[0] * t, ort[1] + u[1] * t], ring)) t += 0.5;
  t = Math.min(d, t + 2);
  return [ort[0] + u[0] * t, ort[1] + u[1] * t];
}
/** The point of the street segments nearest to p, or null. */
export function naechsteStrasse(p, segs) {
  let best = null;
  for (const [a, b] of segs ?? []) { const q = amStueck(p, a, b), d = abstand(p, q); if (!best || d < best.d) best = { d, punkt: q }; }
  return best ? best.punkt : null;
}

/**
 * Where home is for an address `ort` (local metres): { art: 'haus', haus } when the address is one of `haeuser`
 * (the point lies in its footprint or at most 3 m from it), { art: 'nah', strassenPunkt } when it is walkable but not
 * in the list (strassenPunkt: the nearest point of a street, to step out of the walls towards), else { art: 'fern' }.
 */
export function heimArt(ort, { haeuser = [], segs = [] } = {}) {
  let best = null; // (a listed house is always there to walk to: the list may reach a little past the square)
  for (const h of haeuser) {
    const d = drinnen(ort, h.ring) ? 0 : ringAbstand(ort, h.ring);
    if (d <= 3 && (!best || d < best.d)) best = { d, haus: h };
  }
  if (best) return { art: 'haus', haus: best.haus };
  if (!begehbar(ort)) return { art: 'fern' };
  return { art: 'nah', strassenPunkt: naechsteStrasse(ort, segs) ?? ort };
}

/**
 * Where the trip to a far home ends and the walk begins: on the edge of the walkable quarter, on the line towards the
 * home, moved onto the nearest street point within 30 m (`segs`) if there is one.
 */
export function haltestelle(von, segs = []) {
  const m = Math.max(Math.abs(von[0]), Math.abs(von[1])) || 1, k = Math.min(1, (BEGEHBAR.halb - BEGEHBAR.rand - 6) / m), p = [von[0] * k, von[1] * k];
  const q = naechsteStrasse(p, segs);
  return q && abstand(p, q) <= 30 && begehbar(q) ? q : p;
}

/** Shortest way from `von` to `nach` along the street segments (points), or null when they do not connect (≤ 60 m to the net each). */
export function wegAmNetz(von, nach, segs, { anschluss = 60 } = {}) {
  if (!segs?.length) return null;
  const key = (p) => `${Math.round(p[0] * 20)}|${Math.round(p[1] * 20)}`;
  const knoten = new Map(), kanten = new Map();
  const node = (p) => { const k = key(p); if (!knoten.has(k)) { knoten.set(k, p); kanten.set(k, []); } return k; };
  const verbinde = (a, b) => { const ka = node(a), kb = node(b); if (ka === kb) return; const d = abstand(a, b); kanten.get(ka).push([kb, d]); kanten.get(kb).push([ka, d]); };
  for (const [a, b] of segs) verbinde(a, b);
  // the two ends join the net at the nearest street point (the segment is split there)
  const haenge = (p) => {
    let best = null;
    for (const [a, b] of segs) { const q = amStueck(p, a, b), d = abstand(p, q); if (!best || d < best.d) best = { d, q, a, b }; }
    if (!best || best.d > anschluss) return null;
    verbinde(best.a, best.q); verbinde(best.q, best.b); verbinde(p, best.q);
    return key(p);
  };
  const s = haenge(von), z = haenge(nach);
  if (!s || !z) return null;
  const dist = new Map([[s, 0]]), vor = new Map(), offen = new Set([s]), fertig = new Set();
  while (offen.size) {
    let u = null; for (const k of offen) if (u === null || dist.get(k) < dist.get(u)) u = k;
    offen.delete(u); if (u === z) break; fertig.add(u);
    for (const [v, d] of kanten.get(u)) { if (fertig.has(v)) continue; const nd = dist.get(u) + d; if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); vor.set(v, u); offen.add(v); } }
  }
  if (!dist.has(z)) return null;
  const weg = []; for (let k = z; k !== undefined; k = vor.get(k)) weg.push(knoten.get(k));
  return weg.reverse();
}

/**
 * The red light's trail from the door `tuer` to the Boni: along the streets to the nearest point of the data's trail
 * `spur`, then the trail itself (the points of the trail's own coordinate system, as are `tuer` and `segs`). Without a
 * connecting way (or one far longer than the straight line) the line goes straight.
 */
export function spurZurTuer(tuer, spur, segs = null) {
  let i0 = 0, d0 = Infinity;
  spur.forEach((p, i) => { const d = abstand(p, tuer); if (d < d0) { d0 = d; i0 = i; } });
  if (d0 < 3) return spur;
  const rest = spur.slice(i0), weg = wegAmNetz(tuer, spur[i0], segs);
  const lang = weg ? weg.reduce((s, p, i) => (i ? s + abstand(weg[i - 1], p) : 0), 0) : Infinity;
  if (!weg || lang > Math.max(40, d0 * 3)) return [tuer, ...rest];
  return [tuer, ...weg.slice(1, -1).filter((p) => abstand(p, tuer) > 0.5 && abstand(p, spur[i0]) > 0.5), ...rest];
}

/**
 * Points along a trail (a list of [x, y]) every `schritt` metres, from the point of the trail nearest to `ab` on to its
 * end (`vor`) or back to its start, for at most `lang` metres: what the red light draws ahead of the child, so the way
 * shows evenly (not only at the trail's sparse corners) and can be followed to the edge of the picture. Each entry is
 * { p: [x, y], s: metres from the first }.
 */
export function spurProben(pfad, ab, { vor = true, schritt = 3, lang = 90 } = {}) {
  if (!Array.isArray(pfad) || pfad.length < 2) return [];
  const cum = [0]; for (let i = 1; i < pfad.length; i++) cum.push(cum[i - 1] + abstand(pfad[i - 1], pfad[i]));
  let beste = { d: Infinity, s: 0 };
  for (let i = 0; i < pfad.length - 1; i++) { const q = amStueck(ab, pfad[i], pfad[i + 1]), d = abstand(ab, q); if (d < beste.d) beste = { d, s: cum[i] + abstand(pfad[i], q) }; }
  const wo = (s) => { let i = 0; while (i < pfad.length - 2 && cum[i + 1] < s) i++; const l = cum[i + 1] - cum[i] || 1, t = Math.max(0, Math.min(1, (s - cum[i]) / l)); return [pfad[i][0] + (pfad[i + 1][0] - pfad[i][0]) * t, pfad[i][1] + (pfad[i + 1][1] - pfad[i][1]) * t]; };
  const aus = [];
  for (let k = 0; k * schritt <= lang; k++) { const s = beste.s + (vor ? 1 : -1) * k * schritt; if (s < 0 || s > cum.at(-1)) break; aus.push({ p: wo(s), s: k * schritt }); }
  return aus;
}

/** Length of a trail (a list of [x, y]) in metres. */
export const weglaenge = (pfad) => (Array.isArray(pfad) ? pfad.reduce((s, p, i) => (i ? s + abstand(pfad[i - 1], p) : 0), 0) : 0);

/** Where on the trail `pfad` the point `ab` is nearest: { s: metres from the first point, d: distance to the trail, i: the piece, q: that point }. */
export function laengsAb(pfad, ab) {
  let beste = { s: 0, d: Infinity, i: 0, q: pfad?.[0] ?? ab }, lauf = 0;
  for (let i = 0; i < (pfad?.length ?? 0) - 1; i++) {
    const q = amStueck(ab, pfad[i], pfad[i + 1]), d = abstand(ab, q);
    if (d < beste.d) beste = { s: lauf + abstand(pfad[i], q), d, i, q };
    lauf += abstand(pfad[i], pfad[i + 1]);
  }
  return beste;
}

/** How far `p` is from the trail (metres); Infinity without one. */
export const abweichung = (pfad, p) => (pfad?.length > 1 ? laengsAb(pfad, p).d : Infinity);

/** The trail from the point of it nearest to `ab` on to its end: [that point, the corners after it]. */
export function restWeg(pfad, ab) {
  if (!Array.isArray(pfad) || pfad.length < 2) return pfad ? [...pfad] : [];
  const { i, q } = laengsAb(pfad, ab);
  return [q, ...pfad.slice(i + 1)].filter((p, k, l) => !k || abstand(p, l[k - 1]) > 0.05);
}

/**
 * The red thread's way from where the child stands (`von`) to the goal, along the streets (`segs`): along `basis` (a
 * trail in the direction of travel, e.g. the data's trail, or it backwards) from the child's nearest point on, with a
 * way over the streets to that point when the child is off it; without a `basis` the shortest way over the streets to
 * `ziel`. Straight where the streets do not lead. Always starts at `von`.
 */
export function fadenWeg({ von, basis = null, ziel = null, segs = null }) {
  const gerade = (a, b) => (abstand(a, b) > 0.05 ? [a, b] : [a]);
  if (Array.isArray(basis) && basis.length > 1) {
    const rest = restWeg(basis, von), d = abstand(von, rest[0]);
    if (d <= 2.5) return [von, ...rest.slice(1)];
    const anschluss = wegAmNetz(von, rest[0], segs), lang = anschluss ? weglaenge(anschluss) : Infinity;
    if (anschluss && lang <= Math.max(40, d * 3)) return [von, ...anschluss.slice(1, -1), ...rest];
    return [von, ...rest];
  }
  if (!ziel) return [von];
  const weg = wegAmNetz(von, ziel, segs), gl = abstand(von, ziel);
  if (weg && weglaenge(weg) <= Math.max(60, gl * 4)) return [von, ...weg.slice(1, -1), ziel];
  return gerade(von, ziel);
}
