// Decorations of a scene: pennant strings, fairy lights, balloons, stalls. A scene says what hangs where (`schmuck` in
// locations/<ort>/szenen/<name>.json, docs/SZENEN.md); this module turns it into points and draws them.
// Pennants and balloons are drawn here (pixel art made on a canvas, like the falling leaves); a stall is an
// asset of the art library and goes into the scene's cast like a figure. The upper part is pure (tested under
// Node), the lower part draws with CesiumJS.
import { streuung } from '../bau/streuung.js';
import { tafelmass } from './bild.js';

/** The colour of a burning bulb: environment.js keeps exactly this colour bright at night (LEUCHT_FARBE). */
export const LICHTFARBE = '#ffdc8d';

/** The kinds of decoration and what each may say. Anything else is a typing mistake (tests/szenen.test.mjs). */
export const SCHMUCK_ARTEN = {
  wimpelkette: ['art', 'wozu', 'von', 'bis', 'hoehe', 'durchhang', 'feld', 'abstand', 'farben'],
  lichterkette: ['art', 'wozu', 'von', 'bis', 'hoehe', 'durchhang', 'feld', 'abstand', 'farben'],
  ballons: ['art', 'wozu', 'court', 'hoehe', 'anzahl', 'farben'],
  asset: ['art', 'wozu', 'asset', 'court'],
};
const STANDARD = {
  wimpelkette: { hoehe: 3.7, durchhang: 0.5, feld: 4.2, abstand: 0.42, farben: ['#d64933', '#f2c14e', '#3a86c8', '#4c9f50', '#ecd9a4'] },
  ballons: { hoehe: 2.6, anzahl: 5, farben: ['#d64933', '#f2c14e', '#3a86c8', '#e07ab0', '#4c9f50'] },
  // fairy lights: the bulbs are the key colour of everything that shines (environment.js, LEUCHT_FARBE): by day
  // small warm dots, at night the colour grade keeps them bright
  lichterkette: { hoehe: 3.3, durchhang: 0.35, feld: 4.2, abstand: 0.6, farben: [LICHTFARBE] },
};
const PENNANT = { breite: 0.32, hoehe: 0.42 }, BALLON = { breite: 0.36, hoehe: 0.46 }, BIRNE = { breite: 0.16, hoehe: 0.24 };

/** A decoration with its defaults filled in. */
export const mitStandard = (s) => ({ ...(STANDARD[s.art] ?? {}), ...s });

/**
 * The pennants of a string, in court metres [a, b] with their height (m) and colour. The string runs from `von` to
 * `bis` in fields of about `feld` metres (post to post), sagging `durchhang` in the middle of each field; a pennant
 * every `abstand` metres, colours in turn. Also the string itself as a list of points, for drawing the line.
 */
export function wimpel(s) {
  const w = mitStandard(s), [a0, b0] = w.von, [a1, b1] = w.bis, lang = Math.hypot(a1 - a0, b1 - b0);
  const felder = Math.max(1, Math.round(lang / w.feld)), f = lang / felder;
  const hoeheBei = (t) => { const x = (t % f) / f; return w.hoehe - w.durchhang * 4 * x * (1 - x); }; // a parabola between posts
  const ort = (t) => [a0 + ((a1 - a0) * t) / lang, b0 + ((b1 - b0) * t) / lang];
  const n = Math.floor(lang / w.abstand), rest = (lang - n * w.abstand) / 2, faehnchen = [];
  for (let i = 0; i <= n; i++) { const t = rest + i * w.abstand; faehnchen.push({ court: ort(t), hoehe: hoeheBei(t), farbe: w.farben[i % w.farben.length] }); }
  const schnur = Array.from({ length: felder * 8 + 1 }, (_, i) => { const t = (i * lang) / (felder * 8); return { court: ort(t), hoehe: i === felder * 8 ? w.hoehe : hoeheBei(t) }; });
  return { faehnchen, schnur };
}

/** The balloons of a bunch: each a little apart over its anchor, its height and colour; strings run to the anchor. */
export function ballons(s, name = '') {
  const w = mitStandard(s), [a, b] = w.court;
  return Array.from({ length: w.anzahl }, (_, i) => {
    const winkel = (i / w.anzahl) * Math.PI * 2 + streuung(`${i}|${name}|winkel`), r = 0.18 + 0.12 * streuung(`${i}|${name}|weite`);
    return { court: [a + Math.cos(winkel) * r, b + Math.sin(winkel) * r], hoehe: w.hoehe + 0.35 * streuung(`${i}|${name}|hoehe`), farbe: w.farben[i % w.farben.length] };
  });
}

/** The stalls (and other assets) of a scene's decoration, as cast entries for the art library: { id, court, kennung }. */
export const schmuckAssets = (schmuck) => Object.entries(schmuck ?? {}).filter(([, s]) => s.art === 'asset').map(([name, s]) => ({ id: s.asset, court: s.court, kennung: `schmuck|${name}` }));

// ------------------------------------------------------------------ drawing (browser, CesiumJS)

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const KONTUR = '#3a2a20';

/** A pixel picture as a data URL: `zeichne(g)` paints on a w × h canvas, enlarged k times with hard pixels. */
function bild(w, h, zeichne, k = 8) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  zeichne(g);
  const gross = Object.assign(document.createElement('canvas'), { width: w * k, height: h * k }), gg = gross.getContext('2d');
  gg.imageSmoothingEnabled = false; gg.drawImage(c, 0, 0, w * k, h * k);
  return gross.toDataURL();
}
const px = (g, farbe, x, y, w = 1, h = 1) => { g.fillStyle = farbe; g.fillRect(x, y, w, h); };
const dunkler = (farbe, f = 0.72) => `rgb(${hex(farbe).map((v) => Math.round(v * f)).join(',')})`;

/** A pennant, 8 × 10 pixels: a triangle hanging from its top edge, outlined, one shade step on the right. */
const pennantBild = (farbe) => bild(8, 10, (g) => {
  for (let y = 0; y < 10; y++) {
    const halb = Math.max(0, Math.round(4 - (y * 4) / 9)), x0 = 4 - halb, x1 = 4 + halb;
    if (x1 <= x0) { px(g, KONTUR, 3, y, 2, 1); continue; }
    px(g, KONTUR, x0, y, x1 - x0, 1);
    if (y > 0 && y < 9 && x1 - x0 > 2) { px(g, farbe, x0 + 1, y, x1 - x0 - 2, 1); px(g, dunkler(farbe), x1 - 2, y, 1, 1); }
  }
  px(g, KONTUR, 0, 0, 8, 1);
});

/** A bulb of a fairy light, 4 × 6 pixels: a dark socket, the glass in one flat colour (no shade: it shines). */
const birneBild = (farbe) => bild(4, 6, (g) => { px(g, KONTUR, 1, 0, 2, 2); px(g, farbe, 1, 2, 2, 4); px(g, farbe, 0, 3, 4, 2); });

/** A balloon, 9 × 12 pixels: round, outlined, a highlight top left, a little knot below. */
const ballonBild = (farbe) => bild(9, 12, (g) => {
  const reihen = [[3, 6], [2, 7], [1, 8], [1, 8], [1, 8], [1, 8], [2, 7], [2, 7], [3, 6], [4, 5]];
  reihen.forEach(([a, b], y) => { px(g, KONTUR, a - 1, y, 1, 1); px(g, KONTUR, b, y, 1, 1); px(g, farbe, a, y, b - a, 1); px(g, dunkler(farbe), b - 1, y, 1, 1); });
  px(g, KONTUR, 2, 0, 5, 1); px(g, KONTUR, 3, 9, 3, 1); px(g, '#ffffff', 3, 2, 1, 2); px(g, '#ffffff', 2, 3, 1, 1);
  px(g, dunkler(farbe, 0.6), 4, 10, 1, 1); px(g, KONTUR, 4, 11, 1, 1);
});

/**
 * Draw a scene's pennant strings and balloons. `court(ab)` turns court metres into grid metres, `pos(en, hoehe)` into a
 * position. Pennants and balloons go into `billboards` (one collection, nothing evaluated per frame), strings into
 * `entities` as thin lines. Returns how many pieces were drawn.
 */
export function zeichneSchmuck({ Cesium, entities, billboards, schmuck, court, pos }) {
  let n = 0;
  const bilder = new Map(), einmal = (art, farbe) => { const k = `${art}|${farbe}`; if (!bilder.has(k)) bilder.set(k, art === 'wimpel' ? pennantBild(farbe) : art === 'birne' ? birneBild(farbe) : ballonBild(farbe)); return bilder.get(k); };
  const linie = (punkte, breite = 1.5) => entities.add({ polyline: { positions: punkte, width: breite, material: Cesium.Color.fromCssColorString(KONTUR), arcType: Cesium.ArcType.NONE } });
  for (const [name, roh] of Object.entries(schmuck ?? {})) {
    const s = mitStandard(roh);
    if (s.art === 'wimpelkette') {
      const { faehnchen, schnur } = wimpel(s);
      linie(schnur.map((p) => pos(court(p.court), p.hoehe)));
      for (const f of faehnchen) { billboards.add({ position: pos(court(f.court), f.hoehe), image: einmal('wimpel', f.farbe), ...tafelmass(PENNANT.breite, PENNANT.hoehe), verticalOrigin: Cesium.VerticalOrigin.TOP, id: { properties: { text: { getValue: () => `Wimpelkette „${name}“` } } } }); n++; }
    } else if (s.art === 'lichterkette') {
      const { faehnchen, schnur } = wimpel(s);
      linie(schnur.map((p) => pos(court(p.court), p.hoehe)), 1);
      for (const f of faehnchen) { billboards.add({ position: pos(court(f.court), f.hoehe), image: einmal('birne', f.farbe), ...tafelmass(BIRNE.breite, BIRNE.hoehe), verticalOrigin: Cesium.VerticalOrigin.TOP, id: { properties: { text: { getValue: () => `Lichterkette „${name}“` } } } }); n++; }
    } else if (s.art === 'ballons') {
      for (const b of ballons(s, name)) {
        linie([pos(court(s.court), 1.0), pos(court(b.court), b.hoehe)], 1);
        billboards.add({ position: pos(court(b.court), b.hoehe), image: einmal('ballon', b.farbe), ...tafelmass(BALLON.breite, BALLON.hoehe), verticalOrigin: Cesium.VerticalOrigin.BOTTOM, id: { properties: { text: { getValue: () => `Ballons „${name}“` } } } });
        n++;
      }
    }
  }
  return n;
}
