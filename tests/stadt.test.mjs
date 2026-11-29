// Die Architekturwelt (Versuch, docs/ARCHITEKTURWELT.md): die gebackenen Kacheln passen zu ihrer Liste, das Viertel
// bleibt frei (dort stehen die Pixel-Häuser), und die Quelle steht dabei.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { STILE } from '../src/drei/stadt3.js';

const ordner = new URL('../assets/welt/stadt/', import.meta.url);
const liste = JSON.parse(readFileSync(new URL('stadt.json', ordner), 'utf8'));
const rahmen = JSON.parse(readFileSync(new URL('../locations/boni/geo/rahmen.json', import.meta.url), 'utf8'));

test('every tile is there and holds what its header says', () => {
  assert.ok(liste.kacheln.length > 0 && liste.gebaeude > 1000);
  let dreiecke = 0;
  for (const k of liste.kacheln) {
    const roh = gunzipSync(readFileSync(new URL(k.datei, ordner)));
    const ende = Math.max(...k.kopf.map((t) => t.versatz + t.laenge * { Int16Array: 2, Uint8Array: 1, Uint16Array: 2, Uint32Array: 4 }[t.typ]));
    assert.equal(roh.length, ende, `${k.datei}: size`);
    const n = k.kopf.find((t) => t.name === 'position').laenge / 3, idx = k.kopf.find((t) => t.name === 'index');
    assert.equal(k.kopf.find((t) => t.name === 'info').laenge, n * 4);
    assert.equal(idx.laenge % 3, 0); assert.equal(idx.laenge / 3, k.dreiecke);
    dreiecke += k.dreiecke;
  }
  assert.equal(dreiecke, liste.dreiecke);
});

test('the model lies round the same court, the quarter of pixel houses left out, and names its sources', () => {
  assert.deepEqual(liste.ursprung_utm32, rahmen.ursprung_utm32);
  assert.ok(liste.ausgelassen_viertel > 100, 'the quarter\'s own houses are not in the model');
  assert.match(liste.quelle, /GeoBasis-DE \/ LGLN/);
  assert.match(liste.grund.quelle, /OpenStreetMap/);
  assert.ok(existsSync(new URL(liste.grund.datei, ordner)));
});

test('three treatments', () => assert.deepEqual(Object.keys(STILE), ['a', 'b', 'c']));
