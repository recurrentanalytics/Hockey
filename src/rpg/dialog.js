// Gespräche (docs/rpg/SCHEMA.md): Daten mit festen Knoten-IDs, nie Code. Ein Knoten hat einen Sprecher, einen
// Ausdruck, einen Text (auch je Sprache), eine Bedingung `wenn` (sonst wird er übersprungen), Folgen `setze` (Flags,
// Werte, Beziehungen), Aktionen für Welt und Anzeige (`aktionen`, aus einer festen, geprüften Liste; mit `wartet` hält
// das Gespräch an, bis die Anzeige `fortsetzen()` ruft), eine Wahl (`wahl`) oder ein `weiter`: ein Knoten oder eine Liste
// [{ wenn, ziel }, …, { ziel }]. Ein Gespräch lässt sich unterbrechen, wo es das erlaubt, und von seinem Zustand aus
// fortsetzen (Spielstand). Rein, ohne Browser, unter Node getestet. Was eine Aktion in der Welt bewirkt, entscheidet
// der Adapter (src/drei/geschichte3.js), nie dieser Kern.
import { pruefe, fehlerBedingung, sprache, fuelle } from './kern.js';

/** The schema's version this engine reads. */
export const DIALOG_VERSION = 1;

/**
 * The actions a node may ask for, and the fields each needs. Nothing else is allowed; the engine only hands them on
 * (bus event 'dialog_aktion'). `figurwahl` and `auftrag_start` were `ereignis` in the first data and still are.
 */
export const AKTIONEN = {
  figurwahl: ['platz'],                 // open the character choice for a player place
  auftrag_start: ['id'],                // start a quest
  welt: ['ereignis'],                   // a world event, passed on as { typ: ereignis, …the other fields } (quests listen)
  kamera: ['cue'],                      // a camera cue for the world (a named shot; cutscenes later)
  animation: ['figur', 'name'],         // play an animation on a character
  ort_freischalten: ['ort'],            // make a place reachable
  erwachen: [],                         // the story's first awakening (prologue)
};

const ziele = (w) => (w == null ? [] : typeof w === 'string' ? [w] : Array.isArray(w) ? w.map((x) => x.ziel) : [null]);
const aktionenVon = (k) => [...(k.ereignis ? [k.ereignis] : []), ...(k.aktionen ?? [])];

/** What is wrong with a dialogue (checked before it runs): a list of messages with their place, empty when fine. */
export function fehlerDialog(d, { sprecher = () => true, ausdruck = () => true } = {}) {
  const f = [];
  if (!d || typeof d !== 'object') return ['kein Gespräch'];
  if (!d.id) f.push('Gespräch ohne id');
  if (d.version !== DIALOG_VERSION) f.push(`${d.id}: Version ${d.version}, erwartet ${DIALOG_VERSION}`);
  const knoten = d.nodes ?? {};
  if (!knoten[d.start]) f.push(`${d.id}: Start „${d.start}“ fehlt`);
  for (const [id, k] of Object.entries(knoten)) {
    const wo = `${d.id}.${id}`;
    if (k.sprecher && !sprecher(k.sprecher)) f.push(`${wo}: unbekannter Sprecher „${k.sprecher}“`);
    if (k.sprecher && k.ausdruck && !ausdruck(k.sprecher, k.ausdruck)) f.push(`${wo}: Ausdruck „${k.ausdruck}“ hat kein Bild (es wird der neutrale gezeigt)`);
    if (k.text == null && !k.wahl && !aktionenVon(k).length) f.push(`${wo}: weder Text noch Wahl noch Aktion`);
    f.push(...fehlerBedingung(k.wenn, `${wo}.wenn`));
    for (const z of ziele(k.weiter)) if (!knoten[z]) f.push(`${wo}: weiter zu „${z}“, den es nicht gibt`);
    if (Array.isArray(k.weiter)) k.weiter.forEach((x, i) => f.push(...fehlerBedingung(x.wenn, `${wo}.weiter[${i}]`)));
    for (const [i, w] of (k.wahl ?? []).entries()) {
      if (!knoten[w.ziel]) f.push(`${wo}.wahl[${i}]: Ziel „${w.ziel}“ fehlt`);
      f.push(...fehlerBedingung(w.wenn, `${wo}.wahl[${i}].wenn`));
    }
    for (const [i, a] of aktionenVon(k).entries()) {
      const typ = a?.typ, noetig = AKTIONEN[typ];
      if (!noetig) f.push(`${wo}.aktionen[${i}]: unbekannte Aktion „${typ}“`);
      else for (const feld of noetig) if (a[feld] == null) f.push(`${wo}.aktionen[${i}]: ${typ} braucht „${feld}“`);
    }
  }
  return f;
}

/** Who speaks: { art: 'spieler', platz } (place 1 or 2), { art: 'figur', figur } (a character) or { art: 'erzaehler' }. */
export function sprecherArt(s) {
  if (!s) return { art: 'erzaehler' };
  const p = /^spieler(\d)$/.exec(s);
  return p ? { art: 'spieler', platz: Number(p[1]) } : { art: 'figur', figur: s };
}

/**
 * Run a dialogue. `welt`: the condition context (kern.js, pruefe) plus setze({ flags, werte, beziehungen }); `text(n)`:
 * the placeholders; `bus`: events ('dialog_knoten', 'dialog_aktion', 'dialog_ereignis', 'dialog_wahl', 'dialog_ende',
 * 'dialog_abbruch'); `lang`. Start at `ab` (a node id: re-enterable) or from a saved `zustand`. Returns { aktuell,
 * weiter(), waehle(i), fortsetzen(), abbrechen(), zustand(), verlauf, fertig, wartet, unterbrechbar }.
 */
export function starteDialog(d, { welt, text = () => null, bus = null, lang = 'de', ab = null, zustand = null } = {}) {
  const knoten = d.nodes ?? {}, verlauf = [...(zustand?.verlauf ?? [])];
  let id = null, wartet = false, fertig = false, schritte = 0;
  const ende = (wie = 'dialog_ende') => { id = null; fertig = true; bus?.sende(wie, { dialog: d.id }); };
  const folge = (w) => {
    if (w == null) return null;
    if (typeof w === 'string') return w;
    for (const x of w) if (pruefe(x.wenn, welt)) return x.ziel;
    return null;
  };
  /** Go to a node; nodes whose condition fails are passed over (along their weiter). */
  const gehe = (ziel, { wiederaufnahme = false } = {}) => {
    while (ziel && schritte++ < 10000) {
      const k = knoten[ziel];
      if (!k) { console.error(`Gespräch ${d.id}: Knoten „${ziel}“ fehlt`); return ende(); }
      if (!pruefe(k.wenn, welt)) { ziel = folge(k.weiter); continue; }
      id = ziel;
      if (wiederaufnahme) { wartet = !!zustand?.wartet; return; } // (a saved conversation: its consequences happened already)
      if (k.setze) welt.setze?.(k.setze);
      verlauf.push(ziel);
      const aktionen = aktionenVon(k);
      wartet = !!k.wartet && aktionen.length > 0; // (before the event: a save made on it knows the wait)
      bus?.sende('dialog_knoten', { dialog: d.id, knoten: ziel });
      for (const a of aktionen) {
        if (!AKTIONEN[a?.typ]) { console.error(`Gespräch ${d.id}.${ziel}: unbekannte Aktion`, a); continue; }
        bus?.sende('dialog_aktion', { dialog: d.id, knoten: ziel, ...a });
        bus?.sende('dialog_ereignis', { dialog: d.id, knoten: ziel, ...a }); // (the first data's name; quests listen here)
        if (a.typ === 'welt') { const { typ, ereignis, ...rest } = a; bus?.sende('welt', { ...rest, typ: ereignis }); } // (as if the world saw it)
      }
      // a node with nothing to show (only actions, or only a branch) is passed on, unless it waits for the display
      if (k.text == null && !k.wahl?.length && !wartet) { ziel = folge(k.weiter); id = null; if (!ziel) return ende(); continue; }
      return;
    }
    ende();
  };
  if (zustand?.knoten && knoten[zustand.knoten]) gehe(zustand.knoten, { wiederaufnahme: true }); else gehe(ab ?? d.start);
  const api = {
    /** What to show now: { id, sprecher, art, ausdruck, text, wahl: [{ text, i }] } or null when over. */
    get aktuell() {
      if (!id) return null;
      const k = knoten[id];
      const wahl = (k.wahl ?? []).map((w, i) => ({ text: fuelle(sprache(w.text, lang), text), i, w })).filter((x) => pruefe(x.w.wenn, welt)).map(({ text: t, i }) => ({ text: t, i }));
      return { id, sprecher: k.sprecher ?? null, ...sprecherArt(k.sprecher), ausdruck: k.ausdruck ?? 'neutral', text: fuelle(sprache(k.text, lang), text), wahl };
    },
    /** On: to the next node (not while a choice is open or the dialogue waits for the display). */
    weiter() {
      if (!id || wartet) return;
      const k = knoten[id];
      if (k.wahl?.length && api.aktuell.wahl.length) return;
      const z = folge(k.weiter); if (z) gehe(z); else ende();
    },
    /** Choose answer i (the index of the data, as aktuell.wahl gives it). */
    waehle(i) {
      if (!id || wartet) return;
      const w = knoten[id].wahl?.[i];
      if (!w || !pruefe(w.wenn, welt)) return;
      if (w.setze) welt.setze?.(w.setze);
      bus?.sende('dialog_wahl', { dialog: d.id, knoten: id, wahl: i });
      gehe(w.ziel);
    },
    /** The display has done what an action asked (a character was chosen, a camera shot is over): on. */
    fortsetzen() { if (wartet) { wartet = false; api.weiter(); } },
    /** May the player leave now? Where the dialogue or the node says `unterbrechbar`. */
    get unterbrechbar() { return !!id && !wartet && !!(knoten[id].unterbrechbar ?? d.unterbrechbar); },
    /** Leave (only where allowed): the conversation can be entered again from where it stopped (zustand). */
    abbrechen() { if (!api.unterbrechbar) return false; const z = api.zustand(); id = null; bus?.sende('dialog_abbruch', { dialog: d.id, zustand: z }); return true; },
    /** For the save: { dialog, knoten, wartet, verlauf }; starteDialog(d, { zustand }) goes on from here. */
    zustand() { return { dialog: d.id, knoten: id, wartet, verlauf: [...verlauf] }; },
    get verlauf() { return [...verlauf]; },
    get fertig() { return fertig; },
    get wartet() { return wartet; },
  };
  return api;
}

/**
 * The placeholders of a story: the players' names (figuren.js, platzhalter) and the world's values: {wert.mut},
 * {beziehung.mama}. Anything else stays „…“.
 */
export const geschichtenText = ({ namen, welt }) => (n) => {
  const w = /^wert\.([a-z0-9_]+)$/i.exec(n); if (w) return welt.wert(w[1]);
  const b = /^beziehung\.([a-z0-9_]+)$/i.exec(n); if (b) return welt.beziehung(b[1]);
  return namen(n);
};
