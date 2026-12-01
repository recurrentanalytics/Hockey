// The shared state of the Three.js world (src/drei/welt3.js and its parts in src/drei/welt3/): one object that main()
// makes and hands to every part, instead of variables inside one closure. What more than one part reads or writes
// lives here, with the part that writes it; what only one part uses stays inside that part.
//
// The parts: kamera.js (cameras, views, zoom), fern.js (the far view: approach picture, overview far out, trips over
// the city), eingabe.js (keys, touch, gamepad), start.js (start menu, approach, title), buehne.js (the story's stage).
// welt3.js builds the world, wires the parts and runs the frame.
import { ISO } from '../../welt/iso.js';
import { KAMERA } from '../../welt/baeume.js';

/** Degrees to radians. */
export const rad = (g) => (g * Math.PI) / 180;

/** A value remembered on the device (undefined `v`: read it); a private window keeps nothing. */
export const merke = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* private window */ } return null; };

/** The day of the year now (1 = 1 January, UTC). */
export const tagImJahrJetzt = () => Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 864e5);

/** The shared state, as main() starts. `Q`: the page's URL parameters; `melde`: the one place for messages. */
export function neuerZustand({ Q, melde }) {
  return {
    Q, melde,
    // ---- fixed once the world is loaded (welt3.js): THREE, renderer, scene, welt (the group in east/north/up),
    // frame, E0/N0, A/B (the court's axes), lokal, zuLokal, inSzene, ASSETS, fenster, hindernisse, pixelBoden,
    // geschichteGruppe, startKnopf, nebenher, ladeSchritt, vorBild/nachBild (what runs before/after each frame)
    THREE: null, renderer: null, scene: null, welt: null, frame: null, E0: 0, N0: 0, A: null, B: null,
    lokal: null, zuLokal: null, inSzene: null, ASSETS: null, fenster: null, hindernisse: null, pixelBoden: null,
    geschichteGruppe: null, startKnopf: null, nebenher: null, ladeSchritt: () => {},
    vorBild: [], nachBild: [],
    // ---- the parts, once started (welt3.js): kamera.js, fern.js, eingabe.js, start.js; and the world's own
    kamera: null, fern: null, eingabe: null, start: null,
    spiel: null, rahmen: null, bedienung: null, musik: null, licht: null, stadt: null, kacheln: null, erde: null,
    blatt: null, startZeit: 0, // (blatt.js: ?blatt=<name>, a fixed camera and world for the comparison with Godot; the page's start time)
    ball: null, flug: null, nachmittag: null, geschichte: null, anflugVideo: null,
    starteSpiel: () => {}, amPlatz: () => false, himmelSetze: () => {},
    // ---- what the page is (welt3.js, start.js): the story runs; the approach runs; act 0 (the grey world)
    mitGeschichte: false, mitFlug: false, akt: null,
    vomTitel: Promise.resolve(), // (start.js: resolves at „Losfahren“; the story waits for it)
    video: null, videoStand: '', // (start.js: the approach's video loaded ahead, and how it went, for the report)
    // ---- the figure (welt3.js; the story changes it through buehne.js)
    z: null, // the figure's physics state (spieler.js, schritt)
    zusatz: null, // what the story asks of the figure: { gas, schub, hoch }
    fh: 1.44, fw: 1, figurDa: true, // its height and width in metres; whether it shows
    // ---- the view (kamera.js; also start.js, buehne.js, eingabe.js, the frame)
    ansicht: 'fahren', // 'fahren' | 'iso' | 'schraeg' (the overview); set by kamera.js at start
    kurs: KAMERA.richtung, abstand: 11, // behind the figure: bearing (deg), distance (m)
    dreh: 0, stufe: ISO.start, isoVersatz: [0, 0], // iso: quarter turns, zoom step, dragged away from the figure (m)
    ueber: { kurs: 25, neigung: 38, abstand: 330, ziel: [0, 0, 0] }, // the overview, as in the CesiumJS world (VIEWS.schraeg)
    gleit: [0, 0], // (local metres) the camera behind the figure for a moment: a switch to another child glides over
    zoomZiel: null, // { fahren | schraeg: metres } while a + or − step glides
    wechselZustand: null, // the rig's state in between two views, while a change runs
    breiteJetzt: 0, // the iso view's width (m) last drawn
    nachFlug: null, // what the approach still has to tidy when its last change of view is cut short (kamera.js, flugAufraeumen)
    flaeche: { w: 0, h: 0 }, // the window's size, kept (kamera.js)
    kameraJetzt: null, // the camera of the last frame drawn
    // ---- the far view (fern.js, start.js): the approach's camera and how far up it is
    flugJetzt: null, // the approach's camera, in the rig's terms (erde3.js, flugZustand), while it is shown
    ankunftJetzt: null, // what shows at that height (erde3.js, ankunft)
    flugWeite: 0, viertelAn: true, googleFlug: null,
    weitSicht: false, // the far city shows (the flight, the overview): its snow plain reaches the horizon (stadt3.js)
    // ---- the weather (welt3.js, umwelt3.js): read by the approach and the far view
    sonneJetzt: null, jahrestag: tagImJahrJetzt(), wetterLook: 'sun', schneeAmBoni: 0,
    // ---- input (eingabe.js; the frame reads it)
    gedrueckt: new Set(), padWert: [0, 0], stick: [0, 0], kameraStick: [0, 0], padSprint: false, padKippen: 0,
  };
}
