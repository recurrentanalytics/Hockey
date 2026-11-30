// The frame of the world view's controls (src/welt/rahmen.js): messages, the names on a pad, the hint line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { meldungArt, padNamen, hinweisText, einstiegText, geraetAusZeiger, schonGezeigt, merkeGezeigt, gezeigteGeraete, naechsteZeile, QUELLEN_KURZ, MELDUNG } from '../src/welt/rahmen.js';

test('messages: ready is silent, loading stays, a fault stays with a way out, the rest goes by itself', () => {
  for (const t of ['bereit', '', '…', null, undefined, 'LGLN-Dienst antwortet nicht: es gilt die eigene Kopie des Luftbilds']) assert.equal(meldungArt(t), 'still', String(t));
  for (const t of ['Lade Geodaten …', 'Lade 3D-Ansicht …', 'Lade das Spiel …', 'Lade Google-3D-Kacheln …', 'Keine 3D-Ansicht möglich: Die Hallen-Version startet']) assert.equal(meldungArt(t), 'lang', t);
  for (const t of ['Fehler: Failed to fetch', 'Spiel nicht geladen: x', 'Wetter nicht verfügbar: x', 'Platzmodell nicht geladen: 404', 'Google-3D nicht geladen: 401',
'Szene: unbekannt', 'Pixel-Boden nicht erzeugt: x']) assert.equal(meldungArt(t), 'fehler', t);
  for (const t of ['8BitDo verbunden', 'Controller getrennt', 'Token gespeichert. Jetzt „Google-3D-Kacheln“ anhaken.', 'Schlagschatten der Häuser aus: dieses Gerät zeichnet damit zu langsam (Ebenen schaltet sie wieder ein)']) assert.equal(meldungArt(t), 'hinweis', t);
  assert.ok(MELDUNG.dauer >= 3000, 'long enough to read');
});

test('a pad is named by what is printed on it', () => {
  assert.deepEqual([padNamen('nintendo').ok, padNamen('nintendo').nord], ['A', 'X'], 'on a Nintendo-lettered pad the top button is X');
  assert.deepEqual([padNamen('xbox').ok, padNamen('xbox').nord], ['A', 'Y']);
  assert.equal(padNamen('playstation').nord, 'Dreieck');
  assert.deepEqual(padNamen(), padNamen('xbox'));
  for (const s of ['nintendo', 'xbox', 'playstation']) assert.deepEqual(Object.keys(padNamen(s)).sort(), ['l', 'nord', 'ok', 'r', 'select', 'start', 'west', 'zl', 'zr']);
});

test('the hint line: one line for the device in the hand; on the court it says how the match starts', () => {
  const n = padNamen('nintendo');
  assert.equal(hinweisText({ geraet: 'tastatur', ansicht: 'fahren' }), 'Pfeiltasten: fahren · V: Ansicht · Esc: Menü');
  assert.equal(hinweisText({ geraet: 'controller', ansicht: 'iso', namen: n }), 'Stick: fahren · X: Ansicht · START: Menü');
  assert.equal(hinweisText({ geraet: 'tastatur', ansicht: 'fahren', aufPlatz: true }), 'Enter: Spiel starten');
  assert.equal(hinweisText({ geraet: 'controller', ansicht: 'iso', aufPlatz: true, namen: n }), 'A: Spiel starten');
  assert.match(hinweisText({ geraet: 'tastatur', ansicht: 'schraeg' }), /verschieben.*V: Ansicht/);
  assert.match(hinweisText({ geraet: 'controller', ansicht: 'schraeg', aufPlatz: true }), /verschieben/, 'the overview has no match button');
  assert.doesNotMatch(hinweisText({ geraet: 'controller', ansicht: 'schraeg', aufPlatz: true }), /Spiel/);
  for (const a of ['fahren', 'iso', 'schraeg']) assert.equal(hinweisText({ geraet: 'touch', ansicht: a, aufPlatz: true }), '', 'a touch screen shows its controls');
  for (const g of ['tastatur', 'controller']) for (const a of ['fahren', 'iso', 'schraeg']) assert.ok(hinweisText({ geraet: g, ansicht: a }).length < 60, 'one short line');
});

test('the mouse: a moving or pressing mouse counts, a finger or a tiny jiggle does not, the line names only what exists', () => {
  assert.equal(geraetAusZeiger({ pointerType: 'mouse', type: 'pointermove', movementX: 5, movementY: 0 }), 'maus');
  assert.equal(geraetAusZeiger({ pointerType: 'mouse', type: 'pointerdown' }), 'maus');
  assert.equal(geraetAusZeiger({ pointerType: 'mouse', type: 'pointermove', movementX: 1, movementY: 0 }), null, 'a jiggle');
  assert.equal(geraetAusZeiger({ pointerType: 'touch', type: 'pointerdown' }), 'touch');
  assert.equal(geraetAusZeiger({ type: 'mousemove' }), null, 'no pointer type: not decided');
  assert.equal(hinweisText({ geraet: 'maus', ansicht: 'fahren' }), 'Ziehen: Kamera drehen · Mausrad: zoomen · V: Ansicht');
  assert.match(hinweisText({ geraet: 'maus', ansicht: 'iso' }), /verschieben/);
  assert.equal(hinweisText({ geraet: 'maus', ansicht: 'fahren', aufPlatz: true }), 'Enter: Spiel starten');
  for (const a of ['fahren', 'iso', 'schraeg']) assert.ok(hinweisText({ geraet: 'maus', ansicht: a }).length < 60);
});

test('first-time lines: fuller per device, only in the walking views, once per device', () => {
  assert.equal(einstiegText({ geraet: 'controller', ansicht: 'fahren', namen: padNamen('playstation') }), 'Linker Stick: fahren · Kreuz: weiter · Dreieck: Ansicht');
  assert.equal(einstiegText({ geraet: 'controller', ansicht: 'iso' }), 'Linker Stick: fahren · A: weiter · Y: Ansicht');
  assert.match(einstiegText({ geraet: 'maus', ansicht: 'fahren' }), /Mausrad/);
  assert.match(einstiegText({ geraet: 'tastatur', ansicht: 'iso' }), /Pfeiltasten/);
  assert.equal(einstiegText({ geraet: 'touch', ansicht: 'fahren' }), '');
  assert.equal(einstiegText({ geraet: 'tastatur', ansicht: 'schraeg' }), '');
  let roh = null;
  assert.equal(schonGezeigt(roh, 'maus'), false);
  roh = merkeGezeigt(roh, 'maus'); roh = merkeGezeigt(roh, 'maus'); roh = merkeGezeigt(roh, 'controller');
  assert.deepEqual(gezeigteGeraete(roh), ['maus', 'controller']);
  assert.equal(schonGezeigt(roh, 'maus'), true);
  assert.equal(schonGezeigt(roh, 'tastatur'), false);
  for (const kaputt of ['{', '"x"', '{"a":1}', '']) assert.deepEqual(gezeigteGeraete(kaputt), [], kaputt);
});

test('the menu rows go round', () => {
  assert.equal(naechsteZeile(0, 5, 1), 1); assert.equal(naechsteZeile(4, 5, 1), 0); assert.equal(naechsteZeile(0, 5, -1), 4); assert.equal(naechsteZeile(2, 5, 0), 2);
  assert.equal(naechsteZeile(0, 0, 1), 0, 'an empty list');
});

test('the page keeps its fixed places: one main button outside the title, no loose controls, the sources short', () => {
  const html = readFileSync(new URL('../welt-cesium.html', import.meta.url), 'utf8');
  const body = html.slice(html.indexOf('<body'));
  for (const id of ['obenLinks', 'obenRechts', 'menue', 'meldung', 'hinweis', 'spielstart', 'hilfe', 'tafel', 'status', 'ebenen', 'szene', 'wxBtn', 'wx', 'surface']) assert.ok(body.includes(`id="${id}"`), `#${id}`);
  assert.equal((body.match(/class="haupt"/g) ?? []).length, 2, 'two yellow buttons in all: the title has one, the world has one');
  assert.match(body, /<body class="laedt">/, 'the controls stay away until the world stands');
  assert.match(body, /id="meldung" role="status" aria-live="polite"/);
  assert.match(body, /id="tafel" class="werkstatt"/, 'the makers\' panel only in the workshop');
  for (const weg of ['id="verlassen"', 'id="gegner"', 'id="tafelKnopf"', 'id="hilfeKnopf"', 'id="bedien"', 'href="test.html"']) assert.ok(!body.includes(weg), `${weg} is gone`);
  // every state hides the same set of controls (the frame's look is shared with the Three.js probe: css/rahmen.css)
  assert.ok(html.includes('href="css/rahmen.css"'), 'the world uses the shared frame');
  const css = readFileSync(new URL('../css/rahmen.css', import.meta.url), 'utf8');
  for (const zustand of ['anflug', 'gelandet', 'laedt', 'imspiel']) assert.ok(css.includes(`body.${zustand} :is(#obenLinks, #obenRechts, #menue, #wx, #hilfe, #spielstart, #hinweis, #fahrpad, #tafel)`), zustand);
  assert.ok(css.includes('env(safe-area-inset-left)') && css.includes('env(safe-area-inset-bottom)'), 'room for the notch and the home bar');
  assert.ok(QUELLEN_KURZ.length < 50 && QUELLEN_KURZ.includes('LGLN') && QUELLEN_KURZ.includes('OpenStreetMap') && QUELLEN_KURZ.includes('EOX'));
  // the state of the page and the address of the script carry the same number
  const stand = body.match(/Stand (\d+) ·/)?.[1], v = body.match(/welt\.js\?v=(\d+)/)?.[1];
  assert.ok(stand && stand === v, `Stand ${stand} and welt.js?v=${v}`);
});

test('the Three.js probe has the same frame: the shared look, the same places, the same menu', () => {
  const html = readFileSync(new URL('../welt.html', import.meta.url), 'utf8'), body = html.slice(html.indexOf('<body'));
  assert.ok(html.includes('href="css/rahmen.css"'), 'the shared look');
  for (const id of ['obenLinks', 'ansicht', 'obenRechts', 'menueKnopf', 'menue', 'hilfe', 'meldung', 'hinweis', 'fahrpad', 'spielstart', 'quellen', 'screen']) assert.ok(body.includes(`id="${id}"`), `#${id}`);
  for (const s of ['fahren', 'iso', 'schraeg']) assert.ok(body.includes(`data-sicht="${s}"`), `view ${s}`);
  for (const m of ['hilfe', 'ton', 'vollbild']) assert.ok(body.includes(`data-menue="${m}"`), `menu row ${m}`);
  assert.equal((body.match(/class="haupt"/g) ?? []).length, 2, 'two yellow buttons in all, as in the world: the title has one, the world has one');
  for (const id of ['untertitel', 'ueberspringen', 'landung', 'los', 'losSpiel']) assert.ok(body.includes(`id="${id}"`), `the approach and its title: #${id}`);
  assert.ok(body.includes('data-menue="anflug"') && !/data-menue="anflug"[^>]*hidden/.test(body), 'the approach can be seen again from the menu');
  assert.match(body, /<body class="laedt">/);
});

test('the story names its action key on the hint line (D4, P14); a touch screen shows the button instead', () => {
  assert.equal(hinweisText({ geraet: 'tastatur', ansicht: 'iso', aktion: 'Graben' }), 'Leertaste: Graben');
  assert.equal(hinweisText({ geraet: 'maus', ansicht: 'fahren', aktion: 'Graben' }), 'Leertaste: Graben');
  assert.equal(hinweisText({ geraet: 'controller', ansicht: 'iso', aktion: 'Graben', namen: padNamen('nintendo') }), 'A: Graben');
  assert.equal(hinweisText({ geraet: 'touch', ansicht: 'iso', aktion: 'Graben' }), '');
  assert.equal(hinweisText({ geraet: 'tastatur', ansicht: 'fahren' }), 'Pfeiltasten: fahren · V: Ansicht · Esc: Menü', 'without an action the line is unchanged');
});

test('the frame hides the camera bar, hint and pad over dialog, kit and house choice (D4, P14/P18)', () => {
  const css = readFileSync(new URL('../css/rahmen.css', import.meta.url), 'utf8');
  for (const id of ['rpgDialog', 'rpgFamilie', 'rpgHaus']) assert.match(css, new RegExp(`:has\\(#${id}`), id);
  assert.match(css, /#obenLinks, #hinweis, #fahrpad/);
  const html = readFileSync(new URL('../welt.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /Anflug noch einmal/, 'one name: Intro ansehen');
  assert.match(html, /id="wetterZeile"/);
});
