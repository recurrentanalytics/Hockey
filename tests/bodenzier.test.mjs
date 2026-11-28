// The small things on the ground, placed by rule, and the ground in the weather (src/welt/bodenzier.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bodenplan } from '../src/welt/boden.js';
import { kleinteile, laubAmBoden, bodenZustand, streuung, innen, entlang } from '../src/welt/bodenzier.js';
import { PLATZ_EINGAENGE } from '../src/welt/hindernisse.js';

const json = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8')), G = 'locations/boni/geo/';
const regeln = json('assets/welt/boden/boden.json'), frame = json(G + 'rahmen.json');
const geo = Object.fromEntries(['nutzung', 'flaechen', 'wege', 'platz', 'ausstattung', 'baeume'].map((n) => [n, json(G + n + '.geojson')]));
const plan = bodenplan(geo, regeln);
const baeume = geo.baeume.features.filter((f) => f.geometry.type === 'Point').map((f) => ({ id: f.properties.osm, en: f.geometry.coordinates, stamm: 0.3, krone: 4 }));
const k = kleinteile({ plan, ...geo, baeume, frame, tueren: PLATZ_EINGAENGE }, regeln.kleinteile);
const [e0, n0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
const platz = ([e, n]) => [(e - e0) * A[0] + (n - n0) * A[1], (e - e0) * B[0] + (n - n0) * B[1]];
const inFahrbahn = (p) => plan.fahrbahn.some((v) => innen(p, v));

test('ground details: every kind is there, from the data alone, the same every time', () => {
  for (const art of ['gullys', 'scheiben', 'absenkungen', 'buchten', 'kreide', 'pfuetzen', 'lampen']) assert.ok(k[art].length > 0, `${art}: some placed`);
  assert.deepEqual(kleinteile({ plan, ...geo, baeume, frame, tueren: PLATZ_EINGAENGE }, regeln.kleinteile), k);
  assert.equal(k.kreide.length, regeln.kleinteile.kreide.anzahl);
});

test('ground details: gullies lie in the gutter, tree pits only round trees on paving, bays on the street', () => {
  for (const g of k.gullys) assert.ok(inFahrbahn(g.p), `gully at ${g.p} lies on the carriageway`);
  for (const b of k.buchten) assert.ok(inFahrbahn([b.p[0] + b.n[0] * 0.5, b.p[1] + b.n[1] * 0.5]), 'a bay opens to the street');
  for (const s of k.scheiben) assert.ok(baeume.some((t) => t.en === s.p), 'a tree pit belongs to a tree');
  const aufRasen = baeume.filter((t) => !k.scheiben.some((s) => s.p === t.en));
  assert.ok(aufRasen.length > 0, 'trees on lawn or sand get no pit');
  for (const g of k.gullys) for (const a of k.absenkungen) assert.ok(Math.hypot(g.p[0] - a.p[0], g.p[1] - a.p[1]) > a.breite / 2 + 0.6, 'no gully in a lowered kerb');
});

test('ground details: a lowered kerb where a footpath meets the street', () => {
  const fusswege = k.absenkungen.filter((a) => a.art === 'fussweg');
  assert.ok(fusswege.length >= 5);
  for (const a of k.absenkungen) {
    assert.ok(Math.abs(a.t[0] * a.n[0] + a.t[1] * a.n[1]) < 1e-6, 'its normal stands across the kerb');
    assert.ok(inFahrbahn([a.p[0] + a.n[0] * 0.6, a.p[1] + a.n[1] * 0.6]), 'its normal points into the street');
  }
});

test('ground details: chalk on the square, never on the court, in a doorway or under a trunk', () => {
  const kr = regeln.kleinteile.kreide;
  for (const c of k.kreide) {
    const [a, b] = platz(c.p), vomZaun = Math.hypot(Math.max(0, Math.abs(a) - 12.6), Math.max(0, Math.abs(b) - 9));
    assert.ok(vomZaun >= kr.weit[0] - 0.01 && vomZaun <= kr.weit[1] + 0.01, `${c.motiv}: ${vomZaun.toFixed(1)} m from the fence`);
    for (const [ta, tb] of PLATZ_EINGAENGE) assert.ok(Math.hypot(a - ta, b - tb) >= 3, `${c.motiv}: away from the door at ${ta}, ${tb}`);
    for (const t of baeume) assert.ok(Math.hypot(t.en[0] - c.p[0], t.en[1] - c.p[1]) >= 1.8, `${c.motiv}: not under a trunk`);
    assert.ok(kr.farben.includes(c.farbe) && kr.motive.includes(c.motiv));
  }
  for (let i = 0; i < k.kreide.length; i++) for (let j = i + 1; j < k.kreide.length; j++) assert.ok(Math.hypot(k.kreide[i].p[0] - k.kreide[j].p[0], k.kreide[i].p[1] - k.kreide[j].p[1]) >= kr.abstand);
  assert.equal(new Set(k.kreide.map((c) => c.motiv)).size, k.kreide.length, 'each drawing a different one');
  for (const p of k.pfuetzen) { const [a, b] = platz(p.p); assert.ok(Math.abs(a) > 12.6 || Math.abs(b) > 9, 'no puddle on the court: it keeps its own floor'); }
});

test('ground in the weather and the year: wet in rain, white in snow, leaves from October', () => {
  assert.equal(laubAmBoden(172), 0, 'midsummer: no leaves');
  assert.ok(laubAmBoden(300) > 0.8 && laubAmBoden(320) > 0.95, 'late October, November: a carpet');
  assert.ok(laubAmBoden(360) < 0.5 && laubAmBoden(60) === 0, 'swept by the new year');
  assert.deepEqual(bodenZustand({ wet: 1, snow: 0, season: { tag: 172 } }), { nass: 1, schnee: 0, laub: 0, nacht: 0 });
  assert.deepEqual(bodenZustand({ wet: 0.3, snow: 0.85, season: { tag: 20 } }), { nass: 0, schnee: 1, laub: 0, nacht: 0 }, 'snow lies over everything');
  assert.deepEqual(bodenZustand({ wet: 0, snow: 0, season: { tag: 310 } }), { nass: 0, schnee: 0, laub: 1, nacht: 0 });
  assert.equal(bodenZustand({ day: 0 }).nacht, 1, 'night: the lamps light the ground'); assert.equal(bodenZustand({ day: 0.3 }).nacht, 0.5, 'dusk: a little');
  assert.deepEqual(bodenZustand(undefined), { nass: 0, schnee: 0, laub: 0, nacht: 0 });
});

test('ground details: the mixed randomness spreads keys that differ only in the middle', () => {
  const w = Array.from({ length: 2000 }, (_, i) => streuung(`baum|${i}|d`)), mittel = w.reduce((s, x) => s + x, 0) / w.length;
  assert.ok(Math.abs(mittel - 0.5) < 0.03, `mean ${mittel.toFixed(3)}`);
  for (let f = 0; f < 10; f++) { const n = w.filter((x) => x >= f / 10 && x < (f + 1) / 10).length; assert.ok(n > 150 && n < 250, `decile ${f}: ${n}`); }
  assert.deepEqual(entlang([[0, 0], [10, 0]], 4, 1).map((q) => q.p[0]), [1, 5, 9]);
});
