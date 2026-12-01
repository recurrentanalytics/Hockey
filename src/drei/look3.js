// Die Looks der grauen Stadt (Prolog, Welle 2a, Vergleichsblatt; Richtung (d) „Mischung“ ist die Wahl des Besitzers vom 30.11.):
//   a  heute              graues Architekturmodell
//   b  Modell veredelt    ohne Texturen: Grautöne je Haus, Schnee auf Kanten, Fensternischen, weiche Schatten unter Vorsprüngen
//   c  Pixel-Texturen     die Bausätze (assets/welt/haeuser) überall deutlich, die Stadt bleibt grau
//   fluch  Der Fluch ist Aktenstaub: matter grauer Staub statt Schnee, klare Kanten, kühle Schatten, Dunst in der Ferne;
//          im getauten Kreis weißer, glitzernder Winter mit Farbe darunter (die Wahl der Leitung nach dem Blatt, 30.11.)
//   d  Mischung           (b) + ein getauter Kreis (Bausatz-Texturen und Farbe, weicher Rand) + Autos unter Schnee + Straßenzeug
// Gelesen wird `?look=a|b|c|d|fluch` (Standard `fluch`). Die Zahlen sind die des Shaders (u_look).
// Oben rein rechnend (tests/look3.test.mjs): der Rest ist die Wahl und der getaute Kreis als Zahl.

export const LOOKS = { a: 0, b: 1, c: 2, d: 3, fluch: 4 };
export const STANDARD_LOOK = 'fluch'; // (seit 1.12.: der Fluch ist der Prolog; `?look=a` zeigt die alte graue Stadt)

/** Der Look, den die graue Stadt gerade zeigt (`stadt3.js` setzt ihn beim Start); ohne graue Stadt (freie Welt) null –
 * so färbt der Fluch den Himmel nur, wo die graue Stadt auch steht. */
let aktiv = null;
export const aktiverLook = () => aktiv;
export const setzeAktivenLook = (look) => { aktiv = look ?? null; };

/** Der Look einer Adresse (`?look=…`; alles andere: der Standard). `suche`: location.search. */
export function lookAusAdresse(suche = globalThis.location?.search ?? '') {
  const q = new URLSearchParams(suche), v = q.get('look')?.toLowerCase();
  if (v && Object.hasOwn(LOOKS, v)) return v;
  return mitGeschichte(q) ? STANDARD_LOOK : 'a'; // (the curse only in the story; the free world stays as it was)
}

/** Die Geschichte läuft (dieselbe Regel wie `wz.mitGeschichte` in welt3.js): `?geschichte=0` oder Prüfansichten
 * (`?sicht`, `?akt` ohne `?geschichte`) sind die freie Welt. */
export function mitGeschichte(q) {
  if (q.has('blatt') || q.has('messung')) return true; // (die Blattkameras, welt3/blatt.js: der Fluch wie in der Geschichte, ohne sie)
  return q.has('geschichte') ? q.get('geschichte') !== '0' : !q.has('sicht') && !q.has('akt');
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
export const MAX_FENSTERLICHT = 24;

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
    setze(ort, an = true, radius = 14, mehr = {}) {
      const o = Array.isArray(ort) ? [ort[0], ort[1]] : [ort?.x, ort?.y];
      if (!Number.isFinite(o[0]) || !Number.isFinite(o[1])) return liste.length;
      liste = liste.filter((e) => !gleich(e, o));
      if (an) liste.push([o[0], o[1], Math.max(1, Number.isFinite(radius) ? radius : 14), { leute: !!mehr.leute, schimmer: Math.min(1, Math.max(0, Number.isFinite(mehr.schimmer) ? mehr.schimmer : 0)), t0: Number.isFinite(mehr.t0) ? mehr.t0 : 0 }]);
      if (liste.length > MAX_FENSTERLICHT) liste.shift();
      return liste.length;
    },
    alle: () => liste.map((e) => [e[0], e[1], e[2]]),
    /** Mit allem: { x, y, radius, leute, schimmer, t0 } je Eintrag (der Shader zeigt Leute und Schimmer; t0: wann angeschaltet, die Fenster folgen nacheinander). */
    eintraege: () => liste.map((e) => ({ x: e[0], y: e[1], radius: e[2], ...e[3] })),
    leer() { liste = []; },
  };
}

/** Das feste Licht des Fluchs: die Sonne steht tief und starr (Richtung Ost/Nord/hoch, Einheitsvektor), `wandern`: sie wandert langsam (?licht=wechsel), `t` Sekunden. */
export function festeSonne(t = 0, wandern = false, { azimut = 3.9, hoehe = 0.22 } = {}) {
  const a = azimut + (wandern ? t * 0.006 : 0), c = Math.cos(hoehe);
  return [c * Math.cos(a), c * Math.sin(a), Math.sin(hoehe)];
}

/** Das Flackern der Sonne wie einer Glühbirne in einer Amtsstube: alle `alle` Sekunden ein kurzer Ruck (1,2 s) um etwa ±18 % Helligkeit, sonst genau 1. */
export function sonnenFlackern(t, alle = 170) {
  const x = (t % alle) - (alle - 1.2);
  return x < 0 ? 1 : 1 + 0.18 * Math.sin(x * Math.PI * 3.5) * Math.sin((x / 1.2) * Math.PI);
}

/** Wolkenschatten (0 … 1) an einem Ort, wie der Shader sie rechnet: weiche Flecken (150 m), die mit dem Wind ziehen (`ox`, `oy` in Flecken), `gate` 0 … 1: ob gerade welche da sind. */
export function wolkenMaske(x, y, ox, oy, gate) {
  if (!(gate > 0)) return 0;
  const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const px = x / 150 + ox, py = y / 150 + oy, ix = Math.floor(px), iy = Math.floor(py);
  let fx = px - ix, fy = py - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx, b = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx, v = a * (1 - fy) + b * fy;
  const t = Math.min(1, Math.max(0, (v - 0.38) / 0.22));
  return gate * t * t * (3 - 2 * t);
}

/** Wie viele Wolken gerade da sind (0 … 1): ab und zu, nicht ständig (eine Welle von etwa zwei Minuten, die meist unten bleibt). `t` Sekunden. */
export function wolkenTor(t) { return Math.min(1, Math.max(0, (Math.sin(t * 0.045) * 0.5 + 0.5 - 0.45) / 0.3)); }

/** Ein Zufall 0 … 1 aus Ganzzahlen, überall gleich (für Plätze und Formen: gleiche Adresse, gleiches Bild). */
export function streu(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647 & 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
