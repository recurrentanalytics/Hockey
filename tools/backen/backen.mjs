// Backt vorab, was die Three.js-Probe sonst beim Start rechnet (src/welt/gebacken.js): öffnet sie mit ?backen in einem
// installierten Google Chrome ohne Fenster, nimmt die gerechneten Ergebnisse ab und speichert sie unter
// assets/welt/gebacken/ mit dem Fingerabdruck ihrer Eingaben. Danach: node tools/app/precache.cjs ist nicht nötig
// (gebackene Dateien werden nicht vorab zwischengespeichert), aber die Tests prüfen, dass nichts veraltet ist.
//
//   node tools/backen/backen.mjs [--seite http://localhost:8141/welt-three.html]
//
// Die Seite muss über einen Server laufen, der Anfragen nebeneinander bedient (python3 -m http.server).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GEBACKEN, EINGABEN } from '../../src/welt/gebacken.js';
import { fingerabdruck } from './fingerabdruck.mjs';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const SEITE = arg('seite', 'http://localhost:8141/welt-three.html'), PORT = Number(arg('port', 9361));
const CHROME = arg('chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

/** One run of the probe with ?backen: what it computed, or an error. */
async function lauf() {
  const profil = mkdtempSync(join(tmpdir(), 'backen-chrome-'));
  const chrome = spawn(CHROME, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`, '--headless=new', '--use-angle=metal', '--enable-gpu', '--no-first-run', '--mute-audio', '--window-size=919,413', 'about:blank'], { stdio: 'ignore' });
  let ws = null, nr = 0; const offen = new Map();
  const cdp = (method, params = {}) => new Promise((ok, nein) => { const id = ++nr; offen.set(id, { ok, nein }); ws.send(JSON.stringify({ id, method, params })); });
  const rechne = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  try {
    let ziel = null;
    for (let i = 0; i < 50 && !ziel; i++) { await warte(200); try { ziel = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ } }
    ws = new WebSocket(ziel.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); const o = offen.get(m.id); if (o) { offen.delete(m.id); m.error ? o.nein(new Error(m.error.message)) : o.ok(m.result); } });
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Page.navigate', { url: `${SEITE}?backen&sicht=fahren&google=0&ton=0` });
    for (let i = 0; i < 120; i++) {
      await warte(1000);
      const da = await rechne('JSON.stringify(Object.keys(globalThis.welt3gebacken ?? {}))').catch(() => '[]');
      if (JSON.parse(da).length >= Object.keys(EINGABEN).length) break;
    }
    return await rechne(`(async () => { const g = globalThis.welt3gebacken ?? {}, aus = {};
      if (g.pixelboden) { const { url, ...meta } = g.pixelboden; aus.pixelboden = { meta, png: url.split(',')[1] }; }
      if (g.haeuser) { // the arrays packed into one buffer (gebacken.js, packe), gzipped, as base64
        const { packe } = await import('/src/welt/gebacken.js');
        const p = packe({ ...g.haeuser.teile, atlas: g.haeuser.atlas, tiefe: g.haeuser.tiefe });
        const gz = new Uint8Array(await new Response(new Blob([p.daten]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
        let b = ''; for (let i = 0; i < gz.length; i += 0x8000) b += String.fromCharCode(...gz.subarray(i, i + 0x8000));
        aus.haeuser = { meta: { ...g.haeuser.meta, kopf: p.kopf }, gz: btoa(b), roh: p.daten.length };
      }
      for (const [k, x] of Object.entries(g)) if (x?.json !== undefined) aus[k] = { json: x.json, png: x.png?.split(',')[1] }; // the plain data (welt3.js, ofen)
      return aus; })()`);
  } finally {
    try { ws?.close(); } catch { /* gone */ }
    chrome.kill(); await warte(500); rmSync(profil, { recursive: true, force: true });
  }
}

let ergebnis = null;
const vollstaendig = (e) => e && Object.keys(EINGABEN).every((k) => e[k]);
for (let versuch = 1; versuch <= 4 && !vollstaendig(ergebnis); versuch++) ergebnis = await lauf().catch((e) => { console.error(`Versuch ${versuch}:`, e.message); return null; });
if (!ergebnis?.pixelboden) { console.error('Nichts gebacken: die Probe gab nichts heraus.'); process.exit(1); }

const ordner = join(WURZEL, 'assets', GEBACKEN.ordner), listeDatei = join(WURZEL, 'assets', GEBACKEN.liste);
mkdirSync(ordner, { recursive: true });
const liste = existsSync(listeDatei) ? JSON.parse(readFileSync(listeDatei, 'utf8')) : {};
if (ergebnis.pixelboden) {
  writeFileSync(join(ordner, 'pixelboden.png'), Buffer.from(ergebnis.pixelboden.png, 'base64'));
  liste.pixelboden = { hash: fingerabdruck(EINGABEN.pixelboden, WURZEL), datei: 'pixelboden.png', meta: ergebnis.pixelboden.meta };
  console.log(`pixelboden: ${(Buffer.from(ergebnis.pixelboden.png, 'base64').length / 1024).toFixed(0)} KB, Fingerabdruck ${liste.pixelboden.hash}`);
}
if (ergebnis.haeuser) {
  const gz = Buffer.from(ergebnis.haeuser.gz, 'base64');
  writeFileSync(join(ordner, 'haeuser.bin.gz'), gz);
  liste.haeuser = { hash: fingerabdruck(EINGABEN.haeuser, WURZEL), datei: 'haeuser.bin.gz', meta: ergebnis.haeuser.meta };
  console.log(`haeuser: ${(gz.length / 1024).toFixed(0)} KB gepackt (${(ergebnis.haeuser.roh / 1024 / 1024).toFixed(1)} MB entpackt), Fingerabdruck ${liste.haeuser.hash}`);
}
for (const [k, x] of Object.entries(ergebnis)) {
  if (x.json === undefined) continue;
  writeFileSync(join(ordner, `${k}.json`), JSON.stringify(x.json));
  if (x.png) writeFileSync(join(ordner, `${k}.png`), Buffer.from(x.png, 'base64'));
  liste[k] = { hash: fingerabdruck(EINGABEN[k], WURZEL), datei: `${k}.json`, ...(x.png ? { bild: `${k}.png` } : {}) };
  console.log(`${k}: ${(JSON.stringify(x.json).length / 1024).toFixed(0)} KB${x.png ? ` und ${(Buffer.from(x.png, 'base64').length / 1024).toFixed(0)} KB Bild` : ''}, Fingerabdruck ${liste[k].hash}`);
}
const fehlt = Object.keys(EINGABEN).filter((k) => !ergebnis[k]);
if (fehlt.length) console.error(`Nicht gebacken (die Probe gab es nicht heraus): ${fehlt.join(', ')}`);
writeFileSync(listeDatei, JSON.stringify(liste, null, 1) + '\n');
