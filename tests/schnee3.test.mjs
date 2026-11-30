// Deutschland im Anflug (src/drei/schnee3.js): grau und ganz verschneit, vorab gebacken; der Rest der Welt bleibt der
// normale Globus. Die Grenze aus Natural Earth, die Städte heller nach den Nachtlichtern; nichts wird live geladen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SCHNEE, LAND, kachelGrad, kachelnFuer, innen, landDecke, schneeSicht, abstand, abstrahlen, kmJePixelIn } from '../src/drei/schnee3.js';

test('the tiles of the night lights over Germany', () => {
  assert.equal(kachelGrad(6), 4.5);
  assert.equal(kachelnFuer(6, LAND.gebiet).length, 20, '5 across, 4 down');
  const [w, s, e, n] = LAND.gebiet; assert.ok(w < 5.9 - 3 && e > 15.0 + 3 && s < 47.3 - 2 && n > 55.0 + 2, 'the whole country and its neighbours round it');
});

test('inside the border: a square ring counts its inside, with soft pixels at the edge; outside nothing', () => {
  const ring = [[1, 1], [3, 1], [3, 3], [1, 3]], m = innen([ring], [0, 0, 4, 4], 4, 4);
  assert.equal(m[1 * 4 + 1], 1); assert.equal(m[2 * 4 + 2], 1); assert.equal(m[0], 0); assert.equal(m[3 * 4 + 3], 0);
});

test('the distance from the land: 0 on it, growing outwards in km, each row its own width', () => {
  const W = 20, H = 5, m = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < 5; x++) m[y * W + x] = 1;
  const d = abstand(m, W, H, () => [2, 3]);
  assert.equal(d[2 * W + 3], 0); assert.equal(d[2 * W + 5], 2); assert.equal(d[2 * W + 10], 12);
  const km = kmJePixelIn([0, 50, 10, 60], 10, 10); assert.ok(km(0)[0] < km(9)[0], 'narrower towards the north'); assert.ok(Math.abs(km(5)[1] - 110.6) < 0.1);
});

test('beyond the border the snow fades out smoothly; lit towns keep a little of it farther', () => {
  assert.equal(abstrahlen(0), 1); assert.equal(abstrahlen(LAND.ueber + 1), 0, 'the open land: none');
  const reihe = Array.from({ length: 60 }, (_, i) => abstrahlen(i * 2)); assert.ok(reihe.every((v, i) => i === 0 || v <= reihe[i - 1]), 'never brighter outwards: no rings');
  const stadt = abstrahlen(LAND.ueber * 2, 1); assert.ok(stadt > 0 && stadt <= LAND.staedteStaerke, 'a town beyond keeps some');
  assert.equal(abstrahlen(LAND.staedte + 1, 1), 0, 'far away nothing');
});

test('the cover: grey snow, the towns whiter, opaque inside, fading beyond the border, nothing far out', () => {
  const W = 60, H = 20, hell = new Float32Array(W * H), maske = new Float32Array(W * H), km = () => [5, 5];
  for (let y = 0; y < H; y++) for (let x = 0; x < 20; x++) maske[y * W + x] = 1; // the land on the left
  hell[10 * W + 5] = 0.9; // a town
  const { farbe, deckung } = landDecke(hell, maske, W, H, { kmJePixel: km, rand: 0 });
  assert.equal(deckung[10 * W + 10], 1, 'inside');
  const nah = deckung[10 * W + 22], weiter = deckung[10 * W + 26];
  assert.ok(nah > weiter && weiter > 0 && nah < 1, 'beyond the border it fades');
  assert.equal(deckung[10 * W + 50], 0, 'far out: the normal globe');
  assert.ok(farbe[(10 * W + 5) * 3] > farbe[(10 * W + 10) * 3], 'the town whiter than the land');
  assert.ok(Math.abs(farbe[(10 * W + 10) * 3] - LAND.grau[0]) < 0.02, 'the land a pale grey');
  assert.ok(deckung.every((v) => v >= 0 && v <= 1), 'never above 1 (it would wrap round to a hole in the picture)');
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
