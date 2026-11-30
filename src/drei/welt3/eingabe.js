// Input of the Three.js world (part of src/drei/welt3.js; shared state in ./zustand.js): the keys, the touch pad
// (src/welt/bedienung.js), the gamepad (src/welt/steuerpult.js, hoere), dragging and the wheel, as in the world.
// Full screen from the first press. What the keys and sticks hold now lives in wz (gedrueckt, padWert, stick,
// kameraStick, padSprint, padKippen); the frame (welt3.js) reads it.
import { starteBedienung, naechsteAnsicht, istZug, blickZug, kneifFaktor } from '../../welt/bedienung.js';
import { padNamen } from '../../welt/rahmen.js';
import { hoere } from '../../welt/steuerpult.js';
import { ISO, richtung, sichtBreite } from '../../welt/iso.js';
import { settings } from '../../settings.js';
import { titelSchritt } from './start.js';
import { rad } from './zustand.js';

/** The full-screen button: from the first moment (loading, approach, title); gone once full screen or not possible. */
export function vollbildKnopf() {
  const vk = document.getElementById('vollbildKnopf'), geht = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled !== false);
  const frisch = () => { if (vk) vk.hidden = !geht || !!document.fullscreenElement; };
  if (vk) vk.onclick = () => { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); };
  document.addEventListener('fullscreenchange', frisch); frisch();
}

/** The way the keys held point, [right, up], from the key codes held (arrows or WASD). */
export const tasteRichtung = (gedrueckt) => [(gedrueckt.has('ArrowRight') || gedrueckt.has('KeyD') ? 1 : 0) - (gedrueckt.has('ArrowLeft') || gedrueckt.has('KeyA') ? 1 : 0), (gedrueckt.has('ArrowUp') || gedrueckt.has('KeyW') ? 1 : 0) - (gedrueckt.has('ArrowDown') || gedrueckt.has('KeyS') ? 1 : 0)];

/**
 * A drag of (dx, dy) screen pixels as metres east/north on the ground, for a view at bearing `kursG` and tilt
 * `neigungG` that is `breite` metres wide on a screen `breitePx` pixels wide.
 */
export const amBodenGezogen = (dx, dy, kursG, neigungG, breite, breitePx) => {
  const mpp = breite / breitePx, h = rad(kursG), rechts = [Math.cos(h), -Math.sin(h)], vor = [Math.sin(h), Math.cos(h)], tief = 1 / Math.max(0.2, Math.sin(rad(neigungG)));
  return [-(rechts[0] * dx * mpp) + vor[0] * dy * mpp * tief, -(rechts[1] * dx * mpp) + vor[1] * dy * mpp * tief];
};

/**
 * Starts the touch pad (bedienung.js) at once; the rest in the order the world needs it: `vollbildAbErstemDruck`
 * once the frame (rahmen) stands, `hoereAlles` (keys, gamepad, pointer, wheel, the view and zoom buttons) after the music.
 */
export function starteEingabe(wz) {
  const { Q, kamera, frame } = wz;
  const $ = (id) => document.getElementById(id);
  wz.bedienung = starteBedienung({ Q, ansicht: kamera.ansichtJetzt, view: kamera.view, iso: () => (wz.ansicht === 'iso' ? kamera.iso : null), spieler: () => ({ beruehre(v) { wz.padWert = v; } }),
    imSpiel: () => wz.spiel.imSpiel, geraet: () => ({ art: wz.rahmen?.geraetJetzt ?? 'tastatur', namen: wz.rahmen?.namen ?? padNamen() }) });
  const taste = () => tasteRichtung(wz.gedrueckt);

  // full screen from the first press on (30.11.): a browser lets a page go full screen only from a click, a tap or a key
  // (not from a pad's button); whoever leaves it keeps it left for this visit, the menu brings it back
  function vollbildAbErstemDruck() {
    let vollbildVerlassen = false;
    const vollbildAnfang = (ev) => {
      if (vollbildVerlassen || settings.autoFullscreen === false || Q.has('fenster') || navigator.webdriver || document.fullscreenElement || !document.fullscreenEnabled) return; // (?fenster and the browser tests: none)
      if (ev.type === 'keydown' && ev.key === 'Escape') return;
      document.documentElement.requestFullscreen?.()?.catch?.(() => {});
    };
    for (const art of ['pointerdown', 'keydown']) addEventListener(art, vollbildAnfang, { capture: true });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) vollbildVerlassen = true; wz.rahmen?.frisch?.(); });
  }

  function hoereAlles() {
    const { fahrt, iso } = kamera;
    addEventListener('keydown', (e) => {
      if (document.body.classList.contains('anflug')) { wz.flug?.ueberspringe(); return; } // any key skips the approach
      if (document.body.classList.contains('gelandet')) { // the title: its buttons have the keys; the arrows walk them
        const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
        if (d) { e.preventDefault(); titelSchritt(d); }
        return;
      }
      const geschichte = wz.geschichte;
      if (wz.spiel.imSpiel || wz.rahmen.menue.offen || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return; // the game, the menu or a field have the keys
      if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat && geschichte && !e.target?.closest?.('button, summary, a')) { if (geschichte.aktion()) { e.preventDefault(); return; } } // the story's action: jump, look, dig …
      if (e.key === 'Enter' && !e.repeat && !geschichte && !e.target?.closest?.('button, summary, a')) { wz.starteSpiel(); return; }
      if (e.key === 'Shift') wz.z.sprint = true;
      wz.gedrueckt.add(e.code);
      if (wz.ansicht === 'iso' && (e.key === 'q' || e.key === 'Q')) iso.dreh(-1);
      if (wz.ansicht === 'iso' && (e.key === 'e' || e.key === 'E')) iso.dreh(1);
      const zoomFrei = !geschichte?.sperrt && !document.body.matches('.laedt, .anflug, .gelandet');
      if ((e.key === '+' || e.key === '=') && zoomFrei) kamera.zoomSchritt(1); // + and − one level in every view (zoomstufen.js)
      if (e.key === '-' && zoomFrei) kamera.zoomSchritt(-1);
      if (/^(Arrow|Key[QE])/.test(e.code) || e.key === '+' || e.key === '-') fahrt.beende(); // the player takes over: straight to where the change was going
      if (/^Arrow/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => { wz.gedrueckt.delete(e.code); if (e.key === 'Shift') wz.z.sprint = false; });
    addEventListener('blur', () => { wz.gedrueckt.clear(); wz.z.sprint = false; });
    // a gamepad (steuerpult.js), as in the world: drive, turn and zoom the camera, START opens the menu, the stick walks
    // its rows, the north button changes the view, the confirm button starts the match on the court
    hoere((s, f) => {
      const rahmen = wz.rahmen;
      if (f.irgendein || s.fahren[0] || s.fahren[1] || s.kamera[0] || s.kamera[1]) rahmen.geraet('controller', padNamen(s.stil));
      if (wz.spiel.imSpiel || document.body.classList.contains('laedt')) { wz.stick = [0, 0]; wz.kameraStick = [0, 0]; return; } // the game reads the pad itself
      // the approach: any button skips it; on the title left and right choose, the confirm button or START presses (as in the world)
      if (document.body.classList.contains('anflug')) { if (f.irgendein) wz.flug?.ueberspringe(); return; }
      if (document.body.classList.contains('gelandet')) {
        const d = f.links || f.hoch ? -1 : f.rechts || f.runter ? 1 : 0;
        const k = titelSchritt(d); // (the visible ones only: the story's menu hides „Gleich ein Spiel“ and shows its own)
        if ((f.ok || f.start) && k) k.click();
        return;
      }
      if (f.start) rahmen.menue.zeige(!rahmen.menue.offen, { fokus: true });
      if (rahmen.menue.offen) {
        wz.stick = [0, 0]; wz.kameraStick = [0, 0];
        if (f.hoch) rahmen.menue.schritt(-1);
        if (f.runter) rahmen.menue.schritt(1);
        if (f.ok) rahmen.menue.druecke();
        if (f.zurueck) rahmen.menue.zeige(false);
        return;
      }
      if (f.wechsel) kamera.view(naechsteAnsicht(kamera.ansichtJetzt()));
      if (f.select) wz.bedienung.ueberblick(); // VIEW: the overview on and off (back to the view before)
      if (wz.ansicht === 'iso' && !wz.geschichte?.sperrt) { if (f.l) { fahrt.beende(); iso.dreh(-1); } if (f.r) { fahrt.beende(); iso.dreh(1); } } // the shoulders turn the iso view a quarter
      wz.stick = s.fahren; wz.kameraStick = s.kamera; wz.padSprint = wz.ansicht === 'iso' ? !!s.zr : !!s.r; wz.padKippen = wz.ansicht === 'schraeg' ? (s.r ? 1 : 0) - (s.l ? 1 : 0) : 0;
      if (f.ok) { if (wz.geschichte) wz.geschichte.aktion(); else wz.starteSpiel(); }
    });
    // pointers on the picture, each by its own id (a finger on the pad is none of them): one finger looks round or
    // moves the view, two fingers pinch the driving view; a touch is a drag only past BLICK.schwelle, so a tap stays a tap
    const zeiger = new Map();
    const abstandZw = () => { const [a, b] = [...zeiger.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
    const blickAus = () => { wz.blickGehalten = [...zeiger.values()].some((p) => p.zug) && wz.ansicht === 'fahren'; };
    $('drei').addEventListener('pointerdown', (ev) => { zeiger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, zug: ev.pointerType === 'mouse' }); fahrt.beende(); wz.blick.ruhe = 0; blickAus(); });
    const los = (ev) => { if (zeiger.delete(ev.pointerId)) { wz.blick.ruhe = 0; blickAus(); } };
    addEventListener('pointerup', los); addEventListener('pointercancel', los);
    addEventListener('pointermove', (ev) => {
      const p = zeiger.get(ev.pointerId); if (!p) return;
      const ueber = wz.ueber;
      if (zeiger.size >= 2) { // two fingers: pinch (driving view only)
        const vor = abstandZw(); p.x = ev.clientX; p.y = ev.clientY; for (const q of zeiger.values()) q.zug = true; blickAus();
        if (wz.ansicht === 'fahren') { wz.abstand = Math.min(400, Math.max(6.5, wz.abstand * kneifFaktor(vor, abstandZw()))); wz.zoomZiel = null; }
        return;
      }
      if (!p.zug) { if (!istZug(ev.clientX - p.sx, ev.clientY - p.sy)) return; p.zug = true; p.x = ev.clientX; p.y = ev.clientY; blickAus(); return; }
      const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
      if (wz.ansicht === 'fahren') { const b = blickZug(dx, dy, wz.blick.neig); wz.kurs = (wz.kurs + b.kurs + 360) % 360; wz.blick.neig = b.neig; wz.blick.ruhe = 0; }
      else if (wz.ansicht === 'iso') { const d = amBodenGezogen(dx, dy, richtung(frame.kompassrichtung_b_grad, wz.dreh), ISO.neigung, sichtBreite(wz.flaeche.w, ISO.stufen[wz.stufe]), wz.flaeche.w); wz.isoVersatz = [wz.isoVersatz[0] + d[0], wz.isoVersatz[1] + d[1]]; }
      else if (wz.ansicht === 'schraeg' && (ev.ctrlKey || ev.metaKey)) { ueber.kurs = (ueber.kurs - dx * 0.3 + 360) % 360; kamera.ueberKippen(dy * 0.2); } // Ctrl + drag: turn and tilt
      else if (wz.ansicht === 'schraeg') { const s = kamera.zustand('schraeg'), d = amBodenGezogen(dx, dy, ueber.kurs, ueber.neigung, s.breite, wz.flaeche.w); kamera.ueberSchieben(d); }
      p.x = ev.clientX; p.y = ev.clientY;
    });
    $('drei').addEventListener('wheel', (ev) => {
      fahrt.beende();
      if (wz.ansicht === 'fahren') wz.abstand = Math.min(400, Math.max(6.5, wz.abstand * Math.exp(ev.deltaY * 0.001)));
      else if (wz.ansicht === 'schraeg') kamera.ueberZoom(Math.exp(ev.deltaY * 0.0015));
      else iso.zoom(ev.deltaY < 0 ? 1 : -1);
      wz.zoomZiel = null; // (the wheel takes over from a + or − on its way)
      ev.preventDefault();
    }, { passive: false });
    for (const b of document.querySelectorAll('#ansicht [data-sicht]')) b.onclick = () => kamera.view(b.dataset.sicht);
    for (const b of document.querySelectorAll('[data-zoom]')) b.onclick = () => kamera.zoomSchritt(Number(b.dataset.zoom)); // − and + of the level bar
  }

  return { taste, vollbildAbErstemDruck, hoereAlles };
}
