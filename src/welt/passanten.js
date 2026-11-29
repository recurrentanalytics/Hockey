// Passers-by on the pavements. Who walks where follows rules and the day, not a hand:
//   the paths    the mapped footpaths (OpenStreetMap) and a line along every kerb, on the pavement side
//   the day      each walker's plan is made of building blocks (walk so far, stop a while, turn round), mixed
//                anew every day of the year from the walker's name and the date: the same day, the same plan
//   the time     where someone is, is a function of the clock alone. Nobody is simulated off screen: only
//                who is near the view (the "bubble") is drawn at all.
//   the figure   a walker the roaming figure comes close to stops and looks at it, then goes on.
// Rules: assets/welt/passanten.json. The upper part is pure (tests/passanten.test.mjs), the lower part draws.
import { streuung, innen, entlang } from './bodenzier.js';
import { tafelmass } from './bild.js';

// ------------------------------------------------------------------ the paths

const laenge = (l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);

/**
 * The walkable lines, in UTM metres: footpaths from OpenStreetMap and every kerb line moved `vomBord` metres onto
 * the pavement. Lines shorter than `mindest` metres, and stretches within `sperre` (court metres, the court and
 * the strip between game camera and court) are left out. Returns [{ punkte, laenge }].
 */
export function gehwege({ plan, wege, frame }, regeln) {
  const inFahrbahn = (p) => plan.fahrbahn.some((v) => innen(p, v));
  const [e0, n0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
  const gesperrt = ([e, n]) => { const a = (e - e0) * A[0] + (n - n0) * A[1], b = (e - e0) * B[0] + (n - n0) * B[1]; return regeln.sperre.some(([a0, b0, a1, b1]) => a >= a0 && a <= a1 && b >= b0 && b <= b1); };
  const roh = wege.features.filter((f) => f.geometry.type === 'LineString' && regeln.osm.includes(f.properties.highway)).map((f) => f.geometry.coordinates);
  // a kerb, moved onto the pavement: every metre a point, on the side away from the street
  for (const k of plan.kanten ?? []) {
    const linie = [];
    for (const q of entlang(k, regeln.raster)) {
      const n = [-q.t[1], q.t[0]], p1 = [q.p[0] + n[0] * regeln.vomBord, q.p[1] + n[1] * regeln.vomBord], p2 = [q.p[0] - n[0] * regeln.vomBord, q.p[1] - n[1] * regeln.vomBord];
      const p = inFahrbahn(p1) ? (inFahrbahn(p2) ? null : p2) : inFahrbahn(p2) ? p1 : null;
      if (p) linie.push(p); else if (linie.length) { roh.push(linie.splice(0)); }
    }
    if (linie.length) roh.push(linie);
  }
  // cut where a line enters a closed stretch, keep what is long enough
  const aus = [];
  for (const l of roh) {
    let stueck = [];
    for (const p of l) { if (gesperrt(p)) { if (stueck.length > 1) aus.push(stueck); stueck = []; } else stueck.push(p); }
    if (stueck.length > 1) aus.push(stueck);
  }
  return aus.map((punkte) => ({ punkte, laenge: laenge(punkte) })).filter((w) => w.laenge >= regeln.mindest);
}

// ------------------------------------------------------------------ the day of a walker

/**
 * The plan of a walker on a day: a path (by its length: long paths get more walkers), a start on it, a pace, and a
 * loop of building blocks: { art: 'gehen', meter } | { art: 'stehen', sekunden } | { art: 'umdrehen' }.
 */
export function tagesplan(name, tag, netz, figur, regeln) {
  const z = (k) => streuung(`${name}|${tag}|${k}`), summe = netz.reduce((s, w) => s + w.laenge, 0);
  let wahl = z('weg') * summe, weg = 0;
  while (weg < netz.length - 1 && wahl > netz[weg].laenge) { wahl -= netz[weg].laenge; weg++; }
  const bausteine = [];
  for (let i = 0; i < regeln.bausteine; i++) {
    const r = z(`b${i}`);
    bausteine.push({ art: 'gehen', meter: Math.round(8 + 50 * z(`m${i}`)) });
    if (r < regeln.stehen) bausteine.push({ art: 'stehen', sekunden: Math.round(3 + 12 * z(`s${i}`)) });
    else if (r < regeln.stehen + regeln.umdrehen) bausteine.push({ art: 'umdrehen' });
  }
  return { name, figur: figur.id, weg, start: z('start') * netz[weg].laenge, tempo: figur.tempo * (0.85 + 0.3 * z('tempo')), vor: z('richtung') < 0.5 ? 1 : -1, bausteine, versatz: z('zeit') * 600 };
}

/** Where a distance `s` along a path lies when walking back and forth on it: { p, richtung (unit) }. */
export function aufWeg(w, s) {
  const L = w.laenge, m = ((s % (2 * L)) + 2 * L) % (2 * L), zurueck = m > L, d = zurueck ? 2 * L - m : m;
  let rest = d;
  for (let i = 0; i + 1 < w.punkte.length; i++) {
    const a = w.punkte[i], b = w.punkte[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (rest <= l || i + 2 === w.punkte.length) {
      const u = l ? Math.min(1, rest / l) : 0, t = l ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [1, 0];
      return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], richtung: zurueck ? [-t[0], -t[1]] : t };
    }
    rest -= l;
  }
  return { p: w.punkte[0], richtung: [1, 0] };
}

/** Where a walker is at second `t` of the day: { p, richtung, geht }. Pure: the clock alone decides. */
export function wo(plan, netz, t) {
  const w = netz[plan.weg], dauer = plan.bausteine.reduce((s, b) => s + (b.art === 'gehen' ? b.meter / plan.tempo : b.art === 'stehen' ? b.sekunden : 0), 0);
  let zeit = t + plan.versatz, s = plan.start, vor = plan.vor;
  // one loop walked with the first step forward: how far it gets, and whether it ends facing the other way
  let weit = 0, v = 1;
  for (const b of plan.bausteine) { if (b.art === 'umdrehen') v = -v; else if (b.art === 'gehen') weit += v * b.meter; }
  const ganze = Math.floor(zeit / dauer);
  if (v === 1) s += vor * weit * ganze;                                      // every loop the same way
  else { if (ganze % 2) s += vor * weit; if (ganze % 2) vor = -vor; }        // there and back again
  zeit -= ganze * dauer;
  for (const b of plan.bausteine) {
    if (b.art === 'umdrehen') { vor = -vor; continue; }
    const lang = b.art === 'gehen' ? b.meter / plan.tempo : b.sekunden;
    if (zeit < lang) {
      const hier = s + (b.art === 'gehen' ? vor * zeit * plan.tempo : 0), ort = aufWeg(w, hier);
      return { p: ort.p, richtung: vor > 0 ? ort.richtung : [-ort.richtung[0], -ort.richtung[1]], geht: b.art === 'gehen' };
    }
    zeit -= lang;
    if (b.art === 'gehen') s += vor * b.meter;
  }
  const ort = aufWeg(w, s);
  return { p: ort.p, richtung: ort.richtung, geht: false };
}

/** The walkers of a scene: `anzahl` names, each with a figure in turn and a plan for the day. */
export function passanten(anzahl, tag, netz, regeln) {
  if (!netz.length) return [];
  return Array.from({ length: anzahl }, (_, i) => tagesplan(`passant${i}`, tag, netz, regeln.figuren[i % regeln.figuren.length], regeln));
}

/** From how far into or out of the picture a walker is shown from behind or in front, not from the side. */
export const ANSICHT = { grenze: 0.62 };

/**
 * How a walker shows itself to the camera: `blick` is where it walks or looks (UTM, any length), `rechts` the
 * camera's right on the ground (unit, [east, north]). Walking into the picture: 'hinten', out of it: 'vorn',
 * across: 'rechts' or 'links'.
 */
export function ansicht(blick, rechts, grenze = ANSICHT.grenze) {
  const l = Math.hypot(blick[0], blick[1]) || 1, b = [blick[0] / l, blick[1] / l];
  const quer = b[0] * rechts[0] + b[1] * rechts[1], hinein = -b[0] * rechts[1] + b[1] * rechts[0];
  if (hinein > grenze) return 'hinten';
  if (hinein < -grenze) return 'vorn';
  return quer >= 0 ? 'rechts' : 'links';
}

// ------------------------------------------------------------------ drawing (browser, CesiumJS)

/**
 * Put the walkers into `entities`. `bilder(id, k)` gives the frames of figure `id` for walker k as
 * { rechts, links } and, where the figure has them, { hinten, vorn } (recoloured: no figure twice). `mitte()` is the centre of the bubble (UTM), `figur()` the
 * roaming figure (UTM) or null, `kameraRechts()` the camera's right as a unit [east, north]. Returns
 * { aktiv (how many in the bubble), weg() }.
 */
export async function zeigePassanten({ Cesium, entities, plaene, netz, regeln, assets, bilder, pos, mitte, figur, kameraRechts, uhr = () => performance.now() / 1000, schatten = null }) {
  const stand = plaene.map(() => ({ halt: 0, seit: null, zuletzt: null }));
  let aktiv = 0;
  const ents = [];
  for (let k = 0; k < plaene.length; k++) {
    const pl = plaene[k], a = assets[pl.figur];
    if (!a) continue;
    const saetze = await bilder(pl.figur, k), h = a.worldHeight, w = (h * a.frame.w) / a.frame.h, st = stand[k];
    // time of the walker: the clock, minus the time it stood looking at the figure
    const jetzt = () => {
      const t = uhr();
      const f = figur?.();
      const lage = wo(pl, netz, t - st.halt);
      const nah = f && Math.hypot(f[0] - lage.p[0], f[1] - lage.p[1]) < regeln.schauen;
      if (st.zuletzt !== null && (nah || (st.seit !== null && t - st.seit < regeln.schauSekunden))) { st.halt += t - st.zuletzt; if (nah) st.seit = t; }
      st.zuletzt = t;
      return { ...lage, schaut: nah ? f : null };
    };
    let lage = jetzt(), stempel = -1;
    const aktuell = () => { const t = uhr(); if (t !== stempel) { stempel = t; lage = jetzt(); } return lage; };
    const imBlick = () => { const m = mitte(); return m && Math.hypot(m[0] - aktuell().p[0], m[1] - aktuell().p[1]) < regeln.blase; };
    const wurf = schatten?.bewegt(a, w, h); // its shadow walks along (figurenschatten.js)
    const e = entities.add({
      position: new Cesium.CallbackProperty(() => { const l = aktuell(); if (wurf) { wurf.zeige(imBlick()); wurf.ort(l.p); } return pos(l.p, 0); }, false),
      billboard: {
        image: new Cesium.CallbackProperty(() => {
          const l = aktuell(), r = kameraRechts(), blick = l.schaut ? [l.schaut[0] - l.p[0], l.schaut[1] - l.p[1]] : l.richtung;
          const sicht = ansicht(blick, r), quer = blick[0] * r[0] + blick[1] * r[1] >= 0 ? saetze.rechts : saetze.links;
          const satz = saetze[sicht] ?? quer; // from behind or in front where the figure has those pictures, else from the side
          return l.geht && !l.schaut ? satz[Math.floor(uhr() * 1000 / (a.frameMs ?? 125)) % satz.length] : satz[0];
        }, false),
        ...tafelmass(w, h), verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        show: new Cesium.CallbackProperty(() => imBlick(), false),
      },
      properties: { text: `${pl.name}: ${a.id}` },
    });
    ents.push({ e, imBlick, wurf });
  }
  return {
    get aktiv() { aktiv = ents.filter((x) => x.imBlick()).length; return aktiv; },
    weg() { for (const { e, wurf } of ents) { entities.remove(e); wurf?.weg(); } },
  };
}
