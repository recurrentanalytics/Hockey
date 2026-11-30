// Die Architekturwelt um das Viertel (Versuch, docs/ARCHITEKTURWELT.md): die echte Stadt aus dem LoD2-Modell des
// LGLN als Architekturmodell, vorgebacken (tools/stadt/stadtmodell.py, grund.py), in drei Stilen über denselben Daten:
//   a  WEISSES MODELL      weiße Baukörper, weiches Licht, Kontaktschatten, heller Grund
//   b  RECHNERISCHE STADT  parametrische Fassaden und Dächer, gedämpfte Materialien
//   c  DIGITALER ZWILLING  Höhen in Farbe, Geschosslinien, Höhenlinien, UTM-Gitter, Straßenklassen
// Das Pixel-Viertel bleibt, wie es ist: Hier steht nur, was außen herum liegt. Alles in einem Shader je Teil (Häuser,
// Grund, Bäume), ohne Nachbearbeitung, ohne Schattenkarte: auf dem Telefon zählt jede Millisekunde.
import { ladeBinaer } from '../welt/gebacken.js';
import { FENSTER_GLSL } from './fenster3.js';
import { kachelWahl, reichweite } from '../welt/kachelwahl.js';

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
uniform sampler2D u_ao;       // how open the sky is over each spot (1 open … 0 a narrow yard), worked out once at loading
uniform mat4 u_aoMat;         // local metres → that picture
uniform float u_aoAn, u_fein;  // the picture is there; details on (the quality steps take them away when frames get tight)
float offen(vec2 lokal) {
  if (u_aoAn < 0.5) return 1.0;
  vec4 p = u_aoMat * vec4(lokal, 0.0, 1.0);
  return texture(u_ao, p.xy / p.w * 0.5 + 0.5).r;
}
uniform vec4 u_viertelR;   // the drawn quarter (w, s, e, n), local metres
uniform float u_saum;      // how far round it the city has woken (erwachen.json): life seeps into the white
uniform float u_zeit;
float aussen(vec2 p) { vec2 c = (u_viertelR.xy + u_viertelR.zw) * 0.5, g = (u_viertelR.zw - u_viertelR.xy) * 0.5, d = abs(p - c) - g; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float hash(vec2 z) { return fract(sin(dot(z, vec2(12.9898, 78.233))) * 43758.5453); }
/** 1 where life has come (in pixel cells of zelle m, denser near the quarter, dithered at the band's edge), else 0. */
float leben(vec2 p, float zelle) {
  if (u_saum <= 0.0) return 0.0;
  vec2 z = floor(p / zelle);
  return step(hash(z), (1.0 - aussen((z + 0.5) * zelle) / u_saum) * 1.7);
}
${FENSTER_GLSL}
float raster(float x, float breite) { float f = abs(fract(x) - 0.5); float w = fwidth(x) * breite; return 1.0 - smoothstep(0.5 - w, 0.5, f); }
`;

const HAUS_VS = /* glsl */ `
in vec4 info;
uniform mat4 u_inLokal, u_sonnenMat;
out vec3 vL; out vec4 vInfo; out vec4 vS; out float vTiefe;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vL = (u_inLokal * w).xyz; vInfo = info; vS = u_sonnenMat * w; vTiefe = -(viewMatrix * w).z;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const HAUS_FS = /* glsl */ `
precision highp float;
${GEMEIN}
in vec3 vL; in vec4 vInfo; in vec4 vS; in float vTiefe;
out vec4 farbe;
void main() {
  if (imFenster(vTiefe)) discard; // (the window round the figure: what stands before it is not drawn)
  vec3 n = normalize(cross(dFdx(vL), dFdy(vL)));
  if (dot(n, u_auge - vL) < 0.0) n = -n;
  float dach = vInfo.x, klasse = vInfo.y, zufall = vInfo.z / 255.0, h = vL.z;
  float zur = dot(n, u_licht), sonne = max(zur, 0.0) * (1.0 - u_nacht) * (zur > 0.05 ? schatten(vS) : 1.0), himmel = 0.5 + 0.24 * n.z;
  float kontakt = dach > 0.5 ? 1.0 : mix(0.62, 1.0, smoothstep(0.0, 9.0, h)); // where the walls meet the ground
  float frei = dach > 0.5 ? mix(1.0, offen(vL.xy), 0.45) : mix(pow(offen(vL.xy + n.xy * 1.6), 1.4), 1.0, smoothstep(0.0, 22.0, h));
  kontakt *= mix(0.5, 1.0, frei); // the yards and the street canyons darker below
  vec3 c;
  if (u_stil == 0) {
    // the adults' city (ENTSCHEIDUNGEN E1, 30.11. evening): pale grey walls, and snow over everything that faces the sky
    vec3 wand = vec3(0.6, 0.607, 0.62) * (0.96 + 0.08 * zufall), schnee = vec3(0.975, 0.98, 0.99);
    if (klasse > 1.5) wand *= vec3(0.97, 0.97, 0.98); // landmarks: a little darker stone
    float liegt = smoothstep(0.25, 0.55, n.z); // where snow can lie: roofs, ledges, flat tops
    c = mix(wand, schnee, max(liegt, dach * smoothstep(-0.2, 0.2, n.z) * 0.85));
    // the detail of a competition model, still all white: window reveals and slabs on the walls, courses on pitched
    // roofs. It fades where a cell would be smaller than a few pixels (no shimmer far away)
    vec2 t = normalize(vec2(-n.y, n.x) + 1e-5);
    float u = dot(vL.xy, t), stock = 3.1, achse = 2.6 + floor(zufall * 3.0) * 0.45;
    float fein = u_fein * (1.0 - smoothstep(0.08, 0.3, max(fwidth(u) / achse, fwidth(h) / stock)));
    if (dach < 0.5 && fein > 0.0) {
      float g = fract(h / stock), b = fract(u / achse);
      float oben = step(h, max(3.5, vInfo.w * 3.0 - 1.2)); // no windows in the gable's top
      float fenster = step(0.3, g) * step(g, 0.8) * step(0.24, b) * step(b, 0.76) * step(1.2, h) * oben;
      float laibung = fenster * (step(g, 0.36) + step(b, 0.3)); // the reveal's shaded inner edge
      float decke = 1.0 - smoothstep(0.0, 0.035, abs(g - 0.04)); // the slab line
      c = mix(c, c * vec3(0.7, 0.72, 0.76), fenster * 0.6 * fein); // (the windows: a darker, dull grey)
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
  // the awakened band: ivy climbs the white walls from below, in pixel cells
  if (dach < 0.5 && u_saum > 0.0) {
    vec2 t2 = normalize(vec2(-n.y, n.x) + 1e-5); float uu = dot(vL.xy, t2);
    float hoch = leben(vL.xy + n.xy * 1.0, 3.0) * (3.0 + 13.0 * hash(floor(vec2(uu, 0.0) / 1.2)));
    if (h < hoch && hash(floor(vec2(uu, h) / 0.6)) > 0.25) c = mix(vec3(0.24, 0.5, 0.22), vec3(0.36, 0.62, 0.27), hash(floor(vec2(uu, h) / 0.6) + 3.0));
  }
  vec3 licht = u_stil == 0 ? vec3(0.9, 0.93, 1.0) * (himmel + 0.1) * kontakt + vec3(1.0, 0.97, 0.92) * sonne * 0.6 // (the shade a light cool grey, not dark)
                          : vec3(himmel * kontakt + sonne * 0.62);
  float d = length(u_auge - vL);
  farbe = vec4(dunst(c * licht * mix(1.0, 0.35, u_nacht), d), 1.0);
}`;

/**
 * The crown of a tree at (x, y) metres from the court's middle: its radius and height shrink to half within 28 m of the
 * middle (a full crown of 6 m hides the court and the child from the isometric view), growing back to full size by 42 m.
 * Inside 120 m a trunk goes with it, so a smaller crown still reads as a tree. `r`: crown radius, `h`: height (m).
 */
export function kronenMass(x, y, r, h) {
  const d = Math.hypot(x, y), t = Math.min(1, Math.max(0, (d - 28) / 14)), k = 0.5 + 0.5 * t * t * (3 - 2 * t);
  const sz = Math.min(r * 1.25, h * 0.6) * k, z = Math.max(r, h - r), stamm = d < 120 ? Math.max(0, z - sz * 0.5) : 0;
  return { r: r * k, sz, z, stamm, dick: Math.min(0.45, Math.max(0.14, 0.012 * h + 0.08)) };
}

// the trees: white spheres as in an architectural model (instanced; near ones rounder than far ones)
const BAUM_VS = /* glsl */ `
uniform mat4 u_inLokal, u_sonnenMat;
out vec3 vL; out vec3 vN; out vec4 vS; out float vUnten; out vec2 vStamm; out float vTiefe;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vTiefe = -(viewMatrix * w).z;
  vStamm = (u_inLokal * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xy;
  vL = (u_inLokal * w).xyz; vS = u_sonnenMat * w; vUnten = position.z;
  vN = normalize((u_inLokal * modelMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BAUM_FS = /* glsl */ `
precision highp float;
${GEMEIN}
in vec3 vL; in vec3 vN; in vec4 vS; in float vUnten; in vec2 vStamm; in float vTiefe;
out vec4 farbe;
void main() {
  if (imFenster(vTiefe)) discard;
  vec3 n = normalize(vN);
  float zur = dot(n, u_licht), sonne = max(zur, 0.0) * (1.0 - u_nacht) * schatten(vS), himmel = 0.55 + 0.25 * n.z;
  vec3 c = u_stil == 0 ? mix(vec3(0.58, 0.59, 0.6), vec3(0.97, 0.975, 0.985), smoothstep(-0.15, 0.45, n.z)) : u_stil == 1 ? vec3(0.74, 0.76, 0.72) : vec3(0.8, 0.9, 0.84); // (grey crowns, snow on top)
  if (leben(vStamm, 4.0) > 0.5) { // awake: a green crown, its light in a few steps (pixel-like)
    float stufen = floor((0.5 + 0.5 * dot(n, u_licht)) * 4.0) / 4.0;
    c = mix(vec3(0.22, 0.45, 0.2), vec3(0.5, 0.75, 0.32), stufen) * 1.15;
  }
#ifdef STAMM
  c = leben(vStamm, 4.0) > 0.5 ? vec3(0.36, 0.27, 0.2) : vec3(0.4, 0.4, 0.41); // (a trunk: dark, so the small crown reads as a tree)
#endif
  float unten = mix(0.78, 1.0, smoothstep(-1.0, 0.2, vUnten)) * mix(0.75, 1.0, offen(vL.xy)); // the crown's underside in its own shade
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

/** The snow plain under the far city (the flight, the overview): white to the horizon, into the haze; no edge anywhere. */
const EBENE_FS = /* glsl */ `
precision highp float;
${GEMEIN}
uniform vec3 u_rand; // (z: the plain's radius)
in vec3 vL; in vec2 vUv; in vec4 vS;
out vec4 farbe;
void main() {
  vec3 c = vec3(0.95, 0.955, 0.965) * mix(1.0, 0.3, u_nacht);
  float d = length(u_auge - vL);
  farbe = vec4(mix(dunst(c, d), u_dunst[u_stil] * mix(1.0, 0.22, u_nacht), smoothstep(min(u_weite * 1.7, 0.4 * u_rand.z), min(u_weite * 6.0, 0.9 * u_rand.z), d)), 1.0); // (all haze before its edge)
}`;
/** How far the snow plain reaches (m): well past what the flight and the overview's city see. */
const EBENE_R = 60000;
/** Over how many metres the far ground's edge goes into the haze (no edge against the sky in the flight). */
const RAND_FERN = 900;
const GRUND_FS = /* glsl */ `
precision highp float;
${GEMEIN}
uniform sampler2D u_grund;
uniform vec2 u_groesse;    // the picture's pixels (one pixel a metre near, coarser far: fern_grund.png)
uniform vec2 u_utm0;       // the origin's UTM metres modulo 1000 (the grid lines lie on round numbers)
uniform vec4 u_viertel;    // the drawn quarter (w, s, e, n): the model ground stays out
uniform vec3 u_rand;       // the ground's width and height (m) and over how many metres its edge goes into the haze (0: none)
in vec3 vL; in vec2 vUv; in vec4 vS;
out vec4 farbe;
void main() {
  if (vL.x > u_viertel.x && vL.x < u_viertel.z && vL.y > u_viertel.y && vL.y < u_viertel.w) discard;
  ivec2 p = ivec2(clamp(vUv * u_groesse, vec2(0.0), u_groesse - 1.0));
  vec4 t = texelFetch(u_grund, ivec2(p.x, int(u_groesse.y) - 1 - p.y), 0) * 255.0;
  float art = t.r, klasse = t.b;
  float h = texture(u_grund, vec2(vUv.x, 1.0 - vUv.y)).g * 25.5 - 12.8; // (filtered: smooth for the contours)
  vec3 c;
  bool gruen = art > 4.5 && art < 6.5, wasser = art > 6.5 && art < 7.5, strasse = art > 0.5 && art < 2.5;
  if (u_stil == 0) {
    // snow over everything: the land fresh white, the streets trodden a little greyer, the rails' lines through it;
    // water is ice, cool and shimmering (a slow glitter in pixel cells)
    c = vec3(0.955, 0.96, 0.968);
    if (strasse) c = vec3(0.88, 0.885, 0.895);
    if (art > 1.5 && art < 2.5) c = vec3(0.925, 0.93, 0.94); // pavements and squares
    if (gruen) c = vec3(0.97, 0.975, 0.982) - 0.01 * raster(vL.x / 1.6 + raster(vL.y / 1.6, 1.0) * 0.5, 1.0);
    if (wasser) {
      vec2 z = floor(vL.xy / 0.8); float fl = hash(z), blitz = step(0.985, fl) * pow(0.5 + 0.5 * sin(u_zeit * (1.5 + fl * 3.0) + fl * 40.0), 6.0);
      float schliere = 0.04 * sin((vL.x * 0.07 + vL.y * 0.11) + sin(vL.y * 0.05) * 2.0);
      c = vec3(0.74, 0.82, 0.88) + schliere + vec3(0.25) * blitz;
    }
    if (art > 7.5) c = vec3(0.86, 0.865, 0.87) - 0.06 * raster(vL.x / 1.435, 1.0);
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
  // seen from high up a fine ground's pixels fall many to a screen pixel (no mipmaps: the classes are read exactly), and
  // its streets would speckle it grey: then it goes over into plain snow, the water stays (the whole city from above)
  float hoch = u_stil == 0 ? smoothstep(2.0, 6.0, max(fwidth(vUv.x * u_groesse.x), fwidth(vUv.y * u_groesse.y))) : 0.0;
  if (!wasser) c = mix(c, vec3(0.95, 0.955, 0.965), hoch);
  // the awakened band: pixel grass and flowers on the land, warm stone on the streets
  if (leben(vL.xy, 1.6) > 0.5) {
    float k = hash(floor(vL.xy / 1.6) + 7.0);
    vec3 gras = k < 0.4 ? vec3(0.36, 0.62, 0.25) : k < 0.8 ? vec3(0.45, 0.7, 0.3) : k < 0.93 ? vec3(0.3, 0.52, 0.22) : k < 0.97 ? vec3(0.98, 0.84, 0.3) : vec3(0.95, 0.55, 0.62);
    c = strasse ? mix(vec3(0.45, 0.44, 0.43), vec3(0.52, 0.5, 0.47), step(0.5, k)) : gras;
  }
  // relief: a faint hill shade from the height's slope
  float sx = dFdx(h) / max(1e-3, length(dFdx(vL.xy))), sy = dFdy(h) / max(1e-3, length(dFdy(vL.xy)));
  c *= 1.0 + clamp((sx - sy) * 2.5, -0.06, 0.06);
  float sch = mix(1.0, mix(0.72, 1.0, schatten(vS)), (1.0 - u_nacht) * clamp(u_licht.z * 4.0, 0.0, 1.0));
  sch *= mix(0.6, 1.0, pow(offen(vL.xy), 1.2)); // the open sky over the street, less in the canyons
  sch = mix(sch, 1.0, hoch); // (from high up no shade between the houses: it would lie as a dark square in the snow)
  float d = length(u_auge - vL);
  vec3 aus = dunst(c * sch * mix(1.0, 0.3, u_nacht), d);
  float deckt = 1.0;
  if (u_rand.z > 0.0) { // (the far ground: no edge against the sky, it goes into the haze and then into the sky itself)
    float r = min(min(vUv.x, 1.0 - vUv.x) * u_rand.x, min(vUv.y, 1.0 - vUv.y) * u_rand.y);
    aus = mix(dunst(vec3(0.95, 0.955, 0.965) * mix(1.0, 0.3, u_nacht), d), aus, smoothstep(0.3 * u_rand.z, u_rand.z, r)); // (into the snow plain's own white, EBENE_FS)
    deckt = smoothstep(0.0, 0.45 * u_rand.z, r);
  }
  farbe = vec4(aus, deckt);
}`;

/**
 * Die Architekturwelt aufbauen. `THREE`, `welt` (die Gruppe: Meter Ost, Nord, Hoch), `assets` (URL von assets/),
 * `licht` (die Uniforms der Häuser: u_licht, u_nacht, damit Tageszeit und Nacht stimmen), `viertel` [w, s, e, n] in
 * Metern um den Platz, `utm0` [E0, N0]. Gibt { stil (lesen und setzen: 'a' | 'b' | 'c'), takt(kamera), geladen, info() }.
 */
export async function starteStadt3({ THREE, welt, assets, licht, viertel, utm0, stil = 'a', saum = 0, fenster = null }) {
  const ordner = new URL('welt/stadt/', assets);
  const liste = await (await fetch(new URL('stadt.json', ordner))).json();
  const inLokal = new THREE.Matrix4(), auge = new THREE.Vector3();
  const u = {
    u_stil: { value: STILE[stil] ?? 0 }, u_licht: licht.u_licht, u_nacht: licht.u_nacht, u_auge: { value: auge },
    u_dunst: { value: DUNST.map((c) => new THREE.Vector3(...c)) }, u_weite: { value: liste.radius_m * 1.35 }, u_inLokal: { value: inLokal },
    u_schatten: { value: null }, u_schattenAn: { value: 0 }, u_sonnenMat: { value: new THREE.Matrix4() },
    u_ao: { value: null }, u_aoMat: { value: new THREE.Matrix4() }, u_aoAn: { value: 0 }, u_fein: { value: 1 },
    u_viertelR: { value: new THREE.Vector4(...viertel) }, u_saum: { value: saum }, u_zeit: { value: 0 },
    u_fenster: fenster ?? { value: new THREE.Vector4(0, 0, 0, 0) }, // (the window round the figure, shared with the quarter's houses: fenster3.js)
  };
  const gruppe = new THREE.Group(); welt.add(gruppe);
  // the ground: the whole circle in one plane, under everything, drawn first (as the other grounds: boden3.js)
  const grundBild = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = new URL(liste.grund.datei, ordner).href; });
  const grundTex = new THREE.Texture(grundBild); grundTex.colorSpace = THREE.NoColorSpace; grundTex.flipY = false; grundTex.generateMipmaps = false;
  grundTex.minFilter = grundTex.magFilter = THREE.LinearFilter; grundTex.needsUpdate = true;
  const s = liste.grund.seite_m, [gw, gs] = liste.grund.west_sued;
  const grund = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: GRUND_VS, fragmentShader: GRUND_FS, depthTest: false, depthWrite: false,
    uniforms: { ...u, u_grund: { value: grundTex }, u_groesse: { value: new THREE.Vector2(s, s) }, u_utm0: { value: new THREE.Vector2(utm0[0] % 1000, utm0[1] % 1000) },
      u_viertel: { value: new THREE.Vector4(...viertel) }, u_rand: { value: new THREE.Vector3(0, 0, 0) } },
  }));
  grund.position.set(gw + s / 2, gs + s / 2, 0); grund.renderOrder = -40; grund.frustumCulled = false;
  gruppe.add(grund);
  // ---- the pixel energy (docs/bibel/WELTBIBEL.md): small glowing pixels in the club's colours rising slowly over the
  // court and round the quarter, more of them the more the city has woken. One draw, the motion in the shader
  if (saum > 0) {
    const N = 260, lage = new Float32Array(N * 3), art = new Float32Array(N * 2), [vw, vs, ve, vn] = viertel, zz = (i) => (Math.sin(i * 127.1) * 43758.5453) % 1;
    for (let i = 0; i < N; i++) {
      const a = Math.abs(zz(i)), b = Math.abs(zz(i + 0.5)), amPlatz = i < N * 0.45;
      if (amPlatz) { lage[3 * i] = (a - 0.5) * 34; lage[3 * i + 1] = (b - 0.5) * 24; } // over the court (round the origin)
      else { const t = a * 4, kante = Math.floor(t), f = t - kante; lage[3 * i] = [vw + f * (ve - vw), ve, ve - f * (ve - vw), vw][kante] + (b - 0.5) * 30; lage[3 * i + 1] = [vs, vs + f * (vn - vs), vn, vn - f * (vn - vs)][kante] + (b - 0.5) * 30; }
      lage[3 * i + 2] = b * 14; art[2 * i] = Math.abs(zz(i + 0.25)); art[2 * i + 1] = 0.6 + Math.abs(zz(i + 0.75)) * 0.8;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(lage, 3)); g.setAttribute('art', new THREE.BufferAttribute(art, 2));
    const funken = new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: u,
      vertexShader: `uniform float u_zeit; in vec2 art; out vec3 vF; out float vA;
        void main() { vec3 p = position; float t = fract(art.x + u_zeit * 0.045 * art.y); p.z = mod(p.z + t * 16.0, 16.0) + 0.3;
          vA = smoothstep(0.0, 2.0, p.z) * (1.0 - smoothstep(9.0, 16.0, p.z)) * (0.6 + 0.4 * sin(u_zeit * 3.0 + art.x * 40.0));
          vF = art.x < 0.4 ? vec3(0.62, 0.95, 0.3) : art.x < 0.75 ? vec3(1.0, 0.62, 0.18) : vec3(1.0, 0.95, 0.7);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(260.0 / -mv.z, 2.0, 7.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'precision highp float; uniform float u_nacht; in vec3 vF; in float vA; out vec4 f; void main() { f = vec4(vF * (1.0 + u_nacht * 0.6), vA * 0.9); }' }));
    funken.frustumCulled = false; funken.renderOrder = 5; gruppe.add(funken);
  }
  // the buildings: one mesh per tile, positions in 2 cm steps round the tile's middle
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: HAUS_VS, fragmentShader: HAUS_FS, uniforms: u, side: THREE.DoubleSide });
  let dreiecke = 0;
  const baumMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BAUM_VS, fragmentShader: BAUM_FS, uniforms: u });
  const stammMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BAUM_VS, fragmentShader: BAUM_FS, uniforms: u, defines: { STAMM: 1 } });
  const stammForm = new THREE.CylinderGeometry(1, 1.35, 1, 6, 1, true); stammForm.rotateX(Math.PI / 2); stammForm.translate(0, 0, 0.5);
  /** The trunks of the trees near the middle, one draw: `reihe` of { x, y, stamm, dick } (kronenMass). */
  const staemme = (reihe, wohin) => {
    const n = reihe.filter((b) => b.stamm > 0.3); if (!n.length) return;
    const im = new THREE.InstancedMesh(stammForm, stammMaterial, n.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sk = new THREE.Vector3(), ort = new THREE.Vector3();
    n.forEach((b, i) => im.setMatrixAt(i, m4.compose(ort.set(b.x, b.y, 0), q, sk.set(b.dick, b.dick, b.stamm))));
    im.computeBoundingSphere(); im.userData.mat = stammMaterial; wohin.add(im); dreiecke += n.length * 12;
  };
  // the quarter itself as white model (Akt 0 of the story: everything white, the Boni too); hidden until asked for
  const viertelGruppe = new THREE.Group(); viertelGruppe.visible = false; gruppe.add(viertelGruppe);
  const viertelFertig = Promise.all([
    ...(liste.viertel?.kacheln ?? []).map(async (k) => {
      const t = await ladeBinaer(new URL(k.datei, ordner).href, k.kopf); if (!t) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(t.position, 3)); g.setAttribute('info', new THREE.BufferAttribute(t.info, 4));
      g.setIndex(new THREE.BufferAttribute(t.index, 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, material); m.userData.mat = material; m.position.set(k.mitte[0], k.mitte[1], 0); m.scale.setScalar(liste.quant_m);
      viertelGruppe.add(m);
    }),
    liste.viertel_baeume ? ladeBinaer(new URL(liste.viertel_baeume.datei, ordner).href, liste.viertel_baeume.kopf).then((t) => {
      if (!t) return;
      const n = t.lage.length / 2, f = new THREE.IcosahedronGeometry(1, 1); f.rotateX(Math.PI / 2); f.setAttribute('normal', f.attributes.position.clone());
      const im = new THREE.InstancedMesh(f, baumMaterial, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sk = new THREE.Vector3(), ort = new THREE.Vector3();
      const stamm = [];
      for (let i = 0; i < n; i++) { const x = t.lage[2 * i] / 10, y = t.lage[2 * i + 1] / 10, m = kronenMass(x, y, t.groesse[2 * i] / 10, t.groesse[2 * i + 1] / 4); im.setMatrixAt(i, m4.compose(ort.set(x, y, m.z), q, sk.set(m.r, m.r, m.sz))); stamm.push({ x, y, ...m }); }
      im.computeBoundingSphere(); im.userData.mat = baumMaterial; viertelGruppe.add(im); staemme(stamm, viertelGruppe);
    }) : null,
  ]);
  // the trees (baeume.py): near ones an icosahedron, far ones an octahedron, all in two draws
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
      const stamm = [];
      reihe.forEach(([x, y, r, h], i) => { const m = k ? { r, sz: Math.min(r * 1.25, h * 0.6), z: Math.max(r, h - r), stamm: 0 } : kronenMass(x, y, r, h); im.setMatrixAt(i, m4.compose(ort.set(x, y, m.z), q, sk.set(m.r, m.r, m.sz))); if (m.stamm) stamm.push({ x, y, ...m }); });
      im.computeBoundingSphere(); im.userData.mat = baumMaterial; gruppe.add(im); dreiecke += reihe.length * (k ? 8 : 20); staemme(stamm, gruppe);
    });
  }) : Promise.resolve();
  /** One tile of buildings (stadtmodell.py, fernstadt.py) into the group. */
  const ladeKachel = async (k, wohin = gruppe) => {
    const t = await ladeBinaer(new URL(k.datei, ordner).href, k.kopf); if (!t) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(t.position, 3));
    g.setAttribute('info', new THREE.BufferAttribute(t.info, 4));
    g.setIndex(new THREE.BufferAttribute(t.index, 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material); m.userData.mat = material;
    m.position.set(k.mitte[0], k.mitte[1], 0); m.scale.setScalar(k.quant_m ?? liste.quant_m); // (a wide tile of the whole city packs coarser)
    wohin.add(m); dreiecke += k.dreiecke;
    return m;
  };
  const geladen = Promise.all(liste.kacheln.map((k) => ladeKachel(k))).then(() => baeumeFertig).then(() => viertelFertig);
  // ---- the far city for the flight over Hannover (fernstadt.py, locations/<ort>/flugweg.js): the corridor's buildings
  // and the ground south to the Maschsee, loaded only when asked (the approach starts it), in a group of their own
  const fernGruppe = new THREE.Group(); fernGruppe.visible = false; gruppe.add(fernGruppe);
  { // the snow plain under it all, at once (its pictures may still be loading)
    const ebene = new THREE.Mesh(new THREE.CircleGeometry(EBENE_R, 96), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GRUND_VS, fragmentShader: EBENE_FS, depthTest: false, depthWrite: false, uniforms: { ...u, u_rand: { value: new THREE.Vector3(0, 0, EBENE_R) } } }));
    ebene.position.z = -0.5; ebene.renderOrder = -42; ebene.frustumCulled = false; ebene.userData.fernGrund = true; fernGruppe.add(ebene);
  }
  let fernVersprechen = null;
  /** A ground picture (grund.py's channels) as a plane under the city, drawn in `reihe`, its edge going into the haze over `rand` m. */
  async function bodenAus(g, reihe, rand) {
    const bild = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = new URL(g.datei, ordner).href; });
    const tex = new THREE.Texture(bild); tex.colorSpace = THREE.NoColorSpace; tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const bw = g.breite_px * g.m_je_pixel, bh = g.hoehe_px * g.m_je_pixel;
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: GRUND_VS, fragmentShader: GRUND_FS, depthTest: false, depthWrite: false,
      // (blended at its edge, yet drawn first like the near ground: custom blending keeps it out of the transparent pass)
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...u, u_grund: { value: tex }, u_groesse: { value: new THREE.Vector2(g.breite_px, g.hoehe_px) }, u_utm0: { value: new THREE.Vector2(utm0[0] % 1000, utm0[1] % 1000) }, u_viertel: { value: new THREE.Vector4(0, 0, 0, 0) }, u_rand: { value: new THREE.Vector3(bw, bh, rand) } },
    }));
    boden.position.set(g.west_sued[0] + bw / 2, g.west_sued[1] + bh / 2, 0); boden.renderOrder = reihe; boden.frustumCulled = false; boden.userData.fernGrund = true;
    return boden;
  }
  /** Trees of a woods file (fernstadt.py, ganzestadt.py) as octahedra in one draw, or null. */
  async function waldAus(b) {
    const wald = b && (await ladeBinaer(new URL(b.datei, ordner).href, b.kopf));
    if (!wald) return null;
    const n = wald.lage.length / 2, e = b.m_je_einheit, form = new THREE.OctahedronGeometry(1, 0);
    form.rotateX(Math.PI / 2); form.setAttribute('normal', form.attributes.position.clone());
    const im = new THREE.InstancedMesh(form, baumMaterial, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sk = new THREE.Vector3(), ort = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const r = wald.groesse[2 * i] / 10, h = wald.groesse[2 * i + 1] / 4; im.setMatrixAt(i, m4.compose(ort.set(wald.lage[2 * i] * e, wald.lage[2 * i + 1] * e, Math.max(r, h - r)), q, sk.set(r, r, Math.min(r * 1.25, h * 0.6)))); }
    im.computeBoundingSphere(); im.userData.mat = baumMaterial; dreiecke += n * 8;
    return im;
  }
  // ---- the whole city (ganzestadt.py, stadt.json `ganz`): every other house of Hannover as a white block, in 1 km tiles
  // loaded nearest first and shown as far as the haze lets one see (kachelwahl.js); its coarse ground and thin woods
  // under the far ground. It starts loading with the far city (the approach) and only ever shows with it
  const ganz = liste.ganz, ganzGruppe = new THREE.Group(), ganzKacheln = new Map(); // datei → mesh (null while loading)
  fernGruppe.add(ganzGruppe);
  let ganzAn = false, ganzLaedt = 0;
  function ganzTakt() {
    if (!ganz || !ganzAn) return;
    const blick = fernGruppe.visible ? [auge.x, auge.y] : [0, 0]; // (before the flight shows it: round the court first)
    const w = kachelWahl(ganz.kacheln, blick, { reichweite: fernGruppe.visible ? reichweite(auge.z, u.u_weite.value) : 6000, seite: ganz.kachel_m, geladen: new Set(ganzKacheln.keys()), laedt: ganzLaedt, parallel: 4 });
    for (const [datei, m] of ganzKacheln) if (m) m.visible = w.zeigen.has(datei);
    for (const datei of w.laden) {
      const k = ganz.kacheln.find((x) => x.datei === datei); ganzKacheln.set(datei, null); ganzLaedt++;
      ladeKachel(k, ganzGruppe).then((m) => { if (m) { ganzKacheln.set(datei, m); m.visible = false; } }).catch((e) => console.warn('Kachel der Stadt nicht geladen:', datei, e)).finally(() => { ganzLaedt--; });
    }
  }
  function ganzLaden() {
    if (!ganz || ganzAn) return; ganzAn = true;
    bodenAus(ganz.grund, -41.5, 1600).then((b) => ganzGruppe.add(b)).catch((e) => console.warn('Grund der Stadt nicht geladen:', e));
    waldAus(ganz.baeume).then((w) => { if (w) ganzGruppe.add(w); }).catch((e) => console.warn('Wälder der Stadt nicht geladen:', e));
  }
  function fernLaden() {
    ganzLaden(); // (the whole city comes along: tile by tile, nearest first)
    if (fernVersprechen || !liste.fern) return fernVersprechen ?? Promise.resolve(false);
    const f = liste.fern, g = f.grund;
    fernVersprechen = (async () => {
      fernGruppe.add(await bodenAus(g, -41, RAND_FERN));
      // the woods on it, above all the Eilenriede (fernstadt.py): octahedra like the near city's far trees, in one draw
      const wald = await waldAus(f.baeume); if (wald) fernGruppe.add(wald);
      for (const k of f.kacheln) await ladeKachel(k, fernGruppe); // (one after another: the approach runs meanwhile)
      return true;
    })().catch((e) => { console.warn('Ferne Stadt nicht geladen:', e); return false; });
    return fernVersprechen;
  }
  // the shadows: the city's depth seen from the sun, into one map over the whole circle. Drawn again only when the
  // sun has moved by more than a little (the day goes slowly): in a normal frame it costs one look-up per pixel
  const ziel = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048), depthBuffer: true });
  ziel.depthTexture.minFilter = ziel.depthTexture.magFilter = THREE.NearestFilter;
  u.u_schatten.value = ziel.depthTexture;
  const leer = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); leer.needsUpdate = true;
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
    const funkenSichtbar = gruppe.children.filter((m) => m.isPoints).map((m) => ((m.visible = false), m));
    for (const m of gruppe.children) if (m !== grund && !m.isPoints && !m.isGroup) m.material = tiefe;
    for (const m of viertelGruppe.children) m.material = tiefe;
    u.u_schatten.value = leer; // (meshes inside the sub-groups keep their own shaders, which sample the map: while it is the target, bind a stand-in, or WebGL reports a feedback loop)
    renderer.setRenderTarget(ziel); renderer.clear(); renderer.render(gruppe, sonnenKam); renderer.setRenderTarget(vorher);
    u.u_schatten.value = ziel.depthTexture;
    for (const m of gruppe.children) if (m !== grund && !m.isPoints && !m.isGroup) m.material = m.userData.mat;
    for (const m of viertelGruppe.children) m.material = m.userData.mat;
    for (const m of funkenSichtbar) m.visible = true;
    grund.visible = sichtbar; u.u_schattenAn.value = 1; schattenZahl++;
  }
  // ---- the open sky (ambient occlusion), worked out once: the buildings' heights seen from above into a picture,
  // then for every spot of it how far the sky is hidden in 12 directions out to ~45 m. One look-up per pixel after that
  const AO_SEITE = /Android|iPhone|iPad|Mobile/i.test(globalThis.navigator?.userAgent ?? '') ? 768 : 1280;
  const hoeheRT = new THREE.WebGLRenderTarget(AO_SEITE, AO_SEITE), aoRT = new THREE.WebGLRenderTarget(AO_SEITE, AO_SEITE);
  aoRT.texture.minFilter = aoRT.texture.magFilter = THREE.LinearFilter;
  const hoeheMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { u_inLokal: u.u_inLokal },
    vertexShader: 'uniform mat4 u_inLokal; out float vH; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vH = (u_inLokal * w).z; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'precision highp float; in float vH; out vec4 f; void main() { f = vec4(clamp(vH / 128.0, 0.0, 1.0), 0.0, 0.0, 1.0); }' });
  const aoMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { u_hoehe: { value: hoeheRT.texture }, u_seite: { value: s } },
    vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D u_hoehe; uniform float u_seite; in vec2 vUv; out vec4 f;
      void main() {
        float h0 = texture(u_hoehe, vUv).r * 128.0, frei = 0.0;
        for (int d = 0; d < 12; d++) {
          float a = float(d) * 0.5236 + 0.26; vec2 r = vec2(cos(a), sin(a)) / u_seite; float steil = 0.0;
          for (int k = 1; k <= 6; k++) { float m = 1.0 + float(k * k) * 1.2; steil = max(steil, (texture(u_hoehe, vUv + r * m).r * 128.0 - h0) / m); }
          frei += 1.0 - steil / sqrt(1.0 + steil * steil);
        }
        f = vec4(frei / 12.0, 0.0, 0.0, 1.0);
      }` });
  const aoQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), aoMaterial); aoQuad.frustumCulled = false;
  const aoSzene = new THREE.Scene(); aoSzene.add(aoQuad);
  const obenKam = new THREE.OrthographicCamera(-s / 2, s / 2, s / 2, -s / 2, 1, 2000);
  let aoFertig = false;
  function aoRechnen(renderer) {
    welt.updateMatrixWorld(); inLokal.copy(welt.matrixWorld).invert();
    const mitte = new THREE.Vector3(gw + s / 2, gs + s / 2, 0).applyMatrix4(welt.matrixWorld);
    const hoch = new THREE.Vector3(0, 0, 1).transformDirection(welt.matrixWorld), nord = new THREE.Vector3(0, 1, 0).transformDirection(welt.matrixWorld);
    obenKam.position.copy(mitte).addScaledVector(hoch, 800); obenKam.up.copy(nord); obenKam.lookAt(mitte); obenKam.updateMatrixWorld();
    u.u_aoMat.value.multiplyMatrices(obenKam.projectionMatrix, obenKam.matrixWorldInverse).multiply(welt.matrixWorld);
    const vorher = renderer.getRenderTarget(), sichtbar = gruppe.children.map((m) => m.visible), farbe = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    gruppe.children.forEach((m) => { m.visible = (m.isMesh && !m.isInstancedMesh && !m.isPoints && m !== grund) || (m === viertelGruppe && m.visible); if (m.visible && !m.isGroup) m.material = hoeheMat; });
    const viertelVorher = viertelGruppe.children.map((m) => [m.material, m.visible]); viertelGruppe.children.forEach((m) => { if (m.isInstancedMesh) m.visible = false; else m.material = hoeheMat; });
    renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(hoeheRT); renderer.clear(); renderer.render(gruppe, obenKam);
    renderer.setRenderTarget(aoRT); renderer.render(aoSzene, obenKam);
    renderer.setRenderTarget(vorher); renderer.setClearColor(farbe, alpha);
    gruppe.children.forEach((m, i) => { m.visible = sichtbar[i]; if (!m.isGroup) m.material = m === grund ? m.material : m.userData.mat ?? m.material; });
    viertelGruppe.children.forEach((m, i) => { [m.material, m.visible] = viertelVorher[i]; });
    u.u_ao.value = aoRT.texture; u.u_aoAn.value = 1; aoFertig = true;
  }
  // ---- the quality steps: when frames get tight (longer than the screen's own rhythm), first the far trees go, then
  // the far tiles, then the façade details; when there is room again they come back. Each step waits a moment
  const fern = () => gruppe.children.filter((m) => m.isMesh && !m.isInstancedMesh && m !== grund && m.position.length() > 900); // (the tiles load later)
  const festeStufe = new URLSearchParams(globalThis.location?.search ?? '').get('stufe');
  let stufe = 0, zuletzt = 0, wann = performance.now() + 5000, weiteFest = null; const zeiten = []; // (wann: the first 5 s, loading, do not count)
  const TAKTE = [8.33, 11.1, 16.67, 33.3]; // the screen's rhythms (120, 90, 60, 30 Hz)
  function stufeSetzen(neu) {
    stufe = Math.max(0, Math.min(3, neu));
    for (const m of gruppe.children) if (m.isInstancedMesh && m.geometry.type === 'OctahedronGeometry') m.visible = stufe < 1;
    for (const m of fern()) m.visible = stufe < 2;
    u.u_weite.value = weiteFest ?? liste.radius_m * (stufe < 2 ? 1.35 : 0.8); u.u_fein.value = stufe < 3 ? 1 : 0;
  }
  function stufeTakt() {
    const jetzt = performance.now(), dt = jetzt - zuletzt; zuletzt = jetzt;
    if (dt <= 0 || dt > 150 || document.hidden) return;
    zeiten.push(dt); if (zeiten.length < 90) return;
    const sortiert = [...zeiten].sort((a, b) => a - b), p90 = sortiert[80], p10 = sortiert[9]; zeiten.length = 0;
    // the screen's rhythm: the fastest tenth of the frames, on the nearest rhythm a screen has (a page held at 30 Hz is not "slow")
    const takt = TAKTE.reduce((a, b) => (Math.abs(b - p10) < Math.abs(a - p10) ? b : a));
    if (jetzt < wann) return;
    if (p90 > takt * 1.3) { stufeSetzen(stufe + 1); wann = jetzt + 2500; } else if (p90 < takt * 1.08 && stufe > 0) { stufeSetzen(stufe - 1); wann = jetzt + 6000; }
  }
  if (festeStufe !== null) geladen.then(() => stufeSetzen(Number(festeStufe))); // (?stufe=0…3: fixed, for measuring)
  return {
    gruppe, geladen,
    /** Akt 0: the quarter white too (its own model shown, the ground over it, no life), and back. Recomputes the shading. */
    viertelWeiss(ja) {
      viertelGruppe.visible = ja; grund.material.uniforms.u_viertel.value.set(...(ja ? [0, 0, 0, 0] : viertel));
      u.u_saum.value = ja ? 0 : saum; aoFertig = false; u.u_schattenAn.value = 0;
      for (const m of gruppe.children) if (m.isPoints) m.visible = !ja;
    },
    get stil() { return Object.keys(STILE)[u.u_stil.value]; },
    set stil(x) { if (x in STILE) u.u_stil.value = STILE[x]; },
    /** Each frame: where the camera is (local metres), and the way back from the scene into local metres. */
    takt(kamera, renderer) {
      u.u_zeit.value = performance.now() / 1000;
      if (renderer) { if (!aoFertig) aoRechnen(renderer); schattenNeu(renderer); }
      if (festeStufe === null) stufeTakt();
      welt.updateMatrixWorld(); inLokal.copy(welt.matrixWorld).invert();
      kamera.getWorldPosition(auge); auge.applyMatrix4(inLokal);
      ganzTakt();
    },
    /** The far city for the flight: load it (once), show it or not; how far the haze lets one see (m; null: as the quality step says). */
    fernLaden,
    set fern(ja) { fernGruppe.visible = !!ja; },
    get fern() { return fernGruppe.visible; },
    set sichtweite(m) { weiteFest = m; u.u_weite.value = m ?? liste.radius_m * (stufe < 2 ? 1.35 : 0.8); },
    info: () => ({ gebaeude: liste.gebaeude, dreiecke, kacheln: liste.kacheln.length, fern: fernGruppe.children.length, ganz: { geladen: [...ganzKacheln.values()].filter(Boolean).length, sichtbar: [...ganzKacheln.values()].filter((m) => m?.visible).length, von: ganz?.kacheln.length ?? 0 }, stil: Object.keys(STILE)[u.u_stil.value], schatten: schattenZahl, stufe, ao: aoFertig }),
    quellen: [liste.quelle, liste.grund.quelle, ...(liste.ganz?.quelle ? [liste.ganz.quelle] : [])],
  };
}
