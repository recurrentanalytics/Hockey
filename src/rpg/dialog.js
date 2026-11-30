// Gespräche (docs/rpg/PHASE1_ARCHITEKTUR.md): Daten mit festen Knoten-IDs, nie Code. Ein Knoten hat einen Sprecher,
// einen Ausdruck, einen Text (auch je Sprache), eine Bedingung `wenn` (sonst wird er übersprungen), Folgen `setze`
// (Flags, Werte, Beziehungen), ein Ereignis für Welt und Anzeige (`ereignis`; mit `wartet` hält das Gespräch an, bis die
// Anzeige `fortsetzen()` ruft, etwa nach der Figurenwahl), eine Wahl (`wahl`) oder ein `weiter`: ein Knoten oder eine
// Liste [{ wenn, ziel }, …, { ziel }]. Rein, unter Node getestet.
import { pruefe, fehlerBedingung, sprache, fuelle } from './kern.js';

/** The schema's version this engine reads. */
export const DIALOG_VERSION = 1;

/** What is wrong with a dialogue (checked before it runs): a list of messages, empty when fine. */
export function fehlerDialog(d, { sprecher = () => true } = {}) {
  const f = [];
  if (!d || typeof d !== 'object') return ['kein Gespräch'];
  if (d.version !== DIALOG_VERSION) f.push(`${d.id}: Version ${d.version}, erwartet ${DIALOG_VERSION}`);
  const knoten = d.nodes ?? {};
  if (!knoten[d.start]) f.push(`${d.id}: Start „${d.start}“ fehlt`);
  const ziele = (w) => (w == null ? [] : typeof w === 'string' ? [w] : Array.isArray(w) ? w.map((x) => x.ziel) : [null]);
  for (const [id, k] of Object.entries(knoten)) {
    const wo = `${d.id}.${id}`;
    if (k.sprecher && !sprecher(k.sprecher)) f.push(`${wo}: unbekannter Sprecher „${k.sprecher}“`);
    f.push(...fehlerBedingung(k.wenn, `${wo}.wenn`));
    for (const z of ziele(k.weiter)) if (!knoten[z]) f.push(`${wo}: weiter zu „${z}“, den es nicht gibt`);
    if (Array.isArray(k.weiter)) k.weiter.forEach((x, i) => f.push(...fehlerBedingung(x.wenn, `${wo}.weiter[${i}]`)));
    for (const [i, w] of (k.wahl ?? []).entries()) {
      if (!knoten[w.ziel]) f.push(`${wo}.wahl[${i}]: Ziel „${w.ziel}“ fehlt`);
      f.push(...fehlerBedingung(w.wenn, `${wo}.wahl[${i}].wenn`));
    }
  }
  return f;
}

/**
 * Run a dialogue. `welt`: the condition context (kern.js, pruefe) plus setze({ flags, werte, beziehungen }); `text(n)`:
 * the placeholders; `bus`: events ('dialog_knoten', 'dialog_ereignis', 'dialog_ende'); `lang`. Start at `ab` (a node id:
 * re-enterable). Returns { aktuell, weiter(), waehle(i), fortsetzen(), verlauf, fertig, wartet }.
 */
export function starteDialog(d, { welt, text = () => null, bus = null, lang = 'de', ab = null } = {}) {
  const knoten = d.nodes ?? {}, verlauf = [];
  let id = null, wartet = false, fertig = false, schritte = 0;
  const ende = () => { id = null; fertig = true; bus?.sende('dialog_ende', { dialog: d.id }); };
  const folge = (w) => {
    if (w == null) return null;
    if (typeof w === 'string') return w;
    for (const x of w) if (pruefe(x.wenn, welt)) return x.ziel;
    return null;
  };
  /** Go to a node; nodes whose condition fails are passed over (along their weiter). */
  const gehe = (ziel) => {
    while (ziel && schritte++ < 10000) {
      const k = knoten[ziel];
      if (!k) { console.error(`Gespräch ${d.id}: Knoten „${ziel}“ fehlt`); return ende(); }
      if (!pruefe(k.wenn, welt)) { ziel = folge(k.weiter); continue; }
      id = ziel;
      if (k.setze) welt.setze?.(k.setze);
      verlauf.push(ziel);
      bus?.sende('dialog_knoten', { dialog: d.id, knoten: ziel });
      if (k.ereignis) { wartet = !!k.wartet; bus?.sende('dialog_ereignis', { dialog: d.id, knoten: ziel, ...k.ereignis }); }
      return;
    }
    ende();
  };
  gehe(ab ?? d.start);
  const api = {
    /** What to show now: { id, sprecher, ausdruck, text, wahl: [{ text, i }] } or null when over. */
    get aktuell() {
      if (!id) return null;
      const k = knoten[id];
      const wahl = (k.wahl ?? []).map((w, i) => ({ text: fuelle(sprache(w.text, lang), text), i, w })).filter((x) => pruefe(x.w.wenn, welt)).map(({ text: t, i }) => ({ text: t, i }));
      return { id, sprecher: k.sprecher ?? null, ausdruck: k.ausdruck ?? 'neutral', text: fuelle(sprache(k.text, lang), text), wahl };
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
    /** The display has done what the event asked (e.g. a character was chosen): on. */
    fortsetzen() { if (wartet) { wartet = false; api.weiter(); } },
    get verlauf() { return [...verlauf]; },
    get fertig() { return fertig; },
    get wartet() { return wartet; },
  };
  return api;
}
