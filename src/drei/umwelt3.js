// Licht und Wetter für die Three.js-Probe (welt-three.html), Schritt 4a von docs/UMZUG-THREE.md. Das Wetter selbst
// (live, gewählt oder von früher; Regen und Schnee über allem; die Figuren des Spiels im selben Licht) ist der
// gemeinsame Wetterlauf der Welt (src/intro/environment.js, wetterLauf), die Bedienung das gemeinsame Wetterfeld
// (weatherPanel). Hier steht nur, was Three.js daraus macht:
//   - die Farbstimmung als ein Durchgang über das fertige Bild, wie der Farbfilter der Welt
//   - die Farbe des Himmels nach Tag, Nacht und Wolken
//   - das Licht der Häuser (Sonne, Fenster in der Nacht)
// Oben rein rechnend (tests/umwelt3.test.mjs), unten die Seite.
import { wetterLauf, weatherPanel, LEUCHT_FARBE, FERNSEH_FARBE } from '../intro/environment.js';

const mix = (a, b, t) => a + (b - a) * t;

/** Die Farben des Himmels (0 … 1): klarer Tag, grauer Tag, Nacht; dazu der Dunst, wenn die Google-Kacheln an sind. */
export const HIMMEL3 = { blau: [0.663, 0.784, 0.886], grau: [0.72, 0.75, 0.78], nacht: [0.03, 0.04, 0.08], dunst: [0.8, 0.84, 0.86] };
/** Wie grau der Himmel bei welchem Wetter ist (wie in der Welt: HIMMEL.grau). */
export const GRAU = { clouds: 1, rain: 1, fog: 1, snow: 0.9, partly: 0.3 };

/** Die Farbe des Himmels für die Bildwerte `v` (environment.js visuals) und ein Wetter; `dunstig`: Google-Kacheln an. */
export function himmelFarbe(v, look, dunstig = false) {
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

const FS = `
  uniform sampler2D tBild; varying vec2 vUv;
  uniform float u_exposure; uniform vec3 u_tint; uniform float u_sat; uniform float u_fog; uniform vec3 u_fogColor; uniform float u_vignette; uniform float u_leucht;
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
    gl_FragColor = vec4(col, 1.0);
  }`;

// ------------------------------------------------------------------ the page (browser)

/**
 * Licht und Wetter an die Probe hängen. `haeuser`: haeuser3 (licht()); `himmelSetzen(farbe)`: die Probe färbt ihren
 * Himmel; `beiWetter(stand)`: alles Weitere (Boden, Spielfläche, Schatten der Figuren), mit dem Stand des Wetterlaufs.
 * Gibt { zeichne(scene, kamera), umwelt, dunstig(ja) }; `umwelt` hat state, air, set(p), surfaceLabel wie in der Welt.
 */
export function starteUmwelt3({ THREE, renderer, haeuser, himmelSetzen = () => {}, beiWetter = () => {} }) {
  const ziel = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  ziel.texture.colorSpace = THREE.NoColorSpace;
  const uniforms = {
    tBild: { value: ziel.texture }, u_exposure: { value: 1 }, u_tint: { value: new THREE.Vector3(1, 1, 1) }, u_sat: { value: 1 },
    u_fog: { value: 0 }, u_fogColor: { value: new THREE.Vector3(0.8, 0.8, 0.8) }, u_vignette: { value: 0.12 }, u_leucht: { value: 0 },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FS, depthTest: false, depthWrite: false }));
  const bildSzene = new THREE.Scene(); bildSzene.add(quad);
  const bildKamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const groesse = new THREE.Vector2();
  let letzte = null, dunst = false;
  const himmel = () => { if (letzte) himmelSetzen(himmelFarbe(letzte.v, letzte.look, dunst)); };
  const lauf = wetterLauf({
    anwenden(look, date, amt, v) {
      const f = filterWerte(v);
      uniforms.u_exposure.value = f.exposure; uniforms.u_tint.value.set(...f.tint); uniforms.u_sat.value = f.sat;
      uniforms.u_fog.value = f.fog; uniforms.u_fogColor.value.set(...f.fogColor); uniforms.u_vignette.value = f.vignette; uniforms.u_leucht.value = f.leucht;
      haeuser?.licht(hausLicht(v));
      letzte = { v, look }; himmel();
    },
    onChange: (stand) => beiWetter(stand),
  });
  const umwelt = { surfaceLabel: '', get state() { return lauf.state; }, get air() { return lauf.air; }, set: (p) => lauf.set(p) };
  weatherPanel(umwelt);
  return {
    umwelt,
    /** Draw a picture: the scene into a picture of the screen's size, then once over the screen through the colour grade. */
    zeichne(scene, kamera) {
      renderer.getDrawingBufferSize(groesse);
      if (ziel.width !== groesse.x || ziel.height !== groesse.y) ziel.setSize(groesse.x, groesse.y);
      renderer.setRenderTarget(ziel); renderer.render(scene, kamera);
      renderer.setRenderTarget(null); renderer.render(bildSzene, bildKamera);
    },
    /** The Google tiles are on: the sky becomes their haze. */
    dunstig(ja) { dunst = ja; himmel(); },
  };
}
