// Pure logic of the street autocomplete in the house choice (anzeige.js, hausWahl): suggestions, the marked row,
// splitting "Street 12" into street and house number, stepping through the number buttons. No DOM.
import { normal } from './hannover.js';

export const MAX_VORSCHLAEGE = 8;

/** Up to `n` street suggestions for the typed text; `strassen(text)` is the search (hannover.js, adressbuch.suche). */
export function vorschlaege(text, strassen, n = MAX_VORSCHLAEGE) {
  return String(text ?? '').trim() ? [...new Set(strassen(text) ?? [])].slice(0, n) : [];
}

/**
 * Move the marked row: `i` is the marked index or -1 (none), richtung 'hoch' | 'runter'; wraps around.
 * From "none", down marks the first row and up the last one. Returns -1 for an empty list.
 */
export function markiere(i, richtung, n) {
  if (n <= 0) return -1;
  if (richtung === 'runter') return (i + 1) % n;
  return i <= 0 ? n - 1 : i - 1;
}

/**
 * Split typed text into a street and a house number. `quelle`: { strassen(text) -> names, nummern(street) -> numbers }.
 * Returns { strasse, nr } with null where it is not clear: the street needs an exact match, or to be the only
 * candidate when a number follows; the number must exist on that street ("Lister Meile 12" -> both).
 */
export function zerlege(text, quelle) {
  const t = String(text ?? '').trim().replace(/\s+/g, ' ');
  const leer = { strasse: null, nr: null };
  if (!t) return leer;
  const waehle = (vorn, eindeutig) => {
    const k = quelle.strassen(vorn) ?? [], genau = k.find((s) => normal(s) === normal(vorn));
    return genau ?? (eindeutig && k.length === 1 ? k[0] : null);
  };
  const ganz = waehle(t, false);
  if (ganz) return { strasse: ganz, nr: null };
  const m = /^(.*\S) (\d+ ?[A-Za-z]?)$/.exec(t);
  if (!m) return leer;
  const strasse = waehle(m[1], true);
  if (!strasse) return leer;
  const key = m[2].replace(/ /g, '').toLowerCase();
  return { strasse, nr: (quelle.nummern(strasse) ?? []).find((n) => String(n).toLowerCase() === key) ?? null };
}

/** The next index among `n` number buttons laid out `breite` per row: left/right by one, up/down by a row; clamped. */
export function nummernSchritt(i, richtung, n, breite = 6) {
  if (n <= 0) return -1;
  const d = { links: -1, rechts: 1, hoch: -breite, runter: breite }[richtung] ?? 0;
  return Math.max(0, Math.min(n - 1, i + d));
}
