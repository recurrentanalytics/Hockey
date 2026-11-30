// The world's music (src/drei/musik3.js): what colour the music has where, and the match's hits as its events.
import test from 'node:test';
import assert from 'node:assert/strict';
import { geschichtsFarbe, musikZiel, spielKlang } from '../src/drei/musik3.js';
import { neueWelt } from '../src/rpg/welt.js';

test('the story colours the music step by step as the world wakes', () => {
  const w = neueWelt();
  assert.equal(geschichtsFarbe(null), 0);
  assert.equal(geschichtsFarbe(w), 0, 'grey at the start: the music box behind snow');
  const schritte = [
    { ...w, entdeckt: ['roter_puck'] },
    { ...w, entdeckt: ['roter_puck'], getaut: [{ id: 'mittelkreis', mitte: [0, 0], radius: 3 }] },
    { ...w, entdeckt: ['roter_puck'], getaut: [{ id: 'mittelkreis', mitte: [0, 0], radius: 3 }], geborgen: ['roter_puck'] },
    { ...w, entdeckt: ['roter_puck'], getaut: [{ id: 'mittelkreis', mitte: [0, 0], radius: 3 }], geborgen: ['roter_puck'], kapitel: 1 },
  ].map(geschichtsFarbe);
  for (let i = 1; i < schritte.length; i++) assert.ok(schritte[i] > schritte[i - 1], `step ${i} brighter`);
  assert.ok(schritte.at(-1) < 0.7, 'not yet the full orchestra: that is for the city to earn');
});

test('the situation sets the music: grey in the approach and on the title, the orchestra in a match, the storm in the story', () => {
  assert.deepEqual(musikZiel('anflug'), { farbe: 0, sturm: 0 });
  assert.deepEqual(musikZiel('titel', { daten: { kapitel: 1 }, sturm: 1 }), { farbe: 0, sturm: 0 }, 'the title stays grey');
  assert.ok(musikZiel('spiel').farbe >= 0.85);
  const sturm = musikZiel('welt', { daten: neueWelt(), sturm: 0.8 });
  assert.equal(sturm.farbe, 0); assert.equal(sturm.sturm, 0.8);
  assert.equal(musikZiel('welt', { daten: neueWelt(), sturm: 3 }).sturm, 1, 'clamped');
  assert.ok(musikZiel('welt').farbe > 0.3, 'the free world is awake');
});

test('the match\'s events become the sound system\'s, others stay silent', () => {
  assert.deepEqual(spielKlang('shot', { staerke: 0.7 }), ['schuss', 0.7]);
  assert.deepEqual(spielKlang('goal'), ['tor', 1]);
  assert.deepEqual(spielKlang('boards', { staerke: 4 }), ['bande', 1]);
  for (const t of ['pass', 'post', 'save']) assert.ok(spielKlang(t));
  assert.equal(spielKlang('whistle'), null);
});

import { musikLage, folgeMix, padGedrueckt, NACHFUEHREN } from '../src/drei/musik3.js';

test('the situation names the listening picture: approach = intro, title = menu, match = none, story = what it says', () => {
  assert.equal(musikLage('anflug').station, 'intro'); assert.equal(musikLage('titel', { station: 'ende' }).station, 'menue');
  assert.equal(musikLage('spiel', { station: 'ende' }).station, null);
  assert.equal(musikLage('welt').station, null, 'free world: calm default');
  assert.deepEqual(musikLage('welt', { daten: neueWelt(), sturm: 0.5 }), { station: null, stille: false, naehe: null, sturm: 0.5 }, 'today\'s { daten, sturm }');
  assert.deepEqual(musikLage('welt', { station: 'stille', stille: true, naehe: 0.2, nonsense: 1 }), { station: 'stille', stille: true, naehe: 0.2, sturm: 0 });
});

test('the mix follows smoothly, the silence quickly', () => {
  const a = { spieluhr: 1, rest: 1, herz: 1, wind: 0 }, z = { spieluhr: 0, rest: 0, herz: 0, wind: 0, gestimmt: false };
  const langsam = folgeMix(a, z, 0.1, NACHFUEHREN.lage), schnell = folgeMix(a, z, 0.1, NACHFUEHREN.stille);
  assert.ok(langsam.spieluhr > 0.9 && schnell.spieluhr < langsam.spieluhr);
  assert.equal(folgeMix(null, z, 0.1, 1).spieluhr, 0, 'first frame: at the target');
});

test('a gamepad press is seen (P2), idle pads and none are not', () => {
  assert.equal(padGedrueckt(null), false); assert.equal(padGedrueckt([null, { buttons: [{ pressed: false, value: 0 }] }]), false);
  assert.equal(padGedrueckt([null, { buttons: [{ pressed: false, value: 0 }, { pressed: true, value: 1 }] }]), true);
  assert.equal(padGedrueckt([{ buttons: [{ pressed: false, value: 0.9 }] }]), true, 'analog trigger');
});
