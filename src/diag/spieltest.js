// Spieltest-Mitschrift (docs/SPIELTEST.md): nur mit „welt.html?spieltest“. Zählt still auf dem Gerät mit, was das
// Kind tut, damit die Beobachtung nicht vom Gedächtnis abhängt. Nichts wird übertragen oder dauerhaft gespeichert:
// ein Neuladen fängt von vorn an. Am Ende zeigt ein kleiner Knopf unten rechts die Zeitleiste zum Abschreiben.
//
// Was mitgezählt wird: Sekunden bis zur ersten Bewegung, erste Begegnung, jede Begegnung mit Zeit, Ansichtswechsel,
// Spiele (begonnen, beendet, Revanche), Zeit je Ansicht, Menü und Hilfe geöffnet.

export function neueMitschrift(start = 0) { return { start, ereignisse: [], ansichten: {}, letzteAnsicht: null, seit: start }; }
/** Ein Ereignis mit der Zeit seit dem Start (Sekunden). */
export function notiere(m, jetzt, was) { m.ereignisse.push({ t: Math.round((jetzt - m.start) / 1000), was }); return m; }
/** Die Zeitleiste als Text zum Abschreiben, mit der Zeit je Ansicht. */
export function zusammenfassung(m, jetzt) {
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const je = { ...m.ansichten }; if (m.letzteAnsicht) je[m.letzteAnsicht] = (je[m.letzteAnsicht] ?? 0) + (jetzt - m.seit);
  return [`Spieltest, Dauer ${mmss(Math.round((jetzt - m.start) / 1000))}`, ...m.ereignisse.map((e) => `${mmss(e.t)}  ${e.was}`),
    'Zeit je Ansicht: ' + Object.entries(je).map(([a, ms]) => `${a} ${mmss(Math.round(ms / 1000))}`).join(', ')].join('\n');
}

if (typeof window !== 'undefined') {
  const m = neueMitschrift(performance.now());
  let ab = null, bewegt = false, erlebt = new Set(), imSpiel = false, spiele = 0, menue = false, hilfe = false;
  setInterval(() => {
    const w = window.welt, jetzt = performance.now();
    if (!w?.spieler) return;
    const a = w.ansicht;
    if (a !== m.letzteAnsicht) { if (m.letzteAnsicht) { m.ansichten[m.letzteAnsicht] = (m.ansichten[m.letzteAnsicht] ?? 0) + (jetzt - m.seit); notiere(m, jetzt, `Ansicht: ${a}`); } m.letzteAnsicht = a; m.seit = jetzt; }
    const p = w.spieler.zustand.ab;
    if (ab && !bewegt && Math.hypot(p[0] - ab[0], p[1] - ab[1]) > 0.5) { bewegt = true; notiere(m, jetzt, 'erste Bewegung'); }
    ab = ab ?? [...p];
    for (const k of Object.keys(w.nachmittag?.stand?.erlebt ?? {})) if (!erlebt.has(k)) { erlebt.add(k); notiere(m, jetzt, `Erlebnis: ${k}`); }
    if (w.imSpiel !== imSpiel) { imSpiel = w.imSpiel; if (imSpiel) { spiele++; notiere(m, jetzt, spiele > 1 ? `Spiel ${spiele} begonnen (wieder)` : 'erstes Spiel begonnen'); } else notiere(m, jetzt, 'zurück in der Welt'); }
    const mo = !document.getElementById('menue')?.hidden, ho = !document.getElementById('hilfe')?.hidden;
    if (mo && !menue) notiere(m, jetzt, 'Menü geöffnet'); if (ho && !hilfe) notiere(m, jetzt, 'Hilfe geöffnet');
    menue = mo; hilfe = ho;
  }, 500);
  const knopf = document.body.appendChild(Object.assign(document.createElement('button'), { type: 'button', textContent: '📝' }));
  knopf.title = 'Spieltest: Zeitleiste zeigen';
  knopf.style.cssText = 'position:fixed;right:4px;bottom:4px;z-index:2147483647;opacity:.35;font-size:14px;padding:2px 6px;border-radius:6px;border:1px solid #888;background:#fff';
  knopf.onclick = () => {
    const pre = document.body.appendChild(document.createElement('pre'));
    pre.style.cssText = 'position:fixed;inset:8% 6%;z-index:2147483647;overflow:auto;background:#fff;color:#111;padding:12px;border:2px solid #333;border-radius:8px;font:13px/1.4 ui-monospace,monospace;white-space:pre-wrap';
    pre.textContent = zusammenfassung(m, performance.now()) + '\n\n(antippen schließt)';
    pre.onclick = () => pre.remove();
  };
}
