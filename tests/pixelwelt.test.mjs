// The pixel world's fixed 2:1 view (src/pixel/projektion.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PIXEL, zuSchirm, matrix, vomSchirm, ganz, sichtbareWaende, tiefe } from '../src/pixel/projektion.js';

test('pixel world: a line on the ground runs two pixels across for one up or down', () => {
  const [x, y] = zuSchirm([1, 0]); assert.equal(x / y, 2, 'axis a: down to the right, 2:1');
  const [x2, y2] = zuSchirm([0, 1]); assert.equal(x2 / -y2, 2, 'axis b: up to the right, 2:1');
  assert.deepEqual(zuSchirm([0, 0], 1), [0, -PIXEL.k * PIXEL.hoch], 'height goes straight up');
  const [a, b, c, d] = matrix(); for (const p of [[3, -2], [-7.5, 4]]) assert.deepEqual([a * p[0] + c * p[1], b * p[0] + d * p[1]], zuSchirm(p), 'the canvas transform is the same map');
});

test('pixel world: keys move the figure in screen directions; the camera stands on whole pixels', () => {
  const rechts = vomSchirm([1, 0]), [x, y] = zuSchirm(rechts); assert.ok(x > 0 && Math.abs(y) < 1e-9, 'right is right on the screen');
  const hoch = vomSchirm([0, -1]), [x2, y2] = zuSchirm(hoch); assert.ok(y2 < 0 && Math.abs(x2) < 1e-9, 'up is up on the screen');
  for (const r of [rechts, hoch, vomSchirm([1, 1])]) assert.ok(Math.abs(Math.hypot(...r) - 1) < 1e-12, 'unit length: the same pace every way');
  assert.deepEqual(ganz([3.4, -2.6]), [3, -3]);
});

test('pixel world: of a box the camera sees the two walls towards it; nearer things are drawn later', () => {
  const kiste = [[0, 0], [4, 0], [4, 2], [0, 2], [0, 0]]; // counter-clockwise in (a, b)
  const w = sichtbareWaende(kiste).sort();
  assert.deepEqual(w, [0, 1], 'the wall at b = 0 (towards the camera) and the one at a = 4');
  assert.deepEqual(sichtbareWaende([...kiste].reverse()).length, 2, 'either winding');
  assert.ok(tiefe([5, -5]) > tiefe([0, 0]), 'down the screen is nearer');
});
