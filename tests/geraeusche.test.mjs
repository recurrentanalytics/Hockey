// The sound of the quarter: what is heard when (src/welt/geraeusche.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mischung, motorLaut } from '../src/welt/geraeusche.js';

const sommer = { foliage: 1 }, winter = { foliage: 0 };

test('sound: the town is louder by day, rain is heard when it rains, snow muffles', () => {
  const tag = mischung({ v: { day: 1, season: sommer } }), nacht = mischung({ v: { day: 0, season: sommer } });
  assert.ok(tag.stadt > nacht.stadt && nacht.stadt > 0, 'quieter at night, never silent');
  assert.equal(tag.regen, 0); assert.equal(mischung({ v: { day: 1 }, look: 'rain' }).regen, 1);
  assert.ok(mischung({ v: { day: 1 }, look: 'snow' }).stadt < mischung({ v: { day: 1 }, look: 'clouds' }).stadt);
});

test('sound: birds by day, more in summer than in winter, none in the rain; an owl only at night', () => {
  assert.ok(mischung({ v: { day: 1, season: sommer } }).voegel > mischung({ v: { day: 1, season: winter } }).voegel);
  assert.equal(mischung({ v: { day: 1, season: sommer }, look: 'rain' }).voegel, 0);
  assert.equal(mischung({ v: { day: 0, season: sommer } }).voegel, 0);
  assert.equal(mischung({ v: { day: 0 } }).eule, 1); assert.equal(mischung({ v: { day: 1 } }).eule, 0);
});

test('sound: the crowd by its size and how near the court is; a car by its distance', () => {
  const nah = mischung({ menge: 50, platz: 10 }), fern = mischung({ menge: 50, platz: 100 }), leer = mischung({ menge: 0, platz: 10 });
  assert.ok(nah.menge > fern.menge && fern.menge > 0 && leer.menge === 0);
  assert.equal(mischung({ menge: 50, platz: 500 }).menge, 0, 'out of earshot');
  assert.equal(motorLaut(5), 1); assert.equal(motorLaut(200), 0); assert.ok(motorLaut(30) > motorLaut(60));
});

test('sound: the ice-cream van plays its own little tune, louder as it comes near', async () => {
  const { EIS_MELODIE, eisLaut } = await import('../src/welt/geraeusche.js');
  assert.equal(EIS_MELODIE.length, 8); assert.ok(EIS_MELODIE.every(([f, s]) => f > 200 && f < 2000 && s > 0));
  assert.equal(eisLaut(null), 0); assert.equal(eisLaut(0), 1); assert.ok(eisLaut(20) > eisLaut(60)); assert.equal(eisLaut(200), 0);
});
