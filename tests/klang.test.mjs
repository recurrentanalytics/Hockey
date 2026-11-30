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

// ---- D2: the story's listening picture (contract story <-> sound)
import { lageLesen, lageMix, schichtenMitLage, tauenTon, ereignisArg, atem, endeKurve, STATIONEN, STORY_EREIGNISSE, ENDE_GANZ, TON_HINWEIS } from '../src/klang/klang.js';

test('reading the story\'s request: unknown ignored, missing fields calm', () => {
  assert.deepEqual(lageLesen({ daten: {}, sturm: 0.4 }), { stille: false, naehe: null, station: null, sturm: 0.4 }, 'today\'s { daten, sturm } still works');
  assert.deepEqual(lageLesen(null), { stille: false, naehe: null, station: null, sturm: 0 });
  const l = lageLesen({ station: 'bogus', naehe: 7, stille: 'yes', sturm: 'x' });
  assert.equal(l.station, null); assert.equal(l.naehe, 1); assert.equal(l.stille, false); assert.equal(l.sturm, 0);
  for (const s of STATIONEN) assert.equal(lageLesen({ station: s }).station, s);
});

test('silence: every layer 0, wind 0 (2,5 s of nothing), whatever else is asked', () => {
  const m = lageMix({ stille: true, station: 'draussen', sturm: 0.8, naehe: 1 });
  assert.deepEqual([m.spieluhr, m.rest, m.herz, m.wind], [0, 0, 0, 0]);
  const s = schichtenMitLage(1, 0.5, m);
  for (const [k, v] of Object.entries(s)) assert.equal(v, 0, `layer ${k}`);
});

test('storm: the melody is silent (music box x (1 - storm)^2), only the heart stays, louder near the Boni', () => {
  const fern = lageMix({ station: 'sturm', sturm: 0.8, naehe: 0 }), nah = lageMix({ station: 'sturm', sturm: 0.8, naehe: 1 });
  assert.ok(Math.abs(fern.spieluhr - 0.04) < 1e-9 && fern.rest < 0.05);
  assert.ok(nah.herz > fern.herz && nah.herz > 0.9 && fern.herz > 0.2);
  assert.ok(schichtenMitLage(0.3, 0.8, nah).herz > schichtenMitLage(0.3, 0.8, nah).spieluhr * 5);
  assert.equal(lageMix({ sturm: 0.8 }).spieluhr, 1, 'without "naehe" nothing changes (backward compatible)');
});

test('stations (V9): menu wind + far heart, no melody; living room quiet and windless; way home windless and in tune', () => {
  const menue = lageMix({ station: 'menue' });
  assert.equal(menue.spieluhr, 0); assert.ok(menue.wind > 0.3 && menue.herz > 0 && menue.herz < 0.5);
  const wohn = lageMix({ station: 'wohnzimmer', sturm: 1 });
  assert.equal(wohn.wind, 0); assert.ok(wohn.spieluhr < 0.4);
  const heim = lageMix({ station: 'heimweg', sturm: 1 });
  assert.equal(heim.wind, 0); assert.equal(heim.gestimmt, true);
  assert.equal(lageMix({ station: 'draussen' }).wind, 0, 'no storm, no wind outside');
  assert.ok(lageMix({ station: 'graben' }).herz >= 1);
  assert.equal(lageMix({ station: 'stille' }).spieluhr, 0);
});

test('intro breathes; the ending plays the motif once whole, then fades out and stays out', () => {
  const werte = Array.from({ length: 24 }, (_, i) => atem(i));
  assert.ok(Math.max(...werte) > 0.95 && Math.min(...werte) < 0.05, 'plays and rests');
  assert.ok(lageMix({ station: 'intro', seit: 3 }).spieluhr > 0.9 && lageMix({ station: 'intro', seit: 10 }).spieluhr < 0.1);
  assert.equal(endeKurve(0), 1); assert.ok(endeKurve(ENDE_GANZ - 0.1) > 0.99); assert.ok(endeKurve(ENDE_GANZ + 4) < 0.7 && endeKurve(ENDE_GANZ + 4) > 0.3); assert.equal(endeKurve(60), 0);
  assert.equal(lageMix({ station: 'ende', seit: 100 }).spieluhr, 0);
});

test('melting rings climb the chord; events take a number or the story\'s "mehr"', () => {
  const dm = akkord('dm'), t = [0, 1, 2, 3, 4, 5, 6].map((r) => tauenTon(dm, r));
  for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1], `ring ${i} higher`);
  assert.ok(t.every((n) => [2, 5, 9].includes(n % 12)), 'always in the key');
  assert.deepEqual(ereignisArg(0.4), { staerke: 0.4, stich: 1, ring: 0 });
  assert.deepEqual(ereignisArg({ stich: 9, ring: 2 }), { staerke: 1, stich: 6, ring: 2 });
  assert.deepEqual(ereignisArg(undefined), { staerke: 1, stich: 1, ring: 0 });
  assert.ok(TON_HINWEIS.includes('klicken'));
});

test('one sound way: every story event has an instrument, and the storm layer makes no tone', async () => {
  const { readFileSync } = await import('node:fs');
  const k = readFileSync(new URL('../src/klang/klang.js', import.meta.url), 'utf8'), st = readFileSync(new URL('../src/drei/sturm3.js', import.meta.url), 'utf8');
  for (const n of STORY_EREIGNISSE) assert.match(k, new RegExp(`\\b${n}\\((v|\\))`), `event ${n} implemented`);
  assert.doesNotMatch(st, /AudioContext|createOscillator/, 'sturm3.js: no own sound context');
});
