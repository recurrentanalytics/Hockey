// Die Häuser des Viertels mit Three.js: dieselben Regeln und Netze (src/bau/haus.js), derselbe Fassaden-Shader
// (src/welt/haeuser.js, HAUS_FS), dieselben Bausätze. Nur die Anbindung an die Grafik ist neu: ein BufferGeometry
// für alle Häuser, eines für das Relief, ein ShaderMaterial. Koordinaten: Meter Ost, Nord, oben um den Ursprung
// des Platzes (frame.ursprung_utm32), wie die Netze sie liefern.
import { viertel, kleideViertel, packe, netz, relief, anbauten, lichtvektor } from '../bau/haus.js';
import { HAUS_FS, maleBlatt } from '../welt/haeuser.js';
import { FENSTER_GLSL } from './fenster3.js';

// the vertex shader in Three.js terms: same outputs as the CesiumJS one (src/welt/haeuser.js, VS)
const VS = `
in vec4 wand;
in vec4 bau;
in vec4 farbe;
in vec4 ton;
out vec3 v_normale;
out vec4 v_wand;
out vec4 v_bau;
out vec4 v_farbe;
out vec4 v_ton;
out vec3 v_normalEC;
out vec3 v_positionEC;
out vec3 v_wandnormale;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  v_positionEC = p.xyz;
  v_wandnormale = wand.z < -5.0 ? vec3(cos(-wand.z - 10.0), sin(-wand.z - 10.0), 0.0) : normal;
  v_normalEC = normalMatrix * v_wandnormale;
  v_normale = normal;
  v_wand = wand; v_bau = bau; v_farbe = farbe; v_ton = ton;
  gl_Position = projectionMatrix * p;
}`;

/** The CesiumJS fragment shader made fit for Three.js: the sun's direction as a uniform, no gamma step, its own declared output (Three.js declares none for GLSL3). */
export const fsFuerDrei = (fs) => 'out highp vec4 out_FragColor;\nuniform vec3 u_sonneEC;\n' + fs.replaceAll('czm_sunDirectionEC', 'u_sonneEC').replaceAll('czm_gammaCorrect(', '(');

/** One mesh's arrays joined to another's (a house and its additions). */
function verbinde(a, b) {
  if (!b?.indizes.length) return a;
  const na = a.positionen.length / 3, zus = (x, y, Art) => { const z = new Art(x.length + y.length); z.set(x); z.set(y, x.length); return z; };
  const indizes = new Uint32Array(a.indizes.length + b.indizes.length);
  indizes.set(a.indizes); for (let i = 0; i < b.indizes.length; i++) indizes[a.indizes.length + i] = b.indizes[i] + na;
  return { positionen: zus(a.positionen, b.positionen, Float64Array), normalen: zus(a.normalen, b.normalen, Float32Array), wand: zus(a.wand, b.wand, Float32Array), bau: zus(a.bau, b.bau, Float32Array), farbe: zus(a.farbe, b.farbe, Float32Array), indizes };
}

/** Many meshes as one BufferGeometry with the house shader's attributes. */
function geometrie(THREE, netze) {
  let n = 0, k = 0;
  for (const m of netze) { n += m.positionen.length / 3; k += m.indizes.length; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), W = new Float32Array(n * 4), B = new Float32Array(n * 4), F = new Float32Array(n * 4), T = new Float32Array(n * 4).fill(1), I = new Uint32Array(k);
  let o = 0, oi = 0;
  for (const m of netze) {
    const c = m.positionen.length / 3;
    P.set(m.positionen, o * 3); N.set(m.normalen, o * 3); W.set(m.wand, o * 4); B.set(m.bau, o * 4); F.set(m.farbe, o * 4);
    for (let i = 0; i < m.indizes.length; i++) I[oi + i] = m.indizes[i] + o;
    o += c; oi += m.indizes.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('wand', new THREE.BufferAttribute(W, 4)); g.setAttribute('bau', new THREE.BufferAttribute(B, 4));
  g.setAttribute('farbe', new THREE.BufferAttribute(F, 4)); g.setAttribute('ton', new THREE.BufferAttribute(T, 4));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Build the houses. Returns { gruppe (add to the scene, in metres east/north/up), material, liste, licht(azimut, hoehe),
 * gemalt (resolves when the kits' pictures are on) }.
 */
export function baueHaeuser3({ THREE, gebaeude, wege = null, daecher = null, frame, saetze = null, basis = null, schatten = 1, mitRelief = true, fenster = null }) {
  const liste = viertel(gebaeude, frame, { wege, daecher });
  const blatt = saetze ? packe(saetze) : null;
  if (saetze) for (const h of kleideViertel(liste, saetze)) h.kleid.lage = blatt.lage;
  const koerper = [], reliefe = [];
  for (const h of liste) {
    const m = verbinde(netz(h), h.kleid ? anbauten(h) : null);
    if (m.indizes.length) koerper.push(m);
    const r = mitRelief && h.kleid ? relief(h) : null;
    if (r?.indizes.length) reliefe.push(r);
  }
  const konvergenz = frame.meridiankonvergenz_grad ?? 0;
  const grau = new THREE.DataTexture(new Uint8Array([136, 136, 136, 255]), 1, 1); grau.needsUpdate = true;
  const flach = new THREE.DataTexture(new Uint8Array([0, 255, 255, 255]), 1, 1); flach.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    // the window round the figure (fenster3.js): a house between the camera and the figure lets it be seen
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fsFuerDrei(HAUS_FS).replace('void main() {', `${FENSTER_GLSL}\nvoid main() {\n  if (imFenster(-v_positionEC.z)) discard;`), side: THREE.FrontSide,
    uniforms: {
      u_licht: { value: new THREE.Vector3(...lichtvektor(73, 45, konvergenz)) }, u_staerke: { value: 1 }, u_wurf: { value: 0 }, u_deckung: { value: 1 },
      u_atlas: { value: grau }, u_ziegel: { value: grau }, u_putz: { value: grau }, u_tiefe: { value: flach }, u_wandern: { value: 1 }, u_nacht: { value: 0 }, u_tag: { value: 0 }, u_zeit: { value: 0 },
      u_atlasMass: { value: new THREE.Vector2(1, 1) }, u_ziegelMass: { value: new THREE.Vector2(1, 1) }, u_putzMass: { value: new THREE.Vector2(1, 1) }, u_sonneEC: { value: new THREE.Vector3(0, 0, 1) },
      u_fenster: fenster ?? { value: new THREE.Vector4(0, 0, 0, 0) },
    },
  });
  const gruppe = new THREE.Group();
  if (koerper.length) gruppe.add(new THREE.Mesh(geometrie(THREE, koerper), material));
  if (reliefe.length) gruppe.add(new THREE.Mesh(geometrie(THREE, reliefe), material));
  // the kits' pictures: crisp pixels near, the texture's own smaller levels far away (as in CesiumJS)
  const textur = (t, wiederholt) => {
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.flipY = true;
    t.wrapS = t.wrapT = wiederholt ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
  };
  const gemalt = blatt ? maleBlatt({ saetze, blatt, basis, schatten }).then(({ W, H, atlas, tiefe, ziegel, putz }) => {
    const u = material.uniforms, m = (t) => new THREE.Vector2(t.breite / t.px_je_m, t.hoehe / t.px_je_m);
    u.u_atlas.value = textur(new THREE.DataTexture(new Uint8Array(atlas.buffer), W, H), false); u.u_atlasMass.value = new THREE.Vector2(W, H);
    const tt = new THREE.DataTexture(tiefe, W, H); tt.magFilter = tt.minFilter = THREE.NearestFilter; tt.flipY = true; tt.needsUpdate = true; u.u_tiefe.value = tt;
    u.u_ziegel.value = textur(new THREE.Texture(ziegel), true); u.u_ziegelMass.value = m(saetze.ziegel);
    u.u_putz.value = textur(new THREE.Texture(putz), true); u.u_putzMass.value = m(saetze.putz);
    return true;
  }) : Promise.resolve(false);
  return {
    gruppe, material, liste, gemalt, ecken: koerper.reduce((s, m) => s + m.positionen.length / 3, 0),
    licht({ azimut, hoehe, staerke = 1, nacht = 0 }) { const u = material.uniforms; u.u_licht.value.set(...lichtvektor(azimut, hoehe, konvergenz)); u.u_staerke.value = staerke; u.u_nacht.value = nacht; },
  };
}
