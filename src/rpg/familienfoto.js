// Das Familienfoto: nach dem Baukasten ein Bild der Familie vor der Haustür im Schnee, aus den Figurenbildern der Welt
// gezeichnet (Canvas), mit Rahmen und dem Datum. Es hängt im Wohnzimmer (wohnzimmer3.js), lässt sich im Menü ☰ ansehen
// (`zeigeFamilienfoto`) und liegt als Familienalbum nur auf dem Gerät (`inline-hockey:familienfoto`: das fertige Bild und
// die Zusammensetzung, nie Namen). Zeichnen und Datum sind rein genug für Tests (tests/baukasten.test.mjs).
import * as speicher from '../engine/storage.js';

export const FOTO = { breite: 800, hoehe: 520, rand: 28, unten: 64 };
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** A date as the photo writes it: „30. November 2026“. */
export const datumText = (d = new Date()) => `${d.getDate()}. ${MONATE[d.getMonth()]} ${d.getFullYear()}`;

/** How the figures stand: x of each middle, height in the photo's pixels, and the line it stands on. Pure. `eintraege`:
 *  [{ breite, hoehe, art }] (frame pixels already times the age's size) → [{ x, h, w, y }]. */
export function fotoAufstellung(eintraege, { breite = FOTO.breite - 2 * FOTO.rand, boden = 0 } = {}) {
  const n = eintraege.length; if (!n) return [];
  const luecke = 0.14, summe = eintraege.reduce((s, e) => s + e.breite, 0) + luecke * (n - 1) * 84;
  const maxH = Math.max(...eintraege.map((e) => e.hoehe));
  const sk = Math.min((breite * 0.9) / summe, 300 / maxH, 3.6); // (all as big as the picture allows, never huge)
  let x = (breite - (summe * sk)) / 2 + FOTO.rand;
  return eintraege.map((e) => {
    const w = e.breite * sk, mitte = x + w / 2; x += w + luecke * 84 * sk;
    return { x: mitte, w, h: e.hoehe * sk, y: boden + (e.art === 'tier' ? 30 : e.art === 'kind' ? 12 : 0) };
  });
}

const grauMachen = (bild, bw, bh) => { // (the grown-ups as grey as the city's adults)
  const c = Object.assign(document.createElement('canvas'), { width: bw, height: bh }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bild, 0, 0, bw, bh, 0, 0, bw, bh);
  const d = g.getImageData(0, 0, bw, bh), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const v = Math.round(40 + (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) * 0.78); p[i] = v; p[i + 1] = v + 2; p[i + 2] = v + 6; }
  g.putImageData(d, 0, 0);
  return c;
};

/**
 * Draw the photo. `canvas`: gets FOTO.breite × FOTO.hoehe. `eintraege`: [{ bild (Image), breite, hoehe (one frame's
 * pixels), mass (age's size), art ('kind' | 'erwachsen' | 'tier') }] in the order left to right. `datum`: the text.
 */
export function zeichneFoto(canvas, eintraege, { datum = datumText() } = {}) {
  const { breite: W, hoehe: H, rand, unten } = FOTO;
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d'), iw = W - 2 * rand, ih = H - rand - unten, ix = rand, iy = rand, boden = iy + ih - 36;
  // the frame: warm paper, a little shadow inside the picture's edge
  g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e3d9c2'; g.fillRect(0, H - 4, W, 4); g.fillRect(W - 4, 0, 4, H);
  g.save(); g.beginPath(); g.rect(ix, iy, iw, ih); g.clip();
  // dusk sky, the house wall with the door and its warm lamp, snow on the ground
  const himmel = g.createLinearGradient(0, iy, 0, boden); himmel.addColorStop(0, '#9aa6bd'); himmel.addColorStop(1, '#d7dde8');
  g.fillStyle = himmel; g.fillRect(ix, iy, iw, ih);
  g.fillStyle = '#b9bec9'; g.fillRect(ix, iy + ih * 0.22, iw, boden - iy - ih * 0.22 + 10);
  g.fillStyle = '#a5abb8'; for (let x = ix; x < ix + iw; x += 26) g.fillRect(x, iy + ih * 0.22, 3, boden - iy - ih * 0.22);
  const tx = ix + iw * 0.5 - 46, ty = iy + ih * 0.26;
  g.fillStyle = '#8c929e'; g.fillRect(tx - 8, ty - 8, 108, boden - ty + 18); g.fillStyle = '#5c6270'; g.fillRect(tx, ty, 92, boden - ty + 10);
  g.fillStyle = '#6d7482'; g.fillRect(tx + 8, ty + 10, 76, 56); g.fillRect(tx + 8, ty + 76, 76, boden - ty - 66);
  const lampe = g.createRadialGradient(tx + 46, ty - 26, 4, tx + 46, ty - 26, 120); lampe.addColorStop(0, 'rgba(255,226,150,.8)'); lampe.addColorStop(1, 'rgba(255,226,150,0)');
  g.fillStyle = lampe; g.fillRect(ix, iy, iw, ih); g.fillStyle = '#f7e6b0'; g.fillRect(tx + 36, ty - 34, 20, 14);
  g.fillStyle = '#f2f4f8'; g.beginPath(); g.moveTo(ix, boden - 6);
  for (let x = 0; x <= iw; x += 40) g.lineTo(ix + x, boden - 8 + Math.sin(x * 0.045) * 7);
  g.lineTo(ix + iw, iy + ih); g.lineTo(ix, iy + ih); g.closePath(); g.fill();
  g.fillStyle = '#dde3ec'; g.fillRect(ix, iy + ih - 20, iw, 20);
  // the figures, standing on the snow (all as big as a grown-up's frame times its size)
  // (every frame as high as a grown-up's 84, times its size: as in the builder)
  const rel = eintraege.map((e) => { const sk = (84 / e.hoehe) * (e.mass ?? 1); return { breite: e.breite * sk, hoehe: e.hoehe * sk, art: e.art }; });
  const stand = fotoAufstellung(rel, { breite: iw, boden });
  const reihe = stand.map((s, i) => i).sort((a, b) => stand[a].y - stand[b].y);
  g.imageSmoothingEnabled = false;
  for (const i of reihe) {
    const e = eintraege[i], s = stand[i]; if (!e.bild) continue;
    g.fillStyle = 'rgba(70,80,104,.28)'; g.beginPath(); g.ellipse(s.x, s.y, s.w * 0.42, 6, 0, 0, Math.PI * 2); g.fill();
    const quelle = e.art === 'erwachsen' ? grauMachen(e.bild, e.breite, e.hoehe) : e.bild;
    g.drawImage(quelle, 0, 0, e.breite, e.hoehe, Math.round(s.x - s.w / 2), Math.round(s.y - s.h), Math.round(s.w), Math.round(s.h));
  }
  // a little snow in the air (the same flakes every time)
  g.fillStyle = 'rgba(255,255,255,.9)';
  for (let k = 0; k < 90; k++) { const x = ix + ((k * 211) % iw), y = iy + ((k * 97) % ih), r = 1 + (k % 3) * 0.7; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  const rundum = g.createLinearGradient(0, iy, 0, iy + ih); rundum.addColorStop(0, 'rgba(20,24,40,.18)'); rundum.addColorStop(0.2, 'rgba(0,0,0,0)'); rundum.addColorStop(0.85, 'rgba(0,0,0,0)'); rundum.addColorStop(1, 'rgba(20,24,40,.12)');
  g.fillStyle = rundum; g.fillRect(ix, iy, iw, ih);
  g.restore();
  g.strokeStyle = '#cfc4aa'; g.lineWidth = 2; g.strokeRect(ix - 1, iy - 1, iw + 2, ih + 2);
  g.fillStyle = '#5a4f3c'; g.font = `600 ${Math.round(unten * 0.46)}px "Pixelify Sans", "Trebuchet MS", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(datum, W / 2, H - unten / 2 - 2);
  return canvas;
}

/** A picture loaded (a file or data URL), null when it will not. */
export const ladeBild = (url) => new Promise((ok) => { const b = new Image(); b.onload = () => ok(b); b.onerror = () => ok(null); b.src = url; });

/**
 * Take the family's photo and keep it on this device. `mitglieder`: [{ art, bild (url), bilder, breite, hoehe, mass }] in
 * photo order (the first frame of each strip is used). Resolves with the canvas (null when no picture loaded).
 */
export async function machFoto(mitglieder, { datum = new Date() } = {}) {
  const eintraege = [];
  for (const m of mitglieder) { const bild = m.bild ? await ladeBild(m.bild) : null; if (bild) eintraege.push({ bild, breite: m.breite, hoehe: m.hoehe, mass: m.mass ?? 1, art: m.art }); }
  if (!eintraege.length) return null;
  const c = zeichneFoto(document.createElement('canvas'), eintraege, { datum: datumText(datum) });
  speicher.save('familienfoto', { bild: c.toDataURL('image/jpeg', 0.86), datum: datum.toISOString().slice(0, 10), text: datumText(datum), zusammen: mitglieder.map((m) => m.art) });
  return c;
}

/** The kept photo: { bild (data URL), datum, text, zusammen } or null. */
export const gespeichertesFoto = () => { const f = speicher.load('familienfoto', null); return f && typeof f.bild === 'string' && f.bild.startsWith('data:image/') ? f : null; };

/** The kept photo as a loaded picture (for the living room's wall), null without one. */
export const fotoBild = () => { const f = gespeichertesFoto(); return f ? ladeBild(f.bild) : Promise.resolve(null); };

/** The photo big, over everything: close with a click, Esc or the pad's B. Without a family a friendly sentence. */
export function zeigeFamilienfoto() {
  if (document.getElementById('rpgFoto')) return;
  const f = gespeichertesFoto();
  const huelle = Object.assign(document.createElement('div'), { id: 'rpgFoto', role: 'dialog' });
  huelle.setAttribute('aria-label', 'Euer Familienfoto');
  const zu = Object.assign(document.createElement('button'), { type: 'button', className: 'zu', textContent: '✕', ariaLabel: 'Schließen' });
  if (f) {
    const bild = Object.assign(document.createElement('img'), { src: f.bild, alt: `Euer Familienfoto vom ${f.text ?? f.datum}` });
    huelle.append(bild, zu);
  } else huelle.append(Object.assign(document.createElement('p'), { textContent: 'Euer Familienfoto gibt es noch nicht. Es entsteht, wenn ihr eure Familie zusammengestellt habt.' }), zu);
  document.body.append(huelle);
  let uhr = 0, A = true, B = true;
  const schliesse = () => { cancelAnimationFrame(uhr); removeEventListener('keydown', taste, true); huelle.remove(); };
  const taste = (e) => { if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); schliesse(); } };
  const pad = () => { // (B on the pad closes, a press still held from before does not; A stays with the game, it would also fire the story's action)
    const p = [...(navigator.getGamepads?.() ?? [])].find(Boolean), a = !!p?.buttons[0]?.pressed, b = !!p?.buttons[1]?.pressed;
    if (b && !B) return schliesse();
    A = a; B = b; uhr = requestAnimationFrame(pad);
  };
  huelle.addEventListener('click', schliesse); addEventListener('keydown', taste, true); uhr = requestAnimationFrame(pad);
  zu.focus({ preventScroll: true });
}
