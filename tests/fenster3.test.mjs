// The window round the figure in the Three.js probe (src/drei/fenster3.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fensterWerte, FENSTER3, FENSTER_GLSL } from '../src/drei/fenster3.js';

const nah = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} statt ${b}`);

test('where the window is: the figure on the drawing buffer, counted from the bottom left as gl_FragCoord is', () => {
  const [x, y, r, t] = fensterWerte({ ndc: [0, 0], tiefe: 11, fov: 50, breitePx: 1280, hoehePx: 720 });
  assert.deepEqual([x, y, t], [640, 360, 11]);
  nah(r, (FENSTER3.radius / 11) * (360 / Math.tan((25 * Math.PI) / 180)), 1e-9, 'perspective radius');
  const [lx, ly] = fensterWerte({ ndc: [-1, 1], tiefe: 5, breitePx: 1000, hoehePx: 500 });
  assert.deepEqual([lx, ly], [0, 500], 'top left of the picture');
});

test('the nearer the figure, the bigger the window; a straight-down camera keeps it the same at every depth', () => {
  const r = (t) => fensterWerte({ ndc: [0, 0], tiefe: t, breitePx: 1280, hoehePx: 720 })[2];
  assert.ok(r(8) > r(30) * 3);
  const o = (t) => fensterWerte({ ndc: [0, 0], tiefe: t, ortho: true, breiteM: 128, breitePx: 1280, hoehePx: 720 })[2];
  assert.equal(o(100), o(2000)); nah(o(500), FENSTER3.radius * 10, 1e-9, '10 px per metre');
});

test('no window for a figure behind the eye or out of the picture', () => {
  assert.equal(fensterWerte({ ndc: [0, 0], tiefe: -3, breitePx: 100, hoehePx: 100 })[2], 0);
  assert.equal(fensterWerte({ ndc: [3, 0], tiefe: 10, breitePx: 100, hoehePx: 100 })[2], 0);
});

test('the shader piece: one uniform, one function, the numbers of FENSTER3', () => {
  assert.match(FENSTER_GLSL, /uniform vec4 u_fenster;/);
  assert.match(FENSTER_GLSL, /bool imFenster\(float tiefe\)/);
  assert.ok(FENSTER_GLSL.includes(FENSTER3.vorsprung.toFixed(2)) && FENSTER_GLSL.includes(FENSTER3.nah.toFixed(1)));
});
