// Die Familie als Daten (docs/familie/FAMILIENSYSTEM.md, lokal): ein Familienprofil mit Mitgliedern (stabile IDs, Kind
// oder erwachsen, Bild, Name, Alter, Pronomen, Anrede, Wesen), getypten Beziehungen, Haushalt und Chronist. Jede
// Familienform ist nur andere Daten: Alleinerziehende, zwei Mütter, zwei Väter, Patchwork, mehrere Generationen. Die
// Geschichte fragt hier nach Rollen („das zweite Elternteil“, „das jüngste Geschwisterkind“), nie nach festen Figuren.
// Biologie wird nicht gespeichert; „adoptiert“ ist eine Eigenschaft der Kante. Rein, unter Node getestet
// (tests/familie.test.mjs). Echte Namen stehen nie hier: das Standardprofil ist neutral (familien.json), die eigene
// Familie ein Profil auf dem Gerät.
import { altersZahl, ALTER } from './figuren.js';

/** The kinds of a relationship, as directed edges `von` → `zu`. Siblings are read both ways. */
export const KANTEN = {
  elternteil: 'ist Elternteil von', stiefelternteil: 'ist Stiefelternteil von', grosselternteil: 'ist Großelternteil von',
  geschwister: 'ist Geschwister von', halbgeschwister: 'ist Halbgeschwister von', stiefgeschwister: 'ist Stiefgeschwister von',
  bezugsperson: 'ist Bezugsperson von',
};
const GESCHWISTER = ['geschwister', 'halbgeschwister', 'stiefgeschwister'];
const ELTERN = ['elternteil', 'stiefelternteil'];

/** How tall a grown-up stands (a whole figure scaled, pixels kept sharp); a child's size comes from its age (figuren.js). */
export const GROESSEN = { klein: 0.9, mittel: 1, gross: 1.1 };
/** The factor of a member's size: grown-ups by `groesse` (none: medium), everyone else 1. */
export const groesseFaktor = (m) => (m?.art === 'erwachsen' ? GROESSEN[m.groesse] ?? 1 : 1);

/** How many: the model has no limit, the picture and the living room do. */
export const GRENZEN = { kinder: [1, 4], erwachsene: [1, 6], tiere: [0, 4] };

/** The pets a family can have (30.11.): never grey (only the grown-ups are); whether they come outside, what they can
 * do, and which group a story line can ask for (kleintier, vogel). Pictures come when the owner has chosen them. */
export const TIERARTEN = {
  hund: { titel: 'Hund', draussen: true, faehig: ['spuernase'], bild: 'character.tier.hund' },
  katze: { titel: 'Katze', draussen: false, faehig: [] },
  kaninchen: { titel: 'Kaninchen', draussen: false, faehig: [], gruppe: 'kleintier', bild: 'character.tier.kaninchen' },
  meerschweinchen: { titel: 'Meerschweinchen', draussen: false, faehig: [], gruppe: 'kleintier' },
  hamster: { titel: 'Hamster', draussen: false, faehig: [], gruppe: 'kleintier' },
  wellensittich: { titel: 'Wellensittich', draussen: false, faehig: [], gruppe: 'vogel' },
  fische: { titel: 'Fische', draussen: false, faehig: [] },
};

/** The pronouns a member can have; `name`: none, the name is said instead. */
export const PRONOMEN = {
  er: { er: 'er', ihn: 'ihn', ihm: 'ihm', sein: 'sein' },
  sie: { er: 'sie', ihn: 'sie', ihm: 'ihr', sein: 'ihr' },
  name: null,
};

/** The four sides of a character (0 … 1), and the little cards the family builder offers for them (two per child). */
export const WESEN = ['mut', 'neugier', 'achtsam', 'geduld'];
export const KAERTCHEN = [
  { id: 'traut_sich', text: 'traut sich was', wesen: { mut: 1 } }, { id: 'vorsichtig', text: 'passt gut auf', wesen: { mut: -1 } },
  { id: 'neugierig', text: 'will alles wissen', wesen: { neugier: 1 } }, { id: 'praktisch', text: 'packt einfach an', wesen: { neugier: -1 } },
  { id: 'sieht_alles', text: 'sieht alles', wesen: { achtsam: 1 } }, { id: 'traeumt', text: 'träumt gern', wesen: { achtsam: -1 } },
  { id: 'kann_warten', text: 'kann warten', wesen: { geduld: 1 } }, { id: 'zappelig', text: 'kann nicht stillsitzen', wesen: { geduld: -1 } },
];
/** A character's sides from its cards: 0.5 each, a card moves its side by 0.3 either way. */
export function wesenAus(kaertchen = []) {
  const w = Object.fromEntries(WESEN.map((k) => [k, 0.5]));
  for (const id of kaertchen) { const k = KAERTCHEN.find((x) => x.id === id); if (k) for (const [s, r] of Object.entries(k.wesen)) w[s] = Math.max(0, Math.min(1, w[s] + 0.3 * r)); }
  return w;
}

/**
 * What a child can do, from its age and its sides (never chosen): klein (through gaps, ≤ 7), stark (heavier things,
 * ≥ 11), flink (over things, 7–12 and bold or restless), spuernase (hidden traces, watchful), mutig (dares). A list.
 */
export function faehigkeiten(m) {
  if (m?.art === 'tier') return [...(TIERARTEN[m.tierart]?.faehig ?? [])];
  if (!m || m.art !== 'kind') return [];
  const a = altersZahl(m.alter) ?? ALTER.standard, w = { ...wesenAus(), ...(m.wesen ?? {}) }, f = [];
  if (a <= 7) f.push('klein');
  if (a >= 11) f.push('stark');
  if (a >= 7 && a <= 12 && (w.mut >= 0.65 || w.geduld <= 0.35)) f.push('flink');
  if (w.achtsam >= 0.7) f.push('spuernase');
  if (w.mut >= 0.7) f.push('mutig');
  return f;
}

const sauber = (s, n = 24) => String(s ?? '').replace(/[{}<>]/g, '').slice(0, n).trim();

/** A profile made safe: known kinds, clean names, ages in range, known edges between existing members. A new object. */
export function normalisiere(p) {
  const mitglieder = (p?.mitglieder ?? []).filter((m) => m && typeof m.id === 'string' && /^[a-z0-9_]{1,16}$/i.test(m.id)).map((m) => (m.art === 'tier' ? {
    id: m.id, art: 'tier', tierart: m.tierart in TIERARTEN ? m.tierart : 'hund', name: sauber(m.name), figur: sauber(m.figur, 40) || null, pronomen: 'name',
  } : {
    id: m.id, art: m.art === 'erwachsen' ? 'erwachsen' : 'kind', figur: sauber(m.figur, 40) || null, name: sauber(m.name),
    ...(m.einrichtung && typeof m.einrichtung.id === 'string' && Array.isArray(m.einrichtung.ort) ? { einrichtung: { id: m.einrichtung.id, name: sauber(m.einrichtung.name, 80), ort: m.einrichtung.ort.slice(0, 2).map(Number) } } : {}), // (Krippe, Kita or school: hannover.js; on the device only)
    ...(m.art === 'erwachsen' ? { anrede: sauber(m.anrede) || null, ...(m.groesse in GROESSEN && m.groesse !== 'mittel' ? { groesse: m.groesse } : {}), ...(m.bezug in BEZUG ? { bezug: m.bezug } : {}), ...(m.adoptiv ? { adoptiv: true } : {}) } : { ...(m.geschwisterArt in GESCHWISTERART ? { geschwisterArt: m.geschwisterArt } : {}), alter: altersZahl(m.alter) ?? ALTER.standard, wesen: { ...wesenAus(m.kaertchen), ...pick(m.wesen) }, kaertchen: (m.kaertchen ?? []).filter((k) => KAERTCHEN.some((x) => x.id === k)).slice(0, 2) }),
    pronomen: m.pronomen in PRONOMEN ? m.pronomen : 'name', aussehen: m.aussehen && typeof m.aussehen === 'object' ? { ...m.aussehen } : {},
  }));
  const ids = new Set(mitglieder.map((m) => m.id));
  const beziehungen = [];
  for (const b of p?.beziehungen ?? []) { // (the same edge twice is one; adoptive if either says so)
    if (!b || !ids.has(b.von) || !ids.has(b.zu) || b.von === b.zu || !(b.art in KANTEN)) continue;
    const da = beziehungen.find((x) => x.von === b.von && x.zu === b.zu && x.art === b.art);
    if (da) { if (b.adoptiv) da.adoptiv = true; } else beziehungen.push({ von: b.von, zu: b.zu, art: b.art, ...(b.adoptiv ? { adoptiv: true } : {}) });
  }
  const haushalt = (p?.haushalt ?? mitglieder.map((m) => m.id)).filter((id) => ids.has(id));
  return { id: sauber(p?.id, 40) || 'familie', name: sauber(p?.name, 40), mitglieder, beziehungen, haushalt, chronist: ids.has(p?.chronist) ? p.chronist : null, zuhause: Array.isArray(p?.zuhause) && p.zuhause.length === 2 && p.zuhause.every(Number.isFinite) ? [...p.zuhause] : null };
}
const pick = (w) => Object.fromEntries(WESEN.filter((k) => Number.isFinite(w?.[k])).map((k) => [k, Math.max(0, Math.min(1, w[k]))]));

/** What is wrong with a profile (messages; empty when fine). `register`: figurenRegister, to know the pictures. */
export function fehlerFamilie(p, register = null) {
  const f = [], ms = p?.mitglieder ?? [], ids = new Set();
  for (const m of ms) {
    if (!m?.id) { f.push('ein Mitglied ohne id'); continue; }
    if (ids.has(m.id)) f.push(`${m.id}: doppelt`); ids.add(m.id);
    if (!['kind', 'erwachsen', 'tier'].includes(m.art)) f.push(`${m.id}: art ist kind, erwachsen oder tier`);
    if (m.art === 'tier' && !(m.tierart in TIERARTEN)) f.push(`${m.id}: Tierart „${m.tierart}“ gibt es nicht`);
    if (register && m.figur && !register.hat(m.figur)) f.push(`${m.id}: Figur „${m.figur}“ gibt es nicht`);
    if (m.pronomen && !(m.pronomen in PRONOMEN)) f.push(`${m.id}: Pronomen er, sie oder name`);
  }
  const kinder = ms.filter((m) => m.art === 'kind'), haushalt = p?.haushalt ?? ms.map((m) => m.id);
  if (kinder.length < GRENZEN.kinder[0] || kinder.length > GRENZEN.kinder[1]) f.push(`1 bis 4 Kinder (sind ${kinder.length})`);
  const erw = ms.filter((m) => m.art === 'erwachsen' && haushalt.includes(m.id));
  if (erw.length < GRENZEN.erwachsene[0] || erw.length > GRENZEN.erwachsene[1]) f.push(`1 bis 6 Erwachsene im Haushalt (sind ${erw.length})`);
  if (ms.filter((m) => m.art === 'tier').length > GRENZEN.tiere[1]) f.push('höchstens 4 Tiere');
  for (const b of p?.beziehungen ?? []) {
    if (!(b.art in KANTEN)) f.push(`Beziehung „${b.art}“ gibt es nicht`);
    if (!ids.has(b.von) || !ids.has(b.zu)) f.push(`Beziehung ${b.von} → ${b.zu}: Mitglied fehlt`);
  }
  for (const id of haushalt) if (!ids.has(id)) f.push(`Haushalt: ${id} fehlt`);
  if (p?.chronist && !ids.has(p.chronist)) f.push(`Chronist ${p.chronist} fehlt`);
  return f;
}

/**
 * A family to ask: `profil` (normalised), `register` for display names. Questions are relative to `ich` (the child
 * playing). Returns { profil, mitglieder, get, kinder, erwachsene, haushalt, elternVon, geschwisterVon, grosselternVon,
 * chronist, wer(ausdruck, ich), name(m), anrede(m), elternAnrede(ich), pronomen(m), rolle(m, ich), faehig(m, f) }.
 */
export function ladeFamilie(profil, register = null) {
  const p = normalisiere(profil), byId = new Map(p.mitglieder.map((m) => [m.id, m]));
  const kanten = (art, richtung, id) => p.beziehungen.filter((b) => art.includes(b.art) && b[richtung] === id);
  const imHaushalt = (m) => p.haushalt.includes(m.id);
  const fam = {
    profil: p,
    get mitglieder() { return p.mitglieder; },
    get: (id) => byId.get(id) ?? null,
    kinder: () => p.mitglieder.filter((m) => m.art === 'kind'),
    erwachsene: () => p.mitglieder.filter((m) => m.art === 'erwachsen'),
    /** The pets of the household (familie: they never count as children or grown-ups). */
    tiere: () => p.mitglieder.filter((m) => m.art === 'tier' && imHaushalt(m)),
    haushalt: () => p.haushalt.map((id) => byId.get(id)),
    /** The parents of a child: elternteil and stiefelternteil edges, the household's first (the profile's order). */
    elternVon: (id) => { const e = [...new Set(kanten(ELTERN, 'zu', id).map((b) => b.von))].map((x) => byId.get(x)); return e.sort((a, b) => imHaushalt(b) - imHaushalt(a) || p.mitglieder.indexOf(a) - p.mitglieder.indexOf(b)); },
    /** The siblings (any kind, either direction), youngest first. */
    geschwisterVon: (id) => [...new Set([...kanten(GESCHWISTER, 'von', id).map((b) => b.zu), ...kanten(GESCHWISTER, 'zu', id).map((b) => b.von)])].map((x) => byId.get(x)).sort((a, b) => (a.alter ?? 99) - (b.alter ?? 99)),
    grosselternVon: (id) => kanten(['grosselternteil'], 'zu', id).map((b) => byId.get(b.von)),
    bezugspersonenVon: (id) => kanten(['bezugsperson'], 'zu', id).map((b) => byId.get(b.von)),
    /** Who keeps the chronicle: the profile's, else the first parent in the household, else any adult. */
    chronist: () => byId.get(p.chronist) ?? fam.erwachsene().find(imHaushalt) ?? fam.erwachsene()[0] ?? null,
    /**
     * A role, seen from `ich` (an id): ich, kind.N, elternteil, elternteil.N, geschwister, geschwister.N,
     * geschwister.juengstes, geschwister.aeltestes, grosseltern, bezugsperson, chronist, erwachsen, or a member id.
     * A list is a chain: the first that exists. Null when nobody has the role (the story then leaves the line out).
     */
    wer(ausdruck, ich = null) {
      if (Array.isArray(ausdruck)) { for (const a of ausdruck) { const m = fam.wer(a, ich); if (m) return m; } return null; }
      const ichId = ich ?? fam.kinder()[0]?.id;
      const [rolle, n] = String(ausdruck).split('.'), nr = Number(n) || 1;
      const nimm = (liste) => (n === 'juengstes' ? liste[0] : n === 'aeltestes' ? liste[liste.length - 1] : liste[nr - 1]) ?? null;
      switch (rolle) {
        case 'ich': return byId.get(ichId) ?? null;
        case 'kind': return fam.kinder()[nr - 1] ?? null;
        case 'elternteil': return nimm(fam.elternVon(ichId));
        case 'geschwister': return nimm(fam.geschwisterVon(ichId));
        case 'grosseltern': return nimm(fam.grosselternVon(ichId));
        case 'bezugsperson': return nimm(fam.bezugspersonenVon(ichId));
        case 'chronist': return fam.chronist();
        case 'erwachsen': return nimm(fam.erwachsene().filter(imHaushalt));
        case 'haustier': return nimm(fam.tiere());
        case 'kleintier': case 'vogel': return nimm(fam.tiere().filter((t) => TIERARTEN[t.tierart].gruppe === rolle));
        default: return rolle in TIERARTEN ? nimm(fam.tiere().filter((t) => t.tierart === rolle)) : byId.get(ausdruck) ?? null;
      }
    },
    /** The name shown: the given one, else the picture's display name. */
    name: (m) => (m ? m.name || (m.art === 'tier' ? TIERARTEN[m.tierart].titel : register?.get(m.figur)?.anzeige) || (m.art === 'kind' ? 'Kind' : 'Erwachsene') : null),
    /** How a child calls an adult: the profile's form („Mama“, „Papi“, „Oma“), else the name. */
    anrede: (m) => (m ? (m.art === 'erwachsen' ? m.anrede || fam.name(m) : fam.name(m)) : null),
    /** All parents of `ich` called at once: „Mama? Papa“, „Mama? Mami“, or just „Papa“. */
    elternAnrede: (ich = null) => { const e = fam.elternVon(ich ?? fam.kinder()[0]?.id).filter(imHaushalt); return (e.length ? e : fam.erwachsene().filter(imHaushalt)).map((m) => fam.anrede(m)).join('? '); },
    /** A member's pronouns ({ er, ihn, ihm, sein }); with `name`, its name in every place. */
    pronomen: (m) => { const x = PRONOMEN[m?.pronomen]; if (x) return x; const nm = fam.name(m); return { er: nm, ihn: nm, ihm: nm, sein: `${nm}s` }; },
    /** What a member is to `ich`, in words: „großer Bruder“, „kleine Schwester“, „Geschwisterkind“, „Mama“ … */
    rolle(m, ich = null) {
      if (!m) return null;
      const ichM = byId.get(ich ?? fam.kinder()[0]?.id);
      if (m.art === 'erwachsen') return fam.anrede(m);
      if (!ichM || m.id === ichM.id) return null;
      const gross = (m.alter ?? 0) > (ichM.alter ?? 0), wort = m.pronomen === 'er' ? 'Bruder' : m.pronomen === 'sie' ? 'Schwester' : 'Geschwisterkind';
      return wort === 'Geschwisterkind' ? (gross ? 'großes Geschwisterkind' : 'kleines Geschwisterkind') : `${gross ? 'große' : 'kleine'}${wort === 'Bruder' ? 'r' : ''} ${wort}`;
    },
    faehig: (m, f) => faehigkeiten(m).includes(f),
  };
  return fam;
}

// ------------------------------------------------------------------ the family builder (baukasten.js)

/** What a grown-up is to the children, in the builder (one choice for all children of the household). */
export const BEZUG = { elternteil: 'Elternteil', stiefelternteil: 'Stiefelternteil', grosselternteil: 'Großelternteil', bezugsperson: 'Bezugsperson' };
/** What a child is to the others, in the builder: a sibling, a half or a step sibling. */
export const GESCHWISTERART = { geschwister: 'Geschwister', halb: 'Halbgeschwister', stief: 'Stiefgeschwister' };
/** Forms of address to tap in the builder (any other can be typed). */
export const ANREDEN = ['Mama', 'Papa', 'Mami', 'Papi', 'Oma', 'Opa'];

/**
 * The edges from the builder's choices: each grown-up with `bezug` to every child (adoptive as chosen), the children
 * pairwise siblings (half or step when either of the two is marked so). Members without `bezug` keep their edges from
 * the data. A new profile.
 */
export function baukastenKanten(profil) {
  const p = normalisiere(profil), kinder = p.mitglieder.filter((m) => m.art === 'kind');
  const gewaehlt = new Set(p.mitglieder.filter((m) => m.art === 'erwachsen' && m.bezug).map((m) => m.id));
  const behalten = p.beziehungen.filter((b) => !gewaehlt.has(b.von) && !(kinder.some((k) => k.id === b.von) && kinder.some((k) => k.id === b.zu)));
  const neu = [];
  for (const e of p.mitglieder) if (gewaehlt.has(e.id)) for (const k of kinder) neu.push({ von: e.id, zu: k.id, art: e.bezug, ...(e.adoptiv && e.bezug === 'elternteil' ? { adoptiv: true } : {}) });
  for (let i = 0; i < kinder.length; i++) for (let j = i + 1; j < kinder.length; j++) {
    const a = kinder[i].geschwisterArt, b = kinder[j].geschwisterArt;
    neu.push({ von: kinder[i].id, zu: kinder[j].id, art: a === 'stief' || b === 'stief' ? 'stiefgeschwister' : a === 'halb' || b === 'halb' ? 'halbgeschwister' : 'geschwister' });
  }
  return normalisiere({ ...p, beziehungen: [...behalten, ...neu] });
}

/** The next free member id (m1, m2 …). */
export const naechsteId = (p) => { let n = 1; const ids = new Set((p?.mitglieder ?? []).map((m) => m.id)); while (ids.has(`m${n}`)) n++; return `m${n}`; };

/** A child added (as long as there are fewer than four): a picture, an age; it lives in the household. */
export function kindDazu(profil, { figur = 'kind_a', alter = ALTER.standard, pronomen = 'name' } = {}) {
  const p = normalisiere(profil);
  if (p.mitglieder.filter((m) => m.art === 'kind').length >= GRENZEN.kinder[1]) return p;
  const id = naechsteId(p);
  return baukastenKanten({ ...p, mitglieder: [...p.mitglieder, { id, art: 'kind', figur, name: '', alter, pronomen }], haushalt: [...p.haushalt, id] });
}

/** A grown-up added (up to six in the household): a picture, a form of address, what it is to the children. */
export function erwachseneDazu(profil, { figur = 'mama', anrede = '', bezug = 'elternteil', pronomen = 'name' } = {}) {
  const p = normalisiere(profil);
  if (p.mitglieder.filter((m) => m.art === 'erwachsen' && p.haushalt.includes(m.id)).length >= GRENZEN.erwachsene[1]) return p;
  const id = naechsteId(p);
  return baukastenKanten({ ...p, mitglieder: [...p.mitglieder, { id, art: 'erwachsen', figur, anrede, bezug, pronomen }], haushalt: [...p.haushalt, id] });
}

/** A pet added (up to four): a kind and a name; it lives in the household. */
export function tierDazu(profil, { tierart = 'hund', name = '' } = {}) {
  const p = normalisiere(profil);
  if (p.mitglieder.filter((m) => m.art === 'tier').length >= GRENZEN.tiere[1]) return p;
  const id = naechsteId(p);
  return normalisiere({ ...p, mitglieder: [...p.mitglieder, { id, art: 'tier', tierart, name }], haushalt: [...p.haushalt, id] });
}

/** A member taken out, with its edges; never the last child, never the last grown-up of the household (pets: any). */
export function entferne(profil, id) {
  const p = normalisiere(profil), m = p.mitglieder.find((x) => x.id === id); if (!m) return p;
  const gleiche = p.mitglieder.filter((x) => x.art === m.art && (m.art !== 'erwachsen' || p.haushalt.includes(x.id)));
  if (m.art !== 'tier' && gleiche.length <= 1) return p;
  return normalisiere({ ...p, mitglieder: p.mitglieder.filter((x) => x.id !== id), beziehungen: p.beziehungen.filter((b) => b.von !== id && b.zu !== id), haushalt: p.haushalt.filter((x) => x !== id), chronist: p.chronist === id ? null : p.chronist });
}

/** The children's names said together, the one playing first: „Mika“, „Mika und Ida“, „Mika, Ida und Ole“. */
export function namenListe(fam, ich = null) {
  const k = fam.kinder(), erst = k.find((m) => m.id === ich) ?? k[0], liste = [erst, ...k.filter((m) => m !== erst)].map((m) => fam.name(m));
  return liste.length < 2 ? liste[0] ?? '' : `${liste.slice(0, -1).join(', ')} und ${liste.at(-1)}`;
}

/** Profiles from data (familien.json): { standard, profile: { id: profil } } → the one asked for, else the standard. */
export const profilAus = (daten, id = null) => normalisiere(daten?.profile?.[id ?? daten?.standard] ?? Object.values(daten?.profile ?? {})[0]);
