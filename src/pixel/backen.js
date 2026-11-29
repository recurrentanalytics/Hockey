// Baking the pixel world with the 3D world itself: the quarter as it already is (houses with their façades and
// roofs, the ground with its details, trees, furniture, parked cars, light) is photographed once from the fixed
// view, tile by tile, with an orthographic camera at a whole number of pixels per metre. Next to the colour comes
// the depth of every pixel, so the 2D stage can let houses and trees hide the figures that move in front of them.
// Nothing is drawn anew here: what the 3D world shows is what the pixel world shows.
//
// The view is the one of graphics B (iso.js): turned 45° to the court, looking down 30°.

/** The fixed view as numbers: heading h and pitch p (radians), pixels per metre, the unit vectors of the screen. */
export function blick(headingGrad, neigungGrad, pxJeM) {
  const h = (headingGrad * Math.PI) / 180, p = (neigungGrad * Math.PI) / 180;
  return {
    h, p, px: pxJeM,
    rechts: [Math.cos(h), -Math.sin(h)],                                   // east/north of the screen's x
    vor: [Math.sin(h), Math.cos(h)],                                        // into the picture, on the ground
    richtung: [Math.sin(h) * Math.cos(p), Math.cos(h) * Math.cos(p), -Math.sin(p)], // the view, east/north/up
  };
}

/** A point (metres east, north, up from the origin) on the baked picture: [x, y] in pixels, before the shift of the picture. */
export const aufsBild = (b, [e, n, z = 0]) => [(e * b.rechts[0] + n * b.rechts[1]) * b.px, (-(e * b.vor[0] + n * b.vor[1]) * Math.sin(b.p) - z * Math.cos(b.p)) * b.px];

/** How far a point lies along the view (metres): what is further is hidden by what is nearer. */
export const sichtTiefe = (b, [e, n, z = 0]) => e * b.richtung[0] + n * b.richtung[1] + z * b.richtung[2];

/** The ground point the camera looks at for a pixel (x, y) of the picture (before its shift): the inverse of aufsBild at z = 0. */
export function vomBild(b, [x, y]) {
  const u = x / b.px, v = -y / (b.px * Math.sin(b.p));
  return [u * b.rechts[0] + v * b.vor[0], u * b.rechts[1] + v * b.vor[1]];
}

// ------------------------------------------------------------------ the photographs (browser, CesiumJS)

// a pass that writes the depth into the colour, 24 bits (the colour of the same frame is taken before it)
const TIEFE_PASS = `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
in vec2 v_textureCoordinates;
void main() {
  float d = czm_readDepth(depthTexture, v_textureCoordinates);
  float r = floor(d * 255.0), g = floor(fract(d * 255.0) * 255.0), b = floor(fract(d * 65025.0) * 255.0);
  out_FragColor = vec4(r / 255.0, g / 255.0, b / 255.0, 1.0);
}`;

/**
 * Photograph the quarter. `ursprung` [E, N] and `radius` (m) say what; `pos(en, h)` places the camera.
 * `vorher()` / `nachher()` hide and show what moves (it is drawn by the stage). Returns { farbe (canvas),
 * tiefe (Float32Array, metres along the view, Infinity where nothing is), breite, hoehe, x0, y0, b }.
 */
export async function backe({ Cesium, viewer, pos, ursprung, heading, neigung = 30, pxJeM = 12, radius = 120, farbpass = null, vorher = () => {}, nachher = () => {}, fortschritt = () => {} }) {
  const { scene, camera } = viewer, b = blick(heading, neigung, pxJeM);
  const alt = { frustum: camera.frustum, skala: viewer.resolutionScale, empf: viewer.useBrowserRecommendedResolution, nebel: scene.fog.enabled, himmel: scene.skyAtmosphere?.show };
  viewer.useBrowserRecommendedResolution = true; viewer.resolutionScale = 1; scene.fog.enabled = false;
  vorher();
  const bw = scene.drawingBufferWidth, bh = scene.drawingBufferHeight;
  // the look of pixel art: fewer shades and a dark outline where the depth jumps (iso.js), baked into the picture
  const stil = farbpass ? scene.postProcessStages.add(new Cesium.PostProcessStage({ fragmentShader: farbpass, uniforms: { u_pixel: new Cesium.Cartesian2(1 / bw, 1 / bh), u_stufen: 6 } })) : null;
  camera.frustum = new Cesium.OrthographicFrustum({ width: bw / pxJeM, aspectRatio: bw / bh, near: 1, far: 3000 });
  // the picture: every ground point within the radius, and room above it for the houses
  const ecken = [[-radius, -radius], [radius, -radius], [radius, radius], [-radius, radius]].map((p) => aufsBild(b, [p[0], p[1], 0]));
  const x0 = Math.floor(Math.min(...ecken.map((p) => p[0]))), x1 = Math.ceil(Math.max(...ecken.map((p) => p[0])));
  const y0 = Math.floor(Math.min(...ecken.map((p) => p[1])) - 45 * pxJeM * Math.cos(b.p)), y1 = Math.ceil(Math.max(...ecken.map((p) => p[1])));
  const W = x1 - x0, H = y1 - y0;
  const farbe = Object.assign(document.createElement('canvas'), { width: W, height: H }), fg = farbe.getContext('2d', { willReadFrequently: true });
  const tiefe = new Float32Array(W * H).fill(Infinity);
  const zwischen = Object.assign(document.createElement('canvas'), { width: bw, height: bh }), zg = zwischen.getContext('2d', { willReadFrequently: true });
  const weit = 1500, near = camera.frustum.near, far = camera.frustum.far;
  const fertig = () => scene.globe.tilesLoaded;
  const nx = Math.ceil(W / bw), ny = Math.ceil(H / bh);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    // the tile's centre as a pixel of the picture, and the ground point it shows (whole pixels: tiles meet exactly)
    const cx = x0 + i * bw + bw / 2, cy = y0 + j * bh + bh / 2, [de, dn] = vomBild(b, [cx, cy]);
    const stand = [ursprung[0] + de - b.richtung[0] * weit, ursprung[1] + dn - b.richtung[1] * weit];
    camera.setView({ destination: pos(stand, -b.richtung[2] * weit), orientation: { heading: b.h, pitch: -b.p, roll: 0 } });
    camera.frustum.width = bw / pxJeM; camera.frustum.aspectRatio = bw / bh; // after setView: it sets an orthographic width of its own
    for (let n = 0; n < 200 && !(fertig() && n > 6); n++) { scene.render(); await new Promise((r) => setTimeout(r, 30)); }
    scene.render(); zg.clearRect(0, 0, bw, bh); zg.drawImage(scene.canvas, 0, 0, bw, bh);
    fg.drawImage(zwischen, i * bw, j * bh);
    const pass = scene.postProcessStages.add(new Cesium.PostProcessStage({ fragmentShader: TIEFE_PASS })); // removing a stage destroys it: a new one each tile
    scene.render(); zg.clearRect(0, 0, bw, bh); zg.drawImage(scene.canvas, 0, 0, bw, bh); scene.postProcessStages.remove(pass);
    const d = zg.getImageData(0, 0, bw, bh).data, tiefeMitte = sichtTiefe(b, [de, dn, 0]);
    for (let y = 0; y < bh; y++) {
      const Y = j * bh + y; if (Y >= H) break;
      for (let x = 0; x < bw; x++) {
        const X = i * bw + x; if (X >= W) break;
        const o = (y * bw + x) * 4, w = d[o] / 255 + d[o + 1] / 65025 + d[o + 2] / 16581375;
        // camera at depth tiefeMitte − weit; window depth 1 is nothing (the sky)
        if (w < 0.99999) tiefe[Y * W + X] = tiefeMitte - weit + near + w * (far - near);
      }
    }
    fortschritt((j * nx + i + 1) / (nx * ny));
  }
  camera.frustum = alt.frustum; viewer.resolutionScale = alt.skala; viewer.useBrowserRecommendedResolution = alt.empf; scene.fog.enabled = alt.nebel;
  if (stil) scene.postProcessStages.remove(stil);
  nachher();
  return { farbe, tiefe, breite: W, hoehe: H, x0, y0, b };
}
