// Die Zoomstufen der drei Ansichten (30.11.): + und − springen in jeder Ansicht eine Stufe weiter, die Leiste oben
// links zeigt, auf welcher man steht. Fahren und Überblick zoomen dazwischen auch stufenlos (Mausrad, Stick); die
// Anzeige nimmt dann die nächste Stufe. Rein, unter Node getestet (tests/zoomstufen.test.mjs).

/** Fahren: der Abstand der Kamera hinter der Figur (m), von nah nach fern. */
export const FAHREN = [6.5, 9, 13, 20, 32, 55, 100, 180, 400];

/** Überblick: der Abstand vom Boden (m), von nah nach fern, mit Namen dessen, was man sieht. */
export const UEBERBLICK = [
  { m: 80, name: 'Dächer' }, { m: 220, name: 'Straße' }, { m: 600, name: 'Viertel' }, { m: 1600, name: 'Stadtteil' },
  { m: 5000, name: 'Stadt' }, { m: 18000, name: 'Region' }, { m: 120000, name: 'Land' }, { m: 900000, name: 'Deutschland' },
  { m: 4.5e6, name: 'Europa' }, { m: 2.2e7, name: 'Erde' },
];

/** Iso: was ein Bild bei der Breite `m` Meter zeigt (die Stufen selbst sind ISO.stufen in src/welt/iso.js). */
const ISO_NAMEN = [[120, 'Straße'], [400, 'Häuser'], [900, 'Viertel'], [Infinity, 'Stadtteil']];
export const isoName = (breiteM) => ISO_NAMEN.find(([bis]) => breiteM <= bis)[1];

const werte = (liste) => liste.map((x) => (typeof x === 'number' ? x : x.m));

/** Which level a distance is on (the nearest in log space): 0 is the nearest level. */
export function stufeBei(liste, abstand) {
  const w = werte(liste), l = Math.log(Math.max(1e-6, abstand));
  let best = 0;
  for (let i = 1; i < w.length; i++) if (Math.abs(Math.log(w[i]) - l) < Math.abs(Math.log(w[best]) - l)) best = i;
  return best;
}

/**
 * The distance one level on from `abstand`: `richtung` +1 nearer (+), −1 farther (−). Between two levels it goes to the
 * next one in that direction, not past it; at either end it stays.
 */
export function naechsteStufe(liste, abstand, richtung) {
  const w = werte(liste), eps = 1.03;
  if (richtung > 0) { for (let i = w.length - 1; i >= 0; i--) if (w[i] * eps < abstand) return w[i]; return w[0]; }
  for (let i = 0; i < w.length; i++) if (w[i] > abstand * eps) return w[i];
  return w[w.length - 1];
}

/** The marks of the bar: how many levels, which one is lit (in the bar's order: nearest on the right, as + is). */
export const leiste = (anzahl, stufe) => ({ anzahl, an: Math.max(0, Math.min(anzahl - 1, stufe)) });

/** The compass letter for a bearing (degrees): which way is up on the screen. */
export function himmelsrichtung(grad) {
  const n = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
  return n[Math.round((((grad % 360) + 360) % 360) / 45) % 8];
}
