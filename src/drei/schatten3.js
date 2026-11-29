// Die Schatten der Häuser und Bäume auf dem Boden, für die Three.js-Probe (welt-three.html), Schritt 4b von
// docs/UMZUG-THREE.md. Wie in der CesiumJS-Welt eine Schattenkarte der Sonne; die Bäume werfen ihren eigenen Umriss mit
// Flächen, die zur Sonne gedreht sind (src/welt/baeume.js, schattenflaechen), unsichtbar im Bild. Die Karte wird nur
// neu gerechnet, wenn die Sonne wandert oder die Bäume sich umziehen; je Bild kostet sie fast nichts. Den Schatten
// fängt eine durchsichtige Fläche über dem Viertel, die nur den Schatten zeigt.
// Oben rein rechnend (tests/schatten3.test.mjs), unten die Seite.
import { schattenflaechen } from '../welt/baeume.js';

/** Stellschrauben: Seite der Schattenkarte (Bildpunkte), wie weit sie um das Viertel reicht (m), wie dunkel der Schatten bei voller Sonne ist. */
export const SCHATTEN3 = { karte: 2048, rand: 120, tiefe: 0.45, abstand: 700 };

/** Die Richtung zur Sonne (Ost, Nord, hoch) im Gitter des Viertels: Kompass minus Meridiankonvergenz. */
export function zurSonne(azimut, hoehe, konvergenz = 0) {
  const a = ((azimut - konvergenz) * Math.PI) / 180, h = (Math.max(hoehe, 1) * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h)];
}

/** Wie dunkel der Schatten ist (0 … SCHATTEN3.tiefe): voll in der Sonne, keiner unter Wolken und in der Nacht (wie die Welt: environment.js). */
export const schattenTiefe = (staerke) => SCHATTEN3.tiefe * Math.min(1, Math.max(0, staerke));

/**
 * Die Flächen, mit denen ein Baum seinen Schatten wirft, als Dreiecke im Meter-Gitter (Ost, Nord, hoch) um `fuss`:
 * Positionen, Bildkoordinaten (u, v von unten), Indizes. `bild`: { seiten, grenze } aus baumbilder.
 */
export function baumWerfer(t, fuss, bild, licht, konvergenz = 0) {
  const P = [], U = [], I = [];
  for (const f of schattenflaechen(t, bild, licht, konvergenz)) {
    const i = P.length / 3;
    f.ecken.forEach(([e, n, z], m) => { P.push(fuss[0] + e, fuss[1] + n, Math.max(0.05, z)); U.push(f.st[m][0], 1 - f.st[m][1]); });
    I.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  return { P, U, I };
}

// ------------------------------------------------------------------ the page (browser)

/**
 * Die Schatten an die Probe hängen. `welt`: die Gruppe in Metern (x Ost, y Nord, z hoch); `rechteck`: das gezeichnete
 * Viertel [w, s, e, n] (m); `haeuser`: haeuser3 (seine Gruppe wirft Schatten); `konvergenz`: Meridiankonvergenz (Grad).
 * Gibt { sonne(licht), baeume(liste), an(ja) }: `licht` { azimut, hoehe, staerke }; `liste` [{ t, fuss, bild }] mit
 * bild { bild (Bild oder Leinwand), seiten, grenze }.
 */
export function starteSchatten3({ THREE, renderer, welt, rechteck, haeuser, konvergenz = 0 }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap; // hard edges, as a pixel picture would draw them, and the cheapest
  renderer.shadowMap.autoUpdate = false;
  const [w, s, e, n] = rechteck, mitte = [(w + e) / 2, (s + n) / 2], halb = Math.max(e - w, n - s) / 2 + SCHATTEN3.rand;
  const sonne = new THREE.DirectionalLight(0xffffff, 0);
  sonne.castShadow = true;
  Object.assign(sonne.shadow.camera, { left: -halb, right: halb, top: halb, bottom: -halb, near: 1, far: SCHATTEN3.abstand * 2 });
  sonne.shadow.mapSize.set(SCHATTEN3.karte, SCHATTEN3.karte);
  sonne.shadow.bias = -0.0005;
  sonne.shadow.camera.updateProjectionMatrix();
  sonne.target.position.set(mitte[0], mitte[1], 0);
  welt.add(sonne); welt.add(sonne.target);
  // the catcher: shows nothing but the shadow, over the drawn quarter, just above the grounds
  const faenger = new THREE.Mesh(new THREE.PlaneGeometry(e - w + 2 * SCHATTEN3.rand, n - s + 2 * SCHATTEN3.rand), new THREE.ShadowMaterial({ opacity: 0, depthWrite: false }));
  faenger.position.set(mitte[0], mitte[1], 0.03); faenger.receiveShadow = true;
  welt.add(faenger);
  haeuser?.gruppe?.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // the trees' casting faces: one mesh per picture, invisible in the picture, cut to the tree's outline in the shadow map
  const werfer = new THREE.Group(); welt.add(werfer);
  let licht = { azimut: 180, hoehe: 45, staerke: 1 }, liste = [];
  const texturen = new Map();
  const textur = (bild) => {
    if (!texturen.has(bild)) { const t = new THREE.Texture(bild); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; texturen.set(bild, t); }
    return texturen.get(bild);
  };
  function baue() {
    for (const m of werfer.children.splice(0)) { m.geometry.dispose(); m.material.dispose(); m.customDepthMaterial?.dispose(); }
    const jeBild = new Map();
    for (const x of liste) (jeBild.get(x.bild) ?? jeBild.set(x.bild, []).get(x.bild)).push(x);
    for (const [bild, xs] of jeBild) {
      const P = [], U = [], I = [];
      for (const x of xs) { const f = baumWerfer(x.t, x.fuss, bild, licht, konvergenz), o = P.length / 3; P.push(...f.P); U.push(...f.U); I.push(...f.I.map((i) => i + o)); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
      m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: textur(bild.bild), alphaTest: 0.5, side: THREE.DoubleSide });
      m.castShadow = true; m.frustumCulled = false;
      werfer.add(m);
    }
    renderer.shadowMap.needsUpdate = true;
  }
  return {
    /** A new sun: where it stands, how strong it is. */
    sonne(l) {
      licht = l;
      const r = zurSonne(l.azimut, l.hoehe, konvergenz);
      sonne.position.set(mitte[0] + r[0] * SCHATTEN3.abstand, mitte[1] + r[1] * SCHATTEN3.abstand, r[2] * SCHATTEN3.abstand);
      faenger.material.opacity = schattenTiefe(l.staerke);
      faenger.visible = faenger.material.opacity > 0.02;
      baue();
    },
    /** The trees that cast, and their pictures (a new dress of the season). */
    baeume(l) { liste = l; baue(); },
    an(ja) { faenger.visible = ja && faenger.material.opacity > 0.02; renderer.shadowMap.needsUpdate = true; },
  };
}
