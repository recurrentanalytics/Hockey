// Der Anflug als Video: das Stück vom Weltall bis zwei Kilometer über die Stadt ist immer dasselbe Bild, also wird
// es einmal fein aufgenommen (tools/anflug/aufnahme.mjs) und abgespielt; das Telefon spielt Video mit seinem eigenen
// Chip, ruckelfrei und schärfer, als es die Erde live zeichnen könnte. Die Uhr des Anflugs (anflug.js) läuft dabei mit
// der Zeit des Videos: Untertitel und Stimmen bleiben darüber, und darunter zeichnet die Welt dasselbe Bild mit, damit
// am Ende alles geladen ist. Dann blendet das Video aus, und der Anflug fliegt live weiter bis zum Platz, in der Tageszeit
// und dem Wetter von jetzt. Kein Video, wenn es nicht schnell genug da ist (dann fliegt alles live) oder das Gerät Daten
// sparen will. Nur das Satellitenbild von EOX, nie Google (ihre Regeln verbieten das Speichern). Bei trübem Wetter
// fliegt man durch eine Wolkendecke, und in ihr geht das Video in die Live-Welt über; erst darunter regnet oder schneit es.
// Hier nur das Rechnen (tests/anflugvideo.test.mjs); gezeichnet wird in src/drei/anflugvideo3.js.

/**
 * Die Videos und ihr Schnitt: bis zu welcher Sekunde des Anflugs (`bis`), wie lange davor das Ausblenden beginnt
 * (`blende`), wie lange höchstens auf genug Daten gewartet wird (`warten`), ab wie vielen echten Bildpunkten Höhe die
 * große Fassung kommt (`gross`), und ab wann vor dem Ende die Welt darunter schon mitzeichnet (`vorlauf`).
 */
export const ANFLUG_VIDEO = {
  bis: 20.1, blende: 0.5, warten: 2.5, gross: 1300, vorlauf: 3,
  dateien: { quer: 'intro/anflug-quer-1080.mp4', gross: 'intro/anflug-quer-1440.mp4', hoch: 'intro/anflug-hoch-1080.mp4' },
};

/**
 * Welche Fassung passt: hochkant die hohe, quer ab `gross` echten Bildpunkten Höhe die große, sonst die kleine; keine,
 * wenn Daten gespart werden sollen. `breite`, `hoehe` in CSS-Pixeln, `dpr` Bildpunkte je CSS-Pixel.
 */
export function videoFuer({ breite, hoehe, dpr = 1, sparen = false }, regeln = ANFLUG_VIDEO) {
  if (sparen) return null;
  if (hoehe > breite) return 'hoch';
  return hoehe * dpr >= regeln.gross ? 'gross' : 'quer';
}

/**
 * Soll das Gerät Daten sparen? (Datensparmodus oder ein sehr langsames Netz.) `verbindung`: navigator.connection. Nicht
 * schon bei „3g“: Das ist eine grobe Schätzung des Browsers und sprang am 29.11.2026 im Prüf-Browser und vermutlich
 * auf dem Telefon darauf; dann flog alles live. Ob das Video rechtzeitig da ist, entscheidet ohnehin die Wartezeit.
 */
export const sparsam = (verbindung) => !!verbindung && (!!verbindung.saveData || /(^|-)2g$/.test(verbindung.effectiveType ?? ''));

/** Wie deckend das Video bei Sekunde t ist: ganz, bis das Ausblenden beginnt, dann bis `bis` hinunter auf nichts. */
export const deckung = (t, regeln = ANFLUG_VIDEO) => Math.max(0, Math.min(1, (regeln.bis - t) / regeln.blende));

/** Zeichnet die Welt bei Sekunde t des Videos schon mit (die letzten `vorlauf` Sekunden vor dem Ausblenden)? */
export const zeichnetMit = (t, regeln = ANFLUG_VIDEO) => t >= regeln.bis - regeln.blende - regeln.vorlauf;

/**
 * Die Wolkendecke beim Herunterkommen: wie dicht der Schleier bei `weite` Metern ist (0 … 1). Bei Sonne keiner, bei
 * aufgelockerter Bewölkung ein halber, sonst ein ganzer; am dichtesten bei `mitte`, wo das Video übergibt, und unter
 * `unten` (der Wolkenuntergrenze) wieder klar. `look`: das Wetter (environment.js).
 */
export const WOLKEN = { oben: 3200, mitte: 2000, unten: 1300, dicht: { sun: 0, partly: 0.55, clouds: 1, rain: 1, snow: 1, fog: 1 } };
export function wolkenSchleier(weite, look, w = WOLKEN) {
  const dicht = w.dicht[look] ?? 0;
  if (!dicht || weite >= w.oben || weite <= w.unten) return 0;
  const k = weite > w.mitte ? (w.oben - weite) / (w.oben - w.mitte) : (weite - w.unten) / (w.mitte - w.unten);
  return dicht * k * k * (3 - 2 * k);
}

/** Ist die Kamera unter der Wolkendecke (dann fallen Regen und Schnee)? */
export const unterWolken = (weite, w = WOLKEN) => weite < w.unten;
