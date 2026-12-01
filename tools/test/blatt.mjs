#!/usr/bin/env node
// Die Blattbilder des Browserspiels für den Vergleich Browser gegen Godot (welt3/blatt.js, docs/godot/BLATTKAMERAS.json).
//   node tools/test/blatt.mjs [--ziel <Ordner>] [--nur start,boni,…] [--port 4180] [--swiftshader] [--json <Datei>] [--ohne-json]
// Je Blatt ein Bild in 1920 × 1080 (`<name>.png`), Standard: echte Grafikkarte (Chrome mit Fenster; --swiftshader nimmt den
// Software-Renderer, für Rechner ohne Fenster). Immer nur ein Bildlauf zur Zeit (eine Sperrdatei im Temp-Ordner). Schreibt außerdem
// die Beschreibung, wie sie die Seite wirklich gezeichnet hat, nach docs/godot/BLATTKAMERAS.json.
// Läuft nichts im Netz: alles, was den Testserver verlässt (Wetter, Luftbild, Google), wird blockiert.
import { chromium } from '@playwright/test';
import { createServer } from './static-server.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NAMEN = ['start', 'boni', 'strasse', 'tauen', 'daemmerung', 'sturm'];
const STANDARD_ZIEL = path.join(os.tmpdir(), 'tauwetter-blatt', 'browser');

function optionen(argv) {
  const o = { ziel: STANDARD_ZIEL, nur: NAMEN, port: 4180, swiftshader: false, json: path.join(ROOT, 'docs/godot/BLATTKAMERAS.json'), ohneJson: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ziel') o.ziel = argv[++i];
    else if (a === '--nur') o.nur = argv[++i].split(',');
    else if (a === '--port') o.port = Number(argv[++i]);
    else if (a === '--swiftshader') o.swiftshader = true;
    else if (a === '--json') o.json = argv[++i];
    else if (a === '--ohne-json') o.ohneJson = true;
    else throw new Error(`Unbekannte Angabe: ${a}`);
  }
  for (const n of o.nur) if (!NAMEN.includes(n)) throw new Error(`Unbekanntes Blatt: ${n} (${NAMEN.join(', ')})`);
  return o;
}

/** Immer nur ein Bildlauf: die Sperrdatei hält die Prozess-Nummer des Laufs. */
function sperren() {
  const datei = path.join(os.tmpdir(), 'tauwetter-blatt.lock');
  try {
    const pid = Number(fs.readFileSync(datei, 'utf8'));
    if (pid && pid !== process.pid) { try { process.kill(pid, 0); throw new Error(`Es läuft schon ein Bildlauf (Prozess ${pid}). Immer nur einer zur Zeit.`); } catch (e) { if (e.code !== 'ESRCH') throw e; } }
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  fs.writeFileSync(datei, String(process.pid));
  return () => { try { fs.rmSync(datei); } catch { /* weg */ } };
}

async function blatt(browser, basis, name, ziel) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await ctx.newPage(), probleme = [];
  await page.route('**/*', (route) => (route.request().url().startsWith(basis) ? route.continue() : route.abort('blockedbyclient')));
  page.on('pageerror', (e) => probleme.push(`Fehler: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) probleme.push(`console.error: ${m.text()}`); });
  await page.goto(`${basis}/welt.html?blatt=${name}&google=0&ton=0&ohneanflug`);
  await page.waitForFunction(() => window.welt3?.blatt?.fertig === true, null, { timeout: 300_000, polling: 500 });
  await page.waitForTimeout(500); // (ein paar Bilder mehr, die Zeit steht)
  const datei = path.join(ziel, `${name}.png`);
  await page.screenshot({ path: datei });
  const spez = await page.evaluate(() => ({ ...welt3.blatt.spez, stand: welt3.blatt.stand }));
  const grafik = await page.evaluate(() => { const gl = welt3.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unbekannt'; });
  await ctx.close();
  return { spez, datei, grafik, probleme };
}

async function main() {
  const o = optionen(process.argv.slice(2)), frei = sperren();
  fs.mkdirSync(o.ziel, { recursive: true });
  const server = createServer(ROOT);
  await new Promise((ok) => server.listen(o.port, '127.0.0.1', ok));
  const basis = `http://127.0.0.1:${o.port}`;
  const args = o.swiftshader ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
  const browser = await chromium.launch({ channel: o.swiftshader ? undefined : 'chrome', headless: o.swiftshader, args });
  const ergebnis = [];
  try {
    for (const n of o.nur) {
      const r = await blatt(browser, basis, n, o.ziel);
      console.log(`${n}: ${r.datei} (${r.grafik})${r.probleme.length ? ' PROBLEME: ' + r.probleme.join(' | ') : ''}`);
      ergebnis.push(r);
    }
  } finally { await browser.close(); server.close(); frei(); }
  const probleme = ergebnis.flatMap((r) => r.probleme);
  if (!o.ohneJson && o.nur.length === NAMEN.length) {
    const rahmen = JSON.parse(fs.readFileSync(path.join(ROOT, 'locations/boni/geo/rahmen.json'), 'utf8'));
    const { sonneDesFluchs, WETTER, BLATT } = await import('../../src/drei/welt3/blatt.js');
    const json = {
      version: 1,
      zweck: 'Sechs Blattkameras des Browserspiels (welt.html?blatt=<name>) für den Vergleich Browser gegen Godot (docs/godot/PLAN_GODOT.md, Look-Beweis P0). Godot baut daraus dieselben Kameras. Erzeugt von tools/test/blatt.mjs aus src/drei/welt3/blatt.js; nicht von Hand ändern.',
      bild: { breite: BLATT.breite, hoehe: BLATT.hoehe, sichtfeld: 'senkrecht (Godot: Camera3D keep_aspect = KEEP_HEIGHT, fov = fov_senkrecht_grad)' },
      koordinaten: {
        utm32: 'EPSG:25832 (ETRS89 / UTM 32N), Ost/Nord in Metern, Höhe in Metern über dem Boden (Boden z = 0, Platzmitte)',
        lokal_ost_nord_hoch: 'Meter Ost, Nord, Hoch um den Ursprung (ursprung_utm32); die Achsen der Welt im Browser (Three.js: x = Ost, y = Hoch, z = −Nord)',
        platz_a_b_hoch: 'Platzrahmen: a längs des Platzes (Ecke A → D), b quer (A → B), Höhe in Metern; Platzmitte (0, 0). Die Achsen a und b stehen unten; Umrechnung a = Ost·achse_a[0] + Nord·achse_a[1], b = Ost·achse_b[0] + Nord·achse_b[1]',
        hinweis_massstab: `UTM-Gitterstrecken sind am Boni ${rahmen.massstab_utm} der Naturstrecke (rahmen.json); die Blätter rechnen in Metern der Welt (lokal), UTM-Werte sind Ursprung + lokal.`,
      },
      ursprung_utm32: rahmen.ursprung_utm32, achse_a: rahmen.achse_a, achse_b: rahmen.achse_b, meridiankonvergenz_grad: rahmen.meridiankonvergenz_grad,
      look: 'fluch',
      sonne: sonneDesFluchs(),
      wetter: { ...WETTER, hinweis: 'Akt 0 der Geschichte (welt3.js): Winter, Schneelook, 15 Uhr für Himmel und Farbstimmung; die Sonne des Fluchs ist fest und tief (sonne), kein Tageslauf, kein Schnee fällt (Aktenstaub, kein Schneefall)' },
      zeit: 'angehalten: keine Wolkenschatten, kein Sonnenflackern, das Herz steht auf dem Höhepunkt seines ersten Schlags (herz = 1); Fensterlicht ist ganz an',
      ohne: ['Google-3D-Kacheln', 'Oberfläche (Menü, Leiste, Hinweise)', 'Passanten, Verkehr, Szene (Akt 0 blendet sie aus)'],
      motive: ergebnis.map((r) => r.spez),
    };
    fs.mkdirSync(path.dirname(o.json), { recursive: true });
    fs.writeFileSync(o.json, JSON.stringify(json, null, 2) + '\n');
    console.log(`Beschreibung: ${o.json}`);
  }
  if (probleme.length) { console.error('Probleme in der Seite:\n' + probleme.join('\n')); process.exitCode = 1; }
}
main().catch((e) => { console.error(e); process.exit(1); });
