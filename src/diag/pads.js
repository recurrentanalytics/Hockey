// Controller check (?pads on welt.html or index.html): a small box top right shows every gamepad the browser hands
// over (its name, layout, buttons held, sticks) and what the world reads from it (steuerpult.js: ok, start, back,
// the drive direction). For finding out why a real pad does nothing; it changes nothing in the game.
import { lies } from '../welt/steuerpult.js';

const box = Object.assign(document.createElement('pre'), { id: 'padsDiag' });
Object.assign(box.style, {
  position: 'fixed', right: '8px', top: '60px', zIndex: '99', margin: '0', padding: '8px 10px', maxWidth: '46vw',
  background: '#0e0f1aee', color: '#f3e8cf', font: '12px/1.4 ui-monospace, Menlo, monospace', borderRadius: '8px',
  border: '2px solid #ffd23f', pointerEvents: 'none', whiteSpace: 'pre-wrap',
});
document.body.append(box);

let verbunden = 0, getrennt = 0;
addEventListener('gamepadconnected', () => { verbunden++; });
addEventListener('gamepaddisconnected', () => { getrennt++; });

const zwei = (v) => (Math.abs(v) < 0.005 ? ' 0.00' : (v < 0 ? '' : ' ') + v.toFixed(2));
function zeichne() {
  let pads = [];
  try { pads = [...(navigator.getGamepads?.() ?? [])].filter(Boolean); } catch (e) { box.textContent = `getGamepads: ${e.message}`; requestAnimationFrame(zeichne); return; }
  const zeilen = [`Controller-Check · sichtbar: ${document.visibilityState} · Fokus: ${document.hasFocus() ? 'ja' : 'nein'}`,
    `Ereignisse: verbunden ${verbunden}, getrennt ${getrennt}`];
  if (!pads.length) zeilen.push('', 'Kein Controller gemeldet.', 'Einmal einen Knopf drücken, während dieses Fenster vorn ist.');
  for (const p of pads) {
    const gedrueckt = [...p.buttons].map((b, i) => (b.pressed || b.value > 0.5 ? i : null)).filter((i) => i != null);
    let s = null; try { s = lies(p); } catch (e) { s = { fehler: e.message }; }
    zeilen.push('', `#${p.index} ${p.id}`, `Layout: ${p.mapping || '(roh)'} · Knöpfe ${p.buttons.length} · Achsen ${p.axes.length}`,
      `gedrückt: ${gedrueckt.length ? gedrueckt.join(' ') : '–'}`, `Achsen: ${[...p.axes].map(zwei).join(' ')}`,
      s.fehler ? `gelesen: Fehler ${s.fehler}` : `gelesen: ok ${s.ok ? '●' : '○'} zurück ${s.zurueck ? '●' : '○'} start ${s.start ? '●' : '○'} fahren [${s.fahren.map(zwei).join(',')}]`);
  }
  box.textContent = zeilen.join('\n');
  requestAnimationFrame(zeichne);
}
requestAnimationFrame(zeichne);
