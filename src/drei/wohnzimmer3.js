// Das Wohnzimmer der Familie (Anfang der Geschichte, docs/bibel/STORY.md): die erste Szene, immer dasselbe Zimmer,
// welches Haus auch gewählt ist. Gezeichnet, nicht gemalt: ein kleines Pixelbild (192 × 108, ganz über den Schirm
// vergrößert): eine warme Insel (Lampenlicht, Kinderbilder in Farbe, das Familienfoto); die Großen gedämpft wie alle
// Erwachsenen der Stadt (ENTSCHEIDUNGEN E1, „Das Graue nimmt die Farben, nicht die Liebe“), die Kinder und Tiere in
// ihren Farben, groß oder klein nach ihrem Alter. Durchs Fenster fällt Papier. Am Ende geht das Kind zur Tür
// hinaus, und die Welt draußen kommt. Keine neuen Bilder: Die Figuren sind die der Welt (figuren.json). Oben rein
// rechnend (tests/wohnzimmer3.test.mjs), unten die Seite. An der Wand hängt das Familienfoto (rpg/familienfoto.js), sobald
// die Familie eins gemacht hat; vorher ein leerer Rahmen.
import { fotoBild } from '../rpg/familienfoto.js';

/** The room: its pixels, where the floor is, the door, how many pixels a metre is (the figures' own pixel size). */
export const ZIMMER = { breite: 192, hoehe: 108, boden: 84, pxJeMeter: 24, tuer: [160, 182], wand: [10, 70] }; // (the floor high enough to stand above the dialogue box)

/**
 * Where the family stands (x of each one's middle, in the room's pixels): the grown-ups on the left by the sofa, the
 * sibling in the middle, the child (`spieler`) nearest the door. `liste`: [{ id, rolle: 'eltern' | 'geschwister' |
 * 'spieler' }] → { id: x }.
 */
export function aufstellung(liste) {
  const eltern = liste.filter((f) => f.rolle === 'eltern'), andere = liste.filter((f) => f.rolle === 'geschwister'), ich = liste.filter((f) => f.rolle === 'spieler');
  const x = {};
  eltern.forEach((f, i) => { x[f.id] = 50 + i * 32; });
  andere.forEach((f, i) => { x[f.id] = 112 + i * 18; });
  ich.forEach((f, i) => { x[f.id] = 138 + i * 14; });
  liste.filter((f) => f.rolle === 'tier').forEach((f, i) => { x[f.id] = 92 + i * 22; }); // (the pets on the rug, in front)
  return x;
}

/** How a figure is drawn: its frame's pixels (fw × fh) at a height of `meter`: { w, h } in the room's pixels. */
export const figurMass = (fw, fh, meter) => { const h = Math.max(4, Math.round(meter * ZIMMER.pxJeMeter)); return { w: Math.round((fw * h) / fh), h }; };

// ------------------------------------------------------------------ the page (browser)

export const grau = (bild) => { // (the grown-ups: as grey as the city's adults)
  const c = Object.assign(document.createElement('canvas'), { width: bild.naturalWidth ?? bild.width, height: bild.naturalHeight ?? bild.height }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bild, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const l = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2], v = Math.round(40 + l * 0.78), k = 0.18; p[i] = v + (p[i] - v) * k; p[i + 1] = v + 2 + (p[i + 1] - v - 2) * k; p[i + 2] = v + 6 + (p[i + 2] - v - 6) * k; } // (muted, not dead: a faint trace of its colours stays)
  g.putImageData(d, 0, 0);
  return c;
};

/**
 * The room. `eltern`: where the canvas goes. Returns { setze(figuren), zeige(), raus(id) → Promise (the child walks
 * out), weg(), get offen }. `figuren`: [{ id, rolle, bild (picture: a walk strip), bilder (frames), fw, fh (frame
 * pixels), meter (height), grau }].
 */
export function starteWohnzimmer({ eltern = document.body } = {}) {
  const { breite: W, hoehe: H, boden } = ZIMMER;
  const c = Object.assign(document.createElement('canvas'), { id: 'rpgWohnzimmer', width: W, height: H, hidden: true });
  c.setAttribute('aria-label', 'Das Wohnzimmer der Familie'); c.setAttribute('role', 'img');
  eltern.append(c);
  const g = c.getContext('2d');
  let wandFoto = null, figuren = [], offen = false, uhr = null, zeit = 0, letzte = 0, gang = null, tuerAuf = 0;
  const flocken = Array.from({ length: 22 }, (_, i) => ({ x: (i * 37) % 36, y: (i * 53) % 36, v: 4 + ((i * 7) % 5) }));
  const r = (farbe, x, y, w, h) => { g.fillStyle = farbe; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  function raum() {
    const o = -16; // (the room was laid out 16 pixels lower: everything on the wall moves up with the floor line)
    // ceiling, wall with its faint stripes, skirting, floor boards
    // (home is a warm island: lamp-lit cream walls and wood; the grey and the paper stay outside, behind the window and the door)
    r('#d6c9b0', 0, 0, W, 10); r('#c2b497', 0, 9, W, 1);
    r('#eadcc0', 0, 10, W, 58); for (let x = 2; x < W; x += 8) r('#e2d2b2', x, 10, 2, 58);
    r('#c4b393', 0, 68, W, 2);
    r('#b79a76', 0, 70, W, H - 70); for (let y = 74; y < H; y += 6) r('#a68863', 0, y, W, 1);
    for (let y = 70, k = 0; y < H; y += 6, k++) for (let x = (k % 2) * 14; x < W; x += 28) r('#a68863', x, y, 1, 6);
    // the ceiling lamp
    r('#9ea3ad', 95, 0, 1, 2); r('#e9e2cf', 89, 2, 13, 3); r('#f6efd6', 91, 5, 9, 1);
    // the window: snow falls outside, grey dusk
    r('#a9adb6', 16, 26 + o, 6, 46); r('#a9adb6', 58, 26 + o, 6, 46); // curtains
    r('#eef0f3', 22, 28 + o, 36, 40); r('#79849a', 24, 30 + o, 32, 36);
    r('#8d97aa', 24, 52 + o, 32, 14); r('#c8ced8', 24, 60 + o, 32, 6); // far roofs under snow
    g.fillStyle = '#f1ecdc'; for (const f of flocken) g.fillRect(24 + Math.floor(f.x % 31), 30 + o + Math.floor((f.y + zeit * f.v) % 36), 2, 1); // (paper scraps, not snow)
    r('#eef0f3', 39, 30 + o, 2, 36); r('#eef0f3', 24, 46 + o, 32, 2); r('#eef0f3', 20, 68 + o, 40, 3); // the cross and the sill
    // a picture on the wall, the shelf with its books
    if (wandFoto) { r('#a39578', 75, 12, 28, 19); r('#d9cfb6', 76, 13, 26, 17); g.drawImage(wandFoto, 78, 15, 22, 13); r('#00000022', 78, 28, 22, 1); } // (the family's photo, small; frame warm and dull)
    else { r('#a6abb5', 78, 30 + o, 22, 16); r('#e7e9ed', 80, 32 + o, 18, 12); r('#c9ccd3', 82, 38 + o, 6, 5); r('#bfc3cb', 90, 35 + o, 6, 8); }
    r('#878b94', 120, 32 + o, 26, 54); r('#6f737c', 122, 34 + o, 22, 50);
    for (const [y, farben] of [[36, ['#c7cad1', '#a9adb6', '#d6d8de', '#9da1aa', '#bcc0c8']], [52, ['#b3b7c0', '#d0d3d9', '#a1a5ae', '#c4c7ce']], [68, ['#cfd2d8', '#9ea2ab', '#b9bdc5', '#d9dbe0', '#aaaeb7']]])
      farben.forEach((f, i) => r(f, 123 + i * 4, y + o + (i % 2), 3, 13 - (i % 2)));
    r('#878b94', 122, 49 + o, 22, 2); r('#878b94', 122, 65 + o, 22, 2);
    // the sofa, the floor lamp with its warm light, the low table with a cup, the rug
    g.fillStyle = 'rgba(255,236,180,0.18)'; g.beginPath(); g.ellipse(66, 52 + o, 16, 22, 0, 0, Math.PI * 2); g.fill();
    r('#8f949e', 64, 50 + o, 1, 36); r('#efe0b5', 60, 44 + o, 10, 7); r('#8f949e', 61, 85 + o, 7, 1);
    r('#7d828c', 12, 70 + o, 42, 16); r('#8e939d', 12, 64 + o, 42, 9); r('#7d828c', 10, 66 + o, 5, 20); r('#7d828c', 51, 66 + o, 5, 20);
    r('#9da2ab', 17, 72 + o, 15, 6); r('#9da2ab', 33, 72 + o, 15, 6);
    r('#c8c3bb', 66, 79, 72, 9); r('#bdb7ae', 70, 81, 64, 5);
    r('#8a8f98', 96, 84 + o, 22, 3); r('#8a8f98', 98, 87 + o, 2, 9); r('#8a8f98', 114, 87 + o, 2, 9); r('#eef0f3', 104, 80 + o, 4, 4);
    // the children's pictures in colour on the wall: a house, a sun, a heart (drawn from shapes)
    r('#c9a46a', 3, 12, 12, 10); r('#fff8e6', 4, 13, 10, 8); r('#d8453a', 6, 17, 6, 3); r('#d8453a', 8, 15, 2, 2); r('#3a78c8', 7, 18, 1, 2); r('#4fa650', 4, 20, 10, 1);
    r('#c9a46a', 61, 12, 12, 10); r('#fff8e6', 62, 13, 10, 8); r('#f2c230', 66, 15, 4, 4); r('#f2c230', 65, 17, 6, 0); r('#f58a1f', 65, 16, 1, 1); r('#f58a1f', 70, 16, 1, 1); r('#4fa650', 62, 20, 10, 1);
    r('#c9a46a', 106, 13, 12, 10); r('#fff8e6', 107, 14, 10, 8); r('#e8404f', 109, 16, 2, 2); r('#e8404f', 113, 16, 2, 2); r('#e8404f', 109, 17, 6, 2); r('#e8404f', 110, 19, 4, 1); r('#e8404f', 111, 20, 2, 1);
    // the coat hooks with a scarf in colour, a hockey stick by the door, and the door itself
    r('#8a8f98', 149, 40 + o, 8, 2); r('#e8b33a', 150, 42 + o, 3, 14); r('#3a78c8', 153, 42 + o, 3, 12);
    r('#6e5a48', 156, 46 + o, 2, 38); r('#6e5a48', 152, 83 + o, 7, 3);
    const [t0, t1] = ZIMMER.tuer;
    r('#b4b8c1', t0 - 2, 34 + o, t1 - t0 + 4, 52);
    r('#2a2c38', t0, 36 + o, t1 - t0, 50); // (behind the door: the dark hall)
    const auf = Math.round((t1 - t0) * (1 - tuerAuf * 0.8));
    r('#9aa0aa', t0, 36 + o, auf, 50); r('#8c929c', t0 + 2, 39 + o, Math.max(0, auf - 4), 20); r('#8c929c', t0 + 2, 62 + o, Math.max(0, auf - 4), 21);
    if (auf > 6) r('#e3e6eb', t0 + auf - 4, 62 + o, 2, 2);
    // the lamp's warm light over the whole room (it breathes a little)
    const lampe = g.createRadialGradient(95, 6, 4, 95, 40, 120); lampe.addColorStop(0, `rgba(255,214,140,${(0.3 + 0.03 * Math.sin(zeit * 1.7)).toFixed(3)})`); lampe.addColorStop(1, 'rgba(255,190,110,0.04)');
    g.fillStyle = lampe; g.fillRect(0, 0, W, H);
  }
  function figur(f, x, { spiegel = false, bild = 0 } = {}) {
    const m = figurMass(f.fw, f.fh, f.meter), sx = (bild % (f.bilder || 1)) * f.fw;
    g.save(); g.imageSmoothingEnabled = false;
    // a soft shadow at the feet
    g.fillStyle = 'rgba(40,42,56,0.22)'; g.beginPath(); g.ellipse(x, boden, m.w * 0.42, 1.6, 0, 0, Math.PI * 2); g.fill();
    if (spiegel) { g.translate(Math.round(x), 0); g.scale(-1, 1); g.drawImage(f.bild, sx, 0, f.fw, f.fh, -Math.round(m.w / 2), boden - m.h, m.w, m.h); }
    else g.drawImage(f.bild, sx, 0, f.fw, f.fh, Math.round(x - m.w / 2), boden - m.h, m.w, m.h);
    g.restore();
  }
  function male() {
    raum();
    const x = aufstellung(figuren);
    for (const f of figuren) {
      if (gang?.id === f.id) { if (!gang.weg) figur(f, gang.x, { spiegel: false, bild: Math.floor(gang.phase) }); continue; }
      figur(f, x[f.id], { spiegel: f.rolle === 'spieler' }); // (the child faces its family, they face the child)
    }
  }
  function takt(t) {
    const dt = Math.min(0.1, (t - (letzte || t)) / 1000); letzte = t; zeit += dt;
    if (gang && !gang.weg) {
      gang.phase += dt * 9; gang.x += dt * 26;
      const [t0, t1] = ZIMMER.tuer;
      if (gang.x > t0 - 6) tuerAuf = Math.min(1, tuerAuf + dt * 3);
      if (gang.x > (t0 + t1) / 2) { gang.weg = true; setTimeout(gang.fertig, 350); }
    }
    male();
    if (offen) uhr = requestAnimationFrame(takt);
  }
  const api = {
    get offen() { return offen; },
    /** Who stands in the room (see above); grown-ups turn grey. */
    setze(liste) { figuren = liste.map((f) => ({ ...f, bild: f.grau ? grau(f.bild) : f.bild })); if (offen) male(); },
    zeige() { if (offen) return; fotoBild().then((b) => { wandFoto = b; if (offen) male(); }); offen = true; tuerAuf = 0; gang = null; c.hidden = false; c.classList.remove('weg'); letzte = 0; uhr = requestAnimationFrame(takt); },
    /** The child walks to the door and out; then the room fades. Resolves when the world outside shows. */
    raus(id) {
      if (!offen) return Promise.resolve();
      const start = aufstellung(figuren)[id] ?? 138;
      return new Promise((ok) => { gang = { id, x: start, phase: 0, weg: false, fertig: () => { c.classList.add('weg'); setTimeout(() => { api.weg(); ok(); }, 650); } }; });
    },
    weg() { offen = false; cancelAnimationFrame(uhr); c.hidden = true; c.classList.remove('weg'); gang = null; },
  };
  return api;
}
