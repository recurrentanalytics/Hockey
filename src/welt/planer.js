// Ein Planer für alle Arbeit, die nicht in ein Bild gehört (Schritt 2 von docs/LEISTUNG.md): Kacheln malen, Texturen
// hochladen, was das Wetter nach sich zieht. Jedes Bild hat ein festes Budget (Millisekunden); was nicht hineinpasst,
// wartet aufs nächste Bild. So wird aus einer langen Aufgabe eine Reihe kurzer, und das Bild ruckelt nicht.
// Zwei Arten, ihn zu nutzen:
//   - in einem Takt, der ohnehin jedes Bild läuft:  while (offen.length && p.darf()) p.miss('boden', () => male(k));
//   - ein Auftrag, der über viele Bilder läuft:     await p.auftrag('hochladen', function* () { for (…) { …; yield; } }());
//     Jedes yield ist eine Stelle, an der er anhalten darf; was der Generator zurückgibt, löst das Versprechen ein.
// Ein Schritt, der einmal angefangen hat, läuft zu Ende: Das Budget sagt nur, ob noch einer anfängt. In jedem Bild
// läuft mindestens einer, damit nichts verhungert. Rein (ohne Browser), getestet in tests/planer.test.mjs.

/** Make a planner. `budget`: ms per frame; `uhr`: the clock (ms). */
export function planer({ budget = 2, uhr = () => performance.now() } = {}) {
  const auftraege = [];
  const stand = {}; // per name: { n steps, ms in all, longest step }
  let ende = -Infinity, schritte = 0; // this frame: until when work may start, how many steps ran
  const merke = (name, d) => { const s = (stand[name] ??= { n: 0, ms: 0, max: 0 }); s.n++; s.ms += d; if (d > s.max) s.max = d; };
  const p = {
    budget,
    /** A new frame: the budget starts afresh. */
    bild() { ende = uhr() + p.budget; schritte = 0; },
    /** May a step start now? (at least one per frame) */
    darf: () => schritte === 0 || uhr() < ende,
    /** Run one step of work by name (counted against this frame's budget); returns what fn returns. */
    miss(name, fn) {
      const a = uhr();
      try { return fn(); } finally { schritte++; merke(name, uhr() - a); }
    },
    /** A job over many frames: `schritte` an iterator (a generator). Resolves with its return value; `vorrang` first. */
    auftrag(name, it, { vorrang = 0 } = {}) {
      return new Promise((ok, nein) => {
        auftraege.push({ name, it, vorrang, ok, nein });
        auftraege.sort((x, y) => y.vorrang - x.vorrang); // (stable: the same rank keeps its order)
      });
    },
    /** At the end of a frame: the jobs, with what is left of the budget. */
    takt() {
      while (auftraege.length && p.darf()) {
        const a = auftraege[0];
        let r;
        try { r = p.miss(a.name, () => a.it.next()); } catch (e) { auftraege.shift(); a.nein(e); continue; }
        if (r.done) { auftraege.shift(); a.ok(r.value); }
      }
    },
    /** Nothing waiting? */
    get leer() { return auftraege.length === 0; },
    /** Work off every job now, a slice of `budget` ms at a time with a pause between (no frames yet: under a loading screen). */
    async leeren({ budget: b = 12, pause = () => new Promise((r) => setTimeout(r, 0)) } = {}) {
      while (auftraege.length) { const alt = p.budget; p.budget = b; p.bild(); p.takt(); p.budget = alt; await pause(); }
    },
    /** For the measurement report: per name [steps, ms in all, longest step], rounded. */
    stand: () => Object.fromEntries(Object.entries(stand).map(([k, s]) => [k, [s.n, Math.round(s.ms), Math.round(s.max)]])),
    /** Forget the counts (a new measurement). */
    neu() { for (const k of Object.keys(stand)) delete stand[k]; },
  };
  return p;
}
