// Licht und Wetter für die Three.js-Probe (welt-three.html), Schritt 4a von docs/UMZUG-THREE.md. Das Wetter selbst
// (live, gewählt oder von früher; Regen und Schnee über allem; die Figuren des Spiels im selben Licht) ist der
// gemeinsame Wetterlauf der Welt (src/intro/environment.js, wetterLauf), die Bedienung das gemeinsame Wetterfeld
// (weatherPanel). Hier steht nur, was Three.js daraus macht:
//   - die Farbstimmung als ein Durchgang über das fertige Bild, wie der Farbfilter der Welt
//   - die Farbe des Himmels nach Tag, Nacht und Wolken
//   - das Licht der Häuser (Sonne, Fenster in der Nacht)
// Oben rein rechnend (tests/umwelt3.test.mjs), unten die Seite.
import { lookAusAdresse } from './look3.js';
import { wetterLauf, weatherPanel, LEUCHT_FARBE, FERNSEH_FARBE } from '../intro/environment.js';

const mix = (a, b, t) => a + (b - a) * t;

/** Die Farben des Himmels (0 … 1): klarer Tag, grauer Tag, Nacht; dazu der Dunst, wenn die Google-Kacheln an sind. */
export const HIMMEL3 = { blau: [0.663, 0.784, 0.886], grau: [0.72, 0.75, 0.78], nacht: [0.03, 0.04, 0.08], dunst: [0.8, 0.84, 0.86], fluch: [0.64, 0.615, 0.565] };
/** Wie grau der Himmel bei welchem Wetter ist (wie in der Welt: HIMMEL.grau). */
export const GRAU = { clouds: 1, rain: 1, fog: 1, snow: 0.9, partly: 0.3 };

/** Die Farbe des Himmels für die Bildwerte `v` (environment.js visuals) und ein Wetter; `dunstig`: Google-Kacheln an. */
export function himmelFarbe(v, look, dunstig = false) {
  if (lookAusAdresse() === 'fluch') return HIMMEL3.fluch.map((c, i) => mix(HIMMEL3.nacht[i], c, v.day)); // (the curse: dull grey-beige, like old paper)
  const tag = dunstig ? HIMMEL3.dunst : HIMMEL3.blau.map((c, i) => mix(c, HIMMEL3.grau[i], GRAU[look] ?? 0));
  return tag.map((c, i) => mix(HIMMEL3.nacht[i], c, v.day));
}

/** Das Licht der Häuser aus den Bildwerten, wie in der Welt (welt.js, LICHT): Sonnenrichtung und -höhe, Stärke, Nacht in Achteln. */
export function hausLicht(v) {
  return {
    azimut: v.sun.az, hoehe: Math.max(v.sun.alt, 8), staerke: Math.min(1, v.sunlit * 1.2),
    nacht: Math.round(Math.min(1, Math.max(0, (0.55 - v.day) / 0.45)) * 8) / 8,
    tag: Math.floor(v.season?.tag ?? 0) % 97,
  };
}

/** Die Werte des Farbfilters aus den Bildwerten (wie environment.js, createEnvironment, anwenden). */
export function filterWerte(v) {
  return { exposure: v.exposure, tint: v.tint, sat: v.sat, fog: v.fog, fogColor: v.fogColor, vignette: v.vignette, leucht: Math.min(1, Math.max(0, (0.6 - v.day) / 0.4)) };
}

/** The street lamps at night: how far a pool of light reaches (m), how far away lamps still light (m), where the lantern sits (share of the pole). */
export const LAMPEN3 = { weite: 7, sicht: 170, kopf: 0.86 };

/**
 * The pools of light for the colour grade, from the lamps as the camera sees them: `lampen` [{ ndc: [x, y], abstand, ort }]
 * (abstand: metres from the eye, or for a straight-down camera from the point it looks at; ort: [x, z] of its foot in
 * the scene; weite: the pool's reach in metres, LAMPEN3.weite if not given; vorn: a car's headlights, which come before
 * the street lamps, as in the world: they move, the eye follows them). Perspective: `brennPx` = picture height / 2 /
 * tan(fov / 2); straight down: `pxJeM`. Returns up to eight [x, y, reach, strength, ortX, ortZ, weite]: on the screen
 * (for the streak on wet ground) and on the ground (for the pool).
 */
export function lichtFlecken(lampen, { nacht, hoehePx, brennPx = 0, pxJeM = 0, ortho = false }) {
  if (!(nacht > 0.3)) return [];
  const staerke = Math.min(1, (nacht - 0.3) / 0.4), aus = [];
  for (const l of [...lampen].filter((x) => x.abstand < LAMPEN3.sicht).sort((a, b) => !!b.vorn - !!a.vorn || a.abstand - b.abstand)) {
    if (aus.length === 8) break;
    const [x, y] = l.ndc;
    if (x < -1.6 || x > 1.6 || y < -2 || y > 1.6) continue; // (a pool reaches a little beyond its lamp: a lamp just outside still lights the edge)
    const weite = l.weite ?? LAMPEN3.weite, reichweite = ortho ? (weite * pxJeM) / hoehePx : (weite * brennPx) / Math.max(1, l.abstand) / hoehePx;
    aus.push([(x + 1) / 2, (y + 1) / 2, reichweite, staerke * Math.min(1, (LAMPEN3.sicht - l.abstand) / 60), l.ort?.[0] ?? 0, l.ort?.[1] ?? 0, weite]);
  }
  return aus;
}

const FS = `
  uniform sampler2D tBild; uniform sampler2D tTiefe; uniform mat4 u_bildZuWelt; varying vec2 vUv;
  uniform float u_exposure; uniform vec3 u_tint; uniform float u_sat; uniform float u_fog; uniform vec3 u_fogColor; uniform float u_vignette; uniform float u_leucht;
  // pools of light at night (street lamps), as in the world's grade (environment.js): where on the screen (0 … 1, from
  // the bottom left), how far they reach (in screen heights), how strong; u_lichtform: the picture's width by height,
  // and how flat a circle on the ground looks from this camera; on wet ground a lamp's light runs towards the viewer
  // u_lampen: the same lamps on the ground (scene x, z; reach in metres; strength): a pool lies where the picture shows
  // the ground (its place from the depth), measured in metres, so a lamp behind a house does not light its roof
  uniform vec4 u_licht[8]; uniform vec4 u_lampen[8]; uniform vec2 u_lichtform; uniform float u_nass;
  float pfuetze(vec4 l, vec3 p) { if (l.w <= 0.0) return 0.0; return l.w * (1.0 - smoothstep(0.2, 1.0, length(p.xz - l.xy) / l.z)); }
  float streifen(vec4 l) { if (l.w <= 0.0 || u_nass <= 0.0) return 0.0; vec2 q = (vUv - l.xy) * vec2(u_lichtform.x, 1.0); if (q.y > 0.0) return 0.0;
    return l.w * u_nass * 0.6 * (1.0 - smoothstep(0.3, 1.0, abs(q.x) / (l.z * 0.2))) * (1.0 - smoothstep(0.05, 1.0, -q.y / (l.z * 2.4))); }
  void main() {
    vec4 c = texture2D(tBild, vUv);
    vec3 col = c.rgb * u_exposure * u_tint;
    // what shines by itself (lit windows, televisions) is drawn in its key colours: it stays bright in the night
    float leucht = u_leucht * (1.0 - smoothstep(0.02, 0.07, min(distance(c.rgb, vec3(${LEUCHT_FARBE.join(', ')})), distance(c.rgb, vec3(${FERNSEH_FARBE.join(', ')})))));
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l), col, u_sat);
    col = mix(col, u_fogColor, u_fog);
    vec2 d = vUv - 0.5;
    col *= 1.0 - u_vignette * dot(d, d) * 2.2;
    col = mix(col, c.rgb, leucht);
    // under a lamp the world keeps its own colours, warmed: in steps with a grain, as a pixel picture would shade it
    float schein = 0.0;
    if (u_lampen[0].w > 0.0) {
      float tiefe = texture2D(tTiefe, vUv).r;
      vec2 ndc = vUv * 2.0 - 1.0;
      vec3 p; bool boden = true;
      if (tiefe < 1.0) { vec4 w = u_bildZuWelt * vec4(ndc, tiefe * 2.0 - 1.0, 1.0); p = w.xyz / w.w; }
      else {
        // the drawn grounds write no depth (they are drawn first, boden3.js): where nothing did, the eye looks at the
        // ground plane, so the place is where its ray meets height 0 (none above the horizon)
        vec4 a = u_bildZuWelt * vec4(ndc, -1.0, 1.0), b = u_bildZuWelt * vec4(ndc, 1.0, 1.0);
        a /= a.w; b /= b.w;
        float k = a.y / (a.y - b.y);
        boden = k > 0.0 && k < 1.0;
        p = mix(a.xyz, b.xyz, k);
      }
      if (boden && p.y < 1.2) for (int i = 0; i < 8; i++) schein = max(schein, max(pfuetze(u_lampen[i], p), streifen(u_licht[i]))); // only the ground takes the light
    }
    if (schein > 0.0) {
      float korn = fract(sin(dot(floor(gl_FragCoord.xy / 3.0), vec2(12.9898, 78.233))) * 43758.5453);
      schein = min(1.0, floor(schein * 5.0 + korn) / 5.0);
      col = mix(col, max(col, c.rgb * vec3(1.1, 0.95, 0.72)), schein * (1.0 - leucht));
    }
    gl_FragColor = vec4(col, 1.0);
  }`;

// ------------------------------------------------------------------ the page (browser)

/**
 * Licht und Wetter an die Probe hängen. `haeuser`: haeuser3 (licht()); `himmelSetzen(farbe)`: die Probe färbt ihren
 * Himmel; `beiWetter(stand)`: alles Weitere (Boden, Spielfläche, Schatten der Figuren), mit dem Stand des Wetterlaufs.
 * Gibt { zeichne(scene, kamera), umwelt, dunstig(ja) }; `umwelt` hat state, air, set(p), surfaceLabel wie in der Welt.
 */
export function starteUmwelt3({ THREE, renderer, haeuser, himmelSetzen = () => {}, beiWetter = () => {} }) {
  const ziel = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1) }); // the depth: where the lamps' pools may lie
  ziel.texture.colorSpace = THREE.NoColorSpace;
  const uniforms = {
    tBild: { value: ziel.texture }, tTiefe: { value: ziel.depthTexture }, u_bildZuWelt: { value: new THREE.Matrix4() }, u_exposure: { value: 1 }, u_tint: { value: new THREE.Vector3(1, 1, 1) }, u_sat: { value: 1 },
    u_fog: { value: 0 }, u_fogColor: { value: new THREE.Vector3(0.8, 0.8, 0.8) }, u_vignette: { value: 0.12 }, u_leucht: { value: 0 },
    u_licht: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, u_lampen: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, u_lichtform: { value: new THREE.Vector2(1.6, 0.5) }, u_nass: { value: 0 },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FS, depthTest: false, depthWrite: false }));
  const bildSzene = new THREE.Scene(); bildSzene.add(quad);
  const bildKamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const groesse = new THREE.Vector2();
  let letzte = null, dunst = false, f = null, roh = 0; // f: the grade the weather asks for; roh: how far it gives way to the plain picture (the approach)
  // the grade's uniforms from the weather's values, eased towards the plain picture by `roh` (1: the satellite's own colours)
  const stelle = () => {
    if (!f) return;
    const m = (a, b) => a + (b - a) * roh;
    uniforms.u_exposure.value = m(f.exposure, 1); uniforms.u_tint.value.set(...f.tint.map((t) => m(t, 1))); uniforms.u_sat.value = m(f.sat, 1);
    uniforms.u_fog.value = m(f.fog, 0); uniforms.u_fogColor.value.set(...f.fogColor); uniforms.u_vignette.value = m(f.vignette, 0); uniforms.u_leucht.value = m(f.leucht, 0);
  };
  const himmel = () => { if (letzte) himmelSetzen(himmelFarbe(letzte.v, letzte.look, dunst)); };
  const lauf = wetterLauf({
    anwenden(look, date, amt, v) {
      f = filterWerte(v); stelle();
      uniforms.u_nass.value = v.wet;
      haeuser?.licht(hausLicht(v));
      letzte = { v, look }; himmel();
    },
    onChange: (stand) => beiWetter(stand),
  });
  const umwelt = { surfaceLabel: '', get state() { return lauf.state; }, get air() { return lauf.air; }, set: (p) => lauf.set(p) };
  weatherPanel(umwelt);
  return {
    umwelt,
    /** How far the grade gives way to the plain picture (0 … 1): from space the satellite's own colours, as in the world (umwelt.roh). */
    roh(k) { if (k !== roh) { roh = k; stelle(); } },
    /** Draw a picture: the scene into a picture of the screen's size, then once over the screen through the colour grade. */
    zeichne(scene, kamera) {
      renderer.getDrawingBufferSize(groesse);
      if (ziel.width !== groesse.x || ziel.height !== groesse.y) ziel.setSize(groesse.x, groesse.y);
      renderer.setRenderTarget(ziel); renderer.render(scene, kamera);
      uniforms.u_bildZuWelt.value.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse).invert();
      renderer.setRenderTarget(null); renderer.render(bildSzene, bildKamera);
    },
    /**
     * Pools of light on the screen for this picture (street lamps at night): up to eight [x, y, reach, strength], x and y
     * 0 … 1 from the bottom left, reach in screen heights. `seiten`: width by height; `flach`: how flat a circle on the
     * ground looks from the camera (1 from straight above). As the world's environment.lichter.
     */
    lichter(liste, seiten = 1.6, flach = 0.5) {
      uniforms.u_lichtform.value.set(seiten, Math.max(0.2, flach));
      uniforms.u_licht.value.forEach((v, i) => { const l = liste[i]; v.set(l?.[0] ?? 0, l?.[1] ?? 0, l?.[2] ?? 1, l?.[3] ?? 0); });
      uniforms.u_lampen.value.forEach((v, i) => { const l = liste[i]; v.set(l?.[4] ?? 0, l?.[5] ?? 0, l?.[6] ?? LAMPEN3.weite, l?.[3] ?? 0); });
    },
    /** The Google tiles are on: the sky becomes their haze. */
    dunstig(ja) { dunst = ja; himmel(); },
  };
}
