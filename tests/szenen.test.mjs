// Scenes: who is in the quarter and how the crowd answers the match (src/welt/szene.js, locations/boni/szenen/).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { aufgeloest, stellen, besetzung, reaktion, ladeSzenen, SCHLUESSEL, ORT_SCHLUESSEL, REAKTIONEN, EREIGNISSE } from '../src/welt/szene.js';
import { varianten } from '../src/welt/bibliothek.js';
import { PLATZ_EINGAENGE, PLATZTUER } from '../src/welt/hindernisse.js';

const json = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const D = 'locations/boni/szenen/';
const index = json(D + 'index.json'), orte = json(D + 'orte.json'), szenen = Object.fromEntries(index.szenen.map((n) => [n, json(D + n + '.json')]));
const manifest = json('assets/manifest.json'), frame = json('locations/boni/geo/rahmen.json'), geo = { ausstattung: json('locations/boni/geo/ausstattung.geojson') };
const alle = new Set(manifest.assets.filter((a) => a.approved).map((a) => a.id));
/** grid metres → court metres [a, b] */
const platz = ([e, n]) => { const [e0, n0] = frame.ursprung_utm32, a = frame.achse_a, b = frame.achse_b; return [(e - e0) * a[0] + (n - n0) * a[1], (e - e0) * b[0] + (n - n0) * b[1]]; };

test('scenes: the files say only what a scene can say, about figures and spot groups that exist', () => {
  assert.ok(szenen[index.standard], 'the standard scene exists');
  assert.deepEqual(fs.readdirSync(new URL('../' + D, import.meta.url)).filter((f) => f.endsWith('.json')).sort(), [...index.szenen.map((n) => n + '.json'), 'index.json', 'kalender.json', 'orte.json'].sort(), 'every scene file is listed in index.json');
  for (const [name, o] of Object.entries(orte)) {
    for (const k of Object.keys(o)) assert.ok(ORT_SCHLUESSEL.includes(k), `orte.json, ${name}: unknown key "${k}"`);
    assert.equal(['court', 'reihe', 'layer'].filter((k) => o[k]).length, 1, `${name}: exactly one of court, reihe, layer`);
    assert.ok(typeof o.wozu === 'string' && o.wozu.length > 10, `${name}: says what it is for`);
  }
  for (const [name, s] of Object.entries(szenen)) {
    for (const k of Object.keys(s)) assert.ok(SCHLUESSEL.includes(k), `${name}: unknown key "${k}"`);
    assert.ok(s.titel && s.beschreibung, `${name}: has a title and a description`);
    for (const [gruppe, b] of Object.entries(s.besetzung ?? {})) {
      assert.ok(orte[gruppe], `${name}: spot group "${gruppe}" exists`);
      if (b === null) continue;
      assert.ok(b.fuelle === undefined || (b.fuelle >= 0 && b.fuelle <= 1), `${name}, ${gruppe}: fuelle between 0 and 1`);
      assert.ok(Array.isArray(b.figuren) && b.figuren.length, `${name}, ${gruppe}: names its figures`);
      for (const id of b.figuren) {
        const a = manifest.assets.find((x) => x.id === id);
        assert.ok(a?.worldHeight, `${name}, ${gruppe}: "${id}" is an asset of the library with a height`);
        assert.equal(a.place, undefined, `${id}: a figure of the scenes has no place of its own in the manifest`);
      }
    }
    for (const [wort, r] of Object.entries(s.reaktionen ?? {})) { assert.ok(EREIGNISSE[wort], `${name}: unknown event "${wort}"`); assert.ok(r === null || REAKTIONEN[r], `${name}: unknown reaction "${r}"`); }
    assert.doesNotThrow(() => aufgeloest(name, szenen));
  }
});

test('scenes: a scene inherits, replaces a group, empties one; circles and unknown names are refused', () => {
  const s = { a: { titel: 'A', besetzung: { x: { fuelle: 0.5, figuren: ['f'] }, y: { figuren: ['g'] } }, reaktionen: { tor: 'jubel', gehalten: 'kurzerJubel' } },
    b: { erbt: 'a', besetzung: { x: { fuelle: 1, figuren: ['f', 'g'] }, y: null }, reaktionen: { gehalten: null } }, c: { erbt: 'd' }, d: { erbt: 'c' } };
  const b = aufgeloest('b', s);
  assert.deepEqual(b.besetzung, { x: { fuelle: 1, figuren: ['f', 'g'] } }); assert.deepEqual(b.reaktionen, { tor: 'jubel' });
  assert.equal(b.name, 'b'); assert.equal(b.titel, 'b', 'the title is the scene\'s own, not inherited');
  assert.deepEqual(s.a.besetzung.y, { figuren: ['g'] }, 'the parent stays as written');
  assert.throws(() => aufgeloest('c', s), /in a circle/); assert.throws(() => aufgeloest('nix', s), /does not exist/);
});

test('scenes: a row of spots is centred on its line, a little uneven, the same every time', () => {
  const o = { reihe: { von: [-9, 10.2], bis: [9, 10.2], abstand: 1.5 } }, r = stellen('zaun', o, geo, frame).map(platz);
  assert.equal(r.length, 13);
  r.forEach(([a, b], i) => { assert.ok(Math.abs(a - (-9 + i * 1.5)) <= 0.151, `spot ${i} along the row`); assert.ok(Math.abs(b - 10.2) <= 0.076, `spot ${i} across`); });
  assert.ok(new Set(r.map(([, b]) => b.toFixed(3))).size > 6, 'not a ruled line');
  assert.deepEqual(stellen('zaun', o, geo, frame).map(platz), r);
  assert.notDeepEqual(stellen('anders', o, geo, frame).map(platz), r, 'another group is nudged differently');
  assert.equal(stellen('kurz', { reihe: { von: [0, 0], bis: [1, 0], abstand: 2 } }, geo, frame).length, 1);
});

test('scenes: a fuller scene keeps everyone where they stood; a figure not in use leaves no hole', () => {
  const o = { g: { court: Array.from({ length: 10 }, (_, i) => [i * 2, 20]) } }, cast = ['a', 'b', 'c'];
  const voll = besetzung({ name: 'v', besetzung: { g: { fuelle: 1, figuren: cast } } }, o, new Set(cast), geo, frame);
  const halb = besetzung({ name: 'h', besetzung: { g: { fuelle: 0.5, figuren: cast } } }, o, new Set(cast), geo, frame);
  assert.equal(voll.length, 10); assert.equal(halb.length, 5);
  assert.deepEqual(voll.slice(0, 5), halb, 'the half-full scene is the start of the full one');
  assert.equal(new Set(voll.map((f) => f.kennung)).size, 10); assert.equal(new Set(voll.map((f) => String(f.en))).size, 10);
  assert.deepEqual([...new Set(voll.map((f) => f.id))].sort(), cast);
  assert.ok(Math.max(...cast.map((c) => voll.filter((f) => f.id === c).length)) <= 4, 'dealt out in turn');
  const ohneB = besetzung({ name: 'v', besetzung: { g: { fuelle: 1, figuren: cast } } }, o, new Set(['a', 'c']), geo, frame);
  assert.equal(ohneB.length, 10); assert.ok(ohneB.every((f) => f.id !== 'b'));
  assert.deepEqual(besetzung({ name: 'n', besetzung: { g: { fuelle: 0, figuren: cast } } }, o, new Set(cast), geo, frame), []);
  assert.deepEqual(besetzung({ name: 'n', besetzung: { g: { figuren: ['x'] } } }, o, new Set(cast), geo, frame), [], 'nobody of the cast in use: nobody stands');
  assert.throws(() => besetzung({ name: 'n', besetzung: { fehlt: { figuren: cast } } }, o, new Set(cast), geo, frame), /no spot group "fehlt"/);
});

test('scenes at the Boni: nobody on the court, in a doorway or on top of another; everyone in colours of their own', () => {
  const zahl = {};
  for (const name of index.szenen) {
    const s = aufgeloest(name, szenen), auf = besetzung(s, orte, alle, geo, frame);
    zahl[name] = auf.length;
    const stehend = auf.filter((f) => !f.kartiert).map((f) => ({ ...f, ab: platz(f.en) }));
    for (const f of stehend) {
      const [a, b] = f.ab;
      assert.ok(Math.abs(a) > 13.2 || Math.abs(b) > 9.6, `${name}: ${f.id} at ${a.toFixed(1)}, ${b.toFixed(1)} stands outside the fence`);
      assert.ok(b > -9, `${name}: ${f.id} does not stand between the game camera and the court`);
      for (const [ta, tb] of PLATZ_EINGAENGE) assert.ok(!(Math.abs(a - ta) < PLATZTUER / 2 + 0.6 && Math.abs(b - tb) < 3 && Math.abs(b) > 9), `${name}: ${f.id} at ${a.toFixed(1)}, ${b.toFixed(1)} blocks the door at ${ta}, ${tb}`);
    }
    for (let i = 0; i < stehend.length; i++) for (let j = i + 1; j < stehend.length; j++) {
      const d = Math.hypot(stehend[i].ab[0] - stehend[j].ab[0], stehend[i].ab[1] - stehend[j].ab[1]);
      assert.ok(d >= 0.8, `${name}: ${stehend[i].id} and ${stehend[j].id} stand ${d.toFixed(2)} m apart`);
    }
    // the owner's rule: no figure twice
    for (const id of new Set(auf.map((f) => f.id))) {
      const a = manifest.assets.find((x) => x.id === id), meine = auf.filter((f) => f.id === id);
      assert.ok(a.varianten, `${id} has parts to recolour`);
      const kleider = varianten(a, meine.length, meine.map((f) => f.kennung));
      assert.equal(new Set(kleider.map((k) => JSON.stringify(k))).size, meine.length, `${name}: ${meine.length} × ${id}, each dressed differently`);
    }
  }
  assert.ok(zahl.leer < zahl.alltag && zahl.alltag < zahl.volksfest, `the Boni fills up: ${JSON.stringify(zahl)}`);
  assert.ok(zahl.volksfest >= 40 && zahl.volksfest <= 70, `a crowd the browser can carry: ${zahl.volksfest}`);
  // who watches on an ordinary day is still there at the fair, on the same spot, as the same figure
  const tag = besetzung(aufgeloest('alltag', szenen), orte, alle, geo, frame), fest = new Map(besetzung(aufgeloest('volksfest', szenen), orte, alle, geo, frame).map((f) => [f.kennung, f.id]));
  for (const f of tag) assert.equal(fest.get(f.kennung), f.id, `${f.id} on ${f.kennung} stays for the fair`);
  // the grandmothers sit on mapped benches and take the plain bench's place
  const omas = besetzung(aufgeloest('volksfest', szenen), orte, alle, geo, frame).filter((f) => f.gruppe === 'baenke');
  assert.ok(omas.length >= 4 && omas.every((f) => f.kartiert && f.ersetzt));
});

test('scenes: the crowd answers the match as the scene says', () => {
  const fest = aufgeloest('volksfest', szenen), leer = aufgeloest('leer', szenen);
  assert.equal(reaktion(fest, { type: 'goal', side: 'home' }).name, 'jubel'); assert.ok(reaktion(fest, { type: 'goal', side: 'home' }).dauer > 2000);
  assert.equal(reaktion(fest, { type: 'goal', side: 'away' }), null, 'no cheer for the other side');
  assert.equal(reaktion(fest, { type: 'save' }).name, 'kurzerJubel'); assert.equal(reaktion(fest, { type: 'final' }).name, 'jubel');
  assert.equal(reaktion(fest, { type: 'pass' }), null); assert.equal(reaktion(leer, { type: 'goal', side: 'home' }), null, 'an empty square is silent');
  assert.equal(reaktion({ reaktionen: { gegentor: 'jubel' } }, { type: 'goal', side: 'away' }).name, 'jubel', 'a story may turn the crowd around');
});

test('scenes: loaded as the world view loads them', async () => {
  const basis = new URL('../' + D, import.meta.url), d = await ladeSzenen(basis, async (u) => JSON.parse(fs.readFileSync(u, 'utf8')));
  assert.equal(d.standard, 'volksfest'); assert.deepEqual(Object.keys(d.szenen), index.szenen); assert.ok(d.orte['zaun.nord.vorn']);
});

test('scenes: decorations say only what their kind can say, inherit by name and stay out of the game camera and the doors', async () => {
  const { SCHMUCK_ARTEN, wimpel, ballons, schmuckAssets } = await import('../src/welt/schmuck.js');
  for (const name of index.szenen) {
    for (const [k, s] of Object.entries(szenen[name].schmuck ?? {})) {
      if (s === null) continue;
      assert.ok(SCHMUCK_ARTEN[s.art], `${name}, ${k}: unknown kind "${s.art}"`);
      for (const f of Object.keys(s)) assert.ok(SCHMUCK_ARTEN[s.art].includes(f), `${name}, ${k}: "${f}" is no key of a ${s.art}`);
      assert.ok(typeof s.wozu === 'string' && s.wozu.length > 10, `${name}, ${k}: says what it is for`);
      if (s.art === 'asset') assert.ok(manifest.assets.some((a) => a.id === s.asset), `${name}, ${k}: "${s.asset}" is in the art library`);
    }
    const s = aufgeloest(name, szenen), punkte = [];
    for (const [k, w] of Object.entries(s.schmuck)) {
      if (w.art === 'wimpelkette') punkte.push(...wimpel(w).faehnchen.map((p) => ({ k, ...p })));
      if (w.art === 'ballons') punkte.push(...ballons(w, k).map((p) => ({ k, ...p })), { k, court: w.court, hoehe: 1 });
    }
    for (const b of schmuckAssets(s.schmuck)) punkte.push({ k: b.kennung, court: b.court, hoehe: 3, stand: true });
    for (const { k, court: [a, b], hoehe, stand } of punkte) {
      assert.ok(b >= -9.01, `${name}, ${k}: nothing hangs between the game camera and the court (b = ${b.toFixed(2)})`);
      assert.ok(hoehe <= 4.2 || b > 9 || Math.abs(a) > 12.5, `${name}, ${k}: tall things only on the far side or behind the goals`);
      if (stand) assert.ok(Math.abs(a) > 13.5 || Math.abs(b) > 10, `${name}, ${k}: a stall stands outside the fence`);
      for (const [ta, tb] of PLATZ_EINGAENGE) assert.ok(!(Math.abs(a - ta) < PLATZTUER / 2 + 0.3 && Math.abs(b - tb) < 1.5 && hoehe < 2.2), `${name}, ${k}: keeps the door at ${ta}, ${tb} free`);
    }
  }
  assert.deepEqual(aufgeloest('alltag', szenen).schmuck, {}, 'an ordinary day has no decorations');
  assert.ok(Object.keys(aufgeloest('volksfest', szenen).schmuck).length >= 3, 'the fair is decorated');
  const t = { a: { titel: 'A', schmuck: { w: { art: 'wimpelkette', wozu: 'x', von: [0, 9], bis: [8, 9] }, b: { art: 'ballons', wozu: 'y', court: [0, 10] } } }, b: { erbt: 'a', schmuck: { b: null, c: { art: 'ballons', wozu: 'z', court: [1, 10] } } } };
  assert.deepEqual(Object.keys(aufgeloest('b', t).schmuck).sort(), ['c', 'w'], 'inherited by name, null takes one away');
  const w = wimpel({ art: 'wimpelkette', von: [-4, 9], bis: [4, 9], feld: 4, durchhang: 0.5, abstand: 0.5 });
  assert.equal(w.faehnchen.length, 17); assert.ok(Math.abs(Math.min(...w.faehnchen.map((f) => f.hoehe)) - 3.2) < 0.01, 'sags half a metre between posts');
  assert.deepEqual(ballons({ art: 'ballons', court: [0, 10] }, 'q'), ballons({ art: 'ballons', court: [0, 10] }, 'q'), 'the same every time');
});

test('scenes: a pigeon flies up and away from the figure and lands on its spot again', async () => {
  const { flucht } = await import('../src/welt/bibliothek.js');
  const taube = manifest.assets.find((a) => a.id === 'character.tiere.taube'), sc = taube.scheu;
  assert.ok(sc && sc.abstand > 1 && sc.sekunden > 1, 'pigeons are shy');
  assert.deepEqual(flucht(0, [1, 0], sc), [0, 0, 0]); assert.deepEqual(flucht(1, [1, 0], sc), [0, 0, 0]);
  const mitte = flucht(0.5, [0, 1], sc);
  assert.ok(Math.abs(mitte[1] - sc.weit) < 1e-9 && Math.abs(mitte[0]) < 1e-9 && mitte[2] === sc.hoehe, 'farthest and highest halfway, away from the figure');
  for (let s = 0.05; s < 1; s += 0.05) assert.ok(flucht(s, [1, 0], sc)[2] > 0, 'in the air the whole way');
});

test('calendar: fairy lights in Advent, pumpkins in October, nothing in between; a scene\'s own decoration wins', async () => {
  const { kalenderSchmuck, tagImJahr } = await import('../src/welt/szene.js');
  const { SCHMUCK_ARTEN, LICHTFARBE, wimpel, mitStandard, schmuckAssets } = await import('../src/welt/schmuck.js');
  const { LEUCHT_FARBE } = await import('../src/intro/environment.js');
  const fs2 = await import('node:fs');
  const lies = (rel) => JSON.parse(fs2.readFileSync(new URL('../' + rel, import.meta.url), 'utf8'));
  const kalender = lies('locations/boni/szenen/kalender.json'), manifest = lies('assets/manifest.json');
  assert.equal(tagImJahr('01-01'), 1); assert.equal(tagImJahr('12-31'), 365); assert.equal(tagImJahr('03-01'), 60);
  const am = (mmtt) => Object.keys(kalenderSchmuck(kalender, tagImJahr(mmtt)));
  assert.ok(am('12-06').some((k) => k.startsWith('lichter.')), 'St Nicholas: lights');
  assert.ok(am('11-27').length && am('01-06').length && am('12-31').length && am('01-01').length, 'from the first day to the last, over New Year');
  assert.deepEqual(am('01-07'), []); assert.deepEqual(am('11-26'), []); assert.deepEqual(am('07-15'), []);
  assert.ok(am('10-31').every((k) => k.startsWith('kuerbis.')) && am('10-31').length >= 2, 'Halloween: pumpkins');
  assert.deepEqual(am('10-14'), []); assert.deepEqual(am('11-03'), []);
  assert.deepEqual(Object.keys(kalenderSchmuck(null, 100)), []); assert.deepEqual(Object.keys(kalenderSchmuck({ zeiten: [] }, 100)), []);
  // day numbers past the year's end wrap round
  assert.deepEqual(Object.keys(kalenderSchmuck(kalender, 365 + tagImJahr('12-06'))), am('12-06'));
  // every piece is written like a scene's decoration, and its assets are in the library
  for (const z of kalender.zeiten) {
    assert.match(z.von, /^\d\d-\d\d$/); assert.match(z.bis, /^\d\d-\d\d$/); assert.ok(z.name);
    for (const [k, s] of Object.entries(z.schmuck)) {
      assert.ok(SCHMUCK_ARTEN[s.art], `${z.name}, ${k}: unknown kind "${s.art}"`);
      for (const f of Object.keys(s)) assert.ok(SCHMUCK_ARTEN[s.art].includes(f), `${z.name}, ${k}: "${f}" is no key of a ${s.art}`);
    }
    for (const b of schmuckAssets(z.schmuck)) assert.ok(manifest.assets.some((a) => a.id === b.id), `${b.id} is in the library`);
  }
  // fairy lights: bulbs along the fence above head height, in exactly the colour the night keeps bright
  const kette = wimpel(kalender.zeiten[0].schmuck['lichter.nord']);
  assert.ok(kette.faehnchen.length > 30 && kette.faehnchen.every((f) => f.hoehe > 2.8 && f.hoehe <= 3.31 && f.farbe === LICHTFARBE));
  const rgb = [1, 3, 5].map((i) => parseInt(LICHTFARBE.slice(i, i + 2), 16) / 255);
  assert.ok(Math.hypot(...rgb.map((v, i) => v - LEUCHT_FARBE[i])) < 0.01, 'the bulb is the key colour of what shines');
  assert.equal(mitStandard({ art: 'lichterkette' }).abstand, 0.6);
  // the scene over the calendar: the same name is the scene's
  const gemischt = { ...kalenderSchmuck(kalender, tagImJahr('12-06')), ...{ 'lichter.nord': { art: 'wimpelkette', wozu: 'x', von: [0, 9], bis: [8, 9] } } };
  assert.equal(gemischt['lichter.nord'].art, 'wimpelkette'); assert.equal(gemischt['lichter.west'].art, 'lichterkette');
});
