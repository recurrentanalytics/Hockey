// Die Erde für den Anflug der Three.js-Probe (src/drei/erde3.js): was in welcher Höhe zu sehen ist, und die Kamera des
// Anflugs in den Worten des Rigs, damit „Losfahren“ weich aus ihr hervorgeht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ankunft, ANKUNFT3, flugZustand, flugTiefe, EOX } from '../src/drei/erde3.js';
import { kamera, ENDE } from '../src/welt/anflug.js';
import { stand } from '../src/welt/rig.js';

test('coming down: space, the country, the city, then the quarter in its own light', () => {
  const all = ankunft(1.7e7), land = ankunft(1e6), stadt = ankunft(3e4), platz = ankunft(62);
  assert.equal(all.all, 1, 'a black sky out in space'); assert.equal(platz.all, 0, 'the day\'s sky over the court');
  assert.equal(all.roh, 1, 'the satellite\'s own colours from far up'); assert.equal(platz.roh, 0, 'the hour and the weather at the court');
  assert.ok(land.land && land.stadt && !stadt.land && stadt.stadt && !platz.stadt, 'outline and city mark at the heights the world shows them');
  assert.ok(!all.viertel && !stadt.viertel && platz.viertel && ankunft(ANKUNFT3.viertelAb - 1).viertel, 'the drawn quarter only near the court');
  assert.ok(!all.google && stadt.google, 'Google\'s tiles from the city on, not for the whole planet');
  for (const w of [1.7e7, 1e6, 3e4, 5000, 700, 62]) { const a = ankunft(w); for (const k of ['roh', 'all']) assert.ok(a[k] >= 0 && a[k] <= 1, `${k} at ${w} m`); }
});

test('the approach as a rig state: looking at the court from where anflug.js puts the camera', () => {
  const fov = 1.2, aspekt = 0.5;
  for (const t of [0, 10, 20, 26, ENDE]) {
    const k = kamera(t), s = flugZustand(k, [0, 0, 0], fov, aspekt), d = stand(s, aspekt).abstand;
    assert.ok(Math.abs(d - k.weite) / k.weite < 1e-9, `distance at ${t} s`);
    assert.equal(s.kurs, k.richtung); assert.equal(s.neigung, 90 - k.neigung, 'the rig counts below the horizon, the approach from straight down');
    assert.equal(s.ortho, false);
    const tiefe = flugTiefe(d);
    assert.ok(tiefe.near < d && tiefe.far > d + 1.27e7, `the whole earth behind the court fits at ${t} s`);
  }
});

test('the satellite picture is the world\'s own source, credited', () => {
  assert.match(EOX.url, /^https:\/\/tiles\.maps\.eox\.at\/.*\{z\}\/\{y\}\/\{x\}\.jpg$/);
  assert.match(EOX.quelle, /EOX/); assert.match(EOX.quelle, /CC BY 4\.0/);
});
