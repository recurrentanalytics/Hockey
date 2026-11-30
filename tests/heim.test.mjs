// Where home is: the address entered, near (a free point at the door) or far (the stop on the edge, the way home on to the
// address), and the red trail from the door along the streets (src/rpg/heim.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { begehbar, BEGEHBAR, heimArt, haltestelle, segmente, ringe, tuerVor, wegAmNetz, spurZurTuer, naechsteStrasse, spurProben } from '../src/rpg/heim.js';
import { wohnorte, drinnen } from '../src/rpg/wohnorte.js';

const json = (n) => JSON.parse(fs.readFileSync(`locations/boni/${n}`, 'utf8'));
const rahmen = json('geo/rahmen.json'), gebaeude = json('geo/gebaeude.geojson'), wege = json('geo/wege.geojson'), orte = json('geschichte/orte.json');
const haeuser = wohnorte(gebaeude, wege, rahmen.ursprung_utm32), segs = segmente(wege, rahmen.ursprung_utm32), alleRinge = ringe(gebaeude, rahmen.ursprung_utm32);
const abst = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const laenge = (l) => l.reduce((s, p, i) => (i ? s + abst(l[i - 1], p) : 0), 0);
const mitteVon = (r) => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];

test('begehbar: the detailed quarter minus a margin, square round the court', () => {
  assert.ok(begehbar([0, 0]) && begehbar([-150, 3]) && begehbar([150, -150]));
  assert.ok(!begehbar([BEGEHBAR.halb, 0]) && !begehbar([0, 400]) && !begehbar([1200, 900]));
  const [w, s, e, n] = rahmen.ausschnitt_utm32, [E0, N0] = rahmen.ursprung_utm32; // the limit is the detailed model's extent
  assert.ok(Math.abs(BEGEHBAR.halb - Math.min(E0 - w, e - E0, N0 - s, n - N0)) < 1);
});

test('heimArt: an address of the list is that house, never a house „nearby“', () => {
  assert.ok(haeuser.length > 20);
  for (const h of haeuser.filter((_, i) => i % 7 === 0)) {
    const a = heimArt(mitteVon(h.ring), { haeuser, segs });
    assert.equal(a.art, 'haus', h.adresse);
    assert.ok(drinnen(mitteVon(h.ring), a.haus.ring) || a.haus.adresse === h.adresse, `the house at ${h.adresse}`);
  }
});

test('heimArt: a walkable address that is not a listed home is near, with its street point; far is far', () => {
  const nicht = alleRinge.find((r) => { const m = mitteVon(r); return begehbar(m) && drinnen(m, r) && haeuser.every((h) => !drinnen(m, h.ring) && Math.min(...h.ring.map((p) => abst(p, m))) > 6); });
  assert.ok(nicht, 'the data has a building outside the list of homes');
  const m = mitteVon(nicht), a = heimArt(m, { haeuser, segs });
  assert.equal(a.art, 'nah');
  assert.deepEqual(a.strassenPunkt, naechsteStrasse(m, segs));
  assert.equal(heimArt([700, -400], { haeuser, segs }).art, 'fern');
  assert.equal(heimArt([300, 0], { haeuser, segs }).art, 'fern'); // (inside the 1.5 km of the quarter, but beyond the detailed model)
});

test('tuerVor: from the address point out of the footprint, towards the street, not past it', () => {
  const ring = [[0, 0], [10, 0], [10, 10], [0, 10]], p = tuerVor([5, 5], [5, -20], [ring]);
  assert.ok(!drinnen(p, ring) && p[1] < 0 && p[1] > -20 && Math.abs(p[0] - 5) < 1e-9);
  assert.deepEqual(tuerVor([5, -19], [5, -20], []), [5, -20]); // (never past the street)
  assert.ok(abst(tuerVor([5, 5], [5, 5], [ring]), [5, 5]) < 1e-6);
});

test('haltestelle: on the edge of the walkable quarter, on the line towards the far home', () => {
  for (const fern of [[700, -400], [-1200, 300], [250, 10], [10, -1400]]) {
    const h = haltestelle(fern);
    assert.ok(begehbar(h), `${fern}`);
    assert.ok(Math.abs(h[0] * fern[1] - h[1] * fern[0]) < 1e-6 * Math.hypot(...fern) ** 2, 'on the ray from the court');
    assert.ok(h[0] * fern[0] + h[1] * fern[1] > 0);
    assert.ok(Math.max(Math.abs(h[0]), Math.abs(h[1])) > BEGEHBAR.halb - BEGEHBAR.rand - 12, 'at the edge, not at the court');
  }
  assert.deepEqual(haltestelle([700, 0], [[[170, -40], [170, 40]]]).map(Math.round), [170, 0]); // moved onto a street within 30 m
});

test('wegAmNetz / spurZurTuer: along the streets, not through the block', () => {
  const l = [[[0, 0], [100, 0]], [[100, 0], [100, 100]]]; // an L of streets
  const w = wegAmNetz([10, 3], [97, 80], l);
  assert.ok(w && laenge(w) < 200 && w.some((p) => abst(p, [100, 0]) < 1), 'round the corner');
  assert.equal(wegAmNetz([10, 3], [500, 500], l), null);
  assert.equal(wegAmNetz([10, 3], [10, 4], []), null);
  const spur = [[100, 90], [100, 100], [100, 120]], s = spurZurTuer([10, 3], spur, l);
  assert.deepEqual(s[0], [10, 3]); assert.deepEqual(s.at(-1), [100, 120]);
  assert.ok(s.some((p) => abst(p, [100, 0]) < 1), 'by the corner');
  assert.deepEqual(spurZurTuer([10, 3], spur, null), [[10, 3], ...spur]); // no street data: straight
  assert.deepEqual(spurZurTuer([100.5, 90.2], spur, l), spur); // already on the trail
});

test('the trail from the homes of the quarter leads to the door and on to the Boni, along streets where there are any', () => {
  const a = rahmen.achse_a, b = rahmen.achse_b, platz = ([x, y]) => [x * a[0] + y * a[1], x * b[0] + y * b[1]]; // (the trail is in court metres)
  const platzSegs = segs.map(([p, q]) => [platz(p), platz(q)]), spur = orte.spur;
  let nutzen = 0;
  for (const h of haeuser.filter((_, i) => i % 5 === 0)) {
    const tuer = platz(h.tuer), t = spurZurTuer(tuer, spur, platzSegs);
    assert.deepEqual(t[0], tuer, h.adresse); assert.deepEqual(t.at(-1), spur.at(-1));
    const gerade = [tuer, ...spur.slice(spur.reduce((m, p, i) => (abst(p, tuer) < abst(spur[m], tuer) ? i : m), 0))];
    assert.ok(laenge(t) <= laenge(gerade) * 3 + 40, `${h.adresse}: not a detour`);
    if (t.length > gerade.length) nutzen++;
  }
  assert.ok(nutzen > 0, 'at least some trails follow the streets');
});

test('spurProben: even points along the trail from the nearest one, forward to the Boni or back home, never past an end', () => {
  const spur = orte.spur, ende = spur.at(-1), anfang = spur[0];
  const vor = spurProben(spur, [spur[2][0] + 1, spur[2][1] + 1], { schritt: 3, lang: 60 });
  assert.ok(vor.length >= 10 && vor.length <= 21, `${vor.length}`);
  for (let i = 1; i < vor.length; i++) assert.ok(Math.abs(abst(vor[i - 1].p, vor[i].p) - 3) < 3.01, 'about a step apart (corners shorten it)');
  const heim = spurProben(spur, ende, { vor: false, schritt: 3, lang: 1000 });
  assert.ok(abst(heim.at(-1).p, anfang) < 3.01 && abst(heim[0].p, ende) < 0.01, 'from the Boni back to the door');
  assert.equal(spurProben(spur, ende, { vor: true }).length, 1, 'at the end there is nothing ahead');
  assert.deepEqual(spurProben([], [0, 0]), []);
});
