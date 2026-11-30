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
