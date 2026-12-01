// Übungen und Skill-Challenges (docs/hockey/PLAN.md, Stufe E): kurze, wiederholbare Aufgaben mit klarem Ziel, auf dem
// vorhandenen Spiel (Match) ohne Gegner. Eine Übung ist Daten (UEBUNGEN): was auf dem Platz steht (Hütchen, Ziele,
// Passtore, Linien), was zählt (Zeit, Treffer, Fehler) und wann es Sterne gibt. Die Lage richtet sich nach dem Platz
// (RINK): dieselbe Übung passt in die Halle und auf den Boni. Rein, ohne Bild; unter Node getestet (tests/uebung.test.mjs).
// Die Szene (src/scenes/uebung.js) zeichnet die Dinge und zeigt Zeit und Sterne.
import { RINK, GOAL, SKATE } from '../config.js';

/** Stars for a result: `wert` against [gold, silber, bronze]; `kleinerBesser` for times. 3 … 0. */
export function sterneFuer(wert, [gold, silber, bronze], kleinerBesser = true) {
  if (wert == null) return 0;
  const ok = (g) => (kleinerBesser ? wert <= g : wert >= g);
  return ok(gold) ? 3 : ok(silber) ? 2 : ok(bronze) ? 1 : 0;
}

/** The place's measures for laying out a drill: the goal line, half the width, and a skating time for a distance. */
function mass() {
  const L = RINK.goalLineX, W = RINK.width / 2;
  const fahrzeit = (meter) => meter / (SKATE.maxSpeed * 0.9); // (a fair time at a little under top speed)
  return { L, W, fahrzeit };
}

/**
 * The drills, in the order they open. Each: { id, titel, ziel (one line for the child), art, sterne (thresholds: times
 * in s, smaller is better; or counts), torwart (a goalie in the net?) }. The layout is made from the place (aufbau).
 */
export const UEBUNGEN = [
  { id: 'slalom', titel: 'SLALOM', ziel: 'Führe den Puck um die Hütchen: abwechselnd links und rechts vorbei.', art: 'slalom', torwart: false },
  { id: 'stopp', titel: 'STOPP UND START', ziel: 'Fahr zur Linie, bremse darauf, zurück zur anderen. Dreimal.', art: 'stopp', torwart: false },
  { id: 'tempo', titel: 'TEMPO MIT PUCK', ziel: 'So schnell wie möglich mit dem Puck über den ganzen Platz.', art: 'tempo', torwart: false },
  { id: 'ecken', titel: 'ECKEN TREFFEN', ziel: 'Triff die leuchtende Ecke. Flach: tippen. Hoch: halten.', art: 'ecken', torwart: false },
  { id: 'passtore', titel: 'PASS DURCH TORE', ziel: 'Spiel den Puck durch jedes Hütchentor, eins nach dem anderen.', art: 'passtore', torwart: false },
  { id: 'kombi', titel: 'KOMBINATION', ziel: 'Slalom, dann ein Tor gegen den Torwart.', art: 'kombi', torwart: true },
];

/** The layout and the star thresholds of a drill on this place. */
export function aufbau(def) {
  const { L, W, fahrzeit } = mass(), dinge = [];
  const huetchenReihe = (von, bis, n) => Array.from({ length: n }, (_, i) => ({ art: 'huetchen', x: von + ((bis - von) * (i + 0.5)) / n, y: 0, seite: i % 2 ? 1 : -1 }));
  switch (def.art) {
    case 'slalom': case 'kombi': {
      const n = def.art === 'kombi' ? 3 : 5, von = -0.55 * L, bis = def.art === 'kombi' ? 0.15 * L : 0.55 * L;
      dinge.push({ art: 'linie', x: von - 0.08 * L, start: true }, ...huetchenReihe(von, bis, n));
      if (def.art === 'slalom') dinge.push({ art: 'linie', x: bis + 0.08 * L, ziel: true });
      const weg = (bis - von) * 1.25 + 0.16 * L;
      const t = fahrzeit(weg) + (def.art === 'kombi' ? 2.5 : 0);
      return { dinge, start: [von - 0.18 * L, 0], sterne: [t * 1.35, t * 1.8, t * 2.6], mitPuck: true };
    }
    case 'tempo': {
      const von = -0.7 * L, bis = 0.7 * L, t = fahrzeit(bis - von);
      dinge.push({ art: 'linie', x: von, start: true }, { art: 'linie', x: bis, ziel: true });
      return { dinge, start: [von - 0.1 * L, 0], sterne: [t * 1.2, t * 1.45, t * 1.9], mitPuck: true };
    }
    case 'stopp': {
      const a = -0.4 * L, b = 0.4 * L, runden = 3, t = fahrzeit((b - a) * runden * 2) + runden * 2 * 0.9;
      dinge.push({ art: 'linie', x: a, stopp: true, nr: 0 }, { art: 'linie', x: b, stopp: true, nr: 1 });
      return { dinge, start: [a, 0], sterne: [t * 1.3, t * 1.7, t * 2.4], runden, mitPuck: false };
    }
    case 'ecken': {
      const ziele = [
        { art: 'ziel', ecke: 'nah-flach', y: 1, hoch: false }, { art: 'ziel', ecke: 'fern-flach', y: -1, hoch: false },
        { art: 'ziel', ecke: 'nah-hoch', y: 1, hoch: true }, { art: 'ziel', ecke: 'fern-hoch', y: -1, hoch: true },
      ];
      dinge.push(...ziele);
      return { dinge, start: [L - Math.min(7, 0.45 * L), 0], sterne: [20, 35, 60], mitPuck: true, ziele: ziele.length };
    }
    case 'passtore': {
      const breite = Math.min(2.2, 0.25 * W);
      const tore = [[-0.35 * L, 0.45 * W], [0.05 * L, -0.4 * W], [0.4 * L, 0.35 * W]].map(([x, y], i) => ({ art: 'tor', x, y, breite, nr: i }));
      dinge.push(...tore);
      return { dinge, start: [-0.6 * L, 0], sterne: [12, 20, 35], mitPuck: true };
    }
    default: return { dinge, start: [0, 0], sterne: [0, 0, 0], mitPuck: false };
  }
}

/** Did the segment a→b cross the segment c→d? */
function kreuzt(a, b, c, d) {
  const r = (p, q, s) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
  const d1 = r(c, d, a), d2 = r(c, d, b), d3 = r(a, b, c), d4 = r(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/**
 * A drill under way. `def` from UEBUNGEN; `spieler` the player's skater; `puck`; `tor` the goal it attacks (+1: right).
 * takt(dt, { events }) each step; zustand() → { phase ('bereit' | 'laeuft' | 'fertig' | 'abgebrochen'), zeit, text (what
 * to do next), fortschritt [done, of], ergebnis, sterne, fehler }; dinge() what stands on the court now (with `aktiv`
 * on the next thing to do). The drill begins when the player crosses the start line (or at once where there is none).
 */
export function starteUebung(def, { spieler, puck, tor = 1 }) {
  const a = aufbau(def), { L } = mass();
  const z = { phase: 'bereit', zeit: 0, fehler: 0, schritt: 0, ergebnis: null, sterne: 0, nachricht: '' };
  const huetchen = a.dinge.filter((d) => d.art === 'huetchen');
  const tore = a.dinge.filter((d) => d.art === 'tor');
  const ziele = a.dinge.filter((d) => d.art === 'ziel');
  const stopper = a.dinge.filter((d) => d.stopp);
  const startLinie = a.dinge.find((d) => d.start), zielLinie = a.dinge.find((d) => d.ziel);
  // (positions seen along the attack: the layout is made for attacking towards +x; `tor` −1 mirrors it)
  const lage = (o) => ({ x: o.x * tor, y: o.y });
  let vorher = lage(spieler.pos), puckVorher = lage(puck.pos), halt = 0;
  const ende = (ok) => {
    z.phase = ok ? 'fertig' : 'abgebrochen';
    z.ergebnis = ok ? Math.round(z.zeit * 100) / 100 : null;
    z.sterne = ok ? sterneFuer(z.ergebnis + z.fehler * 2, a.sterne) : 0;
  };
  if (!startLinie) z.phase = 'laeuft';
  function takt(dt, { events = [] } = {}) {
    const p = lage(spieler.pos), q = lage(puck.pos);
    if (z.phase === 'bereit' && startLinie && vorher.x < startLinie.x && p.x >= startLinie.x) z.phase = 'laeuft';
    if (z.phase === 'laeuft') {
      z.zeit += dt;
      switch (def.art) {
        case 'slalom': case 'kombi': {
          const h = huetchen[z.schritt];
          if (h && vorher.x < h.x && p.x >= h.x) { // passing the cone: on its side, with the puck
            const richtig = Math.sign(p.y - h.y) === h.seite;
            if (!richtig || (a.mitPuck && !spieler.hasPuck)) { z.fehler++; z.nachricht = !richtig ? 'Falsche Seite! +2 s' : 'Ohne Puck! +2 s'; }
            z.schritt++;
          }
          if (def.art === 'slalom' && z.schritt >= huetchen.length && zielLinie && vorher.x < zielLinie.x && p.x >= zielLinie.x) ende(true);
          if (def.art === 'kombi' && z.schritt >= huetchen.length && events.some((e) => e.type === 'goal' && e.side === 'home')) ende(true); // (only the goal it attacks)
          break;
        }
        case 'tempo':
          if (!spieler.hasPuck && !puck.carrier && Math.hypot(q.x - p.x, q.y - p.y) > 3) { if (!z.weg) { z.fehler++; z.weg = true; z.nachricht = 'Puck verloren! Hol ihn dir.'; } } // (once per loss)
          else if (spieler.hasPuck) z.weg = false;
          if (vorher.x < zielLinie.x && p.x >= zielLinie.x) { if (spieler.hasPuck) ende(true); else z.nachricht = 'Mit dem Puck über die Linie!'; }
          break;
        case 'stopp': {
          const s = stopper[(z.schritt + 1) % 2]; // (first to the far line, then back)
          if (Math.abs(p.x - s.x) < 1 && spieler.speed < 0.5) { halt += dt; if (halt > 0.15) { z.schritt++; halt = 0; z.nachricht = ''; if (z.schritt >= a.runden * 2) ende(true); } }
          else { halt = 0; if (Math.abs(p.x - s.x) < 3 && Math.sign(p.x - s.x) === Math.sign(s.x - (stopper[z.schritt % 2]?.x ?? 0)) && spieler.speed > 1) z.nachricht = 'Zu weit! Bremse auf der Linie.'; }
          break;
        }
        case 'ecken': {
          const g = events.find((e) => e.type === 'goal' && e.side === 'home');
          if (g) {
            const soll = ziele[z.schritt], hoch = (puck.torHoehe ?? 0) > GOAL.height * 0.45, seite = Math.sign(puck.torY ?? 0) || 1;
            if (soll && seite === soll.y && hoch === soll.hoch) { z.schritt++; z.nachricht = 'Treffer!'; if (z.schritt >= ziele.length) ende(true); }
            else z.nachricht = 'Tor, aber nicht die leuchtende Ecke.';
          }
          break;
        }
        case 'passtore': {
          const t = tore[z.schritt];
          if (t && !puck.carrier && kreuzt([puckVorher.x, puckVorher.y], [q.x, q.y], [t.x, t.y - t.breite / 2], [t.x, t.y + t.breite / 2])) {
            z.schritt++; z.nachricht = 'Durch!'; if (z.schritt >= tore.length) ende(true);
          }
          break;
        }
      }
      if (z.zeit > 120 && z.phase === 'laeuft') ende(false); // (two minutes: let it go)
    }
    vorher = p; puckVorher = q;
  }
  return {
    def, aufbau: a, takt,
    zustand() {
      const von = def.art === 'stopp' ? a.runden * 2 : def.art === 'ecken' ? ziele.length : def.art === 'passtore' ? tore.length : huetchen.length + (def.art === 'kombi' ? 1 : 0);
      return { ...z, fortschritt: [Math.min(z.schritt, von), von], text: z.nachricht || def.ziel };
    },
    dinge() {
      return a.dinge.map((d) => ({ ...d, tor,
        aktiv: (d.art === 'huetchen' && huetchen[z.schritt] === d) || (d.art === 'tor' && tore[z.schritt] === d) || (d.art === 'ziel' && ziele[z.schritt] === d) || (d.stopp && stopper[(z.schritt + 1) % 2] === d && z.phase !== 'fertig'),
      }));
    },
  };
}
