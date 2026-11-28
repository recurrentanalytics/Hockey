// Traces and small movement: what makes the quarter answer the figure and never stand quite still.
// - The figure stirs up what lies on the ground: leaves in autumn, a spray of snow in winter, drops on a wet street;
//   in snow its two skates leave a track behind it.
// - In the cold, breath rises from everyone who stands and watches, and smoke from the roofs.
// - By day a few birds circle over the square.
// Everything is a handful of small sprites drawn in code (as the falling leaves are, baeume.js), moved on the beat
// of the lived-in world. The upper part is pure and tested (tests/spuren.test.mjs); the lower part draws.
import { tafelmass } from './bild.js';
import { streuung } from '../bau/streuung.js';
import { LAUB } from './baeume.js';

/** The numbers: how many particles there are at most, and for each kind how it starts and moves. */
export const SPUREN = {
  teilchen: 150,
  // what the figure stirs up: particles per metre driven (`jeMeter`), how fast they start up and sideways (m/s),
  // how gravity takes them (m/s²), how long they live (s), how large they are (m)
  laub: { jeMeter: 2.2, hoch: [1.2, 2.8], seit: 1.6, fall: 5.5, dauer: [0.9, 1.5], groesse: 0.26 },
  schnee: { jeMeter: 6, hoch: [0.8, 2.0], seit: 1.1, fall: 7, dauer: [0.35, 0.6], groesse: 0.13 },
  nass: { jeMeter: 5, hoch: [1.2, 2.4], seit: 1.5, fall: 9, dauer: [0.3, 0.5], groesse: 0.12 },
  sprint: 1.5,
  // the track in the snow: two lines, `breit` metres apart, a point every `schritt` metres, `punkte` points long
  spur: { breit: 0.26, schritt: 0.3, punkte: 70 },
  // breath: below `unter` degrees, one cloud every `alle` seconds from everyone within `umkreis` metres
  atem: { unter: 4, alle: [2.6, 4.2], umkreis: 45, steigt: 0.28, dauer: 1.5, groesse: 0.42, hoechstens: 30 },
  // smoke: below `unter` degrees from every `jedes`-th house within `umkreis` metres, a puff every `alle` seconds
  rauch: { unter: 9, jedes: 3, umkreis: 140, alle: 0.8, steigt: 1.1, treibt: 0.6, dauer: 5.5, groesse: 1.5, hoechstens: 14 },
  // birds: how many by weather, circling `radius` metres out and `hoch` metres up, a wing beat every `schlag` seconds
  voegel: { je: { sun: 7, partly: 6, clouds: 4, rain: 1, snow: 2, fog: 0 }, radius: [22, 75], hoch: [28, 62], tempo: [5, 9], schlag: 0.22, abTag: 0.45, groesse: 1.3 },
};

/**
 * What the figure stirs up on this ground, or null: { art, jeMeter }. `boden`: { nass, schnee, laub } as bodenZustand
 * gives it (each 0 … 1). Snow covers everything; on a wet street it is water; otherwise leaves, as many as lie there.
 */
export function aufwirbeln(boden = {}) {
  if (boden.schnee > 0) return { art: 'schnee', jeMeter: SPUREN.schnee.jeMeter * boden.schnee };
  if (boden.nass > 0) return { art: 'nass', jeMeter: SPUREN.nass.jeMeter * boden.nass };
  if (boden.laub > 0) return { art: 'laub', jeMeter: SPUREN.laub.jeMeter * boden.laub };
  return null;
}

/** How many particles to let go for `strecke` metres driven: whole ones now, the rest carried on in `uebrig`. */
export function ausstoss(strecke, jeMeter, uebrig = 0) {
  const menge = strecke * jeMeter + uebrig, ganz = Math.floor(menge);
  return { anzahl: ganz, uebrig: menge - ganz };
}

/** The two skate lines of a track: for a point `en` driven along `r` (unit vector), the left and the right point. */
export function spurpunkte(en, r, breit = SPUREN.spur.breit) {
  const q = [-r[1] * breit / 2, r[0] * breit / 2];
  return [[en[0] + q[0], en[1] + q[1]], [en[0] - q[0], en[1] - q[1]]];
}

/** The houses that smoke: every `jedes`-th by its id, the nearest first, at most `hoechstens`. `haeuser`: [{ id, en, hoehe }]. */
export function schornsteine(haeuser, mitte, regel = SPUREN.rauch) {
  return haeuser.filter((h) => Math.floor(streuung(`${h.id}|rauch`) * regel.jedes) === 0)
    .map((h) => ({ ...h, weit: Math.hypot(h.en[0] - mitte[0], h.en[1] - mitte[1]) })).filter((h) => h.weit < regel.umkreis)
    .sort((a, b) => a.weit - b.weit).slice(0, regel.hoechstens);
}

/** The birds of a weather and a day: [{ radius, hoch, tempo (m/s; negative circles the other way), phase, mitte: [e, n] offset }]. */
export function vogelschwarm(look, tag = 0, tageslicht = 1) {
  const V = SPUREN.voegel, n = tageslicht < V.abTag ? 0 : V.je[look] ?? 0, z = (k, was) => streuung(`${k}|${Math.floor(tag)}|${was}`), zw = ([a, b], t) => a + (b - a) * t;
  return Array.from({ length: n }, (_, k) => ({ radius: zw(V.radius, z(k, 'radius')), hoch: zw(V.hoch, z(k, 'hoch')), tempo: zw(V.tempo, z(k, 'tempo')) * (z(k, 'sinn') < 0.5 ? 1 : -1),
    phase: z(k, 'phase') * 2 * Math.PI, mitte: [(z(k, 'e') - 0.5) * 50, (z(k, 'n') - 0.5) * 50] }));
}

// ------------------------------------------------------------------ drawing (browser, CesiumJS)

/** Put the traces into the scene. `pos(en, h)`: grid metres to the world. Returns { takt, atmer, daecher, zeige }. */
export function spuren({ Cesium, scene, pos }) {
  const bild = (w, h, male) => { const k = 4, c = Object.assign(document.createElement('canvas'), { width: w * k, height: h * k }), g = c.getContext('2d'); male((x, y, farbe) => { g.fillStyle = farbe; g.fillRect(x * k, y * k, k, k); }); return c.toDataURL(); };
  const wolke = (farbe, hell) => bild(6, 5, (p) => { for (const [x, y] of [[1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [1, 3], [2, 3], [3, 3], [4, 3], [2, 4], [3, 4]]) p(x, y, (x + y) % 3 === 0 ? hell : farbe); });
  const BILDER = {
    laub: LAUB.farben.map((f) => bild(3, 3, (p) => { for (const [x, y] of [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]]) p(x, y, f); })),
    schnee: [bild(2, 2, (p) => { p(0, 0, '#ffffff'); p(1, 0, '#eef3f8'); p(0, 1, '#eef3f8'); p(1, 1, '#ffffff'); }), bild(3, 3, (p) => { for (const [x, y] of [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]) p(x, y, '#ffffff'); })],
    nass: [bild(1, 2, (p) => { p(0, 0, '#dbe9f4'); p(0, 1, '#9fc2dd'); }), bild(2, 2, (p) => { p(0, 0, '#dbe9f4'); p(1, 1, '#b8d4e8'); })],
    atem: [wolke('#ffffff', '#e9f0f6')], rauch: [wolke('#b9bcc2', '#d6d8dc'), wolke('#a5a8af', '#c4c6cb')],
  };
  const vogelBild = [bild(7, 3, (p) => { for (const [x, y] of [[0, 0], [1, 1], [2, 1], [3, 2], [4, 1], [5, 1], [6, 0]]) p(x, y, '#2a2530'); }), bild(7, 3, (p) => { for (const [x, y] of [[0, 2], [1, 1], [2, 1], [3, 0], [4, 1], [5, 1], [6, 2]]) p(x, y, '#2a2530'); })];
  const tafeln = scene.primitives.add(new Cesium.BillboardCollection({ scene })), fern = pos([0, 0], -80);
  const DECK = Array.from({ length: 9 }, (_, i) => Cesium.Color.WHITE.withAlpha(i / 8)); // nine steps of fading, made once
  const pool = Array.from({ length: SPUREN.teilchen }, () => ({ tafel: tafeln.add({ position: fern, image: BILDER.schnee[0], show: false, ...tafelmass(0.2, 0.2) }), an: false }));
  const vogelTafeln = scene.primitives.add(new Cesium.BillboardCollection({ scene }));
  let voegel = [], vogelKennung = '', vogelZeit = 0;
  const linien = scene.primitives.add(new Cesium.PolylineCollection());
  const spurFarbe = Cesium.Material.fromType('Color', { color: Cesium.Color.fromCssColorString('#6f8196').withAlpha(0.8) });
  const spur = [0, 1].map(() => ({ punkte: [], linie: linien.add({ positions: [], width: 2.5, material: spurFarbe, show: false }) }));
  let spurLetzter = null, uebrig = 0, figurZuletzt = null, atmer = [], daecher = [], rauchZeit = 0, rauchWahl = [], rauchMitte = null;
  const zw = ([a, b]) => a + Math.random() * (b - a);
  const frei = () => pool.find((p) => !p.an) ?? null;
  const los = (art, en, z, v, dauer, groesse, fall, verblassen) => {
    const p = frei(); if (!p) return;
    const liste = BILDER[art], t = p.tafel;
    Object.assign(p, { an: true, e: en[0], n: en[1], z, ve: v[0], vn: v[1], vz: v[2], alter: 0, dauer, fall, verblassen });
    t.image = liste[Math.floor(Math.random() * liste.length)]; const m = tafelmass(groesse, groesse); t.width = m.width; t.height = m.height; t.scale = m.scale; t.color = DECK[8]; t.show = true;
  };
  return {
    /** Everyone who breathes: [{ en, hoehe }] (the sprites that stand, bibliothek.js). */
    atmer(liste) { atmer = liste.map((a) => ({ en: a.en, hoehe: a.hoehe, wann: Math.random() * SPUREN.atem.alle[1] })); },
    /** The houses, for the smoke: [{ id, en, hoehe }]. */
    daecher(liste) { daecher = liste; rauchMitte = null; },
    zeige(an) { tafeln.show = an; vogelTafeln.show = an; linien.show = an; },
    /**
     * One beat. `lage`: { figur: { en, faehrt, sprint } | null, boden, wind: [e, n] (m/s), temp, tag (0 … 1), look,
     * jahrestag, mitte: [e, n] }.
     */
    takt(dt, lage) {
      if (!(dt > 0)) return;
      const d = Math.min(dt, 0.2), f = lage.figur, wind = lage.wind ?? [0, 0];
      // ---- what the figure stirs up, and its track in the snow
      const wirbel = aufwirbeln(lage.boden);
      if (f && figurZuletzt && f.faehrt) {
        const weg = [f.en[0] - figurZuletzt[0], f.en[1] - figurZuletzt[1]], lang = Math.hypot(weg[0], weg[1]);
        if (lang > 1e-4 && lang < 3) {
          const r = [weg[0] / lang, weg[1] / lang];
          if (wirbel) {
            const S = SPUREN[wirbel.art], aus = ausstoss(lang, wirbel.jeMeter * (f.sprint ? SPUREN.sprint : 1), uebrig); uebrig = aus.uebrig;
            for (let i = 0; i < aus.anzahl; i++) { const seit = (Math.random() - 0.5) * 2 * S.seit; los(wirbel.art, [f.en[0] + (Math.random() - 0.5) * 0.4, f.en[1] + (Math.random() - 0.5) * 0.4], 0.08, [-r[0] * 0.8 - r[1] * seit, -r[1] * 0.8 + r[0] * seit, zw(S.hoch)], zw(S.dauer), S.groesse, S.fall, false); }
          }
          if (lage.boden?.schnee > 0 && (!spurLetzter || Math.hypot(f.en[0] - spurLetzter[0], f.en[1] - spurLetzter[1]) >= SPUREN.spur.schritt)) {
            spurLetzter = [...f.en];
            spurpunkte(f.en, r).forEach((p, i) => { const s = spur[i]; s.punkte.push(pos(p, 0.09)); if (s.punkte.length > SPUREN.spur.punkte) s.punkte.shift(); if (s.punkte.length > 1) { s.linie.positions = s.punkte; s.linie.show = true; } });
          }
        }
      }
      if (!(lage.boden?.schnee > 0) && spur[0].punkte.length) for (const s of spur) { s.punkte.length = 0; s.linie.show = false; spurLetzter = null; }
      figurZuletzt = f ? [...f.en] : null;
      // ---- breath in the cold: everyone near who stands, and the figure itself
      if (lage.temp <= SPUREN.atem.unter && lage.mitte) {
        const A = SPUREN.atem; let n = 0;
        for (const a of atmer) {
          if (n >= A.hoechstens) break;
          if (Math.hypot(a.en[0] - lage.mitte[0], a.en[1] - lage.mitte[1]) > A.umkreis) continue;
          n++; a.wann -= d;
          if (a.wann <= 0) { a.wann = zw(A.alle); los('atem', [a.en[0] + 0.15, a.en[1]], a.hoehe * 0.78, [wind[0] * 0.08, wind[1] * 0.08, A.steigt], A.dauer, A.groesse, 0, true); }
        }
      }
      // ---- smoke from the roofs when it is cold enough to heat
      if (lage.temp <= SPUREN.rauch.unter && lage.mitte && daecher.length) {
        const R = SPUREN.rauch;
        if (!rauchMitte || Math.hypot(lage.mitte[0] - rauchMitte[0], lage.mitte[1] - rauchMitte[1]) > 25) { rauchMitte = [...lage.mitte]; rauchWahl = schornsteine(daecher, rauchMitte); }
        rauchZeit -= d;
        if (rauchZeit <= 0) { rauchZeit = R.alle; for (const h of rauchWahl) if (Math.random() < 0.6) los('rauch', h.en, h.hoehe + 0.6, [wind[0] * R.treibt * 0.3, wind[1] * R.treibt * 0.3, R.steigt], R.dauer * (0.7 + 0.6 * Math.random()), R.groesse, 0, true); }
      }
      // ---- every particle on its way
      for (const p of pool) {
        if (!p.an) continue;
        p.alter += d;
        if (p.alter >= p.dauer || p.z < 0) { p.an = false; p.tafel.show = false; continue; }
        p.vz -= p.fall * d; p.e += p.ve * d; p.n += p.vn * d; p.z += p.vz * d;
        p.tafel.position = pos([p.e, p.n], Math.max(0.02, p.z));
        if (p.verblassen) p.tafel.color = DECK[Math.max(1, Math.round(8 * (1 - p.alter / p.dauer) * 0.8))];
      }
      // ---- birds over the square, by day
      const kennung = `${lage.look}|${Math.floor(lage.jahrestag ?? 0)}|${(lage.tag ?? 1) >= SPUREN.voegel.abTag}`;
      if (kennung !== vogelKennung && lage.mitte) {
        vogelKennung = kennung; vogelTafeln.removeAll();
        voegel = vogelschwarm(lage.look, lage.jahrestag, lage.tag ?? 1).map((v) => ({ ...v, tafel: vogelTafeln.add({ position: fern, image: vogelBild[0], ...tafelmass(SPUREN.voegel.groesse, (SPUREN.voegel.groesse * 3) / 7) }) }));
      }
      if (voegel.length && lage.platz) {
        vogelZeit += d; const bildNr = Math.floor(vogelZeit / SPUREN.voegel.schlag) % 2;
        for (const v of voegel) {
          v.phase += (v.tempo / v.radius) * d;
          v.tafel.position = pos([lage.platz[0] + v.mitte[0] + Math.cos(v.phase) * v.radius, lage.platz[1] + v.mitte[1] + Math.sin(v.phase) * v.radius], v.hoch + Math.sin(v.phase * 1.7) * 3);
          v.tafel.image = vogelBild[(bildNr + (v.radius > 45 ? 1 : 0)) % 2];
        }
      }
    },
    get lebendig() { return pool.filter((p) => p.an).length; }, get voegel() { return voegel.length; }, get spurLaenge() { return spur[0].punkte.length; },
  };
}
