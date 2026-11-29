// Sprites from the art library (assets/manifest.json) in the world view. An asset says in the
// manifest where it belongs (`place`) and how tall it stands (`worldHeight`, metres); nothing is
// positioned by hand. `place.layer` + `place.match` puts it on every matching point of a geodata
// layer (a tree on every mapped tree), `place.court` at court metres. Only assets the owner has
// approved are used, unless the page runs with ?preview=art.
// Figures (spectators, animals) have no `place`: the scene says who stands where (szene.js).
const ASSETS = new URL('../../assets/', import.meta.url);
// The Borstentiere kit (docs/art/README.md) for sprites that carry team colours
export const KIT = { main: '#1b4a2e', shade: '#0d2c1b', trim: '#ecd9a4', trimShade: '#b8460f', helmet: '#245a38', helmetShade: '#12331f', pants: '#2e2118', pantsShade: '#1a120c' };
import { ladeBild, tafelmass } from './bild.js';
import { streuung } from '../bau/streuung.js';

export const usable = (manifest, preview) => manifest.assets.filter((a) => (a.approved || preview) && a.place && a.worldHeight);

/**
 * The grid positions an asset stands on.
 * - `place.court`: court metres, one position [a, b] or a list of them (spectators along the fence).
 * - `place.layer` + `place.match`: every matching point of a geodata layer. With `jede: n` and `versatz: k` only
 *   every n-th of them (the k-th of each n, in a fixed order: by northing, then easting); with
 *   `ohne: { jede, versatz }` all but those. So one asset can take the place of another on some points: the
 *   grandmother on her bench stands where every fourth plain bench would.
 */
export function spots(asset, geo, frame) {
  const p = asset.place;
  if (p.court) {
    const [e0, n0] = frame.ursprung_utm32, a = frame.achse_a, b = frame.achse_b;
    return (Array.isArray(p.court[0]) ? p.court : [p.court]).map(([x, y]) => [e0 + x * a[0] + y * b[0], n0 + x * a[1] + y * b[1]]);
  }
  const alle = (geo[p.layer]?.features ?? [])
    .filter((f) => f.geometry.type === 'Point' && Object.entries(p.match ?? {}).every(([k, v]) => String(f.properties[k]) === String(v)))
    .map((f) => f.geometry.coordinates);
  if (!p.jede && !p.ohne) return alle;
  const reihe = [...alle].sort((x, y) => y[1] - x[1] || x[0] - y[0]), trifft = (r, i) => i % r.jede === (r.versatz ?? 0);
  return reihe.filter((_, i) => (p.jede ? trifft(p, i) : true) && !(p.ohne && trifft(p.ohne, i)));
}

// each ring's box, kept by ring: most rings are passed by at once (vomFahrdamm asks every carriageway for every point)
const kisten = new WeakMap();
const kiste = (ring) => {
  let b = kisten.get(ring);
  if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of ring) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } kisten.set(ring, b); }
  return b;
};
const imRing = ([x, y], ring) => { const b = kiste(ring); if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false; let d = false; for (let i = 0; i < ring.length; i++) { const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length]; if ((y1 > y) !== (y2 > y) && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)) d = !d; } return d; };
const imVieleck = (p, [aussen, ...loecher]) => imRing(p, aussen) && !loecher.some((l) => imRing(p, l));

/** The carriageways of a place: the survey's land use "Straßenverkehr" without a closer name (as the drawn ground takes them, boden.js). */
export const fahrbahnen = (nutzung) => (nutzung?.features ?? []).filter((f) => f.properties.nutzart === 'Straßenverkehr' && !f.properties.bezeichnung)
  .flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []));

/**
 * Nothing stands on a carriageway. A mapped point that lies on one (a lamp hung over the middle of the street, a
 * bicycle stand in the parking lane) is moved to the nearest spot `abstand` metres behind the kerb that is neither
 * carriageway nor house; if there is none within `weit` metres, the point is left out (null). A point that stands
 * off the carriageway stays where it is mapped.
 * `fahrbahn`: polygons (outer ring, holes), `haeuser`: outer rings of the footprints, all in grid metres.
 */
export function vomFahrdamm(en, fahrbahn, haeuser = [], abstand = 0.7, weit = 12) {
  if (!fahrbahn.some((v) => imVieleck(en, v))) return en;
  const frei = (p) => !fahrbahn.some((v) => imVieleck(p, v)) && !haeuser.some((r) => imRing(p, r));
  const ziele = [];
  for (const v of fahrbahn) for (const ring of v) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((en[0] - a[0]) * dx + (en[1] - a[1]) * dy) / l2)) : 0, q = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(q[0] - en[0], q[1] - en[1]);
    if (d <= weit && d > 1e-6) ziele.push([d, q]);
  }
  ziele.sort((x, y) => x[0] - y[0]);
  for (const [d, q] of ziele) {
    const p = [q[0] + ((q[0] - en[0]) / d) * abstand, q[1] + ((q[1] - en[1]) / d) * abstand];
    if (frei(p)) return [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
  }
  return null;
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ---- no figure twice: every one of a kind gets colours of its own

/**
 * The colours a part of a figure may take: for each palette a few base colours, each standing for the part's main
 * shade. An asset names its parts in the manifest (`varianten`): the palette, and the part's own colours in the
 * picture, main shade first.
 */
export const PALETTEN = {
  kleid: ['#d87536', '#3f7a4d', '#3a5a8c', '#c2453c', '#d6a436', '#3c8c8c', '#8a4f8f', '#6fa8d6', '#d9799a', '#8c8f7a'],
  gedeckt: ['#735349', '#4a5568', '#5d6b4a', '#6b4a5d', '#3f3a36'],
  haar: ['#733b26', '#2c1b12', '#b8862f', '#a34a1f', '#4a3528', '#8a8078'],
  grauhaar: ['#bfb2a6', '#e6e2da', '#8a8078', '#c9a57a'],
  haut: ['#f6c3a3', '#e9b08a', '#c98d62', '#9a6642'],
  fell: ['#da8f44', '#5a4636', '#34302d', '#c9c2b6', '#b06a3a'],
  gefieder: ['#8f97a7', '#7b736c', '#c9cbd2', '#565d6b'],
  taubenhals: ['#3f8e63', '#7a5aa6', '#3c8c9c'],
};
const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; };
const rgbAus = ([h, s, l]) => { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2, [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r, g, b].map((v) => Math.round((v + m) * 255)); };

/**
 * A choice of colours for each of the first `anzahl` figures of an asset: per part an index into its palette, by the
 * figure's number and the asset's id, and no two figures with the same choice (the rule: no figure twice in the game).
 * Returns null per figure for an asset without `varianten`; throws when there are more figures than combinations.
 * `kennungen`: a lasting name per figure (its spot) instead of its number, so the same spot wears the same colours
 * however many others stand around it.
 */
export function varianten(asset, anzahl, kennungen = null) {
  const teile = Object.entries(asset.varianten ?? {});
  if (!teile.length) return Array(anzahl).fill(null);
  const moeglich = teile.reduce((n, [, t]) => n * PALETTEN[t.palette].length, 1);
  if (anzahl > moeglich) throw new Error(`${asset.id}: ${anzahl} figures but only ${moeglich} colour combinations`);
  const vergeben = new Set(), aus = [];
  for (let k = 0; k < anzahl; k++) {
    for (let versuch = 0; ; versuch++) {
      const wahl = Object.fromEntries(teile.map(([name, t]) => [name, Math.floor(streuung(`${asset.id}|${kennungen?.[k] ?? k}|${name}|${versuch}`) * PALETTEN[t.palette].length)]));
      // after many tries by chance, count through what is left: there is always a free one
      if (versuch > 40) { let nr = versuch - 41; for (const [name, t] of teile) { wahl[name] = nr % PALETTEN[t.palette].length; nr = Math.floor(nr / PALETTEN[t.palette].length); } }
      const kennung = teile.map(([name]) => wahl[name]).join('.');
      if (!vergeben.has(kennung)) { vergeben.add(kennung); aus.push(wahl); break; }
    }
  }
  return aus;
}

/**
 * The colours of a figure's picture that change for one choice: 'r,g,b' of the picture → [r, g, b]. Each part's main
 * shade becomes the chosen base colour; its other shades keep their distance to the main one in lightness and
 * saturation, so shading and outline stay as drawn (a highlight on a near-black part is at most 1.6 times as light as
 * the new base, or black hair would turn blond with white streaks).
 */
export function ersatzfarben(asset, wahl) {
  const karte = new Map();
  for (const [name, t] of Object.entries(asset.varianten ?? {})) {
    const ziel = hsl(hex(PALETTEN[t.palette][wahl[name]])), haupt = hsl(hex(t.farben[0]));
    for (const f of t.farben) {
      const q = hsl(hex(f)), l = Math.min(0.95, Math.max(0.05, ziel[2] * Math.min(1.6, q[2] / Math.max(0.05, haupt[2])))), s = Math.min(1, ziel[1] * Math.min(1.4, q[1] / Math.max(0.05, haupt[1])));
      karte.set(hex(f).join(), rgbAus([ziel[0], s, l]));
    }
  }
  return karte;
}

/** Frames of an asset as image URLs: recoloured to the kit, enlarged with hard pixels. */
export async function frameImages(asset, mirror = false, { ersatz = null, ziel = 256, leinwand = false } = {}) {
  const img = await ladeBild(new URL(asset.file, ASSETS).href);
  const { w, h } = asset.frame, n = asset.frames ?? 1, scale = Math.max(1, Math.round(ziel / h));
  const sheet = Object.assign(document.createElement('canvas'), { width: w * n, height: h });
  const g = sheet.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  if (asset.teamColors) {
    const swap = new Map(Object.entries(asset.teamColors).map(([from, to]) => [hex(from).join(), hex(KIT[to] ?? KIT[to.replace(/Shade$/, '')])]));
    const data = g.getImageData(0, 0, sheet.width, sheet.height), d = data.data;
    for (let i = 0; i < d.length; i += 4) { const to = d[i + 3] && swap.get(`${d[i]},${d[i + 1]},${d[i + 2]}`); if (to) [d[i], d[i + 1], d[i + 2]] = to; }
    g.putImageData(data, 0, 0);
  }
  if (ersatz?.size) { // this figure's own colours (ersatzfarben); a shade the manifest does not list takes the change of the listed colour nearest to it
    const data = g.getImageData(0, 0, sheet.width, sheet.height), d = data.data, bekannt = [...ersatz.keys()].map((k) => k.split(',').map(Number)), merke = new Map();
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const k = `${d[i]},${d[i + 1]},${d[i + 2]}`;
      if (!merke.has(k)) {
        let to = ersatz.get(k) ?? null;
        if (!to) { let best = 30, von = null; for (const c of bekannt) { const weg = Math.abs(c[0] - d[i]) + Math.abs(c[1] - d[i + 1]) + Math.abs(c[2] - d[i + 2]); if (weg < best) { best = weg; von = c; } } if (von) { const neu = ersatz.get(von.join()); to = [0, 1, 2].map((j) => Math.max(0, Math.min(255, neu[j] + d[i + j] - von[j]))); } }
        merke.set(k, to);
      }
      const to = merke.get(k);
      if (to) [d[i], d[i + 1], d[i + 2]] = to;
    }
    g.putImageData(data, 0, 0);
  }
  return Array.from({ length: n }, (_, f) => {
    const c = Object.assign(document.createElement('canvas'), { width: w * scale, height: h * scale });
    const cg = c.getContext('2d');
    cg.imageSmoothingEnabled = false;
    if (mirror) { cg.translate(c.width, 0); cg.scale(-1, 1); }
    cg.drawImage(sheet, f * w, 0, w, h, 0, 0, c.width, c.height);
    // a URL, so CesiumJS keeps one texture per frame instead of one per swap; with `leinwand` the canvas itself (the
    // Three.js probe draws it into its own picture: encoding and decoding a PNG per frame cost the phone a frame of
    // 60–130 ms per figure, measured 29.11.2026 while the passers-by of the day were made)
    return leinwand ? c : c.toDataURL();
  });
}

/** A billboard's id in the shape of an entity, so clicking it shows its text like any other object of the world view. */
export const klickInfo = (text) => ({ properties: { text: { getValue: () => text } } });

/**
 * Add every usable asset to the world; returns how many sprites stand in it. Still sprites go into `billboards`
 * (one BillboardCollection: drawn together, nothing evaluated per frame); animated ones stay `entities`.
 * `stelle(en)` may move a mapped point or drop it (null): see vomFahrdamm. `auftritt`: the scene's figures ([{ id, en, kennung, kartiert, ersetzt }], szene.js);
 * `stimmung`: { jubelBis } in performance.now() milliseconds, set by the world when the crowd cheers: until then the
 * figures play twice as fast, and those that can (`huepft`, metres, in the manifest) hop.
 */
/**
 * A shy creature's way out and back when the figure comes near (`scheu` in the manifest: abstand, weit, hoehe,
 * sekunden): at share s of its flight (0 … 1) it is up and away from the figure along `weg` (unit, east/north) and
 * back on its spot at the end. Returns [east, north, up] in metres.
 */
export function flucht(s, weg, scheu) {
  if (!(s > 0 && s < 1)) return [0, 0, 0];
  const b = Math.sin(Math.PI * s);
  return [weg[0] * scheu.weit * b, weg[1] * scheu.weit * b, scheu.hoehe * Math.min(1, 1.6 * b)];
}

/**
 * Who stands where, for any engine: every usable asset of the library (benches, lamps, bins …) on its mapped spots,
 * and the scene's figures (`auftritt`). `skip(asset)` leaves an asset out (trees and the player have systems of their
 * own); `stelle(en)` may move a mapped point or drop it (null: vomFahrdamm). Returns [{ asset, orte: [{ en, kennung,
 * figur }], kleider }]: `kleider[k]` is the k-th one's own colours (varianten), or null. Used by placeLibrary (CesiumJS)
 * and src/drei/welt3.js (Three.js).
 */
export function bibliotheksPlan({ manifest, geo, frame, preview, skip = () => false, stelle = (en) => en, auftritt = [] }) {
  const jeFigur = new Map();
  for (const a of auftritt) jeFigur.set(a.id, [...(jeFigur.get(a.id) ?? []), a]);
  // trees and the player have systems of their own (skip); a figure is in use when the scene casts it
  const gebraucht = manifest.assets.filter((a) => (a.approved || preview) && a.worldHeight && (a.place || jeFigur.has(a.id)) && !skip(a));
  // mapped points a scene figure takes for itself (`ersetzt`): the plain asset of that layer leaves them free
  const vergeben = new Set(auftritt.filter((a) => a.ersetzt).map((a) => String(a.en)));
  for (const a of gebraucht) if (a.place?.layer && a.place.jede) for (const en of spots(a, geo, frame)) vergeben.add(String(en));
  return gebraucht.map((asset) => {
    const ort = asset.place ?? {}, orte = [];
    if (asset.place) for (const mapped of spots(asset, geo, frame)) {
      if (ort.layer && !ort.jede && vergeben.has(String(mapped))) continue; // another asset stands here instead
      const en = ort.court ? mapped : stelle(mapped); // a mapped thing may be moved off the carriageway, or left out (welt.js)
      if (en) orte.push({ en, kennung: String(orte.length) });
    }
    for (const a of jeFigur.get(asset.id) ?? []) { const en = a.kartiert ? stelle(a.en) : a.en; if (en) orte.push({ en, kennung: a.kennung, figur: true }); }
    // no figure twice: each one of an asset with `varianten` wears colours of its own (pictures at half the size, there are many)
    return { asset, orte, kleider: varianten(asset, orte.length, orte.map((o) => o.kennung)) };
  });
}

export async function placeLibrary({ Cesium, entities, billboards = null, manifest, geo, frame, pos, preview, skip = () => false, stelle = (en) => en, auftritt = [], stimmung = { jubelBis: 0 }, schatten = null, wo = null, bewegt = () => {}, aufgeflogen = () => {} }) {
  let count = 0;
  const stehen = []; // every sprite put up, for its shadow (figurenschatten.js)
  const jubel = () => Math.max(0, Math.min(1, (stimmung.jubelBis - performance.now()) / 400)); // fades over the last 0.4 s
  for (const { asset, orte, kleider } of bibliotheksPlan({ manifest, geo, frame, preview, skip, stelle, auftritt })) {
    const frames = await frameImages(asset);
    const h = asset.worldHeight, w = (h * asset.frame.w) / asset.frame.h, ort = asset.place ?? {};
    // an animated sprite plays on its own beat (frameMs), and every one of its kind a few frames apart, so a row of
    // spectators does not cheer as one; every other one is mirrored (unless the asset says `fest`: it faces one way)
    const takt = asset.frameMs ?? 110, spiegel = frames.length > 1 && !ort.fest ? await frameImages(asset, true) : null;
    const text = `${asset.id}\n${asset.approved ? 'freigegeben am ' + asset.approved.date : 'wartet auf Freigabe (nur mit ?preview=art sichtbar)'}\n${w.toFixed(2)} × ${h} m in der Welt`;
    for (let k = 0; k < orte.length; k++) {
      const { en, figur } = orte[k], eigen = kleider[k] ? await frameImages(asset, k % 2 === 1 && !ort.fest, { ersatz: ersatzfarben(asset, kleider[k]), ziel: 128 }) : null;
      const bilder = eigen ?? (spiegel && k % 2 ? spiegel : frames);
      const image = bilder.length > 1 ? new Cesium.CallbackProperty(() => { const t = performance.now(); return bilder[(Math.floor((t < stimmung.jubelBis ? t * 2 : t) / takt) + k * 3) % bilder.length]; }, false) : bilder[0];
      // a figure that can hop does so while the crowd cheers, each on its own beat; all others stand where they are
      let position = pos(en, 0);
      if (figur && asset.huepft > 0) {
        const fuss = position, hoch = Cesium.Cartesian3.subtract(pos(en, 1), fuss, new Cesium.Cartesian3()), aus = new Cesium.Cartesian3(), versatz = k * 137;
        position = new Cesium.CallbackProperty(() => { const j = jubel(); return j ? Cesium.Cartesian3.add(fuss, Cesium.Cartesian3.multiplyByScalar(hoch, asset.huepft * j * Math.abs(Math.sin((performance.now() + versatz) / 140)), aus), aus) : fuss; }, false);
      }
      // a shy one (pigeons) flies up and away when the figure comes near, and comes back to its spot
      if (asset.scheu && wo) { // wo(): where the roaming figure is (UTM), or null
        const sc = asset.scheu, flug = { seit: null, weg: [1, 0] }, hier = new Cesium.Cartesian3();
        position = new Cesium.CallbackProperty(() => {
          const t = performance.now() / 1000, f = wo();
          if (flug.seit === null && f) { const d = Math.hypot(en[0] - f[0], en[1] - f[1]); if (d < sc.abstand) { flug.seit = t; flug.weg = d > 0.01 ? [(en[0] - f[0]) / d, (en[1] - f[1]) / d] : [1, 0]; aufgeflogen(); } }
          const s = flug.seit === null ? 0 : (t - flug.seit) / sc.sekunden;
          if (s >= 1) flug.seit = null; else if (flug.seit !== null) bewegt(); // a flight is a change: keep drawing until it lands
          const [de, dn, dh] = flucht(s, flug.weg, sc);
          return de || dn || dh ? Cesium.Cartesian3.clone(pos([en[0] + de, en[1] + dn], dh), hier) : pos(en, 0);
        }, false);
      }
      if (billboards && frames.length === 1 && !asset.scheu) billboards.add({ position, image, ...tafelmass(w, h), verticalOrigin: Cesium.VerticalOrigin.BOTTOM, id: klickInfo(text) });
      else entities.add({ position, billboard: { image, ...tafelmass(w, h), verticalOrigin: Cesium.VerticalOrigin.BOTTOM }, properties: { text } });
      if (!asset.scheu) stehen.push({ en, asset, breite: w, hoehe: h, spiegeln: bilder !== frames && k % 2 === 1 && !ort.fest });
      count++;
    }
  }
  schatten?.(stehen); // every sprite that stands gets a cast shadow and a patch under its feet; the shy ones fly off, theirs would stay
  return count;
}
