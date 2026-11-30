// The crowns round the court's middle (src/drei/stadt3.js, kronenMass): small enough not to hide the court, with a trunk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kronenMass } from '../src/drei/stadt3.js';

test('a crown within 28 m of the middle is half size and has a trunk; from 42 m it is as measured', () => {
  const nah = kronenMass(10, 5, 6, 18), fern = kronenMass(200, 0, 6, 18);
  assert.equal(nah.r, 3); assert.ok(nah.sz < 5 && nah.stamm > 5, 'a trunk under the small crown');
  assert.equal(fern.r, 6); assert.equal(fern.sz, Math.min(7.5, 10.8));
  assert.equal(fern.stamm, 0, 'no trunk far out (the draw count stays low)');
});

test('the size grows back smoothly between 28 and 42 m, never below half', () => {
  let vorher = 0;
  for (let d = 0; d <= 60; d += 2) { const m = kronenMass(d, 0, 6, 18); assert.ok(m.r >= 3 - 1e-9 && m.r <= 6 + 1e-9 && m.r >= vorher - 1e-9); vorher = m.r; }
});
