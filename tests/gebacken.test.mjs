// Das Vorgebackene (src/welt/gebacken.js): jede gebackene Datei da, und keine veraltet. Schlägt der Test fehl, hat
// sich eine Eingabe geändert: node tools/backen/backen.mjs backt neu (die Probe muss dafür laufen).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { GEBACKEN, EINGABEN } from '../src/welt/gebacken.js';
import { fingerabdruck } from '../tools/backen/fingerabdruck.mjs';

const wurzel = new URL('..', import.meta.url).pathname;
const liste = JSON.parse(readFileSync(new URL(`../assets/${GEBACKEN.liste}`, import.meta.url), 'utf8'));

test('everything baked is there and up to date with its inputs', () => {
  for (const [name, x] of Object.entries(liste)) {
    assert.ok(EINGABEN[name], `${name}: known inputs`);
    assert.ok(existsSync(new URL(`../assets/${GEBACKEN.ordner}${x.datei}`, import.meta.url)), `${name}: ${x.datei} is there`);
    for (const d of EINGABEN[name]) assert.ok(existsSync(wurzel + d), `${name}: input ${d} exists`);
    assert.equal(x.hash, fingerabdruck(EINGABEN[name], wurzel), `${name} is out of date: run node tools/backen/backen.mjs`);
  }
  assert.ok(liste.pixelboden, 'the pixel ground is baked');
});
