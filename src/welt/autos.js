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

/** The parts of a car: [{ profil, y0, y1, rolle }]. */
export function teile(t) {
  const w = t.breite / 2, k = t.kabineBreite / 2, aus = [{ profil: t.koerper, y0: -w, y1: w, rolle: 'koerper' }, { profil: t.kabine, y0: -k, y1: k, rolle: 'kabine' }];
  for (const x of t.rad.x) for (const [y0, y1] of [[-w - 0.02, -w + 0.2], [w - 0.2, w + 0.02]]) aus.push({ profil: rad(x, t.rad.r), y0, y1, rolle: 'rad', mitte: [x, t.rad.r] });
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
    if (rolle === 'rad') {
      if (Math.abs(ny) > 0.9) return px(L.rad, ((x - teil.mitte[0]) / (2 * t.rad.r) + 0.5) * L.rad.w, (0.5 - (z - teil.mitte[1]) / (2 * t.rad.r)) * L.rad.h);
      return px(L.reifen, 1, 1);
    }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    if (ay >= ax && ay >= az) return px(L.seite, 2 + (x + t.laenge / 2) * PX, 2 + (t.hoehe - z) * PX);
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
    const r = { seite: { x: 0, y, w: L, h: H }, vorn: { x: L + 1, y, w: W, h: H }, hinten: { x: L + W + 2, y, w: W, h: H }, oben: { x: L + 2 * W + 3, y, w: L, h: W }, rad: { x: 2 * L + 2 * W + 4, y, w: R, h: R } };
    r.reifen = { x: r.rad.x, y: y + R + 1, w: 2, h: 2 }; r.schatten = { x: r.rad.x + 3, y: y + R + 1, w: 2, h: 2 };
    lage[name] = r; breit = Math.max(breit, r.rad.x + R + 1); y += Math.max(H, W, R + 4) + 1;
  }
  return { lage, w: breit, h: y };
}

// ------------------------------------------------------------------ where cars stand

/**
 * Parking spaces from the marked bays: a car stands between two separators of the same kerb that lie one bay
 * apart. Returns [{ p (UTM centre), achse (unit, the car's forward), laenge, breite, schluessel }].
 */
export function stellplaetze(buchten, { umkreis = Infinity, mitte = [0, 0] } = {}) {
  const aus = [];
  for (let i = 0; i + 1 < buchten.length; i++) {
    const a = buchten[i], b = buchten[i + 1];
    if (a.kante !== b.kante || a.richtung !== b.richtung) continue;
    const d = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
    if (Math.abs(d - a.laenge) > 0.05) continue;
    const quer = a.richtung !== 'parallel', tief = quer ? a.tiefe : 2.0;
    const p = [a.p[0] + a.t[0] * a.laenge / 2 + a.n[0] * (tief / 2 + 0.05), a.p[1] + a.t[1] * a.laenge / 2 + a.n[1] * (tief / 2 + 0.05)];
    if (Math.hypot(p[0] - mitte[0], p[1] - mitte[1]) > umkreis) continue;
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
  return autos.flatMap((a) => {
    const t = alle[a.typ], L = t.laenge / 2, W = t.breite / 2, q = [-a.achse[1], a.achse[0]];
    const e = [[L, W], [L, -W], [-L, -W], [-L, W]].map(([u, v]) => zu([a.p[0] + a.achse[0] * u + q[0] * v, a.p[1] + a.achse[1] * u + q[1] * v]));
    return e.map((p, i) => [...p, ...e[(i + 1) % 4]]);
  });
}

// ------------------------------------------------------------------ drawing (browser, CesiumJS)

const KONTUR = '#2a1d1a', GLAS = '#4f6b7d', GLAS_HELL = '#9fc0d0', REIFEN = '#2f2b2e', FELGE = '#b9b3a4', LICHT = '#fff4c2', ROT = '#d64933', SCHILD = '#f7efdc', SCHATTEN = '#1d1816';
/** The key colour of paint: blue 255, green 0; red carries the shade (128 the plain paint). */
const LACK = (schatten = 128) => `rgb(${schatten},0,255)`;

/** The atlas of a style: every type's side, front, back, top and wheel, drawn from its profiles. */
export function zeichneAtlas(alle, stil) {
  const { lage, w, h } = atlasLage(alle), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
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
    const L = lage[name], mx = (x) => (x - 2) / PX - t.laenge / 2, mz = (y) => t.hoehe - (y - 2 + 0.5) / PX, my = (x) => t.breite / 2 - (x - 2 + 0.5) / PX;
    const [kh, kv] = [Math.min(...t.kabine.map((p) => p[0])), Math.max(...t.kabine.map((p) => p[0]))];
    const dachV = Math.max(...t.kabine.filter((p) => p[1] > t.belt + 0.01).map((p) => p[0])), dachH = Math.min(...t.kabine.filter((p) => p[1] > t.belt + 0.01).map((p) => p[0]));
    // side: body, cabin with windows and a pillar, door gaps, lights at the ends, wheel arches
    raster(L.seite, (x, y) => { const X = mx(x + 0.5), Z = mz(y); return innenProfil(t.koerper, X, Z) || innenProfil(t.kabine, X, Z); }, (x, y) => {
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
    raster(L.oben, () => true, (x, y) => {
      const X = mx(x + 0.5), kab = Math.abs(t.breite / 2 - (y - 2 + 0.5) / PX) <= t.kabineBreite / 2 && X >= kh && X <= kv;
      if (!kab) return LACK(140);
      if (X > dachV || X < dachH) return Math.abs(t.breite / 2 - (y - 2 + 0.5) / PX) < t.kabineBreite / 2 - 0.1 ? GLAS : LACK(95);
      return LACK(165);
    });
    // a wheel: tyre round a light rim with a dark hub
    raster(L.rad, () => true, (x, y) => { const d = Math.hypot(x + 0.5 - L.rad.w / 2, y + 0.5 - L.rad.h / 2) / (L.rad.w / 2); return d > 0.68 ? REIFEN : d > 0.24 ? FELGE : KONTUR; });
    g.fillStyle = REIFEN; g.fillRect(L.reifen.x, L.reifen.y, L.reifen.w, L.reifen.h);
    g.fillStyle = SCHATTEN; g.fillRect(L.schatten.x, L.schatten.y, L.schatten.w, L.schatten.h);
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
  v_oben = dot(normal, normalize(position3DHigh + position3DLow));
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
  vec3 col = c.rgb;
  bool lack = c.b > 0.97 && c.g < 0.03;
  if (lack) col = v_farbe.rgb * (0.42 + 1.1 * c.r);
  float licht = 0.68 + 0.32 * max(dot(normalize(v_normalEC), czm_lightDirectionEC), 0.0) + 0.1 * clamp(v_oben, 0.0, 1.0);
  col *= licht * u_hell;
  if (u_nass > 0.0) col *= 1.0 - 0.14 * u_nass;
  vec2 pix = floor(v_st * u_mass);
  float h = fract(sin(dot(pix, vec2(12.9898, 78.233))) * 43758.5453);
  if (u_schnee > 0.0 && v_oben > 0.75 && h > 0.18) col = mix(col, vec3(0.95, 0.96, 0.98), u_schnee);
  out_FragColor = vec4(col, 1.0);
}`;

/**
 * Put the cars of a list (besetze) into the scene as one primitive. `pos(en, hoehe)` gives a position. Returns
 * { primitive, anzahl, ecken, wetter(zustand), weg() }.
 */
export function stelleAutos({ Cesium, scene, autos, stil, pos }) {
  const alle = typen(stil), atlas = zeichneAtlas(alle, stil), netze = Object.fromEntries(Object.entries(alle).map(([k, t]) => [k, netz(t, atlas.lage[k], atlas)]));
  const attribut = (werte, n, typ = Cesium.ComponentDatatype.FLOAT) => new Cesium.GeometryAttribute({ componentDatatype: typ, componentsPerAttribute: n, values: werte });
  const geometrie = Object.fromEntries(Object.entries(netze).map(([k, m]) => [k, new Cesium.Geometry({
    attributes: { position: attribut(m.positionen, 3, Cesium.ComponentDatatype.DOUBLE), normal: attribut(m.normalen, 3), st: attribut(m.st, 2) },
    indices: m.indizes, primitiveType: Cesium.PrimitiveType.TRIANGLES, boundingSphere: Cesium.BoundingSphere.fromVertices(m.positionen) })]));
  let ecken = 0;
  const instanzen = autos.map((a, i) => {
    // the car's frame: its forward along the bay, up from the ellipsoid, all from two real positions (no grid convergence to mind)
    const o = pos(a.p, 0), vor = Cesium.Cartesian3.subtract(pos([a.p[0] + a.achse[0], a.p[1] + a.achse[1]], 0), o, new Cesium.Cartesian3());
    const auf = Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(o, new Cesium.Cartesian3());
    Cesium.Cartesian3.normalize(Cesium.Cartesian3.subtract(vor, Cesium.Cartesian3.multiplyByScalar(auf, Cesium.Cartesian3.dot(vor, auf), new Cesium.Cartesian3()), vor), vor);
    const links = Cesium.Cartesian3.cross(auf, vor, new Cesium.Cartesian3());
    const m = new Cesium.Matrix4(vor.x, links.x, auf.x, o.x, vor.y, links.y, auf.y, o.y, vor.z, links.z, auf.z, o.z, 0, 0, 0, 1);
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
  return {
    primitive, anzahl: instanzen.length, ecken, atlas: atlas.canvas, liste: autos,
    wetter(z) { erscheinung.uniforms.u_schnee = z?.schnee ?? 0; erscheinung.uniforms.u_nass = z?.nass ?? 0; scene.requestRender(); },
    weg() { if (primitive) scene.primitives.remove(primitive); textur.destroy(); },
  };
}
