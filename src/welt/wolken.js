// Clouds low over the horizon: pixel pictures drawn in code, standing far out round the quarter. With the low follow
// camera a strip of sky shows between the houses; a sky with nothing in it looked like a backdrop. How many there
// are follows the weather, where they stand follows the day (the same sky all day, another one tomorrow). The
// colour grade tints them with everything else: white at noon, pink in the evening glow, dark at night.
import { tafelmass } from './bild.js';
import { streuung } from '../bau/streuung.js';

/** How many clouds a weather has, how far out they stand (m), how high (m), how wide (m), and how grey they are. */
export const WOLKEN = {
  je: { sun: 5, partly: 10, clouds: 15, rain: 15, snow: 13, fog: 0 }, ring: [1700, 5200], hoch: [200, 640], breite: [360, 840], formen: 4, raster: [48, 18],
  grau: { clouds: [0.74, 0.77, 0.82], rain: [0.6, 0.64, 0.7], snow: [0.86, 0.88, 0.92] },
};

/** The clouds of a weather on a day: [{ winkel (radians from north), weit, hoch, breite, form, spiegeln }], the same for the same day. */
export function wolkenfeld(look, tag = 0) {
  const n = WOLKEN.je[look] ?? 0, z = (k, was) => streuung(`${k}|${Math.floor(tag)}|${was}`), zwischen = ([a, b], t) => a + (b - a) * t;
  return Array.from({ length: n }, (_, k) => ({
    winkel: ((k + z(k, 'winkel') * 0.8) / n) * 2 * Math.PI, weit: zwischen(WOLKEN.ring, z(k, 'weit')), hoch: zwischen(WOLKEN.hoch, z(k, 'hoch')),
    breite: zwischen(WOLKEN.breite, z(k, 'breite')), form: Math.floor(z(k, 'form') * WOLKEN.formen), spiegeln: z(k, 'spiegel') < 0.5,
  }));
}

/** One cloud shape as rows of '.', 'w' (white), 'h' (light) and 's' (shade): a few round heaps on a flat base. */
export function wolkenform(form) {
  const [W, H] = WOLKEN.raster, z = (was) => streuung(`${form * 7 + 3}|${was}|wolke`), n = 3 + (form % 3), haufen = Array.from({ length: n }, (_, i) => ({ x: 8 + ((W - 16) * (i + 0.2 + z(`x${i}`) * 0.6)) / n, r: 4 + z(`r${i}`) * (H - 8) * (i === 0 || i === n - 1 ? 0.55 : 1) }));
  return Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
    const oben = Math.max(...haufen.map((h) => { const d = Math.abs(x - h.x); return d < h.r ? Math.sqrt(h.r * h.r - d * d) : -1; })), hoehe = H - 1 - y; // rows above the flat base
    if (oben < 0 || hoehe > oben) return '.';
    return hoehe < 2 ? 's' : hoehe < oben * 0.45 ? 'h' : 'w';
  }).join(''));
}

/** Put the clouds into the scene. Returns { setze(look, tag), zeige(an) }. `mitte`: grid metres of the place. */
export function wolken({ Cesium, scene, pos, mitte }) {
  const tafeln = scene.primitives.add(new Cesium.BillboardCollection({ scene })), farbe = { w: '#ffffff', h: '#e8eef5', s: '#bfcbdb' };
  const bilder = Array.from({ length: WOLKEN.formen }, (_, f) => [false, true].map((spiegeln) => {
    const reihen = wolkenform(f), [W, H] = WOLKEN.raster, k = 4, c = Object.assign(document.createElement('canvas'), { width: W * k, height: H * k }), g = c.getContext('2d');
    reihen.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = farbe[ch]; g.fillRect((spiegeln ? W - 1 - x : x) * k, y * k, k, k); } }));
    return c.toDataURL();
  }));
  let jetzt = '';
  return {
    setze(look, tag) {
      const kennung = `${look}|${Math.floor(tag ?? 0)}`;
      if (kennung === jetzt) return;
      jetzt = kennung; tafeln.removeAll();
      const grau = WOLKEN.grau[look], ton = grau ? new Cesium.Color(...grau, 1) : Cesium.Color.WHITE, [W, H] = WOLKEN.raster;
      for (const w of wolkenfeld(look, tag)) tafeln.add({ position: pos([mitte[0] + Math.sin(w.winkel) * w.weit, mitte[1] + Math.cos(w.winkel) * w.weit], w.hoch), image: bilder[w.form][w.spiegeln ? 1 : 0], color: ton, ...tafelmass(w.breite, (w.breite * H) / W) });
      scene.requestRender();
    },
    zeige(an) { tafeln.show = an; },
    get anzahl() { return tafeln.length; },
  };
}
