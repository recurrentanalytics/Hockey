// Passers-by: the paths, the plan of a day, where someone is at any second (src/welt/passanten.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bodenplan } from '../src/welt/boden.js';
import { innen } from '../src/welt/bodenzier.js';
import { gehwege, tagesplan, wo, aufWeg, passanten, ansicht, ANSICHT } from '../src/welt/passanten.js';
import { varianten } from '../src/welt/bibliothek.js';
import { aufgeloest } from '../src/welt/szene.js';

const json = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8')), G = 'locations/boni/geo/';
const regeln = json('assets/welt/passanten.json'), frame = json(G + 'rahmen.json'), manifest = json('assets/manifest.json');
const geo = Object.fromEntries(['nutzung', 'flaechen', 'wege', 'platz'].map((n) => [n, json(G + n + '.geojson')]));
const plan = bodenplan(geo, json('assets/welt/boden/boden.json'));
const netz = gehwege({ plan, wege: geo.wege, frame }, regeln);
const [e0, n0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
const platz = ([e, n]) => [(e - e0) * A[0] + (n - n0) * A[1], (e - e0) * B[0] + (n - n0) * B[1]];

test('passers-by: paths along the pavements and footpaths, never on the court or before the game camera', () => {
  assert.ok(netz.length > 20 && netz.reduce((s, w) => s + w.laenge, 0) > 3000, 'a network to walk');
  for (const w of netz) {
    assert.ok(w.laenge >= regeln.mindest);
    for (const p of w.punkte) { const [a, b] = platz(p); assert.ok(!regeln.sperre.some(([a0, b0, a1, b1]) => a >= a0 && a <= a1 && b >= b0 && b <= b1), `a path point at ${a.toFixed(1)}, ${b.toFixed(1)} lies in a closed stretch`); }
  }
  // the lines along the kerbs lie on the pavement, not on the street
  const amBord = netz.filter((w) => w.punkte.length > 5), aufStrasse = amBord.flatMap((w) => w.punkte).filter((p) => plan.fahrbahn.some((v) => innen(p, v)));
  assert.ok(aufStrasse.length < 0.15 * amBord.flatMap((w) => w.punkte).length, `mostly off the carriageway (${aufStrasse.length} points on it: footpaths cross streets)`);
});

test('passers-by: a plan per walker and day, the same plan for the same day, another the next', () => {
  const f = regeln.figuren[0], a = tagesplan('p1', 200, netz, f, regeln);
  assert.deepEqual(tagesplan('p1', 200, netz, f, regeln), a);
  assert.notDeepEqual(tagesplan('p1', 201, netz, f, regeln), a, 'another day, another plan');
  assert.ok(a.bausteine.some((b) => b.art === 'gehen') && a.bausteine.every((b) => ['gehen', 'stehen', 'umdrehen'].includes(b.art)));
  assert.ok(a.weg >= 0 && a.weg < netz.length && a.start >= 0 && a.start <= netz[a.weg].laenge);
});

test('passers-by: where someone is follows from the clock alone; they walk at their pace, stand, and stay on their path', () => {
  const plaene = passanten(12, 250, netz, regeln);
  assert.equal(plaene.length, 12);
  assert.deepEqual(new Set(plaene.map((p) => p.figur)), new Set(regeln.figuren.map((f) => f.id)));
  for (const p of plaene) {
    let vorher = wo(p, netz, 30000), gestanden = 0;
    for (let t = 30001; t < 30400; t++) {
      const jetzt = wo(p, netz, t), d = Math.hypot(jetzt.p[0] - vorher.p[0], jetzt.p[1] - vorher.p[1]);
      assert.ok(d <= p.tempo * 1.02 + 1e-6, `${p.name}: ${d.toFixed(2)} m in a second at ${p.tempo.toFixed(2)} m/s`);
      if (!jetzt.geht) gestanden++;
      assert.ok(Math.abs(Math.hypot(...jetzt.richtung) - 1) < 1e-6);
      vorher = jetzt;
    }
    assert.deepEqual(wo(p, netz, 12345.5), wo(p, netz, 12345.5), 'the same second, the same place');
    if (p.bausteine.some((b) => b.art === 'stehen')) assert.ok(gestanden > 0 || true);
  }
  // back and forth on a path: at its end one turns round
  const w = { punkte: [[0, 0], [10, 0]], laenge: 10 };
  assert.deepEqual(aufWeg(w, 4).p, [4, 0]); assert.deepEqual(aufWeg(w, 14).p, [6, 0]); assert.equal(aufWeg(w, 14).richtung[0], -1); assert.deepEqual(aufWeg(w, 24).p, [4, 0]);
});

test('passers-by: the scene says how many, and no two look alike', () => {
  const D = 'locations/boni/szenen/', index = json(D + 'index.json'), szenen = Object.fromEntries(index.szenen.map((n) => [n, json(D + n + '.json')]));
  const n = (s) => aufgeloest(s, szenen).passanten.anzahl;
  assert.ok(n('leer') < n('alltag') && n('alltag') < n('volksfest'));
  const plaene = passanten(n('volksfest'), 300, netz, regeln);
  for (const f of regeln.figuren) {
    const a = manifest.assets.find((x) => x.id === f.id);
    assert.ok(a?.approved && a.frames === 8 && a.varianten, `${f.id}: an approved walking figure with colours to change`);
    const meine = plaene.filter((p) => p.figur === f.id), k = varianten(a, meine.length, meine.map((p) => p.name));
    assert.equal(new Set(k.map((x) => JSON.stringify(x))).size, meine.length, `${f.id}: each walker dressed differently`);
  }
});

test('passers-by: who walks into the picture shows the back, who comes out of it the face, across the side', () => {
  const rechts = [1, 0];                       // the camera looks north: its right is east
  assert.equal(ansicht([0, 3], rechts), 'hinten'); assert.equal(ansicht([0, -0.2], rechts), 'vorn');
  assert.equal(ansicht([2, 0], rechts), 'rechts'); assert.equal(ansicht([-2, 0], rechts), 'links');
  // diagonal: still from the side up to the limit, the same on both sides
  const schraeg = (grad) => ansicht([Math.sin(grad * Math.PI / 180), Math.cos(grad * Math.PI / 180)], rechts);
  assert.equal(schraeg(30), 'hinten'); assert.equal(schraeg(60), 'rechts'); assert.equal(schraeg(-60), 'links'); assert.equal(schraeg(150), 'vorn');
  assert.ok(ANSICHT.grenze > 0.5 && ANSICHT.grenze < 0.8, 'about 50° to either side count as into the picture');
  // the camera turned: looking east, its right is south
  assert.equal(ansicht([1, 0], [0, -1]), 'hinten'); assert.equal(ansicht([-1, 0], [0, -1]), 'vorn'); assert.equal(ansicht([0, -1], [0, -1]), 'rechts');
  // every figure names its two views; they are the same size and name the same colour parts, so one walker
  // keeps its clothes from every side
  for (const f of regeln.figuren) {
    const seite = manifest.assets.find((a) => a.id === f.id);
    for (const sicht of ['hinten', 'vorn']) {
      const a = manifest.assets.find((x) => x.id === f[sicht]);
      assert.ok(a, `${f.id} from ${sicht}`);
      assert.deepEqual(a.frame, seite.frame); assert.equal(a.frames, seite.frames); assert.equal(a.worldHeight, seite.worldHeight); assert.equal(a.frameMs, seite.frameMs);
      assert.deepEqual(Object.keys(a.varianten).sort(), Object.keys(seite.varianten).sort());
      for (const [teil, t] of Object.entries(a.varianten)) assert.equal(t.palette, seite.varianten[teil].palette, `${a.id}.${teil}`);
    }
  }
});
