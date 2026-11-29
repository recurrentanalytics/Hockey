// Die Autos der Three.js-Probe (src/drei/autos3.js): die Farbe des Lacks und wie ein Auto an seinem Platz steht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { farbwerte, autoMatrix } from '../src/drei/autos3.js';

test('the paint: a CSS colour as the picture means it, no colour management', () => {
  assert.deepEqual(farbwerte('#ff0080'), [1, 0, 128 / 255]);
  assert.deepEqual(farbwerte('#3a86c8').map((x) => Math.round(x * 255)), [0x3a, 0x86, 0xc8]);
});

test('a car stands along its axis, left of it its left side, upright, on the ground at its place', () => {
  const m = autoMatrix([10, -5], [0, 1]); // facing north
  const mal = (v) => [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * v[3]);
  assert.deepEqual(mal([1, 0, 0, 1]), [10, -4, 0], 'its front: one metre north');
  assert.deepEqual(mal([0, 1, 0, 1]), [9, -5, 0], 'its left: one metre west');
  assert.deepEqual(mal([0, 0, 1, 1]), [10, -5, 1], 'up stays up');
});
