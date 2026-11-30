// The street autocomplete's pure logic (src/rpg/vorschlaege.js), with the real address book's search.
import test from 'node:test';
import assert from 'node:assert/strict';
import { adressbuch } from '../src/rpg/hannover.js';
import { vorschlaege, markiere, zerlege, nummernSchritt, MAX_VORSCHLAEGE } from '../src/rpg/vorschlaege.js';

const buch = adressbuch({ strassen: {
  'Lister Meile': [[1, 0, 0, 1], [12, 1, 1, 1], ['12A', 2, 2, 1]],
  'Lister Straße': [[3, 5, 5, 1]],
  'Marktstraße': [[7, 9, 9, 1]],
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`Teststraße ${'ABCDEFGHIJKL'[i]}`, [[1, 20 + i, 20, 1]]])),
} });
const quelle = { strassen: (t) => buch.suche(t, 12), nummern: (s) => buch.hausnummern(s) };

test('Vorschläge: höchstens acht, ohne Doppelte, leer bei leerem Text', () => {
  assert.equal(vorschlaege('Teststraße', quelle.strassen).length, MAX_VORSCHLAEGE);
  assert.deepEqual(vorschlaege('  ', quelle.strassen), []);
  assert.deepEqual(vorschlaege('markt', quelle.strassen), ['Marktstraße']);
  assert.deepEqual(vorschlaege('x', () => ['A', 'A', 'B']), ['A', 'B']);
});

test('Markierung: runter und hoch laufen im Kreis, aus „keine“ beginnt oben bzw. unten', () => {
  assert.equal(markiere(-1, 'runter', 3), 0);
  assert.equal(markiere(2, 'runter', 3), 0);
  assert.equal(markiere(-1, 'hoch', 3), 2);
  assert.equal(markiere(0, 'hoch', 3), 2);
  assert.equal(markiere(2, 'hoch', 3), 1);
  assert.equal(markiere(0, 'runter', 0), -1);
});

test('Straße und Hausnummer aus einem Text', () => {
  assert.deepEqual(zerlege('Lister Meile 12', quelle), { strasse: 'Lister Meile', nr: '12' });
  assert.deepEqual(zerlege('lister meile 12a', quelle), { strasse: 'Lister Meile', nr: '12A' });
  assert.deepEqual(zerlege('Lister Meile 12 A', quelle), { strasse: 'Lister Meile', nr: '12A' });
  assert.deepEqual(zerlege('Lister Meile', quelle), { strasse: 'Lister Meile', nr: null });
  assert.deepEqual(zerlege('Lister Meile 99', quelle), { strasse: 'Lister Meile', nr: null }, 'Nummer gibt es nicht');
  assert.deepEqual(zerlege('Markt 7', quelle), { strasse: 'Marktstraße', nr: '7' }, 'eindeutiger Anfang');
  assert.deepEqual(zerlege('Lister 3', quelle), { strasse: null, nr: null }, 'mehrdeutig');
  assert.deepEqual(zerlege('Lis', quelle), { strasse: null, nr: null });
  assert.deepEqual(zerlege('', quelle), { strasse: null, nr: null });
});

test('Nummernknöpfe: Schritte bleiben im Feld', () => {
  assert.equal(nummernSchritt(0, 'links', 10), 0);
  assert.equal(nummernSchritt(0, 'rechts', 10), 1);
  assert.equal(nummernSchritt(2, 'runter', 10, 6), 8);
  assert.equal(nummernSchritt(8, 'runter', 10, 6), 9);
  assert.equal(nummernSchritt(3, 'hoch', 10, 6), 0);
  assert.equal(nummernSchritt(0, 'rechts', 0), -1);
});
