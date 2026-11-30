// On-screen keyboard for the gamepad (pure logic, no DOM): a grid of keys, a cursor that wraps at the edges,
// typing with automatic capitals, delete, and the actions "done" / "close". The family builder draws it (baukasten.js).

export const MAX_ZEICHEN = 20;
const BUCHSTABEN = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'Ä', 'Ö', 'Ü', 'ß'];
const SPALTEN = 10;

/** The rows of keys: { art: 'zeichen' | 'strich' | 'leer' | 'loesche' | 'fertig', wert?, text }. */
export const RASTER = (() => {
  const zeilen = [];
  for (let i = 0; i < BUCHSTABEN.length; i += SPALTEN) zeilen.push(BUCHSTABEN.slice(i, i + SPALTEN).map((b) => ({ art: 'zeichen', wert: b, text: b })));
  zeilen.push([{ art: 'leer', wert: ' ', text: 'Leerzeichen' }, { art: 'strich', wert: '-', text: '-' }, { art: 'loesche', text: '⌫' }, { art: 'fertig', text: 'Fertig' }]);
  return zeilen;
})();

/** Move the cursor one step; it wraps around at all edges, and keeps the column as far as the row is long. */
export function bewege(pos, richtung, raster = RASTER) {
  let { zeile, spalte } = pos;
  const n = raster.length;
  if (richtung === 'hoch') { zeile = (zeile - 1 + n) % n; spalte = Math.min(spalte, raster[zeile].length - 1); }
  else if (richtung === 'runter') { zeile = (zeile + 1) % n; spalte = Math.min(spalte, raster[zeile].length - 1); }
  else if (richtung === 'links') spalte = (spalte - 1 + raster[zeile].length) % raster[zeile].length;
  else if (richtung === 'rechts') spalte = (spalte + 1) % raster[zeile].length;
  return { zeile, spalte };
}

/** The character as typed after `text`: capital at the start and after a space or hyphen, else small. */
export function gross(text, zeichen) {
  if (zeichen === 'ß' || zeichen === ' ' || zeichen === '-') return zeichen;
  const davor = text.slice(-1);
  return davor === '' || davor === ' ' || davor === '-' ? zeichen.toUpperCase() : zeichen.toLowerCase();
}

/** Type one character; ignored when the text is full, and no space or hyphen at the start or after another. */
export function tippe(text, zeichen, max = MAX_ZEICHEN) {
  if (text.length >= max) return text;
  if ((zeichen === ' ' || zeichen === '-') && (text === '' || /[ -]$/.test(text))) return text;
  return text + gross(text, zeichen);
}

/** Delete the last character. */
export const loesche = (text) => text.slice(0, -1);

/** The first state: the cursor on the first key. */
export const anfang = (text = '') => ({ text: String(text), zeile: 0, spalte: 0, aktion: null });

/**
 * One pad input on the open keyboard. `f`: { hoch, runter, links, rechts, ok, zurueck, start }.
 * Returns the next state; `aktion` is 'fertig' (accept the text), 'schliessen' (B on an empty field) or null.
 * Returns null when the input is not used by the keyboard.
 */
export function schritt(zustand, f, max = MAX_ZEICHEN, raster = RASTER) {
  const z = { ...zustand, aktion: null };
  const r = f.hoch ? 'hoch' : f.runter ? 'runter' : f.links ? 'links' : f.rechts ? 'rechts' : null;
  if (r) return { ...z, ...bewege(z, r, raster) };
  if (f.start) return { ...z, aktion: 'fertig' };
  if (f.zurueck) return z.text === '' ? { ...z, aktion: 'schliessen' } : { ...z, text: loesche(z.text) };
  if (f.ok) {
    const taste = raster[z.zeile][z.spalte];
    if (taste.art === 'fertig') return { ...z, aktion: 'fertig' };
    if (taste.art === 'loesche') return { ...z, text: loesche(z.text) };
    return { ...z, text: tippe(z.text, taste.wert, max) };
  }
  return null;
}
