// The sound of the quarter, made with Web Audio: no sound files. What is heard follows the world, as everything else:
//   the town     a low hum, louder by day, quiet at night
//   the weather  rain on the ground, wind in the trees
//   the birds    by day, more in spring and summer, none in the rain; now and then an owl at night
//   the cars     each driving car hums, louder the nearer it is
//   the crowd    a murmur by the size of the scene's crowd and how near the court is; a cheer when it cheers
//   the pigeons  wings when they fly up
//   the van      the ice-cream van's little tune, louder as it comes near
// The mix is pure (tests/geraeusche.test.mjs); the lower part plays it. Browsers start sound only after a tap or a key.

const klemme = (x) => Math.min(1, Math.max(0, x));

/**
 * How loud each layer is (0 … 1), and how often a bird sings (calls a minute). `v`: the environment's visuals,
 * `look` its weather, `menge` how many stand round the court, `platz` metres from the listener to the court.
 */
export function mischung({ v = {}, look = 'sun', menge = 0, platz = 0 } = {}) {
  const tag = klemme(v.day ?? 1), jahr = v.season ?? {}, regen = look === 'rain' ? 1 : 0, schnee = look === 'snow' ? 1 : 0;
  const laub = klemme(0.25 + 0.75 * (jahr.foliage ?? 0.7));
  const nahePlatz = klemme(1 - platz / 120);
  return {
    stadt: 0.35 + 0.65 * tag - 0.2 * schnee,                       // snow muffles the town
    regen: regen,
    wind: klemme(0.15 + 0.5 * laub * (look === 'clouds' || look === 'rain' ? 1 : 0.4)),
    voegel: regen || schnee ? 0 : Math.round(tag * (2 + 10 * laub)),  // calls a minute
    eule: tag < 0.15 && !regen ? 1 : 0,
    menge: klemme(menge / 50) * nahePlatz,
  };
}

/** How loud a car is heard at `abstand` metres (0 … 1): full within 8 m, gone at 120. */
export const motorLaut = (abstand) => klemme(1 - (abstand - 8) / 112) ** 2;

/** The ice-cream van's little tune (our own, eight notes, Hz and beats) and how loud it is heard at `abstand` metres. */
export const EIS_MELODIE = [[784, 1], [988, 1], [1175, 1], [988, 1], [880, 1], [1047, 1], [988, 2], [784, 2]];
export const eisLaut = (abstand, weit = 90) => (abstand === null || abstand === undefined ? 0 : klemme(1 - abstand / weit));

// ------------------------------------------------------------------ playing (browser, Web Audio)

/**
 * Start the sound of the world. `zustand()` gives { v, look, menge, platz, autos: [abstand, …], jubel (bool) }
 * and is asked a few times a second; `lautstaerke()` the setting (0 … 1). Returns { flatter(), aus() }.
 */
export function starteGeraeusche({ zustand, lautstaerke = () => 0.75 }) {
  let c = null, haupt = null, rausch = null, schichten = null, timer = null;
  const motoren = [];
  const an = () => {
    if (c) { if (c.state === 'suspended') c.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    c = new AC(); haupt = c.createGain(); haupt.gain.value = 0; haupt.connect(c.destination);
    rausch = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bett = (typ, freq, q = 0.7) => { // an endless noise through a filter, with its own volume
      const s = c.createBufferSource(); s.buffer = rausch; s.loop = true;
      const f = c.createBiquadFilter(); f.type = typ; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = 0;
      s.connect(f).connect(g).connect(haupt); s.start(0, Math.random() * 2);
      return g;
    };
    schichten = { stadt: bett('lowpass', 260), regen: bett('highpass', 2400), wind: bett('bandpass', 700, 0.4), menge: bett('bandpass', 520, 0.9) };
    singen();
    timer = setInterval(stellen, 250);
  };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, an, { passive: true });
  let mix = mischung(), jubelVor = false, eisBis = 0;
  const gleite = (g, ziel, s = 0.8) => { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(ziel, t + s); };
  function stellen() {
    const z = zustand(); mix = mischung(z);
    gleite(haupt, lautstaerke() * 0.9, 0.3);
    gleite(schichten.stadt, 0.05 * mix.stadt); gleite(schichten.regen, 0.06 * mix.regen); gleite(schichten.wind, 0.025 * mix.wind);
    gleite(schichten.menge, 0.07 * mix.menge * (z.jubel ? 2.4 : 1), z.jubel ? 0.2 : 0.8);
    if (z.jubel && !jubelVor && mix.menge > 0.05) for (let i = 0; i < 6; i++) ton(c.currentTime + i * 0.07, 0.25, 500 + 400 * Math.random(), 0.02 * mix.menge, 'triangle'); // a cheer
    jubelVor = !!z.jubel;
    // the ice-cream van plays its tune every few seconds while it is in earshot
    const eis = eisLaut(z.eiswagen);
    if (eis > 0 && c.currentTime > eisBis) { let t = c.currentTime + 0.05; for (const [f, schlag] of EIS_MELODIE) { ton(t, 0.16 * schlag, f, 0.03 * eis, 'square'); ton(t, 0.16 * schlag, f * 2, 0.008 * eis, 'triangle'); t += 0.17 * schlag; } eisBis = t + 4; }
    // one humming engine per driving car in earshot
    const autos = (z.autos ?? []).slice(0, 4);
    while (motoren.length < autos.length) motoren.push(motor());
    motoren.forEach((m, i) => { const laut = i < autos.length ? motorLaut(autos[i]) : 0; gleite(m.g, 0.035 * laut, 0.4); m.o.frequency.setTargetAtTime(48 + 10 * laut + i * 3, c.currentTime, 0.5); });
  }
  const motor = () => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; const g = c.createGain(); g.gain.value = 0; o.connect(f).connect(g).connect(haupt); o.start(); return { o, g }; };
  const ton = (t, dauer, freq, laut, typ = 'sine', bis = null) => {
    const o = c.createOscillator(); o.type = typ; o.frequency.setValueAtTime(freq, t); if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dauer);
    o.connect(g).connect(haupt); o.start(t); o.stop(t + dauer + 0.05);
  };
  function singen() { // birds by day, an owl at night; the next call comes when the mix says
    if (!c) return;
    const t = c.currentTime + 0.05;
    if (mix.voegel > 0) {
      const grund = 2400 + Math.random() * 2000, n = 2 + Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) ton(t + i * 0.1, 0.08, grund * (1 + 0.07 * Math.sin(i * 1.7)), 0.025, 'sine', grund * 1.3);
    } else if (mix.eule && Math.random() < 0.3) { ton(t, 0.5, 420, 0.03, 'sine', 380); ton(t + 0.7, 0.9, 410, 0.03, 'sine', 360); }
    const proMinute = Math.max(1, mix.voegel || (mix.eule ? 2 : 1));
    setTimeout(singen, (60000 / proMinute) * (0.5 + Math.random()));
  }
  return {
    /** Pigeons fly up: a short flutter of wings. */
    flatter() {
      if (!c) return;
      for (let i = 0; i < 7; i++) {
        const t = c.currentTime + i * 0.055, s = c.createBufferSource(); s.buffer = rausch;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300 + 300 * Math.random(); f.Q.value = 1.2;
        const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
        s.connect(f).connect(g).connect(haupt); s.start(t, Math.random()); s.stop(t + 0.07);
      }
    },
    aus() { clearInterval(timer); if (c) c.close(); c = null; },
    get laeuft() { return !!c && c.state === 'running'; },
  };
}
