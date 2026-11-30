// Das kleine Klangsystem von BORSTENBOOM! (docs/audio/AUDIO_VISION.md), erster Prototyp: Web Audio, keine Abhängigkeiten.
// Ein Taktgeber, der vorausplant (die Töne liegen auf die Probe genau, auch wenn das Bild ruckelt); ein paar eigene
// Instrumente (Spieluhr, Glockenspiel, Melodica, Zupfen, Pad, Bass, Schlagzeug, der Herzschlag des Pucks, Wind); die
// Musik aus Mustern (muster.js), die man im Lauf ändern kann. Zwei Regler erzählen die Geschichte: `farbe` (0 die graue
// Welt: eine Spieluhr hinter Schnee … 1 das kleine Orchester) und `sturm`. Spielereignisse (Pass, Schuss, Pfosten, Bande,
// Parade, Tor) klingen sofort; ihr musikalisches Echo fällt auf den nächsten Schlag und in den Akkord des Augenblicks.
import { lies, laenge, hz, naechsterTon, ANFANG } from './muster.js';

const weich = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** How loud each layer plays at a colour (0 … 1) and a storm (0 … 1): the story told by the orchestra. */
export function schichten(farbe, sturm = 0) {
  const ruhe = 1 - 0.5 * sturm;
  return {
    spieluhr: (1 - 0.65 * weich(0.55, 0.9, farbe)) * ruhe,
    zupf: weich(0.25, 0.5, farbe) * ruhe,
    pad: weich(0.3, 0.6, farbe) * ruhe,
    melodica: weich(0.55, 0.85, farbe) * ruhe,
    bass: weich(0.55, 0.8, farbe) * ruhe,
    schlag: weich(0.7, 0.95, farbe) * ruhe,
    glocke: 0.55 * weich(0.8, 1, farbe) * ruhe,
    herz: 1 - 0.45 * farbe,
    wind: 0.08 + 0.5 * sturm,
  };
}

/** The tempo at a colour: slow and heavy in the grey, quick and light in full colour (around the pattern's tempo). */
export const tempoBei = (grund, farbe) => grund * (0.86 + 0.28 * farbe);

/** How bright the music is (the snow filter's cutoff, Hz): muffled in the grey, open in colour, closer in a storm. */
export const helligkeit = (farbe, sturm = 0) => (700 + 15000 * farbe * farbe) * (1 - 0.6 * sturm);

// ------------------------------------------------------------------ the story's listening picture (pure)

/** The stations the story may name in `geschichte.musik.station` (REGIEKONZEPT, contract story <-> sound). */
export const STATIONEN = ['menue', 'intro', 'baukasten', 'wohnzimmer', 'draussen', 'sturm', 'graben', 'stille', 'heimweg', 'heimkehr', 'ende'];
/** The silence of the story's silent moment, seconds (the story allows the music again after it). */
export const STILLE_SEKUNDEN = 2.5;
/** The ending: the motif plays once whole (the pattern's four bars, seconds), then fades out over `ENDE_AUS`. */
export const ENDE_GANZ = 14, ENDE_AUS = 8;
/** What the sound offers to a player who has pressed only a gamepad button (P2): browsers need a click or a key. */
export const TON_HINWEIS = 'Für Ton einmal klicken oder eine Taste drücken.';

const zahl = (x, d = null) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const klemme = (x) => Math.max(0, Math.min(1, x));

/** Read what the story sends (`geschichte.musik`): unknown things ignored, missing fields calm defaults. */
export function lageLesen(m) {
  const n = zahl(m?.naehe);
  return {
    stille: m?.stille === true,
    naehe: n == null ? null : klemme(n),
    station: STATIONEN.includes(m?.station) ? m.station : null,
    sturm: klemme(zahl(m?.sturm, 0)),
  };
}

/** Breathing pauses of the intro: the music box plays about 7 s, rests about 5 s (smooth), `seit` seconds into the intro. */
export function atem(seit) {
  const p = ((seit % 12) + 12) % 12;
  return weich(0, 1.5, p) * (1 - weich(7, 8.5, p));
}

/** The ending's motif: whole for ENDE_GANZ seconds, then fading out. */
export const endeKurve = (seit) => 1 - weich(ENDE_GANZ, ENDE_GANZ + ENDE_AUS, seit);

/**
 * How the story's request mixes the layers: { spieluhr, rest, herz } as factors (0 ... 1), `wind` absolute (0 ... 1),
 * `gestimmt` (the music box in tune: the leitmotif "tuned" on the way home). `seit`: seconds since the station began.
 * No station and no flags: the calm default (the wind follows the storm only).
 */
export function lageMix({ stille = false, naehe = null, station = null, sturm = 0, seit = 0 } = {}) {
  const windSturm = 0.6 * Math.min(1, 1.6 * sturm);
  let m = { spieluhr: 1, rest: 1, herz: 1, wind: windSturm, gestimmt: false };
  const setze = (o) => { m = { ...m, ...o }; };
  switch (station) {
    case 'menue': setze({ spieluhr: 0, rest: 0, herz: 0.35, wind: Math.max(0.45, windSturm) }); break; // wind and a distant heart, no melody
    case 'intro': setze({ spieluhr: atem(seit), rest: 0, herz: 0.5, wind: Math.max(0.12, windSturm) }); break;
    case 'baukasten': setze({ spieluhr: 0.7, rest: 0.2, herz: 0.6, wind: 0 }); break;
    case 'wohnzimmer': setze({ spieluhr: 0.3, rest: 0.1, herz: 0.2, wind: 0 }); break; // indoors: no wind, the music box very quiet
    case 'graben': setze({ spieluhr: 0.45, rest: 0.3, herz: 1 }); break;
    case 'stille': setze({ spieluhr: 0, rest: 0, herz: 0, wind: 0 }); break;
    case 'heimweg': setze({ wind: 0, gestimmt: true }); break;
    case 'heimkehr': setze({ wind: 0 }); break;
    case 'ende': setze({ spieluhr: endeKurve(seit), rest: 0, herz: 0, wind: 0, gestimmt: true }); break;
    default: break; // draussen, sturm, none: as the colour and the storm say
  }
  // in a storm the melody is silent (music box x (1 - storm)^2), only the heart stays, louder the nearer the Boni
  if (naehe != null) {
    const ruhig = (1 - sturm) ** 2;
    m.spieluhr *= ruhig; m.rest *= ruhig;
    m.herz *= 1 - sturm * (1 - (0.3 + 0.7 * naehe));
  }
  if (stille) m = { ...m, spieluhr: 0, rest: 0, herz: 0, wind: 0 };
  return m;
}

/** Apply the mix to the layers (all zero in the silence). */
export function schichtenMitLage(farbe, sturm, mix) {
  const s = schichten(farbe, sturm);
  if (!mix) return s;
  const aus = {};
  for (const [k, v] of Object.entries(s)) aus[k] = k === 'wind' ? mix.wind : v * (k === 'spieluhr' ? mix.spieluhr : k === 'herz' ? mix.herz : mix.rest);
  return aus;
}

/** The note of a chord going up as the rings melt: ring 0 the root, then the chord's notes, then the next octave. */
export function tauenTon(akkordToene, ring, grund = 72) {
  const a = [...akkordToene].map((n) => ((n % 12) + 12) % 12).sort((x, y) => x - y);
  const r = Math.max(0, Math.floor(zahl(ring, 0))), i = r % a.length, o = Math.min(2, Math.floor(r / a.length));
  return grund - (grund % 12) + a[i] + 12 * o;
}

/** Normalize an event's argument: a number (strength) or the story's `mehr` object ({ staerke, stich, ring }). */
export function ereignisArg(mehr) {
  const o = typeof mehr === 'number' ? { staerke: mehr } : (mehr && typeof mehr === 'object' ? mehr : {});
  return {
    staerke: Math.max(0.05, Math.min(1, zahl(o.staerke, 1))),
    stich: Math.max(1, Math.min(6, Math.round(zahl(o.stich, 1)))),
    ring: Math.max(0, Math.min(12, Math.round(zahl(o.ring, 0)))),
  };
}

/** The story's moments the sound knows (besides the match's). */
export const STORY_EREIGNISSE = ['schritt', 'graben', 'fund', 'tauen', 'tuer', 'heimkehr', 'puls'];

// ------------------------------------------------------------------ the page (browser)

/**
 * Start the sound system (call from a press: browsers start sound only then). `wind`: its own wind in a storm (the lab;
 * the world has its storm's). Returns { start(), stop(), muster(text) → fehler, farbe, sturm, lautstaerke,
 * ereignis(name, staerke | mehr), set lage(mix), get zustand, ctx }.
 */
export function starteKlang({ text = ANFANG, wind: mitWind = true } = {}) {
  const ctx = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)({ latencyHint: 'interactive' });
  // ---- the buses: music through the snow filter, effects dry; both into a shared hall and a gentle compressor
  const master = ctx.createGain(); master.gain.value = 0.8;
  const presse = ctx.createDynamicsCompressor(); presse.threshold.value = -14; presse.ratio.value = 3; presse.attack.value = 0.004; presse.release.value = 0.2;
  master.connect(presse).connect(ctx.destination);
  const messer = ctx.createAnalyser(); messer.fftSize = 1024; presse.connect(messer); const probe = new Float32Array(messer.fftSize); // (the level, for the lab's meter)
  const hall = ctx.createConvolver(), hallZurueck = ctx.createGain(); hallZurueck.gain.value = 0.35;
  hall.buffer = (() => { const n = ctx.sampleRate * 2.6, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6; } return b; })();
  hall.connect(hallZurueck).connect(master);
  const musik = ctx.createGain(), schnee = ctx.createBiquadFilter(); schnee.type = 'lowpass'; schnee.Q.value = 0.4;
  const musikHall = ctx.createGain(); musikHall.gain.value = 0.5;
  musik.connect(schnee); schnee.connect(master); schnee.connect(musikHall).connect(hall);
  const effekte = ctx.createGain(), effekteHall = ctx.createGain(); effekteHall.gain.value = 0.18;
  effekte.connect(master); effekte.connect(effekteHall).connect(hall);
  const rauschen = (() => { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; })();
  // the wind: noise through a band that wanders
  const windQuelle = ctx.createBufferSource(); windQuelle.buffer = rauschen; windQuelle.loop = true;
  const windBand = ctx.createBiquadFilter(); windBand.type = 'bandpass'; windBand.frequency.value = 500; windBand.Q.value = 0.8;
  const wind = ctx.createGain(); wind.gain.value = 0;
  windQuelle.connect(windBand).connect(wind).connect(master); windQuelle.start();

  // ---- small building blocks
  const huelle = (g, t, { an = 0.005, gipfel = 0.3, ab = 0.5, halten = 0 } = {}) => {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gipfel), t + an);
    if (halten) g.gain.setValueAtTime(gipfel, t + an + halten);
    g.gain.exponentialRampToValueAtTime(0.0001, t + an + halten + ab);
    return t + an + halten + ab + 0.05;
  };
  const ton = (t, f, { art = 'sine', ziel = musik, ...h } = {}) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = art; o.frequency.setValueAtTime(f, t);
    o.connect(g).connect(ziel); const ende = huelle(g, t, h); o.start(t); o.stop(ende); return o;
  };
  const geraeusch = (t, { art = 'bandpass', f = 1000, q = 1, ziel = effekte, ...h } = {}) => {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = rauschen; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2; fl.type = art; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    s.connect(fl).connect(g).connect(ziel); const ende = huelle(g, t, h); s.start(t, Math.random() * 1.5); s.stop(ende); return fl;
  };

  // ---- the instruments
  let farbe = 0, sturm = 0, lageMixJetzt = null, gestimmt = false;
  const INSTR = {
    /** A music box: FM bells, a little out of tune in the grey. */
    spieluhr(t, n, v) {
      const cent = gestimmt ? 0 : (Math.random() * 2 - 1) * 30 * (1 - farbe), f = hz(n) * 2 ** (cent / 1200);
      const o = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
      o.frequency.value = f; m.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.6);
      m.connect(mg).connect(o.frequency); o.connect(g).connect(musik);
      const ende = huelle(g, t, { an: 0.002, gipfel: 0.18 * v, ab: 1.4 }); o.start(t); m.start(t); o.stop(ende); m.stop(ende);
    },
    glocke(t, n, v) { ton(t, hz(n + 12), { gipfel: 0.12 * v, ab: 0.9 }); ton(t, hz(n + 12) * 2.76, { gipfel: 0.04 * v, ab: 0.35 }); },
    kalimba(t, n, v, ziel = musik) { ton(t, hz(n), { gipfel: 0.16 * v, ab: 0.5, ziel }); ton(t, hz(n) * 5.4, { gipfel: 0.03 * v, ab: 0.12, ziel }); },
    melodica(t, n, dauer, v) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'square'; o2.type = 'sawtooth'; o.frequency.value = hz(n); o2.frequency.value = hz(n) * 1.003; fl.type = 'lowpass'; fl.frequency.value = 2400;
      lfo.frequency.value = 5.2; lg.gain.value = hz(n) * 0.006; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
      o.connect(fl); o2.connect(fl); fl.connect(g).connect(musik);
      const ende = huelle(g, t, { an: 0.03, gipfel: 0.07 * v, halten: Math.max(0, dauer - 0.1), ab: 0.12 });
      for (const x of [o, o2, lfo]) { x.start(t); x.stop(ende); }
    },
    zupf(t, n, v) {
      const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz(n);
      fl.type = 'lowpass'; fl.frequency.setValueAtTime(3200, t); fl.frequency.exponentialRampToValueAtTime(500, t + 0.35);
      o.connect(fl).connect(g).connect(musik); const ende = huelle(g, t, { an: 0.003, gipfel: 0.13 * v, ab: 0.45 }); o.start(t); o.stop(ende);
    },
    pad(t, akkordToene, dauer, v) {
      for (const n of akkordToene) for (const d of [-7, 7]) {
        const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n + 12); o.detune.value = d;
        fl.type = 'lowpass'; fl.frequency.value = 900; o.connect(fl).connect(g).connect(musik);
        const ende = huelle(g, t, { an: 0.6, gipfel: 0.022 * v, halten: Math.max(0, dauer - 0.9), ab: 0.9 }); o.start(t); o.stop(ende);
      }
    },
    bass(t, n, dauer, v) {
      ton(t, hz(n), { gipfel: 0.3 * v, an: 0.006, halten: Math.max(0, dauer * 0.6), ab: 0.25 });
      ton(t, hz(n) * 2, { art: 'triangle', gipfel: 0.06 * v, an: 0.006, halten: Math.max(0, dauer * 0.4), ab: 0.15 });
    },
    k(t, v) { const o = ton(t, 120, { gipfel: 0.55 * v, an: 0.002, ab: 0.28 }); o.frequency.exponentialRampToValueAtTime(45, t + 0.2); geraeusch(t, { art: 'highpass', f: 4000, gipfel: 0.08 * v, ab: 0.01, ziel: musik }); },
    s(t, v) { geraeusch(t, { f: 1800, q: 0.8, gipfel: 0.25 * v, ab: 0.16, ziel: musik }); ton(t, 190, { art: 'triangle', gipfel: 0.12 * v, ab: 0.08 }); },
    h(t, v) { geraeusch(t, { art: 'highpass', f: 7000, gipfel: 0.07 * v, ab: 0.035, ziel: musik }); ton(t, 2100, { art: 'triangle', gipfel: 0.02 * v, ab: 0.02 }); }, // (a stick's click)
    /** The puck's heart: a warm, low beat with a bell in it (the chord's root). */
    x(t, v, grund = 50) { const o = ton(t, 72, { gipfel: 0.5 * v, an: 0.004, ab: 0.32 }); o.frequency.exponentialRampToValueAtTime(46, t + 0.25); ton(t, hz(grund + 24), { gipfel: 0.025 * v, ab: 0.7 }); },
  };

  // ---- the pattern, the clock
  let muster = lies(text), akkordJetzt = muster.akkorde[0] ?? [50, 53, 57], tempo = tempoBei(muster.tempo, farbe), schritt = 0, naechste = 0, laeuft = false, uhr = null;
  let torTakte = 0; const geplant = []; // [{ s, t }] the steps laid out ahead (for echoes on the next beat)
  const satz = () => (farbe >= 0.5 && muster.akkorde_farbe?.length ? muster.akkorde_farbe : muster.akkorde);
  const g = () => schichtenMitLage(Math.min(1, farbe + (torTakte > 0 ? 0.25 : 0)), sturm, lageMixJetzt);
  function spieleSchritt(s, t) {
    const achtel = 60 / tempo / 2;
    if (s % 8 === 0) { // a new bar: its chord, its tempo, its colour
      const a = satz(); akkordJetzt = a.length ? a[Math.floor(s / 8) % a.length] : akkordJetzt; if (torTakte > 0) torTakte--;
      const lg = g(); if (lg.pad > 0.01) INSTR.pad(t, akkordJetzt, achtel * 8, lg.pad);
    }
    const lg = g();
    for (const [name, spur] of Object.entries(muster.spuren)) {
      if (!spur.length) continue;
      const i = s % spur.length, x = spur[i]; if (!x || x.halten) continue;
      const dauer = laenge(spur, i) * achtel;
      if (name === 'melodie' && x.ton != null) {
        if (lg.spieluhr > 0.01) INSTR.spieluhr(t, x.ton, lg.spieluhr);
        if (lg.melodica > 0.01) INSTR.melodica(t, x.ton - 12, dauer, lg.melodica);
        if (lg.glocke > 0.01) INSTR.glocke(t, x.ton, lg.glocke);
      } else if (name === 'zupf' && x.ton != null && lg.zupf > 0.01) INSTR.zupf(t, x.ton, lg.zupf);
      else if (name === 'bass' && x.ton != null && lg.bass > 0.01) INSTR.bass(t, x.ton, dauer, lg.bass);
      else if (name === 'schlag' && x.schlag && lg.schlag > 0.01) INSTR[x.schlag]?.(t, lg.schlag);
      else if (name === 'herz' && x.schlag === 'x') INSTR.x(t, lg.herz, akkordJetzt[0]);
    }
  }
  function planen() {
    const vorlauf = 0.12;
    while (naechste < ctx.currentTime + vorlauf) {
      if (schritt % 8 === 0) tempo = tempoBei(muster.tempo, farbe);
      spieleSchritt(schritt, naechste); geplant.push({ s: schritt, t: naechste }); if (geplant.length > 64) geplant.shift();
      naechste += 60 / tempo / 2; schritt++;
    }
    // the sound follows the sliders smoothly
    const lg = g(), jetzt = ctx.currentTime;
    schnee.frequency.setTargetAtTime(helligkeit(farbe, sturm), jetzt, 0.3);
    musikHall.gain.setTargetAtTime(0.6 - 0.3 * farbe, jetzt, 0.5);
    wind.gain.setTargetAtTime(laeuft && mitWind ? 0.25 * lg.wind * (0.85 + 0.15 * Math.sin(jetzt * 0.9)) : 0, jetzt, 0.4);
    windBand.frequency.setTargetAtTime(380 + 900 * sturm + 200 * Math.sin(jetzt * 0.7), jetzt, 0.5);
  }
  /** When the next eighth (or `je` eighths: 2 a beat, 8 a bar) begins, from now. */
  const naechsterSchlag = (je = 1) => {
    const jetzt = ctx.currentTime + 0.01;
    const k = geplant.find((x) => x.t > jetzt && x.s % je === 0);
    if (k) return { t: k.t, s: k.s };
    let s = schritt, t = naechste; while (s % je !== 0) { t += 60 / tempo / 2; s++; } return { t, s };
  };

  // ---- the game's events: the hit at once, its musical echo on the next beat, in the chord
  const EREIGNIS = {
    pass(v) {
      const t = ctx.currentTime + 0.003;
      geraeusch(t, { f: 2300, q: 3, gipfel: 0.4 * v, ab: 0.05 }); ton(t, 520, { art: 'triangle', gipfel: 0.12 * v, ab: 0.04, ziel: effekte });
      const n = naechsterSchlag(1); INSTR.kalimba(n.t, naechsterTon(akkordJetzt, 76), 0.6 * v, effekte);
    },
    schuss(v) { // v: how charged (0 … 1): deeper body, longer flight, brighter crack
      const t = ctx.currentTime + 0.003;
      geraeusch(t, { art: 'highpass', f: 1500 + 1500 * v, gipfel: 0.75, ab: 0.07 + 0.05 * v });
      const k = ton(t, 110 - 30 * v, { gipfel: 0.45 + 0.3 * v, an: 0.002, ab: 0.15 + 0.15 * v, ziel: effekte }); k.frequency.exponentialRampToValueAtTime(45, t + 0.2);
      const fl = geraeusch(t + 0.02, { f: 500, q: 1.2, gipfel: 0.14 + 0.1 * v, an: 0.05, ab: 0.25 + 0.35 * v }); fl.frequency.exponentialRampToValueAtTime(1800, t + 0.3 + 0.3 * v);
      const n = naechsterSchlag(1), a = akkordJetzt;
      INSTR.kalimba(n.t, naechsterTon(a, 72), 0.7, effekte); INSTR.kalimba(n.t + 60 / tempo / 2, naechsterTon(a, 79), 0.6 + 0.4 * v, effekte);
    },
    pfosten(v) { // ringing iron, tuned into the chord: a third in the grey, a bright fifth in colour
      const t = ctx.currentTime + 0.003, n = naechsterTon(akkordJetzt, farbe < 0.5 ? 86 : 91);
      ton(t, hz(n), { gipfel: 0.22 * v, ab: 1.4, ziel: effekte }); ton(t, hz(n) * 2.42, { gipfel: 0.08 * v, ab: 0.7, ziel: effekte }); ton(t, hz(n) * 3.9, { gipfel: 0.04 * v, ab: 0.3, ziel: effekte });
      geraeusch(t, { art: 'highpass', f: 3000, gipfel: 0.3 * v, ab: 0.03 });
    },
    bande(v) { // the Boni's fence: a dull thud and a rattle
      const t = ctx.currentTime + 0.003;
      geraeusch(t, { art: 'lowpass', f: 420, gipfel: 0.7 * v, ab: 0.16 });
      geraeusch(t, { art: 'highpass', f: 2600, gipfel: 0.22 * v, ab: 0.32 });
      for (const f of [1320, 1710, 2290]) ton(t, f, { art: 'square', gipfel: 0.015 * v, ab: 0.4, ziel: effekte });
      const n = naechsterSchlag(2); INSTR.k(n.t, 0.5 * v);
    },
    parade(v) { const t = ctx.currentTime + 0.003; geraeusch(t, { art: 'lowpass', f: 700, gipfel: 0.6 * v, ab: 0.12 }); ton(t, 160, { gipfel: 0.25 * v, ab: 0.09, ziel: effekte }); },
    /** The goal: the horn at once, the crowd swells, the music resolves on the next bar and plays in colour for four bars. */
    tor() {
      const t = ctx.currentTime + 0.003;
      for (const n of akkordJetzt) ton(t, hz(n), { art: 'sawtooth', gipfel: 0.07, an: 0.04, halten: 0.9, ab: 0.6, ziel: effekte });
      const jubel = geraeusch(t, { f: 900, q: 0.6, gipfel: 0.3, an: 0.3, halten: 1.2, ab: 1.2 }); jubel.frequency.linearRampToValueAtTime(1400, t + 1);
      const takt = naechsterSchlag(8), achtel = 60 / tempo / 2, motiv = (muster.spuren.melodie ?? []).filter((x) => x?.ton != null).slice(0, 6);
      motiv.forEach((x, i) => INSTR.glocke(takt.t + i * achtel * 0.5, x.ton, 1));
      geraeusch(takt.t, { art: 'highpass', f: 6000, gipfel: 0.18, ab: 1.6, ziel: musik }); // (a cymbal on the one)
      torTakte = 4;
    },
    /** A soft crunch of a step in snow; `v` 0 ... 1 is how hard, each one a little different. */
    schritt(v) {
      const t = ctx.currentTime + 0.003, z = 0.85 + Math.random() * 0.3;
      geraeusch(t, { art: 'lowpass', f: 900 * z, q: 0.5, gipfel: 0.16 * v, an: 0.006, ab: 0.09 });
      geraeusch(t + 0.012, { art: 'bandpass', f: 2400 * z, q: 1.2, gipfel: 0.05 * v, an: 0.004, ab: 0.06 });
    },
    /** A dig: a muffled puff and a crunch, stronger with each stroke (`stich` 1 ... 6), a quiet heartbeat beneath. */
    graben(v, { stich = 1 } = {}) {
      const t = ctx.currentTime + 0.003, k = stich / 6;
      const puff = geraeusch(t, { art: 'lowpass', f: 700 + 500 * k, q: 0.6, gipfel: 0.3 + 0.3 * k, an: 0.01, ab: 0.22 + 0.1 * k }); puff.frequency.exponentialRampToValueAtTime(220, t + 0.25);
      for (let i = 0; i < 2 + Math.round(k * 2); i++) geraeusch(t + 0.05 + i * 0.045, { art: 'bandpass', f: 1500 + Math.random() * 1200, q: 1.1, gipfel: 0.1 + 0.08 * k, an: 0.004, ab: 0.07 });
      INSTR.x(t + 0.18, 0.25 + 0.15 * k, akkordJetzt[0]);
    },
    /** A find: a small bell accent in the chord, with its fifth. */
    fund(v) {
      const t = ctx.currentTime + 0.003, n = naechsterTon(akkordJetzt, 88);
      ton(t, hz(n), { gipfel: 0.2 * v, ab: 1.3, ziel: effekte }); ton(t + 0.09, hz(n + 7), { gipfel: 0.14 * v, ab: 1.5, ziel: effekte }); ton(t, hz(n) * 2.76, { gipfel: 0.04 * v, ab: 0.4, ziel: effekte });
    },
    /** A ring melts: a bell in the key, higher with each ring (`ring` 0 ... n). */
    tauen(v, { ring = 0 } = {}) {
      const t = ctx.currentTime + 0.003, n = tauenTon(akkordJetzt, ring, 76);
      ton(t, hz(n), { gipfel: 0.2 * v, ab: 1.6, ziel: effekte }); ton(t, hz(n) * 2.76, { gipfel: 0.05 * v, ab: 0.5, ziel: effekte }); ton(t + 0.12, hz(n + 12), { gipfel: 0.07 * v, ab: 1.1, ziel: effekte });
    },
    /** A wooden door: a knock, a low thud, a short creak. */
    tuer(v) {
      const t = ctx.currentTime + 0.003;
      const k = ton(t, 190, { gipfel: 0.4 * v, an: 0.002, ab: 0.12, ziel: effekte }); k.frequency.exponentialRampToValueAtTime(80, t + 0.1);
      geraeusch(t, { art: 'lowpass', f: 420, gipfel: 0.45 * v, an: 0.002, ab: 0.16 });
      const kn = geraeusch(t + 0.12, { f: 330, q: 9, gipfel: 0.06 * v, an: 0.08, ab: 0.35 }); kn.frequency.linearRampToValueAtTime(560, t + 0.5);
    },
    /** Coming home: the pad and the plucked strings together in one chord. */
    heimkehr(v) {
      const t = ctx.currentTime + 0.02, a = akkordJetzt;
      INSTR.pad(t, a, 5, 1.4 * v);
      [...a, a[0] + 12].forEach((n, i) => INSTR.zupf(t + i * 0.09, n + 12, 0.9 * v));
      INSTR.x(t, 0.5 * v, a[0]);
    },
    /** The puck's strong beat (a story moment): the only way to hear it (the storm layer has no tone of its own). */
    puls() { const t = ctx.currentTime + 0.003; INSTR.x(t, 1.4, akkordJetzt[0]); INSTR.x(t + 0.22, 1, akkordJetzt[0]); },
  };

  return {
    ctx,
    start() { if (laeuft) return; ctx.resume(); laeuft = true; schritt = 0; naechste = ctx.currentTime + 0.1; geplant.length = 0; uhr = setInterval(planen, 25); planen(); },
    stop() { laeuft = false; clearInterval(uhr); uhr = null; wind.gain.setTargetAtTime(0, ctx.currentTime, 0.2); },
    get laeuft() { return laeuft; },
    /** A new pattern while it plays: taken at once (each track from where the clock is). Returns the reading's faults. */
    muster(neu) { const m = lies(neu); if (Object.keys(m.spuren).length) muster = m; return m.fehler; },
    get farbe() { return farbe; }, set farbe(x) { farbe = Math.max(0, Math.min(1, x)); },
    get sturm() { return sturm; }, set sturm(x) { sturm = Math.max(0, Math.min(1, x)); },
    set lautstaerke(x) { master.gain.setTargetAtTime(Math.max(0, Math.min(1, x)), ctx.currentTime, 0.05); },
    ereignis(name, mehr = 1) { ctx.resume(); const a = ereignisArg(mehr); EREIGNIS[name]?.(a.staerke, a); },
    /** The story's request as `lageMix` made it (null: the calm default). */
    set lage(mix) { lageMixJetzt = mix ?? null; gestimmt = !!mix?.gestimmt; },
    /** How loud it is now (0 … 1, the peak of the last few milliseconds after the compressor). */
    pegel() { messer.getFloatTimeDomainData(probe); let m = 0; for (const x of probe) m = Math.max(m, Math.abs(x)); return Math.min(1, m); },
    get zustand() { return { takt: Math.floor(Math.max(0, schritt - 1) / 8), schritt: Math.max(0, schritt - 1) % 8, tempo: Math.round(tempo), akkord: akkordJetzt, schichten: g(), tor: torTakte }; },
  };
}
