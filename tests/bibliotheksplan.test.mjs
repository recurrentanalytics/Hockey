// The art library's plan, shared by both worlds (src/welt/bibliothek.js, bibliotheksPlan): who stands where.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bibliotheksPlan, fahrbahnen, vomFahrdamm } from '../src/welt/bibliothek.js';

const lies = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const geoDatei = (n) => lies(`locations/boni/geo/${n}`);
const frame = geoDatei('rahmen.json'), manifest = lies('assets/manifest.json');
const geo = { baeume: geoDatei('baeume.geojson'), ausstattung: geoDatei('ausstattung.geojson'), einfriedungen: geoDatei('einfriedungen.geojson'), wege: geoDatei('wege.geojson'), platz: geoDatei('platz.geojson') };
const skip = (a) => a.place?.layer === 'baeume' || a.id === 'character.skater.stride';

test('the plan puts up the approved things of the quarter, not the trees and not the player', () => {
  const plan = bibliotheksPlan({ manifest, geo, frame, preview: false, skip });
  const ids = plan.map((p) => p.asset.id);
  for (const id of ['prop.bench', 'prop.street-lamp', 'prop.waste-basket']) assert.ok(ids.includes(id), id);
  assert.ok(!plan.some((p) => p.asset.place?.layer === 'baeume'), 'no trees (they have a system of their own)');
  assert.ok(!ids.includes('character.skater.stride'), 'not the player');
  for (const p of plan) { assert.equal(p.kleider.length, p.orte.length, `${p.asset.id}: a dress (or none) for every one`); for (const o of p.orte) assert.ok(Number.isFinite(o.en[0]) && Number.isFinite(o.en[1])); }
  assert.ok(plan.find((p) => p.asset.id === 'prop.street-lamp').orte.length > 40, 'the street lamps along the streets');
});

test('a mapped thing is moved off the carriageway (the world rule), and a figure of the scene comes as cast', () => {
  const nutzung = geoDatei('nutzung.geojson'), fahrdamm = fahrbahnen(nutzung);
  const gebaeude = geoDatei('gebaeude.geojson'), hausRinge = gebaeude.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []).map((v) => v[0]));
  const stelle = (en) => vomFahrdamm(en, fahrdamm, hausRinge);
  const roh = bibliotheksPlan({ manifest, geo, frame, preview: false, skip }), gestellt = bibliotheksPlan({ manifest, geo, frame, preview: false, skip, stelle });
  const lampen = (p) => p.find((x) => x.asset.id === 'prop.street-lamp').orte.map((o) => o.en.join());
  assert.notDeepEqual(lampen(gestellt), lampen(roh), 'some lamps moved behind the kerb');
  const figur = manifest.assets.find((a) => a.approved && a.id.startsWith('character.zuschauer'));
  const mit = bibliotheksPlan({ manifest, geo, frame, preview: false, skip, auftritt: [{ id: figur.id, en: frame.ursprung_utm32, kennung: 'x', kartiert: false }] });
  const zu = mit.find((p) => p.asset.id === figur.id);
  assert.ok(zu && zu.orte.some((o) => o.figur && o.kennung === 'x'), 'the cast figure stands where the scene says');
});
