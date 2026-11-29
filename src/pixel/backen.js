// Baking the pixel world with the 3D world itself: the quarter as it already is (houses with their façades and
// roofs, the ground with its details, trees, furniture, parked cars, light) is photographed once from the fixed
// view, tile by tile, with an orthographic camera at a whole number of pixels per metre. Nothing is drawn anew.
//
// Where a figure is hidden: the 3D world's own house meshes (haus.js, netz) and the trees' trunks and crowns are put
// once through a small depth buffer in the same projection. A sprite is a billboard as in the 3D world: all of it
// lies at the depth of its foot.
//
// Every point goes through the same map as the houses in the 3D world (haeuser.js, stelle): metres east and north
// of the origin on the UTM grid, and up, onto the globe; then along the camera's own axes. So the picture, the depth
// and the sprites meet to the pixel.

/** The map of the 3D world: local metres (east, north on the UTM grid, up) → a point on the globe (as haeuser.js places the houses). */
export function weltpunkt(Cesium, pos, ursprung) {
  const C = Cesium.Cartesian3, o = pos(ursprung, 0);
  const ost = C.multiplyByScalar(C.subtract(pos([ursprung[0] + 100, ursprung[1]], 0), o, new C()), 0.01, new C());
  const nord = C.multiplyByScalar(C.subtract(pos([ursprung[0], ursprung[1] + 100], 0), o, new C()), 0.01, new C());
  const auf = Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(o, new C());
  return { o, ost, nord, auf, lokal: (x, y, z, aus = new C()) => C.add(o, C.add(C.multiplyByScalar(ost, x, new C()), C.add(C.multiplyByScalar(nord, y, new C()), C.multiplyByScalar(auf, z, new C()), new C()), new C()), aus) };
}

/** Projection along the camera's axes: a point relative to O → [x, y] pixels (y down) and its depth (metres along the view). */
export function ansicht(r, u, d, px) {
  return (p) => [(p[0] * r[0] + p[1] * r[1] + p[2] * r[2]) * px, -(p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) * px, p[0] * d[0] + p[1] * d[1] + p[2] * d[2]];
}

/** Rasterise a triangle (pixels x, y and depth) into a depth buffer of width W, height H: the nearest wins. */
export function dreieck(tiefe, W, H, a, b, c) {
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  const flaeche = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(flaeche) < 1e-9) return;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + 0.5, py = y + 0.5;
    const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / flaeche, w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / flaeche, w2 = 1 - w0 - w1;
    if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
    const z = w0 * a[2] + w1 * b[2] + w2 * c[2], i = y * W + x;
    if (z < tiefe[i]) tiefe[i] = z;
  }
}

// ------------------------------------------------------------------ the photographs (browser, CesiumJS)

/**
 * Photograph the quarter. `ursprung` [E, N] and `radius` (m) say what; `heading`/`neigung` (degrees) the view.
 * `netze`: the house meshes in local metres ({ positionen, indizes }); `baeume`: [{ en, hoehe, krone, stamm }].
 * `vorher()` hides what moves (the stage draws it). Returns { farbe (canvas), tiefe (Float32Array), breite,
 * hoehe, zuBild(en, z) → [x, y], tiefeVon(en, z) }.
 */
export async function backe({ Cesium, viewer, pos, ursprung, heading, neigung = 30, pxJeM = 12, radius = 120, farbpass = null, netze = [], baeume = [], vorher = () => {}, fortschritt = () => {} }) {
  const { scene, camera } = viewer, C = Cesium.Cartesian3;
  const alt = { frustum: camera.frustum, skala: viewer.resolutionScale, empf: viewer.useBrowserRecommendedResolution, nebel: scene.fog.enabled };
  viewer.useBrowserRecommendedResolution = true; viewer.resolutionScale = 1; scene.fog.enabled = false;
  vorher();
  const bw = scene.drawingBufferWidth, bh = scene.drawingBufferHeight;
  const stil = farbpass ? scene.postProcessStages.add(new Cesium.PostProcessStage({ fragmentShader: farbpass, uniforms: { u_pixel: new Cesium.Cartesian2(1 / bw, 1 / bh), u_stufen: 6 } })) : null;
  camera.frustum = new Cesium.OrthographicFrustum({ width: bw / pxJeM, aspectRatio: bw / bh, near: 1, far: 3000 });
  const welt = weltpunkt(Cesium, pos, ursprung), O = welt.o;
  // the camera's axes, once: the view of graphics B at the origin
  camera.setView({ destination: welt.lokal(0, 0, 400), orientation: { heading: (heading * Math.PI) / 180, pitch: (-neigung * Math.PI) / 180, roll: 0 } });
  const R = C.clone(camera.rightWC), U = C.clone(camera.upWC), D = C.clone(camera.directionWC);
  const proj = ansicht([R.x, R.y, R.z], [U.x, U.y, U.z], [D.x, D.y, D.z], pxJeM), rel = new C();
  const zuBildAbs = (p) => { C.subtract(p, O, rel); return proj([rel.x, rel.y, rel.z]); };
  const lokalAbs = (x, y, z) => zuBildAbs(welt.lokal(x, y, z));
  // the picture: every ground point within the radius, room above for the houses
  const ecken = [[-radius, -radius], [radius, -radius], [radius, radius], [-radius, radius]].flatMap(([x, y]) => [lokalAbs(x, y, 0), lokalAbs(x, y, 45)]);
  const x0 = Math.floor(Math.min(...ecken.map((p) => p[0]))), y0 = Math.floor(Math.min(...ecken.map((p) => p[1])));
  const W = Math.ceil(Math.max(...ecken.map((p) => p[0]))) - x0, H = Math.ceil(Math.max(...ecken.map((p) => p[1]))) - y0;
  const farbe = Object.assign(document.createElement('canvas'), { width: W, height: H }), fg = farbe.getContext('2d', { willReadFrequently: true });
  const weit = 1500, nx = Math.ceil(W / bw), ny = Math.ceil(H / bh);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    // the tile's centre in picture pixels; the camera looks at the point of the view plane through O that lies there
    const cx = x0 + i * bw + bw / 2, cy = y0 + j * bh + bh / 2;
    const ziel = C.add(O, C.add(C.multiplyByScalar(R, cx / pxJeM, new C()), C.multiplyByScalar(U, -cy / pxJeM, new C()), new C()), new C());
    camera.setView({ destination: C.subtract(ziel, C.multiplyByScalar(D, weit, new C()), new C()), orientation: { direction: D, up: U } });
    camera.frustum.width = bw / pxJeM; camera.frustum.aspectRatio = bw / bh; // after setView: it sets an orthographic width of its own
    for (let n = 0; n < 200 && !(scene.globe.tilesLoaded && n > 6); n++) { scene.render(); await new Promise((r) => setTimeout(r, 30)); }
    scene.render(); fg.drawImage(scene.canvas, 0, 0, bw, bh, i * bw, j * bh, bw, bh);
    fortschritt((j * nx + i + 1) / (nx * ny));
  }
  if (stil) scene.postProcessStages.remove(stil);
  camera.frustum = alt.frustum; viewer.resolutionScale = alt.skala; viewer.useBrowserRecommendedResolution = alt.empf; scene.fog.enabled = alt.nebel;
  // the depth: the houses' own meshes and the trees, in the same projection
  const tiefe = new Float32Array(W * H).fill(Infinity), punkt = (x, y, z) => { const [a, b, d] = lokalAbs(x, y, z); return [a - x0, b - y0, d]; };
  for (const m of netze) {
    const p = m.positionen, ecke = [];
    for (let k = 0; k < p.length; k += 3) ecke.push(punkt(p[k], p[k + 1], p[k + 2]));
    for (let k = 0; k < m.indizes.length; k += 3) dreieck(tiefe, W, H, ecke[m.indizes[k]], ecke[m.indizes[k + 1]], ecke[m.indizes[k + 2]]);
  }
  for (const t of baeume) { // a tree is a billboard in the 3D world: all of it at the depth of its foot; trunk and crown as the pictures stand
    const [fx, fy, fd] = punkt(t.en[0] - ursprung[0], t.en[1] - ursprung[1], 0), s = pxJeM, cos = Math.cos((neigung * Math.PI) / 180);
    const krone = t.krone * s, mitteY = fy - (t.hoehe - t.krone) * s * cos, stamm = Math.max(1, t.stamm * s);
    for (let y = Math.floor(mitteY - krone); y <= fy; y++) for (let x = Math.floor(fx - krone); x <= fx + krone; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const inKrone = ((x - fx) / krone) ** 2 + ((y - mitteY) / (krone * 0.9)) ** 2 <= 1, inStamm = Math.abs(x - fx) <= stamm && y >= mitteY;
      if ((inKrone || inStamm) && fd < tiefe[y * W + x]) tiefe[y * W + x] = fd;
    }
  }
  return {
    farbe, tiefe, breite: W, hoehe: H,
    /** A point (UTM east, north, and height) on the picture, in pixels. */
    zuBild: (en, z = 0) => { const [a, b] = lokalAbs(en[0] - ursprung[0], en[1] - ursprung[1], z); return [a - x0, b - y0]; },
    /** How far a point lies along the view, in metres: nearer is smaller. */
    tiefeVon: (en, z = 0) => lokalAbs(en[0] - ursprung[0], en[1] - ursprung[1], z)[2],
  };
}
