#!/usr/bin/env node
// Die faire Leistungsmessung des Browserspiels am Mac (welt3/messablauf.js, `welt.html?messung`): zwei Läufe in 1920 × 1080 mit echter
// Grafikkarte (Chrome mit Fenster), einer mit VSync, einer ohne Bildratenbremse.
//   node tools/test/messung.mjs [--ziel <Ordner>] [--nur vsync|frei] [--port 4181]
// Schreibt `browser-mac-vsync.json` und `browser-mac-frei.json` (Format des Vertrags) und je ein Bild der Tafel. Immer nur ein
// Bildlauf zur Zeit (dieselbe Sperrdatei wie tools/test/blatt.mjs). Alles, was den Testserver verlässt, wird blockiert.
import { chromium } from '@playwright/test';
import { createServer } from './static-server.mjs';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LAEUFE = {
  vsync: { datei: 'browser-mac-vsync', args: [], vsync: true },
  frei: { datei: 'browser-mac-frei', args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'], vsync: false },
};

function optionen(argv) {
  const o = { ziel: path.join(os.tmpdir(), 'tauwetter-messung'), nur: Object.keys(LAEUFE), port: 4181 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ziel') o.ziel = argv[++i];
    else if (a === '--nur') o.nur = [argv[++i]];
    else if (a === '--port') o.port = Number(argv[++i]);
    else throw new Error(`Unbekannte Angabe: ${a}`);
  }
  for (const n of o.nur) if (!LAEUFE[n]) throw new Error(`Unbekannter Lauf: ${n} (${Object.keys(LAEUFE).join(', ')})`);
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

const sh = (befehl) => { try { return execSync(befehl, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

async function lauf(name, basis, ziel, meta) {
  const l = LAEUFE[name];
  const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', ...l.args] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    const page = await ctx.newPage(), probleme = [];
    await page.route('**/*', (route) => (route.request().url().startsWith(basis) ? route.continue() : route.abort('blockedbyclient')));
    page.on('pageerror', (e) => probleme.push(`Fehler: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) probleme.push(`console.error: ${m.text()}`); });
    const q = new URLSearchParams({ messung: '', google: '0', commit: meta.commit, geraet: meta.geraet, ...(l.vsync ? {} : { vsync: '0' }) });
    await page.goto(`${basis}/welt.html?${q}`);
    await page.waitForFunction(() => window.messung?.fertig === true, null, { timeout: 420_000, polling: 1000 });
    const json = await page.evaluate(() => window.messung.json);
    fs.writeFileSync(path.join(ziel, `${l.datei}.json`), json + '\n');
    await page.screenshot({ path: path.join(ziel, `${l.datei}.png`) });
    return { ergebnis: JSON.parse(json), probleme };
  } finally { await browser.close(); }
}

/** Wie schnell der Bildschirm das Fenster auffrischt: der mittlere Abstand der Bilder auf einer leeren Seite (mit VSync). */
async function bildschirmtakt() {
  const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--ignore-gpu-blocklist'] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
    await page.setContent('<body style="background:#222"></body>');
    const ms = await page.evaluate(() => new Promise((ok) => { const d = []; let l = 0; const f = (t) => { if (l) d.push(t - l); l = t; if (d.length < 180) requestAnimationFrame(f); else ok(d.sort((a, b) => a - b)[90]); }; requestAnimationFrame(f); }));
    return Math.round(1000 / ms);
  } finally { await browser.close(); }
}

const zeile = (k) => `${k.fps_mittel} fps · 1%-Low ${k.fps_1pct} fps · p99 ${k.p99_ms} ms · max ${k.max_ms} ms · Hänger ${k.haenger}`;

async function main() {
  const o = optionen(process.argv.slice(2)), frei = sperren();
  fs.mkdirSync(o.ziel, { recursive: true });
  const server = createServer(ROOT);
  await new Promise((ok) => server.listen(o.port, '127.0.0.1', ok));
  const basis = `http://127.0.0.1:${o.port}`;
  const meta = { commit: (sh('git rev-parse --short HEAD') || 'unbekannt') + (sh('git status --porcelain') ? '-lokal' : ''), geraet: [sh('sysctl -n hw.model'), sh('sysctl -n machdep.cpu.brand_string')].filter(Boolean).join(' · ') || os.type() };
  let schlecht = false;
  try {
    console.log(`Bildschirmtakt ≈ ${await bildschirmtakt()} Hz (leere Seite; mit VSync kann der Lauf nicht schneller sein)`);
    for (const n of o.nur) {
      const { ergebnis: e, probleme } = await lauf(n, basis, o.ziel, meta);
      console.log(`${n}: ${e.gpu} · ${e.aufloesung.join('×')} · Laden ${e.ladezeit_s} s\n  GESAMT ${zeile(e.gesamt)}\n  → ${path.join(o.ziel, LAEUFE[n].datei)}.json`);
      for (const a of e.abschnitte) console.log(`    ${a.name.padEnd(11)}${zeile(a)}`);
      if (probleme.length) { schlecht = true; console.error(`PROBLEME in der Seite (${n}):\n${probleme.join('\n')}`); }
    }
  } finally { server.close(); frei(); }
  if (schlecht) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exit(1); });
