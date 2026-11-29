// The match in the Three.js probe (src/drei/spiel3.js): the fixed game camera and the bridge to the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ORT from '../locations/boni/ort.js';
import { spielBlick, augeVor, spielZuSzene, zuBild, verdeckt, SPIELKAMERA } from '../src/drei/spiel3.js';

const frame = JSON.parse(readFileSync(new URL('../locations/boni/geo/rahmen.json', import.meta.url), 'utf8'));
const nah = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} statt ${b}`);

test('the game camera is the world\'s: 60° from the vertical along the court\'s view, the fence fills the width', () => {
  const quer = spielBlick(ORT, 16 / 9), hoch = spielBlick(ORT, 9 / 16);
  assert.equal(quer.kurs, ORT.blick.richtung); assert.equal(quer.neigung, 90 - ORT.blick.neigung);
  nah(quer.breite, ORT.zaun.laenge / SPIELKAMERA.fuellt.quer, 1e-9, 'landscape: the fence a little narrower than the picture');
  nah(hoch.breite, ORT.zaun.laenge / SPIELKAMERA.fuellt.hoch, 1e-9, 'portrait: nearly the whole width');
  // the picture is breite wide at the target, in either format (Three.js counts the vertical angle)
  for (const [b, aspekt] of [[quer, 16 / 9], [hoch, 9 / 16]]) {
    const quer2 = 2 * b.abstand * Math.tan(((b.fovSenkrecht / 2) * Math.PI) / 180) * aspekt;
    nah(quer2, b.breite, 1e-6, `width at the target, aspect ${aspekt.toFixed(2)}`);
  }
  nah(spielBlick(ORT, 1).fovSenkrecht, SPIELKAMERA.fov, 1e-9, 'square: 20° both ways');
  assert.ok(quer.ziel[0] === 0 && quer.ziel[1] > 0, 'a little beyond the centre line');
});

test('the eye stands back along the view and up by the tilt', () => {
  const a = augeVor([10, 20, 0], 90, 30, 100); // looking east, 30° down
  nah(a[0], 10 - 100 * Math.cos(Math.PI / 6), 1e-9, 'west of the target'); nah(a[1], 20, 1e-9, 'same north'); nah(a[2], 50, 1e-9, 'up by sin 30°');
  const n = augeVor([0, 0, 0], 0, 45, 10); nah(n[1], -10 * Math.SQRT1_2, 1e-9, 'looking north: the eye stands south');
});

test('game metres land on the court\'s axes in the scene', () => {
  const [A, B] = [frame.achse_a, frame.achse_b], m = spielZuSzene(A, B);
  const durch = ([x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
  // x along the court: along axis a; scene (east, up, -north)
  assert.deepEqual(durch([1, 0, 0]), [A[0], 0, -A[1]]);
  // y towards the camera: against axis b
  assert.deepEqual(durch([0, 1, 0]), [-B[0], 0, B[1]]);
  assert.deepEqual(durch([0, 0, 1]), [0, 1, 0], 'z up');
  // the camera looks along +b: the game's "towards the camera" is the camera side
  nah(frame.kompassrichtung_b_grad, ORT.blick.richtung, 1, 'the camera looks along axis b');
});

test('the bridge turns clip space into CSS pixels; what stands before the court is found', () => {
  const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  assert.deepEqual(zuBild(ident, [0, 0, 0], 800, 400), { x: 400, y: 200 }, 'the centre');
  assert.deepEqual(zuBild(ident, [-1, 1, 0], 800, 400), { x: 0, y: 0 }, 'top left');
  const platz = [100, 100, 300, 200];
  assert.equal(verdeckt([150, 50, 180, 150], 40, platz, 80), true, 'a tree in front over the court');
  assert.equal(verdeckt([150, 50, 180, 150], 120, platz, 80), false, 'behind the court: no');
  assert.equal(verdeckt([310, 50, 380, 150], 40, platz, 80), false, 'beside the court: no');
});

test('the probe page sets the bridge before the game\'s modules load and has the game\'s canvas', () => {
  const html = readFileSync(new URL('../welt-three.html', import.meta.url), 'utf8');
  const bruecke = html.indexOf('globalThis.BONI_3D = { pausiert: true }'), modul = html.indexOf('type="module"');
  assert.ok(bruecke > 0 && bruecke < modul, 'a plain script before the first module');
  assert.match(html, /<canvas id="screen" tabindex="0"><\/canvas>/);
  assert.match(html, /id="spielstart"/);
});
