#!/usr/bin/env node
// Das Hockeygefühl in Zahlen, kopflos (src/diag/hockeygefuehl.js): Antritt, Ausrollen, Stopp, Wenderadius je Tempo.
//   node tools/test/gefuehl.mjs           Halle (60 × 30 m)
//   node tools/test/gefuehl.mjs --boni    der echte Boni-Platz (die Werte von BONI_SKATE in src/config.js)
// Gibt JSON aus. Misst nur, ändert nichts.
const boni = process.argv.includes('--boni');
if (boni) globalThis.BONI_3D = {}; // (the court's own values: src/config.js reads only that it is set)
const noop = () => {};
const pixels = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h) * 4) });
const calls = { getImageData: (x, y, w, h) => pixels(w, h), createImageData: (w, h) => pixels(w, h), measureText: () => ({ width: 0 }) };
const ctx = new Proxy({}, { get: (_, k) => calls[k] ?? noop, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
globalThis.window ??= { addEventListener: noop };
globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
globalThis.localStorage ??= { getItem: () => null, setItem: noop };
const { setzeSeed } = await import('../../src/engine/rng.js');
setzeSeed(1);
const { Skater } = await import('../../src/world/skater.js');
const { SKATE, RINK } = await import('../../src/config.js');
const { miss } = await import('../../src/diag/hockeygefuehl.js');
console.log(JSON.stringify({ ort: boni ? 'boni' : 'halle', ...miss({ Skater, SKATE, RINK }) }, null, 1));
