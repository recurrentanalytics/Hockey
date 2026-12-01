// Das Hockeylabor (docs/hockey/PLAN.md, Stufe A): Schieberegler für die Werte des Fahrens (SKATE) und des Schusses
// (SHOT), live im laufenden Spiel; „Messen“ zeigt das Gefühl in Zahlen (src/diag/hockeygefuehl.js), „Kopieren“ legt
// die Werte als JSON in die Zwischenablage. Nur mit test.html?hockeylabor; ändert nichts dauerhaft.
import { SKATE, SHOT, RINK } from '../config.js';
import { Skater } from '../world/skater.js';
import { miss } from '../diag/hockeygefuehl.js';

/** The sliders: [object, key, min, max, step, words]. Keys a later stage adds show only when the object has them. */
const REGLER = [
  [SKATE, 'accel', 4, 30, 0.5, 'Antritt (m/s²)'],
  [SKATE, 'maxSpeed', 3, 12, 0.1, 'Höchsttempo (m/s)'],
  [SKATE, 'sprintSpeed', 3, 14, 0.1, 'Sprint (m/s)'],
  [SKATE, 'glideDrag', 0, 3, 0.05, 'Gleiten mit Stick (1/s)'],
  [SKATE, 'brakeDrag', 0, 8, 0.1, 'Ausrollen ohne Stick (1/s)'],
  [SKATE, 'grip', 0, 15, 0.1, 'Seitenhaftung (1/s)'],
  [SKATE, 'kurveLangsam', 0.5, 15, 0.1, 'Drehen langsam (rad/s)'],
  [SKATE, 'kurveSchnell', 0.5, 15, 0.1, 'Drehen schnell (rad/s)'],
  [SKATE, 'stopp', 2, 40, 0.5, 'Hockey-Stopp (m/s²)'],
  [SKATE, 'uebersetzen', 0, 6, 0.1, 'Übersetzen (m/s²)'],
  [SHOT, 'minSpeed', 4, 30, 0.5, 'Schuss min (m/s)'],
  [SHOT, 'maxSpeed', 10, 45, 0.5, 'Schuss max (m/s)'],
  [SHOT, 'chargeTime', 0.2, 2, 0.05, 'Aufladen (s)'],
];
const ANFANG = { SKATE: { ...SKATE }, SHOT: { ...SHOT } };

const kasten = document.createElement('div');
kasten.id = 'hockeylabor';
kasten.style.cssText = 'position:fixed;right:6px;top:6px;z-index:2147483646;width:min(300px,46vw);max-height:92vh;overflow:auto;background:#0e0f1aee;color:#f4f1e8;border:2px solid #ffd23f;border-radius:10px;padding:8px;font:12px/1.3 system-ui,sans-serif';
const kopf = document.createElement('div');
kopf.innerHTML = '<b>Hockeylabor</b> <small>(live, nur dieses Fenster)</small>';
kasten.append(kopf);
const ausgabe = document.createElement('pre');
ausgabe.style.cssText = 'white-space:pre-wrap;margin:6px 0 0;font:11px/1.3 ui-monospace,monospace;color:#cfe';
for (const [obj, key, min, max, step, worte] of REGLER) {
  if (!(key in obj)) continue;
  const zeile = document.createElement('label');
  zeile.style.cssText = 'display:block;margin:4px 0';
  const wert = document.createElement('span');
  const regler = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value: obj[key] });
  regler.style.cssText = 'width:100%';
  const zeige = () => { wert.textContent = ` ${obj[key]}`; };
  regler.oninput = () => { obj[key] = Number(regler.value); zeige(); };
  zeile.append(worte, wert, regler); zeige();
  kasten.append(zeile);
}
// keep the game's own keys from reacting while a slider has the focus
for (const art of ['keydown', 'keyup']) kasten.addEventListener(art, (e) => e.stopPropagation(), true);
const knopf = (text, fn) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text }); b.style.cssText = 'margin:6px 6px 0 0;font:600 12px system-ui;padding:5px 9px'; b.onclick = () => fn(b); kasten.append(b); return b; };
const werte = () => ({ SKATE: { ...SKATE }, SHOT: { ...SHOT } });
knopf('Messen', () => {
  // measured on a skater of its own, off the court's game: the match itself is not disturbed
  const m = miss({ Skater, SKATE, RINK });
  ausgabe.textContent = `Antritt bis 90 %: ${m.antritt_s} s\nAusrollen: ${m.ausrollen_m} m\nStick zurück (Stopp): ${m.stopp_m} m\n` +
    Object.entries(m.wende).map(([v, w]) => `Kurve bei ${v} m/s: Radius ${w.radius_m} m, Tempoverlust ${Math.round(w.tempoverlust * 100)} %`).join('\n');
});
knopf('Kopieren', async (b) => { const t = JSON.stringify(werte(), null, 1); try { await navigator.clipboard.writeText(t); b.textContent = 'Kopiert ✓'; } catch { console.log(t); b.textContent = 'In der Konsole'; } setTimeout(() => { b.textContent = 'Kopieren'; }, 2000); });
knopf('Zurücksetzen', () => { Object.assign(SKATE, ANFANG.SKATE); Object.assign(SHOT, ANFANG.SHOT); kasten.remove(); import(`./labor.js?${Date.now()}`); });
kasten.append(ausgabe);
document.body.append(kasten);
