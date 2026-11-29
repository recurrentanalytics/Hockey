// Leistungsprofil einer Situation der Three.js-Probe (oder einer anderen Seite) auf dem Mac, wie auf einem schwächeren
// Gerät: Google Chrome ohne Fenster, im Format eines Telefons, die CPU gedrosselt. Zeichnet ein Chrome-Leistungsprotokoll
// (lange Aufgaben, Speicherbereinigung, Zeichnen) und ein CPU-Profil auf und sagt für jede lange Aufgabe, woraus sie
// bestand und welche Funktionen darin die Zeit brauchten. Das ersetzt keine Messung auf dem Gerät: Die Grafikkarte ist
// die des Macs. Es zeigt, *was* lange dauert, nicht wie lange genau auf dem Telefon.
//
//   node tools/diag/profil.mjs --szenario anpfiff [--drossel 4] [--sekunden 12] [--seite http://localhost:8141/welt.html]
//
// Szenarien: fahren, iso, menue (vom Platz ins Spielmenü), anpfiff (vom Spielmenü bis 12 s nach dem Anpfiff), spiel (laufende Partie), tor (ein Tor mit
// Jubel und Konfetti), start (Seite laden bis zum Titel, Live-Anflug), startvideo (dasselbe mit dem Video), flug und
// flugvideo (nur der Anflug, nach dem Laden: live oder als Video).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const SZENARIO = arg('szenario', 'anpfiff'), DROSSEL = Number(arg('drossel', 4)), SEKUNDEN = Number(arg('sekunden', 12));
const SEITE = arg('seite', 'http://localhost:8141/welt.html'), PORT = Number(arg('port', 9351)), AUS = arg('aus', null);
const [BREITE, HOEHE] = arg('format', '919x413').split('x').map(Number), DPR = Number(arg('dpr', 2.625));
const CHROME = arg('chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
const LANG = Number(arg('lang', 50)); const ZUSATZ = arg('zusatz', ''); // more of the address, e.g. &stadt=a // ms: what counts as a long task

const profil = mkdtempSync(join(tmpdir(), 'profil-chrome-'));
const chrome = spawn(CHROME, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`, '--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
  '--no-first-run', '--no-default-browser-check', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--window-size=${BREITE},${HOEHE}`, 'about:blank'], { stdio: 'ignore' });
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null, nr = 0;
const offen = new Map(), ereignisse = [], anfragen = new Map(); // anfragen: network requests still open (a load that hangs says which)
let spurFertig = null;
const cdp = (method, params = {}) => new Promise((ok, nein) => { const id = ++nr; offen.set(id, { ok, nein }); ws.send(JSON.stringify({ id, method, params })); });
const rechne = async (a) => { const r = await cdp('Runtime.evaluate', { expression: a, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };

try {
  let ziel = null;
  for (let i = 0; i < 50 && !ziel; i++) { await warte(200); try { ziel = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ } }
  ws = new WebSocket(ziel.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Tracing.dataCollected') ereignisse.push(...m.params.value);
    if (m.method === 'Tracing.tracingComplete') spurFertig?.();
    if (m.method === 'Network.requestWillBeSent') anfragen.set(m.params.requestId, { url: m.params.request.url, seit: Date.now() });
    if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') anfragen.delete(m.params.requestId);
    const o = offen.get(m.id); if (o) { offen.delete(m.id); m.error ? o.nein(new Error(m.error.message)) : o.ok(m.result); }
  });
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Profiler.enable'); await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: BREITE, height: HOEHE, deviceScaleFactor: DPR, mobile: true });
  await cdp('Profiler.setSamplingInterval', { interval: 250 });
  // the CPU is slowed only for the measurement (building the world slowed down 4× takes minutes); the start is measured slowed throughout
  const startSpur = async () => {
    await cdp('Emulation.setCPUThrottlingRate', { rate: DROSSEL });
    await cdp('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'v8.gc', 'disabled-by-default-v8.gc', 'toplevel', 'blink.user_timing', 'v8.execute'] } });
    await cdp('Profiler.start');
  };
  const geladen = async () => {
    for (let i = 0; i < 240; i++) { await warte(500); if (await rechne('!!window.welt3 && !document.body.classList.contains("laedt")').catch(() => false)) return; }
    const haengt = [...anfragen.values()].map((a) => `${Math.round((Date.now() - a.seit) / 1000)} s ${a.url.slice(0, 140)}`);
    throw new Error('Seite nicht geladen, offene Anfragen: ' + JSON.stringify(haengt) + ' ' + await rechne('JSON.stringify({ klassen: document.body.className, meldung: document.getElementById("meldung")?.textContent, welt3: !!window.welt3, schritt: globalThis.BONI_LADEN ?? null })').catch((e) => e.message));
  };
  const zumSpiel = `(async () => { const w = window.welt3; w.z.ab = [0, 0]; await new Promise((r) => setTimeout(r, 600)); await w.spiel.betrete(); for (let i = 0; i < 40 && !globalThis.app?.top; i++) await new Promise((r) => setTimeout(r, 250)); return globalThis.app?.top?.constructor?.name; })()`;
  const anpfiff = `(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); return true; })()`;

  const ohneAnflug = `${SEITE}?sicht=fahren&google=0&ton=0${ZUSATZ}`;
  if (SZENARIO === 'start' || SZENARIO === 'startvideo') {
    await startSpur();
    await cdp('Page.navigate', { url: `${SEITE}?anflug=1&google=0&ton=0${ZUSATZ}${SZENARIO === 'start' ? '&video=0' : ''}` });
    await warte(SEKUNDEN * 1000);
  } else if (SZENARIO === 'flug' || SZENARIO === 'flugvideo') {
    // the approach after the page has loaded: live from its start, or the video as it plays (the CPU slowed only now)
    await cdp('Page.navigate', { url: `${SEITE}?anflug=1&google=0&ton=0${ZUSATZ}${SZENARIO === 'flug' ? '&video=0' : ''}` });
    await geladen();
    await startSpur();
    if (SZENARIO === 'flug') await rechne('window.welt3.flug.laufe(0), true');
    await warte(SEKUNDEN * 1000);
  } else {
    await cdp('Page.navigate', { url: SZENARIO === 'iso' ? `${SEITE}?sicht=iso&google=0&ton=0${ZUSATZ}` : ohneAnflug });
    await geladen(); await warte(4000);
    if (SZENARIO === 'fahren' || SZENARIO === 'iso') {
      await startSpur();
      // drive round in a circle, as a player would, for the whole measurement
      await rechne(`(async () => { const w = window.welt3, t0 = performance.now(); while (performance.now() - t0 < ${SEKUNDEN * 1000}) { const k = (performance.now() - t0) / 1000; w.z.ab = [40 * Math.cos(k / 2), 40 * Math.sin(k / 2)]; await new Promise((r) => setTimeout(r, 50)); } return true; })()`);
    } else {
      if (SZENARIO === 'menue') await startSpur(); // (menue: from the court into the game menu, the first frames of the game camera)
      const szene = await rechne(zumSpiel);
      if (szene !== 'MainMenuScene') throw new Error(`Spielmenü nicht erreicht (${szene})`);
      await warte(1500);
      if (SZENARIO === 'menue') await warte(SEKUNDEN * 1000);
      else if (SZENARIO === 'anpfiff') { await startSpur(); await rechne(anpfiff); await warte(SEKUNDEN * 1000); }
      else {
        await rechne(anpfiff); await warte(15000); // past the first face-off and the baking after it
        await startSpur();
        if (SZENARIO === 'tor') {
          // a goal for the home side: the ball into the net the away side guards (the game's own goal check does the rest)
          await rechne(`(async () => { const { RINK } = await import('/src/config.js'); const m = globalThis.app.top.match;
            for (const seite of [1, -1]) { if (m.state !== 'play') break; m.puck.carrier && (m.puck.carrier.hasPuck = false); m.puck.carrier = null; m.puck.pos.x = seite * (RINK.goalLineX + 0.5); m.puck.pos.y = 0; m.puck.vel.x = seite; m.puck.vel.y = 0; m.puck.mouth = { 1: true, '-1': true };
              await new Promise((r) => setTimeout(r, 400)); if (m.state === 'goal') return seite; } return m.state; })()`);
        }
        await warte(SEKUNDEN * 1000);
      }
    }
  }
  const { profile } = await cdp('Profiler.stop');
  const fertig = new Promise((r) => { spurFertig = r; });
  await cdp('Tracing.end'); await fertig;
  const lage = await rechne('JSON.stringify({ szene: globalThis.app?.top?.constructor?.name ?? null, klassen: document.body.className, tore: globalThis.app?.top?.match?.score ?? null })').catch(() => null);

  // ---- the analysis: the main thread's tasks, the long ones, and what they were made of
  const haupt = (() => { const n = ereignisse.find((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain'); return n ? [n.pid, n.tid] : null; })();
  const aufHaupt = (e) => haupt && e.pid === haupt[0] && e.tid === haupt[1];
  const aufgaben = ereignisse.filter((e) => aufHaupt(e) && e.ph === 'X' && (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask')).map((e) => ({ t: e.ts, d: e.dur / 1000 }));
  const gc = ereignisse.filter((e) => aufHaupt(e) && e.ph === 'X' && /^(MinorGC|MajorGC|V8\.GC_MARK_COMPACTOR|V8\.GC_SCAVENGER|V8\.GCFinalizeMC|V8\.GC_MC_BACKGROUND|BlinkGC\.AtomicPhase)$/.test(e.name));
  const art = (e) => (/GC|Scavenger|MarkCompact/i.test(e.name) ? 'Speicherbereinigung' : e.name);
  const kinder = ['FunctionCall', 'EvaluateScript', 'FireAnimationFrame', 'TimerFire', 'EventDispatch', 'Paint', 'Layout', 'UpdateLayoutTree', 'Decode Image', 'ImageDecodeTask', 'v8.compile', 'v8.compileModule', 'CompositeLayers', 'MinorGC', 'MajorGC', 'V8.GC_SCAVENGER', 'V8.GC_MARK_COMPACTOR', 'ParseHTML', 'XHRLoad', 'ResourceReceivedData', 'Commit', 'PrePaint'];
  const lange = aufgaben.filter((a) => a.d >= LANG).sort((a, b) => b.d - a.d);
  const knoten = new Map(profile.nodes.map((n) => [n.id, n]));
  const name = (n) => `${n.callFrame.functionName || '(anonym)'} ${n.callFrame.url.split('/').slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`;
  // the samples with their times
  const proben = []; { let t = profile.startTime; profile.samples.forEach((id, i) => { t += profile.timeDeltas[i]; proben.push([t, id]); }); }
  const inAufgabe = (a) => {
    const zaehl = new Map();
    for (const [t, id] of proben) if (t >= a.t && t <= a.t + a.d * 1000) { const n = knoten.get(id), k = name(n); zaehl.set(k, (zaehl.get(k) ?? 0) + 1); }
    const teile = new Map();
    for (const e of ereignisse) if (aufHaupt(e) && e.ph === 'X' && kinder.includes(e.name) && e.ts >= a.t && e.ts + e.dur <= a.t + a.d * 1000 + 1) teile.set(art(e), (teile.get(art(e)) ?? 0) + e.dur / 1000);
    return { teile: [...teile].map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '), oben: [...zaehl].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, v]) => `${k} ×${v}`) };
  };
  // frame times: the main thread's animation frames
  const bilder = ereignisse.filter((e) => aufHaupt(e) && e.name === 'FireAnimationFrame' && e.ph === 'X');
  const bericht = {
    szenario: SZENARIO, drossel: DROSSEL, format: `${BREITE}×${HOEHE} @${DPR}`, lage: lage && JSON.parse(lage),
    aufgaben: aufgaben.length, lang: lange.length, ueber100: lange.filter((a) => a.d > 100).length, laengste: lange.slice(0, 1).map((a) => a.d.toFixed(0))[0] ?? null,
    speicherbereinigung: { anzahl: gc.length, summeMs: Math.round(gc.reduce((s, e) => s + e.dur / 1000, 0)), laengste: Math.round(Math.max(0, ...gc.map((e) => e.dur / 1000))), ueber50: gc.filter((e) => e.dur / 1000 > 50).length },
    animationFrames: bilder.length,
    langeAufgaben: lange.slice(0, 12).map((a) => ({ ms: Math.round(a.d), bei: ((a.t - (aufgaben[0]?.t ?? a.t)) / 1e6).toFixed(1) + ' s', ...inAufgabe(a) })),
    // the whole run: where the main thread spent its time, by function (its own time, in ms of the slowed CPU)
    gesamt: (() => {
      const selbst = new Map(); let vorher = profile.startTime;
      profile.samples.forEach((id, i) => { const dt = profile.timeDeltas[i] / 1000; const n = knoten.get(id), k = name(n); if (!/^\((idle|program|root)\)/.test(k)) selbst.set(k, (selbst.get(k) ?? 0) + dt); vorher += profile.timeDeltas[i]; });
      return [...selbst].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => `${Math.round(v)} ms ${k}`);
    })(),
  };
  const text = JSON.stringify(bericht, null, 1);
  if (AUS) writeFileSync(AUS, text);
  console.log(text);
} finally {
  try { ws?.close(); } catch { /* gone */ }
  chrome.kill(); await warte(500);
  rmSync(profil, { recursive: true, force: true });
}
