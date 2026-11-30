// Die Musik der Welt (docs/audio/AUDIO_VISION.md, 30.11.): das Klangsystem (src/klang/klang.js) im Spiel. Die Lage
// bestimmt die Farbe der Musik: im Anflug und auf dem Titel die Spieluhr hinter Schnee; in der Geschichte so bunt, wie
// die Welt schon erwacht ist (der Puck gefunden, der Mittelkreis getaut, der Puck daheim, ein neues Kapitel), mit dem
// Sturm der Geschichte; im Hockeyspiel das kleine Orchester, und Pass, Schuss, Pfosten, Bande, Parade und Tor klingen
// im Takt mit. Browser spielen erst nach einem Druck: Die Musik beginnt beim ersten Klick, Tipp oder Tastendruck.
// Oben rein rechnend (tests/musik3.test.mjs), unten die Seite.
import { starteKlang } from '../klang/klang.js';

/** How far the story's world has woken (0 grey … 1 colour), from its state (src/rpg/welt.js, neueWelt). */
export function geschichtsFarbe(daten) {
  if (!daten) return 0;
  let f = 0;
  if (daten.entdeckt?.includes('roter_puck')) f = 0.15; // the heart found under the snow
  if (daten.getaut?.length) f = 0.3; // something has melted
  if (daten.geborgen?.includes('roter_puck')) f = 0.42; // the puck carried along
  if ((daten.kapitel ?? 0) >= 1) f = 0.55; // home: a new chapter
  return f;
}

/**
 * What the music should be now: { farbe, sturm } from the situation. `lage`: 'anflug', 'titel', 'spiel' or 'welt';
 * `geschichte`: { daten, sturm } while the story runs, else null.
 */
export function musikZiel(lage, geschichte = null) {
  if (lage === 'spiel') return { farbe: 0.9, sturm: 0 };
  if (lage === 'anflug' || lage === 'titel') return { farbe: 0, sturm: 0 };
  if (geschichte) return { farbe: geschichtsFarbe(geschichte.daten), sturm: Math.max(0, Math.min(1, geschichte.sturm ?? 0)) };
  return { farbe: 0.6, sturm: 0 }; // the free world: awake, not yet the full orchestra
}

/** The match's events (src/scenes/rink.js) as the sound system's: [name, strength] or null. */
export function spielKlang(typ, { staerke = 1 } = {}) {
  const k = { shot: 'schuss', pass: 'pass', post: 'pfosten', boards: 'bande', save: 'parade', goal: 'tor' }[typ];
  return k ? [k, Math.max(0.05, Math.min(1, staerke))] : null;
}

/** How fast the music follows a change (seconds to come most of the way): slow for the colour, quicker for a storm. */
export const NACHFUEHREN = { farbe: 4, sturm: 1.5 };

// ------------------------------------------------------------------ the page (browser)

/**
 * The music. `lautstaerke()`: 0 … 1 (the game's sound); `an()`: the music switch. Returns { takt(lage, geschichte),
 * ereignis(name, staerke), get zustand }. The sound system itself starts with the first press.
 */
export function starteMusik3({ lautstaerke = () => 0.75, an = () => true } = {}) {
  let klang = null, farbe = 0, sturm = 0, zuletzt = performance.now(), lautZuletzt = -1;
  const wecke = () => { // (inside the press: browsers let a sound context start only there)
    if (klang || !an() || lautstaerke() <= 0) return;
    try {
      klang = starteKlang({ wind: false }); // (the story's storm has its own wind: sturm3.js)
      klang.farbe = farbe; klang.sturm = sturm; klang.lautstaerke = 0; lautZuletzt = -1; klang.ctx.resume();
    } catch (e) { console.warn('Musik nicht gestartet:', e); klang = null; }
  };
  for (const art of ['pointerdown', 'keydown', 'touchend']) addEventListener(art, wecke, { capture: true, passive: true });
  return {
    /** Each frame: follow the situation. */
    takt(lage, geschichte = null) {
      const jetzt = performance.now(), dt = Math.min(0.25, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
      const ziel = musikZiel(lage, geschichte);
      farbe += (ziel.farbe - farbe) * Math.min(1, dt / NACHFUEHREN.farbe);
      sturm += (ziel.sturm - sturm) * Math.min(1, dt / NACHFUEHREN.sturm);
      if (!klang) return;
      const laut = an() ? Math.max(0, Math.min(1, lautstaerke())) : 0;
      if (laut <= 0) { if (klang.laeuft) klang.stop(); return; }
      if (!klang.laeuft) { try { klang.start(); } catch { return; } }
      klang.farbe = farbe; klang.sturm = sturm;
      if (Math.abs(laut - lautZuletzt) > 0.01) { klang.lautstaerke = 0.55 * laut; lautZuletzt = laut; } // (under the effects and the crowd)
    },
    /** A game or story event in the music (klang.js EREIGNIS: pass, schuss, pfosten, bande, parade, tor, puls). */
    ereignis(name, staerke = 1) { if (klang?.laeuft) klang.ereignis(name, staerke); },
    get zustand() { return { geladen: !!klang, laeuft: !!klang?.laeuft, farbe, sturm, ...(klang?.laeuft ? klang.zustand : {}) }; },
  };
}
