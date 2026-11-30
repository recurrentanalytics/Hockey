// The story's opening (Stand 145): two children with their ages (figuren.js), the homes of the neighbourhood
// (wohnorte.js), the living room's layout (wohnzimmer3.js), the opening dialogue, and the save's version 4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { figurenRegister, mitspieler, ALTER, altersZahl, groesse, massVonAlter } from '../src/rpg/figuren.js';
import { wohnorte, naechsterWohnort, blaettere, drinnen } from '../src/rpg/wohnorte.js';
import { aufstellung, figurMass, ZIMMER } from '../src/drei/wohnzimmer3.js';
import { starteDialog, fehlerDialog } from '../src/rpg/dialog.js';
import { weltzustand } from '../src/rpg/welt.js';
import { ereignisse } from '../src/rpg/kern.js';
import { migriere, neuerSpielstand, SPIELSTAND_VERSION } from '../src/rpg/spielstand.js';

const json = (p) => JSON.parse(readFileSync(new URL(`../locations/boni/${p}`, import.meta.url), 'utf8'));
const figDaten = json('geschichte/figuren.json'), register = figurenRegister(figDaten);

test('a child grows with its age: smaller young, taller older, as drawn at the age of its pictures', () => {
  assert.equal(altersZahl('7'), 7); assert.equal(altersZahl(99), ALTER.max); assert.equal(altersZahl(1), ALTER.min); assert.equal(altersZahl(null), null); assert.equal(altersZahl('x'), null);
  let vorher = 0;
  for (let a = ALTER.min; a <= ALTER.max; a++) { assert.ok(groesse(a) > vorher, `taller at ${a}`); vorher = groesse(a); }
  assert.ok(groesse(4) > 0.95 && groesse(4) < 1.1 && groesse(12) > 1.45 && groesse(12) < 1.6, 'about as tall as children are');
  assert.equal(massVonAlter(10, 10), 1, 'at the pictures\' own age: as drawn');
  assert.equal(massVonAlter(null, 7), 1, 'no age given: as drawn');
  assert.ok(massVonAlter(4, 10) < 0.8 && massVonAlter(14, 7) > 1.3);
  for (const id of register.familie.kinder) assert.ok(Number.isInteger(register.get(id).alter), `${id} says how old its pictures are`);
});

test('the players keep their age; without one, their child\'s', () => {
  const sp = mitspieler([], register);
  sp.setze(1, { figur: 'kind_b', name: 'Testkind', alter: 5 });
  assert.equal(sp.alter(1), 5); assert.equal(sp.get(1).alter, 5);
  sp.setze(1, { figur: 'kind_a' }); assert.equal(sp.alter(1), register.get('kind_a').alter, 'the character\'s own age');
  sp.setze(1, { figur: 'eigenes', aussehen: { basis: 'kind_b' }, alter: 30 }); assert.equal(sp.alter(1), ALTER.max, 'within the range');
  const wieder = mitspieler(sp.liste, register); assert.equal(wieder.alter(1), ALTER.max, 'kept in the save');
  assert.ok(figDaten.vorschlaege.namen.length >= 6, 'names a gamepad can step through');
  assert.ok(!figDaten.vorschlaege.namen.some((n) => /^le(ah|vi)$/i.test(n)), 'no real names of the family');
});

test('the homes of the neighbourhood: houses with an address, a door point outside the walls near the street, neighbours side by side', () => {
  const liste = wohnorte(json('geo/gebaeude.geojson'), json('geo/wege.geojson'), json('geo/rahmen.json').ursprung_utm32);
  assert.ok(liste.length > 100, `${liste.length} homes`);
  assert.equal(new Set(liste.map((h) => h.adresse)).size, liste.length, 'one per address');
  for (const h of liste) {
    assert.ok(!drinnen(h.tuer, h.ring), `${h.adresse}: the door point lies outside`);
    const wand = Math.min(...h.ring.map((a, i) => { const b = h.ring[(i + 1) % h.ring.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((h.tuer[0] - a[0]) * dx + (h.tuer[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + t * dx - h.tuer[0], a[1] + t * dy - h.tuer[1]); }));
    assert.ok(wand > 0.3 && wand <= 3, `${h.adresse}: in front of its wall (${wand.toFixed(1)} m)`);
    assert.ok(Math.hypot(h.tuer[0], h.tuer[1]) < 320, `${h.adresse}: in the neighbourhood`);
    assert.ok(h.hoehe > 2);
  }
  // street by street, numbers rising within a street
  const strassen = liste.map((h) => h.strasse).filter((s, i, a) => s !== a[i - 1]);
  assert.equal(strassen.length, new Set(strassen).size, 'each street once, its houses together');
  for (let i = 1; i < liste.length; i++) if (liste[i].strasse === liste[i - 1].strasse) assert.ok(liste[i].nummer >= liste[i - 1].nummer);
  // turning the pages: one house on, wrapping round; a street on: its first house
  assert.equal(blaettere(liste, liste.length - 1, { schritt: 1 }), 0);
  assert.equal(blaettere(liste, 0, { schritt: -1 }), liste.length - 1);
  const naechste = blaettere(liste, 0, { strasse: 1 });
  assert.notEqual(liste[naechste].strasse, liste[0].strasse); assert.equal(liste[naechste - 1].strasse, liste[0].strasse);
  // the start: the house nearest the data's neutral home (orte.json)
  const i = naechsterWohnort(liste, liste[5].tuer); assert.equal(i, 5);
});

test('the living room: the grown-ups by the sofa, the sibling in the middle, the child by the door; figures as tall as their metres', () => {
  const x = aufstellung([{ id: 'mama', rolle: 'eltern' }, { id: 'papa', rolle: 'eltern' }, { id: 'kind_a', rolle: 'geschwister' }, { id: 'spieler1', rolle: 'spieler' }]);
  assert.ok(x.mama < x.papa && x.papa < x.kind_a && x.kind_a < x.spieler1, 'from the sofa towards the door');
  assert.ok(x.spieler1 < ZIMMER.tuer[0] && Object.values(x).every((v) => v > 10 && v < ZIMMER.breite - 10), 'all in the room, the door free');
  const gross = figurMass(30, 44, 1.9), klein = figurMass(24, 34, 1.0);
  assert.equal(gross.h, Math.round(1.9 * ZIMMER.pxJeMeter)); assert.ok(klein.h < gross.h && klein.w < gross.w);
  assert.ok(ZIMMER.boden - gross.h > ZIMMER.wand[0], 'a grown-up fits under the ceiling');
});

test('the opening dialogue: the children, the house, the room; what was chosen is not asked again', () => {
  const d = json('geschichte/dialoge/prolog.anfang.json');
  assert.deepEqual(fehlerDialog(d), []);
  const lauf = (flags = {}) => {
    const bus = ereignisse(), w = weltzustand(), aus = [];
    w.kinder = () => flags.kinder ?? 2; // (the story answers this from the family: familie.js)
    w.setze({ flags }); bus.an('dialog_aktion', (a) => aus.push(a.typ === 'szene' ? `szene:${a.was}` : a.typ));
    const x = starteDialog(d, { welt: w, bus }); return { x, aus };
  };
  let { x, aus } = lauf();
  assert.match(x.aktuell.text, /lebte eine Familie/);
  x.weiter(); assert.equal(x.aktuell.id, 'kinder_001', 'it waits for the choice'); assert.deepEqual(aus, ['kinderwahl']);
  x.fortsetzen(); assert.equal(x.aktuell.id, 'kinder_002');
  x.weiter(); assert.equal(x.aktuell.id, 'haus_001'); x.fortsetzen();
  assert.equal(x.aktuell.id, 'zimmer_001'); assert.deepEqual(aus, ['kinderwahl', 'hauswahl', 'szene:wohnzimmer']);
  ({ x, aus } = lauf({ 'anfang.kinder': true, 'anfang.haus': true }));
  assert.equal(x.aktuell.id, 'kinder_002', 'both chosen: who they are, then the room'); x.weiter();
  assert.equal(x.aktuell.id, 'zimmer_001'); assert.deepEqual(aus, ['szene:wohnzimmer']);
  ({ x } = lauf({ 'anfang.kinder': true })); x.weiter(); assert.equal(x.aktuell.id, 'haus_001', 'an old save: only the house is new');
  ({ x } = lauf({ 'anfang.kinder': true, 'anfang.haus': true, kinder: 1 })); assert.equal(x.aktuell.id, 'kinder_002e', 'one child: „Das war …“');
  // the home conversation: named already, it does not ask again, and it ends at the door
  const zuhause = json('geschichte/dialoge/prolog.zuhause.json'), w = weltzustand(), bus = ereignisse(), z = [];
  w.setze({ flags: { 'anfang.kinder': true } }); bus.an('dialog_aktion', (a) => z.push(a.typ === 'szene' ? `szene:${a.was}:${a.an}` : a.typ));
  const g = starteDialog(zuhause, { welt: w, bus }); for (let i = 0; i < 12 && !g.fertig; i++) { assert.notEqual(g.aktuell?.id, 'mama_004'); g.weiter(); }
  assert.ok(z.includes('auftrag_start') && z.at(-1) === 'szene:wohnzimmer:false', z.join());
});

test('save version 4 and on: ages and the opening\'s choices; an older save counts what it has as chosen', () => {
  assert.equal(SPIELSTAND_VERSION, 5);
  assert.deepEqual(neuerSpielstand().geschwister, { alter: null });
  const v3 = (rest) => ({ version: 3, spieler: [], zuhause: null, welt: { flags: {} }, auftraege: {}, dialoge: { verlauf: [], offen: null }, geschichte: {}, einstellungen: {}, ...rest });
  let m = migriere(v3({}));
  assert.equal(m.version, 5); assert.deepEqual([m.welt.flags['anfang.kinder'], m.welt.flags['anfang.haus']], [undefined, undefined], 'nothing chosen: the opening asks');
  assert.deepEqual([m.familie, m.plaetze], [null, {}], '4 → 5: the family is built where the story starts (geschichte3.js)');
  m = migriere(v3({ spieler: [{ platz: 1, figur: 'kind_a', name: 'Alt', aussehen: {} }] }));
  assert.deepEqual([m.welt.flags['anfang.kinder'], m.welt.flags['anfang.haus'], m.spieler[0].alter], [true, undefined, null]);
  m = migriere(v3({ spieler: [{ platz: 1, figur: 'kind_a', aussehen: {} }], auftraege: { 'prologue.red_ball': { aktiv: true, erledigt: [], ziel: 0 } } }));
  assert.deepEqual([m.welt.flags['anfang.kinder'], m.welt.flags['anfang.haus']], [true, true], 'a story under way never asks again');
  m = migriere(v3({ zuhause: [-10, 2] })); assert.equal(m.welt.flags['anfang.haus'], true);
});
