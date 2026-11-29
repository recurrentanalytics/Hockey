// Trees of a place: every mapped tree becomes a trunk and a canopy with a ground shadow, a size,
// a species and a collision circle. Everything follows from the geodata and fixed rules, so the
// same data always gives the same grove. Pure rules first (tested under Node), drawing below.
import ORT from '../../locations/boni/ort.js';
import { ladeBild, tafelmass } from './bild.js';

/** One light for the whole world. Compass direction the sun shines from, and its elevation.
 *  Chosen so that in the game camera (looking 118°) light comes from the upper left, as in the art. */
export const LICHT = { azimut: 73, hoehe: 45 };
/** The game camera's tilt from the vertical: a canopy hides the ground this far behind its trunk. */
export const KAMERA = { ...ORT.blick }; // the game camera of the place (locations/boni/ort.js)

export { streuung } from '../bau/streuung.js'; // stable pseudo-random number from a string (FNV-1a)
import { streuung } from '../bau/streuung.js';

/** Court metres of a grid position. */
export const platzmeter = (frame, [e, n]) => {
  const de = e - frame.ursprung_utm32[0], dn = n - frame.ursprung_utm32[1];
  return [de * frame.achse_a[0] + dn * frame.achse_a[1], de * frame.achse_b[0] + dn * frame.achse_b[1]];
};

/** Crown tops in the canopy survey: local maxima of at least `mindest` metres, one per `radius` metres. */
export function kronengipfel(kronenhoehe, bereich = { a: [-46, 46], b: [-41.4, 41.6], schritt: 0.5 }, mindest = 7, radius = 3) {
  const gipfel = [], s = bereich.schritt, n = Math.round(radius / s);
  for (let j = 0; bereich.b[0] + j * s <= bereich.b[1]; j++) for (let i = 0; bereich.a[0] + i * s <= bereich.a[1]; i++) {
    const a = bereich.a[0] + i * s, b = bereich.b[0] + j * s, v = kronenhoehe(a, b) ?? 0;
    if (v < mindest) continue;
    let oben = true;
    for (let dj = -n; dj <= n && oben; dj++) for (let di = -n; di <= n; di++) {
      const u = kronenhoehe(a + di * s, b + dj * s) ?? 0;
      if (u > v || (u === v && (dj < 0 || (dj === 0 && di < 0)))) { oben = false; break; } // ties: the first cell wins
    }
    if (oben) gipfel.push([Math.round(a * 100) / 100, Math.round(b * 100) / 100, v]);
  }
  return gipfel;
}

function eintrag(id, en, ab, gemessen, arten, benannt, standort) {
  const hoehe = gemessen >= 4 ? gemessen : 9 + 7 * streuung(id, 'hoehe');
  const art = benannt ?? (arten.length ? arten[Math.floor(streuung(id, 'art') * arten.length)] : null);
  return {
    id, en, ab, standort, hoehe: Math.round(hoehe * 10) / 10, hoeheQuelle: gemessen >= 4 ? 'Oberflächenmodell' : 'angenommen',
    krone: Math.round(Math.min(6.5, Math.max(2, 0.32 * hoehe)) * 10) / 10,   // crown radius, m
    stamm: Math.round(Math.min(0.6, Math.max(0.2, 0.035 * hoehe)) * 100) / 100, // trunk radius, m
    art: art?.id ?? null, artQuelle: benannt ? 'kartiert' : art ? 'zugeteilt' : null, spiegeln: streuung(id, 'spiegel') < 0.5,
  };
}

/**
 * The grove: one record per mapped tree, plus (with `ableiten`) one per crown top of the canopy survey
 * that has no mapped tree within 5 m. Sorted by id.
 * `kronenhoehe(a, b)` returns the measured canopy height at court metres, or null outside the survey.
 * Size: the measured canopy height where the survey covers the tree, otherwise 9 to 16 m by the tree's id.
 * Species: the mapped one if the data has it, otherwise one of `arten` by the tree's id.
 * `ableiten`: { bereich?, sperre?(a, b) } - sperre keeps derived trees out of places no tree can stand (the court).
 */
export function hain(features, frame, arten = [], kronenhoehe = () => null, ableiten = null) {
  const baeume = features.filter((f) => f.geometry.type === 'Point' && f.properties.natural === 'tree').map((f) => {
    const id = f.properties.osm, ab = platzmeter(frame, f.geometry.coordinates);
    let gemessen = 0;
    for (let da = -2.5; da <= 2.5; da += 0.5) for (let db = -2.5; db <= 2.5; db += 0.5) gemessen = Math.max(gemessen, kronenhoehe(ab[0] + da, ab[1] + db) ?? 0);
    const benannt = arten.find((a) => a.species && [f.properties.species, f.properties.genus, f.properties['species:de']].includes(a.species));
    return eintrag(id, f.geometry.coordinates, ab, gemessen, arten, benannt, 'kartiert');
  });
  if (ableiten) {
    const [e0, n0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
    for (const [a, b, v] of kronengipfel(kronenhoehe, ableiten.bereich)) {
      if (ableiten.sperre?.(a, b) || baeume.some((t) => Math.hypot(t.ab[0] - a, t.ab[1] - b) < 5)) continue;
      const en = [Math.round((e0 + a * A[0] + b * B[0]) * 100) / 100, Math.round((n0 + a * A[1] + b * B[1]) * 100) / 100];
      baeume.push(eintrag(`dom/${a.toFixed(1)}_${b.toFixed(1)}`, en, [a, b], v, arten, null, 'abgeleitet'));
    }
  }
  return baeume.sort((x, y) => (x.id < y.id ? -1 : 1));
}

/** Distance of a point from a ring's outline (metres), the nearest point of the outline, and whether the point lies inside. */
function zumRing([x, y], ring) {
  let d = Infinity, q = null, innen = false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0;
    const p = [a[0] + dx * t, a[1] + dy * t], weg = Math.hypot(x - p[0], y - p[1]);
    if (weg < d) { d = weg; q = p; }
    if ((a[1] > y) !== (b[1] > y) && x < a[0] + ((y - a[1]) * dx) / dy) innen = !innen;
  }
  return { d, q, innen };
}

/** The smallest tree that is still a tree, the air between a crown and a wall, and how far a tree with an estimated trunk may be moved (metres). */
export const BAUMGRENZE = { kleinste: 4, luft: 0.3, ruecken: 4 };

/**
 * No tree grows into a house. A tree's picture stands upright and turns to the camera, so its crown reaches half
 * the picture's width in every direction: that must fit between the trunk and the nearest wall.
 * - A tree too wide for its place is drawn smaller (height, crown and trunk together; `gestutzt` says by how much),
 *   down to BAUMGRENZE.kleinste metres.
 * - One that does not fit even then, or whose trunk lies inside a footprint: a tree derived from the canopy survey
 *   (its trunk is only an estimate under the crown's top) is moved straight away from the wall until the smallest
 *   tree fits, at most BAUMGRENZE.ruecken metres (`gerueckt`, needs `frame` for its court metres). A mapped tree
 *   is left out: mapped trunks and footprints come from different surveys, and a tree in a wall is wrong in any case.
 * `haeuser`: the footprints' outer rings in grid metres; `seiten(art)`: width by height of a species' picture.
 */
export function haltAbstand(baeume, haeuser, seiten = () => 0.8, frame = null) {
  const kasten = haeuser.map((r) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of r) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; });
  const wand = (en, weit) => { // the nearest wall within reach
    let frei = Infinity, q = null, innen = false;
    haeuser.forEach((r, i) => {
      const [x0, y0, x1, y1] = kasten[i];
      if (en[0] < x0 - weit || en[0] > x1 + weit || en[1] < y0 - weit || en[1] > y1 + weit) return;
      const z = zumRing(en, r);
      if (z.d < frei) { frei = z.d; q = z.q; }
      innen ||= z.innen;
    });
    return { frei, q, innen };
  };
  const rund = (v, n) => Math.round(v * n) / n, aus = [];
  for (let t of baeume) {
    const s = t.art ? seiten(t.art) : (2 * t.krone) / t.hoehe, kleinste = (BAUMGRENZE.kleinste * s) / 2, weit = (t.hoehe * s) / 2 + BAUMGRENZE.ruecken + 1;
    let w = wand(t.en, weit);
    if (w.innen || w.frei - BAUMGRENZE.luft < kleinste) {
      if (t.standort !== 'abgeleitet' || !frame || !w.q) continue;
      // straight away from the wall (out of the house, if the estimate lies inside it), to where the smallest tree has room
      const ziel = kleinste + BAUMGRENZE.luft + 0.1, l = w.frei || 1e-6, v = [((t.en[0] - w.q[0]) / l) * (w.innen ? -1 : 1), ((t.en[1] - w.q[1]) / l) * (w.innen ? -1 : 1)];
      const en = [rund(w.q[0] + v[0] * ziel, 100), rund(w.q[1] + v[1] * ziel, 100)], weg = Math.hypot(en[0] - t.en[0], en[1] - t.en[1]);
      if (weg > BAUMGRENZE.ruecken) continue;
      t = { ...t, en, ab: platzmeter(frame, en).map((x) => rund(x, 100)), gerueckt: rund(weg, 10) };
      w = wand(en, weit);
      if (w.innen || w.frei - BAUMGRENZE.luft < kleinste - 0.02) continue; // another wall is in the way there
    }
    const halb = (t.hoehe * s) / 2, platz = w.frei - BAUMGRENZE.luft;
    if (halb <= platz) { aus.push(t); continue; }
    const k = platz / halb;
    aus.push({ ...t, hoehe: rund(t.hoehe * k, 10), krone: rund(t.krone * k, 10), stamm: rund(t.stamm * k, 100), gestutzt: rund(k, 100) });
  }
  return aus;
}

/** Collision: trunk plus root flare. Returns the position pushed out of every trunk it touches. */
export function ausweichen([a, b], baeume, koerper = 0.3) {
  for (const t of baeume) {
    const r = t.stamm + 0.35 + koerper, da = a - t.ab[0], db = b - t.ab[1], d = Math.hypot(da, db);
    if (d < r) { const k = d > 1e-6 ? r / d : 0; a = t.ab[0] + (d > 1e-6 ? da * k : r); b = t.ab[1] + db * k; }
  }
  return [a, b];
}

/** Is the point hidden behind this tree's canopy for a camera looking along `blick` (unit vector in court metres)? */
export function verdeckt([a, b], t, blick, neigung = KAMERA.neigung) {
  const da = a - t.ab[0], db = b - t.ab[1];
  const hinten = da * blick[0] + db * blick[1], seitlich = Math.abs(-da * blick[1] + db * blick[0]);
  return hinten > 0.3 && hinten < t.hoehe * Math.tan((neigung * Math.PI) / 180) && seitlich < t.krone;
}

/**
 * Ground shadow of a tree as an ellipse: centre offset from the trunk, half-axes along and across the light.
 * On the aerial photo the real trees' cast shadows are already in the picture, so only a contact shadow
 * under the canopy is drawn there; on a drawn ground the full cast shadow follows LICHT.
 */
export function schatten(t, frame, fotoBoden, licht = LICHT) {
  const weg = ((licht.azimut + 180) * Math.PI) / 180;            // direction the shadow falls, as a compass bearing
  const ost = Math.sin(weg), nord = Math.cos(weg);
  const richtung = [ost * frame.achse_a[0] + nord * frame.achse_a[1], ost * frame.achse_b[0] + nord * frame.achse_b[1]];
  const kraft = licht.staerke ?? 1;                                // 0 under clouds and at night, 1 in full sun
  if (fotoBoden) return { mitte: t.ab, richtung, laengs: t.krone * 0.85, quer: t.krone * 0.85, deckung: 0.2 * kraft };
  const wurf = (t.hoehe * 0.6) / Math.tan((licht.hoehe * Math.PI) / 180);
  return { mitte: [t.ab[0] + richtung[0] * wurf, t.ab[1] + richtung[1] * wurf], richtung, laengs: t.krone * 1.35, quer: t.krone, deckung: 0.32 * kraft };
}

/**
 * The two faces a tree throws its cast shadow with, for a sun at `licht`: the trunk upright and turned towards the
 * sun's bearing, the crown square to the sun's rays (so its shadow is as long as a round crown's, at any height of
 * the sun). Each face: four corners as offsets from the foot of the trunk (east, north, up, metres) and their places
 * in the sprite (0 … 1 across, 0 at the top). `seiten` is the sprite's width by height, `grenze` the share of its
 * height the crown takes (baumbilder); `konvergenz` turns the compass bearing into the grid's.
 */
export function schattenflaechen(t, { seiten, grenze }, licht = LICHT, konvergenz = 0) {
  const az = ((licht.azimut - konvergenz) * Math.PI) / 180, hoch = (Math.max(licht.hoehe, 8) * Math.PI) / 180;
  const q = [Math.cos(az), -Math.sin(az), 0], r = [-Math.sin(az) * Math.sin(hoch), -Math.cos(az) * Math.sin(hoch), Math.cos(hoch)]; // across the light; up the face that looks at the sun
  const H = t.hoehe, halb = (H * seiten) / 2, fuss = H * (1 - grenze), mitte = [0, 0, H - (H * grenze) / 2], hk = (H * grenze) / 2;
  const u0 = t.spiegeln ? 1 : 0, u1 = 1 - u0, ecke = (m, a, b, achse) => [m[0] + q[0] * a + achse[0] * b, m[1] + q[1] * a + achse[1] * b, m[2] + q[2] * a + achse[2] * b];
  return [
    { teil: 'stamm', ecken: [ecke([0, 0, 0], -halb, 0, [0, 0, 1]), ecke([0, 0, 0], halb, 0, [0, 0, 1]), ecke([0, 0, 0], halb, fuss, [0, 0, 1]), ecke([0, 0, 0], -halb, fuss, [0, 0, 1])], st: [[u0, 1], [u1, 1], [u1, grenze], [u0, grenze]] },
    { teil: 'krone', ecken: [ecke(mitte, -halb, -hk, r), ecke(mitte, halb, -hk, r), ecke(mitte, halb, hk, r), ecke(mitte, -halb, hk, r)], st: [[u0, grenze], [u1, grenze], [u1, 0], [u0, 0]] },
  ];
}

/**
 * How a crown sways: an angle in radians about the foot of the trunk, at `zeit` seconds, for a wind in m/s. Every
 * tree has its own beat and phase by its id, so a grove never moves as one. The drawn crown and the crown's cast
 * shadow use the same numbers (WIEGE in the shadow's shader), so the shadow sways with its tree.
 */
export const WIEGE = { ruhe: 0.008, jeWind: 0.0022, hoechstens: 0.05 };
export const wiegeMass = (wind = 3) => Math.min(WIEGE.hoechstens, WIEGE.ruhe + WIEGE.jeWind * Math.max(0, wind));
// (the id goes first and the purpose last: FNV-1a spreads a difference well only when more characters follow it, and neighbouring trees often differ in their id's last digit)
export const wiegeTakt = (id) => ({ takt: 0.7 + 0.6 * streuung(`${id}|takt`), phase: 2 * Math.PI * streuung(`${id}|wiege`) });
export function wiegeWinkel(id, zeit, wind = 3) { const { takt, phase } = wiegeTakt(id); return wiegeMass(wind) * (Math.sin(zeit * takt + phase) + 0.35 * Math.sin(zeit * takt * 2.3 + phase * 1.7)); }

// ------------------------------------------------------------------ drawing (browser, CesiumJS)

/** Canopy heights from the place's survey raster (red = height in 0.2 m steps; 0.5 m cells in court metres). */
export async function kronenkarte(url, a0 = -46, b0 = -41.4, zelle = 0.5) {
  try {
    const img = await ladeBild(url);
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const zelleBei = (a, b) => { const i = Math.round((a - a0) / zelle), j = Math.round((b - b0) / zelle); return i < 0 || j < 0 || i >= c.width || j >= c.height ? -1 : (j * c.width + i) * 4; };
    const krone = (a, b) => { const k = zelleBei(a, b); return k < 0 ? null : d[k + 1] > 128 ? 0 : d[k] * 0.2; }; // green = roof, not a tree
    krone.roh = (a, b) => { const k = zelleBei(a, b); return k < 0 ? 0 : d[k] * 0.2; };                          // crowns and roofs alike: whatever casts shade
    return krone;
  } catch { const leer = () => null; leer.roh = () => 0; return leer; }
}

/** The year as a tree wears it, in this order; a tree asset names its pictures of the other seasons under `jahreszeiten` (its own file is the summer). */
export const JAHR = ['winter', 'fruehling', 'sommer', 'herbst'];
const weich = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Where the trees stand in their year on day `tag` (1 … 365): 0 winter, 1 spring, 2 summer, 3 autumn, and on to 4,
 * which is winter again. Whole numbers are the four pictures; in between the tree is on its way from one to the
 * next. The dates are the environment's own (environment.js, season): leaves out from mid April, the light May
 * green gone by late June, colour from mid September, leaves down from late October.
 */
export const jahreslauf = (tag) => weich(100, 130, tag) + weich(140, 175, tag) + weich(255, 292, tag) + weich(296, 326, tag);

/**
 * The dress of one tree on day `tag`: the picture it comes from, the one it is turning into, and how far it is
 * (`anteil`, in `stufen` steps; 0: wholly `von`). Every tree is up to `streuung` days early or late by its id,
 * so a grove never turns all at once: in October some trees are still green while others are gold.
 */
export function baumstand(id, tag, stufen = 4, tage = 14) {
  const lauf = jahreslauf(tag + (streuung(`${id}|jahr`) - 0.5) * 2 * tage), k = Math.min(3, Math.floor(lauf)), schritt = Math.min(stufen - 1, Math.floor((lauf - k) * stufen + 1e-9));
  const fertig = lauf >= 4; // late November on: winter
  return fertig ? { von: 'winter', nach: 'winter', anteil: 0 } : { von: JAHR[k], nach: JAHR[(k + 1) % 4], anteil: schritt / stufen };
}
export const standName = (st) => (st.anteil ? `${st.von}>${st.nach}:${st.anteil}` : st.von);

/**
 * How freely a tree in this dress sheds its leaves, 0 … 1: a little while it colours, steadily in full colour, most
 * while it goes bare; none in winter, spring and summer.
 */
export function laubfall(st) {
  if (st.von === 'sommer' && st.nach === 'herbst') return 0.25 * st.anteil;
  if (st.von === 'herbst') return st.anteil ? 0.6 + 0.4 * st.anteil : 0.35;
  return 0;
}

/** Is this cell of a tree's picture already in its next dress at `anteil`? Leaves turn in small patches (3 x 3 sprite pixels), the same patches for every tree of a species. */
export const schonGewechselt = (x, y, anteil) => { const n = Math.sin((Math.floor(x / 3) * 12.9898 + Math.floor(y / 3) * 78.233)) * 43758.5453; return n - Math.floor(n) < anteil; };

/** Split a tree sprite into trunk and canopy pictures of the full frame: the canopy starts where the outline widens. `stand`: the dress to show (baumstand); between two seasons the two pictures are mixed patch by patch. */
export async function baumbilder(asset, base, stand = { von: 'sommer', nach: 'sommer', anteil: 0 }) {
  const datei = (zeit) => new URL(asset.jahreszeiten?.[zeit]?.file ?? asset.file, base).href;
  let img = await ladeBild(datei(stand.von));
  if (stand.anteil > 0 && datei(stand.nach) !== datei(stand.von)) {
    const ziel = await ladeBild(datei(stand.nach)), { w: bw, h: bh } = asset.frame;
    const lese = (bild) => { const c = Object.assign(document.createElement('canvas'), { width: bw, height: bh }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bild, 0, 0); return [c, g, g.getImageData(0, 0, bw, bh)]; };
    const [c, g, a] = lese(img), b = lese(ziel)[2];
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (schonGewechselt(x, y, stand.anteil)) { const i = (y * bw + x) * 4; for (let k = 0; k < 4; k++) a.data[i + k] = b.data[i + k]; }
    g.putImageData(a, 0, 0);
    img = c;
  }
  const { w, h } = asset.frame, scale = Math.max(1, Math.round(256 / h));
  const src = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const sg = src.getContext('2d', { willReadFrequently: true }); sg.drawImage(img, 0, 0);
  const d = sg.getImageData(0, 0, w, h).data;
  const breite = (y) => { let l = w, r = -1; for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { l = Math.min(l, x); r = x; } return r < 0 ? 0 : r - l + 1; };
  const fuss = [...Array(Math.max(2, Math.round(h * 0.12))).keys()].map((k) => breite(h - 3 - k)).sort((x, y) => x - y);
  const stammBreite = fuss[fuss.length >> 1] || 1;
  let grenze = Math.round(h * 0.6);                              // row where the canopy ends, counted from the top
  for (let y = h - 3; y > 0; y--) if (breite(y) > stammBreite * 2.2) { grenze = y + 1; break; }
  const teil = (y0, y1, spiegeln) => {
    const c = Object.assign(document.createElement('canvas'), { width: w * scale, height: h * scale });
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (spiegeln) { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(src, 0, y0, w, y1 - y0, 0, y0 * scale, w * scale, (y1 - y0) * scale);
    return c.toDataURL();
  };
  return { bild: img, seiten: w / h, grenze: grenze / h, krone: [teil(0, grenze, false), teil(0, grenze, true)], stamm: [teil(grenze, h, false), teil(grenze, h, true)] };
}

// A tree drawn as a face of its own, exactly where its sprite stands (offsets in eye space, like a billboard), that
// leaves a round window open around the player: every pixel of it that lies in front of the player and inside the
// circle is left out, with a rim of loose sprite pixels. So a tree between the camera and the player hides nothing
// of the player, and nothing lies over the picture like a veil.
const FENSTER_VS = `
in vec3 position3DHigh;
in vec3 position3DLow;
in vec2 st;
in vec2 ecke;      // metres from the foot of the trunk: across, up
in float batchId;
uniform float u_winkel; // the crown's sway about the foot of the trunk (wiegeWinkel)
out vec2 v_st;
out float v_tiefe;
void main() {
  vec4 p = czm_modelViewRelativeToEye * czm_computePosition();
  float w = u_winkel * step(0.5, st.y); // the top sways, the foot stands: the trunk leans along
  float c = cos(w), s = sin(w);
  p.xy += vec2(ecke.x * c - ecke.y * s, ecke.x * s + ecke.y * c);
  v_st = st;
  v_tiefe = -p.z;
  gl_Position = czm_projection * p;
}`;
const FENSTER_FS = `
in vec2 v_st;
in float v_tiefe;
uniform sampler2D u_bild;
uniform vec2 u_bildMass;
uniform vec4 u_fenster; // centre in drawing-buffer pixels (from the bottom left), radius in pixels, the player's distance from the eye in metres
void main() {
#ifdef SHADOW_MAP
  discard; // not into the shadow map: the cast-only faces throw the tree's shadow
#endif
  vec4 f = texture(u_bild, v_st);
  if (f.a < 0.5) discard;
  if (u_fenster.z > 0.0 && v_tiefe < u_fenster.w - 0.3) {
    float d = distance(gl_FragCoord.xy, u_fenster.xy) / u_fenster.z;
    if (d < 1.0) discard;
    if (d < 1.4) { float h = fract(sin(dot(floor(v_st * u_bildMass), vec2(12.9898, 78.233))) * 43758.5453); if (h > (d - 1.0) / 0.4) discard; }
  }
  out_FragColor = czm_gammaCorrect(vec4(f.rgb, 1.0));
}`;

/**
 * Does the tree stand where its crown could cover the player, seen from a camera at `kamera`? Both in court metres.
 * Generous on purpose: a crown drawn as a window face looks like its sprite wherever the window does not reach.
 */
export function vorDerFigur(punkt, kamera, t, halb = t.krone) {
  const da = kamera[0] - punkt[0], db = kamera[1] - punkt[1], D = Math.hypot(da, db) || 1, u = [da / D, db / D];
  const ta = t.ab[0] - punkt[0], tb = t.ab[1] - punkt[1], laengs = ta * u[0] + tb * u[1], quer = Math.abs(-ta * u[1] + tb * u[0]);
  return laengs > -1 && laengs < D + halb && quer < halb + 2.5;
}

/**
 * Put the grove into the scene. Returns { baeume, zeige(point) }: call zeige with the player's court
 * metres every frame and canopies between the camera and the player turn see-through.
 */
export async function pflanze({ Cesium, entities, billboards = null, scene = null, baeume, bilder, bildVon = (t) => t.art && bilder[t.art], frame, pos, fotoBoden, wirft = () => false }) {
  const zuGitter = ([a, b]) => [frame.ursprung_utm32[0] + a * frame.achse_a[0] + b * frame.achse_b[0], frame.ursprung_utm32[1] + a * frame.achse_a[1] + b * frame.achse_b[1]];
  const kronen = [], tafeln = [];
  for (const t of baeume) {
    const s = schatten(t, frame, fotoBoden), quer = [-s.richtung[1], s.richtung[0]];
    const rand = Array.from({ length: 20 }, (_, k) => { const w = (k / 20) * 2 * Math.PI, l = Math.cos(w) * s.laengs, q = Math.sin(w) * s.quer; return pos(zuGitter([s.mitte[0] + s.richtung[0] * l + quer[0] * q, s.mitte[1] + s.richtung[1] * l + quer[1] * q]), 0.12); });
    if (!wirft(t)) entities.add({ polygon: { hierarchy: rand, perPositionHeight: true, material: Cesium.Color.fromCssColorString('#10160f').withAlpha(s.deckung) } }); // a tree that casts a real shadow needs no drawn one
    const text = `Baum ${t.id} (Standort ${t.standort}${t.standort === 'abgeleitet' ? ' aus der Kronenhöhenkarte, Stamm ungefähr' : ''})\nHöhe ${t.hoehe} m (${t.hoeheQuelle}), Krone ${t.krone} m, Stamm ${t.stamm} m\nArt: ${t.art ?? 'ohne Sprite'}${t.artQuelle ? ' (' + t.artQuelle + ')' : ''}`;
    const b = bildVon(t); // its picture of the season (welt.js)
    if (b) {
      const seite = t.spiegeln ? 1 : 0, mass = { ...tafelmass(t.hoehe * b.seiten, t.hoehe), verticalOrigin: Cesium.VerticalOrigin.BOTTOM };
      if (billboards) { // trunk and crown in one collection, drawn together; the crown turns see-through by its colour
        const id = { properties: { text: { getValue: () => text } } };
        const stamm = billboards.add({ position: pos(t.en, 0), image: b.stamm[seite], ...mass, id });
        const krone = billboards.add({ position: pos(t.en, 0), image: b.krone[seite], ...mass, color: Cesium.Color.WHITE, id });
        kronen.push([t, (durch, deckung = 0.3) => { krone.color = Cesium.Color.WHITE.withAlpha(durch ? deckung : 1); scene?.requestRender(); }]);
        tafeln.push([t, krone, b, stamm]);
      } else {
        entities.add({ position: pos(t.en, 0), billboard: { image: b.stamm[seite], ...mass }, properties: { text } });
        const krone = entities.add({ position: pos(t.en, 0), billboard: { image: b.krone[seite], ...mass, color: Cesium.Color.WHITE }, properties: { text } });
        kronen.push([t, (durch) => { krone.billboard.color = Cesium.Color.WHITE.withAlpha(durch ? 0.3 : 1); }]);
      }
    } else { // no approved sprite: a plain trunk and cone of the same size, so collision, shadow and depth still hold
      entities.add({ position: pos(t.en, t.hoehe * 0.2), cylinder: { length: t.hoehe * 0.4, topRadius: t.stamm, bottomRadius: t.stamm * 1.3, material: Cesium.Color.fromCssColorString('#6b5137') }, properties: { text } });
      const krone = entities.add({ position: pos(t.en, t.hoehe * 0.68), ellipsoid: { radii: new Cesium.Cartesian3(t.krone, t.krone, t.hoehe * 0.34), material: Cesium.Color.fromCssColorString('#3f8f3a').withAlpha(0.9) }, properties: { text } });
      kronen.push([t, (durch) => { krone.ellipsoid.material = Cesium.Color.fromCssColorString('#3f8f3a').withAlpha(durch ? 0.25 : 0.9); }]);
    }
  }
  const zustand = new Map(), setzer = new Map(kronen), offen = new Map(); // offen: tree → its crown as a window face, built when first needed
  const fensterkrone = (t, b) => {
    const H = t.hoehe, halb = (H * b.seiten) / 2, u0 = t.spiegeln ? 1 : 0, u1 = 1 - u0, f = pos(t.en, 0); // the whole tree: a trunk hides the player as well
    const geometrie = new Cesium.Geometry({
      attributes: { position: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.DOUBLE, componentsPerAttribute: 3, values: new Float64Array([f.x, f.y, f.z, f.x, f.y, f.z, f.x, f.y, f.z, f.x, f.y, f.z]) }),
        st: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.FLOAT, componentsPerAttribute: 2, values: new Float32Array([u0, 0, u1, 0, u1, 1, u0, 1]) }),
        ecke: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.FLOAT, componentsPerAttribute: 2, values: new Float32Array([-halb, 0, halb, 0, halb, H, -halb, H]) }) },
      indices: new Uint16Array([0, 1, 2, 0, 2, 3]), primitiveType: Cesium.PrimitiveType.TRIANGLES, boundingSphere: new Cesium.BoundingSphere(pos(t.en, H * 0.6), H),
    });
    b.textur ??= new Cesium.Texture({ context: scene.context, source: b.bild, sampler: new Cesium.Sampler({ minificationFilter: Cesium.TextureMinificationFilter.NEAREST, magnificationFilter: Cesium.TextureMagnificationFilter.NEAREST }) });
    const erscheinung = new Cesium.Appearance({ translucent: false, closed: false, vertexShaderSource: FENSTER_VS, fragmentShaderSource: FENSTER_FS,
      renderState: { depthTest: { enabled: true }, depthMask: true, cull: { enabled: false } } });
    erscheinung.uniforms = { u_bild: b.textur, u_bildMass: new Cesium.Cartesian2(b.bild.width, b.bild.height), u_winkel: 0, u_fenster: new Cesium.Cartesian4(0, 0, 0, 0) };
    const p = scene.primitives.add(new Cesium.Primitive({ geometryInstances: new Cesium.GeometryInstance({ geometry: geometrie }), appearance: erscheinung, asynchronous: false, compressVertices: false,
      shadows: Cesium.ShadowMode.DISABLED, allowPicking: false }));
    p.show = false;
    return p;
  };
  return {
    baeume,
    /**
     * The follow view: crowns that could cover the player are drawn as faces with a round window around the player
     * (in place of their sprite, which rests meanwhile). `sicht`: { punkt, kamera } in court metres, { mitte: [x, y],
     * radius } in drawing-buffer pixels, `tiefe` the player's distance from the eye in metres; null ends it.
     */
    fenster(sicht, zeit = 0, wind = 3) {
      if (!scene) return;
      for (const [t, krone, b, stamm] of tafeln) {
        const dran = !!sicht && !!b?.bild && vorDerFigur(sicht.punkt, sicht.kamera, t, Math.max(t.krone, (t.hoehe * b.seiten) / 2));
        let p = offen.get(t);
        if (dran && !p) offen.set(t, (p = fensterkrone(t, b)));
        if (!p) continue;
        if (p.show !== dran) { p.show = dran; krone.show = !dran; stamm.show = !dran; scene.requestRender(); }
        if (dran) { const u = p.appearance.uniforms; u.u_winkel = wiegeWinkel(t.id, zeit, wind); u.u_fenster.x = sicht.mitte[0]; u.u_fenster.y = sicht.mitte[1]; u.u_fenster.z = sicht.radius; u.u_fenster.w = sicht.tiefe; }
        if (dran && zustand.get(t)) { zustand.set(t, false); setzer.get(t)(false); } // no veil over a crown that has a window
      }
    },
    /** Take the window faces out of the scene (before the grove is planted anew). */
    raeume() { for (const p of offen.values()) scene.primitives.remove(p); offen.clear(); },
    /** The crowns sway in the wind: turn each crown's picture about the foot of its trunk (wiegeWinkel). Cheap: one number per tree. */
    wiege(zeit, wind) { for (const [t, krone] of tafeln) krone.rotation = wiegeWinkel(t.id, zeit, wind); },
    /** Like zeige, for several points at once (the whole court during a match). */
    zeigeMehrere(punkte, blick, deckung = 0.3) { for (const [t, setze] of kronen) { const durch = punkte.some((p) => verdeckt(p, t, blick)); if (zustand.get(t) !== durch) { zustand.set(t, durch); setze(durch, deckung); } } },
    zeige(punkt, blick) { for (const [t, setze] of kronen) { const durch = verdeckt(punkt, t, blick); if (zustand.get(t) !== durch) { zustand.set(t, durch); setze(durch); } } },
  };
}

const WERFER_VS = `
in vec3 position3DHigh;
in vec3 position3DLow;
in vec2 st;
in vec4 wiege;   // xyz: metres a corner moves per radian the crown sways (zero for the trunk), w: the tree's phase
in float takt;   // the tree's beat
in float batchId;
uniform float u_zeit;
uniform float u_mass;
out vec2 v_st;
out float v_krone;
void main() {
  vec4 p = czm_computePosition();
  // the same sway as the drawn crown (baeume.js, wiegeWinkel)
  float winkel = u_mass * (sin(u_zeit * takt + wiege.w) + 0.35 * sin(u_zeit * takt * 2.3 + wiege.w * 1.7));
  p.xyz += wiege.xyz * winkel;
  v_st = st;
  v_krone = dot(wiege.xyz, wiege.xyz) > 0.0 ? 1.0 : 0.0;
  gl_Position = czm_modelViewProjectionRelativeToEye * p;
}`;
// Drawn into the shadow map only: CesiumJS defines SHADOW_MAP in the shader it derives for that pass; in the view
// nothing of these faces shows. (Telling the passes apart by a projection without perspective, as before, drew the
// faces black into an orthographic view: graphics B.)
// u_luecken opens gaps in the crown (clusters of 2 x 2 sprite pixels, each coming and going slowly): sun flecks
// on the ground. Only where the shadow map is fine enough to show them (a match); 0 leaves the crown whole.
const WERFER_FS = `
in vec2 v_st;
in float v_krone;
uniform sampler2D u_bild;
uniform vec2 u_bildMass;
uniform float u_zeit;
uniform float u_luecken;
void main() {
#ifndef SHADOW_MAP
  discard;
#endif
  if (texture(u_bild, v_st).a < 0.5) discard;
  if (u_luecken > 0.0 && v_krone > 0.5) {
    float h = fract(sin(dot(floor(v_st * u_bildMass * 0.5), vec2(12.9898, 78.233))) * 43758.5453);
    if (fract(h + u_zeit * 0.07) < u_luecken) discard;
  }
  out_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
}`;

/**
 * Faces that only cast shadows: every tree's sprite, turned to the sun (schattenflaechen), so the trees throw
 * their own outline on the ground, the fences and the houses, and the shadows move with the sun. One Primitive
 * per picture (a species in one dress of the year). `welche(t)` picks the trees. Returns the Primitives; the caller
 * removes them from the scene when the sun or the grove changes.
 */
export function schattenwerfer({ Cesium, scene, baeume, bilder, bildVon = (t) => t.art && bilder[t.art], frame, pos, licht = LICHT, welche = () => true }) {
  const konvergenz = frame.meridiankonvergenz_grad ?? 0, jeArt = new Map(); // one Primitive per picture: a species in one dress
  for (const t of baeume) { const b = bildVon(t); if (b?.bild && welche(t)) (jeArt.get(b) ?? jeArt.set(b, []).get(b)).push(t); }
  const aus = [];
  for (const [b, liste] of jeArt) {
    const P = [], S = [], I = [], Wg = [], Tk = [];
    const az = ((licht.azimut - konvergenz) * Math.PI) / 180, quer = [Math.cos(az), -Math.sin(az)]; // across the light: the way the crown's face sways
    for (const t of liste) {
      const { takt, phase } = wiegeTakt(t.id), fuss = pos(t.en, 0), seit = pos([t.en[0] + quer[0], t.en[1] + quer[1]], 0), q = [seit.x - fuss.x, seit.y - fuss.y, seit.z - fuss.z];
      for (const f of schattenflaechen(t, b, licht, konvergenz)) {
        const i = P.length / 3;
        f.ecken.forEach(([e, n, z], m) => {
          const c = pos([t.en[0] + e, t.en[1] + n], Math.max(0.05, z)), hebel = f.teil === 'krone' ? Math.max(0, z) : 0;
          P.push(c.x, c.y, c.z); S.push(f.st[m][0], 1 - f.st[m][1]); Wg.push(q[0] * hebel, q[1] * hebel, q[2] * hebel, phase); Tk.push(takt);
        });
        I.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
    }
    const positionen = new Float64Array(P);
    const geometrie = new Cesium.Geometry({
      attributes: { position: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.DOUBLE, componentsPerAttribute: 3, values: positionen }),
        st: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.FLOAT, componentsPerAttribute: 2, values: new Float32Array(S) }),
        wiege: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.FLOAT, componentsPerAttribute: 4, values: new Float32Array(Wg) }),
        takt: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.FLOAT, componentsPerAttribute: 1, values: new Float32Array(Tk) }) },
      indices: P.length / 3 < 65536 ? new Uint16Array(I) : new Uint32Array(I), primitiveType: Cesium.PrimitiveType.TRIANGLES, boundingSphere: Cesium.BoundingSphere.fromVertices(positionen),
    });
    // the species' picture, pixel for pixel; kept on the picture record, so a new sun does not load it again
    b.textur ??= new Cesium.Texture({ context: scene.context, source: b.bild, sampler: new Cesium.Sampler({ minificationFilter: Cesium.TextureMinificationFilter.NEAREST, magnificationFilter: Cesium.TextureMagnificationFilter.NEAREST }) });
    const erscheinung = new Cesium.Appearance({ translucent: true, closed: false, vertexShaderSource: WERFER_VS, fragmentShaderSource: WERFER_FS,
      renderState: { depthTest: { enabled: true }, depthMask: false, cull: { enabled: false } } });
    erscheinung.uniforms = { u_bild: b.textur, u_bildMass: new Cesium.Cartesian2(b.bild.width, b.bild.height), u_zeit: 0, u_mass: 0, u_luecken: 0 };
    aus.push(scene.primitives.add(new Cesium.Primitive({ geometryInstances: new Cesium.GeometryInstance({ geometry: geometrie }), appearance: erscheinung, asynchronous: false, compressVertices: false,
      shadows: Cesium.ShadowMode.CAST_ONLY, allowPicking: false })));
  }
  return aus;
}

/** Colours of a fallen leaf, and how leaves fall: metres a second down, how far the wind carries them, how long one lies before it is gone. */
export const LAUB = { farben: ['#e8b530', '#f0cf4a', '#d9772b', '#b8561f', '#8f5a2a'], anzahl: 80, sinken: [0.7, 1.4], treiben: 0.4, flattern: 0.6, liegen: [2, 5], groesse: 0.4, umkreis: 42, herein: 0.3 };

/**
 * Falling leaves: a fixed handful of small leaf sprites that come loose in the crowns of the trees that are shedding
 * (laubfall), sink, flutter and drift with the wind, lie on the ground for a moment and start again elsewhere. Only
 * round the place that is looked at (`mitte`, grid metres), so a few leaves are enough to fill the view; some of
 * them (LAUB.herein) are blown in from upwind, so leaves cross the open court too. Drawn larger than life (LAUB.groesse),
 * like everything on the stage.
 * Returns { setze(baeume with .faellt), takt(dt, wind m/s, windrichtung in grid as [e, n], mitte), zeige(an) }.
 */
export function laubtreiben({ Cesium, scene, pos }) {
  const blatt = (farbe, form) => { // a leaf of 4 x 4 pixels, enlarged with hard edges
    const c = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), g = c.getContext('2d');
    g.fillStyle = farbe;
    for (const [x, y] of form) g.fillRect(x * 4, y * 4, 4, 4);
    return c.toDataURL();
  };
  const formen = [[[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [2, 3]], [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2], [3, 3]]];
  const bilder = LAUB.farben.flatMap((f) => formen.map((form) => blatt(f, form)));
  const tafeln = scene.primitives.add(new Cesium.BillboardCollection({ scene }));
  tafeln.show = false;
  const zwischen = ([a, b]) => a + Math.random() * (b - a);
  let spender = [], summe = 0;
  const blaetter = Array.from({ length: LAUB.anzahl }, (_, i) => ({ tafel: tafeln.add({ position: pos([0, 0], -50), image: bilder[i % bilder.length], ...tafelmass(LAUB.groesse, LAUB.groesse), show: false }), an: false, e: 0, n: 0, z: 0, v: 1, phase: Math.random() * 6.28, ruhe: 0, warte: Math.random() * 6 }));
  const loese = (b, mitte, richtung) => { // a new leaf comes loose in a shedding crown near the place looked at
    const nah = spender.filter((t) => Math.hypot(t.en[0] - mitte[0], t.en[1] - mitte[1]) < LAUB.umkreis);
    const gewicht = nah.reduce((x, t) => x + t.faellt, 0);
    if (!gewicht) { b.an = false; b.tafel.show = false; b.warte = 1 + Math.random() * 3; return; }
    let r = Math.random() * gewicht, t = nah[0];
    for (const k of nah) { r -= k.faellt; if (r <= 0) { t = k; break; } }
    const w = Math.random() * 6.28, weit = Math.sqrt(Math.random()) * t.krone * 0.9;
    Object.assign(b, { an: true, e: t.en[0] + Math.cos(w) * weit, n: t.en[1] + Math.sin(w) * weit, z: t.hoehe * (0.45 + 0.45 * Math.random()), v: zwischen(LAUB.sinken), ruhe: zwischen(LAUB.liegen), staerke: gewicht });
    if (Math.random() < LAUB.herein) { // blown in: it starts upwind of a spot near the middle, already in the air
      const r = Math.sqrt(Math.random()) * 13, a = Math.random() * 6.28;
      b.e = mitte[0] + Math.cos(a) * r - richtung[0] * 7; b.n = mitte[1] + Math.sin(a) * r - richtung[1] * 7; b.z = 3.5 + Math.random() * 4;
    }
    b.tafel.show = true;
  };
  return {
    /** The trees that shed now: each with `faellt` (laubfall of its dress). */
    setze(baeume) { spender = baeume.filter((t) => t.faellt > 0); summe = spender.reduce((x, t) => x + t.faellt, 0); if (!summe) for (const b of blaetter) { b.an = false; b.tafel.show = false; } },
    get faellt() { return summe > 0; },
    zeige(an) { tafeln.show = an && summe > 0; },
    takt(dt, wind, richtung, mitte) {
      if (!tafeln.show || !(dt > 0)) return;
      const d = Math.min(dt, 0.2), zug = wind * LAUB.treiben;
      for (const b of blaetter) {
        if (!b.an) { b.warte -= d; if (b.warte <= 0) loese(b, mitte, richtung); continue; }
        if (b.z > 0.06) {
          b.phase += d * 3.1;
          const quer = Math.sin(b.phase) * LAUB.flattern;
          b.e += (richtung[0] * zug - richtung[1] * quer) * d; b.n += (richtung[1] * zug + richtung[0] * quer) * d;
          b.z = Math.max(0.06, b.z - b.v * (0.75 + 0.25 * Math.cos(b.phase * 2)) * d);
          b.tafel.rotation = Math.sin(b.phase) * 0.9;
        } else if ((b.ruhe -= d) <= 0) { b.an = false; b.tafel.show = false; b.warte = Math.random() * 2.5 / Math.max(0.2, Math.min(1, (b.staerke ?? 1) / 4)); continue; }
        b.tafel.position = pos([b.e, b.n], b.z);
      }
    },
  };
}
