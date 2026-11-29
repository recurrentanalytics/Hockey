// The shadows of houses and trees in the Three.js probe (src/drei/schatten3.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { zurSonne, schattenTiefe, baumWerfer, SCHATTEN3 } from '../src/drei/schatten3.js';

const nah = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} statt ${b}`);

test('towards the sun: a unit vector, south at noon, up by its height, turned into the grid by the convergence', () => {
  const s = zurSonne(180, 60);
  nah(Math.hypot(...s), 1, 1e-12, 'unit'); nah(s[0], 0, 1e-12, 'noon: no east'); assert.ok(s[1] < 0, 'south'); nah(s[2], Math.sin(Math.PI / 3), 1e-12, 'height 60°');
  const w = zurSonne(270, 10); assert.ok(w[0] < -0.9, 'evening: west');
  const g = zurSonne(90, 30, 0.59); assert.ok(g[1] > 0, 'east of the central meridian the grid leans: a sun due east shows a little north in the grid');
  assert.ok(zurSonne(180, -5)[2] > 0, 'never below the horizon (the map would be empty)');
});

test('how dark: full in the sun, nothing under clouds or at night', () => {
  assert.equal(schattenTiefe(1), SCHATTEN3.tiefe); assert.equal(schattenTiefe(0), 0); assert.equal(schattenTiefe(2), SCHATTEN3.tiefe); assert.equal(schattenTiefe(-1), 0);
});

test('a tree casts with two faces (trunk and crown) at its foot, in its picture coordinates', () => {
  const t = { hoehe: 16, krone: 5, spiegeln: false, id: 'x' }, f = baumWerfer(t, [10, 20], { seiten: 1, grenze: 0.6 }, { azimut: 200, hoehe: 40 });
  assert.equal(f.P.length, 8 * 3, 'eight corners'); assert.equal(f.I.length, 12, 'four triangles'); assert.equal(f.U.length, 16);
  const xs = f.P.filter((_, i) => i % 3 === 0), ys = f.P.filter((_, i) => i % 3 === 1), zs = f.P.filter((_, i) => i % 3 === 2);
  assert.ok(Math.max(...xs.map((x) => Math.abs(x - 10))) < 12 && Math.max(...ys.map((y) => Math.abs(y - 20))) < 12, 'round its foot');
  assert.ok(Math.min(...zs) >= 0.05 && Math.max(...zs) <= 16.5, 'from the ground to its top');
  assert.ok(f.U.every((u) => u >= 0 && u <= 1), 'picture coordinates');
});
