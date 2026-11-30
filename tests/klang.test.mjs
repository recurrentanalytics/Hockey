// Das Klanglabor (src/klang/): die Mustersprache und die Regeln, nach denen die Musik der Geschichte folgt. Rein,
// unter Node; der Klang selbst nur im Browser (labor/klang.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import { midi, hz, akkord, lies, laenge, naechsterTon, ANFANG } from '../src/klang/muster.js';
import { schichten, tempoBei, helligkeit } from '../src/klang/klang.js';

test('notes and chords: names as in music, sharps and flats, octaves', () => {
  assert.equal(midi('a4'), 69); assert.equal(midi('c4'), 60); assert.equal(midi('f#3'), 54); assert.equal(midi('bb1'), 34); assert.equal(midi('x9'), null);
  assert.equal(Math.round(hz(69)), 440); assert.equal(Math.round(hz(81)), 880);
  assert.deepEqual(akkord('dm'), [50, 53, 57]); assert.deepEqual(akkord('f'), [53, 57, 60]); assert.deepEqual(akkord('c7'), [48, 52, 55, 58]); assert.equal(akkord('q'), null);
});

test('a pattern: tracks of eighths, rests, held notes, drums; faults reported, never thrown', () => {
  const m = lies('tempo: 96\nakkorde: dm bb\nmelodie: d5 ~ . f5 | a5\nschlag: k . h s // a comment\nquatsch: dd5\nfalsch');
  assert.equal(m.tempo, 96); assert.equal(m.akkorde.length, 2);
  assert.deepEqual(m.spuren.melodie.map((x) => x?.ton ?? (x?.halten ? '~' : null)), [74, '~', null, 77, 81]);
  assert.deepEqual(m.spuren.schlag.map((x) => x?.schlag ?? null), ['k', null, 'h', 's']);
  assert.equal(laenge(m.spuren.melodie, 0), 2, 'd5 held for two eighths');
  assert.ok(m.fehler.some((f) => f.includes('dd5')) && m.fehler.some((f) => f.includes('name: …')));
});

test('the first pattern: the motif and its colour, every track whole bars, no faults', () => {
  const m = lies(ANFANG);
  assert.deepEqual(m.fehler, []);
  for (const [n, s] of Object.entries(m.spuren)) assert.equal(s.length % 8, 0, `${n} in whole bars`);
  assert.equal(m.akkorde.length, 4); assert.equal(m.akkorde_farbe.length, 4);
  assert.deepEqual(m.spuren.herz.slice(0, 3).map((x) => x?.schlag ?? null), ['x', null, 'x'], 'the puck\'s double beat');
});

test('a sound falls into the chord: the nearest chord note in any octave', () => {
  assert.equal(naechsterTon(akkord('dm'), 75), 74); assert.equal(naechsterTon(akkord('f'), 90), 89);
});

test('the story in the orchestra: grey is a music box alone, colour the whole band; slower and muffled in the grey', () => {
  const grau = schichten(0), bunt = schichten(1), mitte = schichten(0.5);
  assert.ok(grau.spieluhr > 0.9 && grau.melodica === 0 && grau.schlag === 0 && grau.bass === 0, 'grey: only the music box (and the heart)');
  assert.ok(mitte.zupf > 0.5 && mitte.pad > 0.3 && mitte.schlag === 0, 'awakening: plucked strings and a pad, no drums yet');
  assert.ok(bunt.melodica > 0.99 && bunt.schlag > 0.99 && bunt.bass > 0.99, 'colour: all of it');
  assert.ok(grau.herz > bunt.herz, 'the heart beats loudest in the grey');
  assert.ok(schichten(0.5, 1).zupf < mitte.zupf && schichten(0, 1).wind > grau.wind, 'a storm hushes the music, the wind rises');
  assert.ok(tempoBei(84, 0) < 84 && tempoBei(84, 1) > 84);
  assert.ok(helligkeit(0) < 1000 && helligkeit(1) > 10000 && helligkeit(1, 1) < helligkeit(1));
});
