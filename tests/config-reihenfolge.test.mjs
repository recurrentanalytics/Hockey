// src/config.js liest globalThis.BONI_3D einmal beim Laden (Halle oder echter Platz). Die Welt setzt es erst in ihrem
// Code (src/welt/welt.js main) oder inline vor allen Modulen (welt.html). Lädt die Welt config.js über ihre statischen
// Importe vorher, spielt das Match in der Welt auf den Maßen der Halle (so geschehen in Stufe C: welt.spec, 60 statt
// 22,8 m). Der Test liest den statischen Importgraphen, ohne den Code auszuführen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = path.join(REPO, 'src/config.js');

/** The modules a file loads through static imports, each with the module that brought it in. */
function graph(start) {
  const von = new Map();
  const geh = (f, her) => {
    if (von.has(f)) return;
    von.set(f, her);
    if (!existsSync(f)) return;
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/^\s*(?:import|export)\s[^;'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)) {
      const r = m[1] ?? m[2];
      if (r.startsWith('.')) geh(path.resolve(path.dirname(f), r.split('?')[0]), f);
    }
  };
  geh(path.join(REPO, start), null);
  return von;
}
const kette = (von, f) => { const k = []; for (let x = f; x; x = von.get(x)) k.push(path.relative(REPO, x)); return k.join(' ← '); };

test('die Cesium-Welt lädt config.js nicht, bevor sie BONI_3D setzt', () => {
  const von = graph('src/welt/welt.js');
  assert.ok(!von.has(CONFIG), `config.js kommt zu früh: ${kette(von, CONFIG)}`);
});

test('welt.html setzt BONI_3D inline vor ihren Modulen', () => {
  const html = readFileSync(path.join(REPO, 'welt.html'), 'utf8');
  const setzt = html.indexOf('globalThis.BONI_3D ='), modul = html.indexOf('type="module"');
  assert.ok(setzt >= 0 && setzt < modul, 'welt.html: BONI_3D vor dem ersten Modul');
});

test('die Skatewerte des Platzes laden ohne config.js', () => {
  assert.ok(!graph('src/game/skatewerte.js').has(CONFIG));
});
