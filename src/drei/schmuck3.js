// Der Schmuck einer Szene in der Three.js-Probe (welt-three.html), Schritt 5d von docs/UMZUG-THREE.md: Wimpelketten,
// Lichterketten und Ballons. Was wo hängt, ist die Welt selbst (src/welt/schmuck.js, schmuckTeile; die Szene und der
// Kalender sagen es); die Bilder sind dieselben. Hier nur das Zeichnen: ein Sprite-Bündel je Bild (Art und Farbe),
// die Schnüre als dünne Linien. Die Stände des Schmucks sind Dinge der Kunstbibliothek und stehen mit ihr.
import { schmuckTeile, schmuckBild, SCHMUCK_MASS, KONTUR } from '../welt/schmuck.js';
import { spriteBatch } from './figuren3.js';
import { farbwerte } from './autos3.js';

/**
 * Den Schmuck `schmuck` (Szene und Kalender zusammen) in die Gruppe `welt` (Meter: x Ost, y Nord, z hoch) hängen.
 * `zuLokal([a, b])`: Platzmeter → Meter um den Platz; `fenster`: das Fenster um die Figur. Gibt { gruppe, anzahl, weg() }.
 */
export function stelleSchmuck3({ THREE, welt, schmuck, zuLokal, fenster = null }) {
  const { stuecke, linien } = schmuckTeile(schmuck), gruppe = new THREE.Group();
  const jeBild = new Map();
  for (const x of stuecke) { const k = `${x.art}|${x.farbe}`; (jeBild.get(k) ?? jeBild.set(k, []).get(k)).push(x); }
  for (const liste of jeBild.values()) {
    const { art, farbe } = liste[0], m = SCHMUCK_MASS[art];
    const b = spriteBatch(THREE, schmuckBild(art, farbe, true), { anzahl: liste.length, fenster });
    // a pennant or a bulb hangs from the string, a balloon floats over its end
    liste.forEach((x, i) => { const [e, n] = zuLokal(x.court); b.setze(i, { ort: [e, n, x.haengt ? x.hoehe - m.hoehe : x.hoehe], w: m.breite, h: m.hoehe, fest: 0 }); });
    gruppe.add(b.mesh);
  }
  if (linien.length) {
    const P = [];
    for (const l of linien) for (let i = 0; i + 1 < l.punkte.length; i++) for (const p of [l.punkte[i], l.punkte[i + 1]]) { const [e, n] = zuLokal(p.court); P.push(e, n, p.hoehe); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const material = new THREE.LineBasicMaterial();
    material.color.setRGB(...farbwerte(KONTUR)); // as the picture means it, like the sprites' colours (no colour management)
    gruppe.add(new THREE.LineSegments(g, material));
  }
  welt.add(gruppe);
  return {
    gruppe, anzahl: stuecke.length,
    weg() { welt.remove(gruppe); gruppe.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
}
