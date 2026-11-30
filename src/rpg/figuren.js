// Figuren und Mitspieler (docs/rpg/PHASE1_ARCHITEKTUR.md). Das Register kennt die Figuren aus den Daten (Rollen,
// Bilder, Ausdrücke; im Repository nie echte Namen). Die Mitspieler sind Platz 1 und Platz 2: welche Figur, welcher
// Anzeigename (nur auf dem Gerät), welches Aussehen. Alles, was eine Geschichte über „das Kind“ sagt, fragt hier, nie
// eine feste Figur. Rein, unter Node getestet.

/** The character register from data ({ version, figuren: { id: { anzeige, spielbar, bild, portraets, editor } } }). */
export function figurenRegister(daten) {
  const f = daten?.figuren ?? {};
  return {
    hat: (id) => !!f[id],
    get: (id) => f[id] ?? null,
    spielbare: () => Object.entries(f).filter(([, x]) => x.spielbar).map(([id]) => id),
    /** The portrait of a character for an expression, else its neutral one, else null (no stand-in in a foreign style). */
    portraet: (id, ausdruck = 'neutral') => f[id]?.portraets?.[ausdruck] ?? f[id]?.portraets?.neutral ?? null,
    /** Which expressions a character has (the dialogue box shows only these; new ones are data, not code). */
    ausdruecke: (id) => Object.keys(f[id]?.portraets ?? {}),
  };
}

/** The highest number of players the game is built for (local co-op later). */
export const MAX_SPIELER = 2;

/**
 * The players. `stand`: saved [{ platz, figur, name, aussehen }]. `register`: figurenRegister. A playable character
 * can be taken only once unless its data says `mehrfach: true`.
 */
export function mitspieler(stand = [], register = null) {
  const plaetze = new Map(stand.map((p) => [p.platz, { ...p }]));
  const m = {
    get anzahl() { return plaetze.size || 1; },
    get liste() { return [...plaetze.values()].sort((a, b) => a.platz - b.platz); },
    get: (platz) => plaetze.get(platz) ?? null,
    figur: (platz) => plaetze.get(platz)?.figur ?? null,
    /** The name shown: the one given on the device, else the character's display name. */
    name: (platz) => { const p = plaetze.get(platz); return p ? p.name || register?.get(p.figur)?.anzeige || null : null; },
    /** Who is free to choose for a place (taken by the other place → not, unless mehrfach). */
    waehlbar(platz) {
      const andere = [...plaetze.values()].filter((p) => p.platz !== platz).map((p) => p.figur);
      return (register?.spielbare() ?? []).filter((id) => !andere.includes(id) || register.get(id)?.mehrfach);
    },
    /** Set a place: { figur, name, aussehen }. Returns false when it may not be (unknown, taken, beyond MAX_SPIELER). */
    setze(platz, { figur, name = '', aussehen = {} }) {
      if (platz < 1 || platz > MAX_SPIELER) return false;
      if (register && !m.waehlbar(platz).includes(figur)) return false;
      plaetze.set(platz, { platz, figur, name: String(name).slice(0, 24).trim(), aussehen });
      return true;
    },
    entferne(platz) { plaetze.delete(platz); },
  };
  return m;
}

/** The placeholders of the texts (kern.js, fuelle): spieler1.name, spieler2.name, figur.<id>.name. */
export const platzhalter = (spieler, register) => (n) => {
  const s = /^spieler(\d)\.name$/.exec(n); if (s) return spieler.name(Number(s[1]));
  const f = /^figur\.([a-z0-9_]+)\.name$/.exec(n); if (f) return register.get(f[1])?.anzeige ?? null;
  return null;
};
