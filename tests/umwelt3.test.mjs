// Light and weather in the Three.js probe (src/drei/umwelt3.js): the sky, the houses' light, the colour grade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { visuals } from '../src/intro/environment.js';
import { himmelFarbe, hausLicht, filterWerte, HIMMEL3, GRAU } from '../src/drei/umwelt3.js';

// fixed instants in Hannover's summer time (UTC+2), whatever the time zone the tests run in
const tag = new Date(Date.UTC(2026, 5, 21, 11, 0)), nacht = new Date(Date.UTC(2026, 5, 20, 23, 0)), abend = new Date(Date.UTC(2026, 9, 20, 17, 0));

test('the sky: blue on a clear day, grey under clouds, dark at night, the haze with the Google tiles', () => {
  const klar = himmelFarbe(visuals('sun', tag), 'sun'), grau = himmelFarbe(visuals('rain', tag), 'rain'), dunkel = himmelFarbe(visuals('sun', nacht), 'sun');
  assert.deepEqual(klar.map((c) => c.toFixed(3)), HIMMEL3.blau.map((c) => c.toFixed(3)), 'clear noon: the blue');
  assert.ok(klar[2] - klar[0] > grau[2] - grau[0], 'rain: less blue');
  assert.ok(dunkel.every((c, i) => c < klar[i] / 3), 'night: dark');
  assert.deepEqual(himmelFarbe(visuals('sun', tag), 'sun', true).map((c) => c.toFixed(3)), HIMMEL3.dunst.map((c) => c.toFixed(3)), 'the haze by day');
  for (const look of Object.keys(GRAU)) assert.ok(GRAU[look] >= 0 && GRAU[look] <= 1, look);
});

test('the houses\' light: the sun\'s direction and height, windows lit at night in eighths', () => {
  const t = hausLicht(visuals('sun', tag)), n = hausLicht(visuals('sun', nacht)), a = hausLicht(visuals('rain', abend));
  assert.equal(t.nacht, 0, 'noon: no lit windows');
  assert.equal(n.nacht, 1, 'night: all lit');
  assert.ok(a.nacht > 0 && a.nacht <= 1 && Number.isInteger(a.nacht * 8), 'an autumn evening: some, in eighths');
  assert.ok(t.hoehe >= 8 && n.hoehe >= 8, 'never lower than 8° (the houses would turn black)');
  assert.ok(t.staerke > 0.9 && hausLicht(visuals('clouds', tag)).staerke < 0.2, 'sun strong, clouds weak');
  assert.ok(t.azimut > 150 && t.azimut < 220, 'noon: the sun in the south');
});

test('the colour grade takes the world\'s values; lit windows only after dusk', () => {
  const t = filterWerte(visuals('sun', tag)), n = filterWerte(visuals('sun', nacht));
  assert.equal(t.leucht, 0); assert.equal(n.leucht, 1);
  assert.ok(n.exposure < t.exposure, 'darker at night');
  assert.equal(filterWerte(visuals('fog', tag)).fog > 0, true, 'fog greys the picture');
  for (const k of ['exposure', 'tint', 'sat', 'fog', 'fogColor', 'vignette', 'leucht']) assert.ok(k in t, k);
});

test('the street lamps at night: the nearest eight, none by day, each pool also as a place on the ground', async () => {
  const { lichtFlecken, LAMPEN3 } = await import('../src/drei/umwelt3.js');
  const lampen = Array.from({ length: 12 }, (_, i) => ({ ndc: [0, 0], abstand: 10 + i * 10, ort: [i, -i] }));
  assert.deepEqual(lichtFlecken(lampen, { nacht: 0.2, hoehePx: 720, brennPx: 800 }), [], 'not by day');
  const n = lichtFlecken(lampen, { nacht: 1, hoehePx: 720, brennPx: 800 });
  assert.equal(n.length, 8, 'at most eight');
  assert.deepEqual(n.map((l) => l[4]), [0, 1, 2, 3, 4, 5, 6, 7], 'the nearest first');
  assert.ok(n[0][2] > n[7][2], 'a near pool reaches further on the screen');
  assert.ok(lichtFlecken([{ ndc: [0, 0], abstand: LAMPEN3.sicht + 1 }], { nacht: 1, hoehePx: 720, brennPx: 800 }).length === 0, 'too far: none');
  assert.ok(lichtFlecken([{ ndc: [3, 0], abstand: 20 }], { nacht: 1, hoehePx: 720, brennPx: 800 }).length === 0, 'far off the screen: none');
  const o = lichtFlecken([{ ndc: [0, 0], abstand: 20 }], { nacht: 1, hoehePx: 720, ortho: true, pxJeM: 10 });
  assert.equal(o[0][2], (LAMPEN3.weite * 10) / 720, 'straight down: the same size at every distance');
  assert.deepEqual(n[0].slice(0, 2), [0.5, 0.5], 'the middle of the picture');
  assert.equal(n[0][6], LAMPEN3.weite, 'a lamp: the lamps\' reach on the ground');
  // a car's headlights: before the lamps, however far, with their own reach
  const mitAuto = lichtFlecken([...lampen, { ndc: [0, 0], abstand: 100, ort: [99, 0], weite: 5.5, vorn: true }], { nacht: 1, hoehePx: 720, brennPx: 800 });
  assert.deepEqual(mitAuto.map((l) => l[4]), [99, 0, 1, 2, 3, 4, 5, 6], 'the headlights first, then the nearest lamps');
  assert.equal(mitAuto[0][6], 5.5, 'their own reach');
});
