// Der Schnee auf der Erde des Anflugs (src/drei/schnee3.js): vorab gebacken aus den Nachtlichtern, viel Schnee, wo
// Menschen leben, weniger in der Natur, keiner auf dem Meer; die Karte liegt im Spiel, nichts wird live geladen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SCHNEE, SIEDLUNG, kachelGrad, kachelnFuer, deckung, schneeSicht, kartenStaerke } from '../src/drei/schnee3.js';

test('the tiles of the night lights: level and area as the bake asks for them', () => {
  assert.equal(kachelGrad(3), 36); assert.equal(kachelGrad(5), 9);
  assert.equal(kachelnFuer(3, [-180, -90, 180, 90]).length, 50, '10 across, 5 down');
  const [w, s, e, n] = SIEDLUNG.europa;
  assert.ok(w < 9.74 && e > 9.74 && s < 46 && n > 52.39, 'the fine map covers Hannover and the Alps');
});

test('snow where people live, less round about, a thin cover over the land, none on the sea', () => {
  const w = 41, h = 41, hell = new Float32Array(w * h), land = new Float32Array(w * h).fill(1);
  hell[20 * w + 20] = 0.9; // a town
  for (let y = 0; y < h; y++) land[y * w + 40] = 0; // the sea at the right edge
  const d = deckung(hell, w, h, { weite: 3, land });
  assert.equal(d[20 * w + 20], 1, 'the town is white');
  assert.ok(d[20 * w + 24] > d[20 * w + 30] && d[20 * w + 30] > 0, 'less with distance, never none on land');
  assert.ok(d[0] > 0.5 && d[0] < d[20 * w + 20], 'far nature: snow too (over everything), less than in the town');
  assert.equal(d[20 * w + 40], 0, 'nothing on the sea');
  assert.ok(Array.from(d).every((x) => Number.isFinite(x) && x >= 0 && x <= 1));
});

test('the baked maps are in the game, with their areas and source', () => {
  const k = JSON.parse(readFileSync(new URL('../assets/welt/schnee/schnee.json', import.meta.url), 'utf8'));
  for (const teil of ['welt', 'europa']) assert.ok(existsSync(new URL(`../assets/welt/schnee/${k[teil].datei}`, import.meta.url)), teil);
  assert.deepEqual(k.europa.gebiet, SIEDLUNG.europa); assert.deepEqual(k.welt.gebiet, [-180, -90, 180, 90]);
  assert.match(k.quelle, /Black Marble/); assert.match(k.quelle, /OpenStreetMap/);
});

test('the shells fade as the camera comes down; the weather at the Boni says how much shows', () => {
  assert.equal(schneeSicht(1e6), 1); assert.equal(schneeSicht(5000), 0); assert.ok(schneeSicht(19000) > 0 && schneeSicht(19000) < 1);
  assert.equal(kartenStaerke(0), 0, 'summer: no snow anywhere'); assert.equal(kartenStaerke(0.85), 1, 'winter, and the story: all of it');
  assert.ok(kartenStaerke(SCHNEE.voll / 2) > 0.4 && kartenStaerke(SCHNEE.voll / 2) < 0.6);
});
