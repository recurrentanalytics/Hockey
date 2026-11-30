// The family as data (src/rpg/familie.js): the brief's seven families, each just other data. Roles seen from the child
// playing, relationships both ways, abilities from age and character, nobody assumed who is not there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ladeFamilie, fehlerFamilie, normalisiere, faehigkeiten, wesenAus, profilAus, KAERTCHEN } from '../src/rpg/familie.js';
import { figurenRegister } from '../src/rpg/figuren.js';

const register = figurenRegister(JSON.parse(readFileSync(new URL('../locations/boni/geschichte/figuren.json', import.meta.url))));
const daten = JSON.parse(readFileSync(new URL('../locations/boni/geschichte/familien.json', import.meta.url)));
const k = (id, alter, pronomen, figur = 'kind_a', mehr = {}) => ({ id, art: 'kind', figur, name: `N${id}`, alter, pronomen, ...mehr });
const e = (id, anrede, figur = 'mama', pronomen = 'sie') => ({ id, art: 'erwachsen', figur, anrede, pronomen });
const eltern = (von, kinder) => kinder.map((zu) => ({ von, zu, art: 'elternteil' }));
const gesch = (ids) => ids.flatMap((a, i) => ids.slice(i + 1).map((b) => ({ von: a, zu: b, art: 'geschwister' })));

/** The brief's families (Phase D). */
export const FAMILIEN = {
  einzelkind: { mitglieder: [k('k1', 8, 'sie'), e('e1', 'Mama'), e('e2', 'Papa', 'papa', 'er')], beziehungen: [...eltern('e1', ['k1']), ...eltern('e2', ['k1'])] },
  zwei_zwei: { mitglieder: [k('k1', 10, 'er'), k('k2', 7, 'sie', 'kind_b'), e('e1', 'Mama'), e('e2', 'Papa', 'papa', 'er')], beziehungen: [...eltern('e1', ['k1', 'k2']), ...eltern('e2', ['k1', 'k2']), ...gesch(['k1', 'k2'])] },
  drei_allein: { mitglieder: [k('k1', 12, 'sie'), k('k2', 9, 'er'), k('k3', 5, 'name', 'kind_b'), e('e1', 'Papa', 'papa', 'er')], beziehungen: [...eltern('e1', ['k1', 'k2', 'k3']), ...gesch(['k1', 'k2', 'k3'])] },
  vier_zwei_muetter: { mitglieder: [k('k1', 13, 'er'), k('k2', 11, 'sie'), k('k3', 8, 'sie', 'kind_b'), k('k4', 4, 'er'), e('e1', 'Mama'), e('e2', 'Mami')], beziehungen: [...eltern('e1', ['k1', 'k2', 'k3', 'k4']), ...eltern('e2', ['k1', 'k2', 'k3', 'k4']), ...gesch(['k1', 'k2', 'k3', 'k4'])] },
  zwei_zwei_vaeter: { mitglieder: [k('k1', 9, 'sie'), k('k2', 6, 'er'), e('e1', 'Papa', 'papa', 'er'), e('e2', 'Papi', 'papa', 'er')], beziehungen: [...eltern('e1', ['k1', 'k2']), ...eltern('e2', ['k1', 'k2']), { von: 'k1', zu: 'k2', art: 'geschwister' }, { von: 'e2', zu: 'k2', art: 'elternteil', adoptiv: true }] },
  patchwork: { mitglieder: [k('k1', 10, 'er'), k('k2', 8, 'sie', 'kind_b'), k('k3', 3, 'sie'), e('e1', 'Mama'), e('e2', 'Thomas', 'papa', 'er'), e('e3', 'Papa', 'papa', 'er')],
    beziehungen: [...eltern('e1', ['k1', 'k3']), { von: 'e2', zu: 'k2', art: 'elternteil' }, { von: 'e2', zu: 'k3', art: 'elternteil' }, { von: 'e2', zu: 'k1', art: 'stiefelternteil' }, { von: 'e1', zu: 'k2', art: 'stiefelternteil' }, { von: 'e3', zu: 'k1', art: 'elternteil' },
      { von: 'k1', zu: 'k2', art: 'stiefgeschwister' }, { von: 'k1', zu: 'k3', art: 'halbgeschwister' }, { von: 'k2', zu: 'k3', art: 'halbgeschwister' }],
    haushalt: ['k1', 'k2', 'k3', 'e1', 'e2'] },
  generationen: { mitglieder: [k('k1', 9, 'er'), k('k2', 12, 'sie'), e('e1', 'Mama'), e('o1', 'Oma'), e('o2', 'Opa', 'papa', 'er')], beziehungen: [...eltern('e1', ['k1', 'k2']), ...gesch(['k1', 'k2']), ...['k1', 'k2'].flatMap((zu) => [{ von: 'o1', zu, art: 'grosselternteil' }, { von: 'o2', zu, art: 'grosselternteil' }])], chronist: 'o1' },
};

test('the default family is data, neutral, and loads without faults; nobody real in it', () => {
  const p = profilAus(daten);
  assert.deepEqual(fehlerFamilie(p, register), []);
  const f = ladeFamilie(p, register);
  assert.deepEqual(f.kinder().map((m) => f.name(m)), ['Kind A', 'Kind B'], 'empty names show the picture\'s name');
  assert.equal(f.elternAnrede('m1'), 'Mama? Papa'); assert.equal(f.chronist().anrede, 'Mama');
  assert.equal(f.rolle(f.get('m2'), 'm1'), 'kleine Schwester'); assert.equal(f.rolle(f.get('m1'), 'm2'), 'großer Bruder');
  assert.ok(p.mitglieder.every((m) => m.name === ''), 'the standard family has no names of its own: it shows the pictures\' names (real families live on the device)');
});

test('the seven families of the brief: valid, and every role answers only with someone who is there', () => {
  for (const [name, roh] of Object.entries(FAMILIEN)) {
    const p = normalisiere({ id: name, ...roh });
    assert.deepEqual(fehlerFamilie(p, register), [], name);
    const f = ladeFamilie(p, register);
    for (const ich of f.kinder()) {
      assert.equal(f.wer('ich', ich.id), ich);
      for (const r of ['elternteil', 'elternteil.2', 'geschwister', 'geschwister.juengstes', 'geschwister.aeltestes', 'grosseltern', 'chronist', 'erwachsen']) {
        const m = f.wer(r, ich.id);
        if (m) assert.ok(f.profil.mitglieder.includes(m), `${name}: ${r}`);
      }
      assert.ok(f.wer(['elternteil.2', 'elternteil', 'erwachsen'], ich.id), `${name}: a chain finds an adult`);
      assert.ok(f.elternAnrede(ich.id).length > 0);
      assert.ok(!f.geschwisterVon(ich.id).includes(ich));
    }
  }
});

test('roles: single parent, two mothers, two fathers, patchwork, grandparents', () => {
  const lade = (n) => ladeFamilie(normalisiere(FAMILIEN[n]), register);
  assert.equal(lade('einzelkind').wer('geschwister', 'k1'), null, 'an only child has no sibling: the line is left out');
  assert.equal(lade('drei_allein').wer('elternteil.2', 'k1'), null); assert.equal(lade('drei_allein').elternAnrede('k3'), 'Papa');
  assert.equal(lade('vier_zwei_muetter').elternAnrede('k4'), 'Mama? Mami');
  assert.equal(lade('vier_zwei_muetter').wer('geschwister.juengstes', 'k1').id, 'k4'); assert.equal(lade('vier_zwei_muetter').wer('geschwister.aeltestes', 'k4').id, 'k1');
  assert.equal(lade('zwei_zwei_vaeter').elternAnrede('k2'), 'Papa? Papi', 'an adoptive parent is a parent');
  const pw = lade('patchwork');
  assert.deepEqual(pw.elternVon('k1').map((m) => m.id), ['e1', 'e2', 'e3'], 'stepparent counts; the parent outside the household last');
  assert.equal(pw.elternAnrede('k1'), 'Mama? Thomas', 'only who lives here is called');
  assert.deepEqual(pw.geschwisterVon('k1').map((m) => m.id), ['k3', 'k2'], 'half and step siblings, youngest first');
  const g = lade('generationen');
  assert.equal(g.chronist().anrede, 'Oma', 'a grandparent can keep the chronicle');
  assert.equal(g.wer('grosseltern', 'k1').anrede, 'Oma'); assert.equal(g.wer('elternteil.2', 'k1'), null);
  assert.equal(g.rolle(g.get('k2'), 'k1'), 'große Schwester');
  assert.deepEqual(ladeFamilie(normalisiere(FAMILIEN.drei_allein), register).pronomen(ladeFamilie(normalisiere(FAMILIEN.drei_allein), register).get('k3')).er, 'Nk3', 'no pronoun: the name');
});

test('abilities come from age and character, never chosen; cards set the character', () => {
  assert.deepEqual(faehigkeiten({ art: 'kind', alter: 5 }), ['klein']);
  assert.ok(faehigkeiten({ art: 'kind', alter: 12, wesen: wesenAus(['traut_sich']) }).includes('stark'));
  assert.ok(faehigkeiten({ art: 'kind', alter: 9, wesen: wesenAus(['sieht_alles']) }).includes('spuernase'));
  assert.ok(faehigkeiten({ art: 'kind', alter: 9, wesen: wesenAus(['traut_sich']) }).includes('flink'));
  assert.deepEqual(faehigkeiten({ art: 'erwachsen' }), []);
  assert.equal(KAERTCHEN.length, 8);
  assert.equal(wesenAus(['traut_sich', 'vorsichtig']).mut, 0.5, 'two opposite cards cancel');
});

test('faults: unknown picture, edge to nobody, too many children, no adult; names cleaned', () => {
  const f = fehlerFamilie({ mitglieder: [k('a', 5, 'er', 'gibtsnicht'), k('b', 6, 'er'), k('c', 6, 'er'), k('d', 6, 'er'), k('x', 6, 'er')], beziehungen: [{ von: 'a', zu: 'zz', art: 'geschwister' }] }, register);
  assert.ok(f.some((t) => /gibt es nicht/.test(t)) && f.some((t) => /1 bis 4 Kinder/.test(t)) && f.some((t) => /Mitglied fehlt/.test(t)) && f.some((t) => /Erwachsene/.test(t)));
  const p = normalisiere({ mitglieder: [{ id: 'a', art: 'kind', name: '<b>{x}</b>Kai', alter: 40 }, { id: 'b', art: 'erwachsen', anrede: 'Mama' }], beziehungen: [{ von: 'b', zu: 'a', art: 'erfunden' }] });
  assert.equal(p.mitglieder[0].name, 'bx/bKai'); assert.equal(p.mitglieder[0].alter, 14); assert.deepEqual(p.beziehungen, []);
});

test('the builder: add and remove children and grown-ups, choose what they are to each other; the edges follow', async () => {
  const { kindDazu, erwachseneDazu, entferne, baukastenKanten, namenListe, naechsteId } = await import('../src/rpg/familie.js');
  let p = profilAus(daten);
  p = kindDazu(p, { figur: 'kind_b', alter: 4 }); p = kindDazu(p, { alter: 12 }); p = kindDazu(p);
  assert.equal(p.mitglieder.filter((m) => m.art === 'kind').length, 4, 'four at most');
  p = erwachseneDazu(p, { figur: 'mama', anrede: 'Oma', bezug: 'grosselternteil' });
  let f = ladeFamilie(p, register);
  assert.deepEqual(fehlerFamilie(p, register), []);
  assert.equal(f.wer('grosseltern', 'm1').anrede, 'Oma'); assert.equal(f.geschwisterVon('m1').length, 3);
  // a stepchild: marked, the sibling edges become step edges for it
  p = baukastenKanten({ ...p, mitglieder: p.mitglieder.map((m) => (m.id === 'm5' ? { ...m, geschwisterArt: 'stief' } : m)) });
  assert.ok(p.beziehungen.some((b) => b.art === 'stiefgeschwister' && (b.von === 'm5' || b.zu === 'm5')));
  // a single parent: the second one leaves; nobody leaves when they are the last
  p = entferne(p, 'm4'); f = ladeFamilie(p, register);
  assert.equal(f.elternAnrede('m1'), 'Mama'); assert.equal(f.wer('elternteil.2', 'm1'), null);
  assert.equal(entferne(entferne(p, 'm3'), 'm8').mitglieder.filter((m) => m.art === 'erwachsen').length, 1, 'the last grown-up stays');
  // two mothers, an adoptive one
  p = baukastenKanten({ ...p, mitglieder: [...p.mitglieder, { id: naechsteId(p), art: 'erwachsen', figur: 'mama', anrede: 'Mami', bezug: 'elternteil', adoptiv: true }], haushalt: [...p.haushalt, naechsteId(p)] });
  f = ladeFamilie(p, register);
  assert.equal(f.elternAnrede('m1'), 'Mama? Mami');
  assert.ok(p.beziehungen.some((b) => b.adoptiv));
  assert.ok(namenListe(f, 'm2').startsWith('Kind B, ') && namenListe(f, 'm2').includes(' und '), 'the one playing first, then the others');
  assert.equal(namenListe(ladeFamilie(normalisiere(FAMILIEN.einzelkind), register)), 'Nk1');
  assert.equal(namenListe(ladeFamilie(normalisiere(FAMILIEN.zwei_zwei), register), 'k2'), 'Nk2 und Nk1');
  assert.equal(namenListe(ladeFamilie(normalisiere(FAMILIEN.drei_allein), register)), 'Nk1, Nk2 und Nk3');
});

test('pets: in the household, never children or grown-ups; their kind is a role; at most four; any can leave', async () => {
  const { tierDazu, entferne, TIERARTEN } = await import('../src/rpg/familie.js');
  let p = profilAus(daten);
  p = tierDazu(p, { tierart: 'hund', name: 'Bello' }); p = tierDazu(p, { tierart: 'meerschweinchen' }); p = tierDazu(p, { tierart: 'katze' }); p = tierDazu(p, { tierart: 'fische' }); p = tierDazu(p);
  assert.equal(p.mitglieder.filter((m) => m.art === 'tier').length, 4, 'four at most');
  assert.deepEqual(fehlerFamilie(p, register), []);
  const f = ladeFamilie(p, register);
  assert.equal(f.kinder().length, 2); assert.equal(f.erwachsene().length, 2); assert.equal(f.tiere().length, 4);
  assert.equal(f.name(f.wer('hund')), 'Bello'); assert.equal(f.name(f.wer('kleintier')), 'Meerschweinchen', 'no name: the kind');
  assert.equal(f.wer('vogel'), null); assert.ok(f.faehig(f.wer('hund'), 'spuernase'));
  assert.ok(!TIERARTEN.katze.draussen && TIERARTEN.hund.draussen);
  const ohne = entferne(entferne(entferne(entferne(p, 'm5'), 'm6'), 'm7'), 'm8');
  assert.equal(ohne.mitglieder.filter((m) => m.art === 'tier').length, 0, 'the last pet can leave too');
});
