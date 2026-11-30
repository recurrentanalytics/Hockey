// Der Familienbaukasten als Foto (src/rpg/baukasten-kern.js) und das Familienfoto (familienfoto.js, nur die reine Rechnung).
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalisiere, fehlerFamilie, TIERARTEN, profilAus } from '../src/rpg/familie.js';
import { kreisPlaetze, kandidaten, kandidatKey, zaehle, dazuKandidat, wegKandidat, wechsleBild, setzeFarbe, setzeAnrede, setzeAlter, nocheins, voll, fotoOrdnung, probe } from '../src/rpg/baukasten-kern.js';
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

test('Kreis: die gewählte Person steht groß vorn in der Mitte, der Rest kleiner dahinter, der nächste rechts', () => {
  for (const n of [1, 2, 3, 6, 14]) for (const v of [0, n - 1]) {
    const a = kreisPlaetze(n, v);
    assert.equal(a.length, n); assert.deepEqual([a[v].x, a[v].tiefe, a[v].skala, a[v].vorn], [0, 0, 1, true]);
    a.forEach((x, i) => { if (i !== v) { assert.ok(x.skala < 0.7 && x.skala > 0.4 && !x.vorn); assert.ok(Math.abs(x.x) <= 1 && x.tiefe >= 0 && x.tiefe <= 1); } });
  }
  const a = kreisPlaetze(4, 1);
  assert.ok(a[2].x > 0, 'der nächste (Index + 1) steht rechts'); assert.ok(a[0].x < 0, 'der vorherige links');
  assert.ok(kreisPlaetze(5, 0)[3].tiefe > kreisPlaetze(5, 0)[1].tiefe, 'die hinteren stehen höher');
  assert.deepEqual(kreisPlaetze(0), []);
});
