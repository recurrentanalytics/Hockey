// Der Kern des Familienbaukastens (baukasten.js): reine Rechnung ohne Seite, unter Node getestet
// (tests/baukasten.test.mjs). Die Familie als Foto: Es gibt eine kleine Auswahl an Figurenbildern (die Kandidaten:
// Kinderbilder, Erwachsenenbilder, Tiere mit Bild); ein Tipp holt eine Figur ins Bild oder nimmt sie wieder heraus.
// Das Datenmodell bleibt das aus familie.js, hier entstehen nur neue Profile daraus.
import { normalisiere, baukastenKanten, kindDazu, erwachseneDazu, tierDazu, entferne, TIERARTEN, GRENZEN, GROESSEN } from './familie.js';
import { ALTER, altersZahl } from './figuren.js';

/** What a first-time adult or child is called and said (the neutral standard family's own pictures). */
export const VORGABE = {
  mama: { anrede: 'Mama', pronomen: 'sie' }, papa: { anrede: 'Papa', pronomen: 'er' },
  kind_a: { pronomen: 'er' }, kind_b: { pronomen: 'sie' },
};
/** The forms of address one can flip through for a grown-up; what each is to the children, and how one speaks of them. */
export const ANREDE_WAHL = [
  { text: 'Mama', bezug: 'elternteil', pronomen: 'sie' }, { text: 'Papa', bezug: 'elternteil', pronomen: 'er' },
  { text: 'Mami', bezug: 'elternteil', pronomen: 'sie' }, { text: 'Papi', bezug: 'elternteil', pronomen: 'er' },
  { text: 'Oma', bezug: 'grosselternteil', pronomen: 'sie' }, { text: 'Opa', bezug: 'grosselternteil', pronomen: 'er' },
];

/** The pictures one can put in the photo: [{ key, art, figur | tierart, titel }]; pets only with a picture of their own. */
export function kandidaten({ kinderBilder = [], erwachseneBilder = [], tierarten = TIERARTEN } = {}) {
  return [
    ...kinderBilder.map((k) => ({ key: `kind:${k.id}`, art: 'kind', figur: k.id, titel: k.titel })),
    ...erwachseneBilder.map((k) => ({ key: `erwachsen:${k.id}`, art: 'erwachsen', figur: k.id, titel: k.titel })),
    ...Object.entries(tierarten).filter(([, t]) => t.bild).map(([id, t]) => ({ key: `tier:${id}`, art: 'tier', tierart: id, titel: t.titel })),
  ];
}

/** Which candidate a member shows: a child by its base picture (own looks keep the base), a grown-up by its picture, a pet by its kind. */
export const kandidatKey = (m) => (m.art === 'tier' ? `tier:${m.tierart}` : m.art === 'kind' ? `kind:${m.aussehen?.basis ?? m.figur}` : `erwachsen:${m.figur}`);
/** A member of the picture in the household? (Grown-ups living elsewhere are not in the photo.) */
export const imFoto = (p, m) => p.haushalt.includes(m.id);
export const imFotoListe = (p) => p.mitglieder.filter((m) => imFoto(p, m));
/** How many of this candidate are in the photo. */
export const zaehle = (p, k) => imFotoListe(p).filter((m) => kandidatKey(m) === k.key).length;
/** A member as the candidate would be before it is added (to draw it in the bank and the carousel). */
export const probe = (k, aussehen = {}) => ({ id: `probe_${k.key}`, art: k.art, figur: k.figur ?? null, tierart: k.tierart, name: '', alter: ALTER.standard, aussehen: { ...aussehen }, pronomen: 'name' });

/** The id of the member that is new in `neu` against `alt`. */
const neueId = (alt, neu) => { const v = new Set(alt.mitglieder.map((m) => m.id)); return neu.mitglieder.find((m) => !v.has(m.id))?.id ?? null; };

/** A candidate added to the photo: → { profil, id } (id null when a limit says no). `aussehen`: a child's own colours. */
export function dazuKandidat(profil, k, { aussehen = null } = {}) {
  const p = normalisiere(profil), v = VORGABE[k.figur] ?? {};
  let neu = p;
  if (k.art === 'kind') neu = kindDazu(p, { figur: k.figur, alter: ALTER.standard, pronomen: v.pronomen ?? 'name' });
  else if (k.art === 'erwachsen') neu = erwachseneDazu(p, { figur: k.figur, anrede: v.anrede ?? '', pronomen: v.pronomen ?? 'name' });
  else neu = tierDazu(p, { tierart: k.tierart });
  const id = neueId(p, neu);
  if (id && aussehen && Object.keys(aussehen).length && k.art === 'kind') neu = baukastenKanten({ ...neu, mitglieder: neu.mitglieder.map((m) => (m.id === id ? { ...m, figur: 'eigenes', aussehen: { basis: k.figur, ...aussehen } } : m)) });
  return { profil: neu, id };
}

/** The last member of a candidate taken out of the photo: → { profil, id } (id null when it is the last child or grown-up). */
export function wegKandidat(profil, k) {
  const p = normalisiere(profil), m = [...imFotoListe(p)].reverse().find((x) => kandidatKey(x) === k.key);
  if (!m) return { profil: p, id: null };
  const neu = entferne(p, m.id);
  return { profil: neu, id: neu.mitglieder.some((x) => x.id === m.id) ? null : m.id };
}

/** Another look for a member: the next (d = 1) or previous candidate of its kind (child, grown-up, pet). A new profile. */
export function wechsleBild(profil, id, d, liste) {
  const p = normalisiere(profil), m = p.mitglieder.find((x) => x.id === id); if (!m) return p;
  const gleiche = liste.filter((k) => k.art === m.art); if (gleiche.length < 2) return p;
  const i = Math.max(0, gleiche.findIndex((k) => k.key === kandidatKey(m))), k = gleiche[(i + d + gleiche.length) % gleiche.length];
  const set = (f) => baukastenKanten({ ...p, mitglieder: p.mitglieder.map((x) => (x.id === id ? { ...x, ...f } : x)) });
  if (m.art === 'tier') return set({ tierart: k.tierart });
  if (m.art === 'erwachsen') return set({ figur: k.figur });
  return Object.keys(m.aussehen ?? {}).some((x) => x !== 'basis') ? set({ figur: 'eigenes', aussehen: { ...m.aussehen, basis: k.figur } }) : set({ figur: k.figur, aussehen: {} });
}

/** The skin tones as the builder shows them when the data does not hand them over (names as in figuren.json, paletten.haut). */
export const HAUT_STANDARD = [
  { name: 'natur', farbe: '#edb47d' }, { name: 'porzellan', farbe: '#f8d7c0' }, { name: 'gold', farbe: '#dba46b' },
  { name: 'braun', farbe: '#ab7343' }, { name: 'dunkel', farbe: '#7b4b2d' }, { name: 'tiefbraun', farbe: '#56341f' },
];

/** A look for a member (group: haar, jacke, muetze, haut): a child is then an own child on its base picture; a grown-up
 *  keeps its picture and only takes the group (skin). Pets have none. */
export function setzeFarbe(profil, id, gruppe, name) {
  const p = normalisiere(profil), m = p.mitglieder.find((x) => x.id === id); if (!m || m.art === 'tier') return p;
  if (m.art === 'erwachsen') return baukastenKanten({ ...p, mitglieder: p.mitglieder.map((x) => (x.id === id ? { ...x, aussehen: { ...(x.aussehen ?? {}), [gruppe]: name } } : x)) });
  const basis = m.aussehen?.basis ?? m.figur;
  return baukastenKanten({ ...p, mitglieder: p.mitglieder.map((x) => (x.id === id ? { ...x, figur: 'eigenes', aussehen: { basis, ...(m.aussehen ?? {}), [gruppe]: name } } : x)) });
}

/** A grown-up's form of address flipped (Mama, Papa, Mami, Papi, Oma, Opa) with what it is to the children and how one speaks of it. */
export function setzeAnrede(profil, id, d) {
  const p = normalisiere(profil), m = p.mitglieder.find((x) => x.id === id); if (!m || m.art !== 'erwachsen') return p;
  const i = ANREDE_WAHL.findIndex((a) => a.text === m.anrede), a = ANREDE_WAHL[(i < 0 ? (d > 0 ? 0 : ANREDE_WAHL.length - 1) : (i + d + ANREDE_WAHL.length) % ANREDE_WAHL.length)];
  return baukastenKanten({ ...p, mitglieder: p.mitglieder.map((x) => (x.id === id ? { ...x, anrede: a.text, bezug: a.bezug, pronomen: a.pronomen } : x)) });
}

/** A grown-up's size flipped: klein, mittel, groß (a whole figure scaled). */
export function setzeGroesse(profil, id, d) {
  const p = normalisiere(profil), liste = Object.keys(GROESSEN);
  return normalisiere({ ...p, mitglieder: p.mitglieder.map((m) => (m.id === id && m.art === 'erwachsen' ? { ...m, groesse: liste[(Math.max(0, liste.indexOf(m.groesse ?? 'mittel')) + d + liste.length) % liste.length] } : m)) });
}

/** Age ±1 in the allowed range. */
export function setzeAlter(profil, id, d) {
  const p = normalisiere(profil);
  return normalisiere({ ...p, mitglieder: p.mitglieder.map((m) => (m.id === id && m.art === 'kind' ? { ...m, alter: altersZahl(m.alter + d) ?? m.alter } : m)) });
}

/** The same profile with one more of the selected member (a copy: its look, a new place). */
export function nocheins(profil, id) {
  const p = normalisiere(profil), m = p.mitglieder.find((x) => x.id === id); if (!m) return { profil: p, id: null };
  const k = { key: kandidatKey(m), art: m.art, figur: m.art === 'tier' ? null : m.aussehen?.basis ?? m.figur, tierart: m.tierart };
  return dazuKandidat(p, k, { aussehen: m.art === 'kind' ? Object.fromEntries(Object.entries(m.aussehen ?? {}).filter(([g]) => g !== 'basis')) : null });
}

/** Whether a limit stops one more of this kind. */
export const voll = (p, art) => (art === 'kind' ? p.mitglieder.filter((m) => m.art === 'kind').length >= GRENZEN.kinder[1] : art === 'tier' ? p.mitglieder.filter((m) => m.art === 'tier').length >= GRENZEN.tiere[1] : p.mitglieder.filter((m) => m.art === 'erwachsen' && p.haushalt.includes(m.id)).length >= GRENZEN.erwachsene[1]);

/** The photo's order, left to right: grown-ups, children (the one playing first), pets. */
export const fotoOrdnung = (p, ich = null) => [
  ...imFotoListe(p).filter((m) => m.art === 'erwachsen'),
  ...imFotoListe(p).filter((m) => m.art === 'kind').sort((a, b) => (b.id === ich) - (a.id === ich)),
  ...imFotoListe(p).filter((m) => m.art === 'tier'),
];

/**
 * Where the family stands on the ellipse (a rug seen from above): the one in front (`vorn`, an index) big at the bottom
 * middle, the others spread over a wide arc up and behind, the next one (index + 1) front right, the previous one front
 * left. Further back means higher, smaller and paler; nobody stands behind the front one (the band straight behind
 * the front one, 150 … 210 degrees, stays empty). For each index: { x (−1 … 1, right is plus), tiefe (0 front … 1 back), skala (1 for the front one,
 * 0.42 … 0.62 for the others), blass (1 … 0.75: opacity), vorn }.
 */
export function kreisPlaetze(n, vorn = 0) {
  const aus = new Array(Math.max(0, n)), m = n - 1;
  if (n < 1) return aus;
  const v = ((vorn % n) + n) % n;
  aus[v] = { x: 0, tiefe: 0, skala: 1, blass: 1, vorn: true };
  // right half (the next ones, 38 … 150 degrees), left half (the last ones, 210 … 322): the band straight behind the front one stays empty
  const rechts = Math.ceil(m / 2), links = m - rechts;
  for (let j = 0; j < m; j++) {
    const i = j < rechts ? j : j - rechts, grad = j < rechts ? (rechts === 1 ? 38 : 38 + (112 * i) / (rechts - 1)) : (links === 1 ? 322 : 210 + (112 * i) / (links - 1));
    const phi = (grad * Math.PI) / 180, tiefe = (1 - Math.cos(phi)) / 2;
    aus[(v + 1 + j) % n] = { x: Math.sin(phi), tiefe, skala: 0.62 - 0.2 * tiefe, blass: 1 - 0.25 * tiefe, vorn: false };
  }
  return aus;
}
