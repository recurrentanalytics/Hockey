// Die Autos in der Three.js-Probe (welt-three.html), Schritt 5c von docs/UMZUG-THREE.md: die geparkten in den
// markierten Buchten, die Fahrräder an den Ständern und die fahrenden auf den Straßen. Was ein Auto ist (Formen, Bild,
// Lack) und wo es steht oder fährt, ist die Welt selbst (src/welt/autos.js: typen, netz, zeichneAtlas, besetze,
// fahrraeder; src/welt/verkehr.js: fahre). Hier nur das Zeichnen: ein Instanzen-Netz je Typ für die geparkten, eines
// je Typ mit ein paar Plätzen für die fahrenden (ein eigenes Netz je Auto war auf dem Telefon zu teuer), alle mit
// demselben Shader wie in der Welt (Lack in der Farbe des Autos, Licht der Sonne, Schnee obenauf, nass dunkler). Ein Auto, das zwischen Kamera und Figur steht, lässt durchsehen (fenster3.js).
import { typen, mitBild, fahrradBild, fahrrad, zeichneAtlas, netz, pixel } from '../welt/autos.js';
import { lichtvektor } from '../bau/haus.js';
import { FENSTER_GLSL } from './fenster3.js';

const VS = `
in vec2 st;
in vec3 farbe;
out vec2 v_st;
out vec3 v_farbe;
out vec3 v_n;
out float v_tiefe;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  v_n = mat3(instanceMatrix) * normal; // in the quarter's metres (east, north, up): the group's own turn is not in it
  v_st = st; v_farbe = farbe;
  vec4 p = viewMatrix * m * vec4(position, 1.0);
  v_tiefe = -p.z;
  gl_Position = projectionMatrix * p;
}`;
const FS = `${FENSTER_GLSL}
uniform sampler2D u_atlas;
uniform vec2 u_mass;
uniform float u_schnee;
uniform float u_nass;
uniform vec3 u_licht;
in vec2 v_st;
in vec3 v_farbe;
in vec3 v_n;
in float v_tiefe;
out vec4 aus;
void main() {
  vec4 c = texture(u_atlas, v_st);
  if (c.a < 0.5 || imFenster(v_tiefe)) discard; // the see-through wheels of the bicycles; the window round the figure
  vec3 col = c.rgb;
  if (c.b > 0.97 && c.g < 0.03) col = v_farbe * (0.42 + 1.1 * c.r); // the key colour: the car's own paint
  vec3 n = normalize(v_n);
  col *= 0.68 + 0.32 * max(dot(n, u_licht), 0.0) + 0.1 * clamp(n.z, 0.0, 1.0);
  if (u_nass > 0.0) col *= 1.0 - 0.14 * u_nass;
  // snow lies on what faces up as a blanket, with a few bluish dents (clusters of 2 x 2 pixels)
  vec2 pix = floor(v_st * u_mass);
  float delle = fract(sin(dot(floor(pix / 2.0), vec2(12.9898, 78.233))) * 43758.5453);
  if (u_schnee > 0.0 && n.z > 0.75) col = mix(col, delle > 0.1 ? vec3(0.95, 0.96, 0.98) : vec3(0.84, 0.88, 0.94), u_schnee);
  aus = vec4(col, 1.0);
}`;

/** A CSS colour '#rrggbb' as three numbers 0 … 1, as the picture means it (no colour management: the world's shader takes it so). */
export const farbwerte = (css) => [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16) / 255);

/** Where a car stands: forward along `achse`, left of it, up; at `ort` (m) on the ground. As a column-major 4 × 4. */
export function autoMatrix(ort, achse) {
  const [a, b] = achse;
  return [a, b, 0, 0, -b, a, 0, 0, 0, 0, 1, 0, ort[0], ort[1], 0, 1];
}

/**
 * Die Autos einer Liste (besetze, fahrraeder) in die Gruppe `welt` (Meter: x Ost, y Nord, z hoch) stellen. `lokal(en)`:
 * UTM → Meter um den Platz; `bilder`: die Seitenbilder der Typen (SpriteCook); `fenster`: die Uniform des Fensters.
 * Gibt { anzahl, fahrzeug(typ, farbe), sonne(licht), wetter(zustand), weg() }; fahrzeug ist die Werkstatt für
 * verkehr.js (fahre): { setze(p, achse), zeige(an), weg() }.
 */
export function stelleAutos3({ THREE, welt, autos, stil, bilder = {}, lokal, fenster = null, konvergenz = 0, gebacken = null }) {
  const deckt = (d) => (x, y) => d.data[(y * d.w + x) * 4 + 3] > 127;
  let alle = gebacken?.alle, atlas = gebacken && { canvas: gebacken.bild, lage: gebacken.lage, w: gebacken.w, h: gebacken.h };
  if (!gebacken) { // (baked: the shapes and the sheet as zumBacken gave them, src/welt/gebacken.js)
    alle = Object.fromEntries(Object.entries(typen(stil)).map(([k, t]) => { const d = bilder[k] && pixel(bilder[k]); return [k, d ? mitBild(t, deckt(d), d.w, d.h) : t]; }));
    const rd = bilder.fahrrad && pixel(bilder.fahrrad);
    alle.fahrrad = rd ? fahrradBild(deckt(rd), rd.w, rd.h) : fahrrad(stil);
    atlas = zeichneAtlas(alle, stil, bilder);
  }
  const textur = new THREE.Texture(atlas.canvas);
  textur.magFilter = textur.minFilter = THREE.NearestFilter; textur.generateMipmaps = false; textur.colorSpace = THREE.NoColorSpace; textur.needsUpdate = true;
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide,
    uniforms: { u_atlas: { value: textur }, u_mass: { value: new THREE.Vector2(atlas.w, atlas.h) }, u_schnee: { value: 0 }, u_nass: { value: 0 },
      u_licht: { value: new THREE.Vector3(0, 0, 1) }, u_fenster: fenster ?? { value: new THREE.Vector4(0, 0, 0, 0) } } });
  const geometrie = Object.fromEntries(Object.entries(alle).map(([k, t]) => {
    const m = netz(t, atlas.lage[k], atlas), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(m.positionen), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(m.normalen, 3));
    g.setAttribute('st', new THREE.Float32BufferAttribute(m.st, 2));
    g.setIndex(new THREE.BufferAttribute(m.indizes, 1));
    g.computeBoundingSphere();
    return [k, g];
  }));
  const gruppe = new THREE.Group(); welt.add(gruppe);
  const matrix = new THREE.Matrix4();
  /** An instanced mesh of one type for `liste` [{ p, achse, farbe }]. */
  const netzFuer = (typ, liste) => {
    const g = geometrie[typ].clone(), farben = new Float32Array(liste.length * 3);
    liste.forEach((a, i) => farben.set(farbwerte(a.farbe), i * 3));
    g.setAttribute('farbe', new THREE.InstancedBufferAttribute(farben, 3));
    const m = new THREE.InstancedMesh(g, material, liste.length);
    liste.forEach((a, i) => m.setMatrixAt(i, matrix.fromArray(autoMatrix(lokal(a.p), a.achse))));
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
    return m;
  };
  // the parked cars and bicycles: one mesh per type; they cast shadows (the map is drawn again when they stand)
  const jeTyp = new Map();
  for (const a of autos) if (alle[a.typ]) (jeTyp.get(a.typ) ?? jeTyp.set(a.typ, []).get(a.typ)).push(a);
  for (const [typ, liste] of jeTyp) { const m = netzFuer(typ, liste); m.castShadow = true; gruppe.add(m); }
  // the moving cars: per type a mesh with a few places; a place that is free or hidden is folded to nothing
  const PLAETZE = 6, nichts = new THREE.Matrix4().makeScale(0, 0, 0), pools = {}, fahrende = new Set();
  const neuerPool = (typ) => {
    const m = netzFuer(typ, Array.from({ length: PLAETZE }, () => ({ p: [0, 0], achse: [1, 0], farbe: '#000000' })));
    for (let i = 0; i < PLAETZE; i++) m.setMatrixAt(i, nichts);
    m.frustumCulled = false; gruppe.add(m);
    return { m, frei: Array.from({ length: PLAETZE }, (_, i) => PLAETZE - 1 - i) };
  };
  return {
    anzahl: autos.length, atlas: atlas.canvas, liste: autos, gruppe,
    zumBacken: () => ({ json: { alle, lage: atlas.lage, w: atlas.w, h: atlas.h }, png: atlas.canvas.toDataURL('image/png') }),
    /** A car that moves: a place in its type's mesh, in the same look. No shadow: the sun's map is not drawn every frame. */
    fahrzeug(typ, farbeCss) {
      const liste = (pools[typ] ??= []);
      let pool = liste.find((x) => x.frei.length);
      if (!pool) liste.push((pool = neuerPool(typ)));
      const i = pool.frei.pop(), { m } = pool, farbe = m.geometry.getAttribute('farbe');
      farbe.array.set(farbwerte(farbeCss), i * 3); farbe.needsUpdate = true;
      let an = false, ort = null;
      const stelle = () => { m.setMatrixAt(i, an && ort ? matrix.fromArray(autoMatrix(lokal(ort.p), ort.achse)) : nichts); m.instanceMatrix.needsUpdate = true; };
      const auto = {
        setze(p, achse) { ort = { p, achse }; if (an) stelle(); },
        zeige(ja) { if (ja !== an) { an = ja; stelle(); } },
        weg() { an = false; stelle(); pool.frei.push(i); fahrende.delete(auto); },
      };
      fahrende.add(auto);
      return auto;
    },
    /** The sun: where it stands (azimut, hoehe in degrees), for the light on the paint. */
    sonne(l) { material.uniforms.u_licht.value.set(...lichtvektor(l.azimut, l.hoehe, konvergenz)); },
    /** Snow and wet (bodenzier.js, zustand), as the world's cars. */
    wetter(z) { material.uniforms.u_schnee.value = z?.schnee ?? 0; material.uniforms.u_nass.value = z?.nass ?? 0; },
    weg() {
      for (const f of [...fahrende]) f.weg();
      for (const m of gruppe.children) m.geometry.dispose();
      welt.remove(gruppe); material.dispose(); textur.dispose();
    },
  };
}
