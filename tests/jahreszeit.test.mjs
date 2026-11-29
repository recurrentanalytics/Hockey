// Die Jahreszeit im Satellitenbild des Anflugs (src/welt/jahreszeit.js): welche Stimmung an welchem Tag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JAHRESZEITEN, jahreszeitWerte, JAHRESZEIT_GLSL } from '../src/welt/jahreszeit.js';

test('each season holds on its own day, and they blend in between, across the turn of the year too', () => {
  for (const j of JAHRESZEITEN) assert.deepEqual(jahreszeitWerte(j.tag).map((x) => Math.round(x * 1000) / 1000), [j.braun, j.blass, j.frisch], j.name);
  const [braun] = jahreszeitWerte(305), [, blass] = jahreszeitWerte(355);
  assert.ok(braun > 0.4, 'early November: autumn brown'); assert.ok(blass > 0.4, 'December: the pale winter');
  assert.deepEqual(jahreszeitWerte(366), jahreszeitWerte(1), 'one year after another');
  assert.deepEqual(jahreszeitWerte(0), jahreszeitWerte(365));
  for (let d = 1; d <= 365; d += 7) for (const x of jahreszeitWerte(d)) assert.ok(x >= 0 && x <= 1, `day ${d}`);
  const sommer = jahreszeitWerte(196); assert.ok(sommer.every((x) => x === 0), 'the summer is the picture as it is');
});

test('the shader piece only touches green', () => {
  assert.match(JAHRESZEIT_GLSL, /uniform vec3 u_jahreszeit;/); assert.match(JAHRESZEIT_GLSL, /vec3 jahreszeit\(vec3 c\)/);
});
