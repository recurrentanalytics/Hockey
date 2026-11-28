// The player in the world view: the approved skater sprite, steered with keys or by tapping the
// ground, held out of tree trunks, followed by the game camera. Positions are court metres.
import { ausweichen, KAMERA } from './baeume.js';
import { tafelmass } from './bild.js';
import { loese, davor, aufDemPlatz } from './hindernisse.js';

export const TEMPO = 5.5; // metres per second

/**
 * The follow camera in the quarter. It stands behind the figure on the game camera's bearing, `abstand` metres away,
 * and looks down the flatter the nearer it is: close to the ground between the houses, a little higher on the court
 * (not as far as the match camera: the world opens on the court, and from far away the new view looked like the old one).
 * The wheel or two fingers choose the distance, once for the quarter and once for the court; both are remembered.
 */
export const FAHRT = { nah: 6.5, weit: 30, viertel: 11, platz: 15, flachste: 14, jeMeter: 0.94, fenster: 1.9 };
/** Degrees the follow camera looks below the horizon at a distance of `abstand` metres. */
export const neigungBei = (abstand) => FAHRT.flachste + (Math.min(FAHRT.weit, Math.max(FAHRT.nah, abstand)) - FAHRT.nah) * FAHRT.jeMeter;
const inGrenzen = (d) => Math.min(FAHRT.weit, Math.max(FAHRT.nah, d));

/** One step of movement: towards the keys' direction or the tapped target, then out of the trunks. */
export function schritt(z, dt, baeume, welt = null) {
  let [ra, rb] = z.tasten;
  if (!ra && !rb && z.ziel) {
    const da = z.ziel[0] - z.ab[0], db = z.ziel[1] - z.ab[1], d = Math.hypot(da, db);
    if (d < 0.25) z.ziel = null; else { ra = da / d; rb = db / d; }
  } else if (ra || rb) { z.ziel = null; const l = Math.hypot(ra, rb); ra /= l; rb /= l; }
  z.faehrt = !!(ra || rb);
  if (z.faehrt) {
    const vor = z.ab;
    z.ab = ausweichen([z.ab[0] + ra * TEMPO * dt, z.ab[1] + rb * TEMPO * dt], baeume);
    if (welt) z.ab = loese(z.ab, vor, welt); // walls, fences, buildings
    if (Math.abs(ra) > 0.05) z.rechts = ra > 0;
    z.phase += dt * 9;
    if (z.ziel && Math.hypot(z.ab[0] - vor[0], z.ab[1] - vor[1]) < TEMPO * dt * 0.15) z.ziel = null; // stuck on a trunk: stop pushing
  }
  return z;
}

export function starte({ Cesium, viewer, entities, frame, pos, bilder, hoehe, hain, bodenpunkt, welt = null, zeigeHaeuser = () => {}, aufPlatz = () => {}, wind = () => 3 }) {
  const z = { ab: [0, 0], tasten: [0, 0], ziel: null, rechts: true, faehrt: false, phase: 0, folgt: false, wunsch: { viertel: FAHRT.viertel, platz: FAHRT.platz }, abstand: FAHRT.viertel, gesetzt: 0 };
  try { const w = JSON.parse(localStorage.getItem('boni.zoom') ?? 'null'); if (w) for (const k of ['viertel', 'platz']) if (w[k] > 0) z.wunsch[k] = inGrenzen(w[k]); } catch { /* private window, or nothing stored */ }
  const kameraZiel = new Cesium.Cartesian3();
  const zuGitter = ([a, b]) => [frame.ursprung_utm32[0] + a * frame.achse_a[0] + b * frame.achse_b[0], frame.ursprung_utm32[1] + a * frame.achse_a[1] + b * frame.achse_b[1]];
  const n = bilder.rechts.length;
  const figur = entities.add({
    position: new Cesium.CallbackProperty(() => pos(zuGitter(z.ab), -(bilder.unten ?? 0)), false), // the picture's margin below the skates goes into the ground
    billboard: { image: new Cesium.CallbackProperty(() => (z.faehrt ? (z.rechts ? bilder.rechts : bilder.links)[Math.floor(z.phase) % n] : (z.rechts ? bilder.stehenRechts ?? bilder.rechts[0] : bilder.stehenLinks ?? bilder.links[0])), false),
      ...tafelmass(hoehe * bilder.seiten, hoehe), verticalOrigin: Cesium.VerticalOrigin.BOTTOM },
    properties: { text: 'Spieler\nPfeiltasten oder WASD, oder auf den Boden tippen' },
  });
  // keys: up is away from the game camera (court axis b), right is court axis a
  const gedrueckt = new Set();
  const richtung = () => { z.tasten = [(gedrueckt.has('ArrowRight') || gedrueckt.has('KeyD') ? 1 : 0) - (gedrueckt.has('ArrowLeft') || gedrueckt.has('KeyA') ? 1 : 0), (gedrueckt.has('ArrowUp') || gedrueckt.has('KeyW') ? 1 : 0) - (gedrueckt.has('ArrowDown') || gedrueckt.has('KeyS') ? 1 : 0)]; };
  addEventListener('keydown', (e) => { if (z.spielt) return; if (/^(Arrow|Key[WASD])/.test(e.code)) { gedrueckt.add(e.code); richtung(); if (z.folgt) e.preventDefault(); } });
  addEventListener('keyup', (e) => { gedrueckt.delete(e.code); richtung(); });
  const blick = [0, 1]; // the game camera looks along court axis b
  let zuletzt = performance.now();
  const takt = (dt) => {
    if (z.spielt) return; // the match is on: the figures on the court are the game's
    schritt(z, dt, hain().baeume, welt);
    const drin = z.folgt && aufDemPlatz(z.ab);
    if (drin !== z.aufPlatz) { z.aufPlatz = drin; aufPlatz(drin); }
    if (z.faehrt || z.ziel) viewer.scene.requestRender(); // the scene draws on demand: a moving figure is a change
    if (!z.folgt) { hain().fenster?.(null); hain().zeige(z.ab, blick); return; }
    // the wheel or two fingers move the camera along its view (Cesium does that): take the new distance as the wish
    const wo = drin ? 'platz' : 'viertel';
    if (z.gesetzt) {
      const d = Cesium.Cartesian3.distance(viewer.camera.positionWC, kameraZiel);
      if (Math.abs(d - z.gesetzt) > 0.05) { z.wunsch[wo] = z.abstand = inGrenzen(d); z.kamera = null; try { localStorage.setItem('boni.zoom', JSON.stringify(z.wunsch)); } catch { /* private window */ } }
    }
    // glide to the distance of the place: nearer in the quarter, farther on the court
    const soll = z.wunsch[wo];
    if (z.abstand !== soll) { z.abstand += (soll - z.abstand) * (1 - Math.exp(-dt * 3.5)); if (Math.abs(soll - z.abstand) < 0.03) z.abstand = soll; z.kamera = null; }
    const neigung = neigungBei(z.abstand), flach = z.abstand * Math.cos((neigung * Math.PI) / 180);
    if (welt) zeigeHaeuser(davor(z.ab, welt, blick, 90 - neigung));
    // set the follow camera only when the figure has moved or the distance changes: setting it again every tick
    // counts as a camera change and would keep the on-demand scene drawing while the figure stands still
    const g = zuGitter(z.ab);
    if (!z.kamera || g[0] !== z.kamera[0] || g[1] !== z.kamera[1]) {
      z.kamera = g;
      pos(g, 1).clone(kameraZiel);
      viewer.camera.lookAt(kameraZiel, new Cesium.HeadingPitchRange(Cesium.Math.toRadians(KAMERA.richtung), Cesium.Math.toRadians(-neigung), z.abstand));
      z.gesetzt = z.abstand;
      viewer.scene.requestRender();
    }
    // crowns between the camera and the figure open a round window around it (the figure is the middle of the picture)
    const s = viewer.scene, hoch = s.drawingBufferHeight, brenn = hoch / 2 / Math.tan((viewer.camera.frustum.fovy ?? 0.7) / 2);
    hain().fenster?.({ punkt: z.ab, kamera: [z.ab[0] - blick[0] * flach, z.ab[1] - blick[1] * flach], mitte: [s.drawingBufferWidth / 2, hoch / 2], radius: (FAHRT.fenster / z.abstand) * brenn, tiefe: z.abstand }, performance.now() / 1000, wind());
  };
  viewer.scene.preUpdate.addEventListener(() => { const jetzt = performance.now(); takt(Math.min(0.1, (jetzt - zuletzt) / 1000)); zuletzt = jetzt; });
  return {
    zustand: z, takt,
    /** The match begins or ends: hide the roaming figure and ignore its keys meanwhile. */
    spielt(an) { z.spielt = an; figur.show = !an; if (an) hain().fenster?.(null); z.tasten = [0, 0]; z.ziel = null; gedrueckt.clear(); },
    folge(an) {
      z.folgt = an; z.kamera = null; z.gesetzt = 0;
      if (an) z.abstand = z.wunsch[aufDemPlatz(z.ab) ? 'platz' : 'viertel']; // straight to the distance of the place: no gliding in and out when the view begins
      if (!an) { hain().fenster?.(null); viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY); zeigeHaeuser(new Set()); z.aufPlatz = false; aufPlatz(false); }
    },
    tippe(bildpunkt) { if (!z.folgt) return false; const en = bodenpunkt(bildpunkt); if (!en) return false; const de = en[0] - frame.ursprung_utm32[0], dn = en[1] - frame.ursprung_utm32[1]; z.ziel = [de * frame.achse_a[0] + dn * frame.achse_a[1], de * frame.achse_b[0] + dn * frame.achse_b[1]]; return true; },
  };
}
