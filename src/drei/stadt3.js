// Die Architekturwelt um das Viertel (Versuch, docs/ARCHITEKTURWELT.md): die echte Stadt aus dem LoD2-Modell des
// LGLN als Architekturmodell, vorgebacken (tools/stadt/stadtmodell.py, grund.py), in drei Stilen über denselben Daten:
//   a  WEISSES MODELL      weiße Baukörper, weiches Licht, Kontaktschatten, heller Grund
//   b  RECHNERISCHE STADT  parametrische Fassaden und Dächer, gedämpfte Materialien
//   c  DIGITALER ZWILLING  Höhen in Farbe, Geschosslinien, Höhenlinien, UTM-Gitter, Straßenklassen
// Das Pixel-Viertel bleibt, wie es ist: Hier steht nur, was außen herum liegt. Alles in einem Shader je Teil (Häuser,
// Grund, Bäume), ohne Nachbearbeitung, ohne Schattenkarte: auf dem Telefon zählt jede Millisekunde.
import { ladeBinaer } from '../welt/gebacken.js';

/** The three treatments, by letter. */
export const STILE = { a: 0, b: 1, c: 2 };
/** Colours per treatment: haze (the horizon) and the ground's base. */
const DUNST = [[0.925, 0.918, 0.902], [0.86, 0.865, 0.87], [0.9, 0.925, 0.945]];

const GEMEIN = /* glsl */ `
uniform int u_stil;
uniform vec3 u_licht;      // towards the sun, local east/north/up
uniform float u_nacht;     // 0 day … 1 night
uniform vec3 u_auge;       // the camera, local metres
uniform vec3 u_dunst[3];
uniform float u_weite;     // where the haze is full (m)
vec3 dunst(vec3 farbe, float d) {
  vec3 h = u_dunst[u_stil] * mix(1.0, 0.22, u_nacht);
  return mix(farbe, h, 0.85 * smoothstep(u_weite * 0.45, u_weite * 1.7, d));
}
uniform sampler2D u_schatten;   // the city's depth from the sun (drawn again only when the sun has moved)
uniform float u_schattenAn;
float schatten(vec4 s) {
  if (u_schattenAn < 0.5) return 1.0;
  vec3 p = s.xyz / s.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float rand = smoothstep(0.42, 0.5, max(abs(p.x - 0.5), abs(p.y - 0.5))); // fades out at the map's edge
  float hell = 0.0, t = 1.0 / 2048.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * 1.5 * t;
    hell += p.z - 0.0015 > texture(u_schatten, p.xy + o).r ? 0.0 : 1.0;
  }
  return mix(hell * 0.25, 1.0, rand);
}
float raster(float x, float breite) { float f = abs(fract(x) - 0.5); float w = fwidth(x) * breite; return 1.0 - smoothstep(0.5 - w, 0.5, f); }
`;

const HAUS_VS = /* glsl */ `
in vec4 info;
uniform mat4 u_inLokal, u_sonnenMat;
out vec3 vL; out vec4 vInfo; out vec4 vS;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vL = (u_inLokal * w).xyz; vInfo = info; vS = u_sonnenMat * w;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const HAUS_FS = /* glsl */ `
precision highp float;
${GEMEIN}
in vec3 vL; in vec4 vInfo; in vec4 vS;
out vec4 farbe;
void main() {
  vec3 n = normalize(cross(dFdx(vL), dFdy(vL)));
  if (dot(n, u_auge - vL) < 0.0) n = -n;
  float dach = vInfo.x, klasse = vInfo.y, zufall = vInfo.z / 255.0, h = vL.z;
  float zur = dot(n, u_licht), sonne = max(zur, 0.0) * (1.0 - u_nacht) * (zur > 0.05 ? schatten(vS) : 1.0), himmel = 0.5 + 0.24 * n.z;
  float kontakt = dach > 0.5 ? 1.0 : mix(0.58, 1.0, smoothstep(0.0, 9.0, h)); // where the walls meet the ground
  vec3 c;
  if (u_stil == 0) {
    c = mix(vec3(0.925, 0.92, 0.905), vec3(0.975, 0.972, 0.962), dach);
    if (klasse > 1.5) c *= vec3(1.02, 0.995, 0.955);
    // the detail of a competition model, still all white: window reveals and slabs on the walls, courses on pitched
    // roofs. It fades where a cell would be smaller than a few pixels (no shimmer far away)
    vec2 t = normalize(vec2(-n.y, n.x) + 1e-5);
    float u = dot(vL.xy, t), stock = 3.1, achse = 2.6 + floor(zufall * 3.0) * 0.45;
    float fein = 1.0 - smoothstep(0.08, 0.3, max(fwidth(u) / achse, fwidth(h) / stock));
    if (dach < 0.5 && fein > 0.0) {
      float g = fract(h / stock), b = fract(u / achse);
      float oben = step(h, max(3.5, vInfo.w * 3.0 - 1.2)); // no windows in the gable's top
      float fenster = step(0.3, g) * step(g, 0.8) * step(0.24, b) * step(b, 0.76) * step(1.2, h) * oben;
      float laibung = fenster * (step(g, 0.36) + step(b, 0.3)); // the reveal's shaded inner edge
      float decke = 1.0 - smoothstep(0.0, 0.035, abs(g - 0.04)); // the slab line
      c = mix(c, c * vec3(0.86, 0.88, 0.91), fenster * 0.55 * fein);
      c *= 1.0 - (laibung * 0.12 + decke * 0.05) * fein;
    } else if (n.z < 0.95 && fein > 0.0) {
      vec2 r = normalize(n.xy + 1e-5);
      c *= 1.0 - 0.05 * fein * (1.0 - smoothstep(0.0, 0.08, abs(fract(dot(vL.xy, r) / 0.35 + vL.z / 0.35) - 0.5) - 0.42));
    }
  } else if (u_stil == 1) {
    vec2 t = normalize(vec2(-n.y, n.x) + 1e-5);
    float u = dot(vL.xy, t), v = h, art = floor(zufall * 4.0);
    vec3 beton = mix(vec3(0.83, 0.82, 0.79), vec3(0.76, 0.77, 0.78), fract(zufall * 7.0));
    vec3 glas = vec3(0.47, 0.53, 0.56);
    c = beton;
    if (dach < 0.5) {
      float fenster = 0.0;
      if (klasse > 0.5 && art > 1.5) { // a diagrid on the larger buildings
        fenster = 1.0 - max(raster((u + v) / 4.0, 1.4), raster((u - v) / 4.0, 1.4));
      } else if (art < 1.0) { // punched windows
        float g = fract(v / 3.1), b = fract(u / (2.2 + zufall * 1.6));
        fenster = step(0.32, g) * step(g, 0.82) * step(0.22, b) * step(b, 0.78);
      } else if (art < 2.0) { // vertical fins
        fenster = 1.0 - raster(u / 0.95, 2.0);
      } else { // ribbon windows between the slabs
        float g = fract(v / 3.4); fenster = step(0.38, g) * step(g, 0.86);
      }
      fenster *= step(1.0, h);
      c = mix(beton, glas, fenster * 0.85);
    } else {
      vec2 r = normalize(n.xy + 1e-5); // panels along the slope; flat roofs: a grid of gravel and plant
      float pv = n.z < 0.97 ? raster(dot(vL.xy, r) / 1.15, 1.2) : max(raster(vL.x / 6.0, 1.0), raster(vL.y / 6.0, 1.0)) * 0.6;
      c = mix(vec3(0.72, 0.72, 0.71), vec3(0.42, 0.45, 0.5), pv * step(0.5, fract(zufall * 3.0)));
      if (klasse > 1.5) c = vec3(0.62, 0.45, 0.34); // landmarks: a copper roof
    }
  } else {
    float hoch = clamp(h / 45.0, 0.0, 1.0);
    c = mix(vec3(0.9, 0.93, 0.95), vec3(0.55, 0.68, 0.78), hoch);
    if (klasse > 1.5) c = vec3(0.93, 0.62, 0.4);
    if (dach < 0.5) c *= 1.0 - 0.18 * raster(h / 3.0, 1.0) * step(1.5, h); // the storeys
    else c = mix(c, vec3(1.0), 0.35);
  }
  vec3 licht = u_stil == 0 ? vec3(0.9, 0.93, 1.0) * himmel * kontakt + vec3(1.0, 0.97, 0.92) * sonne * 0.66
                          : vec3(himmel * kontakt + sonne * 0.62);
  float d = length(u_auge - vL);
  farbe = vec4(dunst(c * licht * mix(1.0, 0.35, u_nacht), d), 1.0);
}`;

// the trees: white spheres as in an architectural model (instanced; near ones rounder than far ones)
const BAUM_VS = /* glsl */ `
uniform mat4 u_inLokal, u_sonnenMat;
out vec3 vL; out vec3 vN; out vec4 vS; out float vUnten;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vL = (u_inLokal * w).xyz; vS = u_sonnenMat * w; vUnten = position.z;
  vN = normalize((u_inLokal * modelMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BAUM_FS = /* glsl */ `
precision highp float;
${GEMEIN}
in vec3 vL; in vec3 vN; in vec4 vS; in float vUnten;
out vec4 farbe;
void main() {
  vec3 n = normalize(vN);
  float zur = dot(n, u_licht), sonne = max(zur, 0.0) * (1.0 - u_nacht) * schatten(vS), himmel = 0.55 + 0.25 * n.z;
  vec3 c = u_stil == 0 ? vec3(0.95, 0.948, 0.94) : u_stil == 1 ? vec3(0.74, 0.76, 0.72) : vec3(0.8, 0.9, 0.84);
  float unten = mix(0.78, 1.0, smoothstep(-1.0, 0.2, vUnten)); // the crown's underside in its own shade
  vec3 licht = vec3(0.9, 0.93, 1.0) * himmel * unten + vec3(1.0, 0.97, 0.92) * sonne * 0.62;
  farbe = vec4(dunst(c * licht * mix(1.0, 0.35, u_nacht), length(u_auge - vL)), 1.0);
}`;

const GRUND_VS = /* glsl */ `
uniform mat4 u_inLokal, u_sonnenMat;
out vec3 vL; out vec2 vUv; out vec4 vS;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vL = (u_inLokal * w).xyz; vUv = uv; vS = u_sonnenMat * w;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const GRUND_FS = /* glsl */ `
precision highp float;
${GEMEIN}
uniform sampler2D u_grund;
uniform float u_seite;
uniform vec2 u_utm0;       // the origin's UTM metres modulo 1000 (the grid lines lie on round numbers)
uniform vec4 u_viertel;    // the drawn quarter (w, s, e, n): the model ground stays out
in vec3 vL; in vec2 vUv; in vec4 vS;
out vec4 farbe;
void main() {
  if (vL.x > u_viertel.x && vL.x < u_viertel.z && vL.y > u_viertel.y && vL.y < u_viertel.w) discard;
  ivec2 p = ivec2(clamp(vUv * u_seite, vec2(0.0), vec2(u_seite - 1.0)));
  vec4 t = texelFetch(u_grund, ivec2(p.x, int(u_seite) - 1 - p.y), 0) * 255.0;
  float art = t.r, klasse = t.b;
  float h = texture(u_grund, vec2(vUv.x, 1.0 - vUv.y)).g * 25.5 - 12.8; // (filtered: smooth for the contours)
  vec3 c;
  bool gruen = art > 4.5 && art < 6.5, wasser = art > 6.5 && art < 7.5, strasse = art > 0.5 && art < 2.5;
  if (u_stil == 0) {
    // sterile: the adults' city has no green; parks only a finer grain, water a cooler white
    c = vec3(0.895, 0.89, 0.878);
    if (strasse) c = vec3(0.958, 0.956, 0.95);
    if (art > 1.5 && art < 2.5) c = vec3(0.935, 0.932, 0.925); // pavements and squares
    if (gruen) c = vec3(0.905, 0.903, 0.895) - 0.012 * raster(vL.x / 1.6 + raster(vL.y / 1.6, 1.0) * 0.5, 1.0);
    if (wasser) c = vec3(0.86, 0.885, 0.9);
    if (art > 7.5) c = vec3(0.87, 0.865, 0.855) - 0.04 * raster(vL.x / 1.435, 1.0);
  } else if (u_stil == 1) {
    c = vec3(0.72, 0.715, 0.7);
    if (strasse) c = vec3(0.56, 0.565, 0.57);
    if (klasse > 2.5 && klasse < 4.5) c = vec3(0.47, 0.48, 0.49);
    if (gruen) c = mix(vec3(0.6, 0.64, 0.55), vec3(0.5, 0.56, 0.46), raster(vL.x / 3.0 + 0.3 * raster(vL.y / 3.0, 1.0), 1.0));
    if (wasser) c = vec3(0.45, 0.55, 0.6);
  } else {
    c = vec3(0.955, 0.965, 0.972);
    if (gruen) c = vec3(0.88, 0.93, 0.88);
    if (wasser) c = vec3(0.75, 0.85, 0.93) - 0.05 * raster((vL.x + vL.y) / 2.0, 1.0);
    if (strasse) c = vec3(0.985);
    if (klasse > 0.5 && klasse < 4.5) c = mix(c, vec3(0.95, 0.55, 0.3), 0.25 + 0.15 * klasse);
    // contours every 0.5 m, every 2.5 m stronger; the UTM grid every 100 m, every 500 m stronger
    float hl = raster(h / 0.5 + 0.5, 1.0), hl5 = raster(h / 2.5 + 0.5, 1.6);
    c = mix(c, vec3(0.45, 0.55, 0.62), max(hl * 0.35, hl5 * 0.6));
    vec2 g = vL.xy + u_utm0;
    float gitter = max(raster(g.x / 100.0 + 0.5, 1.0), raster(g.y / 100.0 + 0.5, 1.0));
    float gitter5 = max(raster(g.x / 500.0 + 0.5, 1.8), raster(g.y / 500.0 + 0.5, 1.8));
    c = mix(c, vec3(0.3, 0.45, 0.6), max(gitter * 0.18, gitter5 * 0.45));
  }
  // relief: a faint hill shade from the height's slope
  float sx = dFdx(h) / max(1e-3, length(dFdx(vL.xy))), sy = dFdy(h) / max(1e-3, length(dFdy(vL.xy)));
  c *= 1.0 + clamp((sx - sy) * 2.5, -0.06, 0.06);
  float sch = mix(1.0, mix(0.72, 1.0, schatten(vS)), (1.0 - u_nacht) * clamp(u_licht.z * 4.0, 0.0, 1.0));
  float d = length(u_auge - vL);
  farbe = vec4(dunst(c * sch * mix(1.0, 0.3, u_nacht), d), 1.0);
}`;

/**
 * Die Architekturwelt aufbauen. `THREE`, `welt` (die Gruppe: Meter Ost, Nord, Hoch), `assets` (URL von assets/),
 * `licht` (die Uniforms der Häuser: u_licht, u_nacht, damit Tageszeit und Nacht stimmen), `viertel` [w, s, e, n] in
 * Metern um den Platz, `utm0` [E0, N0]. Gibt { stil (lesen und setzen: 'a' | 'b' | 'c'), takt(kamera), geladen, info() }.
 */
export async function starteStadt3({ THREE, welt, assets, licht, viertel, utm0, stil = 'a' }) {
  const ordner = new URL('welt/stadt/', assets);
  const liste = await (await fetch(new URL('stadt.json', ordner))).json();
  const inLokal = new THREE.Matrix4(), auge = new THREE.Vector3();
  const u = {
    u_stil: { value: STILE[stil] ?? 0 }, u_licht: licht.u_licht, u_nacht: licht.u_nacht, u_auge: { value: auge },
    u_dunst: { value: DUNST.map((c) => new THREE.Vector3(...c)) }, u_weite: { value: liste.radius_m * 1.35 }, u_inLokal: { value: inLokal },
    u_schatten: { value: null }, u_schattenAn: { value: 0 }, u_sonnenMat: { value: new THREE.Matrix4() },
  };
  const gruppe = new THREE.Group(); welt.add(gruppe);
  // the ground: the whole circle in one plane, under everything, drawn first (as the other grounds: boden3.js)
  const grundBild = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = new URL(liste.grund.datei, ordner).href; });
  const grundTex = new THREE.Texture(grundBild); grundTex.colorSpace = THREE.NoColorSpace; grundTex.flipY = false; grundTex.generateMipmaps = false;
  grundTex.minFilter = grundTex.magFilter = THREE.LinearFilter; grundTex.needsUpdate = true;
  const s = liste.grund.seite_m, [gw, gs] = liste.grund.west_sued;
  const grund = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: GRUND_VS, fragmentShader: GRUND_FS, depthTest: false, depthWrite: false,
    uniforms: { ...u, u_grund: { value: grundTex }, u_seite: { value: s }, u_utm0: { value: new THREE.Vector2(utm0[0] % 1000, utm0[1] % 1000) },
      u_viertel: { value: new THREE.Vector4(...viertel) } },
  }));
  grund.position.set(gw + s / 2, gs + s / 2, 0); grund.renderOrder = -40; grund.frustumCulled = false;
  gruppe.add(grund);
  // the buildings: one mesh per tile, positions in 2 cm steps round the tile's middle
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: HAUS_VS, fragmentShader: HAUS_FS, uniforms: u, side: THREE.DoubleSide });
  let dreiecke = 0;
  // the trees (baeume.py): near ones an icosahedron, far ones an octahedron, all in two draws
  const baumMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BAUM_VS, fragmentShader: BAUM_FS, uniforms: u });
  const baeumeFertig = liste.baeume ? ladeBinaer(new URL(liste.baeume.datei, ordner).href, liste.baeume.kopf).then((t) => {
    if (!t) return;
    const formen = [new THREE.IcosahedronGeometry(1, 0), new THREE.OctahedronGeometry(1, 0)];
    for (const f of formen) { f.rotateX(Math.PI / 2); const p = f.attributes.position; f.setAttribute('normal', p.clone()); } // (unit spheres: the normal is the position)
    const nahFern = [[], []], NAH = 650;
    for (let i = 0; i < t.lage.length / 2; i++) {
      const x = t.lage[2 * i] / 10, y = t.lage[2 * i + 1] / 10, r = t.groesse[2 * i] / 10, h = t.groesse[2 * i + 1] / 4;
      nahFern[Math.hypot(x, y) < NAH ? 0 : 1].push([x, y, r, h]);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sk = new THREE.Vector3(), ort = new THREE.Vector3();
    nahFern.forEach((reihe, k) => {
      if (!reihe.length) return;
      const im = new THREE.InstancedMesh(formen[k], baumMaterial, reihe.length);
      reihe.forEach(([x, y, r, h], i) => { im.setMatrixAt(i, m4.compose(ort.set(x, y, Math.max(r, h - r)), q, sk.set(r, r, Math.min(r * 1.25, h * 0.6)))); });
      im.computeBoundingSphere(); im.userData.mat = baumMaterial; gruppe.add(im); dreiecke += reihe.length * (k ? 8 : 20);
    });
  }) : Promise.resolve();
  const geladen = Promise.all(liste.kacheln.map(async (k) => {
    const t = await ladeBinaer(new URL(k.datei, ordner).href, k.kopf); if (!t) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(t.position, 3));
    g.setAttribute('info', new THREE.BufferAttribute(t.info, 4));
    g.setIndex(new THREE.BufferAttribute(t.index, 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material); m.userData.mat = material;
    m.position.set(k.mitte[0], k.mitte[1], 0); m.scale.setScalar(liste.quant_m);
    gruppe.add(m); dreiecke += k.dreiecke;
  })).then(() => baeumeFertig);
  // the shadows: the city's depth seen from the sun, into one map over the whole circle. Drawn again only when the
  // sun has moved by more than a little (the day goes slowly): in a normal frame it costs one look-up per pixel
  const ziel = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048), depthBuffer: true });
  ziel.depthTexture.minFilter = ziel.depthTexture.magFilter = THREE.NearestFilter;
  u.u_schatten.value = ziel.depthTexture;
  const SCH = 720; // the shadows' half width round the court (m): 0.7 m per pixel; farther out the haze takes over
  const sonnenKam = new THREE.OrthographicCamera(-SCH, SCH, SCH, -SCH, 1, s * 3);
  const tiefe = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let sonneZuletzt = new THREE.Vector3(), schattenZahl = 0;
  const lichtWelt = new THREE.Vector3(), mitteWelt = new THREE.Vector3();
  function schattenNeu(renderer) {
    const l = u.u_licht.value;
    if (u.u_nacht.value > 0.9 || l.z < 0.03) { u.u_schattenAn.value = 0; return; }
    if (u.u_schattenAn.value && l.angleTo(sonneZuletzt) < 0.009) return; // (half a degree)
    sonneZuletzt.copy(l);
    welt.updateMatrixWorld();
    mitteWelt.set(0, 0, 0).applyMatrix4(welt.matrixWorld);
    lichtWelt.copy(l).transformDirection(welt.matrixWorld);
    sonnenKam.position.copy(mitteWelt).addScaledVector(lichtWelt, s * 1.4); sonnenKam.lookAt(mitteWelt); sonnenKam.updateMatrixWorld();
    u.u_sonnenMat.value.multiplyMatrices(bias, sonnenKam.projectionMatrix).multiply(sonnenKam.matrixWorldInverse);
    const vorher = renderer.getRenderTarget(), sichtbar = grund.visible;
    grund.visible = false;
    for (const m of gruppe.children) if (m !== grund) m.material = tiefe;
    renderer.setRenderTarget(ziel); renderer.clear(); renderer.render(gruppe, sonnenKam); renderer.setRenderTarget(vorher);
    for (const m of gruppe.children) if (m !== grund) m.material = m.userData.mat;
    grund.visible = sichtbar; u.u_schattenAn.value = 1; schattenZahl++;
  }
  return {
    gruppe, geladen,
    get stil() { return Object.keys(STILE)[u.u_stil.value]; },
    set stil(x) { if (x in STILE) u.u_stil.value = STILE[x]; },
    /** Each frame: where the camera is (local metres), and the way back from the scene into local metres. */
    takt(kamera, renderer) {
      if (renderer) schattenNeu(renderer);
      welt.updateMatrixWorld(); inLokal.copy(welt.matrixWorld).invert();
      kamera.getWorldPosition(auge); auge.applyMatrix4(inLokal);
    },
    info: () => ({ gebaeude: liste.gebaeude, dreiecke, kacheln: liste.kacheln.length, stil: Object.keys(STILE)[u.u_stil.value], schatten: schattenZahl }),
    quellen: [liste.quelle, liste.grund.quelle],
  };
}
