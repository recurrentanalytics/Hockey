// The camera rig: one description of what the camera shows, shared by every view of the one world, and the smooth
// way from one view to another. A view never owns the camera here; it only says where it would like it to be.
//
// A camera state, in local metres (east, north, up) round a fixed origin and compass degrees:
//   { ziel [x, y, z]  the point looked at
//     kurs            heading, degrees from north, clockwise
//     neigung         degrees below the horizon
//     breite          how many metres the picture is wide at `ziel` (the framing)
//     fov             the perspective field of view (radians, as CesiumJS counts it: across the wider side)
//     ortho           true for the orthographic view (iso.js); it is then drawn as a perspective of RIG.fovMin }
//
// Perspective ↔ orthographic: CesiumJS cannot blend two kinds of frustum. A dolly zoom can: the field of view closes
// while the camera backs away, so the picture keeps its width at the point looked at. At RIG.fovMin the perspective is
// practically flat, and only then is the frustum swapped. Every frame in between is an ordinary perspective camera.
//
// The upper part is pure (tests/rig.test.mjs); `kameraAdapter` at the end works the CesiumJS camera.

const rad = (g) => (g * Math.PI) / 180;

export const RIG = {
  dauer: 0.9,         // seconds for a change of view
  fovMin: rad(0.5),   // the narrowest perspective: at ±50 m in depth from about 11 km away, sizes differ by under 1 %
};

/** Smootherstep: starts and ends at rest. */
export const weich = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));
/** The smallest turn from bearing a to bearing b, in degrees (−180 … 180). */
export const drehung = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
/** A bearing between a and b, the short way round. */
export const winkelMische = (a, b, k) => (((a + drehung(a, b) * k) % 360) + 360) % 360;

/** tan of half the horizontal field of view, for CesiumJS's fov (across the wider side) and the canvas's width / height. */
const halbQuer = (fov, aspekt = 1) => Math.tan(fov / 2) * (aspekt < 1 ? aspekt : 1);
/** The picture's width (m) at `abstand` metres for a perspective of `fov`. */
export const breiteBei = (abstand, fov, aspekt = 1) => 2 * abstand * halbQuer(fov, aspekt);
/** How far back a perspective of `fov` stands to show `breite` metres across at the point it looks at. */
export const abstandBei = (breite, fov, aspekt = 1) => breite / (2 * halbQuer(fov, aspekt));
/** The field of view a state is drawn with: the orthographic one as the narrowest perspective. */
export const sichtwinkel = (s) => (s.ortho ? RIG.fovMin : s.fov);

/**
 * The camera between state a (k = 0) and b (k = 1), already eased (k = weich(t)). The point looked at moves straight,
 * the bearing turns the short way, the framing changes evenly in scale (log), and the field of view in the scale of its
 * tangent, so that a dolly zoom runs as evenly as a zoom. In between it is always a perspective; at k = 1 it is b.
 */
export function mische(a, b, k) {
  if (k >= 1) return { ...b, ziel: [...b.ziel] };
  const lin = (p, q) => p + (q - p) * k, log = (p, q) => Math.exp(lin(Math.log(p), Math.log(q)));
  const fov = 2 * Math.atan(log(Math.tan(sichtwinkel(a) / 2), Math.tan(sichtwinkel(b) / 2)));
  return {
    ziel: a.ziel.map((p, i) => lin(p, b.ziel[i])),
    kurs: winkelMische(a.kurs, b.kurs, k),
    neigung: lin(a.neigung, b.neigung),
    breite: log(a.breite, b.breite),
    fov,
    ortho: k <= 0 ? !!a.ortho : false,
  };
}

/** Where the camera stands for a state: the point looked at, back along the view by the distance the framing asks for. */
export function stand(s, aspekt = 1) {
  const d = abstandBei(s.breite, sichtwinkel(s), aspekt), h = rad(s.kurs), p = rad(s.neigung);
  const vor = [Math.sin(h) * Math.cos(p), Math.cos(h) * Math.cos(p), -Math.sin(p)];
  return { abstand: d, auge: s.ziel.map((z, i) => z - vor[i] * d), vor };
}

/**
 * Directions given on the screen, on the ground: `eingabe` [right, up] for a camera at bearing `kurs` gives
 * [east, north]. Up is where the camera looks, right is its right.
 */
export function amBoden([x, y], kurs) {
  const h = rad(kurs), vor = [Math.sin(h), Math.cos(h)], rechts = [Math.cos(h), -Math.sin(h)];
  return [rechts[0] * x + vor[0] * y, rechts[1] * x + vor[1] * y];
}

// ------------------------------------------------------------------ the change of view (pure: no CesiumJS)

/**
 * Runs the changes of view. `kamera` is what it works: { lese() → state, setze(state), gesten() → what the camera's
 * own gestures were, sperre() (none while moving), gib(gesten), ruhe() (the perspective back to its own field of
 * view) }. One change at a time; a new one starts from wherever the camera is in between.
 */
export function fuehrung(kamera) {
  let lauf = null, gemerkt = null;
  const ende = (mitAmEnde) => {
    const l = lauf; lauf = null;
    kamera.ruhe(); kamera.gib(gemerkt); gemerkt = null;
    if (mitAmEnde) l.amEnde();
  };
  return {
    get laeuft() { return !!lauf; },
    get t() { return lauf ? lauf.t : null; },
    get zustand() { return lauf?.zustand ?? null; },
    /** Where the change is going (its own name for it), or null. */
    get wohin() { return lauf?.wohin ?? null; },
    /**
     * Change to the view `nach()` describes (asked anew every frame: it may follow the moving figure). `vorher()` runs
     * once the camera has been read (switch off the view one leaves: iso.aus), `amEnde()` once it has arrived (switch
     * on the new one: iso.an, the follow camera). `dauer` in seconds.
     */
    wechsle({ nach, vorher = () => {}, amEnde = () => {}, dauer = RIG.dauer, wohin = null }) {
      const von = lauf ? lauf.zustand : kamera.lese();
      vorher();
      if (!lauf) { gemerkt = kamera.gesten(); kamera.sperre(); }
      lauf = { von, nach, amEnde, dauer: Math.max(0.05, dauer), t: 0, zustand: von, wohin };
      kamera.setze(mische(von, von, 0)); // the same picture, now drawn as a perspective
    },
    /** One frame of `dt` seconds. */
    takt(dt) {
      if (!lauf) return;
      lauf.t = Math.min(1, lauf.t + dt / lauf.dauer);
      lauf.zustand = mische(lauf.von, lauf.nach(), weich(lauf.t));
      kamera.setze(lauf.t >= 1 ? { ...lauf.zustand, ortho: false, fov: sichtwinkel(lauf.zustand) } : lauf.zustand);
      if (lauf.t >= 1) ende(true);
    },
    /** The player takes over (a drag, the wheel, a turn): straight to where the change was going, and its controls. */
    beende() {
      if (!lauf) return;
      lauf.t = 1; lauf.zustand = mische(lauf.von, lauf.nach(), 1);
      kamera.setze({ ...lauf.zustand, ortho: false, fov: sichtwinkel(lauf.zustand) });
      ende(true);
    },
    /** Give the change up where it is (the match takes the camera): gestures and field of view back, nothing switched on. */
    stoppe() { if (lauf) ende(false); },
  };
}

// ------------------------------------------------------------------ the CesiumJS camera (browser)

/**
 * The rig's hands on the CesiumJS camera. `ursprung` is the origin of the local metres (a Cartesian3 on the ground, or a function giving it),
 * `freiFov` the perspective's own field of view.
 */
export function kameraAdapter({ Cesium, viewer, ursprung, freiFov }) {
  const { scene, camera } = viewer, ssc = scene.screenSpaceCameraController, C = Cesium.Cartesian3;
  // the origin may move (the ground height changes with the Google layer): the local frame is taken anew each time
  const rahmen = () => { const enu = Cesium.Transforms.eastNorthUpToFixedFrame(typeof ursprung === 'function' ? ursprung() : ursprung); return { enu, inv: Cesium.Matrix4.inverse(enu, new Cesium.Matrix4()) }; };
  const aspekt = () => scene.canvas.clientWidth / Math.max(1, scene.canvas.clientHeight);
  const lokal = (p) => { const q = Cesium.Matrix4.multiplyByPoint(rahmen().inv, p, new C()); return [q.x, q.y, q.z]; };
  const welt = ([x, y, z]) => Cesium.Matrix4.multiplyByPoint(rahmen().enu, new C(x, y, z), new C());
  const ortho = () => camera.frustum instanceof Cesium.OrthographicFrustum;
  return {
    lokal, welt, aspekt,
    /** What the camera shows now: the point on the ground it looks at, its bearing and tilt, its framing. */
    lese() {
      const auge = lokal(camera.positionWC), r = Cesium.Matrix4.multiplyByPointAsVector(rahmen().inv, camera.directionWC, new C());
      const weit = r.z < -1e-3 ? -auge[2] / r.z : 300;
      const ziel = [auge[0] + r.x * weit, auge[1] + r.y * weit, auge[2] + r.z * weit];
      const kurs = ((Cesium.Math.toDegrees(camera.heading) % 360) + 360) % 360, neigung = -Cesium.Math.toDegrees(camera.pitch);
      if (ortho()) return { ziel, kurs, neigung, breite: camera.frustum.width, fov: RIG.fovMin, ortho: true };
      const d = Math.hypot(auge[0] - ziel[0], auge[1] - ziel[1], auge[2] - ziel[2]);
      return { ziel, kurs, neigung, breite: breiteBei(d, camera.frustum.fov, aspekt()), fov: camera.frustum.fov, ortho: false };
    },
    setze(s) {
      if (ortho()) return; // the orthographic view places itself (iso.js); the rig only moves perspectives
      if (![...s.ziel, s.kurs, s.neigung, s.breite, sichtwinkel(s)].every(Number.isFinite)) return; // never a camera at NaN: CesiumJS would stop drawing
      const fov = sichtwinkel(s);
      camera.frustum.fov = fov;
      camera.lookAt(welt(s.ziel), new Cesium.HeadingPitchRange(rad(s.kurs), -rad(s.neigung), abstandBei(s.breite, fov, aspekt())));
      camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
      scene.requestRender();
    },
    gesten: () => [ssc.enableRotate, ssc.enableTranslate, ssc.enableZoom, ssc.enableTilt, ssc.enableLook],
    sperre() { ssc.enableRotate = ssc.enableTranslate = ssc.enableZoom = ssc.enableTilt = ssc.enableLook = false; },
    gib(g) { if (g) [ssc.enableRotate, ssc.enableTranslate, ssc.enableZoom, ssc.enableTilt, ssc.enableLook] = g; },
    ruhe() { if (!ortho()) camera.frustum.fov = freiFov; },
  };
}
