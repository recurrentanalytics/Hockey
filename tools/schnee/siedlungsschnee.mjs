#!/usr/bin/env node
// Die Schneekarte des Anflugs, vorab gebacken (docs/bibel/ENTSCHEIDUNGEN.md, E1: die Welt der Großen ist weiß): Wo
// Menschen leben, liegt viel Schnee, je mehr Natur, desto weniger, in weichen Übergängen; das darf unnatürlich aussehen.
// Grundlage sind die Nachtlichter der Erde (NASA Black Marble 2016, VIIRS, frei nutzbar; aus NASA EOSDIS GIBS). Zwei
// Bilder wie die beiden Hüllen in src/drei/schnee3.js: die ganze Welt grob, Europa fein. Ergebnis in assets/welt/schnee/:
// welt.png, europa.png (weiß, die Deckung im Alpha) und schnee.json (Gebiete, Quelle). Im Browser wird nichts mehr geladen
// (die Live-Schneekarte scheiterte an CORS).
//
//   node tools/schnee/siedlungsschnee.mjs [--cache <ordner>]
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from '../assets/png.mjs';
import { kachelGrad, kachelnFuer, SIEDLUNG, deckung } from '../../src/drei/schnee3.js';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const CACHE = arg('cache', join(tmpdir(), 'boni-blackmarble')); mkdirSync(CACHE, { recursive: true });
const EBENEN = {
  licht: (z, y, x) => `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_Black_Marble/default/2016-01-01/500m/${z}/${y}/${x}.png`,
  land: (z, y, x) => `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/OSM_Land_Mask/default/2016-01-01/250m/${z}/${y}/${x}.png`, // (land opaque, water clear; © OpenStreetMap contributors)
};

async function kachel(z, y, x, ebene = 'licht') {
  const f = join(CACHE, `${ebene}_${z}_${y}_${x}.png`), url = EBENEN[ebene](z, y, x);
  if (!existsSync(f)) {
    const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  return decodePng(readFileSync(f));
}

/**
 * A layer over `gebiet` [w, s, e, n] at level z, W × H output pixels: the night lights (`licht`: their brightness 0 … 1)
 * or the land (`land`: its share 0 … 1).
 */
async function ebene(z, gebiet, W, H, art = 'licht') {
  const [w, s, e, n] = gebiet, g = kachelGrad(z), px = 512 / g, summe = new Float64Array(W * H), zahl = new Float64Array(W * H), spitze = new Float32Array(W * H);
  for (const [x, y] of kachelnFuer(z, gebiet)) {
    const t = await kachel(z, y, x, art);
    for (let j = 0; j < t.height; j++) {
      const lat = 90 - y * g - (j + 0.5) / px; if (lat < s || lat >= n) continue;
      const oy = Math.floor(((n - lat) / (n - s)) * H);
      for (let i = 0; i < t.width; i++) {
        const lon = x * g - 180 + (i + 0.5) / px; if (lon < w || lon >= e) continue;
        const ox = Math.floor(((lon - w) / (e - w)) * W), k = (j * t.width + i) * 4;
        const b = art === 'land' ? t.data[k + 3] / 255 : Math.max(0, (t.data[k] + t.data[k + 1]) / 2 - t.data[k + 2]) / 255 || 0; // (the lights are yellow on a dark blue earth: yellowness, so snowy mountains and deserts count little)
        summe[oy * W + ox] += b; zahl[oy * W + ox] += 1; spitze[oy * W + ox] = Math.max(spitze[oy * W + ox], b);
      }
    }
    process.stdout.write('.');
  }
  // (lights are points: what a pixel shows is between its brightest light and how lit it is on the whole)
  if (art === 'land') return Float32Array.from(summe, (v, i) => (zahl[i] ? v / zahl[i] : 0));
  return Float32Array.from(summe, (v, i) => (zahl[i] && Number.isFinite(v) ? 0.6 * spitze[i] + 0.4 * Math.min(1, (3 * v) / zahl[i]) : 0));
}

async function backe(name, { z, gebiet, W, H, weite, verstaerkung = 1 }) {
  const hell = (await ebene(z, gebiet, W, H)).map((b) => Math.min(1, b * verstaerkung)), land = await ebene(z, gebiet, W, H, 'land');
  const d = deckung(hell, W, H, { ...SIEDLUNG, weite, land });
  const rgba = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { rgba[i * 4] = 255; rgba[i * 4 + 1] = 255; rgba[i * 4 + 2] = 255; rgba[i * 4 + 3] = Math.round(d[i] * 255); }
  const datei = `${name}.png`;
  writeFileSync(join(WURZEL, 'assets/welt/schnee', datei), encodePng(W, H, rgba));
  console.log(`\n${datei}: ${W} × ${H}, Deckung im Mittel ${(Array.from(d).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) / d.length).toFixed(3)}, ungültig ${Array.from(d).filter((x) => !Number.isFinite(x)).length}`);
  return { datei, gebiet, W, H };
}

mkdirSync(join(WURZEL, 'assets/welt/schnee'), { recursive: true });
const welt = await backe('welt', { z: 3, gebiet: [-180, -90, 180, 90], W: 1440, H: 720, weite: 4, verstaerkung: 2.2 }); // (coarse pixels: the lights thinner, so stronger)
const europa = await backe('europa', { z: 5, gebiet: SIEDLUNG.europa, W: 1380, H: 960, weite: 12 });
writeFileSync(join(WURZEL, 'assets/welt/schnee/schnee.json'), JSON.stringify({
  quelle: 'Nachtlichter: NASA Earth Observatory / NOAA NCEI, Black Marble 2016 (VIIRS); Landmaske © OpenStreetMap-Mitwirkende; beide über NASA EOSDIS GIBS',
  hinweis: 'Schnee, wo Menschen leben (tools/schnee/siedlungsschnee.mjs); weiß, die Deckung im Alpha. Gebiete [w, s, e, n] in Grad.',
  welt, europa,
}, null, 1) + '\n');
