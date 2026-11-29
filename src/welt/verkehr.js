// A few cars that drive, slowly, through the quarter. Like the passers-by, where a car is follows from the clock
// alone: it drives along a street on its right-hand lane, leaves the picture at the street's end, waits a while
// out of sight and comes back the other way. It stops for the roaming figure. Only cars near the view are shown.
// Rules: assets/welt/verkehr.json. The upper part is pure (tests/verkehr.test.mjs), the lower part moves the models
// that autos.js builds.
import { streuung } from './bodenzier.js';

const laenge = (l) => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);

/** The streets cars drive on (OpenStreetMap), long enough to be worth it: [{ punkte, laenge, name }]. */
export function strassen(wege, regeln) {
  return wege.features.filter((f) => f.geometry.type === 'LineString' && regeln.arten.includes(f.properties.highway))
    .map((f) => ({ punkte: f.geometry.coordinates, laenge: laenge(f.geometry.coordinates), name: f.properties.name ?? f.properties.highway, osm: f.properties.osm }))
    .filter((s) => s.laenge >= regeln.mindest);
}

/** A point `s` metres along a line, and its direction: { p, t }. */
export function auf(l, s) {
  let rest = Math.max(0, s);
  for (let i = 0; i + 1 < l.length; i++) {
    const a = l[i], b = l[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (rest <= d || i + 2 === l.length) { const u = d ? Math.min(1, rest / d) : 0, t = d ? [(b[0] - a[0]) / d, (b[1] - a[1]) / d] : [1, 0]; return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], t }; }
    rest -= d;
  }
  return { p: l[0], t: [1, 0] };
}

/** The cars of a day: each on a street (long ones and those near `mitte` more often), a pace, a wait, a type and a colour. */
export function fahrten(anzahl, tag, netz, regeln, mitte = null) {
  if (!netz.length) return [];
  // streets near the square more often: the weight of a street is its length, less the farther it lies
  const gewicht = (w) => { if (!mitte) return w.laenge; const m = auf(w.punkte, w.laenge / 2).p; return w.laenge * Math.exp(-Math.hypot(m[0] - mitte[0], m[1] - mitte[1]) / regeln.naehe); };
  const g = netz.map(gewicht), summe = g.reduce((s, x) => s + x, 0);
  return Array.from({ length: anzahl }, (_, i) => {
    const z = (k) => streuung(`fahrt${i}|${tag}|${k}`);
    let wahl = z('strasse') * summe, w = 0;
    while (w < netz.length - 1 && wahl > g[w]) { wahl -= g[w]; w++; }
    const typen = Object.entries(regeln.typen), summeT = typen.reduce((s, [, g]) => s + g, 0);
    let zt = z('typ') * summeT, typ = typen[0][0];
    for (const [k, g] of typen) { if (zt < g) { typ = k; break; } zt -= g; }
    return { name: `fahrt${i}`, strasse: w, tempo: regeln.tempo * (0.8 + 0.4 * z('tempo')), pause: regeln.pause[0] + (regeln.pause[1] - regeln.pause[0]) * z('pause'), versatz: z('zeit') * 3600, typ, farbe: regeln.farben[Math.floor(z('farbe') * regeln.farben.length)] };
  });
}

/**
 * Where a car is at second `t`: { p, achse, faehrt } or null while it is away. One pass is the street there, a
 * wait, the street back; the car keeps `spur` metres right of the middle of the street.
 */
export function wo(fahrt, netz, t, regeln) {
  const s = netz[fahrt.strasse], weg = s.laenge / fahrt.tempo, runde = 2 * (weg + fahrt.pause);
  let z = ((t + fahrt.versatz) % runde + runde) % runde;
  const hin = z < weg + fahrt.pause;
  if (!hin) z -= weg + fahrt.pause;
  if (z >= weg) return null; // waiting out of sight
  const d = z * fahrt.tempo, { p, t: richtung } = auf(s.punkte, hin ? d : s.laenge - d), achse = hin ? richtung : [-richtung[0], -richtung[1]];
  const rechts = [achse[1], -achse[0]];
  return { p: [p[0] + rechts[0] * regeln.spur, p[1] + rechts[1] * regeln.spur], achse, faehrt: true };
}

/**
 * The ice-cream van comes on warm summer afternoons: May to September, from half past two to half past five, in
 * sunshine at 16 °C and more. `monat` 0 … 11 as JavaScript counts.
 */
export function eiswagenDa({ stunde, monat, look, temp }, regeln) {
  const e = regeln.eiswagen;
  return monat >= e.monate[0] && monat <= e.monate[1] && stunde >= e.stunden[0] && stunde < e.stunden[1] && e.wetter.includes(look) && temp >= e.waerme;
}

/** The van's round: the street nearest the square, slowly, a short wait at its ends; pastel pink. */
export function eiswagenFahrt(netz, mitte, regeln) {
  if (!netz.length) return null;
  const d = (w) => { const m = auf(w.punkte, w.laenge / 2).p; return Math.hypot(m[0] - mitte[0], m[1] - mitte[1]); };
  const strasse = netz.reduce((best, w, i) => (d(w) < d(netz[best]) ? i : best), 0), e = regeln.eiswagen;
  return { name: 'eiswagen', strasse, tempo: e.tempo, pause: e.pause, versatz: 0, typ: 'liefer', farbe: e.farbe, eiswagen: true };
}

// ------------------------------------------------------------------ moving the models (browser)

/**
 * Drive the cars: `werkstatt.fahrzeug(typ, farbe)` makes a model (autos.js), `mitte()` is the centre of the
 * bubble (UTM) or null, `figur()` the roaming figure (UTM) or null. Call `takt()` every frame. Returns
 * { takt(), aktiv, weg() }.
 */
export function fahre({ werkstatt, plaene, netz, regeln, mitte, figur, uhr = () => Date.now() / 1000 }) {
  const autos = plaene.map((f) => ({ f, modell: null, halt: 0, zuletzt: null }));
  let aktiv = 0, imBild = [];
  return {
    takt() {
      const t = uhr(), m = mitte(), fig = figur();
      aktiv = 0; imBild = [];
      for (const a of autos) {
        let lage = wo(a.f, netz, t - a.halt, regeln);
        // the figure on the lane ahead: wait for it
        if (lage && fig) {
          const dx = fig[0] - lage.p[0], dy = fig[1] - lage.p[1], vor = dx * lage.achse[0] + dy * lage.achse[1], quer = Math.abs(-dx * lage.achse[1] + dy * lage.achse[0]);
          if (vor > 0 && vor < regeln.anhalten && quer < 2.5 && a.zuletzt !== null) { a.halt += t - a.zuletzt; lage = wo(a.f, netz, t - a.halt, regeln); }
        }
        a.zuletzt = t;
        const sichtbar = lage && m && Math.hypot(lage.p[0] - m[0], lage.p[1] - m[1]) < regeln.blase;
        if (sichtbar) {
          a.modell ??= werkstatt().fahrzeug(a.f.typ, a.f.farbe, a.f.eiswagen ? 'Eiswagen' : 'unterwegs');
          a.modell.setze(lage.p, lage.achse); a.modell.zeige(true); aktiv++; imBild.push({ name: a.f.name, eiswagen: !!a.f.eiswagen, ...lage });
        } else a.modell?.zeige(false);
      }
      return aktiv;
    },
    get aktiv() { return aktiv; },
    /** The cars in the bubble this frame: [{ name, p, achse }] (for the console and tests). */
    get sichtbar() { return imBild; },
    weg() { for (const a of autos) a.modell?.weg(); },
  };
}

/** Headlights: how far ahead of a car its light falls on the road and how wide the pool is, in metres. */
export const SCHEINWERFER = { vor: 5, weite: 5.5, hoechstens: 3 };

/**
 * Where the headlights of the cars in view fall: [{ p (UTM), weite }], the cars nearest to `mitte` first, at most
 * SCHEINWERFER.hoechstens (the colour grade has eight places for lights, the street lamps want theirs too).
 */
export function scheinwerfer(sichtbar, mitte = null) {
  const nah = (a) => (mitte ? Math.hypot(a.p[0] - mitte[0], a.p[1] - mitte[1]) : 0);
  return [...sichtbar].filter((a) => a.faehrt !== false).sort((a, b) => nah(a) - nah(b)).slice(0, SCHEINWERFER.hoechstens)
    .map((a) => ({ p: [a.p[0] + a.achse[0] * SCHEINWERFER.vor, a.p[1] + a.achse[1] * SCHEINWERFER.vor], weite: SCHEINWERFER.weite }));
}

/**
 * How many of the scene's people and cars are out, by the light and the weather (0 … 1, in quarters): fewer at
 * night, in rain and snow. `v` is the environment's visuals, `look` its weather.
 */
export function draussen(v, look) {
  const licht = 0.25 + 0.75 * Math.min(1, Math.max(0, v?.day ?? 1)), wetter = { rain: 0.45, snow: 0.6, fog: 0.8 }[look] ?? 1;
  return Math.max(0.25, Math.round(licht * wetter * 4) / 4);
}
