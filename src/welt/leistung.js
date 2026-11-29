// Flüssig vor schön: die Bildstufen der Welt und der Regler, der sie nach der gemessenen Bildzeit wählt.
// Ziel sind gleichmäßige 60 Bilder pro Sekunde in jeder Ansicht. Kostet ein Bild zu lange, spart die Welt
// zuerst dort, wo man es am wenigsten sieht (Schattenkaskaden, Reichweite der Schatten, Detail der Google-Kacheln),
// dann bei der Auflösung, nie beim Stil. Rein (tests/leistung.test.mjs); angewendet in welt.js.

/**
 * Die Stufen, von schön nach flüssig.
 *   aufloesung      viewer.resolutionScale (in CSS-Pixeln gezeichnet; die Pixelart verträgt 0,75)
 *   kaskaden        Schattenkaskaden der Sonne (Cesiums Standard 4: die Szene wird viermal zusätzlich gezeichnet)
 *   schattenGroesse Kantenlänge der Schattenkarte
 *   schattenWeite   wie weit Schatten höchstens reichen (m); weniger Weite: weniger zu zeichnen, schärfere Schatten
 *   gse             maximumScreenSpaceError der Google-Kacheln: größer heißt gröber und billiger
 *   laub            fallendes Laub und kleine Spuren
 */
export const STUFEN = [
  { name: 'voll', aufloesung: 1, kaskaden: 4, schattenGroesse: 2048, schattenWeite: 1500, gse: 20, laub: true },
  { name: 'mittel', aufloesung: 1, kaskaden: 1, schattenGroesse: 2048, schattenWeite: 300, gse: 32, laub: true },
  { name: 'sparsam', aufloesung: 0.75, kaskaden: 1, schattenGroesse: 1024, schattenWeite: 180, gse: 48, laub: false },
];

/** Die Wahl im Menü: automatisch, oder fest schön, oder fest flüssig. */
export const WAHLEN = { automatisch: null, schoen: 0, fluessig: STUFEN.length - 1 };

/** Die Grenzen des Reglers (ms und ms Dauer). */
export const REGLER = { zuLang: 18, gut: 13, schlechtFuer: 3000, gutFuer: 20000, sperre: 20000, rueckfallBinnen: 30000, maxRueckfaelle: 2 };

/** Wo der Regler beginnt: ein Handy oder Tablet (klein, oder ein Finger als Zeiger) bei „mittel“, sonst „voll“. */
export const startStufe = ({ klein = false, touch = false } = {}) => (klein || touch ? 1 : 0);

/** Ein neuer Regler, auf Stufe `stufe`. */
export const neuerRegler = (stufe = 0) => ({ stufe, schlechtSeit: null, gutSeit: null, gesperrtBis: 0, rueckfaelle: 0, hinauf: -Infinity });

/**
 * Ein Schritt des Reglers: `p95` das 95. Perzentil der letzten Bildzeiten (ms) zur Zeit `jetzt` (ms). Länger als
 * `zuLang` für `schlechtFuer`: eine Stufe sparsamer. Kürzer als `gut` für `gutFuer`, und nicht gesperrt: eine Stufe
 * schöner. Geht es nach einem Hinauf gleich wieder herunter, ist das ein Rückfall; nach `maxRueckfaelle` bleibt es
 * unten (kein Pendeln). Gibt den neuen Regler zurück.
 */
export function regle(r, p95, jetzt, g = REGLER) {
  if (!Number.isFinite(p95)) return r;
  const n = { ...r };
  if (p95 > g.zuLang) {
    n.gutSeit = null; n.schlechtSeit ??= jetzt;
    if (jetzt - n.schlechtSeit >= g.schlechtFuer && n.stufe < STUFEN.length - 1) {
      if (jetzt - r.hinauf < g.rueckfallBinnen) n.rueckfaelle = r.rueckfaelle + 1; // just went up, and down again
      n.stufe = r.stufe + 1; n.schlechtSeit = null; n.gesperrtBis = jetzt + g.sperre;
    }
  } else if (p95 < g.gut) {
    n.schlechtSeit = null; n.gutSeit ??= jetzt;
    if (jetzt - n.gutSeit >= g.gutFuer && n.stufe > 0 && jetzt >= r.gesperrtBis && r.rueckfaelle < g.maxRueckfaelle) {
      n.stufe = r.stufe - 1; n.gutSeit = null; n.gesperrtBis = jetzt + g.sperre; n.hinauf = jetzt;
    }
  } else { n.schlechtSeit = null; n.gutSeit = null; }
  return n;
}

/** Das 95. Perzentil einer kleinen Liste von Bildzeiten. */
export function p95(werte) {
  if (werte.length < 10) return NaN;
  const s = Float64Array.from(werte).sort();
  return s[Math.min(s.length - 1, Math.floor(0.95 * (s.length - 1)))];
}

/** Wird jedes Bild gezeichnet? In allen Ansichten nach der Landung, solange die Seite zu sehen ist: alles Lebendige läuft dann in jedem Bild weiter. */
export const dauernd = ({ sichtbar = true, laedt = false } = {}) => sichtbar && !laedt;
