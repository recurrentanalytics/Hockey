// Der Spielstand des Rollenspiels (docs/rpg/PHASE1_ARCHITEKTUR.md): ein versioniertes Objekt, nur auf dem Gerät
// (src/engine/storage.js, Schlüssel `spielstand`). Er enthält, wer spielt (Figur, Name, Aussehen), das Zuhause, den
// Weltzustand, die Aufträge und den Gesprächsverlauf. Eine neue Version bringt eine Migration mit; ein alter Stand wird
// nie stillschweigend verworfen. Rein, unter Node getestet.
import { neueWelt } from './welt.js';

/** The save's version. */
export const SPIELSTAND_VERSION = 2;
const SCHLUESSEL = 'spielstand';

/** A fresh save. */
export function neuerSpielstand() {
  return { version: SPIELSTAND_VERSION, spieler: [], zuhause: null, welt: neueWelt(), auftraege: {}, dialoge: { verlauf: [], wahl: {} }, einstellungen: {} };
}

/** From version n to n + 1, one function each. */
const MIGRATIONEN = {
  // 1 → 2 (Stand 131): every player has a look (aussehen), and the settings that belong to the save have a place
  1: (s) => ({ ...s, spieler: (s.spieler ?? []).map((p) => ({ aussehen: {}, ...p })), einstellungen: s.einstellungen ?? {} }),
};

/** Bring a save of any older version up to date; a newer or broken one gives null (the caller keeps it untouched). */
export function migriere(stand) {
  if (!stand || typeof stand !== 'object' || !Number.isInteger(stand.version)) return null;
  if (stand.version > SPIELSTAND_VERSION) return null; // (from a newer game: not ours to touch)
  let s = structuredClone(stand);
  while (s.version < SPIELSTAND_VERSION) {
    const m = MIGRATIONEN[s.version]; if (!m) return null;
    s = { ...m(s), version: s.version + 1 };
  }
  const neu = neuerSpielstand();
  return { ...neu, ...s, welt: { ...neu.welt, ...s.welt }, dialoge: { ...neu.dialoge, ...s.dialoge } };
}

/**
 * Load from `speicher` ({ load(key, fallback), save(key, value) }, storage.js). Gives { stand, neu, unlesbar }: a save
 * that cannot be read is kept aside under `spielstand.alt` and the game starts fresh, never overwriting it unseen.
 */
export function ladeSpielstand(speicher) {
  const roh = speicher.load(SCHLUESSEL, null);
  if (roh == null) return { stand: neuerSpielstand(), neu: true, unlesbar: false };
  const s = migriere(roh);
  if (s) return { stand: s, neu: false, unlesbar: false };
  speicher.save(`${SCHLUESSEL}.alt`, roh);
  return { stand: neuerSpielstand(), neu: true, unlesbar: true };
}

/** Save (always the current version). */
export function speichereSpielstand(speicher, stand) {
  speicher.save(SCHLUESSEL, { ...stand, version: SPIELSTAND_VERSION });
}
