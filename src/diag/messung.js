// Auswertung der Bildzeiten für die Leistungsanzeige (fps.js) und die Messfahrt (messfahrt.js).
// Rein, ohne Browser: tests/messung.test.mjs. Nichts wird gespeichert oder übertragen.

/** Typische Bildwiederholraten von Displays; die gemessene wird auf die nächste gerundet. */
export const RATEN = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165];

/**
 * Kennzahlen aus Bildabständen (ms): Durchschnitt, Median, 99 %, Maximum, 1%-Low, erkannter Takt, Anteil der
 * Ruckler (Bild deutlich länger als der übliche Schlag) und Hänger über 100 ms. Weniger als 10 Bilder: null.
 */
export function auswerten(werte) {
  const m = werte.length;
  if (m < 10) return null;
  const s = Float64Array.from(werte).sort();
  const q = (p) => s[Math.min(m - 1, Math.floor(p * (m - 1)))];
  let summe = 0;
  for (let i = 0; i < m; i++) summe += werte[i];
  // der Takt des Bildschirms: das schnelle Ende der Verteilung (10 %), wo ungestörte Bilder liegen
  const schnell = q(0.1);
  const hz = RATEN.reduce((b, r) => (Math.abs(1000 / r - schnell) < Math.abs(1000 / b - schnell) ? r : b), 60);
  // ein Ruckler ist ein Bild deutlich länger als der übliche Schlag. Der Schlag ist der Median, nicht der Takt:
  // ein 120-Hz-Bildschirm, der ruhig 60 Bilder zeigt, ist flüssig, nicht ruckelig.
  const schlag = Math.max(1000 / hz, q(0.5));
  let lang = 0, haenger = 0;
  for (let i = 0; i < m; i++) { if (werte[i] > schlag * 1.5) lang++; if (werte[i] > 100) haenger++; }
  // 1%-Low: die Bildrate in den langsamsten 1 % der Bilder (deren mittlere Dauer)
  const k = Math.max(1, Math.round(m * 0.01));
  let schlimm = 0;
  for (let i = m - k; i < m; i++) schlimm += s[i];
  // Schwankung: Standardabweichung der Bildzeit
  const mittel = summe / m;
  let qs = 0;
  for (let i = 0; i < m; i++) qs += (werte[i] - mittel) ** 2;
  return {
    bilder: m, sekunden: summe / 1000,
    fps: (m * 1000) / summe, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: s[m - 1], streuung: Math.sqrt(qs / m),
    low1: (1000 * k) / schlimm, hz, ruckler: lang / m, haenger,
  };
}

/**
 * In welchem Abschnitt die Welt gerade ist, aus dem, was man sieht: im Spiel; mitten in einem Wechsel; Iso (nah,
 * weit); 3D stehend, in Bewegung oder weit draußen. `lage`: { imSpiel, ansicht, wechsel, bewegt, weit }.
 */
export function abschnitt({ imSpiel = false, ansicht = null, wechsel = false, bewegt = false, weit = false, anflug = false, titel = false, laden = false } = {}) {
  if (laden) return 'laden'; // still under the loading screen (the world not yet shown): apart from the approach
  if (anflug) return 'anflug'; // the approach from space, and the title after it: sections of their own
  if (titel) return 'titel';
  if (imSpiel) return 'spiel';
  if (wechsel) return 'wechsel';
  if (ansicht === 'iso') return weit ? 'iso-weit' : 'iso';
  if (weit) return '3d-weit';
  return bewegt ? '3d-bewegt' : '3d-steht';
}

/** Sammelt Bildzeiten je Abschnitt, höchstens `grenze` je Abschnitt (die ältesten fallen heraus). */
export function sammler(grenze = 20000) {
  const je = new Map();
  return {
    add(name, dt) {
      let a = je.get(name);
      if (!a) je.set(name, (a = { werte: new Float32Array(grenze), n: 0 }));
      a.werte[a.n % grenze] = dt; a.n++;
    },
    leeren() { je.clear(); },
    get namen() { return [...je.keys()]; },
    /** { abschnitt: Kennzahlen } für alle Abschnitte mit genug Bildern. */
    auswertung() {
      const aus = {};
      for (const [name, a] of je) { const k = auswerten(a.werte.subarray(0, Math.min(a.n, grenze))); if (k) aus[name] = k; }
      return aus;
    },
  };
}

/** Kennzahlen auf lesbare Stellen gerundet, für den Bericht. */
export const gerundet = (k) => k && Object.fromEntries(Object.entries(k).map(([s, v]) => [s, typeof v === 'number' ? Math.round(v * (s === 'ruckler' ? 1000 : 10)) / (s === 'ruckler' ? 1000 : 10) : v]));

/** Der Bericht zum Kopieren: Gerät, Einstellungen, Ladezeit, Werte je Abschnitt. */
export function bericht({ geraet = {}, einstellungen = {}, ladezeit = null, abschnitte = {}, notiz = '', zaehler = null } = {}) {
  return {
    art: 'BORSTENBOOM Messung', version: 1, zeit: new Date().toISOString(),
    geraet, einstellungen, ladezeitSekunden: ladezeit === null ? null : Math.round(ladezeit / 100) / 10,
    abschnitte: Object.fromEntries(Object.entries(abschnitte).map(([n, k]) => [n, gerundet(k)])),
    notiz,
    ...(zaehler ? { zaehler } : {}), // what the page counted meanwhile (the Three.js probe: welt3.zaehler)
  };
}
