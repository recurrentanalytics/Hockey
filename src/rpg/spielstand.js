// Der Spielstand des Rollenspiels (docs/rpg/SCHEMA.md): ein versioniertes Objekt, nur auf dem Gerät
// (src/engine/storage.js, Schlüssel `spielstand`). Er enthält, wer spielt (Figur, Name, Aussehen; wie viele), das
// Zuhause (welches Haus), das Geschwisterkind (sein Alter), den Weltzustand (Kapitel, Mission, Uhr, Wetter, Schnee, getaute Stellen, Entdecktes und Geborgenes, offene
// Bereiche, Flags, die Antworten in Gesprächen), die Aufträge und ihren Verlauf, das offene Gespräch, wo das Kind war. Eine neue Version bringt eine Migration mit; ein alter Stand wird
// nie stillschweigend verworfen. Rein, unter Node getestet.
import { neueWelt } from './welt.js';

/** The save's version. */
export const SPIELSTAND_VERSION = 5;
const SCHLUESSEL = 'spielstand';

/** A fresh save. */
export function neuerSpielstand() {
  return { version: SPIELSTAND_VERSION, spieler: [], familie: null, plaetze: {}, zuhause: null, zuhauseRichtung: null, geschwister: { alter: null }, welt: neueWelt(), auftraege: {}, auftragsverlauf: [], dialoge: { verlauf: [], offen: null }, geschichte: {}, einstellungen: {} };
}

/** From version n to n + 1, one function each. */
const MIGRATIONEN = {
  // 1 → 2 (Stand 131): every player has a look (aussehen), and the settings that belong to the save have a place
  1: (s) => ({ ...s, spieler: (s.spieler ?? []).map((p) => ({ aussehen: {}, ...p })), einstellungen: s.einstellungen ?? {} }),
  // 2 → 3 (Stand 134): the prologue's quest is two (prologue.red_ball, prologue.homecoming) with new objective ids; the
  // world knows discovered and retrieved things, its clock, its snow, open areas, the answers given; the history begins
  2: (s) => {
    const w = s.welt ?? {}, alt = (s.auftraege ?? {})['prolog.roter_ball'], auftraege = { ...(s.auftraege ?? {}) };
    delete auftraege['prolog.roter_ball'];
    const geborgen = [...new Set((w.funde ?? []).map((f) => (f === 'roter_ball' ? 'roter_puck' : f)))];
    const entdeckt = [...new Set([...geborgen, ...(w.flags?.['regie.stille'] ? ['roter_puck'] : [])])];
    let mission = null;
    if (alt) {
      const [erst, heim] = prologNeu(alt);
      if (erst) auftraege['prologue.red_ball'] = erst;
      if (heim) auftraege['prologue.homecoming'] = heim;
      mission = erst?.aktiv ? 'prologue.red_ball' : heim?.aktiv ? 'prologue.homecoming' : null;
    }
    const wahlen = {}; for (const [k, v] of Object.entries(s.dialoge?.wahl ?? {})) if (Number.isInteger(v)) wahlen[k] = v;
    const { funde, ...welt } = w;
    return {
      ...s, auftraege, auftragsverlauf: [{ id: '*', was: 'migriert', von: 2 }],
      welt: { ...welt, geborgen, entdeckt, mission, stunde: w.stunde ?? 15, schnee: w.schnee ?? 1, offen: w.offen ?? [], veraendert: w.veraendert ?? [], wahlen: { ...wahlen, ...(w.wahlen ?? {}) } },
      dialoge: { verlauf: s.dialoge?.verlauf ?? [], offen: s.dialoge?.offen ?? null },
      geschichte: s.geschichte ?? {},
    };
  },
  // 3 → 4 (Stand 145): the story begins with a choice of the two children (with their ages) and of the house; what a
  // save already has counts as chosen (a story under way never asks again): the flags anfang.kinder and anfang.haus
  3: (s) => {
    const welt = s.welt ?? {}, flags = { ...(welt.flags ?? {}) }, a = s.auftraege ?? {};
    const unterwegs = ['prologue.red_ball', 'prologue.homecoming'].some((id) => a[id]?.aktiv || a[id]?.fertig);
    if ((s.spieler ?? []).length || unterwegs) flags['anfang.kinder'] = true;
    if (Array.isArray(s.zuhause) || unterwegs) flags['anfang.haus'] = true;
    return { ...s, spieler: (s.spieler ?? []).map((p) => ({ alter: null, ...p })), geschwister: s.geschwister ?? { alter: null }, welt: { ...welt, flags } };
  },
  // 4 → 5 (Stand 147): the family as data (src/rpg/familie.js): `familie` (a copy of the chosen profile: members, edges,
  // household) and `plaetze` (player place → member id). Built where the story starts (geschichte3.js, familieAusWahl:
  // the standard family with the children chosen before, their names from this device); here only the empty fields,
  // `spieler` and `geschwister` stay for one version
  4: (s) => ({ ...s, familie: s.familie ?? null, plaetze: s.plaetze ?? {} }),
};

/**
 * The prologue's progress of version 2 (one quest, prolog.roter_ball: losgehen, spielen | spur, boni, finden,
 * ausgraben, erwachen | aufheben, heim, zeigen) as the two quests of version 3. Returns [red_ball, homecoming].
 */
function prologNeu(alt) {
  const ERST = { losgehen: 'leave_home', spur: 'follow_trail', boni: 'reach_boni', finden: 'find_glow', ausgraben: 'excavate', erwachen: 'witness_awakening' };
  const ERST_REIHE = ['leave_home', 'follow_trail', 'reach_boni', 'find_glow', 'excavate', 'witness_awakening'];
  const HEIM = { aufheben: 'pick_up', heim: 'go_home', zeigen: 'show_family' }, HEIM_REIHE = ['pick_up', 'go_home', 'show_family'];
  const erledigt = alt.erledigt ?? [];
  const erst = new Set(erledigt.map((z) => ERST[z]).filter(Boolean));
  if (erledigt.includes('ausgraben')) erst.add('find_glow'); // (dug out: the glow was found)
  const heim = erledigt.map((z) => HEIM[z]).filter(Boolean);
  const nachHause = alt.fertig || heim.length > 0;
  if (nachHause) ERST_REIHE.forEach((z) => erst.add(z)); // (the puck in the hand: the first quest was over)
  const reihe = (liste, fertig) => ({ erledigt: liste, ziel: liste.length, fertig });
  const a = { aktiv: !!alt.aktiv && !nachHause, gescheitert: false, tag: null, ...reihe(ERST_REIHE.filter((z) => erst.has(z)), nachHause) };
  if (!alt.aktiv && !alt.fertig) return [null, null];
  if (!a.fertig) { a.ziel = ERST_REIHE.findIndex((z) => !erst.has(z) && z !== 'follow_trail'); if (a.ziel < 0) a.ziel = ERST_REIHE.length; }
  const b = nachHause ? { aktiv: !alt.fertig, gescheitert: false, tag: null, ...reihe(alt.fertig ? HEIM_REIHE : HEIM_REIHE.filter((z) => heim.includes(z)), !!alt.fertig) } : null;
  return [a, b];
}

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

/** A save as text, to keep or to move to another device (it holds the names given on this device). */
export function exportiere(stand) {
  return JSON.stringify({ ...stand, version: SPIELSTAND_VERSION });
}

/**
 * A save from text (exportiere, or an older version): migrated, or { fehler } when it is not one (never thrown).
 * Returns { stand } on success.
 */
export function importiere(text) {
  let roh; try { roh = JSON.parse(text); } catch { return { fehler: 'kein Spielstand (kein JSON)' }; }
  if (roh?.version > SPIELSTAND_VERSION) return { fehler: `Spielstand aus einer neueren Fassung (${roh.version})` };
  const stand = migriere(roh);
  return stand ? { stand } : { fehler: 'kein lesbarer Spielstand' };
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
