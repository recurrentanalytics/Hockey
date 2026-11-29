// Graphics option B: the world in the classic isometric pixel look. The same world (houses, trees, figures, cars,
// weather, light), only seen differently:
//   - an orthographic camera (no vanishing points), turned 45° to the court's axes and looking down 30°, so a line
//     on the ground runs two pixels across for one up (the 2:1 stair of isometric pixel art)
//   - drawn at half the screen's resolution and enlarged with hard pixels, in whole zoom steps only
//   - the camera held on whole pixels, so nothing shimmers when it moves
//   - a colour pass: fewer shades, ordered dithering, a dark one-pixel outline where the depth jumps
// Switch: welt.html?grafik=iso, or the panel (remembered on the device); ?grafik=a back to the usual view.
// The upper part is pure (tests/iso.test.mjs), the lower part works the CesiumJS camera.

export const ISO = {
  neigung: 30,                 // degrees down from the horizon: sin 30° = 1/2, the 2:1 stair
  stufen: [3, 4, 6, 8, 12, 16], // render pixels per metre, the zoom steps
  start: 2,                    // the step it opens with: 6 px/m, about 100 m across a wide window
  aufloesung: 2,               // one render pixel is 2 × 2 screen pixels
  stufenFarbe: 6,              // shades per colour channel after the colour pass
  schluessel: 'boni.grafik',
};

const rad = (g) => (g * Math.PI) / 180;

/** Is graphics option B on? The address wins (?grafik=iso, ?grafik=a), then what was chosen on the device. */
export const istIso = (q, gemerkt) => (q.get('grafik') ? q.get('grafik') === 'iso' : gemerkt === 'iso');

/** How steep a line along the ground runs on the screen, for a camera looking down `neigung` degrees: 0.5 is the 2:1 stair. */
export const treppe = (neigung = ISO.neigung) => Math.sin(rad(neigung));

/** The camera's heading (degrees from north) for a turn `dreh` (quarter turns): 45° to the court's axis `achse`. */
export const richtung = (achse, dreh = 0) => ((((achse + 45 + 90 * dreh) % 360) + 360) % 360);

/** The next zoom step, kept inside the list. */
export const zoomStufe = (stufe, schritt) => Math.min(ISO.stufen.length - 1, Math.max(0, stufe + schritt));

/** How wide the orthographic view is, in metres, for a canvas `breitePx` CSS pixels wide at `pxJeM` render pixels per metre. */
export const sichtBreite = (breitePx, pxJeM, aufloesung = ISO.aufloesung) => breitePx / aufloesung / pxJeM;

/**
 * The point the camera looks at, held on whole render pixels. `ziel` is in metres east/north from a fixed origin;
 * across the screen it moves by whole pixels, along the view on the ground by whole pixels too (a metre along the
 * ground is sin(neigung) metres on the screen). Returns the held point.
 */
export function einrasten([e, n], heading, pxJeM, neigung = ISO.neigung) {
  const h = rad(heading), rechts = [Math.cos(h), -Math.sin(h)], vor = [Math.sin(h), Math.cos(h)], s = Math.sin(rad(neigung));
  const a = Math.round((e * rechts[0] + n * rechts[1]) * pxJeM) / pxJeM;
  const b = Math.round((e * vor[0] + n * vor[1]) * s * pxJeM) / (s * pxJeM);
  return [a * rechts[0] + b * vor[0], a * rechts[1] + b * vor[1]];
}

/** A drag of (dx, dy) CSS pixels moves the point looked at by this much (metres east/north): the ground follows the hand. */
export function ziehen([dx, dy], heading, pxJeM, aufloesung = ISO.aufloesung, neigung = ISO.neigung) {
  const h = rad(heading), m = 1 / (pxJeM / aufloesung) /* metres per CSS pixel */, s = Math.sin(rad(neigung));
  const quer = -dx * m, laengs = (dy * m) / s;
  return [quer * Math.cos(h) + laengs * Math.sin(h), -quer * Math.sin(h) + laengs * Math.cos(h)];
}

// ------------------------------------------------------------------ the camera and the colour pass (browser)

export const FARBPASS = `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform vec2 u_pixel;
uniform float u_stufen;
in vec2 v_textureCoordinates;
float bayer(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float i = q.x + q.y * 4.0;
  return (i == 0.0 ? 0.0 : i == 1.0 ? 8.0 : i == 2.0 ? 2.0 : i == 3.0 ? 10.0 : i == 4.0 ? 12.0 : i == 5.0 ? 4.0 : i == 6.0 ? 14.0 : i == 7.0 ? 6.0
        : i == 8.0 ? 3.0 : i == 9.0 ? 11.0 : i == 10.0 ? 1.0 : i == 11.0 ? 9.0 : i == 12.0 ? 15.0 : i == 13.0 ? 7.0 : i == 14.0 ? 13.0 : 5.0) / 16.0;
}
void main() {
  vec4 c = texture(colorTexture, v_textureCoordinates);
  // fewer shades per channel, ordered dithering between them
  vec3 q = floor(c.rgb * (u_stufen - 1.0) + bayer(gl_FragCoord.xy)) / (u_stufen - 1.0);
  // a dark outline where the depth jumps (a roof against the street, a tree against a wall)
  float d = czm_readDepth(depthTexture, v_textureCoordinates), sprung = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(-1.0, 0.0) : i == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
    float n = czm_readDepth(depthTexture, v_textureCoordinates + o * u_pixel);
    sprung = max(sprung, n - d);
  }
  if (sprung > 0.0015 && d < 0.999) q = mix(q, vec3(0.165, 0.114, 0.102), 0.85);
  out_FragColor = vec4(q, c.a);
}`;

/**
 * Switch the view to option B. `ziel()` gives the point to look at first (UTM), `achse` the court's axis (degrees
 * from north), `anstossen(ms)` asks for frames. Returns { an, aus, dreh(±1), zoom(±1), schiebe([de, dn]), folge(en) }.
 */
export function starteIso({ Cesium, viewer, pos, ursprung, ziel, achse, anstossen = () => {} }) {
  const { scene, camera } = viewer, canvas = scene.canvas, ssc = scene.screenSpaceCameraController;
  let stufe = ISO.start, dreh = 0, punkt = [...ziel], aktiv = false, perspektive = null, pass = null, vorher = null, folgt = false;
  const px = () => ISO.stufen[stufe], heading = () => richtung(achse, dreh);
  const mitteJetzt = () => { const [e, n] = einrasten([punkt[0] - ursprung[0], punkt[1] - ursprung[1]], heading(), px()); return [ursprung[0] + e, ursprung[1] + n]; };
  function stellen() {
    if (!aktiv) return;
    const mitte = mitteJetzt(), h = rad(heading()), p = rad(ISO.neigung), weit = 900;
    // the camera stands far back along the view, so nothing of the quarter is behind it (orthographic: distance does not change the size)
    const stand = [mitte[0] - Math.sin(h) * Math.cos(p) * weit, mitte[1] - Math.cos(h) * Math.cos(p) * weit];
    camera.setView({ destination: pos(stand, Math.sin(p) * weit), orientation: { heading: h, pitch: -p, roll: 0 } });
    // the width after setView: CesiumJS sets an orthographic frustum's width from the distance when the view is set
    const fr = camera.frustum;
    fr.width = sichtBreite(canvas.clientWidth, px());
    fr.aspectRatio = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    pass.uniforms.u_pixel = new Cesium.Cartesian2(1 / Math.max(1, scene.drawingBufferWidth), 1 / Math.max(1, scene.drawingBufferHeight));
    anstossen(400);
  }
  const tasten = (ev) => {
    if (!aktiv || ev.target?.tagName === 'INPUT' || ev.target?.tagName === 'SELECT') return;
    const k = ev.key;
    if (k === 'q' || k === 'Q') dreh -= 1; else if (k === 'e' || k === 'E') dreh += 1;
    else if (k === '+' || k === '=') stufe = zoomStufe(stufe, 1); else if (k === '-') stufe = zoomStufe(stufe, -1);
    else if (k.startsWith('Arrow') && !folgt) { const d = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[k]; const m = ziehen(d, heading(), px()); punkt = [punkt[0] + m[0], punkt[1] + m[1]]; } // with the figure, the arrows are its own
    else return;
    ev.preventDefault(); stellen();
  };
  let zug = null;
  const runter = (ev) => { if (aktiv && ev.button === 0) zug = [ev.clientX, ev.clientY]; };
  const bewegt = (ev) => { if (!zug) return; const m = ziehen([ev.clientX - zug[0], ev.clientY - zug[1]], heading(), px()); zug = [ev.clientX, ev.clientY]; punkt = [punkt[0] + m[0], punkt[1] + m[1]]; stellen(); };
  const hoch = () => { zug = null; };
  const rad_ = (ev) => { if (!aktiv) return; ev.preventDefault(); stufe = zoomStufe(stufe, ev.deltaY < 0 ? 1 : -1); stellen(); };
  return {
    get aktiv() { return aktiv; }, get stufe() { return stufe; }, get dreh() { return dreh; }, get punkt() { return punkt; },
    /** What the view shows (on or not): the point looked at (UTM, on whole pixels), bearing, tilt and width in metres. For the camera rig. */
    blick: () => ({ en: mitteJetzt(), kurs: heading(), neigung: ISO.neigung, breite: sichtBreite(canvas.clientWidth, px()) }),
    an() {
      if (aktiv) return;
      aktiv = true;
      perspektive = camera.frustum;
      camera.frustum = new Cesium.OrthographicFrustum({ width: 100, aspectRatio: 1, near: 1, far: 4000 });
      vorher = { aufloesung: viewer.resolutionScale, empfohlen: viewer.useBrowserRecommendedResolution, bild: canvas.style.imageRendering, ssc: [ssc.enableRotate, ssc.enableTranslate, ssc.enableZoom, ssc.enableTilt, ssc.enableLook] };
      viewer.useBrowserRecommendedResolution = true; viewer.resolutionScale = 1 / ISO.aufloesung;
      canvas.style.imageRendering = 'pixelated';
      ssc.enableRotate = ssc.enableTranslate = ssc.enableZoom = ssc.enableTilt = ssc.enableLook = false;
      pass = scene.postProcessStages.add(new Cesium.PostProcessStage({ fragmentShader: FARBPASS, uniforms: { u_pixel: new Cesium.Cartesian2(0.001, 0.001), u_stufen: ISO.stufenFarbe } }));
      addEventListener('keydown', tasten); canvas.addEventListener('pointerdown', runter); addEventListener('pointermove', bewegt); addEventListener('pointerup', hoch); canvas.addEventListener('wheel', rad_, { passive: false });
      addEventListener('resize', stellen);
      stellen();
    },
    aus() {
      if (!aktiv) return;
      aktiv = false;
      camera.frustum = perspektive;
      viewer.resolutionScale = vorher.aufloesung; viewer.useBrowserRecommendedResolution = vorher.empfohlen; canvas.style.imageRendering = vorher.bild;
      [ssc.enableRotate, ssc.enableTranslate, ssc.enableZoom, ssc.enableTilt, ssc.enableLook] = vorher.ssc;
      scene.postProcessStages.remove(pass); pass = null;
      removeEventListener('keydown', tasten); canvas.removeEventListener('pointerdown', runter); removeEventListener('pointermove', bewegt); removeEventListener('pointerup', hoch); canvas.removeEventListener('wheel', rad_);
      removeEventListener('resize', stellen);
      anstossen(400);
    },
    dreh(r) { dreh += r; stellen(); },
    zoom(r) { stufe = zoomStufe(stufe, r); stellen(); },
    schiebe([de, dn]) { punkt = [punkt[0] + de, punkt[1] + dn]; stellen(); },
    /** Follow the roaming figure (true) or look round freely (false). */
    set folgt(an) { folgt = an; },
    /** Look at a point (UTM), e.g. the roaming figure; while the view is off this only sets the point. */
    folge(en) { if (!en || (Math.abs(en[0] - punkt[0]) < 1e-6 && Math.abs(en[1] - punkt[1]) < 1e-6)) return; punkt = [...en]; stellen(); },
  };
}
