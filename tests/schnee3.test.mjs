// Deutschland im Anflug (src/drei/schnee3.js): grau und ganz verschneit, vorab gebacken; der Rest der Welt bleibt der
// normale Globus. Die Grenze aus Natural Earth, die Städte heller nach den Nachtlichtern; nichts wird live geladen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SCHNEE, LAND, kachelGrad, kachelnFuer, innen, landDecke, schneeSicht } from '../src/drei/schnee3.js';

test('the tiles of the night lights over Germany', () => {
  assert.equal(kachelGrad(6), 4.5);
  assert.equal(kachelnFuer(6, LAND.gebiet).length, 9, '3 across, 3 down');
  const [w, s, e, n] = LAND.gebiet; assert.ok(w < 5.9 && e > 15.0 && s < 47.3 && n > 55.0, 'the whole country');
});

test('inside the border: a square ring counts its inside, with soft pixels at the edge; outside nothing', () => {
  const ring = [[1, 1], [3, 1], [3, 3], [1, 3]], m = innen([ring], [0, 0, 4, 4], 4, 4);
  assert.equal(m[1 * 4 + 1], 1); assert.equal(m[2 * 4 + 2], 1); assert.equal(m[0], 0); assert.equal(m[3 * 4 + 3], 0);
});

test('the cover: grey snow, the towns whiter, opaque inside, soft at the border, nothing outside', () => {
  const W = 30, H = 20, hell = new Float32Array(W * H), maske = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < 15; x++) maske[y * W + x] = 1; // the land on the left
  hell[10 * W + 5] = 0.9; // a town
  const { farbe, deckung } = landDecke(hell, maske, W, H);
  assert.equal(deckung[10 * W + 3], 1, 'inside'); assert.equal(deckung[10 * W + 25], 0, 'outside: the normal globe');
  assert.ok(deckung[10 * W + 14] > 0 && deckung[10 * W + 14] < 1, 'soft at the border');
  assert.ok(farbe[(10 * W + 5) * 3] > farbe[(10 * W + 10) * 3], 'the town whiter than the land');
  assert.ok(Math.abs(farbe[(10 * W + 10) * 3] - LAND.grau[0]) < 0.02, 'the land a pale grey');
});

test('the baked cover is in the game, with its area and sources; the world and Europe maps are gone', () => {
  const k = JSON.parse(readFileSync(new URL('../assets/welt/schnee/schnee.json', import.meta.url), 'utf8'));
  assert.ok(existsSync(new URL(`../assets/welt/schnee/${k.deutschland.datei}`, import.meta.url)));
  assert.deepEqual(k.deutschland.gebiet, LAND.gebiet); assert.match(k.quelle, /Natural Earth/); assert.match(k.quelle, /Black Marble/);
  assert.ok(!existsSync(new URL('../assets/welt/schnee/welt.png', import.meta.url)) && !existsSync(new URL('../assets/welt/schnee/europa.png', import.meta.url)));
});

test('the cover fades as the camera comes down over the city', () => {
  assert.equal(schneeSicht(1e6), 1); assert.equal(schneeSicht(SCHNEE.bis[1] - 1), 0); assert.ok(schneeSicht(6000) > 0 && schneeSicht(6000) < 1);
});
