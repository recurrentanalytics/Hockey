// Die Musik der Welt (docs/audio/AUDIO_VISION.md, 30.11.): das Klangsystem (src/klang/klang.js) im Spiel. Die Lage
// bestimmt die Farbe der Musik: im Anflug (Intro: Spieluhr mit Atempausen) und auf dem Titel (Menü: Wind und ferner
// Herzschlag) grau; in der Geschichte so bunt, wie die Welt schon erwacht ist, mit dem Sturm der Geschichte und ihrer
// Lage (`geschichte.musik`: station, stille, naehe; Vertrag V11/REGIEKONZEPT); im Hockeyspiel das kleine Orchester, und
// Pass, Schuss, Pfosten, Bande, Parade und Tor klingen im Takt mit. Es gibt nur diesen einen Klangweg (ein AudioContext,
// auch der Sturmwind und der Puls laufen hier); „Ton“ und „Musik“ schalten ihn ganz. Browser spielen erst nach einem
// Druck: bei Klick, Tipp oder Taste beginnt die Musik; ein Gamepad-Knopf allein darf es oft nicht (Hinweis, P2).
// Oben rein rechnend (tests/musik3.test.mjs), unten die Seite.
import { starteKlang, lageLesen, lageMix, TON_HINWEIS, STILLE_SEKUNDEN } from '../klang/klang.js';

/** How far the story's world has woken (0 grey ... 1 colour), from its state (src/rpg/welt.js, neueWelt). */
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

/**
 * The listening picture's request from the situation: { station, stille, naehe, sturm } for `lageMix`. The approach is the
 * intro and the title the menu (P32/P61); in the story the story names it (`geschichte.musik`); in a match and in the free
 * world there is none (the calm default). Unknown or missing things are ignored.
 */
export function musikLage(lage, geschichte = null) {
  if (lage === 'anflug') return { station: 'intro', stille: false, naehe: null, sturm: 0 };
  if (lage === 'titel') return { station: 'menue', stille: false, naehe: null, sturm: 0 };
  if (lage === 'spiel' || !geschichte) return { station: null, stille: false, naehe: null, sturm: 0 };
  return lageLesen(geschichte);
}

/** Move the mix's numbers towards the target over about `tau` seconds (the silence: quick). Returns a new mix. */
export function folgeMix(jetzt, ziel, dt, tau) {
  const k = Math.min(1, dt / Math.max(0.01, tau)), aus = { ...ziel };
  for (const n of ['spieluhr', 'rest', 'herz', 'wind']) aus[n] = (jetzt?.[n] ?? ziel[n]) + (ziel[n] - (jetzt?.[n] ?? ziel[n])) * k;
  return aus;
}

/** Whether any button of any gamepad is pressed (`pads`: what `navigator.getGamepads()` returns). */
export function padGedrueckt(pads) {
  for (const p of pads ?? []) for (const b of p?.buttons ?? []) if (b && (b.pressed || b.value > 0.5)) return true;
  return false;
}

/** The match's events (src/scenes/rink.js) as the sound system's: [name, strength] or null. */
export function spielKlang(typ, { staerke = 1 } = {}) {
  const k = { shot: 'schuss', pass: 'pass', post: 'pfosten', boards: 'bande', save: 'parade', goal: 'tor' }[typ];
  return k ? [k, Math.max(0.05, Math.min(1, staerke))] : null;
}

/** How fast the music follows a change (seconds to come most of the way): slow for the colour, quicker for a storm. */
export const NACHFUEHREN = { farbe: 4, sturm: 1.5, lage: 1.5, stille: 0.35 };

// ------------------------------------------------------------------ the page (browser)

/**
 * The music. `lautstaerke()`: 0 ... 1 (the game's sound); `an()`: the music switch; `melde(text)`: where to say (once) that
 * a click or a key is needed for sound (without: ask `wartetAufGeste`). Returns { takt(lage, geschichte),
 * ereignis(name, staerkeOderMehr), get wartetAufGeste, get zustand }. The sound system itself starts with the first press.
 */
export function starteMusik3({ lautstaerke = () => 0.75, an = () => true, melde = null } = {}) {
  let klang = null, farbe = 0, sturm = 0, zuletzt = performance.now(), lautZuletzt = -1;
  let mix = null, stationKey = null, seit = 0, wartet = false, gemeldet = false;
  const warten = () => { // (the context stayed suspended: only a click or a key can start sound)
    if (!klang || klang.ctx.state === 'running') { wartet = false; return; }
    wartet = true;
    if (!gemeldet) { gemeldet = true; try { melde?.(TON_HINWEIS); } catch { /* the message is optional */ } }
  };
  const wecke = (ausPad = false) => { // (inside a press: browsers let a sound context start only there)
    if (!an() || lautstaerke() <= 0) return;
    if (klang) { if (klang.ctx.state !== 'running') { klang.ctx.resume?.(); if (!ausPad) wartet = false; } return; }
    try {
      klang = starteKlang({ wind: true }); // (one way: the storm's wind is in here too, sturm3.js has no tone)
      klang.farbe = farbe; klang.sturm = sturm; klang.lautstaerke = 0; lautZuletzt = -1;
      klang.ctx.onstatechange = () => { if (klang.ctx.state === 'running') wartet = false; };
      const r = klang.ctx.resume();
      if (ausPad) { r?.catch?.(() => {}); setTimeout(warten, 400); } // a gamepad press often does not count as a gesture
    } catch (e) { console.warn('Musik nicht gestartet:', e); klang = null; }
  };
  for (const art of ['pointerdown', 'keydown', 'touchend']) addEventListener(art, () => wecke(false), { capture: true, passive: true });
  const pads = () => { try { return navigator.getGamepads?.() ?? []; } catch { return []; } };
  return {
    /** Each frame: follow the situation. */
    takt(lage, geschichte = null) {
      const jetzt = performance.now(), dt = Math.min(0.25, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
      if (!klang && an() && lautstaerke() > 0 && padGedrueckt(pads())) wecke(true);
      const ziel = musikZiel(lage, geschichte), wunsch = musikLage(lage, geschichte);
      farbe += (ziel.farbe - farbe) * Math.min(1, dt / NACHFUEHREN.farbe);
      sturm += (ziel.sturm - sturm) * Math.min(1, dt / NACHFUEHREN.sturm);
      const key = wunsch.station ?? '';
      if (key !== stationKey) { stationKey = key; seit = 0; } else seit += dt;
      if (!klang) return;
      const laut = an() ? Math.max(0, Math.min(1, lautstaerke())) : 0;
      if (laut <= 0) { if (klang.laeuft) klang.stop(); return; }
      if (!klang.laeuft) { try { klang.start(); } catch { return; } }
      klang.farbe = farbe; klang.sturm = sturm;
      const m = lageMix({ ...wunsch, sturm: Math.max(sturm, wunsch.sturm), seit });
      mix = folgeMix(mix, m, dt, wunsch.stille ? NACHFUEHREN.stille : NACHFUEHREN.lage);
      klang.lage = { ...mix, gestimmt: m.gestimmt };
      if (Math.abs(laut - lautZuletzt) > 0.01) { klang.lautstaerke = 0.55 * laut; lautZuletzt = laut; } // (under the effects and the crowd)
    },
    /** A game or story event in the music (klang.js: pass, schuss, pfosten, bande, parade, tor; schritt, graben, fund, tauen, tuer, heimkehr, puls). */
    ereignis(name, mehr = 1) { if (klang?.laeuft) klang.ereignis(name, mehr); },
    /** True while a gamepad press woke the sound but the browser wants a click or a key (then `TON_HINWEIS` fits on screen). */
    get wartetAufGeste() { return wartet; },
    get zustand() { return { geladen: !!klang, laeuft: !!klang?.laeuft, wartet, farbe, sturm, station: stationKey || null, mix, ...(klang?.laeuft ? klang.zustand : {}) }; },
  };
}

export { TON_HINWEIS, STILLE_SEKUNDEN };
