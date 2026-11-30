// The approach: one continuous camera move from the whole planet down onto the Boni, told in the
// words of the game's intro, ending in the game camera above the court. It runs in the world's own
// scene, so what the flight lands on is the world one then skates through. Timing and text follow
// the former intro page (removed 2026-11-28); the curve itself is a pure function and tested under Node.
import ORT from '../../locations/boni/ort.js';
import FLUGWEG from '../../locations/boni/flugweg.js';

/**
 * The story (docs/bibel/STORY.md, since 30.11.: the white city, the adults who forgot to play, the red ball under the
 * snow). Times in seconds; the flight down to the court is the same as before (the recorded video fits it), the last
 * lines are told while the camera holds over the court. Only in writing: no voice in the game (30.11.). `stimme` would
 * name a spoken line in assets/voice/; none is set.
 */
export const GESCHICHTE = [
  { at: 0.8, until: 6.6, text: 'Ganz weit draußen, im großen, dunklen Weltall … schwebt eine kleine blaue Kugel.' },
  { at: 7.0, until: 10.2, text: 'Auf dieser Kugel gibt es ein Land. Ein graues Land.' },
  { at: 10.6, until: 14.8, text: 'In diesem Land eine Stadt. Und über allem liegen Reif und Papier.' },
  { at: 16.0, until: 21.0, text: 'Hier wohnen die Großen. Sie haben Termine, Sitzungen, Formulare und Staus.' },
  { at: 21.5, until: 25.5, text: 'Die Menschen hier sind grau geworden. Vielleicht waren sie es auch schon immer.' },
  { at: 26.0, until: 30.5, text: 'Irgendwann hatten sie keine Zeit mehr zum Spielen. Da verloren ihre Häuser die Farbe.' },
  { at: 31.0, until: 34.6, text: 'Dann die Fenster. Dann die Schnörkel an den Dächern.' },
  { at: 35.0, until: 39.6, text: 'Bis ihre Häuser so flach und grau waren wie die Tage der Großen.' },
  { at: 40.0, until: 44.9, text: 'Selbst der große Stadtwald, die Eilenriede, steht still und grau. Kein Kind tobt mehr zwischen den Bäumen.' },
  { at: 45.5, until: 50.0, text: 'Im Zoo am Waldrand sind die Tiere traurig. Niemand drückt sich mehr die Nase an ihren Scheiben platt.' },
  { at: 51.5, until: 55.0, text: 'Sogar der See ist zu Eis erstarrt.' },
  { at: 59.5, until: 65.5, text: 'Die Kuppel des Rathauses sieht nur Grau. Es legt Staub und Papier über alles und macht alles gleich.' },
  { at: 84.0, until: 89.0, text: 'Am Bahnhof kommen Züge an. Aber keiner steigt aus, um zu spielen.' },
  { at: 91.0, until: 96.5, text: 'Eisig kalt, und Papier fällt vom Himmel. Die Stadt hat vergessen, wie Lachen klingt.' },
  { at: 100.5, until: 106.0, text: 'Doch mitten in der Stadt liegt ein kleiner Platz unter großen Bäumen. Und tief unter dem Papier …' },
  { at: 107.0, until: 111.0, text: '… pocht etwas. Rot und warm, wie ein kleines Herz.', puls: true },
  { at: 111.4, until: 113.8, text: 'Ein Puck, so groß wie eine Kinderhand.' },
  { at: 114.0, until: 118.5, text: 'Einst haben hier Kinder gespielt. Man hörte sie lachen, bis die Laternen angingen.' },
  { at: 119.0, until: 125.0, text: 'Die Legende sagt: Wenn unerschrockene Kinder das Spiel zurückbringen … bekommt die Stadt ihre Farben wieder.' },
];
export const ENDE = 125.5;
/** Distance of the camera from the court centre in metres, by time, down from space: straight lines between these in
 * log space (the recorded video of the approach follows this curve up to 20.1 s; after STADTFLUG the flight over the city). */
const WEITE = [[0, 1.7e7], [6.6, 9.5e6], [10.2, 1.1e6], [13.8, 1.2e5], [19.2, 3100], [23.2, 210], [26.2, 62], [53.4, 62]];
const DREHUNG = [13.8, 23.4], NEIGUNG = [20.0, 26.2];
const weich = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));

/** The flight down from space onto the court (up to STADTFLUG): { weite, richtung, neigung }. */
function abstieg(t, ziel = ORT.blick) {
  let i = 0;
  while (i < WEITE.length - 2 && t > WEITE[i + 1][0]) i++;
  const [t0, w0] = WEITE[i], [t1, w1] = WEITE[i + 1], k = (t - t0) / (t1 - t0);
  return {
    weite: Math.exp(Math.log(w0) + (Math.log(w1) - Math.log(w0)) * k),
    richtung: ziel.richtung * weich((t - DREHUNG[0]) / (DREHUNG[1] - DREHUNG[0])),
    neigung: ziel.neigung * weich((t - NEIGUNG[0]) / (NEIGUNG[1] - NEIGUNG[0])),
  };
}

/** From this second the camera leaves the court and flies over the city (locations/boni/flugweg.js, kamera). */
export const STADTFLUG = FLUGWEG.kamera[0].t;

/**
 * The flight over the city: the camera's points (flugweg.js) joined by cubic curves through time (Hermite, the slopes
 * from the neighbours), so it never stops at a point; the first joins the descent with its own slope, the last holds.
 * Channels: the target x, y, z; the distance in log space; the bearing unwrapped; the tilt.
 */
const STADT = (() => {
  const p = FLUGWEG.kamera.map((k) => (k.anschluss ? { t: k.t, ...abstieg(k.t), ziel: [0, 0, 0] } : k));
  const kanal = (k) => [k.ziel[0], k.ziel[1], k.ziel[2], Math.log(k.weite), k.richtung, k.neigung];
  const werte = p.map(kanal);
  for (let i = 1; i < werte.length; i++) { let d = werte[i][4] - werte[i - 1][4]; while (d > 180) d -= 360; while (d < -180) d += 360; werte[i][4] = werte[i - 1][4] + d; } // (the shorter way round)
  const zeiten = p.map((k) => k.t);
  // slopes: at the joint the descent's own (numerically), inside from the neighbours, at the end none
  const h = 0.05, a0 = abstieg(zeiten[0] - h), a1 = abstieg(zeiten[0] + h);
  const steigung = werte.map((v, i) => {
    if (i === 0) return [0, 0, 0, (Math.log(a1.weite) - Math.log(a0.weite)) / (2 * h), (a1.richtung - a0.richtung) / (2 * h), (a1.neigung - a0.neigung) / (2 * h)];
    if (i === werte.length - 1) return v.map(() => 0);
    return v.map((x, j) => (werte[i + 1][j] - werte[i - 1][j]) / (zeiten[i + 1] - zeiten[i - 1]));
  });
  return { zeiten, werte, steigung };
})();

/** The flight over the city at second t (≥ STADTFLUG): { weite, richtung, neigung, ziel }. */
function stadtflug(t) {
  const { zeiten, werte, steigung } = STADT, n = zeiten.length;
  if (t >= zeiten[n - 1]) { const v = werte[n - 1]; return { ziel: [v[0], v[1], v[2]], weite: Math.exp(v[3]), richtung: ((v[4] % 360) + 360) % 360, neigung: v[5] }; }
  let i = 0; while (i < n - 2 && t > zeiten[i + 1]) i++;
  const d = zeiten[i + 1] - zeiten[i], s = (t - zeiten[i]) / d, s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  const v = werte[i].map((a, j) => h00 * a + h10 * d * steigung[i][j] + h01 * werte[i + 1][j] + h11 * d * steigung[i + 1][j]);
  return { ziel: [v[0], v[1], v[2]], weite: Math.exp(v[3]), richtung: ((v[4] % 360) + 360) % 360, neigung: Math.max(0, Math.min(85, v[5])) };
}

/**
 * Camera at time t: { weite (m from `ziel`), richtung (°, compass), neigung (°, 0 = straight down … 60 = the game
 * camera), ziel ([x, y, z] local metres: the court until STADTFLUG, then the flight's target), stadt (over the city) }.
 */
export function kamera(t) {
  t = Math.max(0, Math.min(ENDE, t));
  if (t <= STADTFLUG) return { ...abstieg(t), ziel: [0, 0, 0], stadt: false, t };
  return { ...stadtflug(t), stadt: true, t };
}

/**
 * A camera path of its own (a trip over the white city: kapitel 1, the way to school; src/rpg/hannover.js fahrtKamera):
 * points in the flugweg.js format ({ t, ziel, weite, richtung, neigung }), joined the same way (Hermite, the bearing
 * the shorter way round), still at both ends. Returns (t) → { ziel, weite, richtung, neigung, stadt: true, t }.
 */
export function kamerapfad(punkte) {
  const p = [...punkte].sort((a, b) => a.t - b.t);
  if (!p.length) return () => null;
  const werte = p.map((k) => [k.ziel[0], k.ziel[1], k.ziel[2] ?? 0, Math.log(Math.max(1, k.weite)), k.richtung, k.neigung]);
  for (let i = 1; i < werte.length; i++) { let d = werte[i][4] - werte[i - 1][4]; while (d > 180) d -= 360; while (d < -180) d += 360; werte[i][4] = werte[i - 1][4] + d; }
  const zeiten = p.map((k) => k.t), n = zeiten.length;
  const steigung = werte.map((v, i) => (i === 0 || i === n - 1 ? v.map(() => 0) : v.map((x, j) => (werte[i + 1][j] - werte[i - 1][j]) / (zeiten[i + 1] - zeiten[i - 1]))));
  const zustand = (v, t) => ({ ziel: [v[0], v[1], v[2]], weite: Math.exp(v[3]), richtung: ((v[4] % 360) + 360) % 360, neigung: Math.max(0, Math.min(85, v[5])), stadt: true, t });
  return (t) => {
    if (n === 1 || t <= zeiten[0]) return zustand(werte[0], t);
    if (t >= zeiten[n - 1]) return zustand(werte[n - 1], t);
    let i = 0; while (i < n - 2 && t > zeiten[i + 1]) i++;
    const d = zeiten[i + 1] - zeiten[i], s = (t - zeiten[i]) / d, s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    return zustand(werte[i].map((a, j) => h00 * a + h10 * d * steigung[i][j] + h01 * werte[i + 1][j] + h11 * d * steigung[i + 1][j]), t);
  };
}

/** The line being told at time t, or null. */
export const zeile = (t) => GESCHICHTE.findIndex((z) => t >= z.at && t < z.until);

/**
 * Fly. `setze(kamera)` places the camera; `untertitel` is the caption element; `stimmen` the folder with
 * intro-0.mp3 … for the narration; `beiZeile(zeile)` hears each line as it begins (`puls`: the heart beats in the
 * music). Returns { ueberspringe(), setze(t) }; `amEnde()` fires once on landing.
 */
export function starteAnflug({ setze, untertitel, stimmen, amEnde, renderEreignis, lautstaerke = () => 1, beiZeile = () => {} }) {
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
      if (fest == null) try { beiZeile(GESCHICHTE[z]); } catch { /* the music is no reason to stop the flight */ }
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
    laufe(t) { start = performance.now() - t * 1000; fest = null; fertig = false; if (t === 0) gesagt = -1; schritt(); }, // (from the start again: the intro from the menu speaks its lines anew)
    get fertig() { return fertig; },
  };
}
