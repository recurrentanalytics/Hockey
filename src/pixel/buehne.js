// The pixel world's stage: the baked picture (backen.js) as the scenery, and on it everything that moves, drawn
// as the art library's own sprites at their own pixel size. A sprite's pixel is shown only where the baked depth
// says nothing stands nearer: houses and trees hide the figures behind them, pixel by pixel.
// The inner picture is small and the page enlarges it by whole steps; the camera stands on whole pixels.
import { aufsBild, sichtTiefe } from './backen.js';

/**
 * Start the stage on `leinwand`. `gebacken` comes from backe(); `ursprung` [E, N] is its origin. Every frame
 * `dinge()` gives what moves: [{ bild (canvas or image), en [E, N], anker { x, y } }], and `mitte()` the point
 * the camera keeps in the middle (UTM). `takt(dt)` runs first each frame. Returns { stopp(), fps, ms }.
 */
export function starteBuehne({ leinwand, gebacken, ursprung, dinge, mitte, takt = () => {}, vergroessern = 2 }) {
  const { farbe, tiefe, breite: W, x0, y0, b } = gebacken;
  const ag = leinwand.getContext('2d');
  const innen = document.createElement('canvas'), ig = innen.getContext('2d', { willReadFrequently: true });
  const pixelCache = new WeakMap(); // a sprite picture's pixels, read once
  const pixelVon = (bild) => {
    if (!pixelCache.has(bild)) { const c = Object.assign(document.createElement('canvas'), { width: bild.width, height: bild.height }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bild, 0, 0); pixelCache.set(bild, g.getImageData(0, 0, c.width, c.height)); }
    return pixelCache.get(bild);
  };
  const groesse = () => {
    const f = vergroessern, w = Math.floor(innerWidth / f), h = Math.floor(innerHeight / f);
    innen.width = w; innen.height = h;
    leinwand.width = w * f; leinwand.height = h * f; leinwand.style.width = `${w * f}px`; leinwand.style.height = `${h * f}px`;
    ag.imageSmoothingEnabled = false;
  };
  groesse(); addEventListener('resize', groesse);
  const steigung = Math.tan(b.p) / b.px; // metres nearer per pixel up a standing sprite
  let laeuft = true, zuletzt = performance.now(), fps = 0, zaehler = 0, seit = zuletzt, ms = 0;
  function bild(jetzt) {
    if (!laeuft) return;
    const dt = Math.min(0.05, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
    const t0 = performance.now();
    takt(dt);
    const w = innen.width, h = innen.height, m = mitte();
    const [mx, my] = aufsBild(b, [m[0] - ursprung[0], m[1] - ursprung[1], 0]);
    const kx = Math.round(mx - x0 - w / 2), ky = Math.round(my - y0 - h / 2 - 20);
    ig.fillStyle = '#2a2633'; ig.fillRect(0, 0, w, h);
    ig.drawImage(farbe, kx, ky, w, h, 0, 0, w, h);
    const ziel = ig.getImageData(0, 0, w, h), zd = ziel.data;
    // far ones first, so a nearer sprite covers a farther one
    const liste = dinge().map((d) => { const rel = [d.en[0] - ursprung[0], d.en[1] - ursprung[1], 0], [fx, fy] = aufsBild(b, rel); return { ...d, fx: Math.round(fx - x0 - kx), fy: Math.round(fy - y0 - ky), t: sichtTiefe(b, rel) }; })
      .filter((d) => d.fx > -200 && d.fx < w + 200 && d.fy > -200 && d.fy < h + 300).sort((p, q) => q.t - p.t);
    for (const d of liste) {
      const pix = pixelVon(d.bild), sw = pix.width, sh = pix.height, sd = pix.data;
      const ox = d.fx - d.anker.x, oy = d.fy - d.anker.y;
      for (let y = 0; y < sh; y++) {
        const Y = oy + y; if (Y < 0 || Y >= h) continue;
        const hoehe = d.anker.y - y, meineTiefe = d.t - hoehe * steigung; // this row stands this much nearer than the foot
        for (let x = 0; x < sw; x++) {
          const X = ox + x; if (X < 0 || X >= w) continue;
          const s = (y * sw + x) * 4; if (sd[s + 3] < 128) continue;
          const bx = X + kx, by = Y + ky;
          if (bx >= 0 && by >= 0 && bx < W && meineTiefe > tiefe[by * W + bx] + 0.35) continue; // behind a house or a tree
          const o = (Y * w + X) * 4; zd[o] = sd[s]; zd[o + 1] = sd[s + 1]; zd[o + 2] = sd[s + 2]; zd[o + 3] = 255;
        }
      }
    }
    ig.putImageData(ziel, 0, 0);
    ag.drawImage(innen, 0, 0, leinwand.width, leinwand.height);
    ms = performance.now() - t0;
    zaehler++; if (jetzt - seit > 1000) { fps = (zaehler * 1000) / (jetzt - seit); zaehler = 0; seit = jetzt; }
    requestAnimationFrame(bild);
  }
  requestAnimationFrame(bild);
  return { stopp() { laeuft = false; removeEventListener('resize', groesse); }, get fps() { return fps; }, get ms() { return ms; } };
}
