// Aufträge und Weltzustand (docs/rpg/PHASE1_ARCHITEKTUR.md). Rein, unter Node getestet; gespeichert über spielstand.js.
//
// Weltzustand: Kapitel, Tag, Flags, Werte, Beziehungen, Funde, getaute Stellen, gewähltes Story-Wetter. Er ist auch der
// Zusammenhang für Bedingungen (kern.js, pruefe) und nimmt die Folgen eines Gesprächs an (setze).
//
// Aufträge: Ziele nacheinander, jedes erfüllt durch ein Ereignis (`bei: { typ, …Merkmale }`); optionale Ziele dürfen
// fehlen. Was ein Auftrag ist, steht in Daten; der Verwalter hört auf den Ereignisbus und meldet Fortschritt dort.

/** A fresh world state (the white start: chapter 0, nothing found, nothing melted). */
export function neueWelt() {
  return { kapitel: 0, tag: 1, flags: {}, werte: {}, beziehungen: {}, funde: [], getaut: [], wetter: null };
}

/**
 * The world state with its operations. `daten`: a saved state (neueWelt() shape). `auftraege`: for conditions on
 * quests; `spieler`: the players (mitspieler in figuren.js); `umwelt`: { wetter(), tageszeit() } from the live world.
 */
export function weltzustand(daten = neueWelt(), { auftraege = null, spieler = null, umwelt = {} } = {}) {
  const z = { ...neueWelt(), ...daten };
  const w = {
    get daten() { return z; },
    flag: (n) => !!z.flags[n],
    wert: (n) => z.werte[n] ?? 0,
    beziehung: (n) => z.beziehungen[n] ?? 0,
    fund: (n) => z.funde.includes(n),
    auftrag: (id) => auftraege?.zustand(id) ?? 'offen',
    wetter: () => z.wetter ?? umwelt.wetter?.() ?? null,
    tageszeit: () => umwelt.tageszeit?.() ?? null,
    spieler: () => spieler?.anzahl ?? 1,
    figur: (platz) => spieler?.figur(Number(String(platz).replace(/\D/g, '')) || 1) ?? null,
    /** The consequences of a node or a choice: { flags: { n: true }, werte: { n: 3 | '+1' }, beziehungen: {…} }. */
    setze({ flags = {}, werte = {}, beziehungen = {} } = {}) {
      Object.assign(z.flags, flags);
      const zahl = (alt, x) => (typeof x === 'string' && /^[+-]\d+(\.\d+)?$/.test(x) ? (alt ?? 0) + Number(x) : x);
      for (const [n, x] of Object.entries(werte)) z.werte[n] = zahl(z.werte[n], x);
      for (const [n, x] of Object.entries(beziehungen)) z.beziehungen[n] = zahl(z.beziehungen[n], x);
    },
    finde(n) { if (!z.funde.includes(n)) z.funde.push(n); },
    /** A place where the snow has melted (local metres round the court, radius in m). */
    taue(mitte, radius, id = null) { const alt = id ? z.getaut.findIndex((g) => g.id === id) : -1; if (alt >= 0) z.getaut[alt] = { id, mitte, radius }; else z.getaut.push({ id, mitte, radius }); },
    kapitel(n) { z.kapitel = n; },
    storyWetter(x) { z.wetter = x; },
  };
  return w;
}

/** Do the features of `bei` all match the event's data? (e.g. { typ: 'ort_erreicht', ort: 'boni' }) */
const passt = (bei, typ, daten) => bei.typ === typ && Object.entries(bei).every(([k, v]) => k === 'typ' || daten[k] === v);

/**
 * The quests. `definitionen`: { id: { titel, ziele: [{ id, text, bei, optional }], belohnung: { flags, kapitel, funde } } }.
 * `stand`: saved progress { id: { aktiv, ziel, erledigt: [zielIds], fertig } }. `bus` brings the events and hears the
 * progress ('auftrag_start' starts one; 'ziel_erledigt', 'auftrag_erledigt' go out). `welt` takes the rewards.
 */
export function auftraege(definitionen, { stand = {}, bus = null, welt = null } = {}) {
  const s = structuredClone(stand);
  const a = {
    get stand() { return s; },
    zustand: (id) => (s[id]?.fertig ? 'erledigt' : s[id]?.aktiv ? 'aktiv' : 'offen'),
    /** The open objective of an active quest (or null). */
    ziel(id) { const d = definitionen[id], q = s[id]; return d && q?.aktiv && !q.fertig ? d.ziele[q.ziel] ?? null : null; },
    starte(id) {
      if (!definitionen[id] || s[id]?.aktiv || s[id]?.fertig) return;
      s[id] = { aktiv: true, ziel: 0, erledigt: [], fertig: false };
      bus?.sende('auftrag_gestartet', { id, titel: definitionen[id].titel, ziel: definitionen[id].ziele[0] ?? null });
    },
    /** An event from the world: does it fulfil the open objective (or a later one, passing optional ones)? */
    melde(typ, daten = {}) {
      for (const [id, q] of Object.entries(s)) {
        if (!q.aktiv || q.fertig) continue;
        const ziele = definitionen[id]?.ziele ?? [];
        for (let i = q.ziel; i < ziele.length; i++) {
          if (passt(ziele[i].bei ?? {}, typ, daten)) {
            for (let j = q.ziel; j < i; j++) if (!ziele[j].optional) return; // (a required one before it is still open)
            q.erledigt.push(ziele[i].id); q.ziel = i + 1;
            bus?.sende('ziel_erledigt', { id, ziel: ziele[i], naechstes: ziele[q.ziel] ?? null });
            if (q.ziel >= ziele.length) a.beende(id);
            break;
          }
          if (!ziele[i].optional) break;
        }
      }
    },
    beende(id) {
      const q = s[id]; if (!q || q.fertig) return;
      q.fertig = true; q.aktiv = false;
      const b = definitionen[id]?.belohnung ?? {};
      if (welt) { welt.setze({ flags: b.flags ?? {} }); for (const f of b.funde ?? []) welt.finde(f); if (b.kapitel != null) welt.kapitel(b.kapitel); }
      bus?.sende('auftrag_erledigt', { id, titel: definitionen[id]?.titel, belohnung: b });
    },
  };
  bus?.an('auftrag_start', ({ id }) => a.starte(id));
  bus?.an('dialog_ereignis', (e) => { if (e.typ === 'auftrag_start') a.starte(e.id); });
  bus?.an('welt', ({ typ, ...daten }) => a.melde(typ, daten));
  return a;
}
