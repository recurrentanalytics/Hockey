// Autos unter Schnee und Zeug auf den Straßen der grauen Stadt (Look d, Prolog Welle 2a; look3.js). Alles aus Formen,
// keine neuen Bilder, im Modell-Grau und als Instanzen: Mülltonnen mit Schneemütze, eingeschneite Fahrräder, Schlitten,
// halbe Schneemänner, Laternen, Briefkästen, Litfaßsäulen, Wartehäuschen, Streusalzkisten, Weihnachtsbäume vor Türen,
// Fuß- und Reifenspuren; und die geparkten Autos als dicke, gerundete Schneehauben (ein Hauch Überhang) mit dunklen
// Radkästen, Spiegeln, Scheinwerfern und bei manchen einer freigekratzten Frontscheibe; einige schief, einige halb im
// Räumwall, vom Kleinwagen bis zum Transporter. Im getauten Kreis (u_tau) zeigt der Lack seine Farbe.
// Wo etwas steht, liest der Ort aus dem Grund der Stadt (grund.py: R 1 Fahrbahn, 2 Weg, 3/4 Haus): Zeug nur auf Gehwegen
// am Bordstein oder an der Hauswand, nie auf der Fahrbahn, nie mitten auf dem Gehweg (dort geht man zum Boni), nicht auf
// dem Platz selbst. Gezeichnet wird, was nahe am Blickpunkt liegt (dichter nah, dünner fern, nichts über 125 m).
// Oben rein rechnend (tests/strassenzeug3.test.mjs): Formen und Plätze; unten die Seite.
import { FENSTER_GLSL } from './fenster3.js';
import { streu } from './look3.js';

// ------------------------------------------------------------------ the shapes (no browser needed)

/** The parts' numbers (the shader's colours): 0 snow, 1 dark, 2 paint, 3 scraped windscreen, 4 light, 5 grey thing, 6 fir. */
export const TEIL = { schnee: 0, dunkel: 1, lack: 2, scheibe: 3, licht: 4, ding: 5, tanne: 6, spur: 7, papier: 8, leim: 9 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A mesh in the making: grids of points (smooth normals) and flat faces, each with a part number. */
export function bau() {
  const P = [], N = [], T = [], I = [];
  const api = {
    /** A grid `g` (rows of [x, y, z]); `innen`: a point inside (to turn the faces outward); `umlauf`: the columns close up. */
    gitter(g, teil, innen, umlauf = false) {
      const R = g.length, C = g[0].length, flach = g.flat(), base = P.length, tris = [];
      for (let r = 0; r < R - 1; r++) for (let c = 0; c < (umlauf ? C : C - 1); c++) {
        const a = r * C + c, b = r * C + ((c + 1) % C), d = (r + 1) * C + c, e = (r + 1) * C + ((c + 1) % C);
        tris.push([a, b, e], [a, e, d]);
      }
      let s = 0;
      for (const [a, b, c] of tris) {
        const m = [(flach[a][0] + flach[b][0] + flach[c][0]) / 3 - innen[0], (flach[a][1] + flach[b][1] + flach[c][1]) / 3 - innen[1], (flach[a][2] + flach[b][2] + flach[c][2]) / 3 - innen[2]];
        s += punkt(kreuz(sub(flach[b], flach[a]), sub(flach[c], flach[a])), m);
      }
      if (s < 0) for (const t of tris) [t[1], t[2]] = [t[2], t[1]];
      const acc = flach.map(() => [0, 0, 0]);
      for (const [a, b, c] of tris) {
        const n = kreuz(sub(flach[b], flach[a]), sub(flach[c], flach[a]));
        for (const v of [a, b, c]) { acc[v][0] += n[0]; acc[v][1] += n[1]; acc[v][2] += n[2]; }
      }
      flach.forEach((p, i) => { const l = Math.hypot(...acc[i]) || 1; P.push(p); N.push([acc[i][0] / l, acc[i][1] / l, acc[i][2] / l]); T.push(teil); });
      for (const t of tris) I.push(base + t[0], base + t[1], base + t[2]);
      return api;
    },
    /** One flat convex face (counter-clockwise seen from outside, or turned by `innen`). */
    flaeche(poly, teil, innen) {
      let n = kreuz(sub(poly[1], poly[0]), sub(poly[2], poly[0]));
      const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
      const turn = punkt(n, sub(poly[0], innen)) < 0, base = P.length;
      if (turn) n = n.map((v) => -v);
      poly.forEach((p) => { P.push(p); N.push(n); T.push(teil); });
      for (let i = 1; i < poly.length - 1; i++) I.push(...(turn ? [base, base + i + 1, base + i] : [base, base + i, base + i + 1]));
      return api;
    },
    kasten(x0, x1, y0, y1, z0, z1, teil) {
      const m = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], v = (x, y, z) => [x, y, z];
      const q = [[v(x0, y0, z0), v(x1, y0, z0), v(x1, y1, z0), v(x0, y1, z0)], [v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)],
        [v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1)], [v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1)],
        [v(x0, y0, z0), v(x0, y1, z0), v(x0, y1, z1), v(x0, y0, z1)], [v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), v(x1, y0, z1)]];
      for (const f of q) api.flaeche(f, teil, m);
      return api;
    },
    /** An upright cylinder (or cone: r1 at the top) with a cap on top; `seg` sides. */
    walze(cx, cy, z0, z1, r0, r1, teil, seg = 10, kappe = true) {
      const ring = (z, r) => Array.from({ length: seg }, (_, i) => [cx + r * Math.cos((i / seg) * 2 * Math.PI), cy + r * Math.sin((i / seg) * 2 * Math.PI), z]);
      api.gitter([ring(z0, r0), ring(z1, r1)], teil, [cx, cy, (z0 + z1) / 2], true);
      if (kappe) api.gitter([ring(z1, r1), ring(z1, 0)], teil, [cx, cy, z0], true);
      return api;
    },
    /** A cylinder lying along y (a wheel): centre x, z, from y0 to y1. */
    rad(cx, cz, y0, y1, r, teil, seg = 10) {
      const ring = (y, rr) => Array.from({ length: seg }, (_, i) => [cx + rr * Math.cos((i / seg) * 2 * Math.PI), y, cz + rr * Math.sin((i / seg) * 2 * Math.PI)]);
      api.gitter([ring(y0, r), ring(y1, r)], teil, [cx, (y0 + y1) / 2, cz], true);
      api.gitter([ring(y1, r), ring(y1, 0)], teil, [cx, y0, cz], true).gitter([ring(y0, r), ring(y0, 0)], teil, [cx, y1, cz], true);
      return api;
    },
    /** A dome (the upper half of an ellipsoid, or all of it with `ganz`): centre, radii. */
    kuppel(cx, cy, cz, rx, ry, rz, teil, { seg = 10, ring = 4, ganz = false } = {}) {
      const rows = [], von = ganz ? -Math.PI / 2 : 0;
      for (let j = 0; j <= ring * (ganz ? 2 : 1); j++) {
        const a = von + ((Math.PI / 2 - von) * j) / (ring * (ganz ? 2 : 1)), r = Math.cos(a), z = Math.sin(a);
        rows.push(Array.from({ length: seg }, (_, i) => [cx + rx * r * Math.cos((i / seg) * 2 * Math.PI), cy + ry * r * Math.sin((i / seg) * 2 * Math.PI), cz + rz * z]));
      }
      api.gitter(rows, teil, [cx, cy, cz - (ganz ? 0 : rz * 0.5)], true);
      return api;
    },
    /** The arrays: positions, normals, part numbers (Float32Array), indices (Uint16Array/Uint32Array). */
    fertig() {
      const n = P.length;
      return { positionen: Float32Array.from(P.flat()), normalen: Float32Array.from(N.flat()), teile: Float32Array.from(T), indizes: n > 65535 ? Uint32Array.from(I) : Uint16Array.from(I), ecken: n, dreiecke: I.length / 3 };
    },
  };
  return api;
}

/** The car shapes by size: length, width, the snow's lower edge, the roof line [station, height] (front is +x), the windscreen's stations. */
export const AUTOFORMEN = {
  klein: { L: 3.7, W: 1.68, zc: 0.72, tops: [[-1, 0.8], [-0.88, 0.98], [-0.62, 1.2], [-0.45, 1.42], [0.1, 1.46], [0.3, 1.36], [0.45, 1.0], [0.8, 0.95], [1, 0.78]], scheibe: [0.1, 0.45] },
  kombi: { L: 4.6, W: 1.78, zc: 0.76, tops: [[-1, 0.9], [-0.9, 1.05], [-0.7, 1.3], [-0.55, 1.45], [-0.1, 1.48], [0.12, 1.45], [0.32, 1.02], [0.78, 0.97], [1, 0.8]], scheibe: [0.12, 0.32] },
  suv: { L: 4.7, W: 1.92, zc: 0.9, tops: [[-1, 1.05], [-0.9, 1.3], [-0.72, 1.6], [-0.55, 1.72], [-0.05, 1.76], [0.2, 1.7], [0.38, 1.18], [0.78, 1.15], [1, 0.95]], scheibe: [0.2, 0.38] },
  liefer: { L: 5.3, W: 2.0, zc: 1.0, tops: [[-1, 2.1], [-0.95, 2.25], [-0.7, 2.3], [0.2, 2.3], [0.4, 2.2], [0.56, 1.35], [0.85, 1.2], [1, 0.95]], scheibe: [0.4, 0.56] },
};

/**
 * A car under snow: dark lower body in paint (part 2), dark wheels and wheel arches, headlights, mirrors, and over it all the
 * snow as a thick rounded cover (a super-ellipse in section, a little overhang over the body); the windscreen (part 3,
 * shown only on cars whose instance says so) lies just over the cover. Front is +x, the origin on the ground in the middle.
 */
export function schneeAuto(form) {
  const { L, W, zc, tops, scheibe } = form, b = bau(), ueber = 0.07, p = 3, M = 13;
  const hoehe = (s) => { for (let i = 1; i < tops.length; i++) if (s <= tops[i][0]) { const [s0, z0] = tops[i - 1], [s1, z1] = tops[i]; return z0 + ((z1 - z0) * (s - s0)) / (s1 - s0); } return tops[tops.length - 1][1]; };
  const punkte = tops.map(([s]) => s);
  const stelle = (s, j, extra = 0) => {
    const phi = (Math.PI * j) / (M - 1), c = Math.cos(phi), sn = Math.sin(phi), rund = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 5)), 0.42);
    const w = (W / 2 + ueber) * rund, top = hoehe(s);
    return [(s * L) / 2, w * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), zc + (top - zc) * Math.pow(sn, 2 / p) + (j > 0 && j < M - 1 ? extra : 0)];
  };
  const gitter = punkte.map((s) => Array.from({ length: M }, (_, j) => stelle(s, j)));
  b.gitter(gitter, TEIL.schnee, [0, 0, zc - 0.2]);
  // the scraped windscreen: the cover's stations between its two ends, the middle columns, a hair above
  const i0 = punkte.findIndex((s) => s >= scheibe[0] - 1e-6), i1 = punkte.findIndex((s) => s >= scheibe[1] - 1e-6);
  const glas = [];
  for (let i = i0; i <= i1; i++) glas.push(Array.from({ length: 5 }, (_, k) => { const q = stelle(punkte[i], 4 + k); return [q[0] + 0.03, q[1] * 0.97, q[2] + 0.03]; }));
  if (glas.length > 1) b.gitter(glas, TEIL.scheibe, [0, 0, zc - 0.4]);
  // the lower body, wheels, arches, lights, mirrors
  const hw = W / 2 - 0.02, v = L / 2 - 0.1;
  b.kasten(-v, v, -hw, hw, 0.3, zc + 0.04, TEIL.lack);
  const rad = L < 4 ? 0.29 : 0.34, ax = L / 2 - Math.max(0.85, L * 0.2);
  for (const x of [-ax, ax]) for (const y of [-1, 1]) {
    b.rad(x, rad, y > 0 ? hw - 0.2 : -hw - 0.04, y > 0 ? hw + 0.04 : -hw + 0.2, rad, TEIL.dunkel, 9);
    b.kasten(x - rad * 1.15, x + rad * 1.15, y > 0 ? hw : -hw - 0.01, y > 0 ? hw + 0.01 : -hw, rad * 0.9, zc + 0.02, TEIL.dunkel); // the arch, black against the paint
  }
  for (const y of [-1, 1]) b.kasten(L / 2 - 0.02, L / 2 + 0.03, y * (W / 2 - 0.5) - 0.17, y * (W / 2 - 0.5) + 0.17, zc - 0.2, zc - 0.07, TEIL.licht);
  b.kasten(L / 2 - 0.03, L / 2 + 0.02, -0.45, 0.45, zc - 0.22, zc - 0.1, TEIL.dunkel); // the grille
  const sx = ((scheibe[1] + 0.06) * L) / 2;
  for (const y of [-1, 1]) b.kasten(sx - 0.05, sx + 0.05, y * (W / 2 + 0.02) - 0.04, y * (W / 2 + 0.02) + 0.04, zc + 0.1, zc + 0.2, TEIL.dunkel); // mirrors
  return b.fertig();
}

/**
 * The curse's car (look fluch): one model, one size, one colour: a plain box body, a box cabin, dark windows, blank plates, frosted over
 * (no cap of snow: the paint is iced, the shader grows frost on it). Front is +x, the origin on the ground in the middle.
 */
export function eisAuto() {
  const b = bau(), L = 4.5, W = 1.8;
  b.kasten(-L / 2, L / 2, -W / 2, W / 2, 0.3, 0.95, TEIL.lack).kasten(-1.3, 0.95, -0.83, 0.83, 0.95, 1.5, TEIL.lack);
  for (const y of [-1, 1]) b.kasten(-1.15, 0.8, y * 0.83 - 0.006, y * 0.83 + 0.006, 1.02, 1.44, TEIL.dunkel);
  b.kasten(0.94, 0.96, -0.72, 0.72, 1.02, 1.44, TEIL.dunkel).kasten(-1.31, -1.29, -0.72, 0.72, 1.02, 1.44, TEIL.dunkel);
  for (const x of [-L / 2, L / 2]) b.kasten(x - 0.02, x + 0.02, -0.32, 0.32, 0.45, 0.6, TEIL.licht); // the blank plates
  for (const x of [-1.4, 1.4]) for (const y of [-1, 1]) b.rad(x, 0.36, y > 0 ? 0.78 : -1.04, y > 0 ? 1.04 : -0.78, 0.36, TEIL.dunkel, 8);
  return b.fertig();
}

/** A bicycle under snow, 1.7 m long: two dark wheels, a frame, a small drift on it. */
export function schneeRad() {
  const b = bau();
  for (const x of [-0.55, 0.55]) b.rad(x, 0.33, -0.025, 0.025, 0.33, TEIL.dunkel, 12);
  b.kasten(-0.55, 0.55, -0.02, 0.02, 0.3, 0.36, TEIL.dunkel).kasten(-0.05, 0.03, -0.02, 0.02, 0.36, 0.8, TEIL.dunkel).kasten(0.5, 0.56, -0.02, 0.02, 0.36, 0.98, TEIL.dunkel).kasten(0.45, 0.62, -0.3, 0.3, 0.97, 1.01, TEIL.dunkel);
  b.kuppel(-0.02, 0, 0.55, 0.62, 0.2, 0.34, TEIL.schnee, { seg: 9, ring: 3 }).kuppel(-0.05, 0, 0.84, 0.17, 0.12, 0.08, TEIL.schnee, { seg: 7, ring: 2 }).kuppel(0.55, 0, 0.99, 0.26, 0.3, 0.08, TEIL.schnee, { seg: 7, ring: 2 });
  return b.fertig();
}

/** The things of the street, by kind (a unit each, on the ground at the origin): name → arrays. */
export function dinge() {
  const out = {};
  const tonne = bau(); tonne.walze(0, 0, 0, 0.95, 0.28, 0.32, TEIL.ding, 10).kuppel(0, 0, 0.93, 0.36, 0.36, 0.17, TEIL.schnee, { seg: 10, ring: 3 }).kasten(0.3, 0.35, -0.12, 0.12, 0.5, 0.58, TEIL.dunkel); out.tonne = tonne.fertig();
  const lampe = bau(); lampe.walze(0, 0, 0, 5.2, 0.075, 0.055, TEIL.dunkel, 7, false).kasten(-0.08, 0.95, -0.04, 0.04, 5.0, 5.1, TEIL.dunkel).kasten(0.55, 1.15, -0.17, 0.17, 4.9, 5.08, TEIL.dunkel).kasten(0.55, 1.15, -0.15, 0.15, 5.08, 5.12, TEIL.schnee).kasten(0.6, 1.1, -0.1, 0.1, 4.87, 4.9, TEIL.licht);
  for (const [x, y, l] of [[0.62, -0.1, 0.3], [0.8, 0.12, 0.42], [0.95, -0.08, 0.26], [1.1, 0.1, 0.36]]) lampe.walze(x, y, 4.88 - l, 4.9, 0, 0.03, TEIL.leim, 5, false); // frozen glue under the lantern
  out.lampe = lampe.fertig();
  const brief = bau(); brief.kasten(-0.18, 0.18, -0.15, 0.15, 0.95, 1.5, TEIL.ding).kasten(-0.04, 0.04, -0.04, 0.04, 0, 0.95, TEIL.dunkel).kuppel(0, 0, 1.49, 0.22, 0.19, 0.09, TEIL.schnee, { seg: 8, ring: 2 }); out.briefkasten = brief.fertig();
  const litfass = bau(); litfass.walze(0, 0, 0, 3.0, 0.62, 0.62, TEIL.ding, 14, false).walze(0, 0, 0, 0.35, 0.68, 0.68, TEIL.dunkel, 14).walze(0, 0, 2.95, 3.2, 0.7, 0.55, TEIL.dunkel, 14).kuppel(0, 0, 3.18, 0.6, 0.6, 0.2, TEIL.schnee, { seg: 14, ring: 3 }); out.litfass = litfass.fertig();
  const wart = bau(); wart.kasten(-1.6, 1.6, -0.06, 0.04, 0.15, 2.3, TEIL.scheibe).kasten(-1.65, 1.65, -0.8, 0.12, 2.3, 2.45, TEIL.ding).kasten(-1.7, 1.7, -0.85, 0.17, 2.45, 2.62, TEIL.schnee).kasten(-1.6, -1.52, -0.8, 0.04, 0.15, 2.3, TEIL.ding).kasten(1.52, 1.6, -0.8, 0.04, 0.15, 2.3, TEIL.ding).kasten(-1.2, 1.2, -0.5, -0.1, 0.45, 0.52, TEIL.dunkel).kasten(-1.2, 1.2, -0.5, -0.4, 0.52, 0.55, TEIL.schnee); out.wartehaus = wart.fertig();
  const salz = bau(); salz.kasten(-0.5, 0.5, -0.3, 0.3, 0, 0.62, TEIL.ding).kuppel(0, 0, 0.62, 0.55, 0.36, 0.14, TEIL.schnee, { seg: 10, ring: 3 }).kasten(-0.5, 0.5, -0.31, 0.31, 0.5, 0.56, TEIL.dunkel); out.salzkiste = salz.fertig();
  const schl = bau(); schl.kasten(-0.55, 0.55, -0.22, -0.18, 0.04, 0.1, TEIL.dunkel).kasten(-0.55, 0.55, 0.18, 0.22, 0.04, 0.1, TEIL.dunkel).kasten(-0.5, 0.5, -0.24, 0.24, 0.1, 0.16, TEIL.ding).kuppel(0.05, 0, 0.14, 0.42, 0.22, 0.12, TEIL.schnee, { seg: 8, ring: 2 }).kasten(0.5, 0.78, -0.02, 0.02, 0.12, 0.14, TEIL.dunkel); out.schlitten = schl.fertig();
  const mann = bau(); mann.kuppel(0, 0, 0.3, 0.42, 0.42, 0.36, TEIL.schnee, { seg: 9, ring: 3, ganz: true }).kuppel(0.12, 0.05, 0.72, 0.29, 0.29, 0.26, TEIL.schnee, { seg: 8, ring: 3, ganz: true });
  mann.kuppel(0.5, 0.18, 0.18, 0.2, 0.2, 0.18, TEIL.schnee, { seg: 8, ring: 2, ganz: true }); // the head fell off beside it
  for (const [x, y, z] of [[0.3, -0.07, 0.8], [0.3, 0.14, 0.8], [0.4, 0.02, 0.62]]) mann.kasten(x, x + 0.03, y, y + 0.05, z, z + 0.05, TEIL.dunkel); out.schneemann = mann.fertig();
  const baum = bau(); baum.walze(0, 0, 0, 0.35, 0.1, 0.1, TEIL.dunkel, 6, false);
  [[0.3, 1.05, 0.95], [0.85, 1.6, 0.7], [1.4, 2.0, 0.45]].forEach(([z0, z1, r]) => { baum.walze(0, 0, z0, z1 + 0.4, r, 0.04, TEIL.tanne, 9, false); baum.kuppel(0, 0, z0 + (z1 - z0) * 0.55 + 0.25, r * 0.7, r * 0.7, 0.14, TEIL.schnee, { seg: 9, ring: 2 }); });
  baum.kuppel(0, 0, 2.38, 0.07, 0.07, 0.07, TEIL.licht, { seg: 5, ring: 2 }); out.weihnachtsbaum = baum.fertig();
  // the curse's square things (outside the circle): a bin and a lamp built of blocks, the same everywhere
  const tonneE = bau(); tonneE.kasten(-0.3, 0.3, -0.3, 0.3, 0, 0.95, TEIL.ding).kasten(-0.33, 0.33, -0.33, 0.33, 0.95, 1.03, TEIL.dunkel).kasten(0.3, 0.34, -0.1, 0.1, 0.5, 0.58, TEIL.dunkel); out.tonneE = tonneE.fertig();
  const lampeE = bau(); lampeE.kasten(-0.07, 0.07, -0.07, 0.07, 0, 5.2, TEIL.dunkel).kasten(-0.07, 0.95, -0.05, 0.05, 5.0, 5.12, TEIL.dunkel).kasten(0.55, 1.15, -0.17, 0.17, 4.9, 5.1, TEIL.dunkel).kasten(0.6, 1.1, -0.12, 0.12, 4.86, 4.9, TEIL.licht);
  for (const [x, y, l] of [[0.62, -0.1, 0.3], [0.8, 0.12, 0.42], [0.95, -0.08, 0.26], [1.1, 0.1, 0.36]]) lampeE.kasten(x - 0.025, x + 0.025, y - 0.025, y + 0.025, 4.88 - l, 4.9, TEIL.leim); out.lampeE = lampeE.fertig();
  const schild = bau(); schild.walze(0, 0, 0, 2.4, 0.045, 0.045, TEIL.dunkel, 6, false).kasten(-0.03, 0.03, -0.45, 0.45, 1.8, 2.5, TEIL.ding).kasten(-0.035, 0.035, -0.4, 0.4, 1.85, 2.45, TEIL.licht); out.schild = schild.fertig(); // (an empty sign on a post)
  const kiste = bau(); for (const [y, z] of [[-0.5, 0], [0.5, 0], [0, 0.45]]) kiste.kasten(-0.28, 0.28, y - 0.25, y + 0.25, z, z + 0.4, TEIL.ding).kasten(0.275, 0.285, y - 0.1, y + 0.1, z + 0.22, z + 0.3, TEIL.licht); out.kiste = kiste.fertig(); // (file boxes, stacked the same everywhere, each with a blank label)
  const hand = bau(); hand.walze(0, 0, 0, 0.9, 0.03, 0.03, TEIL.dunkel, 5, false).kasten(-0.06, 0.06, -0.04, 0.04, 0.9, 1.0, TEIL.dunkel).kasten(-0.07, 0.07, -0.05, 0.05, 0.66, 0.84, TEIL.ding).kasten(0.07, 0.12, -0.04, 0.04, 0.7, 0.78, TEIL.ding); out.handschuh = hand.fertig(); // (a child's mitten on a fence post)
  const blatt = bau(); blatt.flaeche([[-0.15, -0.105, 0], [0.15, -0.105, 0], [0.15, 0.105, 0], [-0.15, 0.105, 0]], TEIL.papier, [0, 0, -1]); out.blatt = blatt.fertig(); // (a sheet of paper, A4's shape)
  const wall = bau(); wall.kuppel(0, 0, -0.1, 2.9, 0.8, 0.85, TEIL.schnee, { seg: 14, ring: 4 }).kuppel(-1.4, 0.15, -0.1, 1.5, 0.6, 0.6, TEIL.schnee, { seg: 10, ring: 3 }); out.raeumwall = wall.fertig();
  return out;
}

// ------------------------------------------------------------------ where things stand

/** A reading of the ground picture: art(x, y) in local metres (0 outside). `daten`: RGBA bytes, `w`, `h`; `lage`: { west, sued, seite }. */
export function grundLeser(daten, w, h, lage) {
  return (x, y) => {
    const px = Math.floor(((x - lage.west) / lage.seite) * w), py = Math.floor(((y - lage.sued) / lage.seite) * h);
    if (px < 0 || py < 0 || px >= w || py >= h) return 0;
    return daten[((h - 1 - py) * w + px) * 4];
  };
}

/**
 * The places of the street's things: a jittered grid over the quarter (and a margin), `art(x, y)` from the ground. Kerb-side
 * things (bins, lamps, post boxes, salt boxes, shelters, columns) stand 1 … 2 m from the road on the pavement; house-side
 * ones (sledges, snowmen, firs) at the wall; nothing within `frei` m of the court's middle (the way to the Boni). Each
 * place: { art (name), x, y, winkel, rang, zufall }.
 */
export function strassenPlaetze(art, { west, sued, ost, nord, mitte = [0, 0], frei = 22, schritt = 2 }) {
  const aus = [], zaehl = {};
  const GRENZE = { lampe: 90, tonne: 110, briefkasten: 24, salzkiste: 28, litfass: 6, wartehaus: 4, schlitten: 26, schneemann: 20, weihnachtsbaum: 24 };
  const nimm = (name, x, y, winkel, i, j) => { if ((zaehl[name] ?? 0) >= GRENZE[name]) return; zaehl[name] = (zaehl[name] ?? 0) + 1; aus.push({ art: name, x, y, winkel, rang: streu(i, j, 5), zufall: streu(i, j, 9) }); };
  for (let i = 0, x = west; x < ost; i++, x += schritt) for (let j = 0, y = sued; y < nord; j++, y += schritt) {
    const px = x + streu(i, j, 1) * schritt, py = y + streu(i, j, 2) * schritt;
    if (Math.hypot(px - mitte[0], py - mitte[1]) < frei || art(px, py) !== 2) continue;
    // what lies round it: road, house or more pavement?
    const nb = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => art(px + dx, py + dy));
    const strasse = nb.findIndex((a) => a === 1), haus = nb.findIndex((a) => a === 3 || a === 4);
    const r = streu(i, j, 3), w0 = (k) => [0, Math.PI, Math.PI / 2, -Math.PI / 2][k];
    if (strasse >= 0) { // kerb: the thing faces the road
      const a = w0(strasse);
      if (r < 0.03) nimm('lampe', px, py, a, i, j); else if (r < 0.07) nimm('tonne', px, py, a, i, j); else if (r < 0.082) nimm('briefkasten', px, py, a, i, j);
      else if (r < 0.093) nimm('salzkiste', px, py, a, i, j); else if (r < 0.095) nimm('litfass', px, py, a, i, j); else if (r < 0.0965) nimm('wartehaus', px, py, a, i, j);
    } else if (haus >= 0 && strasse < 0) { // wall: not in the doorway (it is on the wall, so a door is likely: tree beside it, rest further off)
      const a = w0(haus) + Math.PI;
      if (r < 0.03) nimm('schlitten', px, py, streu(i, j, 4) * 6.28, i, j); else if (r < 0.05) nimm('schneemann', px, py, a, i, j); else if (r < 0.075) nimm('weihnachtsbaum', px, py, 0, i, j);
    }
  }
  return aus;
}

/**
 * The curse's rows (look fluch, outside the thawed circle): lamps and bins in strict rows, always the same distance, always
 * facing the road, one after the other (lamp, bin, lamp, …). Only where a pavement meets a road and no house (as the other
 * kerb things; none near the court). A street along y puts its things on the lattice of y, one along x on the lattice of x.
 * Each: { art, x, y, winkel }.
 */
export function reihenPlaetze(art, { west, sued, ost, nord, mitte = [0, 0], frei = 22, abstand = 18 }) {
  const aus = [], WINKEL = { '+x': 0, '-x': Math.PI, '+y': Math.PI / 2, '-y': -Math.PI / 2 };
  for (let x = Math.ceil(west) + 0.5; x < ost; x += 1) for (let y = Math.ceil(sued) + 0.5; y < nord; y += 1) {
    if (art(x, y) !== 2 || Math.hypot(x - mitte[0], y - mitte[1]) < frei) continue;
    const r = [art(x + 1.6, y) === 1, art(x - 1.6, y) === 1, art(x, y + 1.6) === 1, art(x, y - 1.6) === 1];
    if (r.filter(Boolean).length !== 1) continue;
    if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => { const a = art(x + dx, y + dy); return a === 3 || a === 4; })) continue;
    const seite = ['+x', '-x', '+y', '-y'][r.indexOf(true)], entlang = seite[1] === 'x' ? y : x, zelle = Math.round((entlang - 0.5) / abstand);
    if (Math.abs(entlang - 0.5 - zelle * abstand) > 0.01) continue; // (only on the lattice: the same distance everywhere)
    if (aus.some((p) => Math.hypot(p.x - x, p.y - y) < 4)) continue; // (a kerb two pixels wide gives the place once)
    aus.push({ art: ['lampe', 'schild', 'tonne'][((zelle % 3) + 3) % 3], x, y, winkel: WINKEL[seite] });
  }
  // file boxes along the house walls, on a lattice of their own (half a step off): the same stack at the same distance
  for (let x = Math.ceil(west) + 0.5; x < ost; x += 1) for (let y = Math.ceil(sued) + 0.5; y < nord; y += 1) {
    if (art(x, y) !== 2 || Math.hypot(x - mitte[0], y - mitte[1]) < frei) continue;
    const h = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => { const a = art(x + dx, y + dy); return a === 3 || a === 4; });
    if (h.filter(Boolean).length !== 1 || [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => art(x + dx, y + dy) === 1)) continue;
    const seite = ['+x', '-x', '+y', '-y'][h.indexOf(true)], entlang = seite[1] === 'x' ? y : x;
    if (Math.abs(entlang - 0.5 - abstand / 2 - Math.round((entlang - 0.5 - abstand / 2) / abstand) * abstand) > 0.01) continue;
    if (aus.some((p) => Math.hypot(p.x - x, p.y - y) < 4)) continue;
    aus.push({ art: 'kiste', x, y, winkel: WINKEL[seite] });
  }
  return aus;
}

/**
 * Sheets of paper lying about (look fluch): drifts against house walls and kerbs, loose sheets between. `art(x, y)` from the ground.
 * Each place of a drift gets a heap of sheets (tilted, over one another); a few single sheets lie on their own. Returns at most `hoechst`
 * of { x, y, z, winkel, kipp, skala, zufall }.
 */
export function papierBlaetter(art, { west, sued, ost, nord, mitte = [0, 0], frei = 20, hoechst = 1400 }) {
  const aus = [];
  for (let i = 0, x = west; x < ost && aus.length < hoechst; i++, x += 2) for (let j = 0, y = sued; y < nord && aus.length < hoechst; j++, y += 2) {
    const px = x + streu(i, j, 21) * 2, py = y + streu(i, j, 22) * 2, a = art(px, py);
    if ((a !== 2 && a !== 1) || Math.hypot(px - mitte[0], py - mitte[1]) < frei) continue;
    const rand = [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => { const b = art(px + dx, py + dy); return a === 2 ? b === 3 || b === 4 || b === 1 : b === 2; });
    const r = streu(i, j, 23);
    if (rand && r < 0.1) { // a drift
      const n = 6 + Math.floor(streu(i, j, 24) * 9);
      for (let k = 0; k < n; k++) aus.push({ x: px + (streu(i, j, 30 + k) - 0.5) * 1.8, y: py + (streu(i, j, 50 + k) - 0.5) * 1.2, z: 0.02 + 0.2 * streu(i, j, 70 + k) * (1 - k / n), winkel: streu(i, j, 90 + k) * 6.28, kipp: (streu(i, j, 110 + k) - 0.5) * 0.9, skala: 0.9 + 0.3 * streu(i, j, 130 + k), zufall: streu(i, j, 150 + k) });
    } else if (r > 0.93) aus.push({ x: px, y: py, z: 0.02, winkel: streu(i, j, 25) * 6.28, kipp: 0, skala: 1, zufall: streu(i, j, 26) }); // a loose sheet
  }
  return aus.slice(0, hoechst);
}

/** Foot tracks: chains of steps along the pavement from a start; stops where the pavement ends. [{ x, y, winkel }] per step. */
export function fussSpuren(art, plaetze, { zahl = 40, schritt = 0.72 } = {}) {
  const aus = [];
  for (let k = 0; k < plaetze.length && k < zahl; k++) {
    const p = plaetze[k]; let { x, y } = p; const w = p.zufall * Math.PI * 2, dx = Math.cos(w), dy = Math.sin(w);
    for (let s = 0; s < 14; s++) {
      x += dx * schritt; y += dy * schritt;
      if (art(x, y) !== 2) break;
      const seite = s % 2 ? 1 : -1;
      aus.push({ x: x - dy * 0.14 * seite, y: y + dx * 0.14 * seite, winkel: w });
    }
  }
  return aus;
}

/** For a parked car: which side the plough's wall lies on (the side without road: +1 left, −1 right, 0 unknown) and whether the road lies on the other side. */
export function raeumSeite(art, ort, achse) {
  const l = [-achse[1], achse[0]], links = art(ort[0] + l[0] * 2.4, ort[1] + l[1] * 2.4), rechts = art(ort[0] - l[0] * 2.4, ort[1] - l[1] * 2.4);
  if (links !== 1 && rechts === 1) return 1;
  if (rechts !== 1 && links === 1) return -1;
  return 0;
}

// ------------------------------------------------------------------ the page (browser)

const VS = `
in float teil;
in vec3 farbe;
in vec3 art;       // per instance: (unused), random, scraped windscreen (1) or not (0)
uniform mat4 u_inLokal;
out vec3 vL; out vec3 vN; out float vTeil; out vec3 vFarbe; out float vZufall; out float vTiefe;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec4 w = m * vec4(position, 1.0);
  vL = (u_inLokal * w).xyz;
  vN = normalize((u_inLokal * vec4(mat3(m) * normal, 0.0)).xyz);
  vTeil = teil; vFarbe = farbe; vZufall = art.y;
  bool weg = teil > 2.5 && teil < 3.5 && art.z < 0.5; // (the scraped windscreen only on the cars that have one)
  vec4 p = viewMatrix * w; vTiefe = -p.z;
  gl_Position = weg ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p;
}`;

const FS = `
precision highp float;
${FENSTER_GLSL}
uniform vec3 u_licht;
uniform float u_nacht;
uniform float u_look;
uniform float u_zeit;
uniform float u_daemm;
uniform vec4 u_tau, u_fest, u_wolke;
in vec3 vL; in vec3 vN; in float vTeil; in vec3 vFarbe; in float vZufall; in float vTiefe;
out vec4 aus;
float hash(vec2 z) { return fract(sin(dot(z, vec2(12.9898, 78.233))) * 43758.5453); }
float tauen(vec2 xy) {
  if (u_tau.w <= 0.0 || u_tau.z <= 0.0) return 0.0;
  float rauh = (hash(floor(xy / 1.5)) - 0.5) * 0.18 * u_tau.z + 0.12 * u_tau.z * (hash(floor(xy / 0.4) + 11.0) - 0.5);
  return u_tau.w * (1.0 - smoothstep(u_tau.z * 0.6, u_tau.z, length(xy - u_tau.xy) + rauh));
}
void main() {
  if (imFenster(vTiefe)) discard;
  vec3 n = normalize(vN);
  float tauK = u_look > 2.5 ? tauen(vL.xy) : 0.0;
  bool fl = u_look > 3.5; // the curse: grey dust, fresh white snow in the circle
  vec3 schnee = fl ? mix(vec3(0.5, 0.57, 0.66), vec3(1.0, 1.0, 1.02), tauK) : vec3(0.965, 0.972, 0.985), c;
  int t = int(vTeil + 0.5);
  if (t == 7 && hash(floor(gl_FragCoord.xy / 2.0)) < tauK * 1.4 && u_look < 3.5) discard; // (no snow in the thawed circle: no tracks in it either)
  bool lack = vFarbe.r >= 0.0; // (instances with a paint colour: the cars; the others give -1)
  float zelle = hash(floor(vL.xy / 0.2) + floor(vL.z / 0.2) * 7.0);
  if (t == 0) {
    c = schnee;
    if (lack && tauK > 0.0) { // thawed: the paint shows, snow stays on the roof and in patches
      float bleibt = fl ? max(smoothstep(0.6, 0.9, n.z) * 0.92, step(0.5, zelle) * 0.8) : max(smoothstep(0.82, 0.95, n.z) * 0.6, step(0.74, zelle) * 0.8);
      c = mix(schnee, vFarbe * (0.9 + 0.2 * zelle), tauK * (1.0 - bleibt));
    } else if (tauK > 0.0 && !lack && !fl) c = mix(schnee, vec3(0.9, 0.92, 0.95), tauK * 0.3);
    if (fl) { vec2 gz = floor(vL.xy / 0.12) + floor(vL.z / 0.12) * 3.1; c += step(0.993, hash(gz + floor(u_zeit * 2.0 + hash(gz) * 7.0))) * 0.5 * tauK * smoothstep(0.4, 0.8, n.z); }
  }
  else if (t == 1) c = vec3(0.2, 0.21, 0.24);
  else if (t == 2) c = mix(fl ? vec3(0.42, 0.49, 0.58) + 0.22 * smoothstep(0.7, 0.95, n.z) + step(0.95, hash(floor(vL.xy / 0.07) + floor(vL.z / 0.07) * 5.0)) * 0.2 : vec3(0.56, 0.57, 0.6), vFarbe, tauK);
  else if (t == 8) c = vec3(0.9, 0.85, 0.72) * (0.9 + 0.1 * vZufall); // paper: the one warm thing
  else if (t == 9) c = vec3(0.74, 0.52, 0.22) * (0.85 + 0.3 * smoothstep(0.0, 0.5, n.z + 0.4)); // frozen glue
  else if (t == 3) c = vec3(0.24, 0.27, 0.33);
  else if (t == 4) c = vec3(0.96, 0.93, 0.8);
  else if (t == 5) c = mix(vec3(0.55, 0.56, 0.58), mix(vec3(0.2, 0.42, 0.3), vec3(0.7, 0.3, 0.25), step(0.5, vZufall)), tauK * 0.9);
  else if (t == 6) c = mix(vec3(0.46, 0.48, 0.48), vec3(0.16, 0.38, 0.2), tauK);
  else c = mix(vec3(0.84, 0.85, 0.88), vec3(0.78, 0.79, 0.82), step(0.5, vZufall)); // tracks
  vec3 Lv = fl ? normalize(mix(u_fest.xyz, u_licht, tauK)) : u_licht; // (the curse: a fixed sun outside the circle, time stands still)
  float nachtK = fl ? u_nacht * tauK : u_nacht, wolke = 1.0;
  if (fl && u_wolke.z > 0.0) { // cloud shadows, as in the city's shader
    vec2 p = vL.xy / 150.0 + u_wolke.xy, i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float v = mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    wolke = 1.0 - 0.7 * u_wolke.z * smoothstep(0.38, 0.6, v);
  }
  float zur = max(dot(n, Lv), 0.0) * (1.0 - nachtK) * (fl ? mix(u_fest.w, 1.0, tauK) : 1.0);
  float boden = mix(0.72, 1.0, smoothstep(0.0, 0.55, vL.z)); // (the foot of a thing: darker, as if shaded by the ground)
  vec3 licht = fl ? mix(vec3(0.74, 0.82, 0.95), vec3(0.62, 0.76, 1.0), tauK) * (0.5 + 0.24 * n.z + 0.1) * boden + vec3(1.0, 0.96, 0.9) * zur * 0.85
                  : vec3(0.9, 0.93, 1.0) * (0.5 + 0.24 * n.z + 0.1) * boden + vec3(1.0, 0.97, 0.92) * zur * 0.6;
  aus = vec4(c * licht * mix(1.0, 0.35, nachtK) * wolke * (fl ? mix(1.0, 0.3, u_daemm) : 1.0), 1.0);
}`;

const SICHT = 125;

/**
 * Das Zeug in die Gruppe `gruppe` (Meter Ost/Nord/hoch wie die Stadt). `u`: die Uniforms der Stadt (u_inLokal, u_licht,
 * u_nacht, u_look, u_tau, u_fenster); `grund`: das Bild des Grundes; `grundLage`: { west, sued, seite } (m); `autos`:
 * [{ ort: [x, y] (lokal), achse: [a, b], typ, farbe: '#rrggbb' }]; `viertel`: [w, s, e, n].
 * Gibt { takt(auge, kamera, an), info(), gruppe, plaetze }.
 */
export function baueStrassenzeug3({ THREE, gruppe, u, grund, grundLage, autos = [], viertel, look = 'd' }) {
  const leinwand = Object.assign(document.createElement('canvas'), { width: grund.width, height: grund.height }), g = leinwand.getContext('2d', { willReadFrequently: true });
  g.drawImage(grund, 0, 0);
  const art = grundLeser(g.getImageData(0, 0, grund.width, grund.height).data, grund.width, grund.height, grundLage);
  const ziel = new THREE.Vector2(1e9, 1e9), gemacht = new THREE.Vector2(1e9, 1e9);
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: { u_inLokal: u.u_inLokal, u_licht: u.u_licht, u_nacht: u.u_nacht, u_look: { value: look === 'fluch' ? 4 : 3 }, u_zeit: u.u_zeit, u_daemm: u.u_daemm, u_fest: u.u_fest, u_wolke: u.u_wolke, u_tau: u.u_tau, u_fenster: u.u_fenster },
  });
  const wurzel = new THREE.Group(); wurzel.visible = false; wurzel.frustumCulled = false; gruppe.add(wurzel);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ort = new THREE.Vector3(), sk = new THREE.Vector3(1, 1, 1), z = new THREE.Vector3(0, 0, 1);
  let dreiecke = 0, instanzen = 0;
  /** One instanced mesh of a shape for `liste` of { x, y, winkel, z, farbe: [r, g, b] | null, rang, zufall, frei, skala, kipp }. */
  const meshes = [];
  /** One instanced mesh of a shape for `liste` of { x, y, winkel, z, farbe, rang, zufall, frei, skala, kipp }. All of them are kept; what is
   *  drawn is only what lies near the view (`auswahl`): near all of it, farther out thinner by `rang`, none beyond SICHT. */
  const stelle = (form, liste, dichtFern = 0.3) => {
    if (!liste.length) return;
    const geo = new THREE.BufferGeometry(), n = liste.length;
    geo.setAttribute('position', new THREE.BufferAttribute(form.positionen, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(form.normalen, 3));
    geo.setAttribute('teil', new THREE.BufferAttribute(form.teile, 1)); geo.setIndex(new THREE.BufferAttribute(form.indizes, 1));
    const farbe = new Float32Array(n * 3), art3 = new Float32Array(n * 3), mats = new Float32Array(n * 16);
    liste.forEach((a, i) => {
      q.setFromAxisAngle(z, a.winkel ?? 0);
      if (a.kipp) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a.kipp));
      m4.compose(ort.set(a.x, a.y, a.z ?? 0), q, sk.set(a.skala ?? 1, a.skala ?? 1, a.skala ?? 1)).toArray(mats, i * 16);
      farbe.set(a.farbe ?? [-1, 0, 0], i * 3); art3.set([a.rang ?? 0, a.zufall ?? 0, a.frei ?? 1], i * 3);
    });
    const fa = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), aa = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    geo.setAttribute('farbe', fa); geo.setAttribute('art', aa);
    const m = new THREE.InstancedMesh(geo, material, n);
    m.count = 0; m.frustumCulled = false; wurzel.add(m);
    meshes.push({ m, liste, mats, farbe, art3, fa, aa, dichtFern, dreiecke: form.dreiecke });
  };
  /** Fill each mesh with what lies near the view (a few thousand instances in all: a loop of microseconds). */
  const innen = (a) => { const t = u.u_tau.value; return t.w > 0 && Math.hypot(a.x - t.x, a.y - t.y) < t.z * 0.8; };
  let tauStand = '';
  const auswahl = () => {
    dreiecke = 0; instanzen = 0;
    for (const t of meshes) {
      let k = 0;
      for (let i = 0; i < t.liste.length; i++) {
        const a = t.liste[i], d = Math.hypot(a.x - ziel.x, a.y - ziel.y);
        if (d > SICHT) continue;
        if (a.modus && (a.modus === 'var') !== innen(a)) continue; // (the curse: the circle's variety inside, the sameness outside)
        const f = Math.min(1, Math.max(0, (d - 30) / (SICHT - 30)));
        if ((a.rang ?? 0) > 1 + (t.dichtFern - 1) * f * f * (3 - 2 * f)) continue;
        t.m.instanceMatrix.array.set(t.mats.subarray(i * 16, i * 16 + 16), k * 16);
        t.fa.array.set(t.farbe.subarray(i * 3, i * 3 + 3), k * 3); t.aa.array.set(t.art3.subarray(i * 3, i * 3 + 3), k * 3);
        k++;
      }
      t.m.count = k; t.m.instanceMatrix.needsUpdate = true; t.fa.needsUpdate = true; t.aa.needsUpdate = true;
      dreiecke += t.dreiecke * k; instanzen += k;
    }
    gemacht.copy(ziel);
  };
  // ---- the cars: shape by size (mix up to the van), a little crooked, some sunk into the plough's wall
  const gleichfoermig = look === 'fluch'; // (look fluch: outside the thawed circle everything alike; inside, variety as in d)
  const jeForm = { klein: [], kombi: [], suv: [], liefer: [] }, eisAutos = [], raeder = [], waelle = [], spuren = [];
  autos.forEach((a, i) => {
    const wk = Math.atan2(a.achse[1], a.achse[0]), r = streu(Math.round(a.ort[0] * 10), Math.round(a.ort[1] * 10), 7), c = a.farbe ?? '#888888';
    const farbe = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255);
    if (a.typ === 'fahrrad') { raeder.push({ x: a.ort[0], y: a.ort[1], winkel: wk, rang: streu(i, 3, 1), zufall: r }); return; }
    const form = a.typ === 'liefer' ? 'liefer' : a.typ === 'klein' ? (r < 0.15 ? 'kombi' : 'klein') : r < 0.3 ? 'suv' : 'kombi';
    const seite = raeumSeite(art, a.ort, a.achse), imWall = seite !== 0 && r > 0.5;
    const quer = (streu(i, 11, 2) - 0.5) * 0.2, sch = (streu(i, 12, 3) - 0.5) * 0.14 * (imWall ? 2 : 1); // (some crooked: up to 4°, those in the wall up to 8°)
    if (gleichfoermig) { const gleicheRichtung = Math.cos(wk) > 0.1 || (Math.abs(Math.cos(wk)) <= 0.1 && Math.sin(wk) >= 0); eisAutos.push({ x: a.ort[0], y: a.ort[1], winkel: gleicheRichtung ? wk : wk + Math.PI, farbe: [0.5, 0.5, 0.5], rang: 0, zufall: 0.5, frei: 0, skala: 1, modus: 'uni' }); } // (the curse: one model, one colour, all the same way) // (the curse: one model, one size, exactly parallel)
    jeForm[form].push({ modus: gleichfoermig ? 'var' : undefined, x: a.ort[0] - a.achse[1] * quer, y: a.ort[1] + a.achse[0] * quer, winkel: wk + sch, z: imWall ? -0.1 : 0, farbe, rang: streu(i, 5, 5) * 0.8, zufall: r, frei: streu(i, 6, 6) < 0.3 ? 1 : 0, skala: 0.97 + streu(i, 8, 8) * 0.08, kipp: imWall ? seite * 0.05 : 0 });
    if (imWall) { const l = [-a.achse[1], a.achse[0]]; waelle.push({ modus: gleichfoermig ? 'var' : undefined, x: a.ort[0] + l[0] * seite * (AUTOFORMEN[form].W / 2 + 0.55), y: a.ort[1] + l[1] * seite * (AUTOFORMEN[form].W / 2 + 0.55), winkel: wk, rang: streu(i, 5, 5) * 0.8, zufall: r }); }
    const ln = [-a.achse[1], a.achse[0]], roadSide = -seite || 1, sx = a.ort[0] + ln[0] * roadSide * 3.4, sy = a.ort[1] + ln[1] * roadSide * 3.4;
    if (seite !== 0 && art(sx, sy) === 1) for (const d of [-0.8, 0.8]) spuren.push({ modus: gleichfoermig ? 'var' : undefined, x: sx + ln[0] * d, y: sy + ln[1] * d, winkel: wk, laenge: 11 + streu(i, 14, 14) * 6, tyre: true });
  });
  for (const [k, liste] of Object.entries(jeForm)) stelle(schneeAuto(AUTOFORMEN[k]), liste, 0.7);
  if (eisAutos.length) stelle(eisAuto(), eisAutos, 1);
  const form = dinge();
  stelle(schneeRad(), raeder);
  stelle(form.raeumwall, waelle);
  // ---- the things of the street
  const [vw, vs, ve, vn] = viertel, plaetze = strassenPlaetze(art, { west: vw - 20, sued: vs - 20, ost: ve + 20, nord: vn + 20 });
  const nach = {};
  const erinnerung = { schlitten: 0, schneemann: 0, handschuh: 0 };
  for (const p of plaetze) {
    // (the curse: sledge and snowman stay, a few single memories, everywhere; the rest only in the circle)
    const bleibt = gleichfoermig && p.art in erinnerung && p.art !== 'schneemann' && erinnerung[p.art]++ < 3; // (without snow: a forgotten sledge, a mitten on the fence)
    (nach[p.art] ??= []).push({ modus: gleichfoermig && !bleibt ? 'var' : undefined, x: p.x, y: p.y, winkel: p.winkel, rang: bleibt ? 0 : p.rang, zufall: p.zufall, skala: p.art === 'lampe' ? 1 : 0.95 + p.zufall * 0.12 });
  }
  if (gleichfoermig) { // a mitten on a post, a few of them, between the rows' places
    const hs = plaetze.filter((p) => p.art === 'tonne' || p.art === 'briefkasten').slice(0, 3);
    for (const p of hs) (nach.handschuh ??= []).push({ x: p.x + 0.7, y: p.y, winkel: 0, rang: 0, zufall: 0.5, skala: 1 });
    stelle(form.blatt, papierBlaetter(art, { west: vw - 20, sued: vs - 20, ost: ve + 20, nord: vn + 20 }).map((s) => ({ ...s, modus: 'uni', rang: 0.3 * s.zufall })), 0.4);
  }
  if (gleichfoermig) for (const p of reihenPlaetze(art, { west: vw - 20, sued: vs - 20, ost: ve + 20, nord: vn + 20 })) (nach[p.art === 'lampe' || p.art === 'tonne' ? p.art + 'E' : p.art] ??= []).push({ modus: 'uni', x: p.x, y: p.y, winkel: p.winkel, rang: 0, zufall: 0.5, skala: 1 });
  for (const [k, liste] of Object.entries(nach)) stelle(form[k], liste);
  // ---- tracks: flat strips just over the ground (feet: small, tyres: long double lines)
  const schritte = fussSpuren(art, plaetze).map((p, i) => ({ x: p.x, y: p.y, z: 0.02, winkel: p.winkel, rang: streu(i, 2, 2) * 0.9, zufall: streu(i, 1, 1) }));
  const quad = (hx, hy) => { const f = bau(); f.flaeche([[-hx, -hy, 0], [hx, -hy, 0], [hx, hy, 0], [-hx, hy, 0]], TEIL.spur, [0, 0, -1]); return f.fertig(); };
  const fuss = quad(0.09, 0.16), reifen = quad(7, 0.09);
  stelle({ ...fuss, dreiecke: 2 }, schritte.map((s) => ({ ...s, modus: gleichfoermig ? 'var' : undefined })));
  stelle({ ...reifen, dreiecke: 2 }, spuren.map((s, i) => ({ x: s.x, y: s.y, z: 0.025, winkel: s.winkel, rang: 0.3 * streu(i, 4, 4), zufall: streu(i, 2, 4) })));
  const nachGrund = new THREE.Vector3(), rich = new THREE.Vector3();
  return {
    gruppe: wurzel, plaetze,
    /** Each frame: where the view looks (the camera's ray on the ground, local m) and whether the white quarter is on. */
    takt(auge, an, kamera = null, inLokal = null) {
      wurzel.visible = an;
      if (!an) return;
      if (kamera && inLokal) {
        kamera.getWorldDirection(rich); kamera.getWorldPosition(nachGrund);
        nachGrund.applyMatrix4(inLokal); rich.transformDirection(inLokal); // (in the quarter's own metres: z is up there)
        const t = rich.z < -0.05 ? -nachGrund.z / rich.z : 0; nachGrund.addScaledVector(rich, Math.min(Math.max(t, 0), 900));
        ziel.set(nachGrund.x, nachGrund.y);
        const ts = u.u_tau.value.toArray().join('|'); // (the circle grows: what stands in it changes)
        if (ziel.distanceTo(gemacht) > 6 || ts !== tauStand) { tauStand = ts; auswahl(); }
      }
    },
    info: () => ({ instanzen, dreiecke, ziel: [ziel.x, ziel.y], autos: autos.length, plaetze: plaetze.length, spuren: spuren.length }),
  };
}
