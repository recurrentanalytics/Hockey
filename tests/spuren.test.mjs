// Traces and small movement in the quarter (src/welt/spuren.js): what the figure stirs up, its track, smoke, birds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPUREN, aufwirbeln, ausstoss, spurpunkte, schornsteine, vogelschwarm } from '../src/welt/spuren.js';

test('traces: the figure stirs up what lies on the ground: snow before water before leaves, nothing on dry ground', () => {
  assert.equal(aufwirbeln({ nass: 0, schnee: 0, laub: 0 }), null); assert.equal(aufwirbeln(), null);
  assert.equal(aufwirbeln({ laub: 0.5 }).art, 'laub'); assert.equal(aufwirbeln({ nass: 1, laub: 1 }).art, 'nass'); assert.equal(aufwirbeln({ schnee: 0.5, nass: 1, laub: 1 }).art, 'schnee');
  assert.ok(aufwirbeln({ laub: 1 }).jeMeter > aufwirbeln({ laub: 0.25 }).jeMeter, 'more leaves on the ground, more in the air');
  // per metre driven, whatever the frame rate: the rest is carried on
  let uebrig = 0, summe = 0; for (let i = 0; i < 300; i++) { const a = ausstoss(5.5 / 30, 2.2, uebrig); uebrig = a.uebrig; summe += a.anzahl; }
  assert.ok(Math.abs(summe - 55 * 2.2) < 1.5, `${summe} leaves on 55 m`);
  assert.deepEqual(ausstoss(0, 5, 0.4), { anzahl: 0, uebrig: 0.4 });
  assert.ok(SPUREN.sprint > 1 && SPUREN.teilchen >= 100 && SPUREN.teilchen <= 300, 'a handful of sprites, not a storm');
});

test('traces: the track in the snow is two lines beside the drive', () => {
  const [l, r] = spurpunkte([10, 20], [0, 1]);
  assert.ok(Math.abs(Math.hypot(l[0] - r[0], l[1] - r[1]) - SPUREN.spur.breit) < 1e-9); assert.equal(l[1], 20); assert.equal(r[1], 20); assert.ok(l[0] < 10 && r[0] > 10);
  const [a, b] = spurpunkte([0, 0], [1, 0]); assert.ok(Math.abs(a[0]) < 1e-9 && Math.abs(b[0]) < 1e-9 && a[1] > 0 && b[1] < 0, 'across the drive, whatever its direction');
  assert.ok(SPUREN.spur.punkte * SPUREN.spur.schritt > 10, 'long enough to see where one came from');
});

test('small movement: every third house smokes, the nearest first; birds by day and weather, the same all day', () => {
  const haeuser = Array.from({ length: 120 }, (_, i) => ({ id: `DE${i * 7919}`, en: [(i % 12) * 20, Math.floor(i / 12) * 20], hoehe: 15 }));
  const wahl = schornsteine(haeuser, [100, 100]);
  assert.ok(wahl.length > 4 && wahl.length <= SPUREN.rauch.hoechstens); assert.deepEqual(schornsteine(haeuser, [100, 100]), wahl, 'the same houses every time');
  for (let i = 1; i < wahl.length; i++) assert.ok(wahl[i].weit >= wahl[i - 1].weit);
  assert.ok(wahl.every((h) => h.weit < SPUREN.rauch.umkreis)); assert.deepEqual(schornsteine(haeuser, [9000, 9000]), []);
  const alle = haeuser.filter((h) => schornsteine([h], h.en).length).length; assert.ok(alle > 25 && alle < 55, `${alle} of 120 houses have a smoking chimney`);
  assert.ok(vogelschwarm('sun', 5).length > vogelschwarm('rain', 5).length); assert.equal(vogelschwarm('fog', 5).length, 0); assert.equal(vogelschwarm('sun', 5, 0.2).length, 0, 'no birds at night');
  assert.deepEqual(vogelschwarm('sun', 5.2), vogelschwarm('sun', 5.9)); assert.notDeepEqual(vogelschwarm('sun', 5), vogelschwarm('sun', 6));
  for (const v of vogelschwarm('sun', 12)) { assert.ok(v.radius >= SPUREN.voegel.radius[0] && v.radius <= SPUREN.voegel.radius[1]); assert.ok(v.hoch >= SPUREN.voegel.hoch[0]); assert.ok(Math.abs(v.tempo) >= SPUREN.voegel.tempo[0]); }
  assert.ok(SPUREN.atem.unter < SPUREN.rauch.unter, 'the chimneys smoke before breath shows');
});
