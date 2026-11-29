// Shadows for everything that is a sprite: the player, spectators, passers-by, benches, lamps, bins.
// A sprite is a picture turned to the camera and throws no shadow of its own, so figures seemed to float.
// Two things ground them:
// - a cast shadow: the sprite's own outline as a face that only the shadow map sees, upright and turned to the
//   sun's bearing, so the shadow has the figure's shape and moves with the sun (as the trees do it, baeume.js);
// - a contact shadow: a small dark patch on the ground under the feet, also there on grey days and at night.
// The sun's direction is a uniform: a new sun changes three numbers, nothing is rebuilt. A moving figure moves
// its two faces by a uniform, too.
import { ladeBild } from './bild.js';

const KOPF = `
in vec3 position3DHigh;
in vec3 position3DLow;
in vec2 st;
in vec2 ecke;      // metres from the foot: along the face's two axes
in float batchId;
uniform vec3 u_a;       // the face's first axis in the world (across the light, or east)
uniform vec3 u_b;       // its second axis (up, or north)
uniform vec3 u_versatz; // where a moving figure stands, from the place it was built at (plus the lift off the ground)
out vec2 v_st;
void main() {
  vec4 p = czm_computePosition();
  p.xyz += u_versatz + u_a * ecke.x + u_b * ecke.y;
  v_st = st;
  gl_Position = czm_modelViewProjectionRelativeToEye * p;
}`;
// drawn into the shadow map only (CesiumJS defines SHADOW_MAP in the shader of that pass; an orthographic view is no shadow pass)
const WURF_FS = `
in vec2 v_st;
uniform sampler2D u_bild;
void main() {
#ifndef SHADOW_MAP
  discard;
#endif
  if (texture(u_bild, v_st).a < 0.5) discard;
  out_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
}`;
// the patch under the feet: round, soft at its rim, in the view only
const FLECK_FS = `
in vec2 v_st;
uniform float u_deckung;
void main() {
#ifdef SHADOW_MAP
  discard;
#endif
  float d = length(v_st);
  if (d > 1.0) discard;
  out_FragColor = vec4(0.04, 0.05, 0.04, u_deckung * (1.0 - smoothstep(0.3, 1.0, d)));
}`;

/** How far a figure's contact shadow reaches, metres, and how dark it is by day and at night. */
export const FLECK = { anteil: 0.4, kleinster: 0.16, groesster: 0.7, hoehe: 0.13, tags: 0.42, nachts: 0.22 };
/** Radius of the contact shadow of a sprite `breite` metres wide. */
export const fleckRadius = (breite) => Math.min(FLECK.groesster, Math.max(FLECK.kleinster, breite * FLECK.anteil));
/** Across the light, in grid metres [east, north], for a sun at compass bearing `azimut` (degrees): the cast face stands along it. */
export const querZumLicht = (azimut, konvergenz = 0) => { const az = ((azimut - konvergenz) * Math.PI) / 180; return [Math.cos(az), -Math.sin(az)]; };

/**
 * `pos(en, h)`: grid metres to the world; `frame`: the place's frame (origin, meridian convergence).
 * Returns { feste(list), bewegt(asset, breite, hoehe), licht(LICHT), raeume() }.
 */
export function figurenschatten({ Cesium, scene, pos, frame, basis }) {
  const ursprung = frame.ursprung_utm32, o = pos(ursprung, 0), diff = (en, h = 0) => Cesium.Cartesian3.subtract(pos(en, h), o, new Cesium.Cartesian3());
  const ost = diff([ursprung[0] + 1, ursprung[1]]), nord = diff([ursprung[0], ursprung[1] + 1]), hoch = diff(ursprung, 1), null3 = new Cesium.Cartesian3(), auf = Cesium.Cartesian3.multiplyByScalar(hoch, FLECK.hoehe, new Cesium.Cartesian3());
  const quer = Cesium.Cartesian3.clone(ost);
  let deckung = FLECK.tags;
  const texturen = new Map(), alle = new Set(); let fest = [];
  const textur = async (asset) => {
    if (!texturen.has(asset.id)) texturen.set(asset.id, ladeBild(new URL(asset.file, basis).href).then((bild) => new Cesium.Texture({ context: scene.context, source: bild,
      sampler: new Cesium.Sampler({ minificationFilter: Cesium.TextureMinificationFilter.NEAREST, magnificationFilter: Cesium.TextureMagnificationFilter.NEAREST }) })));
    return texturen.get(asset.id);
  };
  /** One Primitive of quads: `vierecke` = [{ fuss: Cartesian3, ecken: [[x, y] × 4], st: [[u, v] × 4] }]. */
  const baue = (vierecke, art, bild, mitte, radius) => {
    const P = [], S = [], E = [], I = [];
    for (const v of vierecke) { const i = P.length / 3; for (let m = 0; m < 4; m++) { P.push(v.fuss.x, v.fuss.y, v.fuss.z); E.push(...v.ecken[m]); S.push(...v.st[m]); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); }
    const geometrie = new Cesium.Geometry({
      attributes: { position: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.DOUBLE, componentsPerAttribute: 3, values: new Float64Array(P) }),
        st: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.FLOAT, componentsPerAttribute: 2, values: new Float32Array(S) }),
        ecke: new Cesium.GeometryAttribute({ componentDatatype: Cesium.ComponentDatatype.FLOAT, componentsPerAttribute: 2, values: new Float32Array(E) }) },
      indices: P.length / 3 < 65536 ? new Uint16Array(I) : new Uint32Array(I), primitiveType: Cesium.PrimitiveType.TRIANGLES, boundingSphere: new Cesium.BoundingSphere(mitte, radius),
    });
    const wurf = art === 'wurf';
    const erscheinung = new Cesium.Appearance({ translucent: true, closed: false, vertexShaderSource: KOPF, fragmentShaderSource: wurf ? WURF_FS : FLECK_FS,
      renderState: { depthTest: { enabled: true }, depthMask: false, cull: { enabled: false }, ...(wurf ? {} : { blending: Cesium.BlendingState.ALPHA_BLEND }) } });
    erscheinung.uniforms = wurf ? { u_bild: bild, u_a: quer, u_b: hoch, u_versatz: Cesium.Cartesian3.clone(null3) } : { u_a: ost, u_b: nord, u_versatz: Cesium.Cartesian3.clone(auf), u_deckung: deckung };
    const p = scene.primitives.add(new Cesium.Primitive({ geometryInstances: new Cesium.GeometryInstance({ geometry: geometrie }), appearance: erscheinung, asynchronous: false, compressVertices: false,
      shadows: wurf ? Cesium.ShadowMode.CAST_ONLY : Cesium.ShadowMode.DISABLED, allowPicking: false }));
    p.art = art; alle.add(p);
    return p;
  };
  const weg = (p) => { if (alle.delete(p)) scene.primitives.remove(p); };
  // a sprite's first frame in its strip, mirrored or not, as the four corners of an upright face
  const wurfEck = (asset, breite, hoehe, spiegeln) => { const n = asset.frames ?? 1, u0 = spiegeln ? 1 / n : 0, u1 = spiegeln ? 0 : 1 / n; return { ecken: [[-breite / 2, 0], [breite / 2, 0], [breite / 2, hoehe], [-breite / 2, hoehe]], st: [[u0, 0], [u1, 0], [u1, 1], [u0, 1]] }; };
  const fleckEck = (r) => ({ ecken: [[-r, -r], [r, -r], [r, r], [-r, r]], st: [[-1, -1], [1, -1], [1, 1], [-1, 1]] });
  return {
    /** Sprites that stand still: [{ en, asset, breite, hoehe, spiegeln }]. Replaces the ones given last time. */
    async feste(liste) {
      const neu = [], jeBild = new Map();
      for (const f of liste) (jeBild.get(f.asset) ?? jeBild.set(f.asset, []).get(f.asset)).push(f);
      const mitte = pos(ursprung, 0);
      for (const [asset, figuren] of jeBild) neu.push(baue(figuren.map((f) => ({ fuss: pos(f.en, 0), ...wurfEck(asset, f.breite, f.hoehe, f.spiegeln) })), 'wurf', await textur(asset), mitte, 700));
      // the patch is for figures: a bench or a stall has its foot drawn in its picture
      const figuren = liste.filter((f) => f.asset.kind === 'character');
      if (figuren.length) neu.push(baue(figuren.map((f) => ({ fuss: pos(f.en, 0), ...fleckEck(fleckRadius(f.breite)) })), 'fleck', null, mitte, 700));
      for (const p of fest) weg(p);
      fest = neu;
      scene.requestRender();
    },
    /** A sprite that moves: returns { ort(en), zeige(an), weg() }. Built where the place has its origin and moved by a uniform. */
    bewegt(asset, breite, hoehe) {
      let teile = [], an = true, wo = null, fort = false;
      textur(asset).then((bild) => {
        if (fort) return;
        teile = [baue([{ fuss: o, ...wurfEck(asset, breite, hoehe, false) }], 'wurf', bild, o, 900), baue([{ fuss: o, ...fleckEck(fleckRadius(breite)) }], 'fleck', null, o, 900)];
        for (const p of teile) p.show = an;
        if (wo) setze(wo);
      });
      const setze = (en) => { const d = diff(en); for (const p of teile) { const v = p.appearance.uniforms.u_versatz; if (p.art === 'wurf') Cesium.Cartesian3.clone(d, v); else Cesium.Cartesian3.add(d, auf, v); } };
      return {
        ort(en) { if (!wo || wo[0] !== en[0] || wo[1] !== en[1]) { wo = [en[0], en[1]]; setze(wo); } },
        zeige(zeigen) { if (zeigen !== an) { an = zeigen; for (const p of teile) p.show = an; } },
        weg() { fort = true; for (const p of teile) weg(p); teile = []; },
      };
    },
    /** A new sun (LICHT of baeume.js: azimut in degrees, nacht 0 … 1): the cast faces turn to it, the patches fade at night. */
    licht(l) {
      const q = querZumLicht(l.azimut, frame.meridiankonvergenz_grad ?? 0);
      Cesium.Cartesian3.add(Cesium.Cartesian3.multiplyByScalar(ost, q[0], new Cesium.Cartesian3()), Cesium.Cartesian3.multiplyByScalar(nord, q[1], new Cesium.Cartesian3()), quer); // every cast face shares this vector
      deckung = FLECK.tags + (FLECK.nachts - FLECK.tags) * (l.nacht ?? 0);
      for (const p of alle) if (p.art === 'fleck') p.appearance.uniforms.u_deckung = deckung;
      scene.requestRender();
    },
    raeume() { for (const p of [...alle]) weg(p); fest = []; },
    get anzahl() { return alle.size; },
  };
}
