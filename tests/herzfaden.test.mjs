// Der Herzfaden (Welle 2a, Paket H): Weg, Neuberechnung, Streifen, Herzen im Takt, Randzeiger.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fadenWeg, restWeg, laengsAb, abweichung, weglaenge, segmente, spurZurTuer } from '../src/rpg/heim.js';
import { verdichte, punktBei, streifen, hellDurch, herzStrecken, randPunkt, vorAus, masse, HERZ } from '../src/drei/herzfaden3.js';

const L = [[[0, 0], [100, 0]], [[100, 0], [100, 100]]]; // an L of streets
const abst = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

test('fadenWeg: ohne Basis über die Straßen ums Eck, sonst gerade', () => {
  const w = fadenWeg({ von: [10, 3], ziel: [97, 80], segs: L });
  assert.deepEqual(w[0], [10, 3]); assert.deepEqual(w.at(-1), [97, 80]);
  assert.ok(w.some((p) => abst(p, [100, 0]) < 1), 'by the corner');
  assert.ok(weglaenge(w) < 260);
  assert.deepEqual(fadenWeg({ von: [0, 0], ziel: [50, 50], segs: null }), [[0, 0], [50, 50]]);
  assert.deepEqual(fadenWeg({ von: [5, 5] }), [[5, 5]]);
});

test('fadenWeg: entlang der Spur ab dem nächsten Punkt, Anschluss über die Straße', () => {
  const spur = [[100, 90], [100, 100], [100, 120]];
  const auf = fadenWeg({ von: [100, 101], basis: spur, segs: L }); // on the trail: from there on
  assert.deepEqual(auf[0], [100, 101]); assert.deepEqual(auf.at(-1), [100, 120]); assert.equal(auf.length, 2);
  const ab = fadenWeg({ von: [10, 3], basis: spurZurTuer([10, 3], spur, L), segs: L }); // far off: round the corner, to the end
  assert.deepEqual(ab.at(-1), [100, 120]); assert.ok(ab.some((p) => abst(p, [100, 0]) < 1));
  const heim = fadenWeg({ von: [100, 105], basis: [...spur].reverse(), segs: L }); // back: towards the first point
  assert.deepEqual(heim.at(-1), [100, 90]);
});

test('laengsAb / restWeg / abweichung', () => {
  const p = [[0, 0], [10, 0], [10, 10]];
  const a = laengsAb(p, [5, 2]); assert.ok(Math.abs(a.s - 5) < 1e-9 && Math.abs(a.d - 2) < 1e-9);
  assert.deepEqual(restWeg(p, [10, 4]), [[10, 4], [10, 10]]);
  assert.deepEqual(restWeg(p, [3, 0]), [[3, 0], [10, 0], [10, 10]]);
  assert.ok(abweichung(p, [5, 9]) > 4); assert.equal(abweichung(null, [0, 0]), Infinity);
  assert.equal(weglaenge(p), 20);
});

test('Neuberechnung: auf dem Weg bleibt er, abseits wird er neu (Abweichung > 7 m) und führt wieder zum Ziel', () => {
  const ziel = [100, 80];
  let route = fadenWeg({ von: [10, 3], ziel, segs: L });
  assert.ok(abweichung(route, [40, 0]) < 7); // along: no new calculation needed
  const abseits = [60, 30];
  assert.ok(abweichung(route, abseits) > 7);
  route = fadenWeg({ von: abseits, ziel, segs: L });
  assert.deepEqual(route[0], abseits); assert.deepEqual(route.at(-1), ziel);
  assert.ok(weglaenge(route) < 200);
});

test('Daten: der Faden vom Zuhause zum Boni folgt der Spur, ohne Umweg', () => {
  const j = (n) => JSON.parse(fs.readFileSync(`locations/boni/${n}`, 'utf8')), rahmen = j('geo/rahmen.json'), orte = j('geschichte/orte.json');
  const segs = segmente(j('geo/wege.geojson'), rahmen.ursprung_utm32), tuer = orte.orte.zuhause.ort;
  const basis = spurZurTuer(tuer, orte.spur, segs), w = fadenWeg({ von: tuer, basis, segs });
  assert.ok(abst(w.at(-1), orte.spur.at(-1)) < 1);
  assert.ok(weglaenge(w) < weglaenge(basis) + 5);
});

test('verdichte / punktBei / streifen', () => {
  const v = verdichte([[0, 0], [10, 0], [10, 4]], 3);
  assert.ok(v.p.length >= 6 && v.s.at(-1) === 14); assert.deepEqual(v.p.at(-1), [10, 4]);
  assert.deepEqual(punktBei(v, 12), [10, 2]); assert.equal(punktBei(v, 15), null); assert.equal(punktBei(v, -1), null);
  const st = streifen(v);
  assert.equal(st.pos.length, v.p.length * 6); assert.equal(st.index.length, (v.p.length - 1) * 6);
  assert.deepEqual([st.seite[2], st.seite[5]], [-1, 1]); // two sides
  assert.ok(Math.abs(Math.hypot(st.seite[0], st.seite[1]) - 1) < 1e-6); // a unit normal
  assert.ok(verdichte(Array.from({ length: 5000 }, (_, i) => [i, 0]), 3, 600).p.length <= 601); // capped
});

test('hellDurch: heller je näher am Ziel', () => {
  assert.equal(hellDurch(400), 0); assert.equal(hellDurch(0), 1);
  assert.ok(hellDurch(50) > hellDurch(120));
});

test('herzStrecken: Herzen nur vor dem Kind, im Takt weiter', () => {
  const a = herzStrecken(0, 40), b = herzStrecken(0.2, 40);
  assert.ok(a.length > 5 && a.every((s) => s >= 41.5 && s <= 40 + 144));
  assert.ok(a.every((s, i) => !i || s > a[i - 1]));
  assert.notDeepEqual(a, b); // they moved on
  assert.ok(herzStrecken(0, 40, { max: 3 }).length <= 3);
});

test('randPunkt: am Rand, in der Richtung; vorAus: Bildschirm-oben auf dem Boden', () => {
  const w = 1000, h = 600;
  const r = randPunkt(1, 0, w, h); assert.ok(r.x > w - 60 && Math.abs(r.y - h / 2) < 1);
  const o = randPunkt(0, -1, w, h); assert.ok(o.y < 80 && Math.abs(o.x - w / 2) < 1);
  const u = randPunkt(0, 1, w, h); assert.ok(u.y > h - 130 && u.y < h, 'above the start button');
  const e = randPunkt(1, 1, w, h); assert.ok(e.x <= w - 44 + 1 && e.y <= h - 110 + 1 && e.x > w / 2);
  assert.equal(vorAus([1, 0])[1], 1);
});

test('das Herz ist das Pixelbild des Kreideherzens (9 × 11)', () => {
  assert.equal(HERZ.length, 9); assert.ok(HERZ.every((z) => z.length === 11));
  const strich = fs.readFileSync('src/welt/bodenzier.js', 'utf8').match(/herz: \[(.*?)\]/)[1].replace(/[' ,]/g, '');
  assert.equal(HERZ.join('').replace(/o/g, '.'), strich);
});

test('masse: Breite und Herzgröße folgen dem Bildmaßstab, die Herzen bleiben etwa 150 Pixel auseinander', () => {
  for (const pxm of [60, 20, 6, 1.5]) {
    const m = masse(pxm);
    assert.ok(m.breite >= 0.6 && m.herz >= 0.9 && m.raster >= 4);
    assert.ok(m.raster * pxm >= 150 - 1e-6, `${pxm}: ${m.raster * pxm}`);
  }
  assert.ok(masse(2).breite > masse(60).breite && masse(2).herz > masse(60).herz);
  assert.ok(Number.isFinite(masse(0).raster) && Number.isFinite(masse(NaN).herz));
});
