// Leistungsanzeige für Gerätetests (docs/PERFORMANCE_TEST.md). Wird nur geladen, wenn die Adresse
// „?fps“ enthält (siehe index.html, test.html, welt.html); sonst existiert dieses Modul im Spiel nicht.
//
// Messmethode: ein eigener requestAnimationFrame-Takt misst den Abstand zwischen zwei Bildern, die
// der Browser tatsächlich ausgibt. Das erfasst Spiel-Canvas und 3D-Ansicht zusammen, denn beide
// zeichnen im selben Bildtakt. Die Werte werden in einem Ringpuffer gesammelt und nur einmal pro
// Sekunde als Text angezeigt. Pausen (Tab im Hintergrund, Bildschirm aus) zählen nicht mit.
// Nichts wird gespeichert oder übertragen.
//
// In der Welt (welt.html) zählt jedes Bild zusätzlich zu einem Abschnitt: 3D stehend, in Bewegung, weit draußen,
// Iso, Iso weit, mitten im Wechsel, im Spiel (messung.js, abschnitt). „Kopieren“ legt einen Bericht mit Gerät,
// Einstellungen, Ladezeit und den Werten je Abschnitt in die Zwischenablage. Mit „?fps&messfahrt“ fährt eine
// feste Messrunde von selbst ab (messfahrt.js).
import { auswerten, abschnitt, sammler, bericht, gerundet } from './messung.js';

const BUF = 8192;                     // reicht für > 60 s bei 120 Hz
const dts = new Float32Array(BUF);    // Bildabstände in ms
let n = 0;                            // Bilder seit dem letzten Neustart
let total = 0;                        // gemessene Zeit seit dem Neustart (ms)
let last = 0, skipNext = true;        // erstes Bild nach Start oder Pause nicht werten
let pauses = 0;                       // Unterbrechungen durch Hintergrund oder Sperrbildschirm
let secFrames = [];                   // Zeitstempel der Bilder der letzten Sekunde
let cesiumFrames = [], cesiumHooked = false;
let gpu = null;

const box = document.createElement('div');
box.id = 'fpsDiag';
box.setAttribute('aria-live', 'off');
box.style.cssText = [
  // top left below the weather button: away from the touch stick (bottom left) and the score (top centre)
  'position:fixed', 'left:6px', 'top:76px', 'z-index:2147483647', 'max-width:min(70vw,440px)', 'overflow:hidden',
  `font:${innerHeight < 500 ? 10 : 12}px/1.3 ui-monospace,Menlo,Consolas,"Roboto Mono",monospace`, 'color:#e8ffe8',
  'background:rgba(8,10,16,0.82)', 'border:1px solid #3a6', 'border-radius:8px', 'padding:6px 8px',
  'pointer-events:none', 'white-space:pre', 'user-select:none', '-webkit-user-select:none',
].join(';');
const text = document.createElement('div');
text.style.cssText = 'overflow:hidden;text-overflow:ellipsis';
// small screens start with the measurements only; "Details" adds screen, 3D and GPU
let details = innerHeight >= 500;
const button = (label, action) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.style.cssText = 'pointer-events:auto;margin:5px 6px 0 0;font:600 12px system-ui,sans-serif;padding:5px 9px;border-radius:6px;border:1px solid #6c6;background:#1d3a24;color:#fff;touch-action:manipulation';
  // the game listens for pointer and key events on the window: keep the button's taps to itself
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) {
    b.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'click') action(b); }, { passive: ev.startsWith('touch') });
  }
  return b;
};
const reset = button('Neu messen', () => { restart(); render(); });
const more = button(details ? 'Weniger' : 'Details', (b) => { details = !details; b.textContent = details ? 'Weniger' : 'Details'; render(); });
const kopie = button('Kopieren', async (b) => {
  const t = JSON.stringify(berichtJetzt(), null, 1);
  try { await navigator.clipboard.writeText(t); b.textContent = 'Kopiert ✓'; } catch { console.log(t); b.textContent = 'In der Konsole'; }
  setTimeout(() => { b.textContent = 'Kopieren'; }, 2500);
});
box.append(text, reset, more, kopie);
const mount = () => (document.body ? document.body.appendChild(box) : requestAnimationFrame(mount));
mount();

function restart() {
  n = 0; total = 0; pauses = 0; skipNext = true; secFrames = []; cesiumFrames = []; je.leeren();
  window.welt3?.zaehlerNeu?.(); // the probe's counters start afresh with the measurement
}

// ------------------------------------------------------------------ Abschnitte (Welt)
const je = sammler();
let gezwungen = null, ladezeit = null, abschnittJetzt = null;
const vorher = { x: 0, y: 0, z: 0, h: 0 };
/** Was die Welt gerade zeigt: für die Zuordnung eines Bildes zu einem Abschnitt. Ohne Welt: null. */
function lage() {
  if (window.welt3?.lage) return window.welt3.lage; // the Three.js probe (welt-three.html) says it itself
  const w = window.welt, v = w?.viewer;
  if (!v?.camera) return null;
  const c = v.camera, p = c.positionWC;
  const bewegt = Math.abs(p.x - vorher.x) + Math.abs(p.y - vorher.y) + Math.abs(p.z - vorher.z) > 0.02 || Math.abs(c.heading - vorher.h) > 1e-4;
  vorher.x = p.x; vorher.y = p.y; vorher.z = p.z; vorher.h = c.heading;
  const ortho = c.frustum && c.frustum.fovy === undefined;
  const weit = ortho ? (c.frustum.width ?? 0) > 600 : (c.positionCartographic?.height ?? 0) - 60 > 400;
  return { imSpiel: !!w.imSpiel, ansicht: w.ansicht, wechsel: !!w.kameraFahrt?.laeuft, bewegt, weit };
}
// for the measuring run (messfahrt.js): name the section yourself, and get the report
window.boniMessung = {
  zwinge(name) { gezwungen = name; },
  bericht: () => berichtJetzt(),
  neu: () => restart(),
};
function berichtJetzt() {
  const v = window.welt?.viewer, ce = cesiumInfo(performance.now());
  const google = window.welt?.LAYERS?.find?.((l) => l.id === 'google')?.on ?? window.welt3?.kacheln?.istAn;
  return bericht({
    geraet: { ua: navigator.userAgent, bildschirm: `${screen.width}×${screen.height}`, fenster: `${innerWidth}×${innerHeight}`, dpr: devicePixelRatio || 1, gpu: gpuName(), hz: stats()?.hz ?? null },
    einstellungen: { seite: location.pathname.split('/').pop(), adresse: location.search, aufloesung3d: ce?.size ?? null, faktor: v?.resolutionScale ?? null, schatten: ce?.shadows ?? null, msaa: ce?.msaa ?? null, google: !!google, szene: window.welt?.szene?.name ?? null, bildstufe: window.welt?.leistung?.stufe ?? null, automatisch: window.welt?.leistung?.automatisch ?? null },
    ladezeit,
    abschnitte: { gesamt: auswerten(dts.subarray(0, Math.min(n, BUF))), ...je.auswertung() },
    zaehler: window.welt3?.zaehler ?? null,
  });
}

document.addEventListener('visibilitychange', () => {
  // a hidden page gets no frames (or very few); the gap until it comes back is not a stutter
  if (document.hidden) pauses++;
  skipNext = true;
});

function frame(now) {
  if (!document.hidden) {
    if (!skipNext) {
      const dt = now - last;
      dts[n % BUF] = dt;
      n++;
      total += dt;
      const l = gezwungen ? null : lage();
      abschnittJetzt = gezwungen ?? (l ? abschnitt(l) : null);
      if (abschnittJetzt) je.add(abschnittJetzt, dt);
    }
    skipNext = false;
    last = now;
    secFrames.push(now);
    if (ladezeit === null && window.welt?.haeuser?.primitive?.ready && !document.body.classList.contains('laedt')) ladezeit = now; // Szenario 1: geöffnet bis die Welt steht
    while (secFrames.length && now - secFrames[0] > 1000) secFrames.shift();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ------------------------------------------------------------------ Auswertung

function stats() {
  const k = auswerten(dts.subarray(0, Math.min(n, BUF)));
  return k && { avg: (n * 1000) / total, p99: k.p99, p50: k.p50, max: k.max, low1: k.low1, hz: k.hz, longShare: k.ruckler, hitch: k.haenger };
}

function gpuName() {
  if (gpu !== null) return gpu;
  gpu = 'nicht auslesbar';
  try {
    // prefer the 3D view's own context; otherwise a throw-away one that is released at once
    const v = window.welt?.viewer;
    let gl = v?.scene?.context?._gl, temp = null;
    if (!gl) { temp = document.createElement('canvas'); gl = temp.getContext('webgl2') || temp.getContext('webgl'); }
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || gpu;
      if (temp) gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* stays "nicht auslesbar" */ }
  return gpu;
}

function cesiumInfo(now) {
  const v = window.welt?.viewer;
  if (!v?.scene) return null;
  const sc = v.scene;
  if (!cesiumHooked) { sc.postRender.addEventListener(() => cesiumFrames.push(performance.now())); cesiumHooked = true; }
  while (cesiumFrames.length && now - cesiumFrames[0] > 1000) cesiumFrames.shift();
  let tiles = null;
  for (let i = 0; i < sc.primitives.length; i++) {
    const p = sc.primitives.get(i);
    if (p && 'tilesLoaded' in p) { tiles = p; break; }
  }
  const c = sc.canvas;
  return {
    size: `${c.width}×${c.height}`,
    scale: v.resolutionScale,
    mode: sc.requestRenderMode ? 'nur bei Bedarf' : 'durchgehend',
    perSec: cesiumFrames.length,
    shadows: v.shadows ? 'an' : 'aus',
    msaa: sc.msaaSamples ?? '?',
    tiles: tiles ? (tiles.tilesLoaded ? 'geladen' : 'lädt') : '–',
  };
}

const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–');
const f0 = (x) => (Number.isFinite(x) ? Math.round(x).toString() : '–');
const mmss = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function render() {
  const now = performance.now();
  const st = stats();
  const dpr = window.devicePixelRatio || 1;
  const game = document.getElementById('screen');
  const lines = [];
  lines.push(`FPS ${String(secFrames.length).padStart(3)}   Ø ${st ? f1(st.avg) : '–'}   1%-Low ${st ? f0(st.low1) : '–'}`);
  lines.push(`Bild ${st ? f1(st.p50) : '–'} ms (Median)  99% ${st ? f1(st.p99) : '–'} ms  max ${st ? f0(st.max) : '–'} ms`);
  lines.push(`Ruckler ${st ? (st.longShare * 100).toFixed(1) : '–'} %   Hänger >100 ms: ${st ? st.hitch : 0}   Takt ~${st ? st.hz : '?'} Hz`);
  lines.push(`Messzeit ${mmss(total)}   Bilder ${n}${pauses ? `   Pausen ${pauses}` : ''}${ladezeit !== null ? `   Laden ${f1(ladezeit / 1000)} s` : ''}`);
  if (abschnittJetzt) lines.push(`Abschnitt ${abschnittJetzt}${gezwungen ? ' (Messfahrt)' : ''}`);
  if (!details) { text.textContent = lines.join('\n'); return; }
  for (const [name, k] of Object.entries(je.auswertung())) { const r = gerundet(k); lines.push(`  ${name.padEnd(9)} ${f0(r.fps)} fps  99% ${r.p99} ms  Ruckler ${(r.ruckler * 100).toFixed(1)} %  Hänger ${r.haenger}`); }
  lines.push(`Bildschirm ${screen.width}×${screen.height}  Fenster ${innerWidth}×${innerHeight}  DPR ${+dpr.toFixed(2)}`);
  if (game) lines.push(`Spiel-Canvas ${game.width}×${game.height}${game.style.display === 'none' ? ' (verborgen)' : ''}`);
  const ce = cesiumInfo(now);
  if (ce) {
    lines.push(`3D ${ce.size}  Faktor ${ce.scale}  MSAA ${ce.msaa}  Schatten ${ce.shadows}`);
    lines.push(`3D zeichnet ${ce.mode}: ${ce.perSec}/s   Kacheln ${ce.tiles}`);
  } else if (location.pathname.endsWith('welt.html')) lines.push('3D noch nicht gestartet');
  lines.push(`GPU ${gpuName()}`);
  const scene = window.app?.top?.constructor?.name;
  const surf = document.getElementById('surface')?.textContent;
  if (scene || surf) lines.push(`${scene ? `Szene ${scene}` : ''}${surf ? `  Platz: ${surf}` : ''}`);
  text.textContent = lines.join('\n');
}
setInterval(render, 1000);
render();

// the city's measuring run in the Three.js world (welt.html?fps&messfahrt=stadt): src/diag/stadtfahrt.js
if (new URLSearchParams(location.search).get('messfahrt') === 'stadt') import('./stadtfahrt.js');
