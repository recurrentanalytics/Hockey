// Moving cars: streets, the pass of a day, where a car is at any second; and how many are out (src/welt/verkehr.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { strassen, fahrten, wo, auf, draussen, scheinwerfer, SCHEINWERFER } from '../src/welt/verkehr.js';
import { visuals, wolkenschatten, WOLKENSCHATTEN, LEUCHT_FARBE, FERNSEH_FARBE } from '../src/intro/environment.js';
import { aufgeloest } from '../src/welt/szene.js';

const json = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const regeln = json('assets/welt/verkehr.json'), frame = json('locations/boni/geo/rahmen.json'), netz = strassen(json('locations/boni/geo/wege.geojson'), regeln);
const mitte = frame.ursprung_utm32;
const mitteAbstand = (l, p) => Math.min(...l.slice(1).map((b, i) => { const a = l[i], v = [b[0] - a[0], b[1] - a[1]], l2 = v[0] ** 2 + v[1] ** 2, u = Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / l2)); return Math.hypot(p[0] - a[0] - v[0] * u, p[1] - a[1] - v[1] * u); }));

test('traffic: streets to drive, cars of a day, the same day the same cars, near the square more often', () => {
  assert.ok(netz.length > 10 && netz.every((s) => s.laenge >= regeln.mindest));
  const a = fahrten(8, 200, netz, regeln, mitte);
  assert.deepEqual(fahrten(8, 200, netz, regeln, mitte), a); assert.notDeepEqual(fahrten(8, 201, netz, regeln, mitte), a);
  for (const f of a) { assert.ok(Object.keys(regeln.typen).includes(f.typ) && regeln.farben.includes(f.farbe)); assert.ok(f.tempo > 2 && f.tempo < 6, 'slowly'); }
  // over many days, streets near the square carry more cars than their length alone would give
  const d = (s) => { const m = auf(s.punkte, s.laenge / 2).p; return Math.hypot(m[0] - mitte[0], m[1] - mitte[1]); };
  let nah = 0, alle = 0;
  for (let tag = 0; tag < 60; tag++) for (const f of fahrten(6, tag, netz, regeln, mitte)) { alle++; if (d(netz[f.strasse]) < 150) nah++; }
  const anteilLaenge = netz.filter((s) => d(s) < 150).reduce((x, s) => x + s.laenge, 0) / netz.reduce((x, s) => x + s.laenge, 0);
  assert.ok(nah / alle > anteilLaenge, `near the square: ${(nah / alle).toFixed(2)} of the cars, ${anteilLaenge.toFixed(2)} of the street length`);
});

test('traffic: a car drives its lane at its pace, waits out of sight, comes back the other way', () => {
  for (const f of fahrten(6, 120, netz, regeln, mitte)) {
    const s = netz[f.strasse];
    let vorher = null, weg = 0, richtungen = new Set(); const abstaende = [];
    for (let t = 0; t < 2 * (s.laenge / f.tempo + f.pause) + 5; t += 1) {
      const l = wo(f, netz, t, regeln);
      if (!l) { weg++; vorher = null; continue; }
      if (vorher) { assert.ok(Math.hypot(l.p[0] - vorher.p[0], l.p[1] - vorher.p[1]) <= f.tempo * 1.05 + 0.05, 'no jumps while driving'); assert.ok((l.p[0] - vorher.p[0]) * vorher.achse[0] + (l.p[1] - vorher.p[1]) * vorher.achse[1] > 0, 'nose first, never backwards'); }
      richtungen.add(`${Math.sign(Math.round(l.achse[0] * 10))}|${Math.sign(Math.round(l.achse[1] * 10))}`);
      abstaende.push(mitteAbstand(s.punkte, l.p));
      vorher = l;
    }
    assert.ok(weg > 0, 'away for a while'); assert.ok(richtungen.size >= 2, 'there and back');
    const schnitt = abstaende.reduce((x, y) => x + y, 0) / abstaende.length;
    assert.ok(Math.abs(schnitt - regeln.spur) < 0.4, `on its lane: ${schnitt.toFixed(2)} m from the middle of the street`);
  }
});

test('traffic and passers-by: the scene says how many, fewer at night and in bad weather', () => {
  const D = 'locations/boni/szenen/', index = json(D + 'index.json'), szenen = Object.fromEntries(index.szenen.map((n) => [n, json(D + n + '.json')]));
  for (const n of index.szenen) assert.ok(Number.isInteger(aufgeloest(n, szenen).fahrzeuge.fahrend));
  assert.equal(draussen({ day: 1 }, 'sun'), 1);
  assert.ok(draussen({ day: 0 }, 'sun') <= 0.25, 'at night few');
  assert.ok(draussen({ day: 1 }, 'rain') < draussen({ day: 1 }, 'clouds'), 'rain keeps people in');
  assert.ok(draussen({ day: 0 }, 'rain') >= 0.25, 'never nobody');
});

test('traffic: the ice-cream van comes on warm summer afternoons and drives the street by the square', async () => {
  const { eiswagenDa, eiswagenFahrt } = await import('../src/welt/verkehr.js');
  const warm = { stunde: 15.5, monat: 6, look: 'sun', temp: 24 };
  assert.ok(eiswagenDa(warm, regeln));
  assert.ok(!eiswagenDa({ ...warm, monat: 11 }, regeln), 'not in December');
  assert.ok(!eiswagenDa({ ...warm, stunde: 10 }, regeln), 'not in the morning');
  assert.ok(!eiswagenDa({ ...warm, look: 'rain' }, regeln), 'not in the rain');
  assert.ok(!eiswagenDa({ ...warm, temp: 12 }, regeln), 'not when it is cool');
  const e = eiswagenFahrt(netz, mitte, regeln), d = (s) => { const m = auf(s.punkte, s.laenge / 2).p; return Math.hypot(m[0] - mitte[0], m[1] - mitte[1]); };
  assert.ok(e.eiswagen && e.typ === 'liefer' && e.tempo < regeln.tempo, 'a slow van');
  assert.ok(netz.every((s) => d(netz[e.strasse]) <= d(s)), 'on the street nearest the square');
  assert.ok([...Array(400).keys()].some((t) => wo(e, netz, t, regeln)), 'it drives');
});

test('light, second round: headlights fall on the road ahead of the nearest cars; cloud shadows only where the sun shines', () => {
  const autos = [{ name: 'a', p: [100, 0], achse: [1, 0], faehrt: true }, { name: 'b', p: [10, 0], achse: [0, 1], faehrt: true }, { name: 'c', p: [300, 0], achse: [-1, 0], faehrt: true }, { name: 'd', p: [20, 5], achse: [1, 0], faehrt: true }];
  const l = scheinwerfer(autos, [0, 0]);
  assert.equal(l.length, SCHEINWERFER.hoechstens, 'the street lamps keep their places');
  assert.deepEqual(l[0].p, [10, SCHEINWERFER.vor], 'the nearest car first, its light ahead of it');
  assert.deepEqual(l.map((x) => x.weite), Array(l.length).fill(SCHEINWERFER.weite));
  assert.ok(!l.some((x) => x.p[0] < 300 && x.p[0] > 290), 'the farthest car is left out');
  assert.deepEqual(scheinwerfer([]), []);
  assert.equal(scheinwerfer(autos.slice(0, 1))[0].p[0], 100 + SCHEINWERFER.vor);
  // cloud shadows: on sunny and fair days by the direct light, none under a grey sky, in rain or at night
  const mittag = new Date(Date.UTC(2026, 6, 15, 11)), nacht = new Date(Date.UTC(2026, 6, 15, 23));
  const an = (look, d) => wolkenschatten(look, visuals(look, d).sunlit);
  assert.ok(an('sun', mittag) > 0.2 && an('partly', mittag) > 0.1 && an('partly', mittag) < an('sun', mittag));
  for (const look of ['clouds', 'rain', 'snow', 'fog']) assert.equal(an(look, mittag), 0, look);
  assert.equal(an('sun', nacht), 0);
  assert.ok(WOLKENSCHATTEN.decke.partly < WOLKENSCHATTEN.decke.sun, 'a fair day has more cloud than a sunny one');
  assert.ok(WOLKENSCHATTEN.staerke < 0.35, 'a shade, not a blackout');
  // rain makes the ground mirror the lamps
  assert.equal(visuals('rain', nacht).wet, 1); assert.equal(visuals('sun', nacht).wet, 0);
  // the television's blue is told apart from the lamp light by the colour grade
  assert.ok(Math.hypot(...LEUCHT_FARBE.map((v, i) => v - FERNSEH_FARBE[i])) > 0.3);
});
