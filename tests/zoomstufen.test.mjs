// The zoom levels of the three views (src/welt/zoomstufen.js): + and − step one level, the bar shows the nearest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAHREN, UEBERBLICK, stufeBei, naechsteStufe, isoName, himmelsrichtung } from '../src/welt/zoomstufen.js';
import { ISO } from '../src/welt/iso.js';

test('levels: ordered near to far, the overview from the roofs to the whole earth, each with a name', () => {
  for (const l of [FAHREN, UEBERBLICK.map((u) => u.m)]) for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1]);
  assert.equal(UEBERBLICK[0].name, 'Dächer'); assert.equal(UEBERBLICK.at(-1).name, 'Erde');
  assert.ok(UEBERBLICK.at(-1).m >= 2e7, 'the last level shows the planet');
  assert.ok(new Set(UEBERBLICK.map((u) => u.name)).size === UEBERBLICK.length);
});

test('+ goes one level nearer, − one farther; between two levels to the next one, at the ends it stays', () => {
  assert.equal(naechsteStufe(FAHREN, 20, 1), 13); assert.equal(naechsteStufe(FAHREN, 20, -1), 32);
  assert.equal(naechsteStufe(FAHREN, 25, 1), 20, 'between: the next nearer'); assert.equal(naechsteStufe(FAHREN, 25, -1), 32);
  assert.equal(naechsteStufe(FAHREN, 6.5, 1), 6.5); assert.equal(naechsteStufe(FAHREN, 400, -1), 400);
  let a = 80; for (let i = 0; i < UEBERBLICK.length + 2; i++) a = naechsteStufe(UEBERBLICK, a, -1);
  assert.equal(a, UEBERBLICK.at(-1).m, 'out step by step to the earth');
  assert.equal(stufeBei(FAHREN, 21), 3); assert.equal(stufeBei(UEBERBLICK, 3e7), UEBERBLICK.length - 1); assert.equal(stufeBei(UEBERBLICK, 10), 0);
});

test('names: what an iso picture shows by its width; which way is up', () => {
  assert.equal(isoName(80), 'Straße'); assert.equal(isoName(2400), 'Stadtteil');
  assert.ok(ISO.stufen.length >= 8, 'iso has its own levels (iso.js)');
  assert.equal(himmelsrichtung(0), 'N'); assert.equal(himmelsrichtung(92), 'O'); assert.equal(himmelsrichtung(-90), 'W'); assert.equal(himmelsrichtung(225), 'SW');
});
