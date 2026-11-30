// Sprites mit Three.js: alle Figuren einer Art in einem einzigen Zeichenaufruf (Instancing). Jede Instanz steht an
// ihrem Fuß, schaut zur Kamera wie ein Cesium-Billboard und läuft ihr Daumenkino selbst im Shader ab: die CPU
// rechnet je Bild nichts für sie. Bewegte Figuren (die Spielfigur) schreiben nur ihre Position neu.
// Koordinaten: Meter Ost, Nord, oben (wie die Häuser, src/drei/haeuser3.js).
import { FENSTER_GLSL } from './fenster3.js';

const VS = `
in vec3 ort;        // the foot, metres east/north/up
in vec2 groesse;    // width, height (m)
in vec4 bild;       // x: phase (frames), y: mirrored (0/1), z: frames per second (0: still), w: fixed frame (-1: run)
in float reihe;     // which strip of the picture (its own colours: one strip per variant, from the top)
in float spalte;    // which block of strips side by side (a picture of many walkers, each its own block)
uniform float u_zeit;
uniform float u_bilder;
uniform float u_reihen;
uniform float u_huepfen; // metres: the crowd hops while it cheers, each one on its own beat (bibliothek.js, huepft)
out vec2 v_uv;
out float v_bild;
out float v_spiegel;
out float v_tiefe;
out float v_reihe;
out float v_spalte;
void main() {
  vec4 fuss = modelViewMatrix * vec4(ort, 1.0);
  v_tiefe = -fuss.z;
  // a billboard: upright on the screen at its foot, as wide and as tall as the figure
  vec2 ecke = position.xy;   // x -0.5 … 0.5, y 0 … 1
  vec4 p = fuss + vec4(ecke.x * groesse.x, ecke.y * groesse.y + u_huepfen * abs(sin(u_zeit * 7.14 + bild.x * 0.98)), 0.0, 0.0);
  v_reihe = u_reihen - 1.0 - reihe; // the texture's rows run from the bottom
  v_spalte = spalte;
  gl_Position = projectionMatrix * p;
  v_uv = vec2(ecke.x + 0.5, ecke.y);
  v_bild = bild.w >= 0.0 ? bild.w : mod(floor(u_zeit * bild.z + bild.x), u_bilder);
  v_spiegel = bild.y;
}`;
const FS = `${FENSTER_GLSL}
uniform sampler2D u_streifen;
in float v_tiefe;
uniform float u_bilder;
uniform float u_reihen;
uniform float u_spalten;
uniform float u_zeit;
uniform vec3 u_wangen; // rosy cheeks: from (0 … 1), to (0 … 1), the time (s) the change began
in float v_reihe;
in float v_spalte;
in vec2 v_uv;
in float v_bild;
in float v_spiegel;
out vec4 farbe;
void main() {
  float x = v_spiegel > 0.5 ? 1.0 - v_uv.x : v_uv.x;
  vec4 c = texture(u_streifen, vec2((v_spalte * u_bilder + v_bild + x) / (u_bilder * u_spalten), (v_reihe + v_uv.y) / u_reihen));
  if (c.a < 0.5 || imFenster(v_tiefe)) discard; // (the window round the figure: fenster3.js; only for batches given one)
  vec3 rgb = c.rgb;
  float wk = mix(u_wangen.x, u_wangen.y, clamp((u_zeit - u_wangen.z) / 1.2, 0.0, 1.0)); // (eased in over a moment, out again the same way)
  if (wk > 0.0) { // a brief rosy glow on the cheeks (a homecoming's hug): two soft spots on the face, the head being the top fifth
    vec2 q = vec2(abs(x - 0.5), v_uv.y - 0.8);
    float k = (1.0 - smoothstep(0.03, 0.075, length(q * vec2(1.0, 1.3) - vec2(0.1, 0.0)))) * (0.8 + 0.2 * sin(u_zeit * 3.0));
    rgb = mix(rgb, vec3(1.0, 0.55, 0.62), k * wk * 0.6);
  }
  farbe = vec4(rgb, 1.0);
}`;

/**
 * A batch of sprites of one picture strip. `bild`: an image or canvas with `bilder` frames side by side, and `reihen`
 * strips of them one under the other (a figure's own colours: each instance says its strip, `reihe`). Returns
 * { mesh, setze(i, { ort, w, h, phase, spiegel, fps, fest, reihe }), anzahl, zeit(sekunden), huepfen(metres) }.
 */
export function spriteBatch(THREE, bild, { bilder = 1, anzahl = 1, fenster = null, reihen = 1, spalten = 1 } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const ort = new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 3), 3), groesse = new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 2), 2), was = new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 4), 4);
  ort.setUsage(THREE.DynamicDrawUsage); was.setUsage(THREE.DynamicDrawUsage);
  const reihe = new THREE.InstancedBufferAttribute(new Float32Array(anzahl), 1), spalte = new THREE.InstancedBufferAttribute(new Float32Array(anzahl), 1);
  g.setAttribute('ort', ort); g.setAttribute('groesse', groesse); g.setAttribute('bild', was); g.setAttribute('reihe', reihe); g.setAttribute('spalte', spalte);
  g.instanceCount = anzahl;
  const t = new THREE.Texture(bild); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { u_streifen: { value: t }, u_wangen: { value: new THREE.Vector3(0, 0, -9) }, u_bilder: { value: bilder }, u_zeit: { value: 0 }, u_reihen: { value: reihen }, u_spalten: { value: spalten }, u_huepfen: { value: 0 }, u_fenster: fenster ?? { value: new THREE.Vector4(0, 0, 0, 0) } } });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false; // the instances spread over the quarter: the quad's own bounds say nothing
  return {
    mesh, anzahl,
    setze(i, { ort: o, w = 1, h = 1, phase = 0, spiegel = false, fps = 0, fest = -1, reihe: r = 0, spalte: sp = 0 }) {
      ort.array.set(o, i * 3); groesse.array.set([w, h], i * 2); was.array.set([phase, spiegel ? 1 : 0, fps, fest], i * 4); reihe.array[i] = r; spalte.array[i] = sp;
      ort.needsUpdate = true; groesse.needsUpdate = true; was.needsUpdate = true; reihe.needsUpdate = true; spalte.needsUpdate = true;
    },
    zeit(s) { material.uniforms.u_zeit.value = s; },
    huepfen(m) { material.uniforms.u_huepfen.value = m; },
    /** Rosy cheeks on (true) or off (false): a short glow, eased over about a second (the grown-up's homecoming hug). The story switches it. */
    wangen(an) {
      const w = material.uniforms.u_wangen.value, z = material.uniforms.u_zeit.value;
      const jetzt = w.x + (w.y - w.x) * Math.min(1, Math.max(0, (z - w.z) / 1.2));
      w.set(jetzt, an ? 1 : 0, z);
    },
  };
}
