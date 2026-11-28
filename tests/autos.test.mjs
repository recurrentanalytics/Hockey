// Parked cars: where they stand and what they look like as a mesh (src/welt/autos.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bodenplan } from '../src/welt/boden.js';
import { kleinteile, innen } from '../src/welt/bodenzier.js';
import { typen, teile, netz, atlasLage, stellplaetze, besetze, grundrisse, fahrraeder, fahrrad } from '../src/welt/autos.js';
import { PLATZ_EINGAENGE, baueHindernisse, ersetzeZusatz, loese } from '../src/welt/hindernisse.js';
import { aufgeloest } from '../src/welt/szene.js';
import { platzmeter } from '../src/welt/baeume.js';

const json = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8')), G = 'locations/boni/geo/';
const boden = json('assets/welt/boden/boden.json'), regeln = json('assets/welt/autos.json'), frame = json(G + 'rahmen.json');
const geo = Object.fromEntries(['nutzung', 'flaechen', 'wege', 'platz', 'ausstattung', 'baeume'].map((n) => [n, json(G + n + '.geojson')]));
const plan = bodenplan(geo, boden);
const k = kleinteile({ plan, ...geo, baeume: [], frame, tueren: PLATZ_EINGAENGE }, boden.kleinteile);
const plaetze = stellplaetze(k.buchten, { umkreis: regeln.umkreis, mitte: frame.ursprung_utm32 });
const [e0, n0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
const platz = ([e, n]) => [(e - e0) * A[0] + (n - n0) * A[1], (e - e0) * B[0] + (n - n0) * B[1]];
const ecken = (a) => { const L = a.laenge / 2 - 0.2, W = a.breite / 2 - 0.15, q = [-a.achse[1], a.achse[0]]; return [[L, W], [L, -W], [-L, -W], [-L, W]].map(([u, v]) => [a.p[0] + a.achse[0] * u + q[0] * v, a.p[1] + a.achse[1] * u + q[1] * v]); };

test('cars: they stand in the marked bays, on the carriageway, never on the court or one on another', () => {
  assert.ok(plaetze.length > 100, `${plaetze.length} spaces`);
  for (const a of plaetze) {
    assert.ok(Math.hypot(a.achse[0], a.achse[1]) > 0.999, 'the car has a direction');
    assert.ok(plan.fahrbahn.some((v) => innen(a.p, v)), `the car at ${a.p} stands on the carriageway`);
    const [x, y] = platz(a.p); assert.ok(Math.abs(x) > 14 || Math.abs(y) > 10.5, 'not on the court');
  }
  // no two cars overlap: their centres lie at least a car's width apart, and one bay apart along the kerb
  for (let i = 0; i < plaetze.length; i++) for (let j = i + 1; j < plaetze.length; j++) {
    const a = plaetze[i], b = plaetze[j], d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);
    if (d < 1.5) assert.fail(`spaces ${i} and ${j} lie ${d.toFixed(2)} m apart`);
  }
  for (const a of plaetze) for (const p of ecken(a)) for (const [ta, tb] of PLATZ_EINGAENGE) { const [x, y] = platz(p); assert.ok(Math.hypot(x - ta, y - tb) > 2, 'no car in front of a court door'); }
});

test('cars: a fuller scene keeps every car of an emptier one; types and colours by the space; no two alike in a row', () => {
  const halb = besetze(plaetze, 0.4, regeln), voll = besetze(plaetze, 0.9, regeln);
  assert.ok(halb.length < voll.length);
  const v = new Map(voll.map((a) => [a.schluessel, a]));
  for (const a of halb) { assert.equal(v.get(a.schluessel)?.typ, a.typ); assert.equal(v.get(a.schluessel)?.farbe, a.farbe); }
  assert.deepEqual(besetze(plaetze, 0.9, regeln), voll, 'the same every time');
  assert.deepEqual(besetze(plaetze, 0, regeln), []);
  const alle = besetze(plaetze, 1, regeln); // neighbouring spaces (one bay apart on the same kerb) never share a colour
  for (let i = 1; i < alle.length; i++) if (alle[i].kante === alle[i - 1].kante && Math.hypot(alle[i].p[0] - alle[i - 1].p[0], alle[i].p[1] - alle[i - 1].p[1]) < Math.max(alle[i].laenge, alle[i].breite) + 0.2) assert.notEqual(alle[i].farbe, alle[i - 1].farbe, 'neighbours differ');
  assert.deepEqual(new Set(voll.map((a) => a.typ)), new Set(Object.keys(regeln.typen)), 'every type parks somewhere');
  for (const a of voll) if (a.laenge < 5) assert.equal(a.typ, 'klein', 'a short bay takes a small car');
});

test('cars: each style and type is a closed little model with its picture on the atlas', () => {
  for (const stil of [1, 2, 3, 4]) {
    const alle = typen(stil), atlas = atlasLage(alle);
    for (const [name, t] of Object.entries(alle)) {
      assert.ok(t.laenge > 2.5 && t.laenge < 5.5 && t.breite <= 2.0 && t.hoehe < 2.5, `${stil}/${name}: a car's size`);
      for (const tl of teile(t)) { // every profile convex and counter-clockwise
        const p = tl.profil;
        for (let i = 0; i < p.length; i++) { const [a, b, c] = [p[i], p[(i + 1) % p.length], p[(i + 2) % p.length]]; assert.ok((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) >= -1e-9, `${stil}/${name}/${tl.rolle}: convex`); }
      }
      const m = netz(t, atlas.lage[name], atlas);
      assert.equal(m.positionen.length / 3, m.st.length / 2);
      assert.ok(m.indizes.length % 3 === 0 && Math.max(...m.indizes) < m.positionen.length / 3);
      for (const v of m.st) assert.ok(v >= 0 && v <= 1, 'texture coordinates on the atlas');
      const z = m.positionen.filter((_, i) => i % 3 === 2); assert.ok(Math.min(...z) >= 0 && Math.max(...z) <= t.hoehe + 1e-9, 'stands on the ground');
    }
  }
});

test('cars: the chosen style, as many as the scene says, and the figure walks round them', () => {
  assert.ok([1, 2, 3, 4].includes(regeln.stil), 'a style is chosen');
  const D = 'locations/boni/szenen/', index = json(D + 'index.json'), szenen = Object.fromEntries(index.szenen.map((n) => [n, json(D + n + '.json')]));
  const fuelle = (n) => aufgeloest(n, szenen).fahrzeuge.fuelle;
  for (const n of index.szenen) assert.ok(fuelle(n) >= 0 && fuelle(n) <= 1, `${n}: fuelle between 0 and 1`);
  assert.ok(fuelle('leer') < fuelle('alltag') && fuelle('alltag') < fuelle('volksfest'), 'the street fills up with the square');
  const autos = besetze(plaetze, fuelle('alltag'), regeln), welt = baueHindernisse({ gebaeude: json(G + 'gebaeude.geojson'), einfriedungen: json(G + 'einfriedungen.geojson'), platz: geo.platz, frame });
  const vorher = welt.segmente.length, segs = grundrisse(autos, regeln.stil, (p) => platzmeter(frame, p));
  assert.equal(segs.length, autos.length * 4);
  ersetzeZusatz(welt, segs); assert.equal(welt.segmente.length, vorher + segs.length);
  ersetzeZusatz(welt, segs.slice(0, 8)); assert.equal(welt.segmente.length, vorher + 8, 'the cars of the last scene go');
  ersetzeZusatz(welt, segs);
  // walking straight at a car's side stops short of it
  const a = autos[0], mitte = platzmeter(frame, a.p), q = [-a.achse[1], a.achse[0]], weit = platzmeter(frame, [a.p[0] + q[0] * 3, a.p[1] + q[1] * 3]);
  let p = weit;
  const schritt = [(mitte[0] - weit[0]) / 30, (mitte[1] - weit[1]) / 30]; // as the game moves the figure: from where it is, a little at a time
  for (let i = 1; i <= 40; i++) p = loese([p[0] + schritt[0], p[1] + schritt[1]], p, welt);
  assert.ok(Math.hypot(p[0] - mitte[0], p[1] - mitte[1]) > 0.8, `the figure stays outside the car (${Math.hypot(p[0] - mitte[0], p[1] - mitte[1]).toFixed(2)} m from its centre)`);
});

test('bicycles: at the mapped stands, as many as they hold, off the carriageway, a car never on a stand', () => {
  const r = regeln.fahrraeder, stands = geo.ausstattung.features.filter((f) => f.properties.amenity === 'bicycle_parking');
  const alle = fahrraeder(geo.ausstattung, plan.kanten, r, 1, { umkreis: regeln.umkreis, mitte: frame.ursprung_utm32 });
  assert.ok(alle.length > 50);
  for (const [k, gruppe] of Object.entries(Object.groupBy(alle, (b) => b.kante))) {
    const f = geo.ausstattung.features[Number(k.slice(3))];
    assert.ok(gruppe.length <= r.max && gruppe.length <= (parseInt(f.properties.capacity, 10) || 4), `${k}: no more bikes than places`);
    for (let i = 1; i < gruppe.length; i++) assert.notEqual(gruppe[i].farbe, gruppe[i - 1].farbe, 'neighbours differ');
  }
  const halb = fahrraeder(geo.ausstattung, plan.kanten, r, 0.5, { umkreis: regeln.umkreis, mitte: frame.ursprung_utm32 });
  const voll = new Map(alle.map((b) => [b.schluessel, b]));
  for (const b of halb) assert.deepEqual(voll.get(b.schluessel), b, 'a fuller scene keeps every bike, in its place and colour');
  // a stand mapped on the carriageway: the bikes stand where the stand is put, behind the kerb
  const weg = (p) => [p[0] + 5, p[1]], verschoben = fahrraeder(geo.ausstattung, [], r, 1, { stelle: weg });
  assert.ok(verschoben.length && verschoben.every((b) => stands.some((f) => Math.hypot(b.p[0] - f.geometry.coordinates[0] - 5, b.p[1] - f.geometry.coordinates[1]) < 5)));
  const frei = stands.map((f) => f.geometry.coordinates), autos = stellplaetze(k.buchten, { umkreis: regeln.umkreis, mitte: frame.ursprung_utm32, frei });
  for (const a of autos) for (const q of frei) assert.ok(Math.hypot(a.p[0] - q[0], a.p[1] - q[1]) >= 3.5, 'no car on a bicycle stand');
  const t = fahrrad(3), lage = atlasLage({ t }), m = netz(t, lage.lage.t, lage);
  for (const v of m.st) assert.ok(v >= 0 && v <= 1);
  assert.ok(t.laenge > 1.4 && t.laenge < 2 && t.hoehe < 1.2, 'a bicycle\'s size');
});

test('cars and bicycles wear their side pictures: the model follows the picture, only the green paint is recoloured', async () => {
  const { huelle, mitBild, fahrradBild, istLack } = await import('../src/welt/autos.js');
  const { decodePng } = await import('../tools/assets/png.mjs');
  const konvex = (p) => p.every((a, i) => { const b = p[(i + 1) % p.length], c = p[(i + 2) % p.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) >= -1e-9; });
  assert.deepEqual(huelle([[0, 0], [2, 0], [1, 1], [2, 2], [0, 2], [1, 0.5]]), [[0, 0], [2, 0], [2, 2], [0, 2]]);
  for (const [k, b] of Object.entries(regeln.bilder)) {
    const bytes = fs.readFileSync(new URL('../assets/welt/' + b.datei, import.meta.url)), bild = decodePng(bytes);
    assert.equal(bild.width, b.breite); assert.equal(bild.height, b.hoehe);
    assert.equal((await import('node:crypto')).createHash('sha256').update(bytes).digest('hex').slice(0, 12), b.sha12, `${k}: the picture is the one recorded`);
    const deckt = (x, y) => bild.data[(y * bild.width + x) * 4 + 3] > 127;
    let gruen = 0; for (let i = 0; i < bild.data.length; i += 4) if (bild.data[i + 3] > 127 && istLack(bild.data[i], bild.data[i + 1], bild.data[i + 2])) gruen++;
    assert.ok(gruen > 0.15 * bild.width * bild.height * 0.3, `${k}: there is paint to recolour`);
    if (k === 'fahrrad') { const t = fahrradBild(deckt, bild.width, bild.height); assert.ok(konvex(t.teile[0].profil) && t.hoehe > 0.8 && t.hoehe < 1.2); continue; }
    const t = mitBild(typen(regeln.stil)[k], deckt, bild.width, bild.height);
    assert.ok(Math.abs(t.hoehe / t.laenge - bild.height / bild.width) < 1e-9, `${k}: the model is as high as its picture`);
    assert.ok(konvex(t.koerper) && konvex(t.kabine), `${k}: body and cabin convex`);
    assert.ok(Math.max(...t.koerper.map((p) => p[1])) <= t.belt + 1e-9 && Math.min(...t.kabine.map((p) => p[1])) >= t.belt - 1e-9, `${k}: the belt line parts body and cabin`);
    assert.ok(Math.min(...t.koerper.map((p) => p[1])) < 0.05, `${k}: the wheels reach the ground`);
  }
  assert.ok(istLack(0x3c, 0xb0, 0x43) && istLack(0x2a, 0x7a, 0x30));
  for (const f of [[0xd6, 0x49, 0x33], [0x8f, 0xb4, 0xc8], [0xf2, 0xc1, 0x4e], [0x2f, 0x2b, 0x2e], [0xb9, 0xb3, 0xa4]]) assert.ok(!istLack(...f), `${f} is no paint`);
});
