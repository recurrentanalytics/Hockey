import test from 'node:test';
import assert from 'node:assert/strict';
import { RASTER, bewege, gross, tippe, loesche, anfang, schritt, MAX_ZEICHEN } from '../src/rpg/bildtastatur.js';

const ablauf = (s, ...fs) => fs.reduce((z, f) => schritt(z, f, 24), s);

test('grid holds A-Z, umlauts, sharp s, space, hyphen, delete, done', () => {
  const alle = RASTER.flat();
  for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß') assert.ok(alle.some((t) => t.wert === b), b);
  for (const art of ['leer', 'strich', 'loesche', 'fertig']) assert.ok(alle.some((t) => t.art === art), art);
});

test('movement wraps around at every edge', () => {
  assert.deepEqual(bewege({ zeile: 0, spalte: 0 }, 'links'), { zeile: 0, spalte: 9 });
  assert.deepEqual(bewege({ zeile: 0, spalte: 9 }, 'rechts'), { zeile: 0, spalte: 0 });
  assert.deepEqual(bewege({ zeile: 0, spalte: 7 }, 'hoch'), { zeile: RASTER.length - 1, spalte: RASTER.at(-1).length - 1 });
  assert.deepEqual(bewege({ zeile: RASTER.length - 1, spalte: 1 }, 'runter'), { zeile: 0, spalte: 1 });
  assert.deepEqual(bewege({ zeile: 1, spalte: 3 }, 'runter'), { zeile: 2, spalte: 3 });
});

test('capitals: first letter and after space or hyphen', () => {
  assert.equal(gross('', 'a'), 'A');
  assert.equal(gross('A', 'B'), 'b');
  assert.equal(gross('Test ', 'k'), 'K');
  assert.equal(gross('Test-', 'k'), 'K');
  assert.equal(gross('Ab', 'ß'), 'ß');
  let t = '';
  for (const c of ['T', 'E', 'S', 'T', ' ', 'K', 'I', 'N', 'D']) t = tippe(t, c);
  assert.equal(t, 'Test Kind');
});

test('no space or hyphen at the start or doubled', () => {
  assert.equal(tippe('', ' '), '');
  assert.equal(tippe('', '-'), '');
  assert.equal(tippe('Ab ', '-'), 'Ab ');
  assert.equal(tippe('Ab', '-'), 'Ab-');
});

test('delete, and B closes only on an empty field', () => {
  assert.equal(loesche('Test'), 'Tes');
  assert.equal(loesche(''), '');
  let z = anfang('Ab');
  z = schritt(z, { zurueck: true });
  assert.equal(z.text, 'A'); assert.equal(z.aktion, null);
  z = schritt(z, { zurueck: true }); assert.equal(z.text, '');
  z = schritt(z, { zurueck: true }); assert.equal(z.aktion, 'schliessen');
});

test('limit on characters', () => {
  assert.equal(tippe('x'.repeat(MAX_ZEICHEN), 'A'), 'x'.repeat(MAX_ZEICHEN));
  assert.equal(tippe('Abc', 'D', 3), 'Abc');
  assert.equal(tippe('Ab', 'D', 3), 'Abd');
});

test('pad flow: move, type with A, done with the key or START', () => {
  let z = anfang('');
  z = ablauf(z, { ok: true });
  z = ablauf(z, { rechts: true }, { ok: true });
  assert.equal(z.text, 'Ab');
  z = ablauf(z, { hoch: true }, { ok: true }); // wraps up to the last row: the hyphen
  assert.equal(z.text, 'Ab-');
  assert.equal(schritt(z, { start: true }).aktion, 'fertig');
  assert.equal(schritt({ ...z, zeile: RASTER.length - 1, spalte: 3 }, { ok: true }).aktion, 'fertig');
  assert.equal(schritt(z, {}), null);
});

test('a neutral test name through the keys', () => {
  let t = '';
  for (const c of 'TESTKIND') t = tippe(t, c);
  assert.equal(t, 'Testkind');
});
