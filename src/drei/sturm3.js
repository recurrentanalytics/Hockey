// Beim Look `?look=fluch` (look3.js) ist es ein Staubsturm: graue Staubflocken, ein grauer Schleier, Fahnen von Staub in der
// Windrichtung und dazwischen wirbelnde Blätter (glatte helle Rechtecke, keine Schrift, keine Zeichen).
// Der Schneesturm der Geschichte (docs/rpg/SCHEMA.md, Szene): eine Schicht über dem Bild, grob gepixelt wie die
// Figuren. Flocken im Wind, Böen als treibende Schneefahnen, Schnee, der über den Boden fegt, und ein weißer Schleier,
// der die Sicht um das Kind enger macht, je stärker der Sturm ist. Darüber, was durch den Sturm leuchtet: das rote Licht
// am Boni, die rote Spur, die in Böen verschwindet, kleine Funken an Dingen, die man anfassen kann, Schneewolken beim
// Springen, Graben und Werfen. Der Klang (Wind, Herzschlag) kommt aus dem Klangsystem über musik3.js, hier ist kein Ton. Oben rein rechnend (tests/rpg.test.mjs), unten die Seite.

/** How much a gust blows at second t (0.55 … 1.45), smooth, for the wind and the trail. */
export function boe(t, i = 0) {
  return 1 + 0.3 * Math.sin(t * 0.9 + i * 1.7) + 0.15 * Math.sin(t * 2.3 + i * 0.7) * Math.sin(t * 0.37 + i);
}

/** How far one sees round the child, as a share of the picture's shorter side (calm: everything; storm: a few metres). */
export function sicht(sturm) {
  const s = Math.min(1, Math.max(0, sturm));
  return 0.95 - 0.8 * Math.pow(s, 0.8);
}

/** The storm's strength towards `ziel` over `sekunden` (0: at once), eased; `jetzt`, `von`: where it is, where it began. */
export function sturmJetzt(von, ziel, sekunden, seit) {
  if (!(sekunden > 0) || seit >= sekunden) return ziel;
  const a = Math.max(0, seit / sekunden), w = a * a * (3 - 2 * a);
  return von + (ziel - von) * w;
}

// ------------------------------------------------------------------ the page (browser)

import { lookAusAdresse } from './look3.js';

const PIX = 3;

// 5 x 7 pixels of three letters: only for the page's big marks (nonsense: no word, no name, no sign)
const GLYPHEN = { B: ['1111.', '1...1', '1...1', '1111.', '1...1', '1...1', '1111.'], K: ['1...1', '1..1.', '1.1..', '11...', '1.1..', '1..1.', '1...1'], X: ['1...1', '1...1', '.1.1.', '..1..', '.1.1.', '1...1', '1...1'] };
let papierCache = null;
/** The paper's pictures, painted once (pixel by pixel): { seite, karte, zettel, schnipsel } each a few variants. A page has a title bar, the lines of a form,
 *  small boxes, three big nonsense letters and an empty stamp circle; no readable text. */
function papierBilder() {
  if (papierCache) return papierCache;
  const lein = (w, h, f) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'); f(g, w, h); return c; };
  const CREME = '#e2dccb', RAND = '#b9b2a0', LINIE = '#9d978a', DUNKEL = '#6f6a60', STEMPEL = '#7d8794';
  const seite = (variante) => lein(21, 29, (g, w, h) => {
    g.fillStyle = CREME; g.fillRect(0, 0, w, h); g.fillStyle = RAND; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h);
    g.fillStyle = DUNKEL; g.fillRect(2, 2, w - 4, 2); // the title bar (blank)
    g.fillStyle = LINIE;
    for (let y = 7; y < h - 5; y += 3) { if (variante === 1 && y > 17 && y < 26) continue; g.fillRect(variante === 2 ? 6 : 3, y, w - (variante === 2 ? 9 : 6), 1); }
    g.fillStyle = DUNKEL; for (let y = 7; y < 20; y += 6) { g.fillRect(2, y - 1, 2, 1); g.fillRect(2, y + 1, 2, 1); g.fillRect(2, y, 1, 1); g.fillRect(3, y, 1, 1); } // little boxes
    const f = ['B', 'K', 'X'], start = variante % 3;
    g.fillStyle = DUNKEL;
    for (let i = 0; i < 3; i++) { const gl = GLYPHEN[f[(start + i) % 3]]; gl.forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch === '1') g.fillRect(3 + i * 6 + xx, 9 + yy * 1, 1, 1); })); }
    g.strokeStyle = STEMPEL; g.lineWidth = 1; g.beginPath(); g.arc(w - 7, h - 8, 4.3, 0, Math.PI * 2); g.stroke(); // the empty stamp circle
  });
  const karte = () => lein(9, 6, (g, w, h) => { g.fillStyle = CREME; g.fillRect(0, 0, w, h); g.fillStyle = RAND; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); g.fillStyle = LINIE; g.fillRect(1, 2, w - 2, 1); g.fillRect(1, 4, w - 4, 1); });
  const zettel = (v) => lein(7, 7, (g, w, h) => { g.fillStyle = CREME; g.fillRect(0, 0, w, h); g.fillStyle = RAND; g.fillRect(0, 0, w, 1); for (let i = 0; i < w; i++) { g.fillRect(i, i, 1, 1); } g.fillStyle = LINIE; if (v) g.fillRect(1, 5, 4, 1); g.fillStyle = '#c8c1ae'; for (let y = 0; y < h; y++) for (let x = y + 1; x < w; x++) g.fillRect(x, y, 1, 1); }); // folded: one half darker
  const schnipsel = (n) => lein(5, 4, (g, w, h) => { g.fillStyle = n ? '#d6cfba' : CREME; g.fillRect(0, 0, w, h); g.clearRect(w - 1, 0, 1, 1); g.clearRect(0, h - 1, 1, 1); if (n > 1) g.clearRect(w - 2, h - 1, 2, 1); g.fillStyle = LINIE; g.fillRect(1, 1, 2, 1); });
  papierCache = { seite: [seite(0), seite(1), seite(2)], karte: [karte()], zettel: [zettel(0), zettel(1)], schnipsel: [schnipsel(0), schnipsel(1), schnipsel(2)] };
  return papierCache;
} // screen pixels per pixel of the layer: the flakes are pixels like the figures'

/**
 * The layer. `lautstaerke()`: kept for callers, unused (no sound here). Returns { sturm(ziel, sekunden), get staerke,
 * takt(dt, { figur: {x, y} | null, lichter: [{ x, y, r, a }], funken: [{ x, y }] }), puff(x, y, n), wurf(von, nach),
 * puls(), stille(), entferne() }. Screen positions in CSS pixels.
 */
export function starteSturm3({ eltern = document.body, lautstaerke = () => 0.75 } = {}) {
  const c = document.createElement('canvas');
  c.id = 'sturm';
  Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', imageRendering: 'pixelated', zIndex: '3' });
  eltern.append(c);
  const g = c.getContext('2d');
  let W = 0, H = 0;
  const groesse = () => { W = Math.ceil(innerWidth / PIX); H = Math.ceil(innerHeight / PIX); c.width = W; c.height = H; };
  addEventListener('resize', groesse); groesse();
  let staerke = 0, von = 0, ziel = 0, dauer = 0, seit = 0, zeit = 0;
  const staub = lookAusAdresse() === 'fluch'; // dust instead of snow: grey, matt
  const flocken = [], wolken = [], puffs = [], wuerfe = [], blaetter = [];
  let rich = [1, 0.12]; // the storm's direction on the screen (unit-ish), see `richtung`
  let pulsZeit = -9, schneit = true; // (after the storm: not a flake)

  // (no sound here: the wind and the puck's beat are the music's, src/klang via musik3.js: one sound way)

  const rot = (a) => `rgba(255,${Math.round(60 + 40 * a)},${Math.round(55 + 20 * a)},${a.toFixed(3)})`;
  function leuchte(x, y, r, a) { // a red glow in pixel steps: rings of falling strength (no soft gradient: pixel art)
    const px = Math.round(x / PIX), py = Math.round(y / PIX), rr = Math.max(1, Math.round(r / PIX));
    for (let k = 4; k >= 1; k--) {
      const s = Math.round((rr * k) / 4); g.fillStyle = rot(Math.min(1, a * (0.18 + (4 - k) * 0.22)));
      g.beginPath(); g.arc(px, py, s, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = `rgba(255,235,225,${Math.min(1, a).toFixed(3)})`; g.fillRect(px - 1, py - 1, 2, 2);
  }

  return {
    /** Blow towards `staerke` (0 … 1) over `sekunden` (0: at once). */
    sturm(staerkeZiel, sekunden = 0) {
      von = staerke; ziel = Math.min(1, Math.max(0, staerkeZiel)); dauer = sekunden; seit = 0;
      if (!(sekunden > 0)) { staerke = ziel; }
    },
    get staerke() { return staerke; },
    /** The direction the dust or snow blows, on the screen (x right, y down); default: from left to right, a little down. */
    richtung(dx = 1, dy = 0.12) { const l = Math.hypot(dx, dy) || 1; rich = [dx / l, dy / l]; },
    /** Whether light snow falls when there is no storm. */
    schneit(ja) { schneit = !!ja; },
    /** The wind on the ground for the child (court metres per second, before the gust): across the street, gusting. */
    wind(richtung = [0.35, -0.94]) { const b = boe(zeit) * staerke; return [richtung[0] * b, richtung[1] * b]; },
    /** A puff of snow at a screen point (a jump, a spade, a snowball's hit). */
    puff(x, y, n = 18) { for (let i = 0; i < n; i++) { const w = Math.random() * Math.PI * 2, v = 20 + Math.random() * 70; puffs.push({ x: x / PIX, y: y / PIX, vx: Math.cos(w) * v / PIX, vy: (Math.sin(w) * v * 0.5 - 50) / PIX, t: 0, l: 0.5 + Math.random() * 0.5 }); } },
    /** A snowball from one screen point to another; `beiTreffer` when it lands. */
    wurf(a, b, beiTreffer = () => {}) { wuerfe.push({ a, b, t: 0, beiTreffer }); },
    /** The puck's beat as a picture only (the tone is the music's `puls` event: one beat, not two). */
    puls() { pulsZeit = zeit; },
    /** The layer's time of the last beat, for others who draw it (puck3.js). */
    get seitPuls() { return zeit - pulsZeit; },
    takt(dt, { figur = null, lichter = [], funken = [], spur = [] } = {}) {
      zeit += dt; seit += dt;
      staerke = sturmJetzt(von, ziel, dauer, seit);
      g.clearRect(0, 0, W, H);
      const s = staerke, b = boe(zeit);
      // ---- the veil: white beyond what one sees round the child, in bands that drift with the wind
      if (s > 0.01) {
        const fx = figur ? figur.x / PIX : W / 2, fy = figur ? figur.y / PIX : H / 2, kurz = Math.min(W, H), r0 = sicht(s) * kurz;
        const verlauf = g.createRadialGradient(fx, fy, r0 * 0.35, fx, fy, r0 * 1.15 + 1);
        const weiss = (a) => (staub ? `rgba(150,140,122,${Math.min(0.94, a).toFixed(3)})` : `rgba(236,240,246,${Math.min(0.97, a).toFixed(3)})`);
        verlauf.addColorStop(0, weiss(0)); verlauf.addColorStop(1, weiss(0.92 * Math.min(1, s * 1.25)));
        g.fillStyle = verlauf; g.fillRect(0, 0, W, H);
        // gusts: wide plumes of blown snow passing through
        const anzahlW = Math.round(6 * s);
        while (wolken.length < anzahlW) wolken.push({ x: Math.random() * W - W, y: Math.random() * H, r: (0.15 + Math.random() * 0.25) * kurz, v: 0.6 + Math.random() * 0.6 });
        wolken.length = Math.min(wolken.length, anzahlW);
        for (const w of wolken) {
          w.x += (60 + 160 * s * b) * w.v * dt / PIX * 3 * rich[0]; w.y += (12 + (60 + 160 * s * b) * rich[1] * 0.3) * dt * w.v;
          if (w.x - w.r > W || w.x + w.r < -W || w.y - w.r > H) { w.x = rich[0] >= 0 ? -w.r : W + w.r; w.y = Math.random() * H; }
          const v2 = g.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r);
          v2.addColorStop(0, weiss(0.35 * s * b)); v2.addColorStop(1, weiss(0));
          g.fillStyle = v2; g.fillRect(w.x - w.r, w.y - w.r, w.r * 2, w.r * 2);
        }
      }
      // ---- what glows through: the light at the Boni, the trail (it comes and goes with the gusts), the sparks
      for (const l of lichter) leuchte(l.x, l.y, l.r, l.a * (0.75 + 0.25 * Math.sin(zeit * 3)));
      spur.forEach((p, i) => { const sicht2 = Math.max(0, Math.min(1, 1.6 - s * boe(zeit * 1.7, i) * 1.25)); if (sicht2 > 0.05) leuchte(p.x, p.y, p.r ?? 5, (p.a ?? 0.8) * sicht2); });
      for (const f of funken) {
        const t = (zeit * 2 + f.x * 0.01) % 1, a = Math.sin(t * Math.PI);
        g.fillStyle = `rgba(255,255,255,${(0.95 * a).toFixed(3)})`;
        const x = Math.round(f.x / PIX), y = Math.round(f.y / PIX) - Math.round(t * 3);
        g.fillRect(x, y - 1, 1, 3); g.fillRect(x - 1, y, 3, 1);
        g.fillStyle = `rgba(255,220,120,${(0.8 * a).toFixed(3)})`; g.fillRect(x, y, 1, 1);
      }
      // ---- the flakes: a few in light snow, a flurry in the storm, slanting with the wind
      const want = staub ? 0 : Math.round(((schneit ? 40 : 0) + 1100 * s * s) * (W * H) / (430 * 240)); // (the curse: no flakes, paper)
      while (flocken.length < want) flocken.push({ x: Math.random() * W, y: Math.random() * H, v: 0.5 + Math.random(), z: Math.random() < 0.15 ? 2 : 1 });
      flocken.length = Math.min(flocken.length, want);
      const vx = ((8 + 230 * s * b) / PIX) * rich[0], vy = (22 + 60 * s) / PIX + ((230 * s * b) / PIX) * rich[1] * 0.4;
      g.fillStyle = staub ? 'rgba(112,104,90,0.9)' : 'rgba(255,255,255,0.92)';
      for (const f of flocken) {
        f.x += vx * f.v * dt * 3; f.y += vy * f.v * dt * 3 + Math.sin(zeit * 2 + f.v * 9) * 0.05;
        if (f.x > W + 2 || f.x < -3) { f.x = rich[0] >= 0 ? -2 : W + 2; f.y = Math.random() * H; } if (f.y > H + 2) { f.y = -2; f.x = Math.random() * W; }
        g.fillRect(Math.round(f.x), Math.round(f.y), f.z + (s > 0.6 && f.v > 1.1 ? 1 : 0), f.z);
      }
      // ---- the curse's paper: scraps, index cards, folded notes, now and then a whole page; they tumble and turn, near ones big
      if (staub) {
        const nb = Math.round(((schneit ? 12 : 0) + 120 * s * s) * (W * H) / (430 * 240)) + (schneit || s > 0.05 ? 1 : 0);
        while (blaetter.length < nb) {
          const r = Math.random(), art = r < 0.08 ? 'seite' : r < 0.3 ? 'karte' : r < 0.5 ? 'zettel' : 'schnipsel', nah = art === 'seite' ? 1 + Math.random() * 1.3 : 0.7 + Math.random() * 1.9;
          blaetter.push({ x: Math.random() * W, y: Math.random() * H, v: 0.5 + nah * 0.4, w: Math.random() * 6.28, d: (Math.random() - 0.5) * 5, art, nah, k: Math.floor(Math.random() * 3), p: Math.random() * 6.28 });
        }
        blaetter.length = Math.min(blaetter.length, nb);
        const bild = papierBilder();
        g.imageSmoothingEnabled = false; // (crisp pixels when a page is drawn big)
        for (const f of blaetter) {
          f.x += (vx * 0.8 + 6 / PIX) * f.v * dt * 3 * rich[0] / (Math.abs(rich[0]) || 1); f.y += (vy * 0.55 + Math.sin(zeit * 1.1 + f.p) * 16 / PIX) * f.v * dt * 3; f.w += f.d * dt * (1 + 3 * s);
          const m = 30;
          if (f.x > W + m || f.x < -m) { f.x = rich[0] >= 0 ? -m + 4 : W + m - 4; f.y = Math.random() * H; } if (f.y > H + m) { f.y = -m + 4; f.x = Math.random() * W; } if (f.y < -m - 8) f.y = H + m;
          const img = bild[f.art][f.k % bild[f.art].length], flip = Math.max(0.18, Math.abs(Math.cos(f.w))); // (it turns over: seen thin for a moment)
          g.save(); g.translate(Math.round(f.x), Math.round(f.y)); g.rotate(Math.sin(f.w * 0.5) * 0.9 + f.p * 0.05); g.scale(f.nah, f.nah * flip);
          g.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2));
          g.restore();
        }
      }
      // ---- snow swept over the ground round the child's feet
      if (s > 0.3 && figur) {
        g.fillStyle = staub ? `rgba(120,111,96,${(0.5 * s).toFixed(3)})` : `rgba(255,255,255,${(0.5 * s).toFixed(3)})`;
        for (let i = 0; i < 18 * s; i++) { const t = (zeit * (1.2 + (i % 5) * 0.2) + i * 0.37) % 1; g.fillRect(Math.round(figur.x / PIX - 60 + t * 120 + (i * 13) % 20), Math.round(figur.y / PIX + 2 + (i * 7) % 12 - 6), 4 + (i % 3) * 2, 1); }
      }
      // ---- puffs and snowballs
      for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 / PIX * dt; g.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - p.t / p.l).toFixed(3)})`; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
      for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].t > puffs[i].l) puffs.splice(i, 1);
      for (const w of wuerfe) {
        w.t += dt / 0.45; const a = Math.min(1, w.t), x = w.a.x + (w.b.x - w.a.x) * a, y = w.a.y + (w.b.y - w.a.y) * a - Math.sin(a * Math.PI) * 40;
        g.fillStyle = '#ffffff'; g.fillRect(Math.round(x / PIX) - 1, Math.round(y / PIX) - 1, 2, 2);
        if (w.t >= 1 && !w.fertig) { w.fertig = true; w.beiTreffer(); }
      }
      for (let i = wuerfe.length - 1; i >= 0; i--) if (wuerfe[i].fertig) wuerfe.splice(i, 1);
    },
    entferne() { c.remove(); },
  };
}
