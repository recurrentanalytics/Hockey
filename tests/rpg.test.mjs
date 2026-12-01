// Der Kern des Erzähl-Rollenspiels (src/rpg/): Bedingungen ohne Code, Platzhalter, Gespräche mit Wahl und Warten auf
// die Figurenwahl, Aufträge aus Ereignissen, zwei Spieler, der Spielstand mit Version. Dazu: die Daten der ersten
// Mission sind gültig, und im Repository stehen keine echten Namen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ereignisse, pruefe, fehlerBedingung, fuelle, sprache } from '../src/rpg/kern.js';
import { starteDialog, fehlerDialog } from '../src/rpg/dialog.js';
import { weltzustand, auftraege, fehlerAuftraege } from '../src/rpg/welt.js';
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
    assert.deepEqual(fehlerDialog(d, { sprecher: (s) => /^spieler\d$/.test(s) || s === 'geschwister' || register.hat(s) }), [], f);
  }
  assert.deepEqual(auftragsDaten['prologue.red_ball'].ziele.map((z) => z.id), ['leave_home', 'follow_trail', 'reach_boni', 'find_glow', 'excavate', 'witness_awakening']);
  assert.deepEqual(auftragsDaten['prologue.homecoming'].ziele.map((z) => z.id), ['pick_up', 'go_home', 'show_family']);
  assert.deepEqual(fehlerAuftraege(auftragsDaten, fehlerBedingung), []);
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
  w.hat = (r) => r === 'geschwister' || r.startsWith('elternteil'); // (a family with a sibling and no pets: the story answers this from familie.js)
  const q = auftraege(auftragsDaten, { bus, welt: w });
  bus.an('dialog_aktion', (a) => { if (a.typ === 'auftrag_start') q.starte(a.id); }); // (the stage starts quests; quests know no dialogues)
  const ereig = []; bus.an('dialog_ereignis', (e) => ereig.push(e.typ));
  const d = starteDialog(daten('dialoge/prolog.zuhause.json'), { welt: w, text: platzhalter(spieler, register), bus });
  const sprecher = [];
  for (let i = 0; i < 6; i++) { sprecher.push(d.aktuell.sprecher); d.weiter(); }
  assert.deepEqual(sprecher, ['spieler1', 'elternteil', 'spieler1', ['elternteil.2', 'elternteil'], 'spieler1', 'elternteil']);
  assert.equal(d.aktuell.text, 'Ach, übrigens … wie sollen wir dich eigentlich nennen?');
  assert.equal(d.wartet, true); assert.deepEqual(ereig, ['kamera', 'figurwahl'], 'the camera to the house, then the choice');
  d.weiter(); assert.equal(d.aktuell.id, 'mama_004', 'it does not go on before a character is chosen');
  assert.equal(spieler.setze(1, { figur: 'kind_b', name: 'Kim' }), true);
  d.fortsetzen();
  assert.equal(d.aktuell.id, 'boni_001', 'one player: straight on, to the Boni'); assert.equal(d.aktuell.text, 'Ich geh nur bis zum Boni.');
  d.weiter(); assert.equal(d.aktuell.text, 'Da spielt doch keiner mehr … dafür bräuchte man bestimmt einen Antrag. Ach, egal.');
  d.weiter(); assert.equal(d.aktuell.text, 'Dann spiel eben ich da.');
  d.weiter(); assert.equal(d.aktuell.sprecher, 'geschwister', 'alone: the sibling says goodbye');
  assert.equal(d.aktuell.text, 'Bring mir was Schönes mit!');
  d.weiter(); assert.equal(d.aktuell.text, 'Mal sehen!');
  assert.equal(q.zustand('prologue.red_ball'), 'offen', 'the quest starts as the child goes');
  d.weiter(); assert.equal(d.aktuell.id, 'abschied_001'); d.weiter(); assert.equal(d.aktuell.id, 'abschied_002'); d.weiter(); assert.equal(d.fertig, true);
  assert.equal(q.zustand('prologue.red_ball'), 'aktiv'); assert.equal(w.mission(), 'prologue.red_ball');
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

test('the prologue\'s quests follow the world\'s events and conditions in order; optional steps; rewards; the follow-up', () => {
  const bus = ereignisse(), w = weltzustand(), q = auftraege(auftragsDaten, { bus, welt: w });
  const fertig = [], ziele = []; bus.an('auftrag_erledigt', (e) => fertig.push(e.id)); bus.an('ziel_erledigt', (e) => ziele.push(e.ziel.id));
  bus.sende('auftrag_start', { id: 'prologue.red_ball' });
  bus.sende('welt', { typ: 'ort_erreicht', ort: 'boni' });
  assert.equal(q.ziel('prologue.red_ball').id, 'leave_home', 'not before leaving home');
  bus.sende('welt', { typ: 'ort_verlassen', ort: 'zuhause' });
  bus.sende('welt', { typ: 'ort_erreicht', ort: 'boni' }); // (the trail not followed: optional)
  assert.equal(q.ziel('prologue.red_ball').id, 'find_glow');
  bus.sende('welt', { typ: 'puck_ausgegraben' });
  assert.equal(q.ziel('prologue.red_ball').id, 'find_glow', 'an event of a later objective does not jump a required one');
  w.entdecke('roter_puck'); q.pruefe(); // (a condition: seen in the world state)
  bus.sende('welt', { typ: 'puck_ausgegraben' });
  bus.sende('welt', { typ: 'erwachen_gesehen' });
  assert.deepEqual(ziele, ['leave_home', 'reach_boni', 'find_glow', 'excavate', 'witness_awakening']);
  assert.deepEqual(fertig, ['prologue.red_ball']); assert.equal(w.bereich('boni_mittelkreis'), true);
  assert.equal(q.zustand('prologue.homecoming'), 'aktiv', 'the follow-up starts'); assert.equal(w.mission(), 'prologue.homecoming');
  bus.sende('welt', { typ: 'ort_erreicht', ort: 'zuhause' });
  assert.equal(q.ziel('prologue.homecoming').id, 'pick_up', 'home without the puck does not count');
  w.berge('roter_puck'); bus.sende('welt', { typ: 'puck_aufgehoben' });
  bus.sende('welt', { typ: 'ort_erreicht', ort: 'zuhause' });
  bus.sende('welt', { typ: 'familie_gezeigt' });
  assert.deepEqual(fertig, ['prologue.red_ball', 'prologue.homecoming']);
  assert.equal(w.daten.kapitel, 1); assert.equal(w.geborgen('roter_puck'), true); assert.equal(w.flag('prolog_fertig'), true); assert.equal(w.mission(), 'kapitel1.alltag', 'kapitel 1 follows: the everyday');
  assert.deepEqual(q.verlauf.map((x) => `${x.id}:${x.was}`).filter((x) => !x.includes(':ziel')), ['prologue.red_ball:gestartet', 'prologue.red_ball:erledigt', 'prologue.homecoming:gestartet', 'prologue.homecoming:erledigt', 'kapitel1.alltag:gestartet']);
  bus.sende('welt', { typ: 'alltag_vorbei' });
  assert.equal(q.zustand('kapitel1.alltag'), 'erledigt'); assert.equal(q.zustand('kapitel1.boni'), 'aktiv', 'then together to the Boni');
});

test('the save: versioned, round trip, a newer or broken one is kept aside and never overwritten unseen', () => {
  const ablage = new Map(), speicher = { load: (k, f) => (ablage.has(k) ? structuredClone(ablage.get(k)) : f), save: (k, v) => ablage.set(k, structuredClone(v)) };
  assert.equal(ladeSpielstand(speicher).neu, true);
  const s = neuerSpielstand(); s.spieler = [{ platz: 1, figur: 'kind_a', name: 'Kim', aussehen: {} }];
  const w = weltzustand(s.welt); w.taue([0, 0], 8, 'mittelkreis'); w.taue([0, 0], 9, 'mittelkreis'); s.welt = w.daten;
  speichereSpielstand(speicher, s);
  const g = ladeSpielstand(speicher).stand;
  assert.equal(g.spieler[0].name, 'Kim'); assert.deepEqual(g.welt.getaut, [{ id: 'mittelkreis', mitte: [0, 0], radius: 9 }], 'the larger circle stays');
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

test('the save brings back exactly the same child, look and name; version 1 is migrated up to the current one', () => {
  const ablage = new Map(), speicher = { load: (k, f) => (ablage.has(k) ? structuredClone(ablage.get(k)) : f), save: (k, v) => ablage.set(k, structuredClone(v)) };
  ablage.set('spielstand', { version: 1, spieler: [{ platz: 1, figur: 'kind_a', name: 'Alt' }], zuhause: null, welt: {}, auftraege: {}, dialoge: {} });
  const { stand } = ladeSpielstand(speicher);
  assert.equal(stand.version, SPIELSTAND_VERSION); assert.deepEqual(stand.spieler[0].aussehen, {}); assert.deepEqual(stand.einstellungen, {});
  const sp = mitspieler([], register); sp.setze(1, { figur: 'eigenes', name: 'Neu', aussehen: { basis: 'kind_a', jacke: 'rot' } });
  stand.spieler = sp.liste; speichereSpielstand(speicher, stand);
  const wieder = mitspieler(ladeSpielstand(speicher).stand.spieler, register);
  assert.deepEqual(wieder.get(1), sp.get(1));
  assert.deepEqual(aussehenVon(register, 'eigenes', wieder.get(1).aussehen), aussehenVon(register, 'eigenes', sp.get(1).aussehen));
});

// ── Phase 3: the dialogue engine (src/rpg/dialog.js) with the example dialogue (dialoge/beispiel.json) ──
import { AKTIONEN, sprecherArt, geschichtenText, DIALOG_VERSION } from '../src/rpg/dialog.js';
const beispiel = daten('dialoge/beispiel.json');
const buehne = ({ zwei = false, zeit = 'tag' } = {}) => {
  const spieler = mitspieler([], register); spieler.setze(1, { figur: 'kind_a', name: 'Testkind' });
  if (zwei) spieler.setze(2, { figur: 'kind_b', name: 'Zweitkind' });
  const welt = weltzustand(undefined, { spieler, umwelt: { tageszeit: () => zeit } }), bus = ereignisse(), log = [];
  bus.an('*', (e, n) => log.push([n, e]));
  return { spieler, welt, bus, log, text: geschichtenText({ namen: platzhalter(spieler, register), welt }) };
};
const pruefeMit = (d) => fehlerDialog(d, { sprecher: (s) => /^spieler\d$/.test(s) || register.hat(s), ausdruck: (s, a) => !register.hat(s) || register.ausdruecke(s).includes(a) });

test('the example is valid (only expressions without a picture are noted), and every dialogue file has the version', () => {
  const f = pruefeMit(beispiel);
  assert.ok(f.every((x) => x.includes('hat kein Bild')), f.join('\n'));
  for (const n of readdirSync(new URL('../locations/boni/geschichte/dialoge/', import.meta.url))) assert.equal(daten(`dialoge/${n}`).version, DIALOG_VERSION, n);
});

test('sequence and speakers: NPC, player 1, player 2, narrator; the text in the language asked, else German', () => {
  assert.deepEqual(sprecherArt('papa'), { art: 'figur', figur: 'papa' });
  assert.deepEqual(sprecherArt('spieler2'), { art: 'spieler', platz: 2 });
  assert.deepEqual(sprecherArt(null), { art: 'erzaehler' });
  const b = buehne(), d = starteDialog(beispiel, { ...b, lang: 'en' });
  assert.equal(d.aktuell.id, 'papa_001'); assert.equal(d.aktuell.art, 'rolle', 'the second parent, or the one: a role (familie.js)'); assert.equal(d.aktuell.ausdruck, 'stolz');
  assert.match(d.aktuell.text, /frozen water/);
  d.weiter(); assert.equal(d.aktuell.id, 'mama_001'); assert.equal(d.aktuell.text, 'Und was heißt das für uns?'); // (no English: German)
  d.weiter(); assert.equal(d.aktuell.wahl.length, 2, 'the answer for two players is hidden with one');
  d.weiter(); assert.equal(d.aktuell.id, 'papa_002', 'on does not pass an open choice');
});

test('a choice: relationship, number and flag change; the branch depends on them; names fill in', () => {
  const b = buehne(), d = starteDialog(beispiel, b);
  d.weiter(); d.weiter(); d.waehle(0);
  assert.equal(d.aktuell.id, 'ja_001'); assert.equal(d.aktuell.art, 'spieler'); assert.equal(d.aktuell.text, 'Testkind ist dabei!');
  assert.equal(b.welt.beziehung('papa'), 1); assert.equal(b.welt.wert('schneemaenner'), 1);
  d.weiter(); assert.equal(d.aktuell.id, 'mama_lob', 'the relationship chose the branch (mama_002 has no text and is passed on)');
  assert.equal(d.aktuell.text, 'Schneemänner bis jetzt: 1. Ich schreib\'s auf.');
  d.weiter(); assert.equal(d.aktuell, null); assert.equal(d.fertig, true);
  assert.deepEqual(d.verlauf, ['papa_001', 'mama_001', 'papa_002', 'ja_001', 'mama_002', 'mama_lob']);
  const c = buehne(), e = starteDialog(beispiel, c);
  e.weiter(); e.weiter(); e.waehle(1);
  assert.equal(c.welt.flag('lieber_hockey'), true); assert.equal(e.aktuell.id, 'nein_001');
  e.weiter(); e.weiter(); assert.equal(e.aktuell.id, 'mama_ende');
  const n = buehne({ zeit: 'nacht' }), g = starteDialog(beispiel, n);
  g.weiter(); g.weiter(); g.waehle(0); g.weiter(); assert.equal(g.aktuell.id, 'mama_nacht', 'the time of day comes first');
  e.waehle(5); assert.equal(e.aktuell.id, 'mama_ende', 'an answer that does not exist does nothing');
});

test('two players: the second one\'s answer and line appear, with the first one\'s name', () => {
  const b = buehne({ zwei: true }), d = starteDialog(beispiel, b);
  d.weiter(); d.weiter();
  assert.deepEqual(d.aktuell.wahl.map((w) => w.i), [0, 1, 2]);
  d.waehle(2); assert.equal(d.aktuell.art, 'spieler'); assert.equal(d.aktuell.platz, 2);
  assert.equal(d.aktuell.text, 'Ich mache den Kopf, Testkind den Bauch!'); assert.equal(b.welt.wert('schneemaenner'), 2);
});

test('actions are handed on as events, never run; a world event reaches the quests; unknown ones are reported', () => {
  assert.ok(AKTIONEN.kamera && AKTIONEN.welt && !AKTIONEN.eval);
  const b = buehne(), d = starteDialog(beispiel, b);
  assert.deepEqual(b.log.filter(([n]) => n === 'dialog_aktion').map(([, e]) => [e.typ, e.cue]), [['kamera', 'nah_papa']]);
  d.weiter(); d.weiter(); d.waehle(0); d.weiter();
  const welt = b.log.filter(([n]) => n === 'welt').map(([, e]) => e);
  assert.deepEqual(welt, [{ typ: 'chronik_notiz', thema: 'papas_theorie' }]);
  assert.deepEqual(b.log.filter(([n]) => n.startsWith('dialog_') && n !== 'dialog_aktion' && n !== 'dialog_ereignis').map(([n]) => n).slice(-2), ['dialog_knoten', 'dialog_knoten']);
  const kaputt = { id: 'k', version: 1, start: 'a', nodes: { a: { text: 'x', aktionen: [{ typ: 'eval', code: '1' }, { typ: 'kamera' }] } } };
  const f = fehlerDialog(kaputt);
  assert.ok(f.some((x) => x.includes('unbekannte Aktion „eval“'))); assert.ok(f.some((x) => x.includes('kamera braucht „cue“')));
  const c = buehne(), fehler = console.error; console.error = () => {};
  try { starteDialog(kaputt, c); } finally { console.error = fehler; }
  assert.ok(!c.log.some(([, e]) => e.typ === 'eval'), 'an unknown action never goes out');
});

test('validation: missing nodes, unknown speakers, missing pictures, bad conditions, wrong version, empty nodes', () => {
  const d = { id: 't', version: 2, start: 'x', nodes: {
    a: { sprecher: 'niemand', text: 'Hallo', weiter: 'fehlt' },
    b: { sprecher: 'mama', ausdruck: 'wuetend', text: 'Na!', wenn: { zauber: 1 } },
    c: { },
    e: { text: 'Wahl', wahl: [{ text: 'ja', ziel: 'nirgends' }] } } };
  const f = pruefeMit(d).join('\n');
  for (const s of ['Version 2', 'Start „x“ fehlt', 'unbekannter Sprecher „niemand“', 'weiter zu „fehlt“', 'Ausdruck „wuetend“ hat kein Bild', 'zauber', 'weder Text noch Wahl', 'Ziel „nirgends“ fehlt']) assert.ok(f.includes(s), `${s}\n${f}`);
  assert.equal(register.portraet('mama', 'wuetend'), register.portraet('mama', 'neutral'), 'a missing expression shows the neutral portrait');
  assert.equal(register.portraet('niemand', 'neutral'), null, 'an unknown character has none (the box shows only the name)');
});

test('interrupt where allowed and enter again; save and load in the middle without doing anything twice', () => {
  const b = buehne(), d = starteDialog(beispiel, b);
  d.weiter(); d.weiter(); d.waehle(0);
  assert.equal(d.unterbrechbar, true);
  const z = JSON.parse(JSON.stringify(d.zustand()));
  assert.deepEqual(z, { dialog: 'beispiel.papas_theorie', knoten: 'ja_001', wartet: false, verlauf: ['papa_001', 'mama_001', 'papa_002', 'ja_001'] });
  assert.equal(d.abbrechen(), true); assert.equal(d.aktuell, null);
  assert.ok(b.log.some(([n, e]) => n === 'dialog_abbruch' && e.zustand.knoten === 'ja_001'));
  const vorher = b.log.length, wieder = starteDialog(beispiel, { ...b, zustand: z });
  assert.equal(wieder.aktuell.id, 'ja_001'); assert.equal(b.welt.beziehung('papa'), 1, 'the choice was not made twice');
  assert.equal(b.log.length, vorher, 'resuming sends nothing again');
  wieder.weiter(); assert.equal(wieder.aktuell.id, 'mama_lob');
  assert.deepEqual(wieder.verlauf.slice(-2), ['mama_002', 'mama_lob']);
  const ab = starteDialog(beispiel, { ...buehne(), ab: 'mama_ende' }); assert.equal(ab.aktuell.id, 'mama_ende', 're-enterable at any node');
  const fest = starteDialog({ id: 'f', version: 1, start: 'a', nodes: { a: { text: 'Wichtig.' } } }, buehne());
  assert.equal(fest.unterbrechbar, false); assert.equal(fest.abbrechen(), false); assert.equal(fest.aktuell.id, 'a', 'important dialogue cannot be left');
});

test('waiting for the display: on does nothing until it continues; a saved wait is waited for again', () => {
  const d = { id: 'w', version: 1, start: 'a', nodes: { a: { text: 'Kamera!', aktionen: [{ typ: 'kamera', cue: 'schwenk' }], wartet: true, weiter: 'b' }, b: { text: 'Weiter.' } } };
  const r = starteDialog(d, buehne());
  assert.equal(r.wartet, true); r.weiter(); assert.equal(r.aktuell.id, 'a');
  const z = r.zustand(), s = starteDialog(d, { ...buehne(), zustand: z });
  assert.equal(s.wartet, true); s.fortsetzen(); assert.equal(s.aktuell.id, 'b');
  r.fortsetzen(); assert.equal(r.aktuell.id, 'b');
});

test('placeholders of a story: names, values, relationships; unknown and objects stay „…“, nothing is evaluated', () => {
  const b = buehne(); b.welt.setze({ werte: { mut: 3 }, beziehungen: { mama: '+2' } });
  assert.equal(fuelle('{player.name}: Mut {wert.mut}, Mama {beziehung.mama}, {figur.papa.name}', b.text), 'Testkind: Mut 3, Mama 2, Papa');
  assert.equal(fuelle('{constructor} {wert.__proto__} {1+1}', b.text), '… … {1+1}');
});

// ── Phase 4: the first adventure (regie.js, orte.json, the sibling, the way to the Boni and back) ──
import { starteRegie, fehlerRegie } from '../src/rpg/regie.js';
import { geschwister } from '../src/rpg/figuren.js';
import { baueHindernisse, loese } from '../src/welt/hindernisse.js';
import { boe, sicht, sturmJetzt } from '../src/drei/sturm3.js';
import { platzmeter } from '../src/welt/baeume.js';
const orteDaten = daten('orte.json'), regieDaten = daten('regie/prolog.json');
const alleDialoge = Object.fromEntries(readdirSync(new URL('../locations/boni/geschichte/dialoge/', import.meta.url)).map((f) => { const d = daten(`dialoge/${f}`); return [d.id, d]; }));
const geo = (f) => JSON.parse(readFileSync(new URL(`../locations/boni/geo/${f}`, import.meta.url), 'utf8'));

test('the direction, the places and every dialogue it starts are valid', () => {
  assert.deepEqual(fehlerRegie(regieDaten, { orte: orteDaten.orte, dialoge: alleDialoge }), []);
  for (const e of orteDaten.entdeckungen) {
    assert.ok(alleDialoge[e.dialog]?.nodes[e.ab], `${e.id}: ${e.dialog}.${e.ab}`);
    assert.ok(['springen', 'ansehen', 'werfen'].includes(e.aktion), e.id);
  }
  const kaputt = { id: 'k', version: 1, takte: [{ id: 'a', bei: { art: 'ort', ort: 'mond' }, aktionen: [{ typ: 'szene', was: 'feuerwerk' }, { typ: 'dialog', id: 'gibtsnicht' }] }, { id: 'a', bei: { art: 'nach', takt: 'b', sekunden: 1 } }] };
  const f = fehlerRegie(kaputt, { orte: orteDaten.orte, dialoge: alleDialoge }).join('\n');
  for (const x of ['Ort „mond“', 'unbekannte Szene „feuerwerk“', 'Gespräch „gibtsnicht“', 'id doppelt', 'nach „b“']) assert.ok(f.includes(x), `${x}\n${f}`);
});

test('the direction fires on places, events, the storm and time; once, remembered or not', () => {
  const bus = ereignisse(), w = weltzustand(), aus = [];
  bus.an('regie_aktion', (a) => aus.push(`${a.takt}:${a.typ}`));
  const r = { id: 't', version: 1, takte: [
    { id: 'los', bei: { art: 'start' }, aktionen: [{ typ: 'kamera', cue: 'iso' }] },
    { id: 'tuer', bei: { art: 'verlassen', ort: 'heim' }, aktionen: [{ typ: 'wetter', sturm: 0.5 }] },
    { id: 'da', bei: { art: 'ort', ort: 'ziel' }, merken: false, aktionen: [{ typ: 'szene', was: 'puls' }] },
    { id: 'wind', bei: { art: 'sturm', sekunden: 2 }, aktionen: [{ typ: 'dialog', id: 'x' }] },
    { id: 'spaeter', bei: { art: 'nach', takt: 'wind', sekunden: 1 }, aktionen: [{ typ: 'finde', ding: 'y' }] },
    { id: 'graben', bei: { art: 'ereignis', typ: 'puck_ausgegraben' }, wenn: { flag: 'darf' }, aktionen: [{ typ: 'taue', id: 'm', mitte: [0, 0], radius: 9 }] },
  ] };
  const orte = { heim: { ort: [0, 0], radius: 5 }, ziel: { ort: [20, 0], radius: 3 } };
  const regie = starteRegie(r, { orte, welt: w, bus });
  regie.takt({ ort: [0, 0], dt: 0.1 }); regie.takt({ ort: [0, 0], dt: 0.1 });
  assert.deepEqual(aus, ['los:kamera'], 'the start once; inside home nothing left yet');
  regie.takt({ ort: [8, 0], dt: 0.1 }); assert.deepEqual(aus.at(-1), 'tuer:wetter');
  regie.takt({ ort: [20, 0], dt: 0.1 }); regie.takt({ ort: [20, 1], dt: 0.1 }); regie.takt({ ort: [9, 0], dt: 0.1 }); regie.takt({ ort: [20, 0], dt: 0.1 });
  assert.deepEqual(aus.filter((x) => x.startsWith('da')).length, 1, 'once, also when entered again');
  for (let i = 0; i < 40; i++) regie.takt({ ort: [9, 0], dt: 0.1, sturm: 0.8 });
  assert.ok(aus.includes('wind:dialog') && aus.includes('spaeter:finde'));
  bus.sende('welt', { typ: 'puck_ausgegraben' }); regie.takt({ dt: 0.1 });
  assert.ok(!aus.some((x) => x.startsWith('graben')), 'the condition holds it back');
  w.setze({ flags: { darf: true } }); bus.sende('welt', { typ: 'puck_ausgegraben' }); regie.takt({ dt: 0.1 });
  assert.ok(aus.includes('graben:taue'));
  assert.equal(w.flag('regie.tuer'), true); assert.equal(w.flag('regie.da'), false, 'not remembered: it may happen again after a reload');
  const nochmal = starteRegie(r, { orte, welt: w, bus }), vorher = aus.length;
  nochmal.takt({ ort: [0, 0], dt: 0.1 }); nochmal.takt({ ort: [8, 0], dt: 0.1 });
  assert.deepEqual(aus.slice(vorher), [], 'after a reload the remembered beats stay done (los, tuer)');
});

test('the prologue is directed from home to the Boni and back: storm, light, digging, silence, home', () => {
  const bus = ereignisse(), spieler = mitspieler([], register); let q = null;
  const w = weltzustand(undefined, { spieler, auftraege: { zustand: (id) => q?.zustand(id) ?? 'offen' } }); // (as the adapter links them)
  q = auftraege(auftragsDaten, { bus, welt: w }); const takte = [];
  bus.an('regie_takt', (e) => takte.push(e.takt));
  // the stage, as the adapter does it: quests hear the world events; finds, the melted circle
  bus.an('regie_aktion', (a) => { if (a.typ === 'welt') bus.sende('welt', { ort: a.ort, typ: a.ereignis }); if (a.typ === 'berge') w.berge(a.ding); if (a.typ === 'entdecke') w.entdecke(a.ding); if (a.typ === 'taue') w.taue(a.mitte, a.radius, a.id); });
  const regie = starteRegie(regieDaten, { orte: orteDaten.orte, welt: w, bus }), heim = orteDaten.orte.zuhause.ort;
  const geh = (ort, sek = 0.2, sturm = 0) => { for (let t = 0; t < sek; t += 0.1) regie.takt({ ort, dt: 0.1, sturm }); };
  geh(heim); assert.deepEqual(takte, ['anfang']);
  bus.sende('auftrag_start', { id: 'prologue.red_ball' });
  geh([heim[0] + 12, heim[1]]); assert.ok(takte.includes('aufbruch')); assert.equal(q.ziel('prologue.red_ball').id, 'follow_trail');
  geh([-100, -1], 8); assert.ok(takte.includes('wind') && takte.includes('sturm'));
  geh([-60, -1], 12, 0.9); for (const t of ['verirrt_1', 'verirrt_2']) assert.ok(takte.includes(t), t); assert.ok(!takte.includes('licht'), 'the light comes at 18 s of storm, not before');
  geh([-60, -1], 8, 0.9); for (const t of ['verirrt_3', 'licht']) assert.ok(takte.includes(t), t);
  assert.ok(takte.includes('lockruf') && takte.includes('lockruf_aus') && !takte.includes('schule'), 'the call of the light after the departure; no school beat');
  geh([0, 0]); assert.ok(takte.includes('boni') && takte.includes('mitte'));
  bus.sende('welt', { typ: 'puck_ausgegraben' }); geh([0, 0]);
  bus.sende('dialog_ende', { dialog: 'prolog.boni' }); geh([0, 0], 5); assert.ok(takte.includes('stille_tauen') && !takte.includes('aufheben'), 'the circle melts at 1.6 s; the button not before 10 s'); geh([0, 0], 6);
  assert.ok(takte.includes('stille') && takte.includes('aufheben'));
  assert.deepEqual(w.daten.getaut.map((g) => [g.id, g.radius]), [['mittelkreis', 9]], 'the centre circle melts and stays melted');
  bus.sende('welt', { typ: 'puck_aufgehoben' }); geh([0, 0]);
  assert.equal(w.fund('roter_puck'), true);
  geh([-100, -1]); assert.equal(takte.filter((t) => t === 'wind').length, 1, 'no storm on the way home');
  geh(heim); assert.ok(takte.includes('heimkehr'), JSON.stringify([q.stand, takte.slice(-6)]));
});

test('the sibling: alone the other child stays in the story; two players: player 2; pronouns and roles', () => {
  const spieler = mitspieler([], register), namen = { kind_b: 'Schwesterchen' };
  spieler.setze(1, { figur: 'kind_a', name: 'Großer' });
  assert.deepEqual(geschwister(spieler, register, namen), { art: 'figur', figur: 'kind_b', basis: 'kind_b', name: 'Schwesterchen' });
  const t = platzhalter(spieler, register, namen);
  assert.equal(fuelle('{geschwister.Er} wartet. {spieler1.er} geht, {spieler1.rolle}.', t), 'Sie wartet. er geht, großer Bruder.');
  const eigen = mitspieler([], register); eigen.setze(1, { figur: 'eigenes', name: 'Robin', aussehen: { basis: 'kind_b' } });
  const g = geschwister(eigen, register, {});
  assert.equal(g.figur, 'kind_a', 'an own child takes its base\'s place; the other child stays');
  assert.equal(fuelle('{geschwister.rolle}: {geschwister.name}', platzhalter(eigen, register)), 'großer Bruder: Kind A');
  const zwei = mitspieler([], register); zwei.setze(1, { figur: 'kind_a' }); zwei.setze(2, { figur: 'kind_b', name: 'Zweite' });
  assert.deepEqual(geschwister(zwei, register), { art: 'spieler', platz: 2, figur: 'kind_b', basis: 'kind_b', name: 'Zweite' });
  assert.deepEqual(sprecherArt('geschwister'), { art: 'rolle', rolle: 'geschwister' }, 'the sibling is a role of the family now (familie.js)');
  assert.deepEqual(sprecherArt(['elternteil.2', 'elternteil']), { art: 'rolle', rolle: ['elternteil.2', 'elternteil'] });
});

test('the way: home, the trail and the discoveries lie outside houses and fences, the trail can be walked, nothing at a memorial stone', () => {
  const frame = geo('rahmen.json'), welt = baueHindernisse({ gebaeude: geo('gebaeude.geojson'), einfriedungen: geo('einfriedungen.geojson'), platz: geo('platz.geojson'), frame });
  const frei = (p) => { const q2 = loese(p, p, welt); return Math.hypot(q2[0] - p[0], q2[1] - p[1]) < 0.05; };
  assert.ok(frei(orteDaten.orte.zuhause.ort), 'home on the pavement');
  for (const [art, liste] of Object.entries(orteDaten.familie.tuer)) liste.forEach((off, i) => { const p = [orteDaten.orte.zuhause.ort[0] + off[0], orteDaten.orte.zuhause.ort[1] + off[1]]; assert.ok(frei(p), `familie ${art} ${i}`); });
  const spur = orteDaten.spur;
  for (let i = 0; i + 1 < spur.length; i++) { // walk each leg in small steps, as the figure does
    let p = spur[i]; const [a, b] = [spur[i], spur[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
    for (let k = 1; k <= n; k++) { const ziel = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; p = loese(ziel, p, welt); }
    assert.ok(Math.hypot(p[0] - b[0], p[1] - b[1]) < 0.5, `trail leg ${i} → ${i + 1} is blocked (ends at ${p.map((v) => v.toFixed(1))})`);
  }
  const gedenk = geo('ausstattung.geojson').features.filter((f) => f.properties.historic === 'memorial').map((f) => platzmeter(frame, f.geometry.coordinates));
  for (const e of orteDaten.entdeckungen) for (const m of gedenk) assert.ok(Math.hypot(e.ort[0] - m[0], e.ort[1] - m[1]) > 4, `${e.id} lies at a memorial stone`);
});

test('the storm: gusts, sight and easing stay in range', () => {
  for (let t = 0; t < 60; t += 0.37) { const b = boe(t, 3); assert.ok(b > 0.5 && b < 1.5); }
  assert.ok(sicht(0) > 0.9 && sicht(1) < 0.2 && sicht(0.5) < sicht(0.2));
  assert.equal(sturmJetzt(0, 1, 10, 0), 0); assert.equal(sturmJetzt(0, 1, 10, 10), 1); assert.equal(sturmJetzt(0.4, 0, 0, 0), 0, 'at once');
  assert.ok(Math.abs(sturmJetzt(0, 1, 10, 5) - 0.5) < 1e-9);
});

// ── Phase 5: quests, world state, persistence (welt.js, umwelt.js, spielstand.js version 3) ──
import { tageszeit, jahreszeit, vergehe, schneeBei, schmelze, wetterUebergang, faellig, fehlerVeraenderungen } from '../src/rpg/umwelt.js';
import { exportiere, importiere } from '../src/rpg/spielstand.js';

test('quests: conditions, failure by event or condition, a retry, history and rewards', () => {
  const bus = ereignisse(), w = weltzustand(), aus = [];
  for (const n of ['auftrag_gestartet', 'ziel_erledigt', 'auftrag_erledigt', 'auftrag_gescheitert']) bus.an(n, (e) => aus.push(`${n}:${n === 'ziel_erledigt' ? e.ziel.id : e.id}`));
  const defs = {
    'neben.ball': { titel: 'Ball holen', art: 'neben', wiederholbar: true, scheitert: { bei: { typ: 'ball_verloren' } },
      ziele: [{ id: 'finden', bei: { typ: 'gefunden', ding: 'ball' } }, { id: 'werfen', bei: { typ: 'wurf' }, optional: true }, { id: 'bringen', wenn: { geborgen: 'ball' } }],
      belohnung: { entdeckt: ['tor'], geborgen: ['ball'], oeffne: ['hof'], kapitel: 2, flags: { ball: true } } },
    'neben.nacht': { titel: 'Vor der Nacht', art: 'neben', scheitert: { wenn: { tageszeit: 'nacht' } }, ziele: [{ id: 'heim', bei: { typ: 'daheim' } }] },
  };
  assert.deepEqual(fehlerAuftraege(defs, fehlerBedingung), []);
  const q = auftraege(defs, { bus, welt: w });
  q.starte('neben.ball'); assert.equal(w.mission(), null, 'a side quest is no mission');
  bus.sende('welt', { typ: 'gefunden', ding: 'ball' });
  bus.sende('welt', { typ: 'ball_verloren' });
  assert.equal(q.zustand('neben.ball'), 'gescheitert');
  assert.equal(q.starte('neben.ball'), true, 'it may be tried again'); assert.equal(q.ziel('neben.ball').id, 'finden', 'from the start');
  bus.sende('welt', { typ: 'gefunden', ding: 'ball' });
  w.berge('ball'); q.pruefe();
  assert.equal(q.zustand('neben.ball'), 'erledigt', 'the optional throw was skipped, the condition did the rest');
  assert.equal(w.entdeckt('tor'), true); assert.equal(w.bereich('hof'), true); assert.equal(w.daten.kapitel, 2); assert.equal(w.flag('ball'), true);
  q.starte('neben.nacht'); w.uhr(22); q.pruefe();
  assert.equal(q.zustand('neben.nacht'), 'gescheitert'); assert.equal(q.starte('neben.nacht'), false, 'not to be repeated');
  assert.deepEqual(aus.filter((x) => x.startsWith('auftrag')), ['auftrag_gestartet:neben.ball', 'auftrag_gescheitert:neben.ball', 'auftrag_gestartet:neben.ball', 'auftrag_erledigt:neben.ball', 'auftrag_gestartet:neben.nacht', 'auftrag_gescheitert:neben.nacht']);
  assert.deepEqual(q.verlauf.map((x) => x.was), ['gestartet', 'ziel', 'gescheitert', 'gestartet', 'ziel', 'ziel', 'erledigt', 'gestartet', 'gescheitert']);
  assert.ok(q.verlauf.every((x) => x.tag === 1));
  const kaputt = fehlerAuftraege({ x: { titel: 't', ziele: [{ id: 'a' }, { id: 'a', bei: { typ: 'b' } }], belohnung: { folgt: 'y' } } }, fehlerBedingung).join('\n');
  for (const t of ['weder bei', 'doppelt', 'Folgeauftrag „y“']) assert.ok(kaputt.includes(t), t);
  const q2 = auftraege(defs, { stand: structuredClone(q.stand), verlauf: q.verlauf, welt: w });
  assert.equal(q2.zustand('neben.ball'), 'erledigt'); assert.equal(q2.verlauf.length, 9, 'progress and history come back');
});

test('world state: clock, day, time of day, snow cover, melting that never shrinks, finds, areas, answers', () => {
  const w = weltzustand();
  assert.equal(w.daten.stunde, 15); assert.equal(w.tageszeit(), 'tag');
  w.vergehe(10); assert.deepEqual([w.daten.tag, w.daten.stunde], [2, 1]); assert.equal(w.tageszeit(), 'nacht');
  w.taue([0, 0], 9, 'mittelkreis', { ziel: 11, je_stunde: 0.5 }); w.taue([0, 0], 4, 'mittelkreis');
  assert.equal(w.daten.getaut[0].radius, 9, 'a circle never shrinks by accident');
  w.vergehe(2); assert.equal(w.daten.getaut[0].radius, 10); w.vergehe(10); assert.equal(w.daten.getaut[0].radius, 11, 'gradual, up to its target');
  assert.equal(w.schneeBei([0, 0]), 0); assert.equal(w.schneeBei([50, 0]), 1, 'the rest stays frozen'); assert.ok(w.schneeBei([11.7, 0]) > 0 && w.schneeBei([11.7, 0]) < 1, 'a soft edge');
  w.entdecke('bank'); w.berge('roter_puck'); w.oeffne('boni_platz'); w.waehle('beispiel.papas_theorie.papa_002', 1); w.mission('prologue.red_ball');
  const k = w;
  assert.ok(pruefe({ und: [{ entdeckt: 'bank' }, { entdeckt: 'roter_puck' }, { geborgen: 'roter_puck' }, { fund: 'roter_puck' }, { bereich: 'boni_platz' }, { kapitel: ['==', 0] }, { wahl: ['beispiel.papas_theorie.papa_002', 1] }, { mission: 'prologue.red_ball' }, { tageszeit: 'tag' }] }, k), 'day 2, 13 o’clock by now');
  assert.equal(pruefe({ geborgen: 'bank' }, k), false, 'seen is not taken');
  assert.deepEqual(fehlerBedingung({ kapitel: ['>', 'x'] }), []); assert.equal(fehlerBedingung({ wahl: ['x'] }).length, 1);
});

test('the environment\'s interfaces: time of day, season, weather between two, story changes due once', () => {
  assert.deepEqual([6, 12, 18, 23, 3].map(tageszeit), ['morgen', 'tag', 'abend', 'nacht', 'nacht']);
  assert.deepEqual([15, 100, 200, 300, 350].map(jahreszeit), ['winter', 'fruehling', 'sommer', 'herbst', 'winter']);
  assert.deepEqual(vergehe({ tag: 1, stunde: 23 }, 2), { tag: 2, stunde: 1 });
  assert.deepEqual(wetterUebergang({ sturm: 1, schnee: 1, look: 'snow' }, { sturm: 0, schnee: 0.5, look: 'sun' }, 0.5), { sturm: 0.5, schnee: 0.75, look: 'sun' });
  assert.deepEqual(schmelze([{ id: 'a', mitte: [0, 0], radius: 2 }], 5), [{ id: 'a', mitte: [0, 0], radius: 2 }], 'no target: it stays');
  assert.equal(schneeBei({ schnee: 0.4, getaut: [] }, [0, 0]), 0.4);
  const liste = orteDaten.veraenderungen, w = weltzustand();
  assert.deepEqual(fehlerVeraenderungen(liste, fehlerBedingung), []);
  assert.deepEqual(faellig(liste, { pruefe: (b) => pruefe(b, w), gemacht: w.daten.veraendert }), [], 'nothing before the prologue ends');
  w.setze({ flags: { prolog_fertig: true } });
  const jetzt = faellig(liste, { pruefe: (b) => pruefe(b, w), gemacht: w.daten.veraendert });
  assert.deepEqual(jetzt.map((v) => v.id), ['mittelkreis_taut_weiter', 'platz_offen']);
  w.taue([0, 0], 9, 'mittelkreis');
  for (const v of jetzt) { if (v.art === 'taue') w.taue(v.mitte, v.radius, v.kreis ?? v.id, { ziel: v.ziel, je_stunde: v.je_stunde }); w.veraendert(v.id); }
  assert.deepEqual(w.daten.getaut.map((g) => [g.id, g.radius, g.ziel]), [['mittelkreis', 9, 11]], 'the centre circle goes on melting: no second circle');
  assert.deepEqual(faellig(liste, { pruefe: (b) => pruefe(b, w), gemacht: w.daten.veraendert }), [], 'once');
  assert.ok(fehlerVeraenderungen([{ id: 'x', art: 'feuer' }, { id: 'x', art: 'taue' }], fehlerBedingung).length >= 3);
});

test('save version 3 and on: everything the story needs comes back; the melted circle and the puck survive a reload and an import', () => {
  const ablage = new Map(), speicher = { load: (k, f) => (ablage.has(k) ? structuredClone(ablage.get(k)) : f), save: (k, v) => ablage.set(k, structuredClone(v)) };
  const s = neuerSpielstand(), sp = mitspieler([], register);
  sp.setze(1, { figur: 'eigenes', name: 'Robin', aussehen: { basis: 'kind_b', jacke: 'rot' } }); sp.setze(2, { figur: 'kind_a', name: 'Zwei' });
  const bus = ereignisse(), w = weltzustand(s.welt), q = auftraege(auftragsDaten, { bus, welt: w });
  q.starte('prologue.red_ball'); bus.sende('welt', { typ: 'ort_verlassen', ort: 'zuhause' });
  w.entdecke('roter_puck'); w.berge('roter_puck'); w.taue([0, 0], 9, 'mittelkreis'); w.storyWetter('ruhig'); w.setze({ flags: { 'regie.stille': true } }); w.waehle('prolog.x.y', 0);
  Object.assign(s, { spieler: sp.liste, welt: w.daten, auftraege: q.stand, auftragsverlauf: q.verlauf, zuhause: [-10, 3] });
  speichereSpielstand(speicher, s);
  const g = ladeSpielstand(speicher).stand;
  assert.equal(g.version, SPIELSTAND_VERSION); assert.equal(g.spieler.length, 2, 'how many play');
  assert.deepEqual(mitspieler(g.spieler, register).get(1), sp.get(1), 'identity and look');
  assert.deepEqual(g.welt.getaut, [{ id: 'mittelkreis', mitte: [0, 0], radius: 9 }]);
  assert.deepEqual([g.welt.entdeckt, g.welt.geborgen, g.welt.wetter, g.welt.mission, g.welt.wahlen], [['roter_puck'], ['roter_puck'], 'ruhig', 'prologue.red_ball', { 'prolog.x.y': 0 }]);
  assert.equal(auftraege(auftragsDaten, { stand: g.auftraege, verlauf: g.auftragsverlauf }).ziel('prologue.red_ball').id, 'follow_trail', 'the open (optional) step after leaving home');
  // a save moved as text (another device, a backup): the same state
  const text = exportiere(g), { stand: wieder } = importiere(text);
  assert.deepEqual(wieder, g);
  assert.match(importiere('{kaputt').fehler, /kein Spielstand/); assert.match(importiere(JSON.stringify({ version: 99 })).fehler, /neueren/);
  assert.match(importiere(JSON.stringify({ hallo: 1 })).fehler, /kein lesbarer/);
});

test('save migration 2 → 3 (and on): the one prologue quest becomes two, finds and answers move, nothing is lost', () => {
  const v2 = (auftrag, welt = {}) => ({ version: 2, spieler: [{ platz: 1, figur: 'kind_a', name: 'Alt', aussehen: {} }], zuhause: [-140, 3], welt: { kapitel: 0, tag: 1, flags: {}, werte: { mut: 2 }, beziehungen: {}, funde: [], getaut: [], wetter: null, ...welt }, auftraege: auftrag ? { 'prolog.roter_ball': auftrag } : {}, dialoge: { verlauf: ['prolog.zuhause.kind_001'], wahl: { 'beispiel.papas_theorie.papa_002': 1 }, offen: null }, einstellungen: { texttempo: 30 }, geschichte: { ort: [-20, 1] } });
  // under way (left home, at the Boni): the first quest, at the glow
  let m = migriere(v2({ aktiv: true, ziel: 3, erledigt: ['losgehen', 'spielen', 'boni'], fertig: false }));
  assert.equal(m.version, SPIELSTAND_VERSION);
  assert.deepEqual(m.auftraege['prologue.red_ball'].erledigt, ['leave_home', 'reach_boni']);
  let q = auftraege(auftragsDaten, { stand: m.auftraege }); assert.equal(q.ziel('prologue.red_ball').id, 'find_glow'); assert.equal(m.welt.mission, 'prologue.red_ball');
  assert.deepEqual([m.zuhause, m.einstellungen, m.geschichte, m.welt.werte, m.welt.wahlen, m.dialoge.verlauf], [[-140, 3], { texttempo: 30 }, { ort: [-20, 1] }, { mut: 2 }, { 'beispiel.papas_theorie.papa_002': 1 }, ['prolog.zuhause.kind_001']], 'nothing else is lost');
  assert.equal('funde' in m.welt, false);
  // dug out and melted, the puck lying: the first quest at its last objective
  m = migriere(v2({ aktiv: true, ziel: 4, erledigt: ['losgehen', 'boni', 'ausgraben'], fertig: false }, { flags: { 'regie.stille': true }, getaut: [{ id: 'mittelkreis', mitte: [0, 0], radius: 9 }], wetter: 'ruhig' }));
  q = auftraege(auftragsDaten, { stand: m.auftraege }); assert.equal(q.ziel('prologue.red_ball').id, 'witness_awakening');
  assert.deepEqual(m.welt.getaut, [{ id: 'mittelkreis', mitte: [0, 0], radius: 9 }]); assert.deepEqual(m.welt.entdeckt, ['roter_puck']); assert.deepEqual(m.welt.geborgen, []);
  // carried, on the way home: the first quest done, the second at going home
  m = migriere(v2({ aktiv: true, ziel: 5, erledigt: ['losgehen', 'boni', 'ausgraben', 'aufheben'], fertig: false }, { funde: ['roter_puck'] }));
  q = auftraege(auftragsDaten, { stand: m.auftraege });
  assert.deepEqual([q.zustand('prologue.red_ball'), q.ziel('prologue.homecoming')?.id, m.welt.mission], ['erledigt', 'go_home', 'prologue.homecoming']);
  // all done (Stand 133), and the very first data (Stand 129: the red ball)
  m = migriere(v2({ aktiv: false, ziel: 7, erledigt: [], fertig: true }, { funde: ['roter_ball'], kapitel: 1 }));
  q = auftraege(auftragsDaten, { stand: m.auftraege });
  assert.deepEqual([q.zustand('prologue.red_ball'), q.zustand('prologue.homecoming'), m.welt.geborgen, m.welt.kapitel, m.welt.mission], ['erledigt', 'erledigt', ['roter_puck'], 1, null]);
  m = migriere(v2(null)); assert.deepEqual(m.auftraege, {}, 'not started: nothing to carry over');
  // from version 1 all the way
  m = migriere({ version: 1, spieler: [{ platz: 1, figur: 'kind_b' }], welt: {}, auftraege: {}, dialoge: {} });
  assert.equal(m.version, SPIELSTAND_VERSION); assert.deepEqual(m.spieler[0].aussehen, {}); assert.deepEqual(m.welt.geborgen, []);
  assert.ok(m.auftragsverlauf.some((x) => x.was === 'migriert'));
});

test('an only child at home: the sibling\'s goodbye and the answer to it are left out, nobody is assumed', () => {
  const spieler = mitspieler([], register), w = weltzustand(undefined, { spieler }); spieler.setze(1, { figur: 'kind_a' });
  w.hat = (r) => r.startsWith('elternteil'); w.setze({ flags: { 'anfang.kinder': true } });
  const da = (s) => ![].concat(s).every((x) => x.startsWith('geschwister'));
  const d = starteDialog(daten('dialoge/prolog.zuhause.json'), { welt: w, text: platzhalter(spieler, register), da });
  const gesagt = []; while (d.aktuell && gesagt.length < 20) { gesagt.push(d.aktuell.id); d.weiter(); if (d.wartet) d.fortsetzen(); }
  assert.ok(!gesagt.includes('geschwister_001') && !gesagt.includes('kind_005'), gesagt.join(' '));
  assert.equal(gesagt.at(-1), 'abschied_002', 'the child goes out after the goodbye (the cap, the wave at the door)');
});

test('pets: the dog wants to come along and may not; at the homecoming each kind of pet has its own little line', () => {
  const spieler = mitspieler([], register), w = weltzustand(undefined, { spieler }); spieler.setze(1, { figur: 'kind_a' });
  w.setze({ flags: { 'anfang.kinder': true } });
  const lauf = (datei, tiere) => {
    w.hat = (r) => r.startsWith('elternteil') || tiere.includes(r);
    const d = starteDialog(daten(datei), { welt: w, text: platzhalter(spieler, register), da: (s) => [].concat(s).some((x) => !/^(geschwister|hund|katze|kleintier|vogel|fische)/.test(x) || tiere.includes(x)) });
    const ids = []; while (d.aktuell && ids.length < 40) { ids.push(d.aktuell.id); d.weiter(); if (d.wartet) d.fortsetzen(); }
    return ids;
  };
  assert.ok(lauf('dialoge/prolog.zuhause.json', ['hund']).includes('hund_001'));
  assert.ok(!lauf('dialoge/prolog.zuhause.json', ['katze']).includes('hund_001'), 'no dog, no line');
  const heim = lauf('dialoge/prolog.heimkehr.json', ['katze', 'vogel']);
  assert.ok(heim.includes('tier_katze') && heim.includes('tier_vogel') && !heim.includes('tier_hund') && !heim.includes('tier_fische'), heim.join(' '));
});

test('a reload during the homecoming: the saved conversation goes on from its line; the direction begins it again if none was saved', () => {
  // (1) the dialogue engine resumes from a saved state, at the line it stood on
  const heimkehr = daten('dialoge/prolog.heimkehr.json'), bus = ereignisse(), w = weltzustand(undefined, { spieler: mitspieler([], register) });
  const erst = starteDialog(heimkehr, { welt: w, bus }); erst.weiter(); erst.weiter();
  const z = JSON.parse(JSON.stringify(erst.zustand())), danach = starteDialog(heimkehr, { welt: w, bus, zustand: z });
  assert.equal(danach.aktuell?.id, z.knoten, 'resumed at the very line');
  assert.ok(!danach.fertig);
  // (2) no saved conversation, the quest still on: the start beat puts the homecoming in motion again
  let q = null; const welt = weltzustand(undefined, { spieler: mitspieler([], register), auftraege: { zustand: (id) => q?.zustand(id) ?? 'offen' } });
  q = auftraege(auftragsDaten, { bus, welt }); q.starte('prologue.red_ball'); welt.setze({ flags: { 'regie.heimkehr': true } });
  bus.sende('welt', { typ: 'ort_verlassen', ort: 'zuhause' }); bus.sende('welt', { typ: 'ort_erreicht', ort: 'boni' });
  welt.entdecke('roter_puck'); bus.sende('welt', { typ: 'puck_ausgegraben' }); bus.sende('welt', { typ: 'erwachen_gesehen' });
  assert.equal(q.zustand('prologue.homecoming'), 'aktiv');
  const aktionen = []; bus.an('regie_aktion', (a) => aktionen.push(`${a.takt}:${a.typ}:${a.was ?? ''}`));
  starteRegie(regieDaten, { orte: orteDaten.orte, welt, bus }).takt({ ort: [0, 0], dt: 0.1 });
  assert.ok(aktionen.includes('heimkehr_wieder:szene:heimweg'), JSON.stringify(aktionen));
});

test('the storm slows the child but never holds it: against the strongest gust it still gains a metre a second, drift included', async () => {
  const { schneeGang } = await import('../src/rpg/umwelt.js'), { boe } = await import('../src/drei/sturm3.js'), { TEMPO } = await import('../src/welt/spieler.js');
  let staerkste = 0; for (let t = 0; t < 200; t += 0.05) staerkste = Math.max(staerkste, boe(t));
  for (const wehe of [false, true]) {
    const g = schneeGang(1, wehe), netto = TEMPO * g.gas - staerkste * 1 * g.kraft;
    assert.ok(netto >= 1, `storm 1, drift ${wehe}: net ${netto.toFixed(2)} m/s`);
  }
  assert.ok(schneeGang(0.95, true).gas < schneeGang(0.95, false).gas, 'a drift is still heavier than open snow');
  assert.ok(schneeGang(0, false).gas > schneeGang(1, false).gas, 'the storm is heavier than calm');
});

test('a far home has its own line on the way to the Boni, and no line of the prologue is longer than 90 characters', () => {
  const spieler = mitspieler([], register), w = weltzustand(undefined, { spieler }); spieler.setze(1, { figur: 'kind_a' });
  w.setze({ flags: { 'anfang.kinder': true, 'heim.fern': true } });
  const d = starteDialog(daten('dialoge/prolog.zuhause.json'), { welt: w, text: platzhalter(spieler, register) }), gesagt = [];
  while (d.aktuell && gesagt.length < 20) { gesagt.push(d.aktuell.text); d.weiter(); if (d.wartet) d.fortsetzen(); }
  assert.ok(gesagt.includes('Ich fahr nur kurz zum Boni.') && !gesagt.includes('Ich geh nur bis zum Boni.'), gesagt.join(' | '));
  for (const f of ['prolog.zuhause', 'prolog.unterwegs', 'prolog.boni', 'prolog.heimkehr']) for (const [id, k] of Object.entries(daten(`dialoge/${f}.json`).nodes)) if (k.text) assert.ok(k.text.de.length <= 90, `${f}.${id}: ${k.text.de.length}`);
});

test('the homecoming is warm: comfort first, wonder instead of doubt, no line that the picture contradicts', () => {
  const lauf = (zwei) => {
    const spieler = mitspieler([], register); spieler.setze(1, { figur: 'kind_a' }); if (zwei) spieler.setze(2, { figur: 'kind_b' });
    const w = weltzustand(undefined, { spieler }); w.hat = (r) => r === 'geschwister' ? !zwei : r.startsWith('elternteil');
    const da = (s) => zwei ? !([].concat(s).every((x) => x.startsWith('geschwister'))) : true, bus = ereignisse(), klang = [];
    bus.an('dialog_aktion', (a) => { if (a.typ === 'szene' && a.was === 'klang') klang.push(a.name); });
    const d = starteDialog(daten('dialoge/prolog.heimkehr.json'), { welt: w, text: platzhalter(spieler, register), bus, da }), gesagt = [];
    while (d.aktuell && gesagt.length < 40) { gesagt.push(d.aktuell.text); d.weiter(); }
    return { gesagt, klang };
  };
  const { gesagt, klang } = lauf(false);
  assert.equal(gesagt[0], 'Da bist du ja endlich!'); assert.equal(gesagt[1], 'Komm her. Du bist ja ganz kalt. Der Kakao steht schon da.');
  assert.deepEqual(klang, ['heimkehr'], 'the chord of the homecoming at „Komm her“');
  assert.ok(gesagt.includes('Der leuchtet ja!') && gesagt.includes('Darum war es auf einmal so still …'));
  for (const alt of ['Das ist doch unmöglich.', 'Was hast du denn da?', 'Du bist bei diesem Wetter ganz allein losgezogen?']) assert.ok(!gesagt.includes(alt), alt);
  assert.ok(!gesagt.join(' ').includes('Draußen ist es ganz still') && !gesagt.join(' ').includes('Rucksack'));
  const zwei = lauf(true);
  assert.equal(zwei.gesagt[1], 'Alle beide! Kommt her, ihr seid ganz kalt. Der Kakao ist fertig.'); assert.ok(zwei.gesagt.includes('Der leuchtet ja!'), 'two players: a parent marvels too');
});

test('chapter 1 does not begin by itself after the prologue; with the flag (?kapitel1) it does', () => {
  const lauf = (frei) => {
    const bus = ereignisse(), spieler = mitspieler([], register); let q = null;
    const w = weltzustand(undefined, { spieler, auftraege: { zustand: (id) => q?.zustand(id) ?? 'offen' } });
    q = auftraege(auftragsDaten, { bus, welt: w }); q.starte('kapitel1.alltag'); if (frei) w.setze({ flags: { 'kapitel1.frei': true } });
    const aktionen = []; bus.an('regie_aktion', (a) => aktionen.push(`${a.takt}:${a.typ}:${a.id ?? ''}`));
    const r = starteRegie(regieDaten, { orte: orteDaten.orte, welt: w, bus }); r.takt({ ort: [-100, 0], dt: 0.1 });
    bus.sende('dialog_ende', { dialog: 'prolog.heimkehr' });
    for (let i = 0; i < 200; i++) r.takt({ ort: [-100, 0], dt: 0.1 });
    return aktionen.filter((x) => x.startsWith('k1_'));
  };
  assert.deepEqual(lauf(false), [], 'after the prologue the child stays free outside; no morning, no time step');
  assert.ok(lauf(true).some((x) => x.startsWith('k1_morgen:dialog')), 'freed: the morning comes');
  assert.equal(daten('auftraege.json').auftraege['kapitel1.alltag'].still, true, 'no second note over the prologue\'s end card');
});
