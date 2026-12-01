// The player in the world view: the approved skater sprite, steered with keys or by tapping the
// ground, held out of tree trunks, followed by the game camera. Positions are court metres.
import { ausweichen, KAMERA } from './baeume.js';
import { tafelmass } from './bild.js';
import { loese, davor, aufDemPlatz } from './hindernisse.js';
import { PULT } from './steuerpult.js';
import { skate } from '../game/skaten.js';
import { BONI_SKATE } from '../game/skatewerte.js'; // (not config.js: loaded this early it would fix the game to the hall)
import { SURF } from '../game/surface.js';
const PULT_LANGSAM = PULT.langsamstes, PULT_DREHEN = PULT.drehen;

export const TEMPO = 5.5; // metres per second

/**
 * The follow camera in the quarter. It stands behind the figure (on the game camera's bearing at first, then it turns
 * with the drive: DREHEN), `abstand` metres away,
 * and looks down the flatter the nearer it is: close to the ground between the houses, a little higher on the court
 * (not as far as the match camera: the world opens on the court, and from far away the new view looked like the old one).
 * The wheel or two fingers choose the distance, once for the quarter and once for the court; both are remembered.
 */
export const FAHRT = { nah: 6.5, weit: 2200, viertel: 11, platz: 15, flachste: 14, jeMeter: 0.94, fenster: 1.9,
  // The camera's one rail, from looking up beside the figure to standing high over the city. Beyond 30 m the tilt
  // follows the distance in these steps ([metres, degrees below the horizon]; in between by the distance's logarithm):
  // the quarter at a glance from about 400 m, the district from 1.2 km. It ends at 2.2 km: farther out the place's
  // own aerial photo (about 3.3 km square) would no longer fill the picture, and round it the globe is bare.
  ferne: [[30, 36.1], [120, 48], [400, 58], [1200, 68], [2200, 76]],
  // At its near end the rail goes on: the camera stays at `nah` metres, sinks to `tief` metres above the ground and
  // looks up, at most `hochblick` degrees above the horizon (the house fronts, the crowns, the sky).
  hochblick: 30, tief: 1.3, hochRate: 0.9, zoomRate: 1.25, marke: 70 };
/** Degrees the follow camera looks below the horizon at a distance of `abstand` metres. */
export function neigungBei(abstand) {
  const d = Math.min(FAHRT.weit, Math.max(FAHRT.nah, abstand)), F = FAHRT.ferne;
  if (d <= F[0][0]) return FAHRT.flachste + (d - FAHRT.nah) * FAHRT.jeMeter;
  for (let i = 0; i + 1 < F.length; i++) if (d <= F[i + 1][0]) return F[i][1] + ((F[i + 1][1] - F[i][1]) * Math.log(d / F[i][0])) / Math.log(F[i + 1][0] / F[i][0]);
  return F.at(-1)[1];
}
/**
 * Where the camera stands on its rail: for a distance and how far it looks up (`hoch`, 0 … 1; only at the near end).
 * Returns { abstand, neigung (degrees below the horizon; negative looks up), ziel (metres above the ground the camera looks at) }.
 */
export function schiene(abstand, hoch = 0) {
  const h = Math.min(1, Math.max(0, hoch));
  if (!h) return { abstand, neigung: neigungBei(abstand), ziel: 1 };
  const d = FAHRT.nah, neigung = FAHRT.flachste - h * (FAHRT.flachste + FAHRT.hochblick), oben = 1 + d * Math.sin((FAHRT.flachste * Math.PI) / 180);
  const auge = oben + (FAHRT.tief - oben) * h; // the camera's own height: from where the rail's near end is, down to just above the ground
  return { abstand: d, neigung, ziel: auge - d * Math.sin((neigung * Math.PI) / 180) };
}
const inGrenzen = (d) => Math.min(FAHRT.weit, Math.max(FAHRT.nah, d));

/**
 * Looking ahead. The camera keeps its bearing, so driving towards it you would not see what lies in front of you.
 * So the point it looks at runs ahead of the figure, in the direction it drives: a few metres sideways or away from
 * the camera, more towards it, and towards it the camera also steps back and up (`weiter`, a factor on the
 * distance). `rasch` and `ruhig`: how quickly it runs ahead and how gently it comes back when the figure stops (1/s).
 */
export const VORAUS = { seit: 1.2, weg: 2, her: 4, weiter: 0.3, rasch: 2.2, ruhig: 1.3 };

/**
 * The camera turns with the figure. Keys and taps mean what they mean on the screen: up drives into the picture,
 * right to the right. Whatever part of the drive goes sideways turns the camera that way (`rate`, radians a second
 * at full sideways drive), so it swings in behind the figure and "up and a little right" steers through a bend.
 * Driving straight at the camera turns nothing: it steps back instead (VORAUS). Dragging turns the camera by hand.
 * A direction that is held keeps meaning what it meant on the ground when it was given (eingabeBezug), so the camera
 * comes to rest behind the drive instead of circling.
 */
export const DREHEN = { rate: 1.15, vonHand: 0.4, neuAb: 24, ruhe: 0.06, nachlauf: 2500 };
/**
 * What the direction given means on the ground. `bezug` is { kurs, winkel }: the camera's bearing when the direction
 * was given, and the direction's angle in the picture then (degrees, 0 = into the picture, clockwise). It is kept
 * while the direction is held; it is taken anew when nothing was held before, when the direction has clearly changed
 * (by more than `neuAb` degrees), or when the camera is being turned by hand. No direction: no reference.
 */
export function eingabeBezug(bezug, eingabe, kurs, vonHand = false) {
  if (!eingabe[0] && !eingabe[1]) return null;
  const winkel = (Math.atan2(eingabe[0], eingabe[1]) * 180) / Math.PI;
  return !bezug || vonHand || Math.abs(drehung(bezug.winkel, winkel)) > DREHEN.neuAb ? { kurs, winkel } : bezug;
}
/** The camera's own directions in court metres at compass bearing `kurs` (degrees): `vor` into the picture, `rechts` to its right. At the game camera's bearing these are the court's axes b and a. */
export function blickBei(kurs) {
  const p = ((kurs - KAMERA.richtung) * Math.PI) / 180;
  return { vor: [Math.sin(p), Math.cos(p)], rechts: [Math.cos(p), -Math.sin(p)] };
}
/**
 * The shoulder buttons of a gamepad (and Shift on the keyboard for the first):
 *   R        sprint: `sprint` times as fast, as R does in the match
 *   L        the camera swings back behind the figure, to the way it last drove
 *   ZL held  an overview: the camera rises to `ueberblick` metres and comes back on release, the chosen distance untouched
 *   ZR held  looking round: the right stick tilts the view freely, up to `hoch` degrees up and `tief` down from where
 *            the rail has it, instead of running along the rail; on release the view settles back
 */
export const SCHULTER = { sprint: 1.6, ueberblick: 320, umsehenRate: 75, hoch: 50, tief: 25, zurueck: 5, mitteRate: 7 };
/**
 * The bearing directions on the screen are taken against: the follow camera's own; else the bearing a view tells the
 * figure it is seen from (`sichtKurs`: the isometric view, a change of view in progress); else the game camera's.
 */
export const bezugsKurs = (z) => (z.folgt ? z.kurs : z.sichtKurs ?? KAMERA.richtung);
/**
 * Which pictures of the figure show. In the isometric view (seen from a view of its own, not followed) the pictures
 * drawn from above, where they exist: from behind when it drives up the screen, from the front otherwise, turned the
 * way it drives (the pictures face right; to the left they are mirrored). Elsewhere: from behind into the picture,
 * from the front out of it, from the side otherwise.
 */
export function bildSatz(z, b) {
  if (!z.folgt && z.sichtKurs !== null && b.isoVorn && b.isoHinten) { const s = z.oben ? b.isoHinten : b.isoVorn; return z.rechts ? s.rechts : s.links; }
  return (z.sicht === 'hinten' && b.hinten) || (z.sicht === 'vorn' && b.vorn) || (z.rechts ? b.rechts : b.links);
}
/** Is the figure on the court in a view that shows it (the follow camera, or the isometric view): then the match can start. */
export const amPlatzSichtbar = (z) => (z.folgt || z.sichtKurs !== null) && aufDemPlatz(z.ab);
/** The compass bearing a camera has when it looks along `v` (court metres): the inverse of blickBei. */
export const kursEntlang = (v) => (KAMERA.richtung + (Math.atan2(v[0], v[1]) * 180) / Math.PI + 360) % 360;
/**
 * The camera's place with the free look of ZR on top of the rail: `umsehen` degrees up (negative: down). The camera
 * never sinks below FAHRT.tief: looking up, it looks at a point above the figure instead.
 */
export function mitUmsehen(bahn, umsehen = 0) {
  if (!umsehen) return bahn;
  const neigung = Math.max(-80, Math.min(88, bahn.neigung - umsehen));
  return { abstand: bahn.abstand, neigung, ziel: Math.max(bahn.ziel, FAHRT.tief - bahn.abstand * Math.sin((neigung * Math.PI) / 180)) };
}
/** Which picture of the figure shows: from behind or from the front when more than `grenze` of its drive goes into or out of the picture, from the side otherwise. */
export const SICHT = { grenze: 0.62 };
/** The smallest turn from bearing a to bearing b, in degrees (−180 … 180). */
export const drehung = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
/** Where the camera looks, as an offset from the figure in court metres, and how much farther it stands, for a figure driving along `r` (unit vector, or [0, 0] at rest). `blick`: the way the camera looks. */
export function vorausZiel(r, blick = [0, 1]) {
  const laengs = r[0] * blick[0] + r[1] * blick[1], quer = -r[0] * blick[1] + r[1] * blick[0]; // away from the camera (+) or towards it (−); to its left (+) or right
  const l = laengs * (laengs >= 0 ? VORAUS.weg : VORAUS.her), q = quer * VORAUS.seit;
  return { versatz: [blick[0] * l - blick[1] * q, blick[1] * l + blick[0] * q], weiter: 1 + VORAUS.weiter * Math.max(0, -laengs) };
}

/**
 * How the figure skates through the world: the same skating as on the court (src/game/skaten.js, docs/hockey/PLAN.md,
 * Stufe C), with the real court's values and the world's own top speed (TEMPO, R or Shift: × SCHULTER.sprint). So every
 * trip through the city is skating practice: momentum, wide turns at speed, the hockey stop (stick back, or `bremse`).
 */
/** One step of walking (the world's way to move, now and in the prologue): towards the keys' direction or the tapped target, then out of the trunks. */
function gehSchritt(z, dt, baeume, welt = null) {
  let [ra, rb] = z.tasten;
  if (!ra && !rb && z.ziel) {
    const da = z.ziel[0] - z.ab[0], db = z.ziel[1] - z.ab[1], d = Math.hypot(da, db);
    if (d < 0.25) z.ziel = null; else { ra = da / d; rb = db / d; }
  } else if (ra || rb) { z.ziel = null; const l = Math.hypot(ra, rb); ra /= l; rb /= l; }
  z.faehrt = !!(ra || rb);
  if (z.faehrt) {
    const vor = z.ab;
    const gas = (z.ziel ? 1 : z.gas ?? 1) * (z.sprint ? SCHULTER.sprint : 1); // a stick pushed a little drives slowly (a tap on the ground always drives at full speed); R or Shift sprints
    z.ab = ausweichen([z.ab[0] + ra * TEMPO * gas * dt, z.ab[1] + rb * TEMPO * gas * dt], baeume);
    if (welt) z.ab = loese(z.ab, vor, welt); // walls, fences, buildings
    if (Math.abs(ra) > 0.05) z.rechts = ra > 0;
    z.phase += dt * 9 * (0.5 + 0.5 * gas);
    if (z.ziel && Math.hypot(z.ab[0] - vor[0], z.ab[1] - vor[1]) < TEMPO * dt * 0.15) z.ziel = null; // stuck on a trunk: stop pushing
  }
  return z;
}

/**
 * One step of movement. In the world one walks (owner, 01.12.2026: „Nein, wir laufen.“); skating through the
 * city on inline skates is a later feature of its own (`z.skates`), prepared here, off by default.
 */
export function schritt(z, dt, baeume, welt = null) { return z.skates ? skateSchritt(z, dt, baeume, welt) : gehSchritt(z, dt, baeume, welt); }

export const WELT_SKATE = { ...BONI_SKATE, maxSpeed: TEMPO };

/** One step on inline skates (a later way to move through the world, beside walking; z.skates): towards the keys' direction or the tapped target, skating; then out of the trunks and walls. */
function skateSchritt(z, dt, baeume, welt = null) {
  let [ra, rb] = z.tasten;
  z.vel ??= [0, 0];
  let bremse = !!z.bremse || (!!z.haelt && !ra && !rb); // (z.haelt: stopping on a tapped target goes on until it stands)
  if (ra || rb) z.haelt = false;
  const spd = Math.hypot(z.vel[0], z.vel[1]);
  if (!ra && !rb && z.ziel) {
    const da = z.ziel[0] - z.ab[0], db = z.ziel[1] - z.ab[1], d = Math.hypot(da, db);
    if (d < 0.25) z.ziel = null; else { ra = da / d; rb = db / d; }
    // a tapped target: stop on it (the stopping way at this speed, with a little room)
    const stopp = WELT_SKATE.stopp * SURF.brake * Math.min(1, SURF.grip) ** 0.5; // (as the stop bites on this surface: src/game/skaten.js)
    if (z.ziel && d < Math.max(0.3, (spd * spd) / (2 * stopp) + 0.2)) { bremse = true; ra = 0; rb = 0; z.haelt = true; }
  } else if (ra || rb) { z.ziel = null; const l = Math.hypot(ra, rb); ra /= l; rb /= l; }
  const stick = ra || rb ? Math.min(1, z.ziel ? 1 : z.gas ?? 1) : 0; // (a stick pushed a little: slower; a tap on the ground: full)
  const max = TEMPO * (z.sprint ? SCHULTER.sprint : 1) * Math.max(0.2, z.ziel ? 1 : z.gas ?? 1);
  const s = { vel: { x: z.vel[0], y: z.vel[1] }, antrittT: z.antrittT, stoppT: 0 };
  z.lauf = skate(s, { move: { x: ra * stick, y: rb * stick }, bremse, max }, dt, { ...WELT_SKATE, maxSpeed: max }, SURF);
  z.antrittT = s.antrittT;
  const vor = z.ab;
  // in short pieces (at most 0.2 m each): with momentum a long frame (a hitch, a slow phone) would carry the figure
  // through a fence that the walls test per step
  const teile = Math.max(1, Math.ceil((Math.hypot(s.vel.x, s.vel.y) * dt) / 0.2));
  let neu = z.ab;
  for (let i = 0; i < teile; i++) {
    const davor = neu;
    neu = ausweichen([neu[0] + (s.vel.x * dt) / teile, neu[1] + (s.vel.y * dt) / teile], baeume);
    if (welt) neu = loese(neu, davor, welt); // walls, fences, buildings
  }
  z.ab = neu;
  // what the walls and trunks left of the move is the speed now (sliding along a wall keeps its part along it)
  z.vel = dt > 0 ? [(neu[0] - vor[0]) / dt, (neu[1] - vor[1]) / dt] : [s.vel.x, s.vel.y];
  const v = Math.hypot(z.vel[0], z.vel[1]);
  if (v > Math.hypot(s.vel.x, s.vel.y) + 1e-6) { const k = Math.hypot(s.vel.x, s.vel.y) / v; z.vel = [z.vel[0] * k, z.vel[1] * k]; } // (a push out of a trunk is no speed)
  z.tempo = Math.min(v, Math.hypot(s.vel.x, s.vel.y));
  if (z.haelt && z.tempo < 0.1) z.haelt = false;
  z.faehrt = z.tempo > 0.3;
  if (Math.abs(z.vel[0]) > 0.3) z.rechts = z.vel[0] > 0;
  else if (Math.abs(ra) > 0.05) z.rechts = ra > 0;
  if (z.faehrt) z.phase += dt * 9 * Math.min(1.6, 0.4 + z.tempo / TEMPO * 0.6);
  // a tapped target: reached (stopped on it), or given up when the figure has pushed against a wall or trunk for half a second
  if (z.ziel && z.tempo < 0.1) { z.steckt = (z.steckt ?? 0) + dt; if (!(ra || rb) || z.steckt > 0.5) { z.ziel = null; z.steckt = 0; } } else z.steckt = 0;
  return z;
}

export function starte({ Cesium, viewer, entities, frame, pos, bilder, hoehe, hain, bodenpunkt, welt = null, zeigeHaeuser = () => {}, aufPlatz = () => {}, wind = () => 3 }) {
  const z = { ab: [0, 0], tasten: [0, 0], ziel: null, rechts: true, faehrt: false, phase: 0, folgt: false, wunsch: { viertel: FAHRT.viertel, platz: FAHRT.platz }, abstand: FAHRT.viertel, gesetzt: 0, voraus: [0, 0], weiter: 1, kurs: KAMERA.richtung, kursGesetzt: null, roh: [0, 0], bezug: null, sicht: 'seite', pult: { fahren: [0, 0], kamera: [0, 0] }, gas: 1, hoch: 0, hochGesetzt: 0, sprint: false, sichtKurs: null, sichtNeigung: 30, basisZuletzt: null, oben: false, beruehrt: [0, 0], umschalt: false, umsehen: 0, neigGesetzt: null, kursZiel: null, letzte: [0, 1] };
  try { const w = JSON.parse(localStorage.getItem('boni.zoom') ?? 'null'); if (w) for (const k of ['viertel', 'platz']) if (w[k] > 0) z.wunsch[k] = Math.min(FAHRT.ferne[0][0], inGrenzen(w[k])); } catch { /* private window, or nothing stored */ }
  const kameraZiel = new Cesium.Cartesian3();
  const zuGitter = ([a, b]) => [frame.ursprung_utm32[0] + a * frame.achse_a[0] + b * frame.achse_b[0], frame.ursprung_utm32[1] + a * frame.achse_a[1] + b * frame.achse_b[1]];
  const n = bilder.rechts.length;
  const figur = entities.add({
    position: new Cesium.CallbackProperty(() => pos(zuGitter(z.ab), -(bilder.unten ?? 0)), false), // the picture's margin below the skates goes into the ground
    // the picture of the way it drives on the screen: from behind into the picture, from the front out of it (where
    // those pictures exist), from the side otherwise; at rest the first picture of the view it last drove in
    billboard: { image: new Cesium.CallbackProperty(() => {
      const satz = bildSatz(z, bilder);
      if (z.faehrt) return satz[Math.floor(z.phase) % satz.length];
      return satz === bilder.rechts ? bilder.stehenRechts ?? satz[0] : satz === bilder.links ? bilder.stehenLinks ?? satz[0] : satz[0];
    }, false),
      ...tafelmass(hoehe * bilder.seiten, hoehe), verticalOrigin: Cesium.VerticalOrigin.BOTTOM },
    properties: { text: 'Spieler\nPfeiltasten oder WASD, oder auf den Boden tippen' },
  });
  // from far out the figure is smaller than a pixel: a mark in the club's orange shows where it is
  const marke = entities.add({
    position: new Cesium.CallbackProperty(() => pos(zuGitter(z.ab), 2), false),
    // (shown by the point itself: an entity's own `show` is a plain yes or no and would take a property for a yes)
    point: { pixelSize: 11, color: Cesium.Color.fromCssColorString('#e88a4a'), outlineColor: Cesium.Color.fromCssColorString('#1c1410'), outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY,
      show: new Cesium.CallbackProperty(() => !!z.folgt && !z.spielt && z.abstand > FAHRT.marke, false) },
  });
  // keys: up is into the picture, right is to the right of it, wherever the camera has turned to (takt makes court metres of them)
  const gedrueckt = new Set();
  const richtung = () => { z.roh = [(gedrueckt.has('ArrowRight') || gedrueckt.has('KeyD') ? 1 : 0) - (gedrueckt.has('ArrowLeft') || gedrueckt.has('KeyA') ? 1 : 0), (gedrueckt.has('ArrowUp') || gedrueckt.has('KeyW') ? 1 : 0) - (gedrueckt.has('ArrowDown') || gedrueckt.has('KeyS') ? 1 : 0)]; };
  addEventListener('keydown', (e) => { if (e.key === 'Shift') z.umschalt = true; });
  addEventListener('keyup', (e) => { if (e.key === 'Shift') z.umschalt = false; });
  addEventListener('blur', () => { z.umschalt = false; });
  addEventListener('keydown', (e) => { if (z.spielt || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return; if (/^(Arrow|Key[WASD])/.test(e.code)) { gedrueckt.add(e.code); richtung(); if (z.folgt) e.preventDefault(); } });
  addEventListener('keyup', (e) => { gedrueckt.delete(e.code); richtung(); });
  const festerBlick = [0, 1]; // the game camera looks along court axis b: for the views that do not follow the figure
  let zuletzt = performance.now();
  const figurPunkt = new Cesium.Cartesian3(), bildPunkt = new Cesium.Cartesian2(), bildRichtung = new Cesium.Cartesian3();
  // is the picture being touched? Dragging turns the camera (CesiumJS does it, and lets it run on a little after the release)
  const zeiger = { unten: false, bis: 0 }, flaeche = viewer.canvas ?? viewer.scene.canvas;
  flaeche?.addEventListener?.('pointerdown', () => { zeiger.unten = true; });
  for (const art of ['pointerup', 'pointercancel', 'pointerleave']) addEventListener(art, () => { if (zeiger.unten) { zeiger.unten = false; zeiger.bis = performance.now() + DREHEN.nachlauf; } });
  const takt = (dt) => {
    if (z.spielt) return; // the match is on: the figures on the court are the game's
    // dragging turned the camera by hand: its bearing is the new one
    let vonHand = false;
    // (only while a finger or the mouse is on the picture, or just was: a bearing that merely reads back a little off must never count as a turn)
    if (z.folgt && z.gesetzt && z.kursGesetzt !== null && (zeiger.unten || performance.now() < zeiger.bis)) { const h = Cesium.Math.toDegrees(viewer.camera.heading); if (Math.abs(drehung(z.kursGesetzt, h)) > DREHEN.vonHand) { z.kurs = h; z.kamera = null; vonHand = true; } }
    // a gamepad's other stick turns the camera and runs it along its rail
    if (z.folgt && (z.pult.kamera[0] || z.pult.kamera[1])) {
      if (z.pult.kamera[0]) { z.kurs = (z.kurs + z.pult.kamera[0] * PULT_DREHEN * dt + 360) % 360; vonHand = true; }
      if (z.pult.umsehen) { // ZR held: the stick tilts the view freely
        if (z.pult.kamera[1]) z.umsehen = Math.max(-SCHULTER.tief, Math.min(SCHULTER.hoch, z.umsehen + z.pult.kamera[1] * SCHULTER.umsehenRate * dt));
        viewer.scene.requestRender();
      } else {
      // up and down: nearer (every second to a third of the distance), and at the near end on into looking up; back the
      // same way, and out as far as over the district
      const y = z.pult.kamera[1], ort = aufDemPlatz(z.ab) ? 'platz' : 'viertel';
      if (y > 0 && z.wunsch[ort] <= FAHRT.nah + 0.01) z.hoch = Math.min(1, z.hoch + y * FAHRT.hochRate * dt);
      else if (y < 0 && z.hoch > 0) z.hoch = Math.max(0, z.hoch + y * FAHRT.hochRate * dt);
      else if (y) z.wunsch[ort] = inGrenzen(z.wunsch[ort] * Math.exp(-y * FAHRT.zoomRate * dt));
      if (y) z.zoomOffen = true;
      viewer.scene.requestRender();
      }
    }
    // the free look settles back once ZR is let go
    if (z.umsehen && !z.pult.umsehen) { z.umsehen *= Math.exp(-dt * SCHULTER.zurueck); if (Math.abs(z.umsehen) < 0.3) z.umsehen = 0; viewer.scene.requestRender(); }
    // L: the camera swings back behind the figure (until it is there, or until it is turned by hand)
    if (vonHand) z.kursZiel = null;
    if (z.folgt && z.kursZiel !== null) {
      const d = drehung(z.kurs, z.kursZiel);
      if (Math.abs(d) < 0.6) { z.kurs = z.kursZiel; z.kursZiel = null; } else z.kurs = (z.kurs + d * (1 - Math.exp(-dt * SCHULTER.mitteRate)) + 360) % 360;
      viewer.scene.requestRender();
    }
    z.sprint = z.umschalt || !!z.pult.sprint;
    // a gamepad's stick goes before the keys; how far it is pushed is how fast the figure drives (steuerpult.js)
    // (the pad of direction keys on a touch screen counts as a stick: bedienung.js)
    const stick = z.pult.fahren[0] || z.pult.fahren[1] ? z.pult.fahren : z.beruehrt, mitStick = stick[0] || stick[1], wahl = mitStick ? stick : z.roh;
    z.gas = mitStick ? Math.max(PULT_LANGSAM, Math.min(1, Math.hypot(stick[0], stick[1]))) : 1;
    // What a direction means is fixed when it is given: "right" is the right of the picture as it was then, and stays
    // that way on the ground while it is held. The camera swings in behind the drive and comes to rest there. (Taken
    // from the turning picture instead, "right" would never end: the camera would circle for as long as it is held.)
    // A clearly new direction, or turning the camera by hand, takes the picture as it is now.
    // (a view that turns by itself, Q and E in the isometric view or a change of view, takes the picture as it is now)
    const basis = bezugsKurs(z);
    if (!z.folgt && z.basisZuletzt !== null && Math.abs(drehung(z.basisZuletzt, basis)) > 0.01) vonHand = true;
    z.basisZuletzt = basis;
    z.bezug = eingabeBezug(z.bezug, wahl, basis, vonHand);
    const { vor: blick, rechts } = blickBei(basis), fest = blickBei(z.bezug?.kurs ?? basis);
    z.tasten = [fest.rechts[0] * wahl[0] + fest.vor[0] * wahl[1], fest.rechts[1] * wahl[0] + fest.vor[1] * wahl[1]];
    const vorher = z.ab, sahRechts = z.rechts;
    schritt(z, dt, hain().baeume, welt);
    const drin = amPlatzSichtbar(z);
    if (drin !== z.aufPlatz) { z.aufPlatz = drin; aufPlatz(drin); }
    if (z.faehrt || z.ziel) viewer.scene.requestRender(); // the scene draws on demand: a moving figure is a change
    if (!z.folgt && z.sichtKurs === null) { hain().fenster?.(null); hain().zeige(z.ab, festerBlick); return; }
    // the way the figure really moves (along a wall, too), in the camera's own directions
    const weg = [z.ab[0] - vorher[0], z.ab[1] - vorher[1]], lang = Math.hypot(weg[0], weg[1]), faehrt = z.faehrt && lang > 1e-6;
    const r = faehrt ? [weg[0] / lang, weg[1] / lang] : [0, 0], seitlich = r[0] * rechts[0] + r[1] * rechts[1];
    z.rechts = Math.abs(seitlich) > 0.08 ? seitlich > 0 : sahRechts; // the sprite looks the way it drives on the screen
    if (faehrt) z.letzte = r;
    if (faehrt) {
      const hinein = r[0] * blick[0] + r[1] * blick[1]; z.sicht = hinein > SICHT.grenze ? 'hinten' : hinein < -SICHT.grenze ? 'vorn' : 'seite';
      if (Math.abs(hinein) > 0.05) z.oben = hinein > 0; // the isometric view: up the screen shows the figure from behind
    }
    if (!z.folgt) { // seen from a view that does not follow (graphics B): houses step aside, crowns open a window, as for the follow camera
      if (welt) zeigeHaeuser(davor(z.ab, welt, blick, 90 - z.sichtNeigung));
      fenster(z.ab, [z.ab[0] - blick[0] * 60, z.ab[1] - blick[1] * 60]);
      return;
    }
    if (faehrt && Math.abs(seitlich) > DREHEN.ruhe) z.kurs = (z.kurs + (seitlich * DREHEN.rate * dt * 180) / Math.PI + 360) % 360; // the camera swings in behind, and rests once it nearly is
    // the stick let go: the distance is the wish for next time (a view from far out is not: the next visit begins near the figure)
    if (z.zoomOffen && !z.pult.kamera[1]) { z.zoomOffen = false; try { localStorage.setItem('boni.zoom', JSON.stringify(z.wunsch)); } catch { /* private window */ } }
    // looking ahead: the point the camera looks at runs a little ahead of the figure
    const ziel = vorausZiel(r, blick), zug = 1 - Math.exp(-dt * (z.faehrt ? VORAUS.rasch : VORAUS.ruhig));
    if (Math.abs(ziel.versatz[0] - z.voraus[0]) + Math.abs(ziel.versatz[1] - z.voraus[1]) + Math.abs(ziel.weiter - z.weiter) > 0.004) {
      z.voraus = [z.voraus[0] + (ziel.versatz[0] - z.voraus[0]) * zug, z.voraus[1] + (ziel.versatz[1] - z.voraus[1]) * zug]; z.weiter += (ziel.weiter - z.weiter) * zug;
    } else { z.voraus = ziel.versatz; z.weiter = ziel.weiter; }
    // the wheel or two fingers move the camera along its view (Cesium does that): take the new distance as the wish
    const wo = drin ? 'platz' : 'viertel';
    if (z.gesetzt) {
      const d = Cesium.Cartesian3.distance(viewer.camera.positionWC, kameraZiel);
      if (Math.abs(d - z.gesetzt) > 0.05 + z.gesetzt * 0.002) { z.abstand = inGrenzen(d); z.wunsch[wo] = inGrenzen(d / z.weiter); z.hoch = 0; z.kamera = null; try { localStorage.setItem('boni.zoom', JSON.stringify(z.wunsch)); } catch { /* private window */ } }
    }
    // glide to the distance of the place (nearer in the quarter, farther on the court), farther still when driving towards the camera
    const soll = z.pult.ueberblick ? Math.max(SCHULTER.ueberblick, z.wunsch[wo]) : inGrenzen(z.wunsch[wo] * z.weiter); // ZL held: up for an overview
    if (z.abstand !== soll) { z.abstand += (soll - z.abstand) * (1 - Math.exp(-dt * 3.5)); if (Math.abs(soll - z.abstand) < 0.03 + soll * 0.001) z.abstand = soll; }
    const ort = mitUmsehen(schiene(z.abstand, z.abstand <= FAHRT.nah + 0.5 ? z.hoch : 0), z.umsehen), neigung = ort.neigung, flach = ort.abstand * Math.cos((neigung * Math.PI) / 180);
    const jetzt = blickBei(z.kurs).vor;
    if (welt) zeigeHaeuser(davor(z.ab, welt, jetzt, 90 - Math.max(8, neigung)));
    // set the follow camera only when what it looks at, its distance or its bearing has changed: setting it again every
    // tick counts as a camera change and would keep the on-demand scene drawing while the figure stands still
    const vorn = [z.ab[0] + z.voraus[0], z.ab[1] + z.voraus[1]], g = zuGitter(vorn);
    if (!z.kamera || Math.abs(g[0] - z.kamera[0]) > 0.002 || Math.abs(g[1] - z.kamera[1]) > 0.002 || z.gesetzt !== ort.abstand || z.kursGesetzt !== z.kurs || z.hochGesetzt !== ort.ziel || z.neigGesetzt !== neigung) {
      z.kamera = g;
      pos(g, ort.ziel).clone(kameraZiel);
      viewer.camera.lookAt(kameraZiel, new Cesium.HeadingPitchRange(Cesium.Math.toRadians(z.kurs), Cesium.Math.toRadians(-neigung), ort.abstand));
      z.gesetzt = ort.abstand; z.kursGesetzt = z.kurs; z.hochGesetzt = ort.ziel; z.neigGesetzt = neigung;
      viewer.scene.requestRender();
    }
    // crowns between the camera and the figure open a round window around it, where the figure is in the picture
    // (not always its middle: the camera looks ahead of it)
    fenster(z.ab, [vorn[0] - jetzt[0] * flach, vorn[1] - jetzt[1] * flach]);
  };
  // The window in the crowns round the figure at `ab`, for a camera standing over `kamera` (both court metres). In an
  // orthographic view a metre is the same number of pixels at every depth, and depth is measured along the view.
  const fenster = (ab, kamera) => {
    const s = viewer.scene, cam = viewer.camera, hoch = s.drawingBufferHeight, mass = s.drawingBufferWidth / Math.max(1, s.canvas.clientWidth);
    pos(zuGitter(ab), 1).clone(figurPunkt);
    const b = s.cartesianToCanvasCoordinates(figurPunkt, bildPunkt), ortho = cam.frustum.fovy === undefined;
    const tiefe = ortho ? Cesium.Cartesian3.dot(Cesium.Cartesian3.subtract(figurPunkt, cam.positionWC, bildRichtung), cam.directionWC) : Cesium.Cartesian3.distance(cam.positionWC, figurPunkt);
    const radius = ortho ? (FAHRT.fenster * s.drawingBufferWidth) / cam.frustum.width : (FAHRT.fenster / tiefe) * (hoch / 2 / Math.tan(cam.frustum.fovy / 2));
    hain().fenster?.({ punkt: ab, kamera, mitte: b ? [b.x * mass, hoch - b.y * mass] : [s.drawingBufferWidth / 2, hoch / 2], radius, tiefe }, performance.now() / 1000, wind());
  };
  viewer.scene.preUpdate.addEventListener(() => { const jetzt = performance.now(); takt(Math.min(0.1, (jetzt - zuletzt) / 1000)); zuletzt = jetzt; });
  return {
    zustand: z, takt,
    /** The match begins or ends: hide the roaming figure and ignore its keys meanwhile. */
    spielt(an) { z.spielt = an; figur.show = !an; if (an) hain().fenster?.(null); z.tasten = [0, 0]; z.roh = [0, 0]; z.pult = { fahren: [0, 0], kamera: [0, 0] }; z.ziel = null; gedrueckt.clear(); },
    /** Follow the figure (true) or not. `kurs`: the bearing the follow view begins on (else the game camera's: the same picture as after a match). */
    folge(an, kurs = KAMERA.richtung) {
      z.folgt = an; z.kamera = null; z.gesetzt = 0; z.kursGesetzt = null; z.neigGesetzt = null; z.umsehen = 0; z.kursZiel = null;
      z.voraus = [0, 0]; z.weiter = 1;
      if (an) { z.kurs = kurs; z.sichtKurs = null; }
      z.hoch = 0;
      if (an) z.abstand = z.wunsch[aufDemPlatz(z.ab) ? 'platz' : 'viertel']; // straight to the distance of the place: no gliding in and out when the view begins
      if (!an) { hain().fenster?.(null); viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY); zeigeHaeuser(new Set()); z.aufPlatz = false; aufPlatz(false); }
    },
    /**
     * The view the figure is seen from when the camera does not follow it: compass bearing and degrees below the horizon
     * (the isometric view, a change of view in progress); null for none. Keys then mean the screen of that view, and
     * houses and crowns in front of the figure make way.
     */
    blickVon(kurs, neigung = 30) {
      if (kurs === null && z.sichtKurs !== null) { hain().fenster?.(null); zeigeHaeuser(new Set()); }
      z.sichtKurs = kurs; z.sichtNeigung = neigung;
      if (!amPlatzSichtbar(z) && z.aufPlatz) { z.aufPlatz = false; aufPlatz(false); } // out of view: no button to start the match
    },
    /** Where the follow camera will stand once folge(true, kurs) starts it: { en (UTM), hoehe, kurs, neigung, abstand }. */
    startBlick(kurs = KAMERA.richtung) {
      const abstand = z.wunsch[aufDemPlatz(z.ab) ? 'platz' : 'viertel'], b = schiene(abstand);
      return { en: zuGitter(z.ab), hoehe: b.ziel, kurs, neigung: b.neigung, abstand: b.abstand };
    },
    /** The touch screen's pad of direction keys: [right, up], length ≤ 1 (bedienung.js). */
    beruehre(v) { if (z.spielt) v = [0, 0]; const war = z.beruehrt; z.beruehrt = v; if (v[0] || v[1] || war[0] || war[1]) viewer.scene.requestRender(); },
    /** A gamepad's sticks, each [x, y] of length ≤ 1: `fahren` to the right and into the picture, `kamera` turn and distance; and its shoulder buttons ({ sprint, ueberblick, umsehen } held, `mitte` just pressed: SCHULTER). */
    pult(fahren, kamera, schulter = {}) {
      if (z.spielt) { z.pult = { fahren: [0, 0], kamera: [0, 0] }; return; }
      const war = z.pult;
      z.pult = { fahren, kamera, sprint: !!schulter.sprint, ueberblick: !!schulter.ueberblick, umsehen: !!schulter.umsehen };
      if (schulter.mitte && z.folgt) z.kursZiel = kursEntlang(z.letzte); // L: behind the figure, the way it last drove
      if (fahren[0] || fahren[1] || kamera[0] || kamera[1] || war.fahren[0] || war.fahren[1] || schulter.mitte || z.pult.ueberblick !== !!war.ueberblick || z.pult.umsehen !== !!war.umsehen) viewer.scene.requestRender();
    },
    tippe(bildpunkt) { if (!z.folgt) return false; const en = bodenpunkt(bildpunkt); if (!en) return false; const de = en[0] - frame.ursprung_utm32[0], dn = en[1] - frame.ursprung_utm32[1]; z.ziel = [de * frame.achse_a[0] + dn * frame.achse_a[1], de * frame.achse_b[0] + dn * frame.achse_b[1]]; return true; },
  };
}
