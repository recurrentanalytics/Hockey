// Die Messfahrt: eine feste Runde durch die Welt, auf jedem Gerät gleich, damit Messungen vergleichbar sind
// (docs/PERFORMANCE_TEST.md, Abschnitt G). Nur mit „welt.html?fps&messfahrt“; braucht die Anzeige aus fps.js.
//
//   1. 10 s stehen in der Fahransicht           (3d-steht)
//   2. 15 s im Kreis fahren                       (3d-bewegt)
//   3. 10 s im Überblick bis gut 2 km hinaus      (3d-weit)
//   4. 15 s in Iso im Kreis fahren                (iso)
//   5.  8 s Iso ganz weit hinaus                  (iso-weit)
//   6. 4 Wechsel Fahren ↔ Iso                     (wechsel)
//
// Am Ende erscheint der Bericht zum Kopieren. Das Hockeyspiel (Szenario 7) misst man von Hand.

export const RUNDE = [
  { name: '3d-steht', sekunden: 10 },
  { name: '3d-bewegt', sekunden: 15 },
  { name: '3d-weit', sekunden: 10 },
  { name: 'iso', sekunden: 15 },
  { name: 'iso-weit', sekunden: 8 },
  { name: 'wechsel', anzahl: 4 },
];

/**
 * Die Engpass-Suche (`?fps&messfahrt=engpass`): dieselbe Fahrt je 12 s, einmal mit allem, dann jeweils ohne einen
 * Posten. Was am meisten Zeit spart, ist der Engpass auf diesem Gerät. Die Bildstufe bleibt dabei fest.
 */
export const ENGPASS = [
  { name: 'alles', an: () => () => {} },
  { name: 'ohne-schatten', an: (w) => { const v = w.viewer.shadows; w.viewer.shadows = false; return () => { w.viewer.shadows = v; }; } },
  { name: 'ohne-google', an: (w) => { const t = []; const p = w.viewer.scene.primitives; for (let i = 0; i < p.length; i++) { const x = p.get(i); if (x && 'tilesLoaded' in x && x.show) { x.show = false; t.push(x); } } return () => { for (const x of t) x.show = true; }; } },
  { name: 'ohne-leute', an: (w) => { const s = w.sources?.bibliothek; const v = s?.show; if (s) s.show = false; return () => { if (s) s.show = v; }; } },
  { name: 'ohne-farbkorrektur', an: (w) => { const st = w.viewer.scene.postProcessStages, aus = []; for (let i = 0; i < st.length; i++) { const x = st.get(i); if (x.enabled) { x.enabled = false; aus.push(x); } } return () => { for (const x of aus) x.enabled = true; }; } },
  { name: 'halbe-aufloesung', an: (w) => { const v = w.viewer.resolutionScale; w.viewer.resolutionScale = v * 0.5; return () => { w.viewer.resolutionScale = v; }; } },
];

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const bis = async (f, ms = 120000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw new Error('Zeit überschritten'); await warte(200); } };

async function fahre() {
  const M = () => window.boniMessung;
  const meldung = (t) => { const el = document.getElementById('meldung'); if (el) { el.hidden = false; el.textContent = `Messfahrt: ${t}`; } };
  await bis(() => window.welt?.haeuser?.primitive?.ready && window.welt?.spieler && M(), 300000);
  // past the approach and the landing, if they are shown
  document.getElementById('ueberspringen')?.click();
  await warte(1500);
  if (document.body.classList.contains('gelandet')) document.getElementById('los')?.click();
  await warte(3000);
  const w = window.welt, sp = w.spieler, kamera = w.viewer.camera;
  const fertig = () => bis(() => !w.kameraFahrt?.laeuft, 60000);
  const kreis = async (sekunden) => { const t0 = performance.now(); while (performance.now() - t0 < sekunden * 1000) { const a = ((performance.now() - t0) / 1000) * 0.9; sp.beruehre([Math.sin(a), Math.cos(a)]); await warte(50); } sp.beruehre([0, 0]); };
  M().neu();
  if (new URLSearchParams(location.search).get('messfahrt') === 'engpass') return engpass(w, kreis, fertig, meldung);
  meldung('stehen'); w.view('fahren'); await fertig(); M().zwinge('3d-steht'); await warte(RUNDE[0].sekunden * 1000);
  meldung('fahren'); M().zwinge('3d-bewegt'); await kreis(RUNDE[1].sekunden);
  meldung('weit hinaus'); M().zwinge('zwischen'); w.view('schraeg'); await fertig(); await warte(500);
  M().zwinge('3d-weit');
  { const t0 = performance.now(); while (performance.now() - t0 < RUNDE[2].sekunden * 1000) { if ((kamera.positionCartographic?.height ?? 0) < 2200) kamera.moveBackward(40); w.viewer.scene.requestRender(); await warte(30); } }
  meldung('Iso'); M().zwinge('zwischen'); w.view('iso'); await fertig(); M().zwinge('iso'); await kreis(RUNDE[3].sekunden);
  meldung('Iso weit'); M().zwinge('zwischen'); const stufe = w.iso.stufe; for (let i = 0; i < 12; i++) w.iso.zoom(-1);
  M().zwinge('iso-weit'); { const t0 = performance.now(); while (performance.now() - t0 < RUNDE[4].sekunden * 1000) { w.iso.dreh(((performance.now() - t0) / 2000 | 0) % 2 ? 1 : -1); await warte(1000); } }
  M().zwinge('zwischen'); while (w.iso.stufe < stufe) w.iso.zoom(1);
  meldung('Wechsel');
  for (let i = 0; i < RUNDE[5].anzahl; i++) { M().zwinge('wechsel'); w.view(i % 2 ? 'iso' : 'fahren'); await fertig(); M().zwinge('zwischen'); await warte(1500); }
  M().zwinge(null);
  const b = M().bericht();
  delete b.abschnitte.zwischen;
  b.notiz = 'Messfahrt (src/diag/messfahrt.js)';
  window.boniMessfahrt = b;
  zeige(b);
  meldung('fertig – Bericht kopieren');
}

async function engpass(w, kreis, fertig, meldung) {
  const M = window.boniMessung, stufe = w.leistung?.stufe;
  w.setzeStufe?.(['voll', 'mittel', 'sparsam'].indexOf(stufe)); // the level held still while measuring
  w.view('fahren'); await fertig();
  for (const v of ENGPASS) {
    meldung(`Engpass: ${v.name}`);
    const zurueck = v.an(w); w.viewer.scene.requestRender();
    M.zwinge('zwischen'); await warte(1500);
    M.zwinge(v.name); await kreis(12);
    M.zwinge('zwischen'); zurueck();
  }
  M.zwinge(null);
  const b = M.bericht(); delete b.abschnitte.zwischen;
  b.notiz = `Engpass-Suche (src/diag/messfahrt.js), Bildstufe ${stufe}`;
  window.boniMessfahrt = b; zeige(b); meldung('fertig – Bericht kopieren');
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
