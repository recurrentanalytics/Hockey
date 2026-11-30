// Die Regie einer Geschichte (docs/rpg/SCHEMA.md, Regie): wann in der Welt etwas geschieht. Ein Takt („beat“) hat
// einen Auslöser (ein Ort wird erreicht oder verlassen, ein Ereignis auf dem Bus, Sekunden im Sturm, Sekunden nach
// einem anderen Takt, der Start), eine Bedingung `wenn` und Aktionen aus der festen Liste (dialog.js, AKTIONEN, dazu
// dazu Gespräche und die Szene). Die Regie entscheidet nur, wann; was eine Aktion in der Welt tut, entscheidet
// der Adapter (src/drei/geschichte3.js). Rein, unter Node getestet. Daten sind nie Code.
import { pruefe, fehlerBedingung } from './kern.js';
import { AKTIONEN, SZENE } from './dialog.js';

export { SZENE };

/** The schema's version this engine reads. */
export const REGIE_VERSION = 1;

/** The triggers a beat may have. */
export const AUSLOESER = ['start', 'ort', 'verlassen', 'ereignis', 'sturm', 'nach'];

const alleAktionen = AKTIONEN;

/** What is wrong with the direction data: unknown triggers, places, actions, beats; bad conditions. Empty when fine. */
export function fehlerRegie(r, { orte = {}, dialoge = null } = {}) {
  const f = [];
  if (!r || typeof r !== 'object') return ['keine Regie'];
  if (r.version !== REGIE_VERSION) f.push(`${r.id}: Version ${r.version}, erwartet ${REGIE_VERSION}`);
  const ids = new Set();
  for (const [i, t] of (r.takte ?? []).entries()) {
    const wo = `${r.id}.takte[${i}]${t?.id ? ` (${t.id})` : ''}`;
    if (!t?.id) { f.push(`${wo}: ohne id`); continue; }
    if (ids.has(t.id)) f.push(`${wo}: id doppelt`); ids.add(t.id);
    const a = t.bei ?? {};
    if (!AUSLOESER.includes(a.art)) f.push(`${wo}: unbekannter Auslöser „${a.art}“`);
    if ((a.art === 'ort' || a.art === 'verlassen') && !orte[a.ort]) f.push(`${wo}: Ort „${a.ort}“ fehlt`);
    if (a.art === 'ereignis' && !a.typ && !a.name) f.push(`${wo}: Ereignis ohne typ`);
    if ((a.art === 'sturm' || a.art === 'nach') && !(a.sekunden >= 0)) f.push(`${wo}: ${a.art} braucht sekunden`);
    f.push(...fehlerBedingung(t.wenn, `${wo}.wenn`));
    for (const [j, x] of (t.aktionen ?? []).entries()) {
      const noetig = alleAktionen[x?.typ];
      if (!noetig) { f.push(`${wo}.aktionen[${j}]: unbekannte Aktion „${x?.typ}“`); continue; }
      for (const feld of noetig) if (x[feld] == null) f.push(`${wo}.aktionen[${j}]: ${x.typ} braucht „${feld}“`);
      if (x.typ === 'szene') { if (!SZENE[x.was]) f.push(`${wo}.aktionen[${j}]: unbekannte Szene „${x.was}“`); else for (const feld of SZENE[x.was]) if (x[feld] == null) f.push(`${wo}.aktionen[${j}]: szene ${x.was} braucht „${feld}“`); }
      if (x.typ === 'dialog' && dialoge && !dialoge[x.id]) f.push(`${wo}.aktionen[${j}]: Gespräch „${x.id}“ fehlt`);
      if (x.typ === 'dialog' && dialoge?.[x.id] && x.ab && !dialoge[x.id].nodes?.[x.ab]) f.push(`${wo}.aktionen[${j}]: Knoten „${x.ab}“ fehlt in ${x.id}`);
    }
  }
  for (const t of r.takte ?? []) if (t?.bei?.art === 'nach' && !ids.has(t.bei.takt)) f.push(`${r.id}.${t.id}: nach „${t.bei.takt}“, den es nicht gibt`);
  return f;
}

/**
 * Run the direction. `r`: { id, version, takte: [{ id, bei, wenn, aktionen, einmal = true, merken = true }] }; `orte`:
 * { id: { ort: [a, b], radius } } (court metres); `welt`: the world state (conditions, flags: a remembered beat sets
 * `regie.<id>`); `bus`: hears 'regie_takt' and each action as 'regie_aktion'. Returns { takt({ ort, dt, sturm }),
 * gefeuert(id), ort(id) }. A beat that is not remembered (`merken: false`) fires again after a reload.
 */
export function starteRegie(r, { orte = {}, welt, bus = null } = {}) {
  const takte = r.takte ?? [], jetzt = new Set(), seit = new Map(), drin = new Map();
  let zeit = 0, sturmZeit = 0, erstes = true;
  const schluessel = (t) => `regie.${t.id}`;
  const gefeuert = (id) => jetzt.has(id) || !!welt?.flag?.(`regie.${id}`);
  const feuere = (t, wie = {}) => {
    jetzt.add(t.id); seit.set(t.id, zeit);
    if (t.merken !== false && t.einmal !== false) welt?.setze?.({ flags: { [schluessel(t)]: true } });
    bus?.sende('regie_takt', { regie: r.id, takt: t.id, ...wie });
    for (const a of t.aktionen ?? []) {
      if (!alleAktionen[a?.typ] || (a.typ === 'szene' && !SZENE[a.was])) { console.error(`Regie ${r.id}.${t.id}: unbekannte Aktion`, a); continue; }
      bus?.sende('regie_aktion', { regie: r.id, takt: t.id, ...a });
    }
  };
  const bereit = (t) => (t.einmal === false || !gefeuert(t.id)) && pruefe(t.wenn, welt);
  const ereignisse = new Map(); // (events wait for the next takt: a beat's actions may send events themselves)
  bus?.an('*', (daten, name) => {
    // { art: 'ereignis', typ: 'puck_ausgegraben' }: a world event (bus 'welt'); { art: 'ereignis', name: 'dialog_ende', dialog: … }: any other
    for (const t of takte) if (t.bei?.art === 'ereignis' && (t.bei.name ?? 'welt') === name && Object.entries(t.bei).every(([k, v]) => k === 'art' || k === 'name' || daten?.[k] === v)) ereignisse.set(t.id, daten);
  });
  const ortVon = (id) => orte[id]?.ort ?? null;
  return {
    /** Each frame: where the figure is (court metres), the time, how strong the storm is (0 … 1). */
    takt({ ort = null, dt = 0, sturm = 0 } = {}) {
      zeit += dt; sturmZeit = sturm > 0.5 ? sturmZeit + dt : 0;
      for (const t of takte) {
        const a = t.bei ?? {};
        let los = false;
        if (a.art === 'start') los = erstes;
        else if (a.art === 'ereignis') los = ereignisse.has(t.id);
        else if ((a.art === 'ort' || a.art === 'verlassen') && ort && orte[a.ort]) {
          const o = orte[a.ort], d = Math.hypot(ort[0] - o.ort[0], ort[1] - o.ort[1]), r0 = a.radius ?? o.radius ?? 4;
          const innen = d <= r0, war = drin.get(t.id);
          drin.set(t.id, innen);
          los = a.art === 'ort' ? innen && war !== true : !innen && war === true; // (entering, or leaving after having been in)
        } else if (a.art === 'sturm') los = sturmZeit >= a.sekunden;
        else if (a.art === 'nach') los = seit.has(a.takt) && zeit - seit.get(a.takt) >= a.sekunden;
        if (los && bereit(t)) feuere(t, a.art === 'ereignis' ? { ereignis: ereignisse.get(t.id) } : {});
        if (a.art === 'ereignis') ereignisse.delete(t.id);
      }
      erstes = false;
    },
    gefeuert,
    /** A place of the story (court metres), or null. */
    ort: ortVon,
    /** How long the storm has blown above half its strength (s). */
    get sturmZeit() { return sturmZeit; },
  };
}
