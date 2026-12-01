#!/usr/bin/env node
// Das Hockeygefühl in Zahlen, kopflos (src/diag/hockeygefuehl.js): Antritt, Ausrollen, Stopp, Wenderadius je Tempo.
//   node tools/test/gefuehl.mjs           Halle (60 × 30 m)
//   node tools/test/gefuehl.mjs --boni    der echte Boni-Platz (die Werte von BONI_SKATE in src/config.js)
//   --root <Ordner>                      misst den Code eines anderen Stands (ein mit git archive entpackter Commit) mit
//                                        dieser Messung (tools/test/hockey-verlauf.mjs)
// Gibt JSON aus. Misst nur, ändert nichts.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const boni = process.argv.includes('--boni');
const ri = process.argv.indexOf('--root'), ROOT = ri > 0 ? path.resolve(process.argv[ri + 1]) : null;
const src = (f) => (ROOT ? pathToFileURL(path.join(ROOT, f)).href : new URL(`../../${f}`, import.meta.url).href);
if (boni) globalThis.BONI_3D = {}; // (the court's own values: src/config.js reads only that it is set)
const noop = () => {};
const pixels = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h) * 4) });
const calls = { getImageData: (x, y, w, h) => pixels(w, h), createImageData: (w, h) => pixels(w, h), measureText: () => ({ width: 0 }) };
const ctx = new Proxy({}, { get: (_, k) => calls[k] ?? noop, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
globalThis.window ??= { addEventListener: noop };
globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
globalThis.localStorage ??= { getItem: () => null, setItem: noop };
// (a fixed sequence: the stand's own rng.js where it has one, else Math.random seeded as the tests do)
try { (await import(src('src/engine/rng.js'))).setzeSeed(1); } catch { let r = 1; Math.random = () => { r = (r + 0x6D2B79F5) | 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const { Skater } = await import(src('src/world/skater.js'));
const { SKATE, RINK } = await import(src('src/config.js'));
const { miss } = await import('../../src/diag/hockeygefuehl.js');
console.log(JSON.stringify({ ort: boni ? 'boni' : 'halle', ...miss({ Skater, SKATE, RINK }) }, null, 1));
