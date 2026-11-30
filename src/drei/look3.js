// Die Looks der grauen Stadt (Prolog, Welle 2a, Vergleichsblatt; Richtung (d) „Mischung“ ist die Wahl des Besitzers vom 30.11.):
//   a  heute              graues Architekturmodell
//   b  Modell veredelt    ohne Texturen: Grautöne je Haus, Schnee auf Kanten, Fensternischen, weiche Schatten unter Vorsprüngen
//   c  Pixel-Texturen     die Bausätze (assets/welt/haeuser) überall deutlich, die Stadt bleibt grau
//   fluch  Der Fluch ist Aktenstaub: matter grauer Staub statt Schnee, klare Kanten, kühle Schatten, Dunst in der Ferne;
//          im getauten Kreis weißer, glitzernder Winter mit Farbe darunter (die Wahl der Leitung nach dem Blatt, 30.11.)
//   d  Mischung           (b) + ein getauter Kreis (Bausatz-Texturen und Farbe, weicher Rand) + Autos unter Schnee + Straßenzeug
// Gelesen wird `?look=a|b|c|d` (Standard `a`). Die Zahlen sind die des Shaders (u_look).
// Oben rein rechnend (tests/look3.test.mjs): der Rest ist die Wahl und der getaute Kreis als Zahl.

export const LOOKS = { a: 0, b: 1, c: 2, d: 3, fluch: 4 };
export const STANDARD_LOOK = 'a';

/** Der Look einer Adresse (`?look=…`; alles andere: der Standard). `suche`: location.search. */
export function lookAusAdresse(suche = globalThis.location?.search ?? '') {
  const v = new URLSearchParams(suche).get('look')?.toLowerCase();
  return v && Object.hasOwn(LOOKS, v) ? v : STANDARD_LOOK;
}

/** Der feste Kreis für das Blatt bei `?look=d`: am Mittelpunkt des Boni (Ursprung des Platzes, locations/boni), Meter. */
export const TAU_BLATT = Object.freeze({ x: 0, y: 0, radius: 72, staerke: 1 });

/**
 * Der getaute Kreis, bereinigt: Mitte (m, lokal Ost/Nord), Radius (m, > 0 sonst aus), Stärke 0 … 1. Fehlerhafte Zahlen
 * machen aus dem Kreis nichts (statt NaN im Shader).
 */
export function tauKreis({ x = 0, y = 0, radius = 0, staerke = 1 } = {}) {
  const z = (v, f = 0) => (Number.isFinite(v) ? v : f);
  const r = Math.max(0, z(radius)), s = Math.min(1, Math.max(0, z(staerke, 1)));
  return { x: z(x), y: z(y), radius: r, staerke: r > 0 ? s : 0 };
}

/** Wie stark ein Punkt getaut ist (wie der Shader es rechnet, ohne die Körnung am Rand): 1 innen, weich auf 0 am Rand. */
export function tauAn(kreis, x, y) {
  const k = tauKreis(kreis);
  if (k.staerke <= 0) return 0;
  const d = Math.hypot(x - k.x, y - k.y), a = k.radius * 0.6, b = k.radius, t = Math.min(1, Math.max(0, (d - a) / (b - a)));
  return k.staerke * (1 - t * t * (3 - 2 * t));
}

/** Wie viele Fenstergruppen gleichzeitig warm leuchten können (Uniform-Feld im Shader). */
export const MAX_FENSTERLICHT = 8;

/**
 * Die Fenster, die im Fluch warm leuchten (Dämmerung): Orte (Meter Ost/Nord lokal) mit einem Radius, an und aus. Die Geschichte
 * schaltet „die Fenster der eigenen Familie“ über `stadt.fensterLicht(ort, an)`; ein Ort ist ein Haus: alle Fenster im Umkreis
 * (Standard 14 m). Derselbe Ort (auf einen Meter genau) ist derselbe Eintrag. Mehr als MAX_FENSTERLICHT werden nicht gemerkt
 * (das älteste geht). `alle()` gibt [x, y, radius] je Eintrag.
 */
export function fensterLichter() {
  let liste = [];
  const gleich = (a, b) => Math.abs(a[0] - b[0]) < 1 && Math.abs(a[1] - b[1]) < 1;
  return {
    setze(ort, an = true, radius = 14) {
      const o = Array.isArray(ort) ? [ort[0], ort[1]] : [ort?.x, ort?.y];
      if (!Number.isFinite(o[0]) || !Number.isFinite(o[1])) return liste.length;
      liste = liste.filter((e) => !gleich(e, o));
      if (an) liste.push([o[0], o[1], Math.max(1, Number.isFinite(radius) ? radius : 14)]);
      if (liste.length > MAX_FENSTERLICHT) liste.shift();
      return liste.length;
    },
    alle: () => liste.map((e) => [...e]),
    leer() { liste = []; },
  };
}

/** Ein Zufall 0 … 1 aus Ganzzahlen, überall gleich (für Plätze und Formen: gleiche Adresse, gleiches Bild). */
export function streu(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647 & 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
