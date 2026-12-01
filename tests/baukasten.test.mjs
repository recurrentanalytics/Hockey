// Der Familienbaukasten als Foto (src/rpg/baukasten-kern.js) und das Familienfoto (familienfoto.js, nur die reine Rechnung).
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalisiere, fehlerFamilie, TIERARTEN, profilAus } from '../src/rpg/familie.js';
import { personenWinkel, segmente, knuepfe, festBei, ringGeschlossen, ringPunkt, ringPfad, punktBei, kuerzester } from '../src/rpg/herzband.js';
import { kandidaten, kandidatKey, zaehle, dazuKandidat, wegKandidat, wechsleBild, setzeFarbe, setzeAnrede, setzeAlter, nocheins, voll, fotoOrdnung, probe } from '../src/rpg/baukasten-kern.js';
import { ersetzePixel } from '../src/rpg/faerben.js';
import { figurenRegister, aussehenVon, fehlerFiguren } from '../src/rpg/figuren.js';
import { groesseFaktor, GROESSEN } from '../src/rpg/familie.js';
import { setzeGroesse, HAUT_STANDARD } from '../src/rpg/baukasten-kern.js';
import { fotoAufstellung, datumText, FOTO } from '../src/rpg/familienfoto.js';
import fs from 'node:fs';

const daten = JSON.parse(fs.readFileSync(new URL('../locations/boni/geschichte/familien.json', import.meta.url)));
const standard = profilAus(daten);
const kinderBilder = [{ id: 'kind_a', titel: 'Kind A' }, { id: 'kind_b', titel: 'Kind B' }], erwachseneBilder = [{ id: 'mama', titel: 'wie Mama' }, { id: 'papa', titel: 'wie Papa' }];
const kands = kandidaten({ kinderBilder, erwachseneBilder });
const k = (key) => kands.find((x) => x.key === key);
const gesund = (p) => assert.deepEqual(fehlerFamilie(p), []);

test('Kandidaten: Kinder, Erwachsene und nur Tiere mit eigenem Bild', () => {
  assert.deepEqual(kands.map((x) => x.key).slice(0, 4), ['kind:kind_a', 'kind:kind_b', 'erwachsen:mama', 'erwachsen:papa']);
  for (const x of kands.filter((y) => y.art === 'tier')) assert.ok(TIERARTEN[x.tierart].bild, `${x.tierart} hat ein Bild`);
  assert.ok(kands.some((x) => x.key === 'tier:hund'));
});

test('Die Standardfamilie ist die Vorauswahl: alle vier Bilder schon im Foto', () => {
  assert.equal(zaehle(standard, k('kind:kind_a')), 1);
  assert.equal(zaehle(standard, k('erwachsen:papa')), 1);
  assert.equal(zaehle(standard, k('tier:hund')), 0);
});

test('Tippen holt ins Foto und wieder heraus; die Familie bleibt gültig', () => {
  const r = dazuKandidat(standard, k('tier:hund'));
  assert.ok(r.id); assert.equal(zaehle(r.profil, k('tier:hund')), 1); gesund(r.profil);
  const w = wegKandidat(r.profil, k('tier:hund'));
  assert.equal(w.id, r.id); assert.equal(zaehle(w.profil, k('tier:hund')), 0);
});

test('Das letzte Kind und die letzte erwachsene Person bleiben immer im Foto', () => {
  let p = normalisiere({ ...standard, mitglieder: standard.mitglieder.filter((m) => m.id === 'm1' || m.id === 'm3'), beziehungen: [] });
  assert.equal(wegKandidat(p, k('kind:kind_a')).id, null);
  assert.equal(wegKandidat(p, k('erwachsen:mama')).id, null);
});

test('Zwei Mütter und Geschwister: das gleiche Bild mehrmals, Kanten stimmen', () => {
  let p = standard; const r = nocheins(p, 'm3'); p = r.profil;
  assert.equal(zaehle(p, k('erwachsen:mama')), 2);
  assert.ok(p.beziehungen.some((b) => b.von === r.id && b.zu === 'm1' && b.art === 'elternteil'));
  const s = nocheins(p, 'm2'); assert.equal(s.profil.mitglieder.filter((m) => m.art === 'kind').length, 3);
  gesund(s.profil);
});

test('Grenzen: höchstens vier Kinder, vier Tiere, sechs Erwachsene im Haushalt', () => {
  let p = standard;
  for (let i = 0; i < 6; i++) p = dazuKandidat(p, k('kind:kind_a')).profil;
  assert.equal(p.mitglieder.filter((m) => m.art === 'kind').length, 4); assert.ok(voll(p, 'kind'));
  assert.equal(dazuKandidat(p, k('kind:kind_a')).id, null);
  for (let i = 0; i < 6; i++) p = dazuKandidat(p, k('tier:hund')).profil;
  assert.equal(p.mitglieder.filter((m) => m.art === 'tier').length, 4); assert.ok(voll(p, 'tier'));
});

test('Aussehen wechseln: ein Kind auf das andere Bild, ein eigenes Kind behält seine Farben', () => {
  let p = wechsleBild(standard, 'm1', 1, kands);
  assert.equal(kandidatKey(p.mitglieder.find((m) => m.id === 'm1')), 'kind:kind_b');
  p = setzeFarbe(p, 'm1', 'jacke', 'rot');
  const m = p.mitglieder.find((x) => x.id === 'm1'); assert.equal(m.figur, 'eigenes'); assert.equal(m.aussehen.basis, 'kind_b'); assert.equal(m.aussehen.jacke, 'rot');
  p = wechsleBild(p, 'm1', 1, kands); const n = p.mitglieder.find((x) => x.id === 'm1');
  assert.equal(n.aussehen.basis, 'kind_a'); assert.equal(n.aussehen.jacke, 'rot'); assert.equal(zaehle(p, k('kind:kind_a')), 1);
  const e = wechsleBild(standard, 'm3', 1, kands).mitglieder.find((x) => x.id === 'm3'); assert.equal(e.figur, 'papa');
});

test('Anrede: Oma und Opa sind Großeltern, Mama und Papa Eltern; Pronomen folgen', () => {
  let p = standard; for (let i = 0; i < 4; i++) p = setzeAnrede(p, 'm3', 1); // Mama → Papa → Mami → Papi → Oma
  const m = p.mitglieder.find((x) => x.id === 'm3'); assert.equal(m.anrede, 'Oma'); assert.equal(m.bezug, 'grosselternteil'); assert.equal(m.pronomen, 'sie');
  assert.ok(p.beziehungen.some((b) => b.von === 'm3' && b.art === 'grosselternteil'));
  gesund(p);
});

test('Alter bleibt in Grenzen', () => {
  let p = standard; for (let i = 0; i < 30; i++) p = setzeAlter(p, 'm1', 1);
  assert.equal(p.mitglieder.find((m) => m.id === 'm1').alter, 14);
});

test('Fotoreihenfolge: Erwachsene, dann Kinder (das spielende zuerst), dann Tiere', () => {
  const p = dazuKandidat(standard, k('tier:kaninchen')).profil;
  assert.deepEqual(fotoOrdnung(p, 'm2').map((m) => m.art), ['erwachsen', 'erwachsen', 'kind', 'kind', 'tier']);
  assert.equal(fotoOrdnung(p, 'm2')[2].id, 'm2');
});

test('Eine Probe ist ein Mitglied, das sich zeichnen lässt', () => {
  const x = probe(k('kind:kind_a'), { jacke: 'rot' });
  assert.equal(x.art, 'kind'); assert.equal(x.aussehen.jacke, 'rot'); assert.equal(kandidatKey(x), 'kind:kind_a');
});

test('Foto: alle Figuren passen in den Bildrand, nebeneinander ohne Überlappung, Tiere vorn', () => {
  const e = [{ breite: 40, hoehe: 84, art: 'erwachsen' }, { breite: 40, hoehe: 84, art: 'erwachsen' }, { breite: 30, hoehe: 60, art: 'kind' }, { breite: 50, hoehe: 40, art: 'tier' }];
  const a = fotoAufstellung(e, { breite: FOTO.breite - 2 * FOTO.rand, boden: 300 });
  assert.equal(a.length, 4);
  for (let i = 0; i < a.length; i++) {
    assert.ok(a[i].x - a[i].w / 2 >= FOTO.rand - 1 && a[i].x + a[i].w / 2 <= FOTO.breite - FOTO.rand + 1, 'im Rand');
    if (i) assert.ok(a[i].x - a[i].w / 2 >= a[i - 1].x + a[i - 1].w / 2 - 0.01, 'keine Überlappung');
  }
  assert.ok(a[3].y > a[2].y && a[2].y > a[0].y, 'Tiere stehen weiter vorn als Kinder und diese vor den Erwachsenen');
  assert.deepEqual(fotoAufstellung([]), []);
});

test('Datum steht deutsch im Foto', () => {
  assert.equal(datumText(new Date(2026, 10, 30)), '30. November 2026');
  assert.equal(datumText(new Date(2027, 2, 5)), '5. März 2027');
});

const PI2 = 2 * Math.PI;

test('Herzband: die Familie steht gleichmäßig auf der Ellipse, niemand genau hinter der Mitte vorn', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 14]) {
    const w = personenWinkel(n, 0);
    assert.equal(w.length, n); assert.ok(w.every((x) => x >= 0 && x < PI2));
    if (n % 2) assert.ok(Math.abs(Math.sin(w[0]) - 1) < 1e-9, 'bei ungerader Zahl steht der Bezugspunkt vorn in der Mitte');
    else for (const x of w) assert.ok(Math.abs(Math.cos(x)) > 1e-6, 'bei gerader Zahl steht niemand vorn oder hinten in der Mitte');
    const xs = w.map((x) => Math.cos(x)).sort((a, b) => a - b); for (let i = 1; i < n; i++) assert.ok(xs[i] - xs[i - 1] > 0.02, 'keine zwei in derselben Spalte');
    const s = [...w].sort((a, b) => a - b); for (let i = 1; i < n; i++) assert.ok(Math.abs(s[i] - s[i - 1] - PI2 / n) < 1e-9, 'gleich weit auseinander');
  }
  assert.ok(personenWinkel(5, 0)[1] < personenWinkel(5, 0)[0] || personenWinkel(5, 0)[1] > Math.PI / 2 + 0.1, 'ein höherer Index steht weiter rechts');
  assert.ok(Math.cos(mod(personenWinkel(5, 0)[1])) > 0, 'der nächste Index steht rechts');
  assert.deepEqual(personenWinkel(0), []);
});
function mod(x) { return ((x % PI2) + PI2) % PI2; }

test('Herzband: Stücke zwischen Nachbarn, rundherum, ohne Lücke und Überlappung', () => {
  for (const n of [1, 2, 5, 7]) {
    const seg = segmente(personenWinkel(n, 0)); assert.equal(seg.length, n);
    seg.forEach((g, k) => { assert.ok(g.B > g.A); if (k) assert.ok(Math.abs(g.A - seg[k - 1].B) < 1e-9, 'Stück schließt an das vorige an'); });
    assert.ok(Math.abs(seg.at(-1).B - seg[0].A - PI2) < 1e-9, 'zusammen genau eine Runde');
  }
});

test('Herzband: der Puck knüpft nur, was er durchfliegt; mit jedem Weg wird der Kreis voller, am Ende schließt er sich', () => {
  const w = personenWinkel(4, 0), seg = segmente(w), fest = [];
  knuepfe(seg, fest, 0, 0); assert.ok(!ringGeschlossen(seg, fest) && fest.every((f) => f.f === 0), 'ohne Flug nichts fest');
  const g = seg[1], mitte = (g.A + g.B) / 2;
  knuepfe(seg, fest, g.A, mitte); assert.ok(Math.abs(fest[1].f - 0.5) < 1e-6 && fest[1].dir === 1, 'halbes Stück, von A her');
  assert.ok(festBei(seg, fest, g.A + 0.1 * (g.B - g.A)) && !festBei(seg, fest, g.A + 0.9 * (g.B - g.A)), 'vorn fest, hinten noch offen');
  knuepfe(seg, fest, mitte, g.B); assert.equal(fest[1].f, 1);
  knuepfe(seg, fest, seg[2].B, seg[2].A); assert.ok(fest[2].f === 1 && fest[2].dir === -1, 'rückwärts durchflogen: von B her fest');
  assert.ok(!ringGeschlossen(seg, fest));
  knuepfe(seg, fest, seg[0].A, seg[0].B); knuepfe(seg, fest, seg[3].A - PI2 * 0, seg[3].B);
  assert.ok(ringGeschlossen(seg, fest), 'alle Stücke fest: der Ring ist geschlossen');
});

test('Herzband: Ring, kürzester Weg und Punkte auf dem Pfad', () => {
  const ring = { cx: 100, cy: 50, rx: 80, ry: 20 }, pf = ringPfad(ring, 120);
  assert.deepEqual([pf.p[0].x, pf.p[0].y], [180, 50]); assert.ok(Math.hypot(pf.p.at(-1).x - pf.p[0].x, pf.p.at(-1).y - pf.p[0].y) < 1e-6, 'geschlossen');
  assert.ok(pf.laenge > 2 * Math.PI * 20 && pf.laenge < 2 * Math.PI * 80);
  assert.equal(ringPunkt(ring, Math.PI / 2).schicht, 1); assert.equal(ringPunkt(ring, -Math.PI / 2).schicht, 0);
  const q = punktBei(pf, pf.laenge / 2); assert.ok(Math.abs(q.x - 20) < 1 && Math.abs(q.y - 50) < 1.5, 'die halbe Länge liegt gegenüber');
  assert.ok(Math.abs(kuerzester(0.1, PI2 - 0.1) + 0.2) < 1e-9 && Math.abs(kuerzester(PI2 - 0.1, 0.1) - 0.2) < 1e-9, 'über die Naht der Runde');
  assert.equal(punktBei(pf, -1), null);
});

// ---- Vielfalt, Stufe 1: Hautfarben, Größe
const figDaten = JSON.parse(fs.readFileSync(new URL('../locations/boni/geschichte/figuren.json', import.meta.url)));
const register = figurenRegister(figDaten);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

test('Hautfarben: die Daten und die Liste des Baukastens haben dieselben sechs Töne, die Figurendaten sind gültig', () => {
  assert.deepEqual(Object.keys(figDaten.paletten.haut), HAUT_STANDARD.map((h) => h.name));
  for (const h of HAUT_STANDARD) assert.equal(figDaten.paletten.haut[h.name][0], h.farbe);
  assert.deepEqual(fehlerFiguren(figDaten), []);
});

test('Hautfarben: jede Figur kann jeden Ton; hell bleibt hell, dunkel bleibt dunkel (die Schattierung bleibt)', () => {
  for (const id of ['kind_a', 'kind_b', 'mama', 'papa']) {
    const [hell, dunkel] = figDaten.figuren[id].aussehen.haut.quelle;
    const r = aussehenVon(register, id, { haut: 'dunkel' });
    assert.equal(r.figur, id); assert.ok(r.ersatz[hell] && r.ersatz[dunkel], `${id}: beide Hauttöne werden getauscht`);
    const l = (h) => hex(h).reduce((a, b) => a + b, 0);
    assert.ok(l(r.ersatz[hell]) > l(r.ersatz[dunkel]), 'Licht bleibt heller als Schatten');
    assert.deepEqual(aussehenVon(register, id, { haut: 'natur' }).ersatz, {}, 'der eigene Ton bleibt unberührt');
    assert.deepEqual(aussehenVon(register, id, {}).ersatz, {});
  }
  // ein eigenes Kind: Haut und Jacke zusammen
  const k = aussehenVon(register, 'eigenes', { basis: 'kind_a', haut: 'braun', jacke: 'blau' });
  assert.equal(k.figur, 'kind_a'); assert.ok(k.ersatz['#edb47d'] && k.ersatz['#e17f36']);
});

test('Palettentausch: nur die Hautpixel ändern sich, Schatten bleibt Schatten, Durchsichtiges und Fremdes bleiben', () => {
  const px = new Uint8ClampedArray([...hex('#edb47d'), 255, ...hex('#d08d5e'), 255, ...hex('#3d6542'), 255, ...hex('#edb47d'), 0]);
  const kopie = Uint8ClampedArray.from(px);
  ersetzePixel(px, [['#edb47d', '#7b4b2d'], ['#d08d5e', '#5f3921']]);
  assert.deepEqual([...px.slice(0, 3)], hex('#7b4b2d')); assert.deepEqual([...px.slice(4, 7)], hex('#5f3921'));
  assert.deepEqual([...px.slice(8, 12)], [...kopie.slice(8, 12)], 'die Mütze bleibt');
  assert.deepEqual([...px.slice(12, 16)], [...kopie.slice(12, 16)], 'Durchsichtiges bleibt');
  const nah = Uint8ClampedArray.from([...hex('#eeb47e'), 255]); ersetzePixel(nah, [['#edb47d', '#7b4b2d']]);
  assert.deepEqual([...nah.slice(0, 3)], [0x7c, 0x4b, 0x2e], 'ein naher Ton behält seinen kleinen Unterschied');
});

test('Größe: Erwachsene klein, mittel, groß als ganze Figur; Kinder bleiben beim Alter; alte Stände laden ohne', () => {
  assert.deepEqual(Object.keys(GROESSEN), ['klein', 'mittel', 'gross']);
  assert.ok(GROESSEN.klein < GROESSEN.mittel && GROESSEN.mittel < GROESSEN.gross && GROESSEN.mittel === 1);
  let p = standard; assert.equal(groesseFaktor(p.mitglieder.find((m) => m.id === 'm3')), 1, 'ohne Feld: mittel');
  p = setzeGroesse(p, 'm3', 1); assert.equal(p.mitglieder.find((m) => m.id === 'm3').groesse, 'gross');
  p = setzeGroesse(p, 'm3', 1); assert.equal(p.mitglieder.find((m) => m.id === 'm3').groesse, 'klein');
  p = setzeGroesse(p, 'm3', 1); assert.equal(p.mitglieder.find((m) => m.id === 'm3').groesse, undefined, 'mittel wird nicht gespeichert');
  assert.equal(groesseFaktor({ art: 'kind', groesse: 'gross' }), 1); assert.equal(groesseFaktor({ art: 'erwachsen', groesse: 'quatsch' }), 1);
  assert.equal(setzeGroesse(standard, 'm1', 1).mitglieder.find((m) => m.id === 'm1').groesse, undefined, 'Kinder haben keine Größenwahl');
});

test('Haut für Erwachsene und Kinder über setzeFarbe; ein Erwachsener behält sein Bild', () => {
  const e = setzeFarbe(standard, 'm3', 'haut', 'braun').mitglieder.find((m) => m.id === 'm3');
  assert.equal(e.figur, 'mama'); assert.equal(e.aussehen.haut, 'braun');
  const kd = setzeFarbe(standard, 'm1', 'haut', 'gold').mitglieder.find((m) => m.id === 'm1');
  assert.equal(kd.figur, 'eigenes'); assert.equal(kd.aussehen.basis, 'kind_a'); assert.equal(kd.aussehen.haut, 'gold');
  const t = dazuKandidat(standard, kands.find((x) => x.key === 'tier:hund')).profil;
  assert.deepEqual(setzeFarbe(t, t.mitglieder.at(-1).id, 'haut', 'gold'), t, 'Tiere haben keine');
  gesund(setzeFarbe(standard, 'm3', 'haut', 'dunkel'));
});
