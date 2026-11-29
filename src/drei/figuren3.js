// Sprites mit Three.js: alle Figuren einer Art in einem einzigen Zeichenaufruf (Instancing). Jede Instanz steht an
// ihrem Fuß, schaut zur Kamera wie ein Cesium-Billboard und läuft ihr Daumenkino selbst im Shader ab: die CPU
// rechnet je Bild nichts für sie. Bewegte Figuren (die Spielfigur) schreiben nur ihre Position neu.
// Koordinaten: Meter Ost, Nord, oben (wie die Häuser, src/drei/haeuser3.js).
import { FENSTER_GLSL } from './fenster3.js';

const VS = `
in vec3 ort;        // the foot, metres east/north/up
in vec2 groesse;    // width, height (m)
in vec4 bild;       // x: phase (frames), y: mirrored (0/1), z: frames per second (0: still), w: fixed frame (-1: run)
uniform float u_zeit;
uniform float u_bilder;
out vec2 v_uv;
out float v_bild;
out float v_spiegel;
out float v_tiefe;
void main() {
  vec4 fuss = modelViewMatrix * vec4(ort, 1.0);
  v_tiefe = -fuss.z;
  // a billboard: upright on the screen at its foot, as wide and as tall as the figure
  vec2 ecke = position.xy;   // x -0.5 … 0.5, y 0 … 1
  vec4 p = fuss + vec4(ecke.x * groesse.x, ecke.y * groesse.y, 0.0, 0.0);
  gl_Position = projectionMatrix * p;
  v_uv = vec2(ecke.x + 0.5, ecke.y);
  v_bild = bild.w >= 0.0 ? bild.w : mod(floor(u_zeit * bild.z + bild.x), u_bilder);
  v_spiegel = bild.y;
}`;
const FS = `${FENSTER_GLSL}
uniform sampler2D u_streifen;
in float v_tiefe;
uniform float u_bilder;
in vec2 v_uv;
in float v_bild;
in float v_spiegel;
out vec4 farbe;
void main() {
  float x = v_spiegel > 0.5 ? 1.0 - v_uv.x : v_uv.x;
  vec4 c = texture(u_streifen, vec2((v_bild + x) / u_bilder, v_uv.y));
  if (c.a < 0.5 || imFenster(v_tiefe)) discard; // (the window round the figure: fenster3.js; only for batches given one)
  farbe = vec4(c.rgb, 1.0);
}`;

/**
 * A batch of sprites of one picture strip. `bild`: an image or canvas with `bilder` frames side by side. Returns
 * { mesh, setze(i, { ort, w, h, phase, spiegel, fps, fest }), anzahl, zeit(sekunden) }.
 */
export function spriteBatch(THREE, bild, { bilder = 1, anzahl = 1, fenster = null } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const ort = new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 3), 3), groesse = new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 2), 2), was = new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 4), 4);
  ort.setUsage(THREE.DynamicDrawUsage); was.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('ort', ort); g.setAttribute('groesse', groesse); g.setAttribute('bild', was);
  g.instanceCount = anzahl;
  const t = new THREE.Texture(bild); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { u_streifen: { value: t }, u_bilder: { value: bilder }, u_zeit: { value: 0 }, u_fenster: fenster ?? { value: new THREE.Vector4(0, 0, 0, 0) } } });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false; // the instances spread over the quarter: the quad's own bounds say nothing
  return {
    mesh, anzahl,
    setze(i, { ort: o, w = 1, h = 1, phase = 0, spiegel = false, fps = 0, fest = -1 }) {
      ort.array.set(o, i * 3); groesse.array.set([w, h], i * 2); was.array.set([phase, spiegel ? 1 : 0, fps, fest], i * 4);
      ort.needsUpdate = true; groesse.needsUpdate = true; was.needsUpdate = true;
    },
    zeit(s) { material.uniforms.u_zeit.value = s; },
  };
}
