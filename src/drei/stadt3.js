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
import { LOOKS, lookAusAdresse, setzeAktivenLook, TAU_BLATT, tauKreis, fensterLichter, MAX_FENSTERLICHT, festeSonne, sonnenFlackern, wolkenMaske, wolkenTor } from './look3.js';
import { baueStaublicht3 } from './staublicht3.js';
import { baueStrassenzeug3 } from './strassenzeug3.js';

/** The three treatments, by letter. */
export const STILE = { a: 0, b: 1, c: 2 };
/** Colours per treatment: haze (the horizon) and the ground's base. */
const DUNST = [[0.925, 0.918, 0.902], [0.86, 0.865, 0.87], [0.9, 0.925, 0.945]];

const GEMEIN = /* glsl */ `
uniform int u_stil;
uniform float u_daemm;      // the curse's dusk 0 … 1: the dust swallows the light (look fluch)
uniform vec4 u_fl[24];     // windows that glow warm: x, y (local m), radius (m), the time it was switched on
uniform vec4 u_fl2[24];    // and: people at the windows (0/1), shimmer 0 … 1
uniform int u_flN;
uniform vec4 u_fest;       // the curse's fixed low sun: direction (xyz), flicker (w)
uniform vec4 u_wolke;      // cloud shadows: drift x, y, how much of them there is now (z)
uniform int u_look;        // the look (look3.js): 0 a, 1 b, 2 c, 3 d, 4 fluch
uniform vec3 u_licht;      // towards the sun, local east/north/up
uniform float u_nacht;     // 0 day … 1 night
uniform vec3 u_auge;       // the camera, local metres
uniform vec3 u_dunst[3];
uniform float u_weite;     // where the haze is full (m)
// the curse (look fluch): dust is grey, the haze a cool grey-blue that begins early (sharp near, tender far: aerial perspective)
vec3 dunstFarbe() { return u_look == 4 ? vec3(0.65, 0.69, 0.75) : u_dunst[u_stil]; } // (the curse: bitter cold, ice-grey; paper is the only warm thing)
vec3 weissGrund() { return u_look == 4 ? vec3(0.56, 0.59, 0.65) : vec3(0.95, 0.955, 0.965); }
float nacht(float tk) { return u_look == 4 ? u_nacht * tk : u_nacht; } // (the curse: time stands still outside the circle: the clock's night does not reach it)
vec3 lv(float tk) { return u_look == 4 ? normalize(mix(u_fest.xyz, u_licht, tk)) : u_licht; } // (the light: fixed outside the circle, natural in it)
float wk(vec2 xy) { // cloud shadows: big soft dark patches drifting slowly, now and then (look fluch)
  if (u_look != 4 || u_wolke.z <= 0.0) return 1.0;
  vec2 p = xy / 150.0 + u_wolke.xy; vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float v = mix(mix(fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453), fract(sin(dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233))) * 43758.5453), f.x), mix(fract(sin(dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453), fract(sin(dot(i + vec2(1.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453), f.x), f.y);
  return 1.0 - 0.7 * u_wolke.z * smoothstep(0.38, 0.6, v);
}
float dm() { return u_look == 4 ? mix(1.0, 0.3, u_daemm) : 1.0; } // (the dusk's share of light left)
vec3 dunst(vec3 farbe, float d) {
  vec3 h = dunstFarbe() * (u_look == 4 ? 1.0 : mix(1.0, 0.22, u_nacht)) * (u_look == 4 ? mix(1.0, 0.4, u_daemm) : 1.0);
  float k = u_look == 4 ? 0.8 * smoothstep(u_weite * 0.3, u_weite * 1.5, d) : 0.85 * smoothstep(u_weite * 0.45, u_weite * 1.7, d);
  return mix(farbe, h, k);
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
uniform vec4 u_tau;        // the thawed circle: x, y (local m), radius (m), strength 0 … 1 (only look d)
uniform sampler2D u_kit;   // four façade kits side by side (160 px = 12.8 m each, 12.5 px a metre), look c and d
uniform sampler2D u_dach;  // the roof tile picture (ziegel.png, 68 x 67 px = 5.4 m), repeating
/** How far the thaw has come at a spot: 1 inside, going out softly; the edge is ragged in cells (it melts, it is not cut). */
float tauen(vec2 xy) {
  if (u_tau.w <= 0.0 || u_tau.z <= 0.0) return 0.0;
  float rauh = (hash(floor(xy / 1.5)) - 0.5) * 0.18 * u_tau.z + 0.12 * u_tau.z * (hash(floor(xy / 0.4) + 11.0) - 0.5);
  float d = length(xy - u_tau.xy) + rauh;
  return u_tau.w * (1.0 - smoothstep(u_tau.z * 0.6, u_tau.z, d));
}
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 grau(vec3 c) { return vec3(dot(c, vec3(0.3, 0.59, 0.11))); }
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
uniform int u_look;
uniform vec4 u_tau;
float tauV(vec2 xy) { return (u_tau.w > 0.0 && u_tau.z > 0.0) ? u_tau.w * (1.0 - smoothstep(u_tau.z * 0.6, u_tau.z, length(xy - u_tau.xy))) : 0.0; }
out vec3 vL; out vec4 vInfo; out vec4 vS; out float vTiefe;
void main() {
  vec3 p = position;
  if (u_look == 4) { // the curse's uniform eaves: every house brought to one height (storeys scaled to 15.5 m, roofs flat): the city as one straight line
    float sz = length(modelMatrix[2].xyz), tk = tauV((u_inLokal * modelMatrix * vec4(position, 1.0)).xy);
    float zm = min(p.z * sz * (15.5 / (max(info.w, 1.0) * 3.1)), 15.5);
    p.z = mix(zm / sz, p.z, tk);
  }
  vec4 w = modelMatrix * vec4(p, 1.0);
  vL = (u_inLokal * w).xyz; vInfo = info; vS = u_sonnenMat * w; vTiefe = -(viewMatrix * w).z;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const HAUS_FS = /* glsl */ `
precision highp float;
${GEMEIN}
const float KIT_ZEILEN[5] = float[5](0.0, 39.0, 76.0, 116.0, 160.0); // the kits' storeys: rows of pixels from the top (bausaetze.json, zeilen)
in vec3 vL; in vec4 vInfo; in vec4 vS; in float vTiefe;
out vec4 farbe;
void main() {
  if (imFenster(vTiefe)) discard; // (the window round the figure: what stands before it is not drawn)
  vec3 n = normalize(cross(dFdx(vL), dFdy(vL)));
  if (dot(n, u_auge - vL) < 0.0) n = -n;
  float dach = vInfo.x, klasse = vInfo.y, zufall = vInfo.z / 255.0, h = vL.z;
  float tk0 = u_look >= 3 ? tauen(vL.xy) : 0.0, zur = dot(n, lv(tk0)), sonne = max(zur, 0.0) * (1.0 - nacht(tk0)) * (zur > 0.05 ? schatten(vS) : 1.0) * (u_look == 4 ? mix(u_fest.w, 1.0, tk0) : 1.0), himmel = 0.5 + 0.24 * n.z;
  float kontakt = dach > 0.5 ? 1.0 : mix(0.62, 1.0, smoothstep(0.0, 9.0, h)); // where the walls meet the ground
  float frei = dach > 0.5 ? mix(1.0, offen(vL.xy), 0.45) : mix(pow(offen(vL.xy + n.xy * 1.6), 1.4), 1.0, smoothstep(0.0, 22.0, h));
  kontakt *= mix(u_look == 4 ? 0.3 : 0.5, 1.0, frei); // the yards and the street canyons darker below
  vec3 c; float tauOut = 0.0; vec3 emis = vec3(0.0);
  if (u_stil == 0) {
    // the adults' city (ENTSCHEIDUNGEN E1, 30.11. evening): pale grey walls, and snow over everything that faces the sky.
    // Look b / d (look3.js): each house its own grey, snow on sills and slabs, niches with depth, shade under overhangs;
    // look c: the kits' pictures everywhere (grey); look d: the same, in colour, inside the thawed circle only
    bool fl = u_look == 4; // the curse: dust over a winter
    bool ver = u_look == 1 || u_look >= 3;
    float tauK = u_look >= 3 ? tauen(vL.xy) : 0.0;
    tauOut = tauK;
    float ko = fl ? 1.0 - tauK : 0.0; // how much of the bitter cold lies here (outside the circle)
    float texMenge = u_look == 2 ? 1.0 : tauK, farbig = tauK;
    float ton = fl ? mix(1.0, 0.95 + 0.1 * fract(zufall * 5.31), tauK) : ver ? 0.8 + 0.4 * fract(zufall * 5.31) : 0.96 + 0.08 * zufall; // (the curse: all alike)
    vec3 stich = ver ? mix(vec3(1.025, 0.99, 0.95), vec3(0.955, 0.99, 1.045), fract(zufall * 3.7)) : vec3(1.0);
    vec3 wand = (fl ? vec3(0.4, 0.43, 0.48) : vec3(0.6, 0.607, 0.62)) * ton * stich, schnee = fl ? mix(vec3(0.66, 0.71, 0.78), vec3(1.0, 1.0, 1.02), tauK) : vec3(0.975, 0.98, 0.99); // (the curse: hoar-frosted ice-grey, no snow; in the circle brilliant white)
    if (klasse > 1.5) wand *= vec3(0.97, 0.97, 0.98); // landmarks: a little darker stone
    if (ver) kontakt *= mix(fl ? 0.65 : 0.78, 1.0, smoothstep(0.0, 5.0, h)); // a little darker at the foot
    float liegt = smoothstep(0.25, 0.55, n.z); // where snow can lie: roofs, ledges, flat tops
    float schraeg = dach > 0.5 ? 1.0 - smoothstep(0.88, 0.97, n.z) : 0.0; // a pitched roof (not a flat top)
    vec2 t = normalize(vec2(-n.y, n.x) + 1e-5);
    float u = dot(vL.xy, t), stock = 3.1, achse = fl ? 3.0 : 2.6 + floor(zufall * 3.0) * 0.45; // (the curse: the same grid of windows everywhere)
    // the curse's wallpaper: the uniform façade is pasted over the real one in strips; in a few places a corner peels, curls, and the real façade
    // (the kit's picture, in colour) shows under it. Rare in the city, more near the Boni, wide areas at the circle's edge.
    float peel = 0.0, rand = 0.0, curl = 0.0;
    if (fl && ko > 0.0 && dach < 0.5) {
      float nah = 1.0 - smoothstep(max(u_tau.z, 40.0), max(u_tau.z, 40.0) + 150.0, length(vL.xy - (u_tau.z > 0.0 ? u_tau.xy : vec2(0.0))));
      vec2 cz = vec2(u / 7.0 + zufall * 13.0, h / 8.0), ci = floor(cz), cf = fract(cz);
      float hs = hash(ci + 3.7), schwelle = 0.965 - 0.3 * nah - 0.45 * (1.0 - ko);
      if (hs > schwelle) {
        float d = cf.x * 0.9 + cf.y * 0.6 - mix(1.25, 0.55, fract(hs * 7.0)); // the torn corner at the cell's upper right
        peel = step(0.0, d); rand = step(-0.13, d) * (1.0 - peel); curl = step(-0.23, d) * (1.0 - step(-0.13, d));
      }
    }
    texMenge = max(texMenge, peel); farbig = max(farbig, peel);
    float tx = 0.0; // how much of the kit's picture shows here (it fades where its pixels fall below a screen pixel)
    if (dach > 0.5 && schraeg > 0.0 && (u_look == 2 || tauK > 0.0)) {
      // the roof tiles: ziegel.png along the slope; snow stays in patches
      vec2 r = normalize(n.xy + 1e-5), tr = vec2(-r.y, r.x);
      float sl = dot(vL.xy, r) / max(n.z, 0.35);
      vec2 uv = vec2(dot(vL.xy, tr) / 13.6, sl / 13.4); // (2.5 times the kit's size: pixels of 20 cm, which a view from above still reads)
      tx = 1.0 - smoothstep(1.4, 3.6, max(fwidth(uv.x), fwidth(uv.y)) * 68.0);
      vec3 ziegel = texture(u_dach, uv).rgb;
      vec3 bild = mix(mix(vec3(0.62), grau(ziegel) * 1.45, 0.65) * stich, ziegel * (0.9 + 0.2 * zufall), farbig);
      float rest = u_look == 2 ? 0.62 : fl ? 0.93 : 1.0 - 0.9 * tauK; // the share of the snow that stays
      float fleck = 1.0 - smoothstep(rest - 0.08, rest + 0.08, 0.7 * vn(vec2(dot(vL.xy, tr), sl) / 3.0 + zufall * 17.0) + 0.3 * vn(vec2(dot(vL.xy, tr), sl) / 0.9));
      liegt = mix(1.0, fleck, texMenge * tx);
      wand = mix(wand, bild, tx * texMenge);
    }
    if (dach < 0.5 && (u_look == 2 || tauK > 0.0 || peel > 0.0)) {
      // the façade kit: one of four, 160 px = 12.8 m wide, four storeys; the ground floor below, the top floor under the
      // cornice, the others in turn (so a tall house gets more of them, a low one fewer)
      float geschoss = max(vInfo.w, 1.0), k = floor(h / 3.2);
      float band = k < 0.5 ? 3.0 : (k > geschoss - 1.5 ? 0.0 : (mod(k, 2.0) < 0.5 ? 2.0 : 1.0));
      float y0 = KIT_ZEILEN[int(band)], y1 = KIT_ZEILEN[int(band) + 1], lok = clamp((h - k * 3.2) / 3.2, 0.0, 1.0);
      float nr = floor(fract(zufall * 7.13) * 4.0), px = fract(u / 12.8 + zufall * 3.0) * 160.0;
      vec2 uv = vec2((nr * 160.0 + clamp(px, 0.5, 159.5)) / 640.0, 1.0 - (y1 - lok * (y1 - y0)) / 160.0);
      vec4 s = texture(u_kit, uv);
      tx = 1.0 - smoothstep(1.3, 3.4, max(fwidth(u) / 12.8 * 160.0, fwidth(h) / 3.2 * 40.0));
      float pal = fract(zufall * 13.7);
      vec3 putz = pal < 0.2 ? vec3(0.85, 0.78, 0.62) : pal < 0.4 ? vec3(0.8, 0.66, 0.42) : pal < 0.6 ? vec3(0.62, 0.7, 0.8) : pal < 0.8 ? vec3(0.82, 0.62, 0.58) : vec3(0.65, 0.72, 0.58);
      vec3 grund = mix(wand, putz, farbig);
      vec3 tex = s.a < 0.5 ? grund : mix(min(grau(s.rgb) * 1.3, vec3(0.9)) * stich, s.rgb, farbig);
      wand = mix(wand, tex, tx * texMenge);
    }
    float tauSchnee = fl ? 1.0 : 1.0 - 0.8 * tauK * (1.0 - dach);
    float schneeDach = dach * smoothstep(-0.2, 0.2, n.z) * 0.85 * (1.0 - schraeg * texMenge * tx);
    c = mix(wand, schnee, max(liegt * tauSchnee, schneeDach));
    // the detail of a competition model: window reveals and slabs on the walls, courses on pitched roofs.
    // It fades where a cell would be smaller than a few pixels (no shimmer far away)
    float fein = u_fein * (1.0 - smoothstep(0.08, 0.3, max(fwidth(u) / achse, fwidth(h) / stock)));
    float eigen = 1.0 - (dach < 0.5 ? tx * texMenge : 0.0); // where the kit's picture has its own windows, the model's are not drawn
    if (dach < 0.5 && fein > 0.0) {
      float g = fract(h / stock), b = fract(u / achse);
      float oben = step(h, max(3.5, vInfo.w * 3.0 - 1.2)); // no windows in the gable's top
      float fenster = step(0.3, g) * step(g, 0.8) * step(0.24, b) * step(b, 0.76) * step(1.2, h) * oben;
      float laibung = fenster * (step(g, 0.36) + step(b, 0.3)); // the reveal's shaded inner edge
      float decke = 1.0 - smoothstep(0.0, 0.035, abs(g - 0.04)); // the slab line
      if (ver) {
        float tiefe = fenster * (0.55 + 0.45 * smoothstep(0.8, 0.45, g)); // the niche: dark under the lintel, lighter down at the sill
        float zf = hash(vec2(floor(u / achse), floor(h / stock)) + zufall * 71.0);
        vec3 glas = mix(vec3(0.27, 0.3, 0.36), vec3(0.42, 0.45, 0.5), step(0.62, zf));
        if (fl) glas = mix(glas, vec3(1.0, 0.78, 0.42), step(0.72, zf) * tauK); // (warm lights behind the glass in the circle)
        if (fl) { vec3 gb = g > 0.55 ? mix(vec3(0.3, 0.32, 0.37), vec3(0.58, 0.61, 0.67), step(0.5, fract(g * 18.0))) : vec3(0.12, 0.13, 0.16); glas = mix(glas, gb, ko); } // (every window the same, its blind half closed)
        if (fl && u_daemm > 0.0 && fenster > 0.0) { // dusk: only chosen windows glow warm (the story lights its family's, fensterLicht)
          float im = 0.0, leute = 0.0, schim = 0.0, ein = 0.0, wid = hash(vec2(floor(u / achse), floor(h / stock)) + 17.0);
          for (int i = 0; i < 24; i++) {
            if (i >= u_flN) break;
            float kk = 1.0 - smoothstep(u_fl[i].z * 0.7, u_fl[i].z, distance(vL.xy, u_fl[i].xy));
            if (kk > im) { im = kk; leute = u_fl2[i].x; schim = u_fl2[i].y; ein = clamp((u_zeit - u_fl[i].w - wid * 9.0) / 2.5, 0.0, 1.0); } // (the windows go on one after the other)
          }
          float anW = step(0.25, hash(vec2(floor(u / achse), floor(h / stock)) + 5.0)), lit = im * anW * ein;
          emis = vec3(1.0, 0.6, 0.22) * 1.5 * lit * u_daemm * fein * (1.0 - 0.3 * laibung);
          if (leute > 0.5 && lit > 0.3) { // people at the window: dark outlines looking out, slowly fading in, swaying a little
            vec2 p = vec2((b - 0.24) / 0.52, (g - 0.3) / 0.5);
            float typ = floor(hash(vec2(wid * 91.0, 3.0)) * 4.0), sw = sin(u_zeit * 0.6 + wid * 40.0) * 0.025, bob = sin(u_zeit * 0.9 + wid * 17.0) * 0.012;
            vec2 hc = vec2(0.5 + sw + (typ == 2.0 ? 0.1 : 0.0), 0.6 + bob - (typ == 2.0 ? 0.1 : 0.0) + (typ == 3.0 ? 0.1 : 0.0)); // 2 leans forward, 3 is a child on tiptoes
            float hr = typ == 3.0 ? 0.1 : 0.14, kopf = 1.0 - smoothstep(hr - 0.025, hr, length(p - hc));
            float schulter = 1.0 - smoothstep(0.85, 1.0, length((p - vec2(hc.x - (typ == 2.0 ? 0.05 : 0.0), hc.y - hr - 0.1)) / vec2(typ == 3.0 ? 0.2 : 0.34, 0.24)));
            float tasse = typ == 1.0 ? max(step(abs(p.x - (hc.x + 0.3)) , 0.05) * step(abs(p.y - (hc.y - 0.22)), 0.07), step(abs(p.x - (hc.x + 0.2)), 0.1) * step(abs(p.y - (hc.y - 0.3)), 0.03)) : 0.0; // a cup held up
            float sil = max(max(kopf, schulter), tasse) * step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0);
            emis *= 1.0 - 0.96 * sil;
            emis += vec3(0.5, 0.3, 0.14) * schim * sil * 0.55 * (0.5 + 0.5 * sin(u_zeit * 1.1 + wid * 30.0)) * lit * u_daemm; // (a faint warm shimmer on them)
          }
        }
        c = mix(c, glas * (0.6 + 0.5 * tiefe), fenster * 0.9 * fein * eigen);
        c *= 1.0 - (laibung * 0.16) * fein * eigen;
        float bank = step(0.16, g) * step(g, 0.31) * step(0.16, b) * step(b, 0.84) * step(1.2, h) * oben; // snow on the sill, a little wider than the opening
        c = mix(c, schnee * 0.98, bank * 0.95 * fein * eigen);
        float sturz = step(0.8, g) * step(g, 0.9) * step(0.16, b) * step(b, 0.84) * step(1.2, h) * oben; // shade under the lintel and the slab above
        c *= 1.0 - (sturz * 0.1 + 0.16 * smoothstep(0.9, 1.0, g) * step(1.2, h)) * fein * eigen;
        c = mix(c, schnee * 0.97, decke * 0.55 * fein * step(1.2, h) * eigen); // snow along the slab
      } else {
        c = mix(c, c * vec3(0.7, 0.72, 0.76), fenster * 0.6 * fein * eigen); // (the windows: a darker, dull grey)
        c *= 1.0 - (laibung * 0.12 + decke * 0.05) * fein * eigen;
      }
    } else if (n.z < 0.95 && fein > 0.0 && dach > 0.5) {
      vec2 r = normalize(n.xy + 1e-5); // pitched roofs: the courses (a little stronger on look b and d)
      c *= 1.0 - (ver ? 0.09 : 0.05) * fein * (1.0 - tx * texMenge) * (1.0 - smoothstep(0.0, 0.08, abs(fract(dot(vL.xy, r) / 0.35 + vL.z / 0.35) - 0.5) - 0.42));
    }
    if (fl && ko > 0.0 && dach < 0.5) {
      float fuge = min(1.0, step(fract(u / 1.5), 0.035) + step(fract(h / 1.55), 0.045)); // the same plates on every wall
      c *= (1.0 - 0.3 * fuge * ko * fein) * (1.0 + 0.05 * (hash(vec2(floor(u / 0.9), 1.0)) - 0.5) * ko); // (strips of paper, fine seams)
      c = mix(c, mix(vec3(0.34, 0.2, 0.085), vec3(0.6, 0.4, 0.17), hash(floor(vec2(u, h) / 0.18))), rand * ko * 0.95); // the sticky brown edge
      c = mix(c, vec3(0.88, 0.8, 0.6), curl * ko * 0.9); // the curled lip
      float tuer = step(h, 2.7) * step(abs(fract(u / 12.0) - 0.5), 0.07) * step(0.5, fein) * (1.0 - peel); // the same door at the same distance
      c = mix(c, vec3(0.16, 0.17, 0.2), tuer * ko);
      float dh = 15.5 - h; // icicles under the eave
      if (dh > 0.0 && dh < 1.4) { float cell = floor(u / 0.45), len = 0.3 + hash(vec2(cell, 3.0)); if (dh < len && abs(fract(u / 0.45) - 0.5) < 0.17 * (1.0 - dh / len)) c = mix(c, mix(vec3(0.72, 0.5, 0.2), vec3(0.9, 0.72, 0.4), dh / len), 0.95 * ko); } // frozen glue: yellow-brown, a little see-through at the tip
    }
    if (fl && ko > 0.0) c += step(0.94, hash(floor(vL.xy / 0.07) + floor(vL.z / 0.07) * 5.0)) * (n.z > 0.5 ? 0.24 : 0.12) * ko * (1.0 - smoothstep(0.03, 0.1, fwidth(vL.x))); // hoar frost: fine bright crystals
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
  if (u_stil == 0 && u_look == 4) {
    // the model's clean edges: a fine light line where two faces meet (the normal jumps between neighbouring pixels), like a card model; it fades far away
    float kante = clamp(length(fwidth(n)) * 5.0, 0.0, 1.0) * (1.0 - smoothstep(60.0, 320.0, vTiefe));
    c = mix(c, mix(vec3(0.84, 0.9, 0.97), vec3(1.0, 1.0, 1.03), tauOut), kante * 0.9);
    // fresh snow glitters (in the circle only): single pixels flare up and go out
    vec2 gz = floor(vL.xy / 0.12) + floor(vL.z / 0.12) * 3.1;
    float funk = step(0.993, hash(gz + floor(u_zeit * 2.0 + hash(gz) * 7.0))) * smoothstep(0.45, 0.85, n.z) * tauOut;
    c += funk * 0.5;
  }
  vec3 licht = u_stil == 0 ? (u_look == 4 ? mix(vec3(0.74, 0.82, 0.95), vec3(0.62, 0.76, 1.0), tauOut) * (himmel * 0.9 + 0.1) * kontakt + mix(vec3(1.1, 0.86, 0.56), vec3(1.0, 0.97, 0.9), tauOut) * sonne * (0.85 + 0.2 * tauOut) // (the curse: lights yellowed like old paper, shadows cold grey-blue; no sepia in the circle) // (the curse: deep cool blue-grey shade, a clear sun)
                                    : vec3(0.9, 0.93, 1.0) * (himmel + 0.1) * kontakt + vec3(1.0, 0.97, 0.92) * sonne * 0.6) // (the shade a light cool grey, not dark)
                          : vec3(himmel * kontakt + sonne * 0.62);
  float d = length(u_auge - vL);
  farbe = vec4(dunst(c * licht * mix(1.0, 0.35, nacht(tauOut)) * dm() * wk(vL.xy), d) + emis, 1.0);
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
uniform int u_look;
uniform vec4 u_tau;
float tauV(vec2 xy) { return (u_tau.w > 0.0 && u_tau.z > 0.0) ? u_tau.w * (1.0 - smoothstep(u_tau.z * 0.6, u_tau.z, length(xy - u_tau.xy))) : 0.0; }
out vec3 vL; out vec3 vN; out vec4 vS; out float vUnten; out vec2 vStamm; out float vTiefe;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vStamm = (u_inLokal * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xy;
  vN = normalize((u_inLokal * modelMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);
  if (u_look == 4) { // the curse: every tree the same trimmed cube on the same trunk, on a lattice of 10 m
    float kalt = 1.0 - tauV(vStamm);
    vec2 sn = floor(vStamm / 10.0 + 0.5) * 10.0;
#ifdef STAMM
    vec2 sq = position.xy / max(max(abs(position.x), abs(position.y)), 1e-3); // (a square trunk)
    vec3 cube = vec3(sn + sq * 0.3, position.z * 3.4), nc = abs(position.x) >= abs(position.y) ? vec3(sign(position.x), 0.0, 0.0) : vec3(0.0, sign(position.y), 0.0);
#else
    vec3 ap = abs(position); float mx = max(ap.x, max(ap.y, ap.z)); vec3 cp = position / mx;
    vec3 cube = vec3(sn + cp.xy * 1.9, 5.3 + cp.z * 1.9), nc = vec3(ap.x >= mx - 1e-4 ? sign(position.x) : 0.0, ap.y >= mx - 1e-4 && ap.x < mx - 1e-4 ? sign(position.y) : 0.0, ap.z >= mx - 1e-4 && ap.x < mx - 1e-4 && ap.y < mx - 1e-4 ? sign(position.z) : 0.0);
#endif
    w = mix(w, modelMatrix * vec4(cube, 1.0), kalt);
    vN = normalize(mix(vN, nc, kalt));
  }
  vTiefe = -(viewMatrix * w).z;
  vL = (u_inLokal * w).xyz; vS = u_sonnenMat * w; vUnten = position.z;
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
  float tkB = u_look >= 3 ? tauen(vStamm) : 0.0, zur = dot(n, lv(tkB)), sonne = max(zur, 0.0) * (1.0 - nacht(tkB)) * schatten(vS) * (u_look == 4 ? mix(u_fest.w, 1.0, tkB) : 1.0), himmel = 0.55 + 0.25 * n.z;
  vec3 c = u_stil == 0 ? mix(vec3(0.58, 0.59, 0.6), vec3(0.97, 0.975, 0.985), smoothstep(-0.15, 0.45, n.z)) : u_stil == 1 ? vec3(0.74, 0.76, 0.72) : vec3(0.8, 0.9, 0.84); // (grey crowns, snow on top)
  if (leben(vStamm, 4.0) > 0.5) { // awake: a green crown, its light in a few steps (pixel-like)
    float stufen = floor((0.5 + 0.5 * dot(n, u_licht)) * 4.0) / 4.0;
    c = mix(vec3(0.22, 0.45, 0.2), vec3(0.5, 0.75, 0.32), stufen) * 1.15;
  }
  float tauB = u_look >= 3 ? tauen(vStamm) : 0.0; // (look d: the thawed trees take colour: a dull green crown, a brown trunk)
  if (u_look == 4) c = mix(vec3(0.33, 0.36, 0.41), vec3(0.72, 0.77, 0.84), smoothstep(0.7, 0.95, n.z)); // (the curse: a trimmed cube, frost on top)
  if (u_look == 4 && tauB > 0.0) c = mix(c, mix(vec3(0.8, 0.88, 1.0), vec3(1.02), smoothstep(0.1, 0.7, n.z)), tauB); // (a winter tree: snow on the crown)
  else if (tauB > 0.0) { float st = floor((0.5 + 0.5 * dot(n, u_licht)) * 4.0) / 4.0; c = mix(c, mix(vec3(0.2, 0.36, 0.17), vec3(0.46, 0.62, 0.3), st), tauB); }
#ifdef STAMM
  c = leben(vStamm, 4.0) > 0.5 ? vec3(0.36, 0.27, 0.2) : mix(u_look == 4 ? vec3(0.27, 0.3, 0.34) : vec3(0.4, 0.4, 0.41), vec3(0.34, 0.26, 0.19), tauB); // (a trunk: dark, so the small crown reads as a tree)
#endif
  float unten = mix(0.78, 1.0, smoothstep(-1.0, 0.2, vUnten)) * mix(0.75, 1.0, offen(vL.xy)); // the crown's underside in its own shade
  vec3 licht = vec3(0.9, 0.93, 1.0) * himmel * unten + vec3(1.0, 0.97, 0.92) * sonne * 0.62;
  farbe = vec4(dunst(c * licht * mix(1.0, 0.35, nacht(tkB)) * dm() * wk(vL.xy), length(u_auge - vL)), 1.0);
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
  vec3 c = weissGrund() * mix(1.0, 0.3, nacht(0.0)) * dm();
  float d = length(u_auge - vL);
  farbe = vec4(mix(dunst(c, d), dunstFarbe() * mix(1.0, 0.22, nacht(0.0)), smoothstep(min(u_weite * 1.7, 0.4 * u_rand.z), min(u_weite * 6.0, 0.9 * u_rand.z), d)), 1.0); // (all haze before its edge)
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
  vec3 c; float tauG = 0.0;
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
    // look c: the pixel ground's grain and slabs, grey; look d: inside the thawed circle the snow is gone, colour and pixels
    // (the ground's colours are the pixel ground's: warm slabs, dark wet asphalt, grass; a few patches of snow stay)
    float zelle = hash(floor(vL.xy / 0.25));
    float fuge = min(1.0, step(fract(vL.x / 0.6), 0.05) + step(fract(vL.y / 0.6), 0.05));
    if (u_look == 2 && !wasser) {
      if (strasse) c *= 0.95 + 0.07 * zelle;
      if (art > 1.5 && art < 2.5) c *= 1.0 - 0.07 * fuge - 0.03 * zelle;
      if (gruen) c *= 0.96 + 0.06 * zelle;
    }
    if (u_look == 4 && !wasser) { // the curse: dust, matt, not a sparkle, even; the streets a shade darker
      c = vec3(0.55, 0.58, 0.63);
      if (strasse) c = vec3(0.37, 0.4, 0.45);
      if (art > 1.5 && art < 2.5) c = vec3(0.5, 0.53, 0.58);
      if (art > 7.5) c = vec3(0.3, 0.32, 0.36);
      float fi = 1.0 - smoothstep(0.03, 0.12, fwidth(vL.x)); // (fine things only where the eye can still see them)
      float sp = art > 1.5 && art < 2.5 ? 0.6 : strasse ? 3.0 : 2.0; // a strict grid of plates with lines
      c *= 1.0 - 0.24 * min(1.0, step(fract(vL.x / sp), 0.06 / sp) + step(fract(vL.y / sp), 0.06 / sp)) * fi;
      float pf = smoothstep(0.7, 0.76, vn(vL.xy / 5.0 + 3.0)) * ((strasse || (art > 1.5 && art < 2.5)) ? 1.0 : 0.0); // frozen puddles: dark, glossy
      float fres = pow(1.0 - clamp(normalize(u_auge - vL).z, 0.0, 1.0), 3.0);
      c = mix(c, mix(vec3(0.18, 0.13, 0.08), vec3(0.72, 0.6, 0.42), fres), pf * 0.92); // (frozen glue)
      c += step(0.95, hash(floor(vL.xy / 0.09))) * 0.14 * (1.0 - pf) * fi; // hoar frost
    }
    tauG = u_look >= 3 && !wasser ? tauen(vL.xy) : 0.0;
    if (tauG > 0.0 && u_look == 4) { // the dust is blown off: fresh white snow that glitters, a little colour under it; the court stays a pale ice-blue
      vec3 f = vec3(1.1, 1.1, 1.13) * (0.97 + 0.05 * zelle);
      if (art > 0.5 && art < 1.5) f = mix(f, vec3(0.8, 0.84, 0.92), 0.4 + 0.2 * zelle);
      if (art > 1.5 && art < 2.5) f = mix(f, vec3(0.9, 0.84, 0.78), 0.5) * (1.0 - 0.06 * fuge);
      if (gruen) f = mix(vec3(0.84, 0.92, 1.0), vec3(0.93, 0.97, 1.0), step(0.5, zelle));
      vec2 gz = floor(vL.xy / 0.15);
      f += step(0.994, hash(gz + floor(u_zeit * 2.0 + hash(gz) * 9.0))) * 0.5;
      c = mix(c, f, step(hash(floor(vL.xy / 0.6) + 3.0), tauG * 1.6)); // (the dust crumbles away in chunks along the edge)
    } else if (tauG > 0.0) {
      vec3 f = vec3(0.52, 0.49, 0.46) * (0.94 + 0.1 * zelle);
      if (art > 0.5 && art < 1.5) f = vec3(0.35, 0.36, 0.39) * (0.9 + 0.2 * zelle);
      if (art > 1.5 && art < 2.5) f = vec3(0.64, 0.59, 0.53) * (1.0 - 0.1 * fuge) * (0.96 + 0.08 * zelle);
      if (gruen) f = mix(vec3(0.3, 0.46, 0.22), vec3(0.4, 0.58, 0.28), smoothstep(0.2, 0.8, zelle) * 0.7);
      f = mix(f, vec3(0.94, 0.95, 0.97), step(0.955, hash(floor(vL.xy / 0.5) + 5.0)) * 0.85); // patches of snow that stay
      c = mix(c, f, smoothstep(0.0, 0.6, tauG));
    }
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
  if (!wasser) c = mix(c, weissGrund(), hoch * (1.0 - 0.85 * tauG));
  // the awakened band: pixel grass and flowers on the land, warm stone on the streets
  if (leben(vL.xy, 1.6) > 0.5) {
    float k = hash(floor(vL.xy / 1.6) + 7.0);
    vec3 gras = k < 0.4 ? vec3(0.36, 0.62, 0.25) : k < 0.8 ? vec3(0.45, 0.7, 0.3) : k < 0.93 ? vec3(0.3, 0.52, 0.22) : k < 0.97 ? vec3(0.98, 0.84, 0.3) : vec3(0.95, 0.55, 0.62);
    c = strasse ? mix(vec3(0.45, 0.44, 0.43), vec3(0.52, 0.5, 0.47), step(0.5, k)) : gras;
  }
  // relief: a faint hill shade from the height's slope
  float sx = dFdx(h) / max(1e-3, length(dFdx(vL.xy))), sy = dFdy(h) / max(1e-3, length(dFdy(vL.xy)));
  c *= 1.0 + clamp((sx - sy) * 2.5, -0.06, 0.06);
  float sch = mix(1.0, mix(0.72, 1.0, schatten(vS)), (1.0 - nacht(tauG)) * clamp(lv(tauG).z * 4.0, 0.0, 1.0));
  sch *= mix(0.6, 1.0, pow(offen(vL.xy), 1.2)); // the open sky over the street, less in the canyons
  sch = mix(sch, 1.0, hoch); // (from high up no shade between the houses: it would lie as a dark square in the snow)
  float d = length(u_auge - vL);
  vec3 sepia = u_look == 4 ? mix(mix(vec3(0.84, 0.92, 1.06), vec3(1.16, 0.97, 0.74), smoothstep(0.65, 1.0, sch)), vec3(1.0), tauG) : vec3(1.0); // (lights yellowed, shadows cold)
  vec3 aus = dunst(c * sch * sepia * mix(1.0, 0.3, nacht(tauG)) * dm() * wk(vL.xy), d);
  float deckt = 1.0;
  if (u_rand.z > 0.0) { // (the far ground: no edge against the sky, it goes into the haze and then into the sky itself)
    float r = min(min(vUv.x, 1.0 - vUv.x) * u_rand.x, min(vUv.y, 1.0 - vUv.y) * u_rand.y);
    aus = mix(dunst(weissGrund() * mix(1.0, 0.3, nacht(0.0)), d), aus, smoothstep(0.3 * u_rand.z, u_rand.z, r)); // (into the snow plain's own white, EBENE_FS)
    deckt = smoothstep(0.0, 0.45 * u_rand.z, r);
  }
  farbe = vec4(aus, deckt);
}`;

/**
 * Die Architekturwelt aufbauen. `THREE`, `welt` (die Gruppe: Meter Ost, Nord, Hoch), `assets` (URL von assets/),
 * `licht` (die Uniforms der Häuser: u_licht, u_nacht, damit Tageszeit und Nacht stimmen), `viertel` [w, s, e, n] in
 * Metern um den Platz, `utm0` [E0, N0]. Gibt { stil (lesen und setzen: 'a' | 'b' | 'c'), takt(kamera), geladen, info() }.
 */
export async function starteStadt3({ THREE, welt, assets, licht, viertel, utm0, stil = 'a', saum = 0, fenster = null, autos = [], look: lookGegeben = null }) {
  const ordner = new URL('welt/stadt/', assets);
  const liste = await (await fetch(new URL('stadt.json', ordner))).json();
  const inLokal = new THREE.Matrix4(), auge = new THREE.Vector3();
  const look = lookGegeben && Object.hasOwn(LOOKS, lookGegeben) ? lookGegeben : lookAusAdresse(); // (a, b, c, d: look3.js)
  setzeAktivenLook(look);
  // the curse: no flakes of snow (#weatherFx hidden): its weather is paper, drawn by sturm3.js
  if (look === 'fluch') { const fx = globalThis.document?.getElementById('weatherFx'); if (fx) fx.style.display = 'none'; }
  const grauTex = new THREE.DataTexture(new Uint8Array([150, 150, 154, 255]), 1, 1); grauTex.needsUpdate = true;
  const u = {
    u_stil: { value: STILE[stil] ?? 0 }, u_licht: licht.u_licht, u_nacht: licht.u_nacht, u_auge: { value: auge },
    u_dunst: { value: DUNST.map((c) => new THREE.Vector3(...c)) }, u_weite: { value: liste.radius_m * 1.35 }, u_inLokal: { value: inLokal },
    u_schatten: { value: null }, u_schattenAn: { value: 0 }, u_sonnenMat: { value: new THREE.Matrix4() },
    u_ao: { value: null }, u_aoMat: { value: new THREE.Matrix4() }, u_aoAn: { value: 0 }, u_fein: { value: 1 },
    u_viertelR: { value: new THREE.Vector4(...viertel) }, u_saum: { value: saum }, u_zeit: { value: 0 },
    u_fenster: fenster ?? { value: new THREE.Vector4(0, 0, 0, 0) }, // (the window round the figure, shared with the quarter's houses: fenster3.js)
    u_daemm: { value: 0 }, u_fl: { value: Array.from({ length: MAX_FENSTERLICHT }, () => new THREE.Vector4()) }, u_fl2: { value: Array.from({ length: MAX_FENSTERLICHT }, () => new THREE.Vector4()) }, u_flN: { value: 0 },
    u_fest: { value: new THREE.Vector4(0, 0, 1, 1) }, u_wolke: { value: new THREE.Vector4(0, 0, 0, 0) },
    u_look: { value: LOOKS[look] }, u_tau: { value: new THREE.Vector4(0, 0, 0, 0) }, u_kit: { value: grauTex }, u_dach: { value: grauTex },
  };
  // the kits' pictures for look c and d (the sheets of assets/welt/haeuser: four façades side by side, the roof tiles)
  const ladeBild = (datei) => new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = new URL(datei, new URL('welt/haeuser/', assets)).href; });
  const kitFertig = LOOKS[look] >= 2 ? Promise.all(['klinker-a.png', 'schlicht.png', 'stuck.png', 'jugendstil.png', 'ziegel.png'].map(ladeBild)).then(([k0, k1, k2, k3, ziegel]) => {
    const leinwand = Object.assign(document.createElement('canvas'), { width: 640, height: 160 }), g = leinwand.getContext('2d');
    [k0, k1, k2, k3].forEach((b, i) => g.drawImage(b, i * 160, 0, 160, 160));
    const rein = (t, wiederholt) => { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; if (wiederholt) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
    u.u_kit.value = rein(new THREE.CanvasTexture(leinwand), false); u.u_dach.value = rein(new THREE.Texture(ziegel), true);
  }).catch((e) => console.warn('Bausätze der Fassaden nicht geladen:', e)) : Promise.resolve();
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
  // look d: the cars under snow and the things of the street, over the white quarter (strassenzeug3.js)
  const staublicht = look === 'fluch' ? baueStaublicht3({ THREE, gruppe: viertelGruppe }) : null;
  const lichter = fensterLichter();
  let wolkeFest = null; // (null: the clouds come and go by themselves; a number 0 … 1 holds them there)
  let slZeit = performance.now();
  const zeug = look === 'd' || look === 'fluch' ? baueStrassenzeug3({ THREE, gruppe: viertelGruppe, u, grund: grundBild, grundLage: { west: gw, sued: gs, seite: s }, look, autos, viertel }) : null;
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
  const geladen = Promise.all(liste.kacheln.map((k) => ladeKachel(k))).then(() => baeumeFertig).then(() => viertelFertig).then(() => kitFertig);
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
  const festeRichtung = new THREE.Vector3(...festeSonne()), wechsel = new URLSearchParams(globalThis.location?.search ?? '').get('licht') === 'wechsel'; // (?licht=wechsel: the sun wanders slowly, to compare)
  const lichtWelt = new THREE.Vector3(), mitteWelt = new THREE.Vector3();
  // the curse: the shadow map follows the fixed sun, and is drawn with the same bending of houses and trees as the picture (flat roofs, cubes)
  const tiefeFuer = new Map();
  if (look === 'fluch') {
    const tm = (vs, defines) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(1.0); }', uniforms: u, side: THREE.DoubleSide, defines });
    tiefeFuer.set(material, tm(HAUS_VS)); tiefeFuer.set(baumMaterial, tm(BAUM_VS)); tiefeFuer.set(stammMaterial, tm(BAUM_VS, { STAMM: 1 }));
  }
  const tiefeVon = (m) => tiefeFuer.get(m.userData.mat) ?? tiefe;
  function schattenNeu(renderer) {
    const l = look === 'fluch' ? festeRichtung : u.u_licht.value;
    if (look !== 'fluch' && (u.u_nacht.value > 0.9 || l.z < 0.03)) { u.u_schattenAn.value = 0; return; }
    if (u.u_schattenAn.value && l.angleTo(sonneZuletzt) < 0.009) return; // (half a degree)
    sonneZuletzt.copy(l);
    welt.updateMatrixWorld();
    mitteWelt.set(0, 0, 0).applyMatrix4(welt.matrixWorld);
    lichtWelt.copy(l).transformDirection(welt.matrixWorld);
    sonnenKam.position.copy(mitteWelt).addScaledVector(lichtWelt, s * 1.4); sonnenKam.lookAt(mitteWelt); sonnenKam.updateMatrixWorld();
    u.u_sonnenMat.value.multiplyMatrices(bias, sonnenKam.projectionMatrix).multiply(sonnenKam.matrixWorldInverse);
    const vorher = renderer.getRenderTarget(), sichtbar = grund.visible, fernSichtbar = fernGruppe.visible;
    // (the far city is out of this map anyway, and its materials read the very texture drawn into here: a feedback loop)
    grund.visible = false; fernGruppe.visible = false;
    const funkenSichtbar = gruppe.children.filter((m) => m.isPoints).map((m) => ((m.visible = false), m));
    for (const m of gruppe.children) if (m !== grund && !m.isPoints && !m.isGroup) m.material = tiefeVon(m);
    for (const m of viertelGruppe.children) m.material = tiefeVon(m);
    u.u_schatten.value = leer; // (meshes inside the sub-groups keep their own shaders, which sample the map: while it is the target, bind a stand-in, or WebGL reports a feedback loop)
    renderer.setRenderTarget(ziel); renderer.clear(); renderer.render(gruppe, sonnenKam); renderer.setRenderTarget(vorher);
    u.u_schatten.value = ziel.depthTexture;
    for (const m of gruppe.children) if (m !== grund && !m.isPoints && !m.isGroup) m.material = m.userData.mat;
    for (const m of viertelGruppe.children) m.material = m.userData.mat;
    for (const m of funkenSichtbar) m.visible = true;
    grund.visible = sichtbar; fernGruppe.visible = fernSichtbar; u.u_schattenAn.value = 1; schattenZahl++;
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
  let tauFest = false, tauZeit = null, tauJetzt = performance.now();
  const tauZiel = new THREE.Vector4(0, 0, 0, 0);
  if (festeStufe !== null) geladen.then(() => stufeSetzen(Number(festeStufe))); // (?stufe=0…3: fixed, for measuring)
  return {
    gruppe, geladen,
    /** Akt 0: the quarter white too (its own model shown, the ground over it, no life), and back. Recomputes the shading. */
    viertelWeiss(ja) {
      viertelGruppe.visible = ja; if (ja && (look === 'd' || (look === 'fluch' && new URLSearchParams(globalThis.location?.search ?? '').has('kreis'))) && !tauFest) this.tauen(look === 'fluch' ? { ...TAU_BLATT, radius: 50 } : TAU_BLATT); grund.material.uniforms.u_viertel.value.set(...(ja ? [0, 0, 0, 0] : viertel));
      u.u_saum.value = ja ? 0 : saum; aoFertig = false; u.u_schattenAn.value = 0;
      for (const m of gruppe.children) if (m.isPoints) m.visible = !ja;
    },
    /** The look (look3.js): 'a' … 'd'. */
    look,
    /** Look d: the street things ({ plaetze, info() }, strassenzeug3.js), or null. */
    zeug,
    /**
     * The thawed circle (look d only; the story calls it when the Boni's heart thaws): `x`, `y` (local m, east/north), `radius` (m),
     * `staerke` (0 … 1, default 1), `dauer` (s, optional: grows or shrinks over that time). `radius` 0 takes it away again.
     */
    tauen(kreis, { dauer = 0 } = {}) {
      if (look !== 'd' && look !== 'fluch') return;
      tauFest = true; const k = tauKreis(kreis);
      tauZiel.set(k.x, k.y, k.radius, k.staerke);
      if (dauer > 0) { tauZeit = { rest: dauer, von: u.u_tau.value.clone(), dauer }; if (u.u_tau.value.z === 0 && k.radius > 0) u.u_tau.value.set(k.x, k.y, k.radius, 0); }
      else { tauZeit = null; u.u_tau.value.copy(tauZiel); }
    },
    /**
     * The curse's dusk (look fluch only): 0 day … 1 dusk. The dust swallows the light: houses, ground, trees and haze grow dark, the sun,
     * beams and drifts dim; only windows chosen with `fensterLicht` glow warm. (The sky belongs to the weather: umwelt, hour.)
     */
    daemmerung(w) { const v = Math.min(1, Math.max(0, Number.isFinite(w) ? w : 0)); u.u_daemm.value = look === 'fluch' ? v : 0; staublicht?.daemmerung(v); },
    get daemmerungWert() { return u.u_daemm.value; },
    /** Cloud shadows (look fluch): `wolken(1)` holds them over the city, `wolken(0)` none, `wolken(null)` back to their own coming and going. */
    wolken(w) { wolkeFest = w == null || !Number.isFinite(w) ? null : Math.min(1, Math.max(0, w)); },
    /**
     * Light a house's windows warm at dusk (look fluch): `ort` = { x, y } or [x, y] in local metres east/north (the house's middle), `an`
     * true/false, `mehr` = a radius (m) or { radius (default 14), leute: true (dark outlines of people look out of the lit windows), schimmer: 0 … 1
     * (a faint warm shimmer on them) }. Up to 24 houses at once; their windows go on one after the other (over about 9 s). The story calls it
     * for the windows of the family's own home (and, with `leute`, for the curious neighbours).
     */
    fensterLicht(ort, an = true, mehr = 14) {
      if (look !== 'fluch') return 0;
      const o = typeof mehr === 'number' ? { radius: mehr } : mehr ?? {};
      const n = lichter.setze(ort, an, o.radius ?? 14, { leute: !!o.leute, schimmer: o.schimmer ?? 0, t0: u.u_zeit.value });
      const alle = lichter.eintraege();
      u.u_flN.value = alle.length; alle.forEach((e, i) => { u.u_fl.value[i].set(e.x, e.y, e.radius, e.t0); u.u_fl2.value[i].set(e.leute ? 1 : 0, e.schimmer, 0, 0); });
      return n;
    },
    /** The circle as it is now: { x, y, radius, staerke }. */
    get tau() { const t = u.u_tau.value; return { x: t.x, y: t.y, radius: t.z, staerke: t.w }; },
    get stil() { return Object.keys(STILE)[u.u_stil.value]; },
    set stil(x) { if (x in STILE) u.u_stil.value = STILE[x]; },
    /** Each frame: where the camera is (local metres), and the way back from the scene into local metres. */
    takt(kamera, renderer) {
      u.u_zeit.value = performance.now() / 1000;
      if (look === 'fluch') { // time stands still: a fixed low sun, now and then a faint flicker; cloud shadows now and then
        const ts = u.u_zeit.value;
        festeRichtung.set(...festeSonne(ts, wechsel)); u.u_fest.value.set(festeRichtung.x, festeRichtung.y, festeRichtung.z, sonnenFlackern(ts));
        u.u_wolke.value.set(ts * 0.012, ts * 0.004, wolkeFest ?? wolkenTor(ts), 0);
      }
      if (tauZeit) { // the circle grows or melts over its time
        const dt = Math.min(0.1, (performance.now() - tauJetzt) / 1000); tauZeit.rest -= dt;
        const w = Math.min(1, 1 - Math.max(0, tauZeit.rest) / tauZeit.dauer), e = w * w * (3 - 2 * w);
        u.u_tau.value.set(...tauZiel.toArray().map((z, i) => tauZeit.von.getComponent(i) + (z - tauZeit.von.getComponent(i)) * e));
        if (tauZeit.rest <= 0) tauZeit = null;
      }
      tauJetzt = performance.now();
      if (renderer) { if (!aoFertig) aoRechnen(renderer); schattenNeu(renderer); }
      if (festeStufe === null) stufeTakt();
      welt.updateMatrixWorld(); inLokal.copy(welt.matrixWorld).invert();
      kamera.getWorldPosition(auge); auge.applyMatrix4(inLokal);
      ganzTakt(); zeug?.takt(auge, viertelGruppe.visible, kamera, inLokal); { const jetztSl = performance.now(), dtSl = Math.min(0.1, (jetztSl - slZeit) / 1000); slZeit = jetztSl; staublicht?.takt(kamera, inLokal, viertelGruppe.visible, dtSl, (x, y) => wolkenMaske(x, y, u.u_wolke.value.x, u.u_wolke.value.y, u.u_wolke.value.z) * 0.55 / 0.55); }
    },
    /** The far city for the flight: load it (once), show it or not; how far the haze lets one see (m; null: as the quality step says). */
    fernLaden,
    set fern(ja) { fernGruppe.visible = !!ja; },
    get fern() { return fernGruppe.visible; },
    set sichtweite(m) { weiteFest = m; u.u_weite.value = m ?? liste.radius_m * (stufe < 2 ? 1.35 : 0.8); },
    info: () => ({ look, strassenzeug: zeug?.info() ?? null, gebaeude: liste.gebaeude, dreiecke, kacheln: liste.kacheln.length, fern: fernGruppe.children.length, ganz: { geladen: [...ganzKacheln.values()].filter(Boolean).length, sichtbar: [...ganzKacheln.values()].filter((m) => m?.visible).length, von: ganz?.kacheln.length ?? 0 }, stil: Object.keys(STILE)[u.u_stil.value], schatten: schattenZahl, stufe, ao: aoFertig }),
    quellen: [liste.quelle, liste.grund.quelle, ...(liste.ganz?.quelle ? [liste.ganz.quelle] : [])],
  };
}
