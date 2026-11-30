// The whole white city's tiles (src/welt/kachelwahl.js): which to show and which to load next, by the eye's distance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reichweite, abstandZurKachel, kachelWahl } from '../src/welt/kachelwahl.js';

const gitter = [];
for (let x = -10; x <= 10; x++) for (let y = -10; y <= 10; y++) gitter.push({ datei: `k_${x}_${y}`, mitte: [x * 1000 + 500, y * 1000 + 500] });

test('the distance to a tile: none inside it, to its edge outside', () => {
  assert.equal(abstandZurKachel([500, 500], [500, 500]), 0);
  assert.equal(abstandZurKachel([900, 100], [500, 500]), 0);
  assert.equal(abstandZurKachel([1600, 500], [500, 500]), 600);
  assert.equal(Math.round(abstandZurKachel([1300, 1400], [500, 500])), 500);
});

test('the reach: at least a few kilometres, farther as the haze lies farther and the eye is higher, never all the earth', () => {
  assert.equal(reichweite(100, 1000), 4000);
  assert.ok(reichweite(500, 5200) > 9000, 'the flight sees the haze out');
  assert.ok(reichweite(18000, 40000) >= 30000 && reichweite(1e7, 1e7) === 30000);
});

test('the choice: tiles within reach shown, the nearest not yet loaded come first, only a few at once', () => {
  const w = kachelWahl(gitter, [0, 0], { reichweite: 2500, parallel: 3 });
  for (const d of w.zeigen) { const k = gitter.find((x) => x.datei === d); assert.ok(abstandZurKachel([0, 0], k.mitte) <= 2500); }
  assert.ok(w.zeigen.has('k_0_0') && w.zeigen.has('k_-1_-1') && !w.zeigen.has('k_5_5'));
  assert.equal(w.laden.length, 3);
  for (const d of w.laden) assert.ok(['k_0_0', 'k_-1_0', 'k_0_-1', 'k_-1_-1'].includes(d), `${d}: one of the four round the eye first`);
  const weiter = kachelWahl(gitter, [0, 0], { reichweite: 2500, geladen: new Set(['k_0_0', 'k_-1_0', 'k_0_-1', 'k_-1_-1']), laedt: 1, parallel: 3 });
  assert.equal(weiter.laden.length, 2, 'two more while one loads');
  assert.ok(weiter.laden.every((d) => !['k_0_0', 'k_-1_0', 'k_0_-1', 'k_-1_-1'].includes(d)));
  assert.equal(kachelWahl(gitter, [0, 0], { reichweite: 2500, laedt: 3, parallel: 3 }).laden.length, 0, 'none while enough load');
  assert.equal(kachelWahl(gitter, [1e6, 0], { reichweite: 2500 }).zeigen.size, 0, 'far away: nothing');
});
