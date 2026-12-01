// Hannover for everyday life (src/rpg/hannover.js): every address, every school and childcare place, the stops; the
// kind of a way by distance and age; a trip over the white city as a camera path. And the data itself: complete,
// inside the city, no gaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { adressbuch, einrichtungsbuch, normal, wegArt, reisezeit, fahrtKamera, kameraBei, eintritt, imViertel, alltagsArt, WEG, VIERTEL } from '../src/rpg/hannover.js';

const roh = JSON.parse(gunzipSync(readFileSync(new URL('../locations/boni/hannover/adressen.json.gz', import.meta.url))).toString());
const einr = JSON.parse(readFileSync(new URL('../locations/boni/hannover/einrichtungen.json', import.meta.url)));
const stadt = JSON.parse(readFileSync(new URL('../assets/welt/stadt/stadt.json', import.meta.url)));
const buch = adressbuch(roh), schulen = einrichtungsbuch(einr);
const grenze = stadt.ganz.grenze;
const imPolygon = ([x, y], ring) => { let d = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [x1, y1] = ring[i], [x2, y2] = ring[j]; if ((y1 > y) !== (y2 > y) && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)) d = !d; } return d; };
// (the boundary in stadt.json is thinned: a point a few metres inside may fall just outside it; allow a margin)
const nahDrin = (p) => imPolygon(p, grenze) || [[60, 0], [-60, 0], [0, 60], [0, -60]].some(([dx, dy]) => imPolygon([p[0] + dx, p[1] + dy], grenze));

test('the data: the whole city\'s addresses and its schools, childcare places and stops, all inside, nothing missing', () => {
  assert.ok(buch.anzahl > 50000, `addresses: ${buch.anzahl}`);
  assert.ok(roh.wohnen > buch.anzahl * 0.4, 'most addresses are homes');
  assert.ok(buch.strassen.length > 2000, `streets: ${buch.strassen.length}`);
  assert.match(roh.quelle, /LGLN.*CC BY 4\.0/); assert.match(einr.quelle, /OpenStreetMap.*ODbL/);
  let draussen = 0;
  for (const s of buch.strassen) for (const [nr, x, y, w] of roh.strassen[s]) {
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && String(nr).length && (w === 0 || w === 1), `${s} ${nr}`);
    if (!nahDrin([x, y])) draussen++;
  }
  assert.ok(draussen < buch.anzahl * 0.005, `addresses outside the city: ${draussen}`);
  for (const art of ['krippe', 'kita', 'grundschule', 'weiterfuehrend']) assert.ok(einr.anzahl[art] >= 20, `${art}: ${einr.anzahl[art]}`);
  for (const e of einr.einrichtungen) { assert.ok(e.name && e.arten.length && e.alter[0] < e.alter[1] && e.ort.every(Number.isFinite), e.name); assert.ok(nahDrin(e.ort), `${e.name} inside`); }
  assert.ok(einr.halte.filter((h) => h.art === 'bahn').length > 50, 'Stadtbahn stops');
});

test('the address book: streets found by any beginning, without case, umlauts or ß; house numbers in order; the nearest', () => {
  assert.equal(normal('Lister Straße'), normal('lister strasse')); assert.equal(normal('Am Kröpcke'), 'am kroepcke');
  const lister = buch.suche('lister m');
  assert.ok(lister.includes('Lister Meile'), lister.join());
  assert.ok(buch.suche('meile').includes('Lister Meile'), 'a word inside the name');
  const nummern = buch.hausnummern('lister meile');
  assert.ok(nummern.length > 20);
  const zahl = (n) => parseInt(n, 10); for (let i = 1; i < nummern.length; i++) assert.ok(zahl(nummern[i]) >= zahl(nummern[i - 1]), 'in order');
  const a = buch.adresse('Lister Meile', nummern[3]);
  assert.ok(a && a.strasse === 'Lister Meile' && a.ort.length === 2);
  assert.equal(buch.bei(a.ort).strasse, 'Lister Meile', 'the nearest to an address is that address (or its neighbour)');
  assert.ok(buch.bei([0, 0], { nurWohnen: true }).wohnen, 'a home near the court');
  assert.equal(buch.adresse('Gibtsnichtstraße', '1'), null); assert.deepEqual(buch.suche(''), []);
});

test('the facility a child is given is of the kind its age says, anywhere in the city (review R1: not a Hort for a schoolchild)', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 9, 10, 17].map(alltagsArt), ['krippe', 'krippe', 'kita', 'kita', 'grundschule', 'grundschule', 'weiterfuehrend', 'weiterfuehrend']);
  // a fixed grid over the city (every 1.5 km, inside the boundary): with the kind asked for, always one of that kind
  const punkte = [];
  for (let x = -9000; x <= 9000; x += 1500) for (let y = -9000; y <= 9000; y += 1500) if (imPolygon([x, y], grenze)) punkte.push([x, y]);
  assert.ok(punkte.length > 50, `${punkte.length} points`);
  let ohneArtFalsch = 0;
  for (const p of punkte) for (const alter of [1, 4, 7, 12]) {
    const art = alltagsArt(alter), e = schulen.fuer(alter, p, { n: 1, art })[0];
    assert.ok(e && e.arten.includes(art), `${alter} at ${p}: ${e?.arten}`);
    if (!schulen.fuer(alter, p, { n: 1 })[0].arten.includes(art)) ohneArtFalsch++;
  }
  assert.ok(ohneArtFalsch > 0, 'without the kind the nearest by age alone is often of another kind: why the kind is passed');
});

test('everyday places: by age the right kind, nearest first; and the kind of place by age', () => {
  assert.deepEqual([1, 4, 7, 12, 30].map(alltagsArt), ['krippe', 'kita', 'grundschule', 'weiterfuehrend', null]);
  for (const [alter, art] of [[1, 'krippe'], [4, 'kita'], [7, 'grundschule'], [12, 'weiterfuehrend']]) {
    const l = schulen.fuer(alter, [0, 0], { n: 10 });
    assert.ok(l.length === 10, `${alter}`);
    assert.ok(l.every((e) => e.alter[0] <= alter && !e.arten.includes('sonstige')));
    assert.ok(l.some((e) => e.arten.includes(art)), `${alter}: ${art}`);
    for (let i = 1; i < l.length; i++) assert.ok(l[i].abstand >= l[i - 1].abstand);
  }
  assert.ok(schulen.fuer(7, [0, 0], { radius: 1500 }).length >= 2, 'more than one primary school near the Boni');
  const h = schulen.naechsterHalt([0, 0], 'bahn'); assert.ok(h && h.abstand < 1500, 'a Stadtbahn stop near the Boni');
});

test('the way: little legs walk short ways, scooters and bikes by age, nobody walks 3 km; the time it takes', () => {
  assert.equal(wegArt(500, 4), 'laufen'); assert.equal(wegArt(800, 4), 'roller'); assert.equal(wegArt(800, 9), 'laufen');
  assert.equal(wegArt(1500, 7), 'roller'); assert.equal(wegArt(3500, 12), 'rad'); assert.equal(wegArt(1500, 3), 'bus', 'a three-year-old goes by bus with someone');
  assert.equal(wegArt(6000, 12), 'bahn'); assert.equal(wegArt(2500, 6), 'bus'); assert.equal(wegArt(2500, 6, { bahnNah: true }), 'bahn');
  for (const a of [3, 6, 10, 14]) assert.notEqual(wegArt(3000, a), 'laufen');
  assert.ok(WEG.laufen.every((m) => m <= 1200));
  assert.ok(reisezeit(1000, 'laufen') > reisezeit(1000, 'rad')); assert.ok(reisezeit(8000, 'bahn') < reisezeit(8000, 'bus'));
  assert.ok(reisezeit(500, 'bahn') >= 240, 'the train has to be waited for');
});

test('into the quarter: inside it stays, from far it enters at the edge towards the court, onto a way if there is one', () => {
  assert.ok(imViertel([300, -200])); assert.ok(!imViertel([4000, 0]));
  const e = eintritt([6000, -8000]);
  assert.ok(Math.abs(Math.hypot(...e) - VIERTEL.radius * VIERTEL.rand) < 1, 'on the edge'); assert.ok(e[0] > 0 && e[1] < 0, 'on the side it comes from');
  assert.deepEqual(eintritt([100, 50]), [100, 50]);
  const wege = [[800, -1100], [870, -1150], [0, 0]];
  assert.deepEqual(eintritt([6000, -8000], { wege }), [870, -1150], 'the nearest walkable point near the edge');
});

test('a trip over the city: longer and higher with the distance, smooth, looking along the way, room for words', () => {
  const kurz = fahrtKamera([0, 0], [800, 300], 'rad'), lang = fahrtKamera([0, 0], [-9000, -7000], 'bahn');
  assert.ok(kurz.dauer >= 8 && lang.dauer <= 25 && lang.dauer > kurz.dauer);
  assert.ok(Math.max(...lang.kamera.map((k) => k.weite)) > Math.max(...kurz.kamera.map((k) => k.weite)));
  assert.ok(kurz.zeilen.length >= 2 && lang.zeilen.length <= 4);
  for (const z of lang.zeilen) assert.ok(z.at >= 0 && z.until <= lang.dauer && z.until > z.at);
  for (let i = 1; i < lang.zeilen.length; i++) assert.ok(lang.zeilen[i].at >= lang.zeilen[i - 1].until, 'one line after the other');
  assert.deepEqual(kameraBei(lang, 0).ziel, [0, 0, 0]); assert.deepEqual(kameraBei(lang, lang.dauer).ziel, [-9000, -7000, 0]);
  let alt = kameraBei(lang, 0);
  for (let t = 0.05; t <= lang.dauer; t += 0.05) {
    const k = kameraBei(lang, t);
    assert.ok(Math.hypot(k.ziel[0] - alt.ziel[0], k.ziel[1] - alt.ziel[1]) < 120, `smooth at ${t.toFixed(2)}`);
    assert.ok(Math.abs(Math.log(k.weite / alt.weite)) < 0.08 && k.neigung >= 40 && k.neigung <= 70);
    assert.ok([k.weite, k.richtung, k.neigung, ...k.ziel].every(Number.isFinite));
    alt = k;
  }
  const r = lang.kamera[2].richtung, soll = (Math.atan2(-9000, -7000) * 180) / Math.PI + 360;
  assert.ok(Math.abs(r - (soll % 360)) < 1, 'looking along the way');
});

// The loaders give the finished books (30.11.: the story wrapped them a second time, and every street became a number)
test('ladeAdressen and ladeEinrichtungen give the books themselves, searchable as they are', async () => {
  const { readFileSync } = await import('node:fs');
  const h = await import('../src/rpg/hannover.js');
  const echt = globalThis.fetch;
  globalThis.fetch = async (u) => new Response(readFileSync(new URL(`../locations/boni/hannover/${String(u).split('/').pop()}`, import.meta.url)));
  try {
    const buch = await h.ladeAdressen('adressen.json.gz');
    assert.ok(buch.anzahl > 50000);
    assert.ok(buch.suche('Lister M', 8).includes('Lister Meile'));
    assert.ok(buch.hausnummern('Lister Meile').length > 0);
    const einr = await h.ladeEinrichtungen('einrichtungen.json');
    assert.ok(einr.liste.length > 100);
  } finally { globalThis.fetch = echt; }
});
