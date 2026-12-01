// Builds the match figures from the ordered animation sheets (SpriteCook, see docs/art/prompts/hockey.md):
//
//   node tools/assets/hockeyfiguren.mjs <folder with the raw sheets> [--eintragen]
//
// It picks the frames the match needs (one per pose), sets every frame on the same ground line in cells of one
// size, brings the sheets' slightly different palettes to one, and gives every part of the kit its own colours so
// the game can dress a team by swapping colours (helmet and jersey are the same green as drawn: the helmet's
// pixels get a blue value one higher, which nobody sees and the game can tell apart). It writes
// assets/characters/hockey/{feld,torwart}.png and prints the manifest fields (frames, teile, posen) as JSON; with
// --eintragen it writes them into assets/manifest.json (a changed picture loses its approval).
//
// The raw sheets are not in the repository (art/candidates/ is local): the tool documents how the strips came to
// be and rebuilds them when a pose is ordered again.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from './png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const fern = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

/** The skater: which sheet and frame stands for which pose of the match (src/world/skater.js → pose()). */
export const FELD = {
  zelle: 48,
  fuss: 22,                         // the column between the skates: the figure's place on the court
  leit: 'lauf',                     // its palette is the one all sheets are brought to
  bilder: [
    ['lauf', 0], ['lauf', 1], ['lauf', 2], ['lauf', 3], ['lauf', 4], ['lauf', 5], ['lauf', 6], ['lauf', 7],
    ['steh', 0], ['steh', 3], ['gebeugt', 1], ['gebeugt', 3], ['gebeugt', 6], ['stopp', 3],
    ['schuss2', 3], ['schuss2', 6], ['schuss2', 7], ['ausfall', 3],
    ['sturz', 2], ['sturz', 5], ['sturz', 7], ['jubel', 3], ['jubel', 4], ['traurig', 5],
    // Stufe H (2026-12-01): the body skates backwards and sideways, crosses over, shoots slap shots and backhands, dekes
    ['rueckwaerts', 0], ['rueckwaerts', 1], ['rueckwaerts', 2], ['rueckwaerts', 3], ['rueckwaerts', 4], ['rueckwaerts', 5], ['rueckwaerts', 6], ['rueckwaerts', 7],
    ['seitlich', 0], ['seitlich', 1], ['seitlich', 2], ['seitlich', 3], ['seitlich', 4], ['seitlich', 5], ['seitlich', 6], ['seitlich', 7],
    ['uebersetzen', 2], ['uebersetzen', 3], ['uebersetzen', 4], ['uebersetzen', 5],
    ['schlagschuss', 2], ['schlagschuss', 3], ['schlagschuss', 5], ['schlagschuss', 7],
    ['rueckhand', 3], ['rueckhand', 6],
    ['taeuschen', 3], ['taeuschen', 4], ['taeuschen', 5], ['taeuschen', 6],
  ],
  posen: {
    stride: [0, 1, 2, 3, 4, 5, 6, 7], sprint: [0, 1, 2, 3, 4, 5, 6, 7], cross: [40, 41, 42, 43],
    back: [24, 25, 26, 27, 28, 29, 30, 31], side: [32, 33, 34, 35, 36, 37, 38, 39],
    slapA: 44, slapB: 45, slapHit: 46, slapOut: 47, backhandIn: 48, backhand: 49, deke: [50, 51, 52, 53],
    glide: 8, idleA: 8, idleB: 9, ready: 9, draw: 10, rise: 10, tiredA: 11, tiredB: 12, stop: 13,
    windup: 14, passOut: 15, release: 16, lunge: 17, stumble: 18, sprawl: 19, kneel: 20,
    cheerA: 21, cheerB: 22, sad: 23,
  },
  liegt: [19],                      // drawn as it is: the match must not turn it onto its side
  handVorn: [21, 22],
  // parts by colour of the lead palette; greens and mid browns are split by where they sit (head or body)
  gruen: ['#2e5135', '#203d2a', '#4f7a52', '#3d6441'],
  braun: ['#75482d', '#593421', '#8c5633'],
  haut: ['#eeb67f', '#d78b58'],
  teile: {
    trikot: ['#2e5135', '#203d2a', '#4f7a52', '#3d6441'],
    streifen: ['#e3d7a0'],
    saum: ['#cd7832'],
    hose: ['#3e2f24', '#25170d', '#8c5633', '#75482d', '#593421'],
    handschuh: ['#35372a'],
    haut: ['#eeb67f', '#d78b58'],
  },
  handschuh: '#35372a',
  umriss: '#270c03',
};

/** The goalie: no part needs splitting by place (pad bands and jersey both take the team's colour). */
export const TORWART = {
  zelle: 48,
  fuss: 21,
  leit: 'tw-steh',
  // the face behind the cage has pixels in the stripe's orange: away from the jersey they are skin
  nurAmTrikot: { farbe: '#cc7830', sonst: '#bc7a4c', nahe: ['#2c4e34', '#1f3d2b', '#e4d699'] },
  bilder: [
    ['tw-steh', 0], ['tw-steh', 2], ['tw-seit', 2], ['tw-seit', 5],
    ['tw-butterfly', 4], ['tw-fang', 3], ['tw-stock', 5], ['tw-decken', 6],
  ],
  posen: { stance: 0, breathe: 1, shuffleA: 2, shuffleB: 3, butterfly: 4, glove: 5, blocker: 6, cover: 7 },
  liegt: [],
  gruen: [], braun: [], haut: ['#e8ab77', '#bc7a4c', '#a8907d'],
  teile: {
    trikot: ['#2c4e34', '#1f3d2b', '#355f3d', '#323e1c'],
    streifen: ['#e4d699'],
    saum: ['#cc7830'],
    haut: ['#e8ab77', '#bc7a4c', '#a8907d'],
    haar: ['#522f1e'],
  },
  handschuh: null,
  // the blocker (the hand that holds the goalie stick): of the white patches the highest one that is not the mask
  // (the mask is the largest); the leg pads lie below it
  stockhand: { hell: 180, mindestens: 12 },
  umriss: '#270c03',
};

function ladeBogen(ordner, name) {
  const im = decodePng(fs.readFileSync(path.join(ordner, `${name}.sheet`)));
  return { ...im, seite: im.height, anzahl: im.width / im.height };
}

/** One frame of a sheet as a cell: centred, standing on the cell's lowest row. */
function zelleAus(bogen, nr, zelle) {
  const s = bogen.seite, aus = new Uint8ClampedArray(zelle * zelle * 4), dx = (zelle - s) >> 1, dy = zelle - s;
  if (dx < 0) throw new Error(`frame of ${s} px does not fit a cell of ${zelle} px`);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i = (y * bogen.width + nr * s + x) * 4, j = ((y + dy) * zelle + x + dx) * 4;
    if (bogen.data[i + 3] < 128) continue;
    aus[j] = bogen.data[i]; aus[j + 1] = bogen.data[i + 1]; aus[j + 2] = bogen.data[i + 2]; aus[j + 3] = 255;
  }
  return aus;
}

/** Connected parts of the pixels `passt(i)` accepts (8 neighbours): lists of pixel indices, largest first. */
function inseln(n, passt, acht = true) {
  const gesehen = new Uint8Array(n * n), aus = [];
  for (let start = 0; start < n * n; start++) {
    if (gesehen[start] || !passt(start)) continue;
    const insel = [], stapel = [start]; gesehen[start] = 1;
    while (stapel.length) {
      const p = stapel.pop(); insel.push(p);
      const x = p % n, y = (p - x) / n;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || (!acht && dx && dy)) continue;
        const u = x + dx, v = y + dy, q = v * n + u;
        if (u < 0 || v < 0 || u >= n || v >= n || gesehen[q] || !passt(q)) continue;
        gesehen[q] = 1; stapel.push(q);
      }
    }
    aus.push(insel);
  }
  return aus.sort((a, b) => b.length - a.length);
}

/** Build one figure: { png, breite, hoehe, eintrag } */
export function baue(ordner, F) {
  const Z = F.zelle, boegen = new Map(), hole = (name) => boegen.get(name) ?? boegen.set(name, ladeBogen(ordner, name)).get(name);
  // the lead palette: every colour of the lead sheet
  const leit = hole(F.leit), palette = [];
  for (let i = 0; i < leit.data.length; i += 4) if (leit.data[i + 3] >= 128) { const k = hex(leit.data[i], leit.data[i + 1], leit.data[i + 2]); if (!palette.includes(k)) palette.push(k); }
  const fremd = new Map();
  const naechste = (r, g, b) => {
    const k = hex(r, g, b);
    if (palette.includes(k)) return k;
    if (fremd.has(k)) return fremd.get(k);
    let best = null, weg = 1e9;
    for (const p of palette) { const d = fern(rgb(p), [r, g, b]); if (d < weg) { weg = d; best = p; } }
    if (weg > 60) { palette.push(k); best = k; }       // a colour of its own (an open mouth), kept as drawn
    fremd.set(k, best);
    return best;
  };
  const N = F.bilder.length, bild = new Uint8ClampedArray(Z * N * Z * 4), daten = [];
  const istGruen = new Set(F.gruen), istBraun = new Set(F.braun), istHaut = new Set(F.haut);
  const plus = (k) => { const [r, g, b] = rgb(k); return hex(r, g, Math.min(255, b + 1)); };
  F.bilder.forEach(([name, nr], f) => {
    const z = zelleAus(hole(name), nr, Z);
    // loose specks the background removal left behind
    const teile = inseln(Z, (p) => z[p * 4 + 3] > 0);
    for (const insel of teile.slice(1)) for (const p of insel) z[p * 4 + 3] = 0;
    const farbe = Array(Z * Z).fill(null);
    for (let p = 0; p < Z * Z; p++) if (z[p * 4 + 3]) farbe[p] = naechste(z[p * 4], z[p * 4 + 1], z[p * 4 + 2]);
    if (F.nurAmTrikot) {
      const { farbe: von, sonst, nahe } = F.nurAmTrikot, nah = new Set(nahe);
      for (let p = 0; p < Z * Z; p++) {
        if (farbe[p] !== von) continue;
        const x = p % Z, y = (p - x) / Z;
        let beim = false;
        for (let dy = -2; dy <= 2 && !beim; dy++) for (let dx = -2; dx <= 2; dx++) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < Z && v < Z && nah.has(farbe[v * Z + u])) { beim = true; break; } }
        if (!beim) farbe[p] = sonst;
      }
    }
    // the head: the green part with the most light greens is the helmet; from it through skin, hair and
    // stray greens (ear piece) to everything an outline does not cut off
    const kopf = new Uint8Array(Z * Z);
    if (F.gruen.length) {
      const hell = new Set(F.gruen.slice(2));
      const gruene = inseln(Z, (p) => istGruen.has(farbe[p]), false);
      const helm = gruene.map((g) => [g, g.filter((p) => hell.has(farbe[p])).length]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? [];
      for (const p of helm) kopf[p] = 1;
      const rand = [...helm];
      while (rand.length) {
        const p = rand.pop(), x = p % Z, y = (p - x) / Z;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const u = x + dx, v = y + dy, q = v * Z + u;
          if (u < 0 || v < 0 || u >= Z || v >= Z || kopf[q] || !farbe[q]) continue;
          if (istHaut.has(farbe[q]) || istBraun.has(farbe[q]) || (istGruen.has(farbe[q]) && !(dx && dy))) { kopf[q] = 1; rand.push(q); }
        }
      }
    }
    // eyes: outline pixels with skin on both sides, inside the head
    const augen = [];
    for (let p = 0; p < Z * Z; p++) {
      if (farbe[p] !== F.umriss || !F.gruen.length) continue;
      const x = p % Z;
      if (x < 1 || x >= Z - 1) continue;
      if (istHaut.has(farbe[p - 1]) && istHaut.has(farbe[p + 1]) && kopf[p - 1] && kopf[p + 1]) augen.push([x, (p - x) / Z]);
    }
    // the hand: middle of the largest glove patch outside the head (the stick is drawn from there)
    let hand = null;
    if (F.handschuh) {
      const alle = inseln(Z, (p) => farbe[p] === F.handschuh && !kopf[p]), mitteX = (g) => g.reduce((s, p) => s + (p % Z), 0) / g.length;
      // arms up (cheering): always the glove on the same side, or the stick would jump from hand to hand
      const g = F.handVorn?.includes(f) ? alle.filter((x) => x.length >= 4).sort((a, b) => mitteX(b) - mitteX(a))[0] : alle[0];
      if (g) hand = [Math.round(g.reduce((s, p) => s + (p % Z), 0) / g.length), Math.round(g.reduce((s, p) => s + Math.floor(p / Z), 0) / g.length)];
    }
    let kelle = null;
    if (F.stockhand) {
      const weiss = (p) => !!farbe[p] && rgb(farbe[p]).every((v) => v > F.stockhand.hell), obersteZeile = (g) => Math.min(...g.map((p) => Math.floor(p / Z)));
      const g = inseln(Z, weiss).slice(1).filter((x) => x.length >= F.stockhand.mindestens).sort((a, b) => obersteZeile(a) - obersteZeile(b))[0];
      if (g) kelle = [Math.round(g.reduce((s, p) => s + (p % Z), 0) / g.length), Math.round(g.reduce((s, p) => s + Math.floor(p / Z), 0) / g.length)];
    }
    let oben = Z, kx0 = Z, kx1 = 0, ky1 = 0, hx0 = Z, hx1 = 0, hy0 = Z, hy1 = 0;
    for (let p = 0; p < Z * Z; p++) {
      if (!farbe[p]) continue;
      const x = p % Z, y = (p - x) / Z;
      oben = Math.min(oben, y);
      if (kopf[p]) { kx0 = Math.min(kx0, x); kx1 = Math.max(kx1, x); ky1 = Math.max(ky1, y); }
      if (kopf[p] && istHaut.has(farbe[p])) { hx0 = Math.min(hx0, x); hx1 = Math.max(hx1, x); hy0 = Math.min(hy0, y); hy1 = Math.max(hy1, y); }
      let k = farbe[p];
      if (kopf[p] && (istGruen.has(k) || istBraun.has(k))) k = plus(k);
      const [r, g, b] = rgb(k), j = ((p - x) / Z * Z * N + f * Z + x) * 4;
      bild[j] = r; bild[j + 1] = g; bild[j + 2] = b; bild[j + 3] = 255;
    }
    const d = { oben };
    if (hand) d.hand = hand;
    if (kelle) d.kelle = kelle;
    if (augen.length) d.augen = augen;
    if (hx1 >= hx0) d.gesicht = [hx0, hy0, hx1, hy1];
    if (kx1 >= kx0) d.kopf = [kx0, kx1, ky1];
    daten.push(d);
  });
  const imBild = new Set();
  for (let i = 0; i < bild.length; i += 4) if (bild[i + 3]) imBild.add(hex(bild[i], bild[i + 1], bild[i + 2]));
  const teile = {};
  for (const [name, farben] of Object.entries(F.teile)) teile[name] = farben.filter((k) => imBild.has(k));
  if (F.gruen.length) {
    teile.helm = F.gruen.map(plus).filter((k) => imBild.has(k));
    teile.haar = F.braun.map(plus).filter((k) => imBild.has(k));
  }
  const fremde = [...fremd].filter(([von, zu]) => von === zu).map(([von]) => von);
  return { png: encodePng(Z * N, Z, bild), breite: Z * N, hoehe: Z, farben: imBild.size, fremde,
    eintrag: { frame: { w: Z, h: Z }, frames: N, anchor: { x: F.fuss ?? Z >> 1, y: Z - 1 }, teile, posen: F.posen, liegt: F.liegt, bilder: daten } };
}

/** Where the sheets came from (SpriteCook asset ids), for the manifest's "source". */
const QUELLE = {
  feld: { asset_id: '7e62f7ea-d52d-43ae-ad81-35aae1033c81', model: 'pixel-engine-v1.5', still_model: 'gemini-nano-banana-2.1', prompt: 'docs/art/prompts/hockey.md', vorlage: '94403fa4-3412-479a-a5c2-6c92171fa2de',
    boegen: { lauf: 'ef37f24a-37dc-457d-9414-3aa7486a566a', steh: '9a6029ec-afbb-4971-b40e-30342c4d9879', gebeugt: '5e2f1e2a-831c-4461-b477-b6f8ef0ab777', stopp: 'd9115996-5805-4aa3-9a07-a70fa1712383', schuss2: '0524169d-544d-48c7-abf1-c8f83cdea92d', ausfall: '0c43c0a2-29f6-49b5-8056-81f985836235', sturz: '769035c4-7947-4b26-850d-83e808994ac6', jubel: '598b8b10-c4b2-472f-933b-609a9d71266b', traurig: '12b524bd-8ce2-486f-8eee-2d69bb45da37',
      rueckwaerts: 'bb8af643-2ca5-4dff-83df-917861babd12', seitlich: '88a7146c-4404-47b5-9ec7-9c23ebadb25e', uebersetzen: '9f6088e3-02fc-4bf0-8ee8-c94e6fb92b05', schlagschuss: '9b6e99ee-2e30-4847-a290-150a028db2f3', rueckhand: '24738638-6b0c-4f52-8493-ea31994f2c6f', taeuschen: '4973fce5-8aa9-4897-ad75-556df1b6912f' } },
  torwart: { asset_id: 'a537ddc9-1888-49e3-b16d-24c480c55692', model: 'pixel-engine-v1.5', still_model: 'gemini-nano-banana-2.1', prompt: 'docs/art/prompts/hockey.md', vorlage: '7e62f7ea-d52d-43ae-ad81-35aae1033c81',
    boegen: { 'tw-steh': '8a23b26c-c35d-4d1b-b844-692424f2e178', 'tw-seit': '996a10f2-bf85-42cb-bafe-ea4a2337fd0a', 'tw-butterfly': 'e7e002e5-080a-45f5-bb7b-ad7e3772e64a', 'tw-fang': '72856010-cd74-48a2-8457-1114cd938dd4', 'tw-stock': '11cd9b20-4009-4c11-b9fb-3ab51cbc1643', 'tw-decken': '5bd70309-744f-4363-8d1b-35e0e69153d5' } },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ordner = process.argv[2], eintragen = process.argv.includes('--eintragen');
  if (!ordner) { console.error('usage: hockeyfiguren.mjs <folder with the raw sheets> [--eintragen]'); process.exit(2); }
  const crypto = await import('node:crypto');
  const datei = path.join(ROOT, 'assets/manifest.json'), manifest = JSON.parse(fs.readFileSync(datei, 'utf8')), aus = {};
  for (const [name, F] of [['feld', FELD], ['torwart', TORWART]]) {
    const b = baue(ordner, F), file = `characters/hockey/${name}.png`, ziel = path.join(ROOT, 'assets', file), id = `character.hockey.${name}`;
    fs.mkdirSync(path.dirname(ziel), { recursive: true });
    fs.writeFileSync(ziel, b.png);
    console.error(`${name}: ${b.breite}x${b.hoehe}, ${b.farben} colours` + (b.fremde.length ? `, kept as drawn: ${b.fremde.join(' ')}` : ''));
    aus[name] = b.eintrag;
    if (!eintragen) continue;
    const alt = manifest.assets.find((a) => a.id === id), sha12 = crypto.createHash('sha256').update(b.png).digest('hex').slice(0, 12);
    const neu = { id, kind: 'character', file, ...b.eintrag, density: 2, grounded: false, source: QUELLE[name], sha12 };
    if (alt?.approved && alt.sha12 === sha12) neu.approved = alt.approved;   // a changed picture needs the owner's yes again
    if (alt) manifest.assets[manifest.assets.indexOf(alt)] = neu; else manifest.assets.push(neu);
  }
  if (eintragen) fs.writeFileSync(datei, JSON.stringify(manifest, null, 2) + '\n');
  else console.log(JSON.stringify(aus));
}
