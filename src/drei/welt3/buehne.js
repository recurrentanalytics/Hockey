// The story's stage in the Three.js world (part of src/drei/welt3.js; shared state in ./zustand.js). The story
// (geschichte3.js, docs/rpg/) runs in the grey world of act 0; the world lends it a stage (contract V2, `buehne`):
// the figure and how it moves, the camera and its cues, a group for its things, the puck, the pixel ground.
// New fields only additively (docs/agenten/INTERFACE_CONTRACTS.md, V2).
import { ISO } from '../../welt/iso.js';
import { loese } from '../../welt/hindernisse.js';
import { startePuck3 } from '../puck3.js';
import { settings } from '../../settings.js';
import { rad } from './zustand.js';

/**
 * The story's camera cues (dialogue and direction data), smoothly from where the camera is: 'zuhause', 'iso' and
 * 'mittelkreis' the iso view (home a step farther, the centre circle in the middle), 'hinter_figur' and 'puck' behind
 * the child looking towards the court.
 */
export function kameraCue(wz, cue) {
  const { kamera } = wz;
  kamera.flugAufraeumen();
  const f = wz.zuLokal(wz.z.ab);
  if (cue === 'zuhause' || cue === 'iso' || cue === 'mittelkreis') {
    wz.stufe = cue === 'zuhause' ? 10 : 9; wz.isoVersatz = cue === 'mittelkreis' ? [-f[0], -f[1]] : [0, 0];
    kamera.fahrt.wechsle({ nach: () => kamera.zustand('iso'), amEnde: () => { wz.ansicht = 'iso'; }, wohin: 'iso' }); wz.rahmen.frisch();
  } else if (cue === 'hinter_figur' || cue === 'puck') {
    wz.kurs = ((Math.atan2(-f[0], -f[1]) * 180) / Math.PI + 360) % 360; wz.abstand = cue === 'puck' ? 4 : 12; // (looking from the child towards the court)
    kamera.fahrt.wechsle({ nach: () => kamera.zustand('fahren'), amEnde: () => { wz.ansicht = 'fahren'; }, wohin: 'fahren' }); wz.rahmen.frisch();
  } else console.debug('Kamera: unbekannter Hinweis', cue);
}

/** The stage (contract V2). `figurWechseln(id, ersatz)`: puts another figure up (welt3.js). */
export function baueBuehne(wz, { figurWechseln }) {
  const { THREE, Q, A, B, zuLokal, inSzene, kamera, fern } = wz;
  const $ = (id) => document.getElementById(id);
  const knopfText = { jetzt: undefined };
  const bildPunkt = new THREE.Vector3();
  return {
    THREE, z: wz.z, zusatz: wz.zusatz, gruppe: wz.geschichteGruppe, puck: wz.ball, pixelBoden: wz.pixelBoden, fenster: wz.fenster, bereit: wz.vomTitel, ohneFlug: !wz.mitFlug,
    achsenWinkel: Math.atan2(A[1], A[0]), // (court axis a in local metres: things along the court turn with it)
    zuLokal, zuPlatz: ([x, y]) => [x * A[0] + y * A[1], x * B[0] + y * B[1]],
    setzeFigur(ab) { wz.z.ab = [...ab]; wz.z.ziel = null; wz.z.vel = [0, 0]; wz.z.tempo = 0; }, // (set down: standing, the skating momentum gone)
    frei: (ab, von) => loese(ab, von ?? ab, wz.hindernisse), // (out of walls and fences, towards `von`)
    figurWechseln, figurZeigen(ja) { wz.figurDa = ja; }, figurHoehe: () => wz.fh,
    /** Another figure, drawn `mass` times its pictures' height (a child as tall as its age: geschichte3.js, figuren.js). */
    async figurWechselnMass(id, ersatz = {}, mass = 1) { await figurWechseln(id, ersatz); wz.fh *= mass; wz.fw *= mass; },
    /** The iso view at zoom step `stufe` (ISO.stufen), looking at `ziel` (local metres) instead of the figure (the house being chosen). */
    isoBlick({ stufe: s = wz.stufe, ziel = null } = {}) { wz.stufe = Math.max(0, Math.min(ISO.stufen.length - 1, s)); const f = zuLokal(wz.z.ab); wz.isoVersatz = ziel ? [ziel[0] - f[0], ziel[1] - f[1]] : [0, 0]; },
    zumBild([x, y, h]) {
      if (!wz.kameraJetzt) return null;
      bildPunkt.copy(inSzene([x, y, h])).project(wz.kameraJetzt);
      if (bildPunkt.z > 1 || bildPunkt.z < -1) return null; // behind the eye
      return { x: ((bildPunkt.x + 1) / 2) * wz.flaeche.w, y: ((1 - bildPunkt.y) / 2) * wz.flaeche.h };
    },
    kamera: (cue) => kameraCue(wz, cue),
    rechts: () => { const k = rad(kamera.bildKurs()); return [Math.cos(k), -Math.sin(k)]; },
    abstand: () => (wz.kameraJetzt ? kamera.abstandJetzt(wz.kameraJetzt) : 20),
    /** The button at the fixed place (bottom middle, where „Spiel starten“ is): what the child can do now, or nothing. */
    aktionKnopf(text) { if (text === knopfText.jetzt) return; knopfText.jetzt = text; wz.startKnopf.textContent = text ? `${text} ▶` : ''; wz.startKnopf.style.display = text ? 'block' : 'none'; },
    jedesBild(fn) { let t = performance.now(); wz.vorBild.push(() => { const n = performance.now(); fn(Math.min(0.1, (n - t) / 1000)); t = n; }); },
    lautstaerke: () => (Q.get('ton') === '0' ? 0 : settings.sound ?? 0.75),
    klang: (name, staerke) => wz.musik.ereignis(name, staerke), // (a story moment in the music: the puck's beat)
    /** The grey city's picture (rendering, look `fluch`; elsewhere nothing): where the heart thawed, how far dusk has come, which windows glow. */
    tauen: (kreis, mehr) => wz.stadt?.tauen?.(kreis, mehr),
    daemmerung: (wert) => wz.stadt?.daemmerung?.(wert),
    fensterLicht: (ort, an, mehr) => wz.stadt?.fensterLicht?.(ort, an, mehr),
    schneefall(ja) { const fx = $('weatherFx'); if (fx) fx.style.visibility = ja ? '' : 'hidden'; }, // (the world's falling snow, over the picture)
    zuhauseMenue(fn) { const b = $('zuhauseZeile'); if (b) { b.hidden = false; b.onclick = () => { wz.rahmen.menue.zeige(false); fn(); }; } },
    /** A menu row of the story (shown only in the story): its id in welt.html, what it does. */
    menueZeile(id, fn) { const b = $(id); if (b) { b.hidden = false; b.onclick = () => { wz.rahmen.menue.zeige(false); fn(); }; } },
    /** A trip over the white city (kapitel 1: to school and back): the camera along `punkte` (anflug.js kamerapfad),
     * `zeilen` [{ at, until, text }] in the cinema bars. Resolves when it is over; the view is as before. */
    kamerafahrt: ({ punkte, zeilen = [], halten = false }) => fern.kamerafahrt(punkte, zeilen, halten),
    /** After a trip that holds its last picture (halten): back to the view as it was. */
    kamerafahrtLoslassen: () => { fern.kamerafahrtLoslassen(); },
    /** The figure moved to another place at once (a switch to another child): the camera glides over from `vonAb`. */
    gleite(vonAb) { const a = zuLokal(vonAb), b = zuLokal(wz.z.ab); wz.gleit = [a[0] - b[0] + wz.gleit[0], a[1] - b[1] + wz.gleit[1]]; },
  };
}

/**
 * The story's start: the puck in the world, the stage, the story itself (geschichte3.js, loaded now). Sets
 * wz.geschichte (null when it did not load) and returns it.
 */
export async function starteGeschichte(wz, { figurWechseln, manifest }) {
  if (!wz.ball) { wz.ball = startePuck3({ THREE: wz.THREE }); wz.welt.add(wz.ball.gruppe); }
  const buehne = baueBuehne(wz, { figurWechseln });
  wz.geschichte = await import('../geschichte3.js').then((m) => m.starteGeschichte3({ manifest, assets: wz.ASSETS, ort: new URL('../../../locations/boni/geschichte/', import.meta.url), buehne }))
    .catch((e) => { console.error(e); wz.melde('Geschichte nicht geladen: ' + e.message); return null; });
  const geschichte = wz.geschichte;
  if (geschichte) { wz.startKnopf.onclick = () => geschichte.aktion(); wz.startKnopf.style.display = 'none'; if (!wz.mitFlug) { wz.ansicht = 'iso'; wz.stufe = 10; } }
  return geschichte;
}
