// Das Fenster um die Figur in der Three.js-Probe (welt-three.html): was zwischen Kamera und Figur steht (Baumkronen,
// Häuser), lässt in einem Kreis um die Figur herum durchsehen, wie in der CesiumJS-Welt (baeume.js, fenster;
// spieler.js, zeigeHaeuser). Hier für alle Bäume und Häuser zugleich im Shader: ein Bildpunkt, der näher an der
// Kamera ist als die Figur und im Kreis um sie liegt, wird nicht gezeichnet. Der Rand ist in Pixeln gekörnt.
// Oben rein rechnend (tests/fenster3.test.mjs), dazu das GLSL-Stück für die Shader.

/**
 * Wie groß das Fenster ist (Meter um die Figur, wie FAHRT.fenster in spieler.js), wie weit davor es erst beginnt (m),
 * und bis wie nah an der Kamera alles gekörnt ausgeblendet wird (m): ein Stamm direkt neben der Kamera verdeckt sonst
 * ein Drittel des Bildes, ohne vor der Figur zu stehen.
 */
export const FENSTER3 = { radius: 1.9, vorsprung: 0.6, nah: 4 };

/** Das GLSL-Stück: eine Uniform und `imFenster(tiefe)`, mit der Tiefe des Bildpunkts vor dem Auge (Meter). */
export const FENSTER_GLSL = `
uniform vec4 u_fenster; // x, y: the figure on the drawing buffer (px), z: the window's radius (px; 0: none), w: the figure's depth (m)
const float FENSTER_BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
bool imFenster(float tiefe) {
  if (u_fenster.z <= 0.0 || tiefe > u_fenster.w - ${FENSTER3.vorsprung.toFixed(2)}) return false;
  // an ordered 4 x 4 pattern on 2 x 2 pixel cells: the edge reads as pixel art, not as noise
  ivec2 q = ivec2(mod(floor(gl_FragCoord.xy / 2.0), 4.0));
  float korn = (FENSTER_BAYER[q.y * 4 + q.x] + 0.5) / 16.0;
  if (tiefe < ${FENSTER3.nah.toFixed(1)} * (0.8 + 0.2 * korn)) return true; // right at the camera: gone
  return distance(gl_FragCoord.xy, u_fenster.xy) < u_fenster.z * (0.85 + 0.15 * korn);
}
`;

/**
 * Die Werte der Uniform für eine Figur, die die Kamera bei `ndc` (−1 … 1) in `tiefe` Metern vor dem Auge sieht.
 * Perspektive: `fov` Grad senkrecht; senkrechte Kamera (`ortho`): `breiteM` Meter breit. Bild `breitePx` × `hoehePx`.
 * Liegt die Figur hinter dem Auge oder außerhalb des Bildes, gibt es kein Fenster (Radius 0).
 */
export function fensterWerte({ ndc, tiefe, ortho = false, fov = 50, breiteM = 100, breitePx, hoehePx, radius = FENSTER3.radius }) {
  if (!(tiefe > 0) || Math.abs(ndc[0]) > 1.2 || Math.abs(ndc[1]) > 1.2) return [0, 0, 0, 0];
  const r = ortho ? (radius * breitePx) / breiteM : (radius / tiefe) * (hoehePx / 2 / Math.tan(((fov / 2) * Math.PI) / 180));
  return [((ndc[0] + 1) / 2) * breitePx, ((ndc[1] + 1) / 2) * hoehePx, r, tiefe];
}
