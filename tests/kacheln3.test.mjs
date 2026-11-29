// The Google tiles in the Three.js probe (src/drei/kacheln3.js): where they lie, where they are cut away, the haze.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fromUtm32, toUtm32 } from '../src/welt/utm.js';
import { geoZuEcef, gitterZuEcef, umkehren, durch, ausschnitt, imAusschnitt, dunstBei, quellenText, quellenBilder, KACHELN, BIBLIOTHEK, GOOGLE_3D_TILES, TOKEN_KEY } from '../src/drei/kacheln3.js';

const frame = JSON.parse(readFileSync(new URL('../locations/boni/geo/rahmen.json', import.meta.url), 'utf8'));
const [E0, N0] = frame.ursprung_utm32;
const nah = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} statt ${b}`);

test('earth-fixed coordinates of known points', () => {
  const [x, y, z] = geoZuEcef(0, 0, 0);
  nah(x, 6378137, 1e-6, 'equator, Greenwich'); nah(y, 0, 1e-6, 'y'); nah(z, 0, 1e-6, 'z');
  nah(geoZuEcef(0, 90, 0)[2], 6356752.314, 1e-3, 'the pole lies on the short axis');
  const p = geoZuEcef(9.75, 52.39, 100), q = geoZuEcef(9.75, 52.39, 0);
  nah(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), 100, 1e-6, 'height goes straight up');
});

test('the grid of the world (UTM metres round the court) lands on the right places of the earth', () => {
  const m = gitterZuEcef([E0, N0], 0), zurueck = umkehren(m);
  // a grid point → its true earth position (via the exact UTM formulae) → back through the inverse: the same grid metres
  for (const [de, dn] of [[0, 0], [100, 0], [0, 100], [-220, 225], [500, -500]]) {
    const [lon, lat] = fromUtm32(E0 + de, N0 + dn), [x, y, z] = durch(zurueck, geoZuEcef(lon, lat, 0));
    const tol = Math.hypot(de, dn) < 300 ? 0.02 : 0.05; // the earth bends away below a flat grid: 2 cm at 500 m
    nah(x, de, tol, `east at ${de}/${dn}`); nah(y, dn, tol, `north at ${de}/${dn}`);
    nah(z, -(de * de + dn * dn) / (2 * 6.39e6), 0.01, `the ground falls away with the earth's curve at ${de}/${dn}`);
  }
  // and the origin itself
  const [lon, lat] = fromUtm32(E0, N0);
  const o = geoZuEcef(lon, lat, 0), oo = durch(m, [0, 0, 0]);
  for (let i = 0; i < 3; i++) nah(oo[i], o[i], 1e-6, 'the origin');
});

test('the grid stands a little askew to true north (meridian convergence), and is not ignored', () => {
  // walk 300 m grid north: in true terms that is a little east of north here (east of the zone's central meridian the
  // meridians run together towards the pole, the grid lines stay parallel)
  const [lon0] = fromUtm32(E0, N0), [lon1] = fromUtm32(E0, N0 + 300);
  assert.ok(lon1 > lon0, 'grid north leans east of true north east of 9°E');
  const winkel = Math.atan2((lon1 - lon0) * 111320 * Math.cos((52.39 * Math.PI) / 180), 300) * (180 / Math.PI);
  assert.ok(winkel > 0.4 && winkel < 0.8, `about 0.6°, got ${winkel.toFixed(2)}°`);
  // the matrix's north axis is that grid north, not true north
  const m = gitterZuEcef([E0, N0], 0), nord = [m[4], m[5], m[6]], [lon, lat] = fromUtm32(E0, N0);
  const l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180, ost = [-Math.sin(l), Math.cos(l), 0];
  const quer = (nord[0] * ost[0] + nord[1] * ost[1]) / Math.hypot(...nord);
  nah(Math.asin(quer) * (180 / Math.PI), winkel, 0.02, 'the north axis leans by the convergence');
  // ...and to toUtm32: a round trip through the earth
  const [e, n] = toUtm32(lon, lat); nah(e, E0, 1e-3, 'E'); nah(n, N0, 1e-3, 'N');
});

test('the cut covers the drawn quarter and every house in it; the haze grows with distance from it', () => {
  const r = ausschnitt(frame, [[[-222, 10], [228, 12], [5, 222]], [[0, -227]]]);
  assert.deepEqual(r, [-222, -227, 228, 222]);
  assert.deepEqual(ausschnitt(frame), [frame.ausschnitt_utm32[0] - E0, frame.ausschnitt_utm32[1] - N0, frame.ausschnitt_utm32[2] - E0, frame.ausschnitt_utm32[3] - N0]);
  assert.ok(imAusschnitt(r, [0, 0]) && !imAusschnitt(r, [300, 0]) && !imAusschnitt(null, [0, 0]));
  assert.equal(dunstBei(r, [0, 0]), 0, 'clear inside');
  assert.equal(dunstBei(r, [228, 0]), 0, 'clear at the edge');
  const a = dunstBei(r, [728, 0]), b = dunstBei(r, [1228, 0]);
  assert.ok(a > 0 && b > a, 'mistier further out');
  nah(dunstBei(r, [5000, 0]), KACHELN.dunst[2], 1e-9, 'at most the set strength');
});

test('the sources are told as plain text', () => {
  assert.deepEqual(quellenText([{ type: 'html', value: '<span>Daten <a href="x">Google</a></span><img src="logo.png">' }, { type: 'string', value: '  Landsat  ' }, { type: 'image', value: 'x.png' }]), ['Daten Google', 'Landsat']);
  assert.deepEqual(quellenText(), []);
  // the logo: pictures in the html attributions, only https or data (no script, no other scheme)
  assert.deepEqual(quellenBilder([{ type: 'html', value: '<a href="x"><img alt="G" src="https://assets.ion.cesium.com/google-credit.png"></a>' }, { type: 'html', value: "<img src='javascript:alert(1)'><img src='data:image/png;base64,AA'>" }, { type: 'string', value: '<img src="https://x/y.png">' }]),
    ['https://assets.ion.cesium.com/google-credit.png', 'data:image/png;base64,AA']);
  assert.deepEqual(quellenBilder(), []);
});

test('the page names the library, the asset and the token key the world uses; no token in the code', () => {
  const html = readFileSync(new URL('../welt.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`${BIBLIOTHEK}/build/index.three.js`) && html.includes(`${BIBLIOTHEK}/build/index.three-plugins.js`), 'the import map names the fixed version');
  const welt = readFileSync(new URL('../src/welt/welt.js', import.meta.url), 'utf8');
  assert.ok(welt.includes(`GOOGLE_3D_TILES = ${GOOGLE_3D_TILES}`) && welt.includes(`TOKEN_KEY = '${TOKEN_KEY}'`), 'the same asset and token key as the world');
  const code = readFileSync(new URL('../src/drei/kacheln3.js', import.meta.url), 'utf8') + html;
  assert.ok(!/eyJ[A-Za-z0-9_-]{20,}/.test(code), 'no token in the code');
});
