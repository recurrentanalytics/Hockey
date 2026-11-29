// Der gezeichnete Boden für die Three.js-Probe (welt-three.html), Schritt 3 von docs/UMZUG-THREE.md: dieselben Böden
// wie in der CesiumJS-Welt, in derselben Reihenfolge übereinander:
//   1. das eigene Luftbild (welt3.js)
//   2. der Pixelboden um den Platz mit den Linien des Spielfelds (src/welt/pixelboden.js, ein Bild)
//   3. der gezeichnete Boden: Straßen, Gehwege, Höfe, Rasen, Gullys, Kreide (src/welt/boden.js bodenMaler,
//      src/welt/bodenzier.js), in Kacheln gemalt, so fein wie die Kamera es gerade braucht
// Alle Böden liegen flach bei 0 m und werden zuerst gezeichnet, ohne Tiefe: was danach kommt (Häuser, Bäume, Figuren,
// Google-Kacheln), liegt darüber. Die Böden sind Längen/Breiten-Rechtecke; ihre Ecken werden genau ins Meter-Gitter
// umgerechnet. Oben rein rechnend (tests/boden3.test.mjs), unten die Seite.
import { toUtm32 } from '../welt/utm.js';

/**
 * Stellschrauben: Kacheln je Seite; die Auflösungen, die eine Kachel haben kann (Bildpunkte); wie viele Kacheln je Bild neu
 * gemalt werden; schaerfe: Anteil der nötigen Dichte, der gemalt wird (0,6: ein Bodenpixel darf auf knapp zwei
 * Bildschirmpixel wachsen; bei Pixelgrafik kaum zu sehen, spart aber viel Grafikspeicher).
 */
export const BODEN3 = { teile: 8, aufloesungen: [64, 128, 256, 512, 1024], jeBild: 2, schaerfe: 0.6, reihenfolge: { foto: -30, pixel: -20, boden: -10 } };

/** Ein Punkt eines Längen/Breiten-Rechtecks (`r`: west, south, east, north; `seite`: Bildpunkte), als UTM-Meter. */
export function bildZuUtm(r, seite, [x, y]) {
  return toUtm32(r.west + (x / seite) * (r.east - r.west), r.north - (y / seite) * (r.north - r.south));
}

/**
 * Wie viele Bildpunkte je Meter eine Kachel braucht, damit ein Bodenpixel nicht größer als ein Bildschirmpixel wird.
 * Senkrechte Kamera (`ortho`): Bildschirmbreite durch die gezeigte Breite. Perspektive: an der Stelle im Abstand
 * `abstand` vor dem Auge, bei `fov` Grad Bildwinkel in der Höhe `hoehePx`.
 */
export function noetigeDichte({ ortho = false, breitePx = 1000, breiteM = 100, hoehePx = 800, fov = 50, abstand = 10 }) {
  if (ortho) return breitePx / Math.max(1e-6, breiteM);
  return hoehePx / (2 * Math.max(0.5, abstand) * Math.tan(((fov / 2) * Math.PI) / 180));
}

/** Die kleinste Auflösung aus `stufen`, die `dichte` Bildpunkte je Meter auf `meter` Meter Kachel liefert (höchstens die feinste). */
export function aufloesungFuer(dichte, meter, stufen = BODEN3.aufloesungen) {
  const noetig = dichte * meter;
  return stufen.find((r) => r >= noetig) ?? stufen[stufen.length - 1];
}

// ------------------------------------------------------------------ the page (browser)

/** Ein flaches Netz über einem Längen/Breiten-Rechteck, `n` × `n` Felder, im Meter-Gitter um `ursprung` (UTM). */
function rechteckNetz(THREE, r, ursprung, n = 1, ausschnitt = [0, 0, 1, 1]) {
  const [u0, v0, u1, v1] = ausschnitt, pos = [], uv = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n, v = v0 + ((v1 - v0) * j) / n; // v from the top (north) down
    const [e, nn] = bildZuUtm(r, 1, [u, v]);
    pos.push(e - ursprung[0], nn - ursprung[1], 0);
    uv.push((u - u0) / (u1 - u0), 1 - (v - v0) / (v1 - v0));
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

/** Ein Bodenmaterial: zuerst gezeichnet, ohne Tiefe; Löcher (Alpha) lassen den Boden darunter durch. */
function bodenMaterial(THREE, map) {
  return new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
}
function textur(THREE, bild) {
  const t = new THREE.Texture(bild);
  t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

/** Der Pixelboden (pixelboden.js gibt ein Bild und sein Rechteck) als ein Netz in `welt`. */
export async function pixelboden3({ THREE, welt, b, ursprung }) {
  const bild = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = b.url; });
  const mesh = new THREE.Mesh(rechteckNetz(THREE, b, ursprung, 8), bodenMaterial(THREE, textur(THREE, bild)));
  mesh.renderOrder = BODEN3.reihenfolge.pixel;
  welt.add(mesh);
  return mesh;
}

/**
 * Der gezeichnete Boden in Kacheln. `maler`: bodenMaler (boden.js); `ursprung`: UTM des Platzes.
 * Gibt { takt(kamera), zustand(z) (Wetter: alles neu malen), gruppe, info() }.
 */
export function bodenKacheln3({ THREE, welt, maler, ursprung, renderer, planer = null }) {
  const n = BODEN3.teile, groesse = maler.seite / n; // finest pixels per tile
  const meter = Math.abs(toUtm32(maler.east, maler.north)[0] - toUtm32(maler.west, maler.north)[0]) / n; // metres per tile
  const gruppe = new THREE.Group(); welt.add(gruppe);
  let zustand = {};
  const kacheln = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const geo = rechteckNetz(THREE, maler, ursprung, 1, [i / n, j / n, (i + 1) / n, (j + 1) / n]);
    const mesh = new THREE.Mesh(geo, bodenMaterial(THREE, null));
    mesh.renderOrder = BODEN3.reihenfolge.boden; mesh.visible = false;
    gruppe.add(mesh);
    const c = geo.boundingSphere.center;
    kacheln.push({ i, j, mesh, mitte: [c.x, c.y], r: 0, will: BODEN3.aufloesungen[0] });
  }
  const male = (k) => {
    const alt = k.mesh.material.map;
    k.mesh.material.map = textur(THREE, maler.kachelBild(k.i * groesse, k.j * groesse, groesse, k.will, zustand));
    renderer?.initTexture(k.mesh.material.map); // (up now, in this step: not all at once when the tiles first show, as at landing)
    k.mesh.material.needsUpdate = true; k.mesh.visible = true; k.r = k.will;
    alt?.dispose();
  };
  // at the start every tile once, coarse, so the whole ground stands at once
  for (const k of kacheln) male(k);
  const auge = new THREE.Vector3(), sicht = new THREE.Frustum(), pv = new THREE.Matrix4(), kugel = new THREE.Sphere(), puffer = new THREE.Vector2();
  return {
    gruppe,
    /** Je Bild: wie fein jede Kachel sein soll, und die dringendsten (nah, sichtbar) neu malen. */
    takt(kamera) {
      kamera.getWorldPosition(auge);
      const ex = auge.x, ey = -auge.z, eh = Math.max(0.5, auge.y); // the scene's x/y/z → east/north/up
      renderer.getDrawingBufferSize(puffer); // (not innerWidth: reading it in the frame can make the browser lay out the page)
      const hoehePx = puffer.y, breitePx = puffer.x;
      const ortho = !!kamera.isOrthographicCamera, breiteM = ortho ? kamera.right - kamera.left : 0;
      kamera.updateMatrixWorld(); gruppe.updateMatrixWorld();
      sicht.setFromProjectionMatrix(pv.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
      const offen = [];
      for (const k of kacheln) {
        const dx = Math.max(0, Math.abs(k.mitte[0] - ex) - meter / 2), dy = Math.max(0, Math.abs(k.mitte[1] - ey) - meter / 2);
        const abstand = Math.hypot(dx, dy, eh);
        kugel.copy(k.mesh.geometry.boundingSphere).applyMatrix4(k.mesh.matrixWorld);
        k.will = !sicht.intersectsSphere(kugel) ? BODEN3.aufloesungen[0] // out of sight: the coarsest, so the memory goes to what is seen
          : aufloesungFuer(BODEN3.schaerfe * noetigeDichte({ ortho, breitePx, breiteM, hoehePx, fov: kamera.fov ?? 50, abstand }), meter);
        if (k.will !== k.r) offen.push([abstand, k]);
      }
      // finer ones first (what is seen gets sharp), the nearest first; making a tile coarse can wait
      offen.sort((a, b) => (b[1].will > b[1].r) - (a[1].will > a[1].r) || a[0] - b[0]);
      // at most jeBild, and with the planner only while the frame's budget lasts (planer.js)
      for (const [, k] of offen.slice(0, BODEN3.jeBild)) { if (!planer) male(k); else if (planer.darf()) planer.miss('boden', () => male(k)); else break; }
    },
    /** A new state of the weather (bodenzier.js): every tile is painted afresh. */
    zustand(z) { zustand = z; for (const k of kacheln) k.r = 0; },
    info: () => ({ kacheln: kacheln.length, meter: Math.round(meter), aufloesungen: kacheln.map((k) => k.r) }),
  };
}
