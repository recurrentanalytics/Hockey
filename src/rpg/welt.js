// Aufträge und Weltzustand (docs/rpg/SCHEMA.md). Rein, unter Node getestet; gespeichert über spielstand.js.
//
// Weltzustand: Kapitel, die laufende Mission, Tag und Stunde, Wetter und Schneedecke, getaute Stellen, Entdecktes und
// Geborgenes, offene Bereiche, die Veränderungen der Geschichte, Flags, Werte, Beziehungen, die Antworten in Gesprächen.
// Er ist auch der Zusammenhang für Bedingungen (kern.js, pruefe) und nimmt die Folgen eines Gesprächs an (setze).
//
// Aufträge: Ziele nacheinander, jedes erfüllt durch ein Ereignis (`bei: { typ, …Merkmale }`) oder eine Bedingung
// (`wenn`); optionale Ziele dürfen fehlen. Ein Auftrag kann scheitern (`scheitert: { bei | wenn }`), sich wiederholen
// lassen, einen Folgeauftrag haben. Was ein Auftrag ist, steht in Daten; der Verwalter hört nur auf den Ereignisbus und
// meldet dort (auftrag_gestartet, ziel_erledigt, auftrag_erledigt, auftrag_gescheitert). Er kennt keine Gespräche und
// keine Anzeige.
import { pruefe as pruefeBedingung } from './kern.js';
import { tageszeit as tageszeitBei, vergehe as vergeheUhr, schmelze as schmelzeKreise, schneeBei } from './umwelt.js';

/** A fresh world state (the white start: chapter 0, winter afternoon, all under snow, nothing found). */
export function neueWelt() {
  return {
    kapitel: 0, mission: null, tag: 1, stunde: 15, wetter: null, schnee: 1,
    getaut: [], entdeckt: [], geborgen: [], offen: [], veraendert: [],
    flags: {}, werte: {}, beziehungen: {}, wahlen: {},
  };
}

/**
 * The world state with its operations. `daten`: a saved state (neueWelt() shape). `auftraege`: for conditions on
 * quests; `spieler`: the players (mitspieler in figuren.js); `umwelt`: { wetter(), tageszeit() } from the live world
 * (else the story's own clock and weather).
 */
export function weltzustand(daten = neueWelt(), { auftraege = null, spieler = null, umwelt = {} } = {}) {
  const z = { ...neueWelt(), ...structuredClone(daten ?? {}) };
  const dazu = (liste, n) => { if (!liste.includes(n)) liste.push(n); };
  const w = {
    get daten() { return z; },
    // ---- for conditions (kern.js, pruefe)
    flag: (n) => !!z.flags[n],
    wert: (n) => z.werte[n] ?? 0,
    beziehung: (n) => z.beziehungen[n] ?? 0,
    geborgen: (n) => z.geborgen.includes(n),
    fund: (n) => z.geborgen.includes(n), // (the first name: a find is something retrieved)
    entdeckt: (n) => z.entdeckt.includes(n),
    bereich: (n) => z.offen.includes(n),
    kapitel: () => z.kapitel,
    mission: () => z.mission,
    wahl: (k) => z.wahlen[k] ?? null,
    auftrag: (id) => auftraege?.zustand(id) ?? 'offen',
    wetter: () => z.wetter ?? umwelt.wetter?.() ?? null,
    tageszeit: () => umwelt.tageszeit?.() ?? tageszeitBei(z.stunde),
    spieler: () => spieler?.anzahl ?? 1,
    figur: (platz) => spieler?.figur(Number(String(platz).replace(/\D/g, '')) || 1) ?? null,
    /** How much snow lies at a place (court metres): the cover less what has melted (umwelt.js). */
    schneeBei: (ort) => schneeBei(z, ort),
    // ---- changes
    /** The consequences of a node or a choice: { flags: { n: true }, werte: { n: 3 | '+1' }, beziehungen: {…} }. */
    setze({ flags = {}, werte = {}, beziehungen = {} } = {}) {
      Object.assign(z.flags, flags);
      const zahl = (alt, x) => (typeof x === 'string' && /^[+-]\d+(\.\d+)?$/.test(x) ? (alt ?? 0) + Number(x) : x);
      for (const [n, x] of Object.entries(werte)) z.werte[n] = zahl(z.werte[n], x);
      for (const [n, x] of Object.entries(beziehungen)) z.beziehungen[n] = zahl(z.beziehungen[n], x);
    },
    /** Something seen (a discovery, the glow under the snow). */
    entdecke(n) { dazu(z.entdeckt, n); },
    /** Something taken along (the puck): retrieved, and so also discovered. */
    berge(n) { dazu(z.entdeckt, n); dazu(z.geborgen, n); },
    finde(n) { w.berge(n); }, // (the first name)
    /** An area becomes reachable. */
    oeffne(n) { dazu(z.offen, n); },
    /**
     * A place where the snow has melted (court metres round the court, radius in m), kept; `ziel`, `je_stunde`: it goes
     * on melting as the hours pass (umwelt.js, schmelze). A circle of the same id is replaced, never shrunk by accident.
     */
    taue(mitte, radius, id = null, { ziel = null, je_stunde = null } = {}) {
      const neu = { id, mitte: [...mitte], radius, ...(ziel ? { ziel } : {}), ...(je_stunde ? { je_stunde } : {}) };
      const alt = id ? z.getaut.findIndex((g) => g.id === id) : -1;
      if (alt >= 0) z.getaut[alt] = { ...z.getaut[alt], ...neu, radius: Math.max(radius, z.getaut[alt].radius) }; else z.getaut.push(neu); // (a target and pace set before stay)
    },
    /** The time goes on: the clock, and what melts on its own. */
    vergehe(stunden) { Object.assign(z, vergeheUhr(z, stunden)); z.getaut = schmelzeKreise(z.getaut, stunden); },
    uhr(stunde) { z.stunde = ((stunde % 24) + 24) % 24; },
    kapitel(n) { if (n == null) return z.kapitel; z.kapitel = n; return n; },
    mission(id) { if (id === undefined) return z.mission; z.mission = id; return id; },
    storyWetter(x) { z.wetter = x; },
    schneedecke(x) { z.schnee = Math.min(1, Math.max(0, x)); },
    /** An answer given in a dialogue ('dialog.knoten' → its index), for conditions later in the story. */
    waehle(schluessel, i) { z.wahlen[schluessel] = i; },
    /** A change of the story made (umwelt.js, faellig): noted so it is made once. */
    veraendert(id) { dazu(z.veraendert, id); },
  };
  return w;
}

/** Do the features of `bei` all match the event's data? (e.g. { typ: 'ort_erreicht', ort: 'boni' }) */
const passt = (bei, typ, daten) => bei.typ === typ && Object.entries(bei).every(([k, v]) => k === 'typ' || daten[k] === v);

/**
 * The quests. `definitionen`: { id: { titel, art ('haupt' | 'neben'), ziele: [{ id, text, bei | wenn, optional,
 * melden }], scheitert: { bei | wenn }, wiederholbar, belohnung: { flags, entdeckt, geborgen, kapitel, oeffne, folgt } } }.
 * `stand`: saved progress { id: { aktiv, ziel, erledigt: [zielIds], fertig, gescheitert, tag } }; `verlauf`: the saved
 * history [{ id, was, ziel, tag, stunde }]. `bus` brings the events and hears the progress; `welt` takes the rewards and
 * answers conditions. A quest of art 'haupt' is the current mission while it runs.
 */
export function auftraege(definitionen, { stand = {}, verlauf = [], bus = null, welt = null } = {}) {
  const s = structuredClone(stand ?? {}), chronik = structuredClone(verlauf ?? []);
  const notiere = (id, was, ziel = null) => {
    chronik.push({ id, was, ...(ziel ? { ziel } : {}), tag: welt?.daten.tag ?? null, stunde: welt?.daten.stunde ?? null });
    if (chronik.length > 400) chronik.splice(0, chronik.length - 400);
  };
  let pruefend = false;
  const a = {
    get stand() { return s; },
    get verlauf() { return chronik; },
    get definitionen() { return definitionen; },
    zustand: (id) => (s[id]?.fertig ? 'erledigt' : s[id]?.gescheitert ? 'gescheitert' : s[id]?.aktiv ? 'aktiv' : 'offen'),
    /** The open objective of an active quest (or null). */
    ziel(id) { const d = definitionen[id], q = s[id]; return d && q?.aktiv && !q.fertig ? d.ziele[q.ziel] ?? null : null; },
    /** The quests running now, the main one first. */
    laufend: () => Object.keys(s).filter((id) => s[id].aktiv && !s[id].fertig).sort((x, y) => (definitionen[x]?.art === 'haupt' ? -1 : 0) - (definitionen[y]?.art === 'haupt' ? -1 : 0)),
    starte(id) {
      const d = definitionen[id]; if (!d) { console.warn('Auftrag unbekannt:', id); return false; }
      if (s[id]?.aktiv || s[id]?.fertig || (s[id]?.gescheitert && !d.wiederholbar)) return false;
      s[id] = { aktiv: true, ziel: 0, erledigt: [], fertig: false, gescheitert: false, tag: welt?.daten.tag ?? null };
      if ((d.art ?? 'haupt') === 'haupt') welt?.mission(id);
      notiere(id, 'gestartet');
      bus?.sende('auftrag_gestartet', { id, titel: d.titel, ziel: d.ziele[0] ?? null });
      a.pruefe();
      return true;
    },
    /** One objective done (the open one, or a later one past optional ones): the next, or the end. */
    erfuelle(id, i) {
      const q = s[id], ziele = definitionen[id].ziele;
      q.erledigt.push(ziele[i].id); q.ziel = i + 1;
      notiere(id, 'ziel', ziele[i].id);
      bus?.sende('ziel_erledigt', { id, ziel: ziele[i], naechstes: ziele[q.ziel] ?? null });
      if (q.ziel >= ziele.length) a.beende(id);
    },
    /** An event from the world: does it fulfil the open objective (or a later one, passing optional ones)? Or fail one? */
    melde(typ, daten = {}) {
      a.pruefe(); // (conditions first: what became true meanwhile is done before this event is weighed)
      for (const [id, q] of Object.entries(s)) {
        if (!q.aktiv || q.fertig) continue;
        const d = definitionen[id], ziele = d?.ziele ?? [];
        if (d?.scheitert?.bei && passt(d.scheitert.bei, typ, daten)) { a.scheitere(id); continue; }
        for (let i = q.ziel; i < ziele.length; i++) {
          if (ziele[i].bei && passt(ziele[i].bei, typ, daten)) { a.erfuelle(id, i); break; }
          if (!ziele[i].optional) break;
        }
      }
      a.pruefe();
    },
    /** The conditions: an objective with `wenn` is done when it holds; a quest with `scheitert.wenn` fails. */
    pruefe() {
      if (pruefend || !welt) return; pruefend = true;
      try {
        for (let runde = 0; runde < 20; runde++) {
          let etwas = false;
          for (const [id, q] of Object.entries(s)) {
            if (!q.aktiv || q.fertig) continue;
            const d = definitionen[id], ziele = d?.ziele ?? [];
            if (d?.scheitert?.wenn && pruefeBedingung(d.scheitert.wenn, welt)) { a.scheitere(id); etwas = true; continue; }
            for (let i = q.ziel; i < ziele.length; i++) {
              if (ziele[i].wenn && pruefeBedingung(ziele[i].wenn, welt)) { a.erfuelle(id, i); etwas = true; break; }
              if (!ziele[i].optional) break;
            }
          }
          if (!etwas) break;
        }
      } finally { pruefend = false; }
    },
    beende(id) {
      const q = s[id]; if (!q || q.fertig) return;
      q.fertig = true; q.aktiv = false;
      const d = definitionen[id] ?? {}, b = d.belohnung ?? {};
      if (welt) {
        welt.setze({ flags: b.flags ?? {} });
        for (const f of b.entdeckt ?? []) welt.entdecke(f);
        for (const f of [...(b.geborgen ?? []), ...(b.funde ?? [])]) welt.berge(f);
        for (const o of b.oeffne ?? []) welt.oeffne(o);
        if (b.kapitel != null) welt.kapitel(b.kapitel);
        if (welt.mission() === id) welt.mission(null);
      }
      notiere(id, 'erledigt');
      bus?.sende('auftrag_erledigt', { id, titel: d.titel, belohnung: b });
      if (b.folgt) a.starte(b.folgt);
    },
    scheitere(id) {
      const q = s[id]; if (!q || q.fertig || !q.aktiv) return;
      q.aktiv = false; q.gescheitert = true;
      if (welt?.mission() === id) welt.mission(null);
      notiere(id, 'gescheitert');
      bus?.sende('auftrag_gescheitert', { id, titel: definitionen[id]?.titel, wiederholbar: !!definitionen[id]?.wiederholbar });
    },
  };
  bus?.an('auftrag_start', ({ id }) => a.starte(id));
  bus?.an('welt', ({ typ, ...daten }) => a.melde(typ, daten));
  return a;
}

/** What is wrong with the quest data: objectives without a way to be done, unknown follow-ups, bad conditions. */
export function fehlerAuftraege(definitionen, fehlerBedingung) {
  const f = [];
  for (const [id, d] of Object.entries(definitionen ?? {})) {
    if (!d.titel) f.push(`${id}: titel fehlt`);
    if (!Array.isArray(d.ziele) || !d.ziele.length) { f.push(`${id}: keine Ziele`); continue; }
    const ids = new Set();
    for (const [i, z] of d.ziele.entries()) {
      if (!z.id) f.push(`${id}.ziele[${i}]: ohne id`); else if (ids.has(z.id)) f.push(`${id}.${z.id}: doppelt`); else ids.add(z.id);
      if (!z.bei?.typ && !z.wenn) f.push(`${id}.${z.id}: weder bei (Ereignis) noch wenn (Bedingung)`);
      f.push(...fehlerBedingung(z.wenn, `${id}.${z.id}.wenn`));
    }
    if (d.ziele.every((z) => z.optional)) f.push(`${id}: nur optionale Ziele`);
    f.push(...fehlerBedingung(d.scheitert?.wenn, `${id}.scheitert.wenn`));
    if (d.belohnung?.folgt && !definitionen[d.belohnung.folgt]) f.push(`${id}: Folgeauftrag „${d.belohnung.folgt}“ fehlt`);
    if (d.art && !['haupt', 'neben'].includes(d.art)) f.push(`${id}: art ist haupt oder neben`);
  }
  return f;
}
