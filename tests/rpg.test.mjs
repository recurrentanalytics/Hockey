// Der Kern des Erzähl-Rollenspiels (src/rpg/): Bedingungen ohne Code, Platzhalter, Gespräche mit Wahl und Warten auf
// die Figurenwahl, Aufträge aus Ereignissen, zwei Spieler, der Spielstand mit Version. Dazu: die Daten der ersten
// Mission sind gültig, und im Repository stehen keine echten Namen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ereignisse, pruefe, fehlerBedingung, fuelle, sprache } from '../src/rpg/kern.js';
import { starteDialog, fehlerDialog } from '../src/rpg/dialog.js';
import { weltzustand, auftraege } from '../src/rpg/welt.js';
import { figurenRegister, mitspieler, platzhalter } from '../src/rpg/figuren.js';
import { neuerSpielstand, ladeSpielstand, speichereSpielstand, migriere, SPIELSTAND_VERSION } from '../src/rpg/spielstand.js';

const daten = (p) => JSON.parse(readFileSync(new URL(`../locations/boni/geschichte/${p}`, import.meta.url), 'utf8'));
const register = figurenRegister(daten('figuren.json'));
const auftragsDaten = daten('auftraege.json').auftraege;

test('conditions are data: and, or, not, values, quests, players; anything unknown is false and reported', () => {
  const k = { flag: (n) => n === 'a', wert: (n) => ({ x: 3 })[n], auftrag: () => 'aktiv', spieler: () => 2, figur: (p) => (p === 1 ? 'kind_a' : null) };
  assert.equal(pruefe({ und: [{ flag: 'a' }, { nicht: { flag: 'b' } }] }, k), true);
  assert.equal(pruefe({ oder: [{ flag: 'b' }, { wert: ['x', '>=', 3] }] }, k), true);
  assert.equal(pruefe({ auftrag: ['q', 'aktiv'] }, k), true);
  assert.equal(pruefe({ spieler: 2 }, k), true);
  assert.equal(pruefe({ figur: [1, 'kind_a'] }, k), true);
  assert.equal(pruefe({ eval: 'alert(1)' }, k), false);
  assert.equal(pruefe('flag', k), false);
  assert.equal(pruefe(null, k), true, 'no condition: always');
  assert.ok(fehlerBedingung({ eval: 'x' }).length > 0);
  assert.ok(fehlerBedingung({ wert: ['x', '=~', 1] }).length > 0);
  assert.deepEqual(fehlerBedingung({ und: [{ flag: 'a' }] }), []);
});

test('placeholders fill names only; nothing is evaluated; languages fall back to German', () => {
  const w = (n) => ({ 'spieler1.name': 'Kim' })[n];
  assert.equal(fuelle('{spieler1.name}, kommst du?', w), 'Kim, kommst du?');
  assert.equal(fuelle('{spieler2.name}!', w), '…!');
  assert.equal(fuelle('{process.exit()} {constructor}', w), '{process.exit()} …', 'no call is a placeholder; only text and numbers are filled in');
  assert.equal(sprache({ de: 'Hallo', en: 'Hello' }, 'en'), 'Hello');
  assert.equal(sprache({ de: 'Hallo' }, 'fr'), 'Hallo');
});

test('the mission data is valid: every node, speaker and target exists, the quest is complete', () => {
  for (const f of readdirSync(new URL('../locations/boni/geschichte/dialoge/', import.meta.url))) {
    const d = daten(`dialoge/${f}`);
    assert.deepEqual(fehlerDialog(d, { sprecher: (s) => /^spieler\d$/.test(s) || register.hat(s) }), [], f);
  }
  const q = auftragsDaten['prolog.roter_ball'];
  assert.deepEqual(q.ziele.map((z) => z.id), ['losgehen', 'spur', 'boni', 'finden', 'ausgraben', 'erwachen']);
});

test('a broken dialogue is reported before it runs, and running it never throws', () => {
  const kaputt = { id: 't', version: 1, start: 'a', nodes: { a: { sprecher: 'niemand', text: 'x', weiter: 'fehlt', wenn: { foo: 1 } } } };
  const f = fehlerDialog(kaputt, { sprecher: (s) => register.hat(s) });
  assert.ok(f.some((x) => x.includes('Sprecher')) && f.some((x) => x.includes('fehlt')) && f.some((x) => x.includes('foo')));
  const w = weltzustand();
  const d = starteDialog({ id: 't', version: 1, start: 'a', nodes: { a: { text: 'x', weiter: 'weg' } } }, { welt: w });
  const fehler = console.error; console.error = () => {};
  d.weiter(); console.error = fehler;
  assert.equal(d.fertig, true);
});

test('the prologue: the child asks, Mama asks for a name, the dialogue waits for the choice, then the quest starts', () => {
  const bus = ereignisse(), spieler = mitspieler([], register), w = weltzustand(undefined, { spieler });
  const q = auftraege(auftragsDaten, { bus, welt: w });
  const ereig = []; bus.an('dialog_ereignis', (e) => ereig.push(e.typ));
  const d = starteDialog(daten('dialoge/prolog.zuhause.json'), { welt: w, text: platzhalter(spieler, register), bus });
  const sprecher = [];
  for (let i = 0; i < 7; i++) { sprecher.push(d.aktuell.sprecher); d.weiter(); }
  assert.deepEqual(sprecher, ['spieler1', 'mama', 'spieler1', 'papa', 'spieler1', 'mama', 'mama']);
  assert.equal(d.aktuell.text, 'Wie sollen wir dich eigentlich nennen?');
  assert.equal(d.wartet, true); assert.deepEqual(ereig, ['figurwahl']);
  d.weiter(); assert.equal(d.aktuell.id, 'mama_004', 'it does not go on before a character is chosen');
  assert.equal(spieler.setze(1, { figur: 'kind_b', name: 'Kim' }), true);
  d.fortsetzen();
  assert.equal(d.aktuell.id, 'kind_004', 'one player: straight on');
  assert.equal(q.zustand('prolog.roter_ball'), 'aktiv');
  assert.equal(w.flag('name_gegeben'), true);
  assert.equal(fuelle('{spieler1.name}, kommst du?', platzhalter(spieler, register)), 'Kim, kommst du?');
});

test('two players: both choose, a character only once, Papa speaks to both', () => {
  const bus = ereignisse(), spieler = mitspieler([], register), w = weltzustand(undefined, { spieler });
  spieler.setze(1, { figur: 'kind_a' });
  assert.equal(spieler.setze(2, { figur: 'kind_a' }), false, 'taken');
  assert.equal(spieler.setze(2, { figur: 'kind_b' }), true);
  assert.equal(spieler.setze(3, { figur: 'eigenes' }), false, 'two at most');
  assert.ok(spieler.waehlbar(2).includes('eigenes'), 'an own character may be made by both');
  const d = starteDialog(daten('dialoge/prolog.zuhause.json'), { welt: w, bus, ab: 'mama_004' });
  d.fortsetzen();
  assert.equal(d.aktuell.text, 'Und du?');
  d.fortsetzen();
  assert.equal(d.aktuell.text, 'Na, ihr zwei. Passt auf euch auf!');
  assert.equal(spieler.name(1), 'Kind A', 'no name given: the character\'s display name');
});

test('the quest follows the world\'s events in order; an optional step may be missed; the reward lands', () => {
  const bus = ereignisse(), w = weltzustand(), q = auftraege(auftragsDaten, { bus, welt: w });
  const fertig = []; bus.an('auftrag_erledigt', (e) => fertig.push(e.id));
  bus.sende('auftrag_start', { id: 'prolog.roter_ball' });
  bus.sende('welt', { typ: 'ort_erreicht', ort: 'boni' });
  assert.equal(q.ziel('prolog.roter_ball').id, 'losgehen', 'not before leaving home');
  bus.sende('welt', { typ: 'ort_verlassen', ort: 'zuhause' });
  bus.sende('welt', { typ: 'ort_erreicht', ort: 'boni' }); // (the trail's half way passed by: optional)
  bus.sende('welt', { typ: 'gefunden', ding: 'leuchten' });
  bus.sende('welt', { typ: 'ausgegraben', ding: 'roter_ball' });
  bus.sende('welt', { typ: 'erwachen_gesehen' });
  assert.deepEqual(fertig, ['prolog.roter_ball']);
  assert.equal(w.daten.kapitel, 1); assert.equal(w.fund('roter_ball'), true); assert.equal(w.flag('roter_ball'), true);
});

test('the save: versioned, round trip, a newer or broken one is kept aside and never overwritten unseen', () => {
  const ablage = new Map(), speicher = { load: (k, f) => (ablage.has(k) ? structuredClone(ablage.get(k)) : f), save: (k, v) => ablage.set(k, structuredClone(v)) };
  assert.equal(ladeSpielstand(speicher).neu, true);
  const s = neuerSpielstand(); s.spieler = [{ platz: 1, figur: 'kind_a', name: 'Kim', aussehen: {} }];
  const w = weltzustand(s.welt); w.taue([0, 0], 8, 'mittelkreis'); w.taue([0, 0], 9, 'mittelkreis'); s.welt = w.daten;
  speichereSpielstand(speicher, s);
  const g = ladeSpielstand(speicher).stand;
  assert.equal(g.spieler[0].name, 'Kim'); assert.deepEqual(g.welt.getaut, [{ id: 'mittelkreis', mitte: [0, 0], radius: 9 }]);
  ablage.set('spielstand', { version: SPIELSTAND_VERSION + 1, zukunft: true });
  const r = ladeSpielstand(speicher);
  assert.equal(r.unlesbar, true); assert.equal(ablage.get('spielstand.alt').zukunft, true);
  assert.equal(migriere(null), null);
});

test('no real names in the story data (they live on the device only)', () => {
  const alles = readdirSync(new URL('../locations/boni/geschichte/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.json'))
    .map((f) => readFileSync(new URL(`../locations/boni/geschichte/${f}`, import.meta.url), 'utf8')).join('\n');
  for (const f of Object.values(daten('figuren.json').figuren)) assert.match(f.anzeige, /^(Kind [AB]|Eigenes Kind|Mama|Papa)$/);
  assert.ok(!/\b\d{1,3}[a-z]?\s*,?\s*\d{5}\b/.test(alles), 'no house number with postcode');
});
