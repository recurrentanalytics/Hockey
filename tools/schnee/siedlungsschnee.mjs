#!/usr/bin/env node
// Die graue, verschneite Deutschland-Decke des Anflugs (docs/bibel/ENTSCHEIDUNGEN.md, E1, 30.11. abends): Nur dieses
// Land ist fahl und grau und ganz verschneit, der Rest der Welt ist der normale Globus; das soll unnatürlich wirken.
// Ein Bild über Deutschland und rund 300 km drumherum: die Farbe ein kühles Schneegrau, in den Städten heller (nach den
// Nachtlichtern der Erde, NASA Black Marble 2016, aus NASA EOSDIS GIBS), die Deckung im Alpha: innerhalb der Grenze ganz,
// jenseits verblassend über rund 40 km (über Land und Meer: an der Küste wie Eis), die Städte der Nachbarn behalten bis
// rund 200 km ein wenig Schnee (schnee3.js, abstrahlen; 30.11.: keine harte Kante).
// Die Grenze: assets/intro/deutschland.json (Natural Earth 1:50m, gemeinfrei), dieselbe wie die gelbe Linie im Anflug.
// Ergebnis: assets/welt/schnee/deutschland.png und schnee.json.
//
//   node tools/schnee/siedlungsschnee.mjs [--cache <ordner>]
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from '../assets/png.mjs';
import { kachelGrad, kachelnFuer, LAND, landDecke, innen } from '../../src/drei/schnee3.js';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const CACHE = arg('cache', join(tmpdir(), 'boni-blackmarble')); mkdirSync(CACHE, { recursive: true });
const LICHT = (z, y, x) => `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_Black_Marble/default/2016-01-01/500m/${z}/${y}/${x}.png`;

async function kachel(z, y, x) {
  const f = join(CACHE, `licht_${z}_${y}_${x}.png`);
  if (!existsSync(f)) { const r = await fetch(LICHT(z, y, x)); if (!r.ok) throw new Error(`${LICHT(z, y, x)}: ${r.status}`); writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  return decodePng(readFileSync(f));
}

/** The night lights over `gebiet` [w, s, e, n] at level z: per output pixel W × H, how lit (0 … 1, yellowness, the brightest light weighted). */
async function lichter(z, [w, s, e, n], W, H) {
  const g = kachelGrad(z), px = 512 / g, summe = new Float64Array(W * H), zahl = new Float64Array(W * H), spitze = new Float32Array(W * H);
  for (const [x, y] of kachelnFuer(z, [w, s, e, n])) {
    const t = await kachel(z, y, x);
    for (let j = 0; j < t.height; j++) {
      const lat = 90 - y * g - (j + 0.5) / px; if (lat < s || lat >= n) continue;
      const oy = Math.floor(((n - lat) / (n - s)) * H);
      for (let i = 0; i < t.width; i++) {
        const lon = x * g - 180 + (i + 0.5) / px; if (lon < w || lon >= e) continue;
        const ox = Math.floor(((lon - w) / (e - w)) * W), k = (j * t.width + i) * 4;
        const b = Math.max(0, (t.data[k] + t.data[k + 1]) / 2 - t.data[k + 2]) / 255 || 0; // (yellow lights on a dark blue earth)
        summe[oy * W + ox] += b; zahl[oy * W + ox] += 1; spitze[oy * W + ox] = Math.max(spitze[oy * W + ox], b);
      }
    }
    process.stdout.write('.');
  }
  return Float32Array.from(summe, (v, i) => (zahl[i] ? 0.6 * spitze[i] + 0.4 * Math.min(1, (3 * v) / zahl[i]) : 0));
}

const de = JSON.parse(readFileSync(join(WURZEL, 'assets/intro/deutschland.json'), 'utf8'));
const [w, s, e, n] = LAND.gebiet, W = Math.round((e - w) / LAND.grad), H = Math.round((n - s) / LAND.grad);
const hell = await lichter(6, LAND.gebiet, W, H), maske = innen(de.rings, LAND.gebiet, W, H);
const { farbe, deckung } = landDecke(hell, maske, W, H);
const rgba = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) rgba[i * 4 + k] = Math.round(farbe[i * 3 + k] * 255); rgba[i * 4 + 3] = Math.round(deckung[i] * 255); }
mkdirSync(join(WURZEL, 'assets/welt/schnee'), { recursive: true });
writeFileSync(join(WURZEL, 'assets/welt/schnee/deutschland.png'), encodePng(W, H, rgba));
for (const alt of ['welt.png', 'europa.png']) rmSync(join(WURZEL, 'assets/welt/schnee', alt), { force: true }); // (the snow over the world and Europe: no more, 30.11.)
writeFileSync(join(WURZEL, 'assets/welt/schnee/schnee.json'), JSON.stringify({
  quelle: 'Grenze: Natural Earth 1:50m (gemeinfrei); Nachtlichter: NASA Earth Observatory / NOAA NCEI, Black Marble 2016 (VIIRS), über NASA EOSDIS GIBS',
  hinweis: 'Deutschland grau und verschneit, jenseits der Grenze verblassend, die Städte der Nachbarn ein wenig länger (tools/schnee/siedlungsschnee.mjs): die Farbe im Bild, die Deckung im Alpha. Gebiet [w, s, e, n] in Grad.',
  deutschland: { datei: 'deutschland.png', gebiet: LAND.gebiet, W, H },
}, null, 1) + '\n');
console.log(`\ndeutschland.png: ${W} × ${H}`);
