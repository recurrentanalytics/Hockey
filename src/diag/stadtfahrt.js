// Die Messfahrt der weißen Stadt (TECHNICAL_DEBT T21, Review R4): eine feste Runde in der Three.js-Welt, auf jedem
// Gerät gleich. Nur mit „welt.html?fps&messfahrt=stadt“ (fps.js lädt sie). Gemessen wird, was die ganze Stadt kostet:
// Bildzeiten je Abschnitt, dazu nach jedem Abschnitt, wie viel geladen ist (Kacheln, Dreiecke, Grafikspeicher,
// JavaScript-Speicher, übertragene Daten der Stadt).
//
//   1. 10 s im Viertel stehen (Fahransicht)              viertel
//   2. 15 s Überblick in gut 1,5 km Abstand              ueber-nah      (die ferne Stadt kommt dazu)
//   3. 15 s Überblick in gut 8 km Abstand                ueber-weit     (fast die ganze Stadt)
//   4. eine Fahrt über die Stadt zum Bahnhof und zurück  stadtfahrt     (wie der Schulweg in Kapitel 1)
//   5. 10 s wieder im Viertel stehen                     viertel-danach (zieht die geladene Stadt etwas nach?)
//
// Am Ende erscheint der Bericht zum Kopieren.
import { fahrtKamera } from '../rpg/hannover.js';

/** The run's sections, in order. */
export const STADTRUNDE = [
  { name: 'viertel', sekunden: 10 },
  { name: 'ueber-nah', sekunden: 15, abstand: 1500 },
  { name: 'ueber-weit', sekunden: 15, abstand: 8000 },
  { name: 'stadtfahrt' },
  { name: 'viertel-danach', sekunden: 10 },
];
/** The trip: from the court to about the main station and back (local metres east/north of the court). */
export const ZIEL = [-1700, -2600];

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const bis = async (f, ms = 300000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw new Error('Zeit überschritten'); await warte(250); } };
const mb = (b) => Math.round((b / 1048576) * 10) / 10;

/** What is loaded now: the city's tiles and triangles, the graphics memory, the script heap, the city's data fetched. */
function stand(w) {
  const s = w.stadt?.info?.() ?? null, m = w.renderer?.info?.memory, heap = performance.memory;
  const daten = performance.getEntriesByType('resource').filter((e) => e.name.includes('/welt/stadt/'));
  return {
    stadt: s && { dreiecke: s.dreiecke, fern: s.fern, ganz: s.ganz, stufe: s.stufe },
    grafik: m ? { geometrien: m.geometries, texturen: m.textures } : null,
    js_mb: heap ? mb(heap.usedJSHeapSize) : null, // (Chrome only)
    stadt_daten_mb: mb(daten.reduce((a, e) => a + (e.transferSize || e.encodedBodySize || 0), 0)),
    stadt_dateien: daten.length,
  };
}

async function fahre() {
  const M = () => window.boniMessung, w0 = () => window.welt3;
  const meldung = (t) => { const el = document.getElementById('meldung'); if (el) { el.hidden = false; el.textContent = `Messfahrt Stadt: ${t}`; } };
  await bis(() => w0()?.lage && !document.body.classList.contains('laedt') && M());
  meldung('Welt steht'); await warte(4000);
  const w = w0(), leinwand = document.getElementById('drei');
  if (!w.stadt) throw new Error('keine weiße Stadt in dieser Welt');
  const abstand = () => w.blick.ueber.abstand;
  /** Zoom the overview with the wheel (the way a person does) until the camera is `ziel` metres out, or back in. */
  const zoome = async (ziel) => {
    for (let i = 0; i < 80; i++) {
      const a = abstand(); if (Math.abs(Math.log(a / ziel)) < 0.15) return;
      leinwand.dispatchEvent(new WheelEvent('wheel', { deltaY: a < ziel ? 300 : -300, clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true, cancelable: true }));
      await warte(250);
    }
  };
  const halte = async (name, sekunden) => { M().zwinge(name); await warte(sekunden * 1000); M().zwinge('zwischen'); };
  const staende = {};
  M().neu();
  meldung('Viertel'); w.view('fahren'); await warte(2500); await halte('viertel', STADTRUNDE[0].sekunden); staende.viertel = stand(w);
  meldung('Überblick nah'); w.view('schraeg'); await warte(2500); await zoome(STADTRUNDE[1].abstand); await warte(1500);
  await halte('ueber-nah', STADTRUNDE[1].sekunden); staende['ueber-nah'] = stand(w);
  meldung('Überblick weit'); await zoome(STADTRUNDE[2].abstand); await warte(1500);
  await halte('ueber-weit', STADTRUNDE[2].sekunden); staende['ueber-weit'] = stand(w);
  meldung('Überblick zurück'); await zoome(300); w.view('fahren'); await warte(2500);
  meldung('Fahrt über die Stadt');
  for (const [von, nach] of [[[0, 0], ZIEL], [ZIEL, [0, 0]]]) {
    M().zwinge('stadtfahrt'); await w.kamerafahrt(fahrtKamera(von, nach, 'bahn').kamera); M().zwinge('zwischen'); await warte(1000);
  }
  staende.stadtfahrt = stand(w);
  meldung('Viertel danach'); w.view('fahren'); await warte(2500); await halte('viertel-danach', STADTRUNDE[4].sekunden); staende['viertel-danach'] = stand(w);
  M().zwinge(null);
  const b = M().bericht();
  delete b.abschnitte.zwischen;
  b.stadt = staende;
  b.notiz = 'Messfahrt der weißen Stadt (src/diag/stadtfahrt.js)';
  window.boniMessfahrt = b;
  zeige(b);
  meldung('fertig – Bericht kopieren');
}

function zeige(b) {
  const kasten = document.body.appendChild(document.createElement('div'));
  kasten.style.cssText = 'position:fixed;inset:10% 5%;z-index:2147483647;background:#0e0f1af2;color:#e8ffe8;border:2px solid #3a6;border-radius:10px;padding:10px;overflow:auto;font:12px/1.35 ui-monospace,Menlo,monospace;white-space:pre';
  const knopf = kasten.appendChild(document.createElement('button'));
  knopf.textContent = 'Bericht kopieren'; knopf.style.cssText = 'display:block;margin-bottom:8px;font:600 14px system-ui;padding:8px 12px';
  knopf.onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(b, null, 1)); knopf.textContent = 'Kopiert ✓'; } catch { knopf.textContent = 'Bitte von Hand markieren'; } };
  kasten.appendChild(document.createTextNode(JSON.stringify(b, null, 1)));
}

if (typeof window !== 'undefined') fahre().catch((e) => { console.error(e); const el = document.getElementById('meldung'); if (el) { el.hidden = false; el.textContent = `Messfahrt abgebrochen: ${e.message}`; } });
