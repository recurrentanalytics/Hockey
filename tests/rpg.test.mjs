// Der Kern des Erzähl-Rollenspiels (src/rpg/): Bedingungen ohne Code, Platzhalter, Gespräche mit Wahl und Warten auf
// die Figurenwahl, Aufträge aus Ereignissen, zwei Spieler, der Spielstand mit Version. Dazu: die Daten der ersten
// Mission sind gültig, und im Repository stehen keine echten Namen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ereignisse, pruefe, fehlerBedingung, fuelle, sprache } from '../src/rpg/kern.js';
import { starteDialog, fehlerDialog } from '../src/rpg/dialog.js';
import { weltzustand, auftraege } from '../src/rpg/welt.js';
import { figurenRegister, mitspieler, platzhalter, fehlerFiguren, aussehenVon } from '../src/rpg/figuren.js';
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
  assert.ok(!/\b\d{5}\s+Hannover\b|stra(ss|ß)e\s+\d/i.test(alles), 'no postal address (street with number, postcode with town)');
});

// ---- Phase 2 (Stand 131): identity — selecting each child, an own character, names, broken references, the save
const manifest = JSON.parse(readFileSync(new URL('../assets/manifest.json', import.meta.url), 'utf8'));
const hatAsset = (id) => manifest.assets.some((a) => a.id === id && a.approved);

test('the character data is complete: every picture, portrait and animation exists and is approved, palettes fit', () => {
  assert.deepEqual(fehlerFiguren(daten('figuren.json'), hatAsset), []);
  for (const id of register.spielbare()) assert.ok(register.get(id).anzeige);
  assert.equal(register.animation('kind_a', 'laufen', 'winter'), 'character.kind-a.winter');
  assert.equal(register.animation('kind_b', 'stehen', 'hockey'), 'character.kind-b.hockey');
  assert.deepEqual(register.ausdruecke('mama'), ['neutral']);
});

test('missing pictures and broken data are found before the game uses them', () => {
  const d = structuredClone(daten('figuren.json'));
  d.figuren.kind_a.portraets.neutral = 'ui.portrait.gibt-es-nicht';
  d.figuren.eigenes.basis = ['kind_x'];
  d.paletten.haar.lila = ['lila'];
  const f = fehlerFiguren(d, hatAsset);
  assert.ok(f.some((x) => x.includes('gibt-es-nicht')) && f.some((x) => x.includes('kind_x')) && f.some((x) => x.includes('haar.lila')));
  assert.equal(register.portraet('gibt_es_nicht'), null, 'an unknown character has no portrait, and nothing throws');
});

test('selecting Kind A or Kind B: the child of that place, with the name given on the device', () => {
  for (const [figur, name] of [['kind_a', 'Testkind A'], ['kind_b', 'Testkind B']]) {
    const sp = mitspieler([], register);
    assert.equal(sp.setze(1, { figur, name }), true);
    assert.equal(sp.figur(1), figur);
    assert.equal(fuelle('{player.name}, kommst du?', platzhalter(sp, register)), `${name}, kommst du?`);
    assert.deepEqual(aussehenVon(register, figur, sp.get(1).aussehen), { figur, ersatz: {} }, 'their own colours');
  }
});

test('an own character: a base child with chosen colours, light to light; unknown choices are ignored', () => {
  const sp = mitspieler([], register);
  assert.equal(sp.setze(1, { figur: 'eigenes', name: 'Mo{x}', aussehen: { basis: 'kind_b', haar: 'blond', jacke: 'blau', muetze: 'gibts_nicht', flugel: 'ja' } }), true);
  assert.deepEqual(sp.get(1).aussehen, { basis: 'kind_b', haar: 'blond', jacke: 'blau' });
  assert.equal(sp.name(1), 'Mox', 'no braces in a name: it can never become a placeholder');
  const a = aussehenVon(register, 'eigenes', sp.get(1).aussehen);
  assert.equal(a.figur, 'kind_b');
  assert.equal(a.ersatz['#141513'], '#d9a441', 'black hair → blond');
  assert.deepEqual([a.ersatz['#c89fcf'], a.ersatz['#9b73a0'], a.ersatz['#724c6e']], ['#4f8fd6', '#2f64a8', '#1f3f6e'], 'the jacket keeps its shading');
  assert.equal(aussehenVon(register, 'eigenes', { basis: 'kind_q' }).figur, 'kind_a', 'an unknown base: the first one');
});

test('a saved place whose character is gone is left out, so the game asks again', () => {
  const sp = mitspieler([{ platz: 1, figur: 'kind_weg', name: 'x' }, { platz: 2, figur: 'kind_b', name: 'y' }], register);
  assert.equal(sp.figur(1), null); assert.equal(sp.figur(2), 'kind_b'); assert.equal(sp.verworfen.length, 1);
  assert.equal(sp.setze(1, { figur: 'mama' }), false, 'Mama is not playable');
});

test('the save brings back exactly the same child, look and name; version 1 is migrated to 2', () => {
  const ablage = new Map(), speicher = { load: (k, f) => (ablage.has(k) ? structuredClone(ablage.get(k)) : f), save: (k, v) => ablage.set(k, structuredClone(v)) };
  ablage.set('spielstand', { version: 1, spieler: [{ platz: 1, figur: 'kind_a', name: 'Alt' }], zuhause: null, welt: {}, auftraege: {}, dialoge: {} });
  const { stand } = ladeSpielstand(speicher);
  assert.equal(stand.version, 2); assert.deepEqual(stand.spieler[0].aussehen, {}); assert.deepEqual(stand.einstellungen, {});
  const sp = mitspieler([], register); sp.setze(1, { figur: 'eigenes', name: 'Neu', aussehen: { basis: 'kind_a', jacke: 'rot' } });
  stand.spieler = sp.liste; speichereSpielstand(speicher, stand);
  const wieder = mitspieler(ladeSpielstand(speicher).stand.spieler, register);
  assert.deepEqual(wieder.get(1), sp.get(1));
  assert.deepEqual(aussehenVon(register, 'eigenes', wieder.get(1).aussehen), aussehenVon(register, 'eigenes', sp.get(1).aussehen));
});
