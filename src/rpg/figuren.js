// Figuren und Mitspieler (docs/rpg/SCHEMA.md). Das Register kennt die Figuren aus den Daten (Rollen, Bilder,
// Animationen, Porträts und Ausdrücke, Aussehen; im Repository nie echte Namen). Die Mitspieler sind die Spielerplätze:
// welche Figur, welcher Anzeigename (nur auf dem Gerät), welches Aussehen. Alles, was eine Geschichte über „das Kind“
// sagt, fragt hier, nie eine feste Figur. Rein, unter Node getestet.
//
// Aussehen: Jede Grundfigur nennt ihre Farbgruppen (`aussehen: { haar: { quelle: [hell … dunkel], standard } }`), die
// Paletten (`paletten.haar.blond = [hell … dunkel]`) die Möglichkeiten. Eine eigene Figur ist eine Grundfigur (`basis`)
// mit anderen Farben; mehr (Frisur, Gesicht, Zubehör) braucht eigene Bilder und steht unter `editor_spaeter`.

const HEX = /^#[0-9a-f]{6}$/i;
const hell = (h) => { const n = parseInt(h.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };

/** The character register from data ({ version, paletten, figuren: { id: { … } } }). */
export function figurenRegister(daten) {
  const f = daten?.figuren ?? {}, paletten = daten?.paletten ?? {};
  const r = {
    /** The family (figuren.json): { kinder: [ids], eltern: [ids] }. */
    get familie() { return daten?.familie ?? null; },
    hat: (id) => !!f[id],
    get: (id) => f[id] ?? null,
    spielbare: () => Object.entries(f).filter(([, x]) => x.spielbar).map(([id]) => id),
    get paletten() { return paletten; },
    /** The portrait of a character for an expression, else its neutral one, else null (no stand-in in a foreign style). */
    portraet: (id, ausdruck = 'neutral') => { const x = f[id]; return x?.portraets?.[ausdruck] ?? x?.portraets?.neutral ?? null; },
    /** Which expressions a character has (the dialogue box shows only these; new ones are data, not code). */
    ausdruecke: (id) => Object.keys(f[id]?.portraets ?? {}),
    /** The picture of an animation (laufen, stehen …) in a dress (winter, hockey …), else any of that animation, else null. */
    animation: (id, art, kleid = 'winter') => { const a = f[id]?.animationen?.[art]; return a ? a[kleid] ?? Object.values(a)[0] ?? null : null; },
  };
  return r;
}

/**
 * What is wrong with the character data: unknown pictures (`hatAsset(id)`), bad palettes, colour groups whose palettes
 * do not fit, an own character without a base. A list of messages, empty when fine.
 */
export function fehlerFiguren(daten, hatAsset = () => true) {
  const fehler = [], f = daten?.figuren ?? {}, paletten = daten?.paletten ?? {};
  for (const [gruppe, p] of Object.entries(paletten)) for (const [name, farben] of Object.entries(p)) {
    if (!Array.isArray(farben) || !farben.every((h) => HEX.test(h))) fehler.push(`Palette ${gruppe}.${name}: Farben als #rrggbb`);
  }
  for (const [id, x] of Object.entries(f)) {
    if (!x.anzeige) fehler.push(`${id}: anzeige fehlt`);
    for (const a of [...Object.values(x.bild ?? {}), ...Object.values(x.portraets ?? {}), ...Object.values(x.animationen ?? {}).flatMap((m) => Object.values(m))]) {
      if (!hatAsset(a)) fehler.push(`${id}: Bild „${a}“ gibt es nicht`);
    }
    for (const [gruppe, g] of Object.entries(x.aussehen ?? {})) {
      if (!paletten[gruppe]) fehler.push(`${id}.aussehen.${gruppe}: keine Palette`);
      else if (!paletten[gruppe][g.standard]) fehler.push(`${id}.aussehen.${gruppe}: Standard „${g.standard}“ fehlt in der Palette`);
      if (!g.quelle?.every((h) => HEX.test(h))) fehler.push(`${id}.aussehen.${gruppe}: quelle als #rrggbb`);
      for (const [b, q] of Object.entries(g.quelle_bild ?? {})) { if (!hatAsset(b)) fehler.push(`${id}.aussehen.${gruppe}: Bild „${b}“ gibt es nicht`); if (!q.every((h) => HEX.test(h))) fehler.push(`${id}.aussehen.${gruppe}.${b}: als #rrggbb`); }
    }
    for (const b of x.basis ?? []) if (!f[b]) fehler.push(`${id}: Grundfigur „${b}“ gibt es nicht`);
  }
  return fehler;
}

/**
 * How a player's character looks: { figur (the base whose pictures are used), ersatz: { '#src': '#dst' } }, for the
 * picture `bild` (an asset id: a portrait has its own palette, `quelle_bild`; else the walk strip's `quelle`).
 * Kind A or B keep their colours unless the player changed them; an own character is its base with its colours. Colours
 * are matched light to light, dark to dark, so the shading stays.
 */
export function aussehenVon(register, figurId, aussehen = {}, bild = null) {
  const x = register.get(figurId); if (!x) return null;
  const basis = x.basis ? (x.basis.includes(aussehen.basis) ? aussehen.basis : x.basis[0]) : figurId;
  const b = register.get(basis), ersatz = {};
  for (const [gruppe, g] of Object.entries(b?.aussehen ?? {})) {
    const wahl = aussehen[gruppe], ziel = register.paletten[gruppe]?.[wahl];
    if (!ziel || wahl === g.standard) continue;
    const quelle = [...(g.quelle_bild?.[bild] ?? g.quelle)].sort((p, q) => hell(q) - hell(p)), z = [...ziel].sort((p, q) => hell(q) - hell(p));
    quelle.forEach((h, i) => { ersatz[h.toLowerCase()] = z[Math.min(z.length - 1, Math.round((i * (z.length - 1)) / Math.max(1, quelle.length - 1)))].toLowerCase(); });
  }
  return { figur: basis, ersatz };
}

/** The highest number of players the game is built for (local co-op later). */
export const MAX_SPIELER = 2;

/** The ages a child of the story may have (years), and the one assumed when nobody said. */
export const ALTER = { min: 3, max: 14, standard: 8 };

/** An age as the story keeps it: a whole number of years in ALTER's range, or null when it is none. */
export const altersZahl = (x) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Math.max(ALTER.min, Math.min(ALTER.max, Math.round(Number(x)))) : null);

/** How tall a child is at an age (metres; a gentle line through the growth charts: 3 → 0.96, 8 → 1.28, 14 → 1.67). */
export const groesse = (alter) => 0.77 + 0.064 * (altersZahl(alter) ?? ALTER.standard);

/**
 * How much bigger or smaller a child's pictures are drawn at `alter` than at the age the pictures were made for
 * (`bildAlter`: the character's `alter` in figuren.json). 1 at that age.
 */
export const massVonAlter = (alter, bildAlter = ALTER.standard) => groesse(alter ?? bildAlter) / groesse(bildAlter);

/**
 * The players. `stand`: saved [{ platz, figur, name, aussehen }]. `register`: figurenRegister. A playable character
 * can be taken only once unless its data says `mehrfach: true`. Saved places whose character no longer exists are left
 * out (`verworfen`), so the game asks again instead of showing a wrong child.
 */
export function mitspieler(stand = [], register = null) {
  const verworfen = [];
  const plaetze = new Map();
  for (const p of stand) {
    if (!p || p.platz < 1 || p.platz > MAX_SPIELER || (register && !register.get(p.figur)?.spielbar)) { verworfen.push(p); continue; }
    plaetze.set(p.platz, { aussehen: {}, ...p });
  }
  /** Only the looks a character can have: known groups, known palettes; the base among its bases. */
  const pruefeAussehen = (figur, a = {}) => {
    const x = register?.get(figur); if (!register || !x) return {};
    const basis = x.basis ? (x.basis.includes(a.basis) ? a.basis : x.basis[0]) : null;
    const gruppen = register.get(basis ?? figur)?.aussehen ?? {}, gut = basis ? { basis } : {};
    for (const g of Object.keys(gruppen)) if (register.paletten[g]?.[a[g]]) gut[g] = a[g];
    return gut;
  };
  const m = {
    get anzahl() { return plaetze.size || 1; },
    get liste() { return [...plaetze.values()].sort((a, b) => a.platz - b.platz); },
    get verworfen() { return verworfen; },
    get: (platz) => plaetze.get(platz) ?? null,
    figur: (platz) => plaetze.get(platz)?.figur ?? null,
    /** The name shown: the one given on the device, else the character's display name. */
    name: (platz) => { const p = plaetze.get(platz); return p ? p.name || register?.get(p.figur)?.anzeige || null : null; },
    /** Who is free to choose for a place (taken by the other place → not, unless mehrfach). */
    waehlbar(platz) {
      const andere = [...plaetze.values()].filter((p) => p.platz !== platz).map((p) => p.figur);
      return (register?.spielbare() ?? []).filter((id) => !andere.includes(id) || register.get(id)?.mehrfach);
    },
    /** How old a place's child is (years): the one given, else its character's (figuren.json `alter`), else ALTER.standard. */
    alter: (platz) => { const p = plaetze.get(platz); if (!p) return null; return altersZahl(p.alter) ?? altersZahl(register?.get(basisVon(register, p.figur, p.aussehen) ?? p.figur)?.alter) ?? ALTER.standard; },
    /** Set a place: { figur, name, aussehen, alter }. Returns false when it may not be (unknown, taken, beyond MAX_SPIELER). */
    setze(platz, { figur, name = '', aussehen = {}, alter = null }) {
      if (platz < 1 || platz > MAX_SPIELER) return false;
      if (register && !m.waehlbar(platz).includes(figur)) return false;
      plaetze.set(platz, { platz, figur, name: String(name).replace(/[{}<>]/g, '').slice(0, 24).trim(), aussehen: pruefeAussehen(figur, aussehen), alter: altersZahl(alter) });
      return true;
    },
    entferne(platz) { plaetze.delete(platz); },
  };
  return m;
}

/** The base child of a player's character (an own one: its base; Kind A or B: itself). */
export const basisVon = (register, figur, aussehen = {}) => aussehenVon(register, figur, aussehen)?.figur ?? null;

/**
 * The player's sibling (figuren.json, familie): with two players, player 2; alone, the other child of the family, who
 * stays in the story as a character (never left out). `namen`: the names given on this device, per character.
 * Returns { art: 'spieler', platz: 2 } or { art: 'figur', figur }, with { basis, name }, or null without a family.
 */
export function geschwister(spieler, register, namen = {}) {
  const kinder = register.familie?.kinder ?? [];
  if (spieler.get(2)) { const p = spieler.get(2); return { art: 'spieler', platz: 2, figur: p.figur, basis: basisVon(register, p.figur, p.aussehen), name: spieler.name(2) }; }
  const p = spieler.get(1), eigen = p ? basisVon(register, p.figur, p.aussehen) : null;
  const anderes = kinder.find((k) => k !== eigen) ?? null;
  if (!anderes || !eigen) return null;
  return { art: 'figur', figur: anderes, basis: anderes, name: namen[anderes] || register.get(anderes)?.anzeige || null };
}

/** The pronouns of a base child ({ er, ihn, ihm, sein }), from the data; „es“ when it has none. */
const pronomen = (register, basis) => register.get(basis)?.pronomen ?? { er: 'es', ihn: 'es', ihm: 'ihm', sein: 'sein' };
const gross = (w) => (w ? w[0].toUpperCase() + w.slice(1) : w);

/**
 * The placeholders of the texts (kern.js, fuelle): player.name and spieler.name (the first player), player1.name …,
 * spieler1.name …, figur.<id>.name; the sibling: geschwister.name; pronouns and roles of a player or the sibling:
 * spieler1.er / .ihn / .ihm / .sein (capitalised: .Er …), spieler1.rolle, geschwister.er, geschwister.rolle.
 * `namen`: the names given on this device (for the sibling when nobody plays it).
 */
export const platzhalter = (spieler, register, namen = {}) => (n) => {
  if (n === 'player.name' || n === 'spieler.name') return spieler.name(1);
  const s = /^(?:spieler|player)(\d)?\.name$/.exec(n); if (s) return spieler.name(Number(s[1] ?? 1));
  const f = /^figur\.([a-z0-9_]+)\.name$/.exec(n); if (f) return register.get(f[1])?.anzeige ?? null;
  if (n === 'geschwister.name') return geschwister(spieler, register, namen)?.name ?? null;
  const w = /^(spieler\d?|player\d?|geschwister)\.(er|ihn|ihm|sein|Er|Ihn|Ihm|Sein|rolle)$/.exec(n); if (!w) return null;
  let basis;
  if (w[1] === 'geschwister') { const g = geschwister(spieler, register, namen); if (!g) return null; basis = g.basis; }
  else { const platz = Number(w[1].replace(/\D/g, '') || 1), p = spieler.get(platz); if (!p) return null; basis = basisVon(register, p.figur, p.aussehen); }
  if (w[2] === 'rolle') { const r = register.get(basis)?.rolle; return typeof r === 'string' ? r : r?.de ?? null; }
  const wort = pronomen(register, basis)[w[2].toLowerCase()];
  return /^[A-Z]/.test(w[2]) ? gross(wort) : wort;
};
