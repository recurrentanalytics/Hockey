// Nimmt den Anflug der Three.js-Probe als Video auf: Bild für Bild, jedes erst, wenn die Erde dafür scharf geladen ist.
// Nur das Satellitenbild von EOX und das eigene Viertel, nie die Google-Kacheln (ihre Regeln verbieten das Speichern).
// Steuert ein installiertes Google Chrome ohne Fenster über das DevTools-Protokoll (nichts wird heruntergeladen) und
// setzt die Bilder mit ffmpeg zu einem MP4 zusammen. Die Probe muss laufen (python3 serve.py oder eine andere Quelle).
//
//   node tools/anflug/aufnahme.mjs --von 0 --bis 10 --breite 1920 --hoehe 1080 --fps 60 --aus /tmp/anflug-1080.mp4
//
// Die Seite liegt bei 1920 × 1080 CSS-Pixeln (--css, hochkant 1080x1920; so haben Schrift und Marken dieselbe Größe) und wird
// `--ueber`-fach so fein gezeichnet (Standard 2: 3840 × 2160), dann auf --breite × --hoehe heruntergerechnet. Das
// glättet auch die haarfeinen Spalten zwischen den Kacheln der Erde.
//
// Untertitel, Knöpfe und Quellenzeile bleiben aus dem Bild: Sie liegen beim Abspielen darüber. Die Farben bleiben die
// rohen des Satellitenbilds (?roh): Tageszeit und Wetter kommen erst mit der Live-Welt, in die das Video übergeht.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const arg = (name, std) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : std; };
const VON = Number(arg('von', 0)), BIS = Number(arg('bis', 10)), BREITE = Number(arg('breite', 1920)), HOEHE = Number(arg('hoehe', 1080)), FPS = Number(arg('fps', 60));
const AUS = arg('aus', `anflug-${HOEHE}.mp4`), SEITE = arg('seite', 'http://localhost:8141/welt-three.html'), PORT = Number(arg('port', 9333));
const UEBER = Number(arg('ueber', 2)), CSS = arg('css', '1920x1080').split('x').map(Number); // (--css 1080x1920: upright, for phones held upright)
const CHROME = arg('chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');

const profil = mkdtempSync(join(tmpdir(), 'anflug-chrome-'));
const chrome = spawn(CHROME, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`, '--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
  '--no-first-run', '--no-default-browser-check', '--mute-audio', `--window-size=${CSS[0]},${CSS[1]}`, 'about:blank'], { stdio: 'ignore' });
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null, nr = 0;
const offen = new Map();
const cdp = (method, params = {}) => new Promise((ok, nein) => { const id = ++nr; offen.set(id, { ok, nein }); ws.send(JSON.stringify({ id, method, params })); });
try {
  let ziel = null;
  for (let i = 0; i < 50 && !ziel; i++) { await warte(200); try { ziel = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* Chrome starts */ } }
  if (!ziel) throw new Error('Chrome antwortet nicht');
  ws = new WebSocket(ziel.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); const o = offen.get(m.id); if (o) { offen.delete(m.id); m.error ? o.nein(new Error(m.error.message)) : o.ok(m.result); } });
  await cdp('Page.enable'); await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: CSS[0], height: CSS[1], deviceScaleFactor: UEBER, mobile: false });
  const rechne = async (ausdruck) => { const r = await cdp('Runtime.evaluate', { expression: ausdruck, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  await cdp('Page.navigate', { url: `${SEITE}?anflug=1&google=0&ton=0&erdefehler=1&roh&aufl=${UEBER}${arg('zusatz', '')}` }); // (--zusatz: more switches for the page, e.g. &fugen)
  for (let i = 0; i < 300; i++) { await warte(500); if (await rechne('!!window.welt3?.flug && !!window.welt3?.erde').catch(() => false)) break; }
  if (!(await rechne('!!window.welt3?.flug'))) throw new Error('Die Probe hat keinen Anflug gestartet');
  // what lies over the picture while it plays stays out of it
  await rechne(`document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '#untertitel,#ueberspringen,#quellen,#meldung,#fpsDiag,#hinweis { display: none !important; }' })); true`);
  if (arg('vorher')) await rechne(arg('vorher')); // (--vorher: a line of JavaScript for the page before the first picture, for trying things)
  // one frame: hold the flight at t, wait until the earth has loaded what this picture needs, then two more frames
  await rechne(`window.__bild = async (t) => {
    const w = window.welt3, r = () => new Promise((x) => requestAnimationFrame(x)), seit = performance.now();
    w.flug.setze(t); await r(); await r();
    while (performance.now() - seit < 30000) { const k = w.erde.tiles; if (w.erde.grund && (k.loadProgress ?? 1) >= 1 && !k.downloadQueue?.running && !k.parseQueue?.running) break; await r(); }
    await r(); await r();
    return Math.round(performance.now() - seit);
  }; true`);
  const bilder = Math.round((BIS - VON) * FPS);
  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-vf', `scale=${BREITE}:${HOEHE}:flags=lanczos`, '-c:v', 'libx264', '-preset', 'slow', '-crf', arg('crf', '17'), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', AUS], { stdio: ['pipe', 'inherit', 'inherit'] });
  const start = Date.now();
  for (let i = 0; i < bilder; i++) {
    const t = VON + i / FPS, ms = await rechne(`window.__bild(${t})`);
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    if (i === 0 && arg('bild')) writeFileSync(arg('bild'), Buffer.from(data, 'base64')); // (--bild: the first picture as it was drawn, for a close look)
    if (!ffmpeg.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ffmpeg.stdin.once('drain', r));
    if (i % FPS === 0) process.stdout.write(`${t.toFixed(1)} s (${ms} ms, ${Math.round((Date.now() - start) / 1000)} s bisher)\n`);
  }
  ffmpeg.stdin.end();
  await new Promise((r) => ffmpeg.on('close', r));
  writeFileSync(`${AUS}.txt`, `Anflug ${VON}–${BIS} s, ${BREITE}×${HOEHE} (${UEBER}-fach gezeichnet), ${FPS} Bilder/s, aufgenommen ${new Date().toISOString()} aus ${SEITE}\n`);
  console.log(`fertig: ${AUS} (${bilder} Bilder in ${Math.round((Date.now() - start) / 1000)} s)`);
} finally {
  try { ws?.close(); } catch { /* gone */ }
  chrome.kill();
  await warte(500);
  rmSync(profil, { recursive: true, force: true });
}
