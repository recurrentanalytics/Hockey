// Parked cars: small 3D models with a pixel texture, standing in the bays the ground marks (bodenzier.js, buchten).
// A model, not a sprite: a sprite turns to the camera, a parked car must stay along its kerb.
//
// A car is built from convex side profiles pushed across its width (body, cabin, wheels). Its picture is drawn here
// from the same profiles, on the scenery's pixel scale (12.5 px a metre, assets/welt/massstab.json), so every outline
// lands on an edge of the model. The paint is a key colour in the picture; each car brings its own colour, so no two
// neighbours look the same. Rules: assets/welt/autos.json. The upper part is pure (tests/autos.test.mjs).
import { streuung } from './bodenzier.js';

export const PX = 12.5;

// ------------------------------------------------------------------ the shapes

/** Profile helpers: a box with cut corners, in (x along the car, z up), counter-clockwise. */
const kasten = (x0, x1, z0, z1, vu = 0, vo = 0, hu = 0, ho = 0) => [[x0 + hu, z0], [x1 - vu, z0], [x1, z0 + vu], [x1, z1 - vo], [x1 - vo, z1], [x0 + ho, z1], [x0, z1 - ho], [x0, z0 + hu]]
  .filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]).filter((p, i, a) => !(i === a.length - 1 && p[0] === a[0][0] && p[1] === a[0][1]));
const kabine = (xh, xv, z0, z1, schraegV, schraegH) => [[xh, z0], [xv, z0], [xv - schraegV, z1], [xh + schraegH, z1]];
const rad = (cx, r) => Array.from({ length: 8 }, (_, i) => { const w = ((i + 0.5) / 8) * 2 * Math.PI; return [cx + Math.cos(w) * r, r + Math.sin(w) * r]; });

/**
 * The types of a style: length, width, wheels and the profiles of body and cabin (the front is +x). Styles are the
 * owner's choice (numbered comparison sheet); their numbers stay as they were shown.
 */
export function typen(stil) {
  const n = stil >= 3, s = n ? 0.84 : 1, hoch = n ? 1.12 : 1, rr = n ? 1.18 : 1;
  const def = (name, L, W, H, r, belt, kab, hauben) => {
    L *= s; H *= hoch; r *= rr;
    const z0 = r * 0.85, x = L / 2, wx = x - Math.max(r + 0.25, L * (n ? 0.17 : 0.19));
    const fase = stil === 1 ? 0 : n ? 0.36 : 0.14;
    const koerper = kasten(-x, x, z0, belt * hoch, fase, fase * 0.8, fase * 0.6, fase * 0.6);
    const [kh, kv, sv, sh] = kab.map((v, i) => (i < 2 ? v * L : v * (stil === 1 ? 0.25 : n ? 1.2 : 1)));
    const kabineP = kabine(kh, kv, belt * hoch, H, sv, sh);
    return { name, laenge: L, breite: W, hoehe: H, rad: { r, x: [-wx, wx] }, belt: belt * hoch, kabineBreite: W * (n ? 0.84 : 0.9), koerper, kabine: kabineP, hauben };
  };
  return {
    klein: def('Kleinwagen', 3.7, 1.7, 1.48, 0.3, 0.9, [-0.42, 0.18, 0.55, 0.3], true),
    kombi: def('Kombi', 4.6, 1.8, 1.48, 0.32, 0.92, [-0.46, 0.14, 0.6, 0.12], true),
    liefer: def('Lieferwagen', 5.1, 2.0, 2.2, 0.34, 1.0, [-0.5, 0.3, 0.35, 0.02], false),
  };
}

/** A tube from a to b of thickness d, as a convex counter-clockwise profile. */
const rohr = ([ax, az], [bx, bz], d) => {
  const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * (d / 2), nz = ((bx - ax) / l) * (d / 2);
  const p = [[ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz], [ax + nx, az + nz]];
  const flaeche = p.reduce((s, [x, z], i) => s + x * p[(i + 1) % 4][1] - p[(i + 1) % 4][0] * z, 0);
  return flaeche < 0 ? p.reverse() : p;
};

/** A bicycle, in the same scale and frame as the cars: thin tubes in paint, wheels you can see through. */
export function fahrrad(stil = 3) {
  const n = stil >= 3, r = n ? 0.31 : 0.34, wx = n ? 0.48 : 0.52;
  const bb = [-0.04, r * 0.9], sattel = [-0.2, 0.84], kopfO = [0.36, 0.86], kopfU = [0.4, 0.68], hinten = [-wx, r], vorn = [wx, r];
  const d = n ? 0.055 : 0.045, y = [-0.022, 0.022];
  const rahmen = [rohr(bb, sattel, d), rohr(sattel, kopfO, d), rohr(bb, kopfU, d), rohr(bb, hinten, d * 0.8), rohr(sattel, hinten, d * 0.7), rohr(kopfU, vorn, d * 0.8), rohr(kopfU, kopfO, d * 1.1)];
  return {
    name: 'Fahrrad', fahrrad: true, laenge: 2 * (wx + r), breite: 0.6, hoehe: 0.98, rad: { r, x: [-wx, wx] }, belt: 0, kabineBreite: 0,
    teile: [
      ...rahmen.map((profil) => ({ profil, y0: y[0], y1: y[1], rolle: 'rahmen' })),
      { profil: kasten(-0.33, -0.08, 0.86, 0.93, 0.03, 0.02, 0.03, 0.02), y0: -0.07, y1: 0.07, rolle: 'dunkel' },     // saddle
      { profil: rohr([0.36, 0.86], [0.33, 0.95], 0.05), y0: -0.025, y1: 0.025, rolle: 'dunkel' },                        // stem
      { profil: kasten(0.29, 0.36, 0.93, 0.98), y0: -0.3, y1: 0.3, rolle: 'dunkel' },                                       // handlebar
      ...[hinten, vorn].map(([x]) => ({ profil: rad(x, r), y0: -0.03, y1: 0.03, rolle: 'rad', mitte: [x, r] })),
    ],
  };
}

/** Convex hull of points, counter-clockwise (monotone chain). */
export function huelle(punkte) {
  const p = [...new Map(punkte.map((q) => [q.join(), q])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const unten = [], oben = [];
  for (const q of p) { while (unten.length >= 2 && kreuz(unten.at(-2), unten.at(-1), q) <= 0) unten.pop(); unten.push(q); }
  for (const q of [...p].reverse()) { while (oben.length >= 2 && kreuz(oben.at(-2), oben.at(-1), q) <= 0) oben.pop(); oben.push(q); }
  return [...unten.slice(0, -1), ...oben.slice(0, -1)];
}

/**
 * A type drawn by its side picture (a SpriteCook sprite, facing right): the height follows the picture, body and
 * cabin become the convex hulls of what the picture shows below and above the belt line, the wheels are in the
 * picture. `deckt(x, y)` says whether a pixel of the w × h picture is opaque.
 */
export function mitBild(t, deckt, w, h) {
  const H = (t.laenge * h) / w, belt = (t.belt / t.hoehe) * H, unten = [], oben = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!deckt(x, y)) continue;
    const ecken = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].map(([u, v]) => [(u / w) * t.laenge - t.laenge / 2, H - (v / h) * H]);
    for (const e of ecken) { if (e[1] <= belt + 1e-9) unten.push(e); if (e[1] >= belt - 1e-9) oben.push(e); }
  }
  // the belt line itself belongs to both: cut each hull flat there
  const schnitt = (liste, z) => liste.map(([x, zz]) => [x, Math.abs(zz - z) < (H / h) * 0.6 ? z : zz]);
  return { ...t, hoehe: H, belt, koerper: huelle(schnitt(unten, belt)), kabine: huelle(schnitt(oben, belt)), bild: { w, h }, ohneRaeder: true };
}

/** A bicycle drawn by its side picture: a thin slab, outlined by the picture; what is see-through in the picture is gone. */
export function fahrradBild(deckt, w, h, laenge = 1.6) {
  const H = (laenge * h) / w, punkte = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (deckt(x, y)) for (const [u, v] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) punkte.push([(u / w) * laenge - laenge / 2, H - (v / h) * H]);
  return { name: 'Fahrrad', fahrrad: true, laenge, breite: 0.6, hoehe: H, rad: { r: 0.3, x: [] }, belt: 0, kabineBreite: 0, bild: { w, h }, teile: [{ profil: huelle(punkte), y0: -0.025, y1: 0.025, rolle: 'flach' }] };
}

/** The parts of a car: [{ profil, y0, y1, rolle }]. */
export function teile(t) {
  if (t.teile) return t.teile;
  const w = t.breite / 2, k = t.kabineBreite / 2, aus = [{ profil: t.koerper, y0: -w, y1: w, rolle: 'koerper' }, { profil: t.kabine, y0: -k, y1: k, rolle: 'kabine' }];
  if (!t.ohneRaeder) for (const x of t.rad.x) for (const [y0, y1] of [[-w - 0.02, -w + 0.2], [w - 0.2, w + 0.02]]) aus.push({ profil: rad(x, t.rad.r), y0, y1, rolle: 'rad', mitte: [x, t.rad.r] });
  aus.push({ profil: [[-t.laenge / 2 + 0.1, 0.01], [t.laenge / 2 - 0.1, 0.01], [t.laenge / 2 - 0.1, 0.03], [-t.laenge / 2 + 0.1, 0.03]], y0: -w + 0.05, y1: w - 0.05, rolle: 'schatten' });
  return aus;
}

const innenProfil = (pr, x, z) => { // convex, counter-clockwise
  for (let i = 0; i < pr.length; i++) { const [ax, az] = pr[i], [bx, bz] = pr[(i + 1) % pr.length]; if ((bx - ax) * (z - az) - (bz - az) * (x - ax) < -1e-9) return false; }
  return true;
};

/**
 * The mesh of a type, in the car's own metres (x forward, y left, z up), with texture coordinates on the atlas
 * `lage` (where each type's views lie, from atlasLage). Returns { positionen, normalen, st, indizes }.
 */
export function netz(t, lage, atlas) {
  const P = [], N = [], S = [], I = [], L = lage;
  const uv = (rolle, teil, [x, y, z], [nx, ny, nz]) => {
    const px = (r, u, v) => [(r.x + u) / atlas.w, 1 - (r.y + v) / atlas.h];
    if (rolle === 'schatten') return px(L.schatten, 1, 1);
    if (rolle === 'rahmen') return px(L.lack, 1, 1);
    if (rolle === 'dunkel') return px(L.reifen, 1, 1);
    if (rolle === 'rad') {
      if (Math.abs(ny) > 0.9) return px(L.rad, ((x - teil.mitte[0]) / (2 * t.rad.r) + 0.5) * L.rad.w, (0.5 - (z - teil.mitte[1]) / (2 * t.rad.r)) * L.rad.h);
      return px(L.reifen, 1, 1);
    }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const seite = () => (t.bild ? px(L.seite, ((x + t.laenge / 2) / t.laenge) * L.seite.w, ((t.hoehe - z) / t.hoehe) * L.seite.h) : px(L.seite, 2 + (x + t.laenge / 2) * PX, 2 + (t.hoehe - z) * PX));
    if (rolle === 'flach') return ay > 0.9 ? seite() : px(L.leer, 1, 1); // a bicycle: only its picture, its edges are see-through
    if (ay >= ax && ay >= az) return seite();
    if (ax >= az) { const r = nx > 0 ? L.vorn : L.hinten; return px(r, 2 + (t.breite / 2 - y * Math.sign(nx)) * PX, 2 + (t.hoehe - z) * PX); }
    return px(L.oben, 2 + (x + t.laenge / 2) * PX, 2 + (t.breite / 2 - y) * PX);
  };
  const ecke = (p, n, rolle, teil) => { P.push(...p); N.push(...n); S.push(...uv(rolle, teil, p, n)); return P.length / 3 - 1; };
  for (const teil of teile(t)) {
    const { profil: pr, y0, y1, rolle } = teil, m = pr.length;
    // the sides round the profile
    for (let i = 0; i < m; i++) {
      const [ax, az] = pr[i], [bx, bz] = pr[(i + 1) % m], l = Math.hypot(bx - ax, bz - az);
      if (l < 1e-6) continue;
      const n = [(bz - az) / l, 0, -(bx - ax) / l]; // outward for a counter-clockwise profile
      const a = ecke([ax, y0, az], n, rolle, teil), b = ecke([bx, y0, bz], n, rolle, teil), c = ecke([bx, y1, bz], n, rolle, teil), d = ecke([ax, y1, az], n, rolle, teil);
      I.push(a, b, c, a, c, d);
    }
    // the two caps
    for (const [y, ny] of [[y0, -1], [y1, 1]]) {
      const ids = pr.map(([x, z]) => ecke([x, y, z], [0, ny, 0], rolle, teil));
      for (let i = 1; i + 1 < m; i++) I.push(ids[0], ids[i], ids[i + 1]);
    }
  }
  return { positionen: new Float64Array(P), normalen: new Float32Array(N), st: new Float32Array(S), indizes: P.length / 3 < 65536 ? new Uint16Array(I) : new Uint32Array(I) };
}

/** Where each type's views lie on the atlas (pixels): side, front, back, top, wheel; and two plain swatches. */
export function atlasLage(alle) {
  const lage = {}; let y = 0, breit = 0;
  for (const [name, t] of Object.entries(alle)) {
    const L = Math.ceil(t.laenge * PX) + 4, W = Math.ceil(t.breite * PX) + 4, H = Math.ceil(t.hoehe * PX) + 4, R = Math.ceil(2 * t.rad.r * PX) + 2;
    const sw = t.bild ? t.bild.w : L, sh = t.bild ? t.bild.h : H;
    if (t.teile && t.bild) { // a flat thing drawn only by its picture
      lage[name] = { seite: { x: 0, y, w: sw, h: sh }, leer: { x: sw + 1, y, w: 2, h: 2 } };
      breit = Math.max(breit, sw + 4); y += sh + 1; continue;
    }
    const r = { seite: { x: 0, y, w: sw, h: Math.max(sh, 1) }, vorn: { x: sw + 1, y, w: W, h: H }, hinten: { x: sw + W + 2, y, w: W, h: H }, oben: { x: sw + 2 * W + 3, y, w: L, h: W }, rad: { x: sw + L + 2 * W + 4, y, w: R, h: R } };
    r.reifen = { x: r.rad.x, y: y + R + 1, w: 2, h: 2 }; r.schatten = { x: r.rad.x + 3, y: y + R + 1, w: 2, h: 2 }; r.lack = { x: r.rad.x + 6, y: y + R + 1, w: 2, h: 2 };
    lage[name] = r; breit = Math.max(breit, r.rad.x + R + 1, r.lack.x + 3); y += Math.max(sh, H, W, R + 4) + 1;
  }
  return { lage, w: breit, h: y };
}

// ------------------------------------------------------------------ where cars stand

/**
 * Parking spaces from the marked bays: a car stands between two separators of the same kerb that lie one bay
 * apart, and not where a bicycle stand is mapped (`frei`). Returns [{ p (UTM centre), achse (unit, the car's forward), laenge, breite, schluessel }].
 */
export function stellplaetze(buchten, { umkreis = Infinity, mitte = [0, 0], frei = [] } = {}) {
  const aus = [];
  for (let i = 0; i + 1 < buchten.length; i++) {
    const a = buchten[i], b = buchten[i + 1];
    if (a.kante !== b.kante || a.richtung !== b.richtung) continue;
    const d = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
    if (Math.abs(d - a.laenge) > 0.05) continue;
    const quer = a.richtung !== 'parallel', tief = quer ? a.tiefe : 2.0;
    const p = [a.p[0] + a.t[0] * a.laenge / 2 + a.n[0] * (tief / 2 + 0.05), a.p[1] + a.t[1] * a.laenge / 2 + a.n[1] * (tief / 2 + 0.05)];
    if (Math.hypot(p[0] - mitte[0], p[1] - mitte[1]) > umkreis) continue;
    if (frei.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 3.5)) continue; // a bay turned into a bicycle stand
    // parallel: along the kerb, in its direction of travel; across: nose to the kerb
    const achse = quer ? [-a.n[0], -a.n[1]] : a.t;
    // where two kerb lines lie close (a narrow island, a doubled edge), the first space keeps its place
    if (aus.some((x) => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < 2.3)) continue;
    aus.push({ p, achse, laenge: quer ? a.tiefe : a.laenge, breite: quer ? a.laenge : 2.0, schluessel: `${a.p[0].toFixed(1)}|${a.p[1].toFixed(1)}`, kante: a.kante });
  }
  return aus;
}

/**
 * Who parks where, for a scene filled to `fuelle`: each space draws a number once; spaces whose number is under the
 * fill are taken, so a fuller scene keeps every car of an emptier one. Type and colour by the space, and never the
 * same colour as the space in front. Returns [{ ...platz, typ, farbe }].
 */
export function besetze(plaetze, fuelle, regeln) {
  const typen = Object.entries(regeln.typen), summe = typen.reduce((s, [, w]) => s + w, 0);
  // every space has its car whether it is there or not, so a car keeps its colour in every scene
  let vorher = null;
  const alle = plaetze.map((pl) => {
    let z = streuung(`${pl.schluessel}|typ`) * summe, typ = typen[0][0];
    for (const [name, w] of typen) { if (z < w) { typ = name; break; } z -= w; }
    if (pl.laenge < 5) typ = 'klein'; // a short bay (across the kerb) takes a small car
    let f = Math.floor(streuung(`${pl.schluessel}|farbe`) * regeln.farben.length);
    if (vorher && vorher.kante === pl.kante && regeln.farben[f] === vorher.farbe) f = (f + 1) % regeln.farben.length;
    return (vorher = { ...pl, typ, farbe: regeln.farben[f] });
  });
  return alle.filter((a) => streuung(`${a.schluessel}|parkt`) < fuelle);
}

/** The outline of each car on the ground, as segments [ax, ay, bx, by] in the units `zu` gives (court metres for the obstacles). */
export function grundrisse(autos, stil, zu = (p) => p) {
  const alle = typen(stil);
  return autos.filter((a) => alle[a.typ]).flatMap((a) => {
    const t = alle[a.typ], L = t.laenge / 2, W = t.breite / 2, q = [-a.achse[1], a.achse[0]];
    const e = [[L, W], [L, -W], [-L, -W], [-L, W]].map(([u, v]) => zu([a.p[0] + a.achse[0] * u + q[0] * v, a.p[1] + a.achse[1] * u + q[1] * v]));
    return e.map((p, i) => [...p, ...e[(i + 1) % 4]]);
  });
}

/**
 * Bicycles at the mapped stands (amenity=bicycle_parking): as many places as the stand has (capacity, at most
 * `regeln.max`), in a row along the nearest kerb or path, at the stand as the art library places it (`stelle`), each bike across it and a little staggered, the row kept
 * off the kerb. A share `fuelle` is taken, the same way as the cars. Returns [{ p, achse, typ, farbe, schluessel, kante }].
 */
export function fahrraeder(ausstattung, linien, regeln, fuelle, { umkreis = Infinity, mitte = [0, 0], stelle = (p) => p } = {}) {
  const aus = [];
  ausstattung.features.forEach((f, fi) => {
    if (f.properties.amenity !== 'bicycle_parking' || f.geometry.type !== 'Point') return;
    let p = f.geometry.coordinates;
    if (Math.hypot(p[0] - mitte[0], p[1] - mitte[1]) > umkreis) return;
    p = stelle(p); // where the art library put the stand (a stand mapped on the carriageway stands behind the kerb)
    let t = [1, 0], best = null;
    for (const l of linien) for (let i = 0; i + 1 < l.length; i++) {
      const a = l[i], v = [l[i + 1][0] - a[0], l[i + 1][1] - a[1]], l2 = v[0] * v[0] + v[1] * v[1];
      if (!l2) continue;
      const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / l2)), q = [a[0] + v[0] * u, a[1] + v[1] * u], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < regeln.fang && (!best || d < best.d)) best = { q, d, t: [v[0] / Math.sqrt(l2), v[1] / Math.sqrt(l2)] };
    }
    if (best) {
      t = best.t;
      if (best.d < 1.15) { const w = best.d > 0.01 ? [(p[0] - best.q[0]) / best.d, (p[1] - best.q[1]) / best.d] : [-t[1], t[0]]; p = [best.q[0] + w[0] * 1.15, best.q[1] + w[1] * 1.15]; }
    }
    const n = Math.min(regeln.max, parseInt(f.properties.capacity, 10) || 4), quer = [-t[1], t[0]];
    let vorher = null;
    for (let i = 0; i < n; i++) {
      const s = (i - (n - 1) / 2) * regeln.abstand, versatz = i % 2 ? 0.14 : -0.14, schluessel = `${f.properties.osm ?? fi}|${i}`;
      let farbe = regeln.farben[Math.floor(streuung(`${schluessel}|farbe`) * regeln.farben.length)];
      if (farbe === vorher) farbe = regeln.farben[(regeln.farben.indexOf(farbe) + 1) % regeln.farben.length];
      vorher = farbe;
      if (streuung(`${schluessel}|steht`) >= fuelle) continue;
      aus.push({ p: [p[0] + t[0] * s + quer[0] * versatz, p[1] + t[1] * s + quer[1] * versatz], achse: quer, typ: 'fahrrad', farbe, schluessel, kante: `rad${fi}` });
    }
  });
  return aus;
}

// ------------------------------------------------------------------ drawing (browser, CesiumJS)

const KONTUR = '#2a1d1a', GLAS = '#4f6b7d', GLAS_HELL = '#9fc0d0', REIFEN = '#2f2b2e', FELGE = '#b9b3a4', LICHT = '#fff4c2', ROT = '#d64933', SCHILD = '#f7efdc', SCHATTEN = '#1d1816';
/** The pixels of a picture (an image or canvas): { w, h, data }. */
export function pixel(bild) {
  const w = bild.width, h = bild.height, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bild, 0, 0);
  return { w, h, data: g.getImageData(0, 0, w, h).data };
}
/** Is a colour the green paint of the side pictures (#3cb043 and its shades)? */
export function istLack(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx < 40 || (mx - mn) / mx < 0.3 || g !== mx) return false;
  const h = 60 * (2 + (b - r) / (mx - mn)); // hue, green sector
  return h > 75 && h < 165;
}
/** The key colour of paint: blue 255, green 0; red carries the shade (128 the plain paint). */
const LACK = (schatten = 128) => `rgb(${schatten},0,255)`;

/** The atlas of a style: every type's side, front, back, top and wheel, drawn from its profiles. */
export function zeichneAtlas(alle, stil, bilder = {}) {
  const { lage, w, h } = atlasLage(alle), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
  const legeBild = (name) => { // a side picture: its green paint becomes the key colour, so every car gets its own
    const r = lage[name].seite, d = pixel(bilder[name]);
    const ziel = g.createImageData(r.w, r.h);
    for (let i = 0; i < d.data.length; i += 4) {
      const [R, G, B, A] = [d.data[i], d.data[i + 1], d.data[i + 2], d.data[i + 3]];
      ziel.data.set(istLack(R, G, B) ? [Math.max(30, Math.min(235, Math.round((Math.max(R, G, B) / 176) * 128))), 0, 255, A] : [R, G, B, A], i);
    }
    g.putImageData(ziel, r.x, r.y);
  };
  const dick = stil === 4 ? 2 : 1;
  const raster = (r, innen, farbe) => { // a view: innen(x, y) in pixels of the view says inside; farbe gives the colour
    const drin = (x, y) => x >= 0 && y >= 0 && x < r.w && y < r.h && innen(x, y);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      let f = null;
      if (!drin(x, y)) f = KONTUR;
      else {
        let rand = false;
        for (let dy = -dick; dy <= dick && !rand; dy++) for (let dx = -dick; dx <= dick; dx++) if ((dx || dy) && Math.abs(dx) + Math.abs(dy) <= dick && !drin(x + dx, y + dy)) { rand = true; break; }
        f = rand ? KONTUR : farbe(x, y);
      }
      g.fillStyle = f; g.fillRect(r.x + x, r.y + y, 1, 1);
    }
  };
  for (const [name, t] of Object.entries(alle)) {
    if (t.teile && t.bild) { legeBild(name); continue; } // a bicycle by its picture: the slab's edges take the clear swatch
    if (t.fahrrad) { // a bicycle: only its wheels have a picture, a dark ring you see through; frame and saddle are swatches
      const R = lage[name].rad;
      for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) { const d = Math.hypot(x + 0.5 - R.w / 2, y + 0.5 - R.h / 2) / (R.w / 2); if (d > 0.66 && d <= 1.05) { g.fillStyle = REIFEN; g.fillRect(R.x + x, R.y + y, 1, 1); } else if (d < 0.2) { g.fillStyle = FELGE; g.fillRect(R.x + x, R.y + y, 1, 1); } }
      for (const [k, f] of [['reifen', REIFEN], ['schatten', SCHATTEN], ['lack', LACK(140)]]) { g.fillStyle = f; g.fillRect(lage[name][k].x, lage[name][k].y, 2, 2); }
      continue;
    }
    const L = lage[name], mx = (x) => (x - 2) / PX - t.laenge / 2, mz = (y) => t.hoehe - (y - 2 + 0.5) / PX, my = (x) => t.breite / 2 - (x - 2 + 0.5) / PX;
    const [kh, kv] = [Math.min(...t.kabine.map((p) => p[0])), Math.max(...t.kabine.map((p) => p[0]))];
    const dachV = Math.max(...t.kabine.filter((p) => p[1] > t.belt + 0.01).map((p) => p[0])), dachH = Math.min(...t.kabine.filter((p) => p[1] > t.belt + 0.01).map((p) => p[0]));
    // side: the picture, if there is one; otherwise drawn: body, cabin with windows and a pillar, door gaps, lights, wheel arches
    if (t.bild) legeBild(name); else raster(L.seite, (x, y) => { const X = mx(x + 0.5), Z = mz(y); return innenProfil(t.koerper, X, Z) || innenProfil(t.kabine, X, Z); }, (x, y) => {
      const X = mx(x + 0.5), Z = mz(y);
      for (const wx of t.rad.x) { const d = Math.hypot(X - wx, Z - t.rad.r); if (d < t.rad.r + 0.09) return d > t.rad.r - 0.02 ? KONTUR : LACK(55); } // the arch: a dark ring, the wheel inside
      if (innenProfil(t.kabine, X, Z) && Z > t.belt + 0.06) {
        const innen = [[0.09, 0], [-0.09, 0], [0, 0.09]].every(([dx, dz]) => innenProfil(t.kabine, X + dx, Z + dz)) && Z < t.hoehe - 0.08;
        const saeule = Math.abs(X - (t.hauben ? (kh + kv) / 2 - 0.1 : kh + 0.55)) < 0.06;
        if (!innen || saeule) return LACK(95);
        return (x + y) % 9 === 0 || (x + y) % 9 === 1 ? GLAS_HELL : GLAS;
      }
      if (X > t.laenge / 2 - 0.12 && Z > t.belt - 0.28 && Z < t.belt - 0.08) return LICHT;
      if (X < -t.laenge / 2 + 0.12 && Z > t.belt - 0.28 && Z < t.belt - 0.08) return ROT;
      const tueren = t.hauben ? [kh + 0.05, (kh + kv) / 2 - 0.1, kv + 0.05] : [kh + 0.55, kv - 0.05];
      if (Z > t.rad.r * 0.9 && tueren.some((tx) => Math.abs(X - tx) < 0.04)) return LACK(70);
      if (Math.abs(Z - (t.belt - 0.04)) < 0.04) return LACK(175); // the light on the shoulder
      return Z < t.rad.r * 0.85 + 0.12 ? LACK(100) : LACK(128);
    });
    // front and back: cabin above the body, glass, lights at the corners, plate
    const fb = (r, vorn) => raster(r, (x, y) => { const Y = my(x), Z = mz(y); return (Math.abs(Y) <= t.breite / 2 && Z >= t.rad.r * 0.85 && Z <= t.belt) || (Math.abs(Y) <= t.kabineBreite / 2 && Z >= t.belt && Z <= t.hoehe); }, (x, y) => {
      const Y = my(x), Z = mz(y);
      if (Z > t.belt + 0.06 && Z < t.hoehe - 0.08 && Math.abs(Y) < t.kabineBreite / 2 - 0.1) return (x * 2 + y) % 11 < 2 ? GLAS_HELL : GLAS;
      if (Z > t.belt) return LACK(95);
      if (Math.abs(Y) > t.breite / 2 - 0.4 && Z > t.belt - 0.3 && Z < t.belt - 0.1) return vorn ? LICHT : ROT;
      if (Math.abs(Y) < 0.26 && Z > t.rad.r && Z < t.rad.r + 0.14) return SCHILD;
      if (vorn && Math.abs(Y) < t.breite / 2 - 0.45 && Z > t.belt - 0.3 && Z < t.belt - 0.12) return LACK(60); // the grille
      return LACK(115);
    });
    fb(L.vorn, true); fb(L.hinten, false);
    // top: bonnet and boot in paint, the roof a shade lighter, windscreen and rear window where the cabin slopes
    // (seen from the follow camera a car is mostly its top: the roof is a panel with a darker seam, a sunroof on the
    // small car, rails on the estate, ribs on the van; the bonnet has a crease, the glass its streaks)
    raster(L.oben, () => true, (x, y) => {
      const X = mx(x + 0.5), Y = t.breite / 2 - (y - 2 + 0.5) / PX, kab = Math.abs(Y) <= t.kabineBreite / 2 && X >= kh && X <= kv;
      if (!kab) {
        if (X > kv && Math.abs(Y) < 0.05 && X < t.laenge / 2 - 0.15) return LACK(165); // the crease along the bonnet
        if (Math.abs(Math.abs(Y) - t.kabineBreite / 2) < 0.05 && X >= kh && X <= kv) return LACK(105); // the shoulder beside the cabin
        return LACK(140);
      }
      if (X > dachV || X < dachH) return Math.abs(Y) < t.kabineBreite / 2 - 0.1 ? ((x + y) % 9 < 2 ? GLAS_HELL : GLAS) : LACK(95);
      const rand = Math.min(X - dachH, dachV - X, t.kabineBreite / 2 - Math.abs(Y)), lang = dachV - dachH;
      if (rand < 0.09) return LACK(125); // the seam round the roof panel
      if (name === 'liefer') return Math.abs(((X - dachH) % 0.55) - 0.275) < 0.045 ? LACK(140) : LACK(165); // ribs across a van's roof
      if (name === 'kombi' && Math.abs(Math.abs(Y) - (t.kabineBreite / 2 - 0.22)) < 0.045 && rand > 0.16) return KONTUR; // roof rails
      if (name === 'klein' && Math.abs(Y) < 0.3 && X > dachH + lang * 0.42 && X < dachH + lang * 0.78) return Math.abs(Y) > 0.24 || X < dachH + lang * 0.42 + 0.07 || X > dachH + lang * 0.78 - 0.07 ? KONTUR : (x + y) % 9 < 2 ? GLAS_HELL : GLAS; // a sunroof
      return LACK(165);
    });
    // a wheel: tyre round a light rim with a dark hub
    raster(L.rad, () => true, (x, y) => { const d = Math.hypot(x + 0.5 - L.rad.w / 2, y + 0.5 - L.rad.h / 2) / (L.rad.w / 2); return d > 0.68 ? REIFEN : d > 0.24 ? FELGE : KONTUR; });
    g.fillStyle = REIFEN; g.fillRect(L.reifen.x, L.reifen.y, L.reifen.w, L.reifen.h);
    g.fillStyle = SCHATTEN; g.fillRect(L.schatten.x, L.schatten.y, L.schatten.w, L.schatten.h);
    g.fillStyle = LACK(128); g.fillRect(L.lack.x, L.lack.y, L.lack.w, L.lack.h);
  }
  return { canvas: c, lage, w, h };
}

const VS = `
in vec3 position3DHigh;
in vec3 position3DLow;
in vec3 normal;
in vec2 st;
in vec4 color;
in float batchId;
out vec2 v_st;
out vec4 v_farbe;
out vec3 v_normalEC;
out vec3 v_positionEC;
out float v_oben;
void main() {
  vec4 p = czm_computePosition();
  v_positionEC = (czm_modelViewRelativeToEye * p).xyz;
  v_normalEC = czm_normal * normal;
  v_oben = dot(normalize((czm_model * vec4(normal, 0.0)).xyz), normalize((czm_model * vec4(position3DHigh + position3DLow, 1.0)).xyz)); // up: also for a car that moves (its own model matrix)
  v_st = st; v_farbe = color;
  gl_Position = czm_modelViewProjectionRelativeToEye * p;
}`;
const FS = `
uniform sampler2D u_atlas;
uniform vec2 u_mass;
uniform float u_schnee;
uniform float u_nass;
uniform float u_hell;
in vec2 v_st;
in vec4 v_farbe;
in vec3 v_normalEC;
in vec3 v_positionEC;
in float v_oben;
void main() {
  vec4 c = texture(u_atlas, v_st);
  if (c.a < 0.5) discard; // the see-through wheels of the bicycles
  vec3 col = c.rgb;
  bool lack = c.b > 0.97 && c.g < 0.03;
  if (lack) col = v_farbe.rgb * (0.42 + 1.1 * c.r);
  float licht = 0.68 + 0.32 * max(dot(normalize(v_normalEC), czm_lightDirectionEC), 0.0) + 0.1 * clamp(v_oben, 0.0, 1.0);
  col *= licht * u_hell;
  if (u_nass > 0.0) col *= 1.0 - 0.14 * u_nass;
  vec2 pix = floor(v_st * u_mass);
  float h = fract(sin(dot(pix, vec2(12.9898, 78.233))) * 43758.5453);
  // snow lies on what faces up as a blanket, with a few bluish dents (clusters of 2 x 2 pixels), not as a noise of dots
  float delle = fract(sin(dot(floor(pix / 2.0), vec2(12.9898, 78.233))) * 43758.5453);
  if (u_schnee > 0.0 && v_oben > 0.75) col = mix(col, delle > 0.1 ? vec3(0.95, 0.96, 0.98) : vec3(0.84, 0.88, 0.94), u_schnee);
  out_FragColor = vec4(col, 1.0);
}`;

/** The frame of a car at p (UTM) facing `achse`: forward along it, up from the ellipsoid, from two real positions (no grid convergence to mind). */
export function rahmen(Cesium, pos, p, achse, aus = new Cesium.Matrix4()) {
  const o = pos(p, 0), vor = Cesium.Cartesian3.subtract(pos([p[0] + achse[0], p[1] + achse[1]], 0), o, new Cesium.Cartesian3());
  const auf = Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(o, new Cesium.Cartesian3());
  Cesium.Cartesian3.normalize(Cesium.Cartesian3.subtract(vor, Cesium.Cartesian3.multiplyByScalar(auf, Cesium.Cartesian3.dot(vor, auf), new Cesium.Cartesian3()), vor), vor);
  const links = Cesium.Cartesian3.cross(auf, vor, new Cesium.Cartesian3());
  return Cesium.Matrix4.fromArray([vor.x, vor.y, vor.z, 0, links.x, links.y, links.z, 0, auf.x, auf.y, auf.z, 0, o.x, o.y, o.z, 1], 0, aus);
}

/**
 * Put the cars of a list (besetze) into the scene as one primitive. `pos(en, hoehe)` gives a position. Returns
 * { primitive, anzahl, ecken, wetter(zustand), weg() }.
 */
export function stelleAutos({ Cesium, scene, autos, stil, pos, bilder = {} }) {
  const deckt = (d) => (x, y) => d.data[(y * d.w + x) * 4 + 3] > 127;
  const alle = Object.fromEntries(Object.entries(typen(stil)).map(([k, t]) => { const d = bilder[k] && pixel(bilder[k]); return [k, d ? mitBild(t, deckt(d), d.w, d.h) : t]; }));
  const rd = bilder.fahrrad && pixel(bilder.fahrrad);
  alle.fahrrad = rd ? fahrradBild(deckt(rd), rd.w, rd.h) : fahrrad(stil);
  const atlas = zeichneAtlas(alle, stil, bilder), netze = Object.fromEntries(Object.entries(alle).map(([k, t]) => [k, netz(t, atlas.lage[k], atlas)]));
  const attribut = (werte, n, typ = Cesium.ComponentDatatype.FLOAT) => new Cesium.GeometryAttribute({ componentDatatype: typ, componentsPerAttribute: n, values: werte });
  const geometrie = Object.fromEntries(Object.entries(netze).map(([k, m]) => [k, new Cesium.Geometry({
    attributes: { position: attribut(m.positionen, 3, Cesium.ComponentDatatype.DOUBLE), normal: attribut(m.normalen, 3), st: attribut(m.st, 2) },
    indices: m.indizes, primitiveType: Cesium.PrimitiveType.TRIANGLES, boundingSphere: Cesium.BoundingSphere.fromVertices(m.positionen) })]));
  let ecken = 0;
  const instanzen = autos.map((a, i) => {
    const m = rahmen(Cesium, pos, a.p, a.achse);
    ecken += netze[a.typ].positionen.length / 3;
    const farbe = Cesium.Color.fromCssColorString(a.farbe);
    return new Cesium.GeometryInstance({ geometry: geometrie[a.typ], modelMatrix: m, id: { properties: { text: { getValue: () => `${alle[a.typ].name}, geparkt` } } }, attributes: { color: new Cesium.ColorGeometryInstanceAttribute(farbe.red, farbe.green, farbe.blue, 1) } });
  });
  const textur = new Cesium.Texture({ context: scene.context, source: atlas.canvas, sampler: new Cesium.Sampler({ wrapS: Cesium.TextureWrap.CLAMP_TO_EDGE, wrapT: Cesium.TextureWrap.CLAMP_TO_EDGE,
    minificationFilter: Cesium.TextureMinificationFilter.NEAREST, magnificationFilter: Cesium.TextureMagnificationFilter.NEAREST }) });
  const erscheinung = new Cesium.Appearance({ translucent: false, closed: false, vertexShaderSource: VS, fragmentShaderSource: FS,
    renderState: { depthTest: { enabled: true }, cull: { enabled: false } } });
  erscheinung.uniforms = { u_atlas: textur, u_mass: new Cesium.Cartesian2(atlas.w, atlas.h), u_schnee: 0, u_nass: 0, u_hell: 1 };
  const primitive = instanzen.length ? scene.primitives.add(new Cesium.Primitive({ geometryInstances: instanzen, appearance: erscheinung, asynchronous: false, compressVertices: false, shadows: Cesium.ShadowMode.CAST_ONLY })) : null;
  const fahrende = new Set();
  return {
    primitive, anzahl: instanzen.length, ecken, atlas: atlas.canvas, liste: autos,
    /** A car that moves: its own primitive in the same look; `setze(p, achse)` puts it, `weg()` takes it away. */
    fahrzeug(typ, farbeCss, name = 'unterwegs') {
      const f = Cesium.Color.fromCssColorString(farbeCss);
      const pr = scene.primitives.add(new Cesium.Primitive({ geometryInstances: new Cesium.GeometryInstance({ geometry: geometrie[typ], id: { properties: { text: { getValue: () => `${alle[typ].name}, ${name}` } } }, attributes: { color: new Cesium.ColorGeometryInstanceAttribute(f.red, f.green, f.blue, 1) } }),
        appearance: erscheinung, asynchronous: false, compressVertices: false, shadows: Cesium.ShadowMode.CAST_ONLY }));
      const auto = { primitive: pr, setze(p, achse) { pr.modelMatrix = rahmen(Cesium, pos, p, achse, pr.modelMatrix); }, zeige(an) { pr.show = an; }, weg() { scene.primitives.remove(pr); fahrende.delete(auto); } };
      fahrende.add(auto);
      return auto;
    },
    wetter(z) { erscheinung.uniforms.u_schnee = z?.schnee ?? 0; erscheinung.uniforms.u_nass = z?.nass ?? 0; scene.requestRender(); },
    weg() { for (const f of [...fahrende]) f.weg(); if (primitive) scene.primitives.remove(primitive); textur.destroy(); },
  };
}
