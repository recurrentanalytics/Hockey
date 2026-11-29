// The approach: one continuous camera move from the whole planet down onto the Boni, told in the
// words of the game's intro, ending in the game camera above the court. It runs in the world's own
// scene, so what the flight lands on is the world one then skates through. Timing and text follow
// the former intro page (removed 2026-11-28); the curve itself is a pure function and tested under Node.
import ORT from '../../locations/boni/ort.js';

/**
 * The story (docs/bibel/STORY.md, since 30.11.: the white city, the adults who forgot to play, the red ball under the
 * snow). Times in seconds; the flight down to the court is the same as before (the recorded video fits it), the last
 * lines are told while the camera holds over the court. `stimme`: the spoken line (assets/voice/), where there is one
 * (the new lines wait for their voice).
 */
export const GESCHICHTE = [
  { at: 0.8, until: 6.6, text: 'Ganz weit draußen, im großen, dunklen Weltall … schwebt eine kleine blaue Kugel.', stimme: 'intro-0' },
  { at: 7.0, until: 10.2, text: 'Auf dieser Kugel gibt es ein Land.', stimme: 'intro-1' },
  { at: 10.6, until: 14.8, text: 'In diesem Land eine Stadt. Weiß wie ein leeres Blatt Papier.' },
  { at: 15.2, until: 19.6, text: 'Hier wohnen die Großen. Sie haben Termine, Sitzungen, Formulare und Staus.' },
  { at: 20.0, until: 26.4, text: 'Irgendwann hatten sie keine Zeit mehr zum Spielen. Da wurde ihre Stadt weiß. Erst ein Fenster, dann eine Straße, dann alles.' },
  { at: 26.8, until: 31.6, text: 'Jetzt ist Winter. Und die Stadt ist so still, als hätte sie vergessen, wie Lachen klingt.' },
  { at: 32.0, until: 36.8, text: 'Doch mitten in der Stadt liegt ein kleiner Platz unter großen Bäumen. Und tief unter dem Schnee …' },
  { at: 37.2, until: 42.0, text: '… pocht etwas. Rot und warm, wie ein kleines Herz. Ein Ball, so groß wie eine Kinderhand.' },
  { at: 42.4, until: 46.8, text: 'Einst haben hier Kinder gespielt. Man hörte sie lachen, bis die Laternen angingen.' },
  { at: 47.2, until: 52.8, text: 'Die Legende sagt: Wenn unerschrockene Kinder den Ball wieder ins Spiel bringen … wacht die Stadt auf.' },
];
export const ENDE = 53.4;
/** Distance of the camera from the court centre in metres, by time: straight lines between these in log space. */
const WEITE = [[0, 1.7e7], [6.6, 9.5e6], [10.2, 1.1e6], [13.8, 1.2e5], [19.2, 3100], [23.2, 210], [26.2, 62], [ENDE, 62]];
const DREHUNG = [13.8, 23.4], NEIGUNG = [20.0, 26.2];
const weich = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));

/** Camera at time t: { weite (m), richtung (°, compass), neigung (°, 0 = straight down … 60 = the game camera) }. */
export function kamera(t, ziel = ORT.blick) {
  t = Math.max(0, Math.min(ENDE, t));
  let i = 0;
  while (i < WEITE.length - 2 && t > WEITE[i + 1][0]) i++;
  const [t0, w0] = WEITE[i], [t1, w1] = WEITE[i + 1], k = (t - t0) / (t1 - t0);
  return {
    weite: Math.exp(Math.log(w0) + (Math.log(w1) - Math.log(w0)) * k),
    richtung: ziel.richtung * weich((t - DREHUNG[0]) / (DREHUNG[1] - DREHUNG[0])),
    neigung: ziel.neigung * weich((t - NEIGUNG[0]) / (NEIGUNG[1] - NEIGUNG[0])),
  };
}

/** The line being told at time t, or null. */
export const zeile = (t) => GESCHICHTE.findIndex((z) => t >= z.at && t < z.until);

/**
 * Fly. `setze(kamera)` places the camera; `untertitel` is the caption element; `stimmen` the folder with
 * intro-0.mp3 … for the narration. Returns { ueberspringe(), setze(t) }; `amEnde()` fires once on landing.
 */
export function starteAnflug({ setze, untertitel, stimmen, amEnde, renderEreignis, lautstaerke = () => 1 }) {
  let start = performance.now(), fest = null, fertig = false, gesagt = -1, ton = null;
  const jetzt = () => fest ?? (performance.now() - start) / 1000;
  const schritt = () => {
    if (fertig) return;
    const t = Math.min(ENDE, jetzt());
    setze(kamera(t));
    const z = zeile(t);
    untertitel.textContent = z >= 0 ? GESCHICHTE[z].text : '';
    untertitel.classList.toggle('an', z >= 0);
    if (z >= 0 && z !== gesagt) {
      gesagt = z;
      try { ton?.pause(); const laut = Math.max(0, Math.min(1, lautstaerke())); if (laut > 0 && GESCHICHTE[z].stimme) { ton = new Audio(new URL(`${GESCHICHTE[z].stimme}.mp3`, stimmen).href); ton.volume = laut; ton.play().catch(() => {}); } } catch { /* no sound: the caption tells it */ }
    }
    if (t >= ENDE) { fertig = true; untertitel.classList.remove('an'); amEnde(); }
  };
  renderEreignis.addEventListener(schritt);
  return {
    ueberspringe() { if (!fertig) { try { ton?.pause(); } catch { /* nothing playing */ } fest = ENDE; schritt(); } },
    /** For tests and stills: hold the flight at second t. */
    setze(t) { fest = t; fertig = false; schritt(); },
    /** Fly on from second t on the flight's own clock (after the video of the approach, anflugvideo.js). */
    laufe(t) { start = performance.now() - t * 1000; fest = null; fertig = false; schritt(); },
    get fertig() { return fertig; },
  };
}
