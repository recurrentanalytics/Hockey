// Die Jahreszeit im Satellitenbild des Anflugs: Das Bild von EOX ist ein wolkenfreier Sommer. Im Herbst wird sein Grün
// bräunlich, im Winter blass und grau, im Frühling frisch; Meer, Wüste, Fels und Städte bleiben, wie sie sind. Gilt für
// das Video des Anflugs (anflugvideo3.js) und die live gezeichnete Erde (erde3.js) gleich, damit beide zusammenpassen.
// Oben rein rechnend (tests/jahreszeit.test.mjs), dazu das GLSL-Stück.

/** Die vier Stimmungen, je an ihrem Tag im Jahr: wie bräunlich, wie blass, wie frisch das Grün wird (0 … 1). */
export const JAHRESZEITEN = [
  { tag: 15, name: 'winter', braun: 0.25, blass: 0.6, frisch: 0 },
  { tag: 105, name: 'fruehling', braun: 0, blass: 0, frisch: 0.35 },
  { tag: 196, name: 'sommer', braun: 0, blass: 0, frisch: 0 },
  { tag: 288, name: 'herbst', braun: 0.65, blass: 0.15, frisch: 0 },
];

/**
 * Die Stimmung an einem Tag des Jahres (1 … 365): zwischen den beiden nächsten Jahreszeiten weich gemischt, über den
 * Jahreswechsel hinweg. Gibt [braun, blass, frisch].
 */
export function jahreszeitWerte(tag) {
  const d = ((((tag - 1) % 365) + 365) % 365) + 1, J = JAHRESZEITEN;
  let i = J.length - 1;
  for (let k = 0; k < J.length; k++) if (J[k].tag <= d) i = k;
  const a = J[i], b = J[(i + 1) % J.length];
  const laenge = ((b.tag - a.tag + 365) % 365) || 365, weit = ((d - a.tag + 365) % 365) / laenge;
  const k = (1 - Math.cos(Math.PI * weit)) / 2; // eased: each season holds round its own day
  return ['braun', 'blass', 'frisch'].map((n) => a[n] + (b[n] - a[n]) * k);
}

/** Das GLSL-Stück: `uniform vec3 u_jahreszeit` (braun, blass, frisch) und `vec3 jahreszeit(vec3 farbe)`. */
export const JAHRESZEIT_GLSL = `
uniform vec3 u_jahreszeit;
uniform float u_grau; // the story's pale grey world (ENTSCHEIDUNGEN E1): 0 the picture's colours … 1 all grey, water icy
vec3 jahreszeit(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), s = mx > 0.0 ? (mx - mn) / mx : 0.0;
  // how much a colour is vegetation: green the strongest channel, a little saturated (forest, field, meadow)
  float gruen = smoothstep(-0.01, 0.04, c.g - max(c.r, c.b)) * smoothstep(0.08, 0.2, s);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 braun = vec3(l) * vec3(1.3, 1.0, 0.62);           // the brown of autumn, as bright as the green it replaces
  vec3 grau = vec3(l * 1.05) * vec3(0.95, 0.98, 1.05);   // the pale, cool grey-green of winter
  vec3 frisch = c * vec3(1.06, 1.16, 0.88);              // the fresh yellow-green of spring
  vec3 r = mix(c, braun, u_jahreszeit.x * gruen);
  r = mix(r, grau, u_jahreszeit.y * gruen);
  r = mix(r, frisch, u_jahreszeit.z * gruen);
  // grey land, roofs and fields alike; water (blue, darker) a cold, pale ice
  float wasser = smoothstep(0.015, 0.07, c.b - max(c.r, c.g)) * (1.0 - smoothstep(0.3, 0.5, l));
  vec3 fahl = vec3(0.08 + l * 0.95) * vec3(0.97, 0.99, 1.03), eis = vec3(0.6, 0.68, 0.76) + l * 0.3;
  r = mix(r, mix(fahl, eis, wasser * 0.75), u_grau);
  return r;
}
`;
