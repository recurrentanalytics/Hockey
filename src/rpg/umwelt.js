// Die Umwelt der Geschichte (docs/rpg/SCHEMA.md, Weltzustand): Uhr und Tageszeit, Jahreszeit, Schnee an einem Ort,
// allmähliches Tauen, Übergänge des Wetters, Bereiche, die sich öffnen, und Veränderungen, die die Geschichte an der
// Welt vornimmt. Hier stehen die Schnittstellen und ihre einfachste Fassung, keine Simulation der Jahreszeiten: Was die
// Welt davon zeigt, entscheidet der Adapter (src/drei/geschichte3.js). Rein, unter Node getestet. Alle Orte in
// Platzmetern [a, b] (rahmen.json).

/** The part of the day at an hour (0 … 24): morgen 6–10, tag 10–17, abend 17–21, nacht. */
export function tageszeit(stunde) {
  const h = ((stunde % 24) + 24) % 24;
  return h >= 6 && h < 10 ? 'morgen' : h >= 10 && h < 17 ? 'tag' : h >= 17 && h < 21 ? 'abend' : 'nacht';
}

/** The season of a day of the year (1 … 365), northern half: by the meteorological months. */
export function jahreszeit(tagImJahr) {
  const t = ((Math.round(tagImJahr) - 1) % 365 + 365) % 365 + 1;
  return t < 60 || t >= 335 ? 'winter' : t < 152 ? 'fruehling' : t < 244 ? 'sommer' : 'herbst';
}

/** The clock moved on by `stunden`: { tag, stunde } (a day ends at 24). */
export function vergehe({ tag = 1, stunde = 15 }, stunden) {
  const alle = (tag - 1) * 24 + stunde + Math.max(0, stunden);
  return { tag: Math.floor(alle / 24) + 1, stunde: Math.round((alle % 24) * 100) / 100 };
}

/**
 * How much snow lies at `ort` (0 … 1): the world's cover (`schnee`), less where it has melted. A melted circle is
 * bare inside; its edge is soft over `rand` metres, so a circle that grows melts the ground step by step.
 */
export function schneeBei({ schnee = 1, getaut = [] }, ort, rand = 1.5) {
  let s = schnee;
  for (const g of getaut) {
    const d = Math.hypot(ort[0] - g.mitte[0], ort[1] - g.mitte[1]), frei = Math.min(1, Math.max(0, (g.radius + rand - d) / rand));
    s = Math.min(s, schnee * (1 - frei));
  }
  return Math.max(0, s);
}

/**
 * Gradual snowmelt: melted circles with a target (`ziel` m) and a pace (`je_stunde` m) grow towards it as `stunden`
 * pass. Returns the new list (the others stay as they are).
 */
export function schmelze(getaut, stunden) {
  return getaut.map((g) => (g.ziel > g.radius && g.je_stunde > 0 ? { ...g, radius: Math.min(g.ziel, g.radius + g.je_stunde * stunden) } : g));
}

/** A weather between two (`anteil` 0 … 1): { sturm, schnee } blended, the look of the nearer one. */
export function wetterUebergang(von, nach, anteil) {
  const a = Math.min(1, Math.max(0, anteil)), m = (x, y) => (x ?? 0) + ((y ?? 0) - (x ?? 0)) * a;
  return { sturm: m(von.sturm, nach.sturm), schnee: m(von.schnee, nach.schnee), look: a < 0.5 ? von.look : nach.look };
}

/** The kinds of change the story may make to the world; the adapter has a handler for each it can show. */
export const VERAENDERUNGEN = ['taue', 'bereich', 'wetter', 'vegetation', 'jahreszeit'];

/**
 * The story's changes that are due now: entries { id, wenn, art, … } (orte.json or a chapter's data) whose condition
 * holds and which were not made yet (`gemacht`: the ids done, from the world state). The caller makes them and notes
 * their ids. Unknown kinds are returned too, the adapter reports what it cannot show.
 */
export function faellig(liste, { pruefe, gemacht = [] }) {
  return (liste ?? []).filter((v) => v?.id && !gemacht.includes(v.id) && pruefe(v.wenn));
}

/**
 * Walking in the story's snow (the adapter hands it to the figure: `gas` a share of the walking pace, `kraft` how hard
 * the wind pulls it aside, in metres per second before the gust). Snow is heavy, the storm heavier, a drift heaviest;
 * the drift also shelters from the wind. Made so that walking straight against the strongest gust still gains about a
 * metre a second, drift included (tests/rpg.test.mjs): the storm slows the child, it never holds it in place.
 */
export function schneeGang(sturm, wehe = false) {
  const s = Math.min(1, Math.max(0, sturm));
  return { gas: 0.62 * (1 - 0.3 * s) * (wehe ? 0.75 : 1), kraft: 0.55 * (wehe ? 0.7 : 1) };
}

/** What is wrong with a list of changes: a list of messages, empty when fine. */
export function fehlerVeraenderungen(liste, fehlerBedingung) {
  const f = [], ids = new Set();
  for (const [i, v] of (liste ?? []).entries()) {
    const wo = `veraenderungen[${i}]${v?.id ? ` (${v.id})` : ''}`;
    if (!v?.id) { f.push(`${wo}: ohne id`); continue; }
    if (ids.has(v.id)) f.push(`${wo}: id doppelt`); ids.add(v.id);
    if (!VERAENDERUNGEN.includes(v.art)) f.push(`${wo}: unbekannte Art „${v.art}“`);
    if (v.art === 'taue' && !(Array.isArray(v.mitte) && v.radius > 0)) f.push(`${wo}: taue braucht mitte und radius`);
    if (v.art === 'bereich' && !v.bereich) f.push(`${wo}: bereich braucht „bereich“`);
    f.push(...fehlerBedingung(v.wenn, `${wo}.wenn`));
  }
  return f;
}
