// Where the art library's sprites stand (src/welt/bibliothek.js): on their mapped points, but never on a carriageway.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fahrbahnen, vomFahrdamm, spots, usable } from '../src/welt/bibliothek.js';

const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

test('sprites: a point on a carriageway moves behind the nearest kerb; off it, it stays as mapped', () => {
  const strasse = [[[0, 0], [100, 0], [100, 8], [0, 8]]]; // a street 8 m wide, running east
  const mitte = [50, 3], neben = [50, 12];
  assert.equal(vomFahrdamm(neben, [strasse]), neben, 'on the pavement: the mapped point itself');
  assert.deepEqual(vomFahrdamm(mitte, [strasse]), [50, -0.7], 'from the carriageway to 0.7 m behind the nearer kerb');
  assert.deepEqual(vomFahrdamm([50, 5], [strasse]), [50, 8.7], 'the other kerb when that is nearer');
  // a house stands right behind the nearer kerb: the other side of the street
  const haus = [[40, -6], [60, -6], [60, -0.2], [40, -0.2]];
  assert.deepEqual(vomFahrdamm(mitte, [strasse], [haus]), [50, 8.7]);
  // houses behind both kerbs and no free spot within reach: left out
  const drueben = [[40, 8.2], [60, 8.2], [60, 14], [40, 14]];
  assert.equal(vomFahrdamm(mitte, [strasse], [haus, drueben], 0.7, 6), null);
  // a crossing: two carriageways side by side; the shared edge is no kerb
  const quer = [[[100, 0], [108, 0], [108, 8], [100, 8]]];
  const p = vomFahrdamm([99, 4], [strasse, quer]);
  assert.ok(p && (p[1] < 0 || p[1] > 8), `off both carriageways (${p})`);
  // an island in the street is ground like any other
  const mitInsel = [[[0, 0], [100, 0], [100, 8], [0, 8]], [[48, 3], [52, 3], [52, 5], [48, 5]]];
  assert.deepEqual(vomFahrdamm([50, 4], [mitInsel]), [50, 4], 'a point on the island stays');
});

test('sprites: in the real quarter nothing of the library stands on a carriageway or in a house', () => {
  const geo = { ausstattung: json('locations/boni/geo/ausstattung.geojson') }, frame = json('locations/boni/geo/rahmen.json');
  const bahn = fahrbahnen(json('locations/boni/geo/nutzung.geojson')), geb = json('locations/boni/geo/gebaeude.geojson');
  const ringe = geb.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => p[0]));
  const imRing = ([x, y], ring) => { let d = false; for (let i = 0; i < ring.length; i++) { const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length]; if ((y1 > y) !== (y2 > y) && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)) d = !d; } return d; };
  assert.ok(bahn.length >= 10, `${bahn.length} carriageway polygons`);
  let bewegt = 0, stehen = 0, weg = 0;
  for (const asset of usable(json('assets/manifest.json'), false)) {
    if (!asset.place.layer || asset.place.layer === 'baeume') continue;
    for (const en of spots(asset, geo, frame)) {
      const p = vomFahrdamm(en, bahn, ringe);
      if (!p) { weg++; continue; }
      stehen++; if (p !== en) { bewegt++; assert.ok(Math.hypot(p[0] - en[0], p[1] - en[1]) <= 12.8, `${asset.id}: moved at most across a street`); }
      assert.ok(!bahn.some((v) => imRing(p, v[0]) && !v.slice(1).some((l) => imRing(p, l))), `${asset.id}: not on a carriageway`);
      if (p !== en) assert.ok(!ringe.some((r) => imRing(p, r)), `${asset.id}: not moved into a house`);
    }
  }
  assert.ok(bewegt > 40 && weg <= 3, `${bewegt} sprites moved off the carriageway, ${weg} left out, ${stehen} stand`);
});

test('sprites: a list of court positions, and one asset taking every n-th point of another', () => {
  const frame = json('locations/boni/geo/rahmen.json'), geo = { ausstattung: json('locations/boni/geo/ausstattung.geojson') };
  // court metres, one or many
  const eins = spots({ place: { court: [1, 2] } }, geo, frame), viele = spots({ place: { court: [[1, 2], [-3, 10.2], [0, 0]] } }, geo, frame);
  assert.equal(eins.length, 1); assert.equal(viele.length, 3); assert.deepEqual(viele[0], eins[0]);
  assert.deepEqual(viele[2], frame.ursprung_utm32, 'the court\'s centre is the frame\'s origin');
  // benches: every fourth is the grandmother's, the plain bench stands on all the others, and together they are all benches
  const bank = { layer: 'ausstattung', match: { amenity: 'bench' } };
  const alle = spots({ place: bank }, geo, frame), oma = spots({ place: { ...bank, jede: 4, versatz: 1 } }, geo, frame), rest = spots({ place: { ...bank, ohne: { jede: 4, versatz: 1 } } }, geo, frame);
  assert.ok(alle.length >= 20, `${alle.length} benches mapped`);
  assert.equal(oma.length, Math.floor((alle.length + 2) / 4)); assert.equal(oma.length + rest.length, alle.length);
  const schluessel = (p) => p.join(','), menge = new Set(alle.map(schluessel));
  for (const p of [...oma, ...rest]) assert.ok(menge.delete(schluessel(p)), 'each bench exactly once');
  assert.equal(menge.size, 0);
  assert.deepEqual(spots({ place: { ...bank, jede: 4, versatz: 1 } }, { ausstattung: { features: [...geo.ausstattung.features].reverse() } }, frame), oma, 'the same benches whatever the order of the data');
});

test('figures: assets that share spots are dealt out in turn, each spot to exactly one of them', async () => {
  const { anteil, wirtVon } = await import('../src/welt/bibliothek.js');
  const frame = json('locations/boni/geo/rahmen.json'), geo = {};
  const wirt = { id: 'a', place: { court: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] } }, gast = { id: 'b', place: { mit: 'a' } }, zweiter = { id: 'c', place: { mit: 'a' } };
  const alle = spots(wirt, geo, frame);
  assert.deepEqual(anteil(wirt, [wirt], geo, frame), alle, 'alone, the host stands on all its spots');
  assert.deepEqual(anteil(wirt, [wirt, gast, zweiter], geo, frame), [alle[0], alle[3]]);
  assert.deepEqual(anteil(gast, [wirt, gast, zweiter], geo, frame), [alle[1], alle[4]]);
  assert.deepEqual(anteil(zweiter, [wirt, gast, zweiter], geo, frame), [alle[2]]);
  assert.deepEqual(anteil(gast, [gast], geo, frame), [], 'a guest whose host is not in use stands nowhere');
  assert.equal(wirtVon(gast, [wirt, gast]), wirt); assert.deepEqual(spots(gast, geo, frame), []);
  // in the real manifest: every spot of a host goes to exactly one figure, whoever is approved
  const manifest = json('assets/manifest.json'), ort = { ausstattung: json('locations/boni/geo/ausstattung.geojson') };
  for (const vorschau of [true, false]) {
    const runde = usable(manifest, vorschau);
    for (const w of runde.filter((a) => runde.some((g) => g.place.mit === a.id))) {
      const teile = runde.filter((a) => a === w || a.place.mit === w.id).flatMap((a) => anteil(a, runde, ort, frame).map(String));
      assert.deepEqual([...teile].sort(), spots(w, ort, frame).map(String).sort(), `${w.id}: every spot once`);
    }
  }
  const gaeste = manifest.assets.filter((a) => a.place?.mit);
  assert.ok(gaeste.length >= 6, 'the second round of figures shares the spots of the first');
  for (const g of gaeste) assert.ok(anteil(g, usable(manifest, true), ort, frame).length >= 1, `${g.id} stands somewhere`);
});

test('figures: no figure twice: every one of a kind wears its own colours, the same ones on every visit', async () => {
  const { varianten, ersatzfarben, anteil, PALETTEN } = await import('../src/welt/bibliothek.js');
  const manifest = json('assets/manifest.json'), geo = { ausstattung: json('locations/boni/geo/ausstattung.geojson') }, frame = json('locations/boni/geo/rahmen.json');
  const mitFarben = manifest.assets.filter((a) => a.varianten);
  assert.ok(mitFarben.length >= 5, 'the spectators and animals have parts to recolour');
  // with every figure in use (as after the owner's yes), and with only the approved ones
  const gebraucht = [usable(manifest, true), usable(manifest, false)];
  for (const a of mitFarben) for (const runde of gebraucht.filter((r) => r.includes(a))) {
    const n = anteil(a, runde, geo, frame).length, wahl = varianten(a, n);
    assert.ok(n >= 1, `${a.id}: stands ${n} times`);
    assert.equal(new Set(wahl.map((w) => JSON.stringify(w))).size, n, `${a.id}: ${n} figures, ${n} different dresses`);
    assert.deepEqual(varianten(a, n), wahl, 'the same dresses every time');
    for (const w of wahl) for (const [teil, i] of Object.entries(w)) assert.ok(Number.isInteger(i) && i >= 0 && i < PALETTEN[a.varianten[teil].palette].length);
    // a dress changes exactly the listed colours, and keeps light shades lighter than dark ones
    const karte = ersatzfarben(a, wahl[0]), hell = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    assert.equal(karte.size, Object.values(a.varianten).reduce((s, t) => s + t.farben.length, 0));
    for (const t of Object.values(a.varianten)) for (let i = 0; i + 1 < t.farben.length; i++) {
      const vorher = hell(hex(t.farben[i])) - hell(hex(t.farben[i + 1])), nachher = hell(karte.get(hex(t.farben[i]).join())) - hell(karte.get(hex(t.farben[i + 1]).join()));
      if (Math.abs(vorher) > 25) assert.ok(vorher * nachher > 0, `${a.id}: the shading keeps its order (${t.farben[i]} / ${t.farben[i + 1]})`);
    }
  }
  // as many figures as there are combinations, each once; one more cannot be dressed
  const klein = { id: 'x', varianten: { a: { palette: 'taubenhals', farben: ['#000000'] }, b: { palette: 'gefieder', farben: ['#111111'] } } };
  const alle = PALETTEN.taubenhals.length * PALETTEN.gefieder.length;
  assert.equal(new Set(varianten(klein, alle).map((w) => JSON.stringify(w))).size, alle);
  assert.throws(() => varianten(klein, alle + 1), /only \d+ colour combinations/);
  assert.deepEqual(varianten({ id: 'y' }, 3), [null, null, null], 'an asset without parts stays as drawn');
});
