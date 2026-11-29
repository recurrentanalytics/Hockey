// The measurement for device tests (src/diag/messung.js): figures from frame times, sections, the report.
import test from 'node:test';
import assert from 'node:assert/strict';
import { auswerten, abschnitt, sammler, bericht } from '../src/diag/messung.js';
import { RUNDE } from '../src/diag/messfahrt.js';

test('messung: a steady 60 Hz is smooth, a few long frames are counted as stutters and hitches', () => {
  assert.equal(auswerten([16.7, 16.7]), null, 'too few frames: no figures');
  const ruhig = auswerten(Array(600).fill(16.7));
  assert.equal(ruhig.hz, 60); assert.ok(Math.abs(ruhig.fps - 59.9) < 0.1); assert.equal(ruhig.ruckler, 0); assert.equal(ruhig.haenger, 0); assert.ok(ruhig.streuung < 1e-3);
  const werte = Array(600).fill(16.7); werte[100] = 50; werte[200] = 120; werte[300] = 33.4;
  const k = auswerten(werte);
  assert.equal(k.haenger, 1, 'one frame over 100 ms'); assert.ok(Math.abs(k.ruckler - 3 / 600) < 1e-9, 'three frames clearly longer than the beat');
  assert.equal(k.max, 120); assert.ok(k.low1 < 60 && k.low1 > 5); assert.ok(k.streuung > 1);
  // a 120 Hz screen steadily at 60 is not stuttering
  const halb = auswerten([...Array(50).fill(8.3), ...Array(550).fill(16.7)]);
  assert.equal(halb.ruckler, 0);
});

test('messung: each frame belongs to the section the world is in', () => {
  assert.equal(abschnitt({ anflug: true, ansicht: 'fahren' }), 'anflug', 'the approach from space: a section of its own');
  assert.equal(abschnitt({ laden: true, anflug: true }), 'laden', 'under the loading screen: apart from the approach');
  assert.equal(abschnitt({ titel: true, ansicht: 'iso' }), 'titel', 'and the title after it');
  assert.equal(abschnitt({ imSpiel: true, ansicht: 'iso', wechsel: true }), 'spiel', 'the match first');
  assert.equal(abschnitt({ ansicht: 'iso', wechsel: true }), 'wechsel');
  assert.equal(abschnitt({ ansicht: 'iso' }), 'iso'); assert.equal(abschnitt({ ansicht: 'iso', weit: true }), 'iso-weit');
  assert.equal(abschnitt({ ansicht: 'fahren' }), '3d-steht'); assert.equal(abschnitt({ ansicht: 'fahren', bewegt: true }), '3d-bewegt');
  assert.equal(abschnitt({ ansicht: 'schraeg', weit: true, bewegt: true }), '3d-weit');
});

test('messung: collected per section, bounded, and a report to copy', () => {
  const s = sammler(100);
  for (let i = 0; i < 250; i++) s.add('iso', 16.7);
  for (let i = 0; i < 5; i++) s.add('wechsel', 30);
  const a = s.auswertung();
  assert.equal(a.iso.bilder, 100, 'only the last 100 kept');
  assert.equal(a.wechsel, undefined, 'too few frames: left out');
  const b = bericht({ geraet: { gpu: 'x' }, ladezeit: 12345, abschnitte: a });
  assert.equal(b.ladezeitSekunden, 12.3); assert.equal(b.abschnitte.iso.hz, 60); assert.equal(typeof b.zeit, 'string');
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(b)));
  s.leeren(); assert.deepEqual(s.namen, []);
});

test('messfahrt: the round covers the scenarios of the protocol', () => {
  assert.deepEqual(RUNDE.map((r) => r.name), ['3d-steht', '3d-bewegt', '3d-weit', 'iso', 'iso-weit', 'wechsel']);
});

test('spieltest: a timeline to copy, with the time in each view', async () => {
  const { neueMitschrift, notiere, zusammenfassung } = await import('../src/diag/spieltest.js');
  const m = neueMitschrift(0);
  notiere(m, 4200, 'erste Bewegung'); m.letzteAnsicht = 'fahren'; m.seit = 0;
  m.ansichten.fahren = 0; notiere(m, 65000, 'erstes Spiel begonnen');
  const t = zusammenfassung(m, 125000);
  assert.match(t, /Dauer 2:05/); assert.match(t, /0:04 {2}erste Bewegung/); assert.match(t, /1:05 {2}erstes Spiel begonnen/); assert.match(t, /fahren 2:05/);
});

test('messfahrt: the bottleneck search switches off one thing at a time and puts it back', async () => {
  const { ENGPASS } = await import('../src/diag/messfahrt.js');
  assert.deepEqual(ENGPASS.map((v) => v.name), ['alles', 'ohne-schatten', 'ohne-google', 'ohne-leute', 'ohne-farbkorrektur', 'halbe-aufloesung']);
  const stufe = { enabled: true }, kachel = { tilesLoaded: true, show: true };
  const w = { viewer: { shadows: true, resolutionScale: 1, scene: { postProcessStages: { length: 1, get: () => stufe }, primitives: { length: 1, get: () => kachel } } }, sources: { bibliothek: { show: true } } };
  for (const v of ENGPASS) { const zurueck = v.an(w); zurueck(); }
  assert.deepEqual([w.viewer.shadows, w.viewer.resolutionScale, stufe.enabled, kachel.show, w.sources.bibliothek.show], [true, 1, true, true, true], 'everything back as it was');
  const z = ENGPASS[5].an(w); assert.equal(w.viewer.resolutionScale, 0.5); z();
});
