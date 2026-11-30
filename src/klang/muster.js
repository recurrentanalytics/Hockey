// Die Mustersprache des Klanglabors (docs/audio/AUDIO_VISION.md): Musik als Text, den man während des Spielens ändern
// kann. Eine Zeile je Spur, `name: schritt schritt …`; ein Schritt ist eine Achtel. Töne heißen wie in der Musik
// (c4, f#3, bb2), `.` ist Pause, `~` hält den vorigen Ton, Schlagzeug sind Buchstaben (k Kick, s Snare, h Hi-Hat,
// x Herzschlag). `|` trennt Takte nur fürs Auge, `//` beginnt eine Bemerkung. `tempo: 84` und `akkorde: dm bb f c` (ein Akkord je Takt) sind
// Einstellungen. Rein, ohne Browser, unter Node getestet (tests/klang.test.mjs).

const STUFEN = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** A note name (c4, f#3, bb2, eb5) as a MIDI number, or null. */
export function midi(name) {
  const m = /^([a-g])(#|b)?(-?\d)$/.exec(String(name).trim().toLowerCase());
  if (!m) return null;
  return 12 * (Number(m[3]) + 1) + STUFEN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

/** MIDI number → frequency in Hz (a4 = 440). */
export const hz = (n) => 440 * 2 ** ((n - 69) / 12);

/** A chord name (dm, bb, f, c7, gmaj7, a, f#m) as MIDI numbers in octave 3 (root, third, fifth[, seventh]), or null. */
export function akkord(name) {
  const m = /^([a-g])(#|b)?(m|maj7|m7|7|sus4)?$/.exec(String(name).trim().toLowerCase());
  if (!m) return null;
  const grund = 48 + STUFEN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const art = m[3] ?? '';
  const intervalle = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7] }[art];
  return intervalle.map((i) => grund + i);
}

/**
 * Read a pattern text. Returns { tempo, akkorde: [[midi…] per bar], spuren: { name: [schritt …] }, fehler: [text] }.
 * A step is { ton: midi } | { schlag: 'k' } | { halten: true } | null (rest). Unknown tokens are reported, never thrown.
 */
export function lies(text) {
  const aus = { tempo: 84, akkorde: [], spuren: {}, fehler: [] };
  for (const [nr, rohZeile] of String(text).split('\n').entries()) {
    const zeile = rohZeile.replace(/\/\/.*$/, '').trim(); // (comments after //: a # belongs to note names)
    if (!zeile) continue;
    const m = /^([a-zäöüß_]+)\s*:\s*(.*)$/i.exec(zeile);
    if (!m) { aus.fehler.push(`Zeile ${nr + 1}: „name: …“ erwartet`); continue; }
    const name = m[1].toLowerCase(), teile = m[2].split(/\s+/).filter((t) => t && t !== '|');
    if (name === 'tempo') { const t = Number(teile[0]); if (t >= 30 && t <= 220) aus.tempo = t; else aus.fehler.push(`Zeile ${nr + 1}: Tempo 30 … 220`); continue; }
    if (name.startsWith('akkorde')) {
      const liste = teile.map((t) => akkord(t));
      liste.forEach((a, i) => { if (!a) aus.fehler.push(`Zeile ${nr + 1}: Akkord „${teile[i]}“ unbekannt`); });
      aus[name === 'akkorde' ? 'akkorde' : name] = liste.filter(Boolean);
      continue;
    }
    aus.spuren[name] = teile.map((t) => {
      if (t === '.') return null;
      if (t === '~') return { halten: true };
      if (/^[kshx]$/.test(t)) return { schlag: t };
      const n = midi(t);
      if (n == null) { aus.fehler.push(`Zeile ${nr + 1}: „${t}“ ist kein Ton`); return null; }
      return { ton: n };
    });
  }
  return aus;
}

/** How many eighth steps a note at step i of a track lasts (itself plus the `~` after it), at most to the track's end. */
export function laenge(spur, i) {
  let n = 1; while (i + n < spur.length && spur[i + n]?.halten) n++;
  return n;
}

/** The note of a chord nearest to `ziel` (MIDI), in any octave: for sounds that should fall into the harmony. */
export function naechsterTon(akkordTöne, ziel) {
  let best = null, abstand = Infinity;
  for (const t of akkordTöne) for (let o = -4; o <= 4; o++) { const n = t + 12 * o, d = Math.abs(n - ziel); if (d < abstand) { abstand = d; best = n; } }
  return best;
}

/** The first pattern: the motif „Hockeyherz“ (the puck's heartbeat as its rhythm), in D minor; its major colour in F. */
export const ANFANG = `tempo: 84
akkorde: dm bb f c
akkorde_farbe: f c dm bb
melodie: d5 ~ . f5 a5 ~ g5 . | f5 ~ . e5 d5 ~ ~ . | a4 ~ . c5 d5 ~ e5 . | f5 ~ e5 ~ c5 ~ ~ .
zupf: d4 a4 f4 a4 d4 a4 f4 a4 | bb3 f4 d4 f4 bb3 f4 d4 f4 | f4 c5 a4 c5 f4 c5 a4 c5 | c4 g4 e4 g4 c4 g4 e4 g4
bass: d2 ~ ~ ~ d2 ~ a1 ~ | bb1 ~ ~ ~ bb1 ~ f1 ~ | f2 ~ ~ ~ f2 ~ c2 ~ | c2 ~ ~ ~ c2 ~ g1 ~
schlag: k . h s . k h s | k . h s . k h s | k . h s . k h s | k k h s . k s s
herz: x . x . . . . . | x . x . . . . .
`;
