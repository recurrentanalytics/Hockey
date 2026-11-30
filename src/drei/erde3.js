// Die Erde für den Anflug der Three.js-Probe (welt-three.html), Schritt 7 von docs/UMZUG-THREE.md: eine Kugel mit dem
// Satellitenbild von EOX (EOxCloudless, wie in der CesiumJS-Welt), ganz ohne Token; dazu Deutschlands Umriss und die
// Marke „Hannover“, solange die Geschichte sie nennt (wie src/welt/welt.js). Die Kugel wird zuerst gezeichnet und ein
// wenig nach hinten versetzt, so legen sich die Google-Kacheln und das gezeichnete Viertel darüber.
// Wie die Kamera fliegt und was sie erzählt, ist die Welt selbst (src/welt/anflug.js).
// Oben rein rechnend (tests/erde3.test.mjs), unten die Seite.
import { breiteBei } from '../welt/rig.js';
import { geoZuEcef, gitterZuEcef, umkehren } from './kacheln3.js';
import { JAHRESZEIT_GLSL, jahreszeitWerte } from '../welt/jahreszeit.js';
import { starteSchnee3 } from './schnee3.js';

/** Das Satellitenbild: dieselbe Quelle wie die CesiumJS-Welt (welt.js), Web-Mercator-Kacheln bis Stufe 14. */
export const EOX = {
  url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
  stufen: 15,
  quelle: 'Satellitenbild: EOxCloudless (cloudless.eox.at) von EOX IT Services GmbH, enthält veränderte Copernicus-Sentinel-Daten 2016, CC BY 4.0',
};

/** Wie fein die Erde geladen wird: Fehler in Bildpunkten (größer: gröber, weniger Kacheln), wie viele Kacheln zugleich gebaut und eingehängt werden. */
export const ERDE3 = { fehler: 6, bauen: 1, knoten: 4 };

/**
 * Wie die Welt beim Herunterkommen auftaucht, in Metern vom Platz: unter `viertelAb` steht das gezeichnete Viertel
 * (darüber nur Erde und Google), zwischen `lichtAb` und `lichtDa` kommen Tageszeit und Wetter dazu (oben die rohen
 * Farben des Satellitenbilds, wie in der Welt: ANKUNFT), zwischen `allDa` und `allAb` wird der Himmel zum Weltall.
 * `land` und `stadt`: wann der Umriss und die Marke zu sehen sind (welt.js).
 */
export const ANKUNFT3 = { viertelAb: 900, lichtAb: 5000, lichtDa: 700, allAb: 1e6, allDa: 3e4, land: [2.5e5, 1.2e7], stadt: [6000, 3.5e6], googleAb: 1.2e5 };

const klemme = (x) => Math.max(0, Math.min(1, x));

/** Was bei `weite` Metern vom Platz zu sehen ist: { viertel, roh (1 = Satellitenfarben), all (1 = schwarzer Himmel), land, stadt, google }. */
export function ankunft(weite, a = ANKUNFT3) {
  return {
    viertel: weite < a.viertelAb,
    roh: 1 - klemme((a.lichtAb - weite) / (a.lichtAb - a.lichtDa)),
    all: klemme((Math.log(weite) - Math.log(a.allDa)) / (Math.log(a.allAb) - Math.log(a.allDa))),
    land: weite > a.land[0] && weite < a.land[1],
    stadt: weite > a.stadt[0] && weite < a.stadt[1],
    google: weite < a.googleAb,
  };
}

/**
 * Der Anflug in den Worten des Kamera-Rigs (src/welt/rig.js), damit der Wechsel in „Fahren“ weich aus ihm hervorgeht:
 * `k` aus anflug.js kamera(t) ({ weite, richtung, neigung von der Senkrechten }), `ziel` [x, y, z] (der Platz), `fov`
 * wie das Rig zählt (quer über die breitere Seite), `aspekt` Breite durch Höhe.
 */
export const flugZustand = (k, ziel, fov, aspekt) => ({ ziel: [...ziel], kurs: k.richtung, neigung: 90 - k.neigung, breite: breiteBei(k.weite, fov, aspekt), fov, ortho: false });

/** Die Ebene für die Kamera beim Flug: nah genug für den Platz, weit genug für die ganze Erde hinter ihm (m). */
export const flugTiefe = (abstand) => ({ near: Math.max(0.5, abstand * 0.05), far: abstand * 1.1 + 1.3e7 });

// ------------------------------------------------------------------ the page (browser)

/**
 * Die Erde an die Probe hängen. `welt`: die Gruppe in Metern um den Platz (x Ost, y Nord, z hoch); `ursprung` [E, N]
 * (UTM 32) des Platzes; `ort` [Länge, Breite] für die Marke. Lädt die Bibliothek erst jetzt.
 * `fehler`: wie fein (ERDE3.fehler; die Aufnahme des Videos nimmt 1). Gibt { an(ja), takt(kamera, weite), quelle, gruppe, tiles }.
 */
export async function starteErde3({ THREE, welt, renderer, ursprung, ort, assets, fehler = ERDE3.fehler }) {
  const [{ TilesRenderer }, { GeneratedSurfacePlugin, XYZTilesOverlay }] = await Promise.all([import('3d-tiles-renderer/three'), import('3d-tiles-renderer/three/plugins')]);
  const tiles = new TilesRenderer();
  tiles.registerPlugin(new GeneratedSurfacePlugin({ overlay: new XYZTilesOverlay({ url: EOX.url, levels: EOX.stufen }), applyOverlayTexture: true }));
  tiles.errorTarget = fehler;
  // a queue of its own, one tile built at a time: on a phone each built tile is a long task (measured: 80–120 ms during
  // the approach), and the shared queues would hold up Google's tiles too
  const eigene = (q, n) => { const neu = new q.constructor(); neu.maxJobs = n; neu.priorityCallback = q.priorityCallback; return neu; };
  tiles.parseQueue = eigene(tiles.parseQueue, ERDE3.bauen); tiles.processNodeQueue = eigene(tiles.processNodeQueue, ERDE3.knoten);
  const gruppe = new THREE.Group(); // in our metres: the earth-fixed globe turned and moved so the court is at the origin
  gruppe.matrixAutoUpdate = false; gruppe.matrix.fromArray(umkehren(gitterZuEcef(ursprung, 0))); gruppe.matrixWorldNeedsUpdate = true;
  gruppe.add(tiles.group); welt.add(gruppe);
  // the season over the summer picture (jahreszeit.js), one uniform for every tile and the coarse earth below
  const jahreszeitU = { value: new THREE.Vector3(0, 0, 0) };
  const grauU = { value: 0 }; // (the story's grey world, jahreszeit.js: u_grau)
  const mitJahreszeit = (m, schluessel) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.u_jahreszeit = jahreszeitU; sh.uniforms.u_grau = grauU;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + JAHRESZEIT_GLSL)
        .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = jahreszeit(diffuseColor.rgb);');
    };
    m.customProgramCacheKey = () => schluessel;
  };
  // the picture's own colours, drawn first
  tiles.addEventListener('load-model', ({ scene: s }) => s.traverse((o) => {
    if (!o.material) return;
    if (o.material.map) { o.material.map.colorSpace = THREE.NoColorSpace; o.material.map.needsUpdate = true; }
    // depth, so each tile hides the skirts its neighbours hang down to cover cracks (without it every tile edge drew a
    // thin dashed line over the next tile); pushed a little back, so Google's tiles and the quarter win where they meet
    o.material.side = THREE.FrontSide; o.renderOrder = -40;
    o.material.polygonOffset = true; o.material.polygonOffsetFactor = 2; o.material.polygonOffsetUnits = 4;
    mitJahreszeit(o.material, 'boni-erde');
  }));
  // under the tiles a plain earth, a little lower: where two tiles of different fineness meet, the seam shows this
  // instead of the black of space (seen in the recording of the approach)
  const unter = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), new THREE.MeshBasicMaterial({ depthWrite: false }));
  unter.material.color.setRGB(0.13, 0.2, 0.3); unter.renderOrder = -41;
  let grund = false; // the coarse picture of the whole earth is on the sphere below
  unter.rotation.x = Math.PI / 2; unter.scale.set(6378137 - 3000, 6356752 - 3000, 6378137 - 3000); // WGS84: the sphere's poles (y) turned onto z
  mitJahreszeit(unter.material, 'boni-erde-unten');
  gruppe.add(unter);
  // where snow lies today (schnee3.js): white over the picture, as long as the camera is high up
  const schnee = new URLSearchParams(globalThis.location?.search ?? '').get('schnee') === '0' ? null : starteSchnee3({ THREE, gruppe, assets });
  // ... dressed in a coarse picture of the whole earth from the same source (8 × 8 tiles of level 3, turned from
  // Web Mercator into longitude and latitude), so a seam shows nearly the colour round it
  (async () => {
    const n = 8, k = 256, merc = Object.assign(document.createElement('canvas'), { width: n * k, height: n * k }), g = merc.getContext('2d');
    await Promise.all(Array.from({ length: n * n }, (_, i) => new Promise((fertig) => {
      const x = i % n, y = Math.floor(i / n), img = new Image();
      img.crossOrigin = 'anonymous'; img.onload = () => { g.drawImage(img, x * k, y * k); fertig(); }; img.onerror = fertig;
      img.src = EOX.url.replace('{z}', 3).replace('{x}', x).replace('{y}', y);
    })));
    const W = 2048, H = 1024, platt = Object.assign(document.createElement('canvas'), { width: W, height: H }), p2 = platt.getContext('2d');
    for (let j = 0; j < H; j++) { // a row of latitude takes the row of the Mercator picture at that latitude
      const lat = Math.max(-85.05, Math.min(85.05, 90 - ((j + 0.5) / H) * 180)) * (Math.PI / 180);
      const my = ((1 - Math.log(Math.tan(Math.PI / 4 + lat / 2)) / Math.PI) / 2) * merc.height;
      p2.drawImage(merc, 0, Math.min(merc.height - 1, Math.max(0, Math.floor(my))), merc.width, 1, 0, j, W, 1);
    }
    const t = new THREE.CanvasTexture(platt); t.colorSpace = THREE.NoColorSpace;
    unter.material.map = t; unter.material.color.setRGB(1, 1, 1); unter.material.needsUpdate = true;
  })().catch(() => {}).finally(() => { grund = true; });
  // Germany's outline, lit while the story says "a country"
  const land = new THREE.Group(); gruppe.add(land);
  fetch(new URL('intro/deutschland.json', assets)).then((r) => r.json()).then((de) => {
    const P = [];
    for (const ring of de.rings) for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; P.push(...geoZuEcef(a[0], a[1], 3000), ...geoZuEcef(b[0], b[1], 3000)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const m = new THREE.LineBasicMaterial({ depthTest: false, depthWrite: false }); m.color.setRGB(1, 0.82, 0.25);
    const linie = new THREE.LineSegments(g, m); linie.renderOrder = -35; linie.frustumCulled = false; land.add(linie);
  }).catch(() => {});
  // the city: a dot and its name over it, as a little page element that follows the picture
  const stadt = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'stadtmarke', hidden: true, innerHTML: '<b>Hannover</b><i></i>' }));
  const stadtOrt = new THREE.Vector3(...geoZuEcef(ort[0], ort[1], 0)), p = new THREE.Vector3();
  let an = true, kamera = null;
  return {
    gruppe, quelle: EOX.quelle, tiles, schnee, get grund() { return grund; },
    /** The season over the summer picture, for day `tag` of the year (jahreszeit.js); the video of the approach takes the same. */
    jahreszeit(tag) { jahreszeitU.value.set(...jahreszeitWerte(tag)); },
    /** The story's grey world over the picture: 0 … 1 (jahreszeit.js). */
    grau(x) { grauU.value = x; }, grauU,
    jahreszeitU, // (tiles: for the recording of the approach, tools/anflug/aufnahme.mjs: is everything loaded?)
    an(ja) { an = ja; gruppe.visible = ja; if (!ja) stadt.hidden = true; },
    /** Each frame of the flight: load what this camera sees, show the outline and the city at the heights the story names them. */
    takt(k, weite) {
      if (!an) return;
      if (k !== kamera) { if (kamera) tiles.deleteCamera(kamera); tiles.setCamera(k); kamera = k; }
      tiles.setResolutionFromRenderer(k, renderer);
      k.updateMatrixWorld(); gruppe.updateMatrixWorld();
      tiles.update();
      schnee?.takt(weite);
      const a = ankunft(weite);
      land.visible = a.land;
      stadt.hidden = !a.stadt;
      if (a.stadt) {
        p.copy(stadtOrt).applyMatrix4(gruppe.matrixWorld).project(k);
        stadt.hidden = p.z > 1;
        stadt.style.transform = `translate(${Math.round(((p.x + 1) / 2) * innerWidth)}px, ${Math.round(((1 - p.y) / 2) * innerHeight)}px)`;
      }
    },
  };
}
