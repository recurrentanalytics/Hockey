// Der Schnee auf der Erde des Anflugs (welt-three.html): wo heute wirklich Schnee liegt, nach der freien täglichen
// Schneekarte der NASA (MODIS Terra, NDSI-Schneedecke, aus NASA EOSDIS GIBS; nur kräftiger Schnee, die letzten Tage
// übereinandergelegt, damit Wolkenlücken sich füllen), als weißer Schleier über dem
// Satellitenbild, auf dem Video des Anflugs wie auf der live gezeichneten Erde. Zwei Hüllen: eine grobe für die ganze
// Welt und eine feinere um Deutschland, weich ineinander übergehend. Einzelne verirrte Punkte werden herausgefiltert.
// Die 8-Tage-Karte taugte nicht: Sie zählt jeden Schnee der Woche und hielt im Spätherbst die Wolken über Mitteleuropa
// für Schnee (29.11.2026: Benelux und Norddeutschland ganz weiß, am Boni kein Schnee). Rund um Hannover entscheidet
// zusätzlich das Wetter der Welt, so widerspricht das Bild aus der Luft nie dem Boden am Platz.
// Oben rein rechnend (tests/schnee3.test.mjs), unten die Seite.

/** Die Schneekarte: Kacheln in Länge und Breite (EPSG:4326), 512 Bildpunkte, Stufe z deckt 288° / 2^z je Kachel. */
export const SCHNEE = {
  url: (z, y, x, datum = 'default') => `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/MODIS_Terra_L3_NDSI_Snow_Cover_Daily/default/${datum}/500m/${z}/${y}/${x}.png`,
  quelle: 'Schnee: NASA EOSDIS GIBS (MODIS Terra)',
  tage: 3, abstand: 1,              // the last 3 days, from yesterday back (the map comes a day or two late; a missing day is just empty)
  gruenBis: 193,                    // a pixel is snow from NDSI 40 up: the map draws 1 … 100 from yellow (green 240) to red, green falling 1.2 a step
  welt: 1,                          // the coarse shell: level 1 (144° a tile, about 30 km a pixel: it is seen only from far up, and a quarter of the data to upload)
  nah: { stufe: 5, w: 0, s: 36, e: 27, n: 63 }, // the fine shell round Germany, the Alps and southern Scandinavia: level 5 (9° a tile, about 1 km a pixel)
  rand: 2,                          // degrees over which the fine shell fades into the coarse one at its edges
  kachel: 512,
  rauschen: { r: 2, ab: 0.3, voll: 0.6 }, // a pixel counts as snow when ab … voll of its neighbourhood is snow
  bis: [3e4, 8000],                 // the shells fade out from 30 km down to 8 km (below, the ground of the world says it)
  staerke: 0.85,                    // how white snow is drawn over the picture (screen: the land stays faintly seen)
  umkreis: [400e3, 700e3],          // round Hannover the world's own weather decides, fading out to the map between these (m)
};

/** Die Tage, deren Karten übereinanderliegen: `tage` Tage, `abstand` Tage vor `heute` beginnend, als JJJJ-MM-TT. */
export const tageFuer = (heute, { tage = SCHNEE.tage, abstand = SCHNEE.abstand } = {}) =>
  Array.from({ length: tage }, (_, i) => new Date(heute.getTime() - (abstand + i) * 864e5).toISOString().slice(0, 10));

/** Ist ein Bildpunkt der Karte (r, g, b, a) kräftiger Schnee? */
export const istSchnee = (r, g, b, a, grenze = SCHNEE.gruenBis) => a > 127 && r > 200 && g <= grenze;

/** Wie viele Grad eine Kachel der Stufe z deckt. */
export const kachelGrad = (z) => 288 / 2 ** z;

/** Die Kacheln [x, y] der Stufe z, die das Gebiet [w, s, e, n] (Grad) decken; x von −180° nach Osten, y von +90° nach Süden. */
export function kachelnFuer(z, [w, s, e, n]) {
  const g = kachelGrad(z), aus = [];
  for (let y = Math.floor((90 - n) / g); y * g < 90 - s; y++) for (let x = Math.floor((w + 180) / g); x * g < e + 180; x++) aus.push([x, y]);
  return aus;
}

/**
 * Die verirrten Punkte heraus: `maske` (0/1 je Bildpunkt, w × h) wird über ein Quadrat von (2r+1)² gemittelt; wo mehr
 * als `ab` der Nachbarn Schnee sind, ist Schnee, weich bis `voll`. Gibt die Deckung 0 … 255 je Bildpunkt.
 */
export function entrauschen(maske, w, h, { r = SCHNEE.rauschen.r, ab = SCHNEE.rauschen.ab, voll = SCHNEE.rauschen.voll } = {}) {
  // a summed-area table: every square's sum in four lookups
  const S = new Float32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let zeile = 0; for (let x = 0; x < w; x++) { zeile += maske[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + zeile; } }
  const aus = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const summe = S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0], anteil = summe / ((x1 - x0) * (y1 - y0));
    aus[y * w + x] = Math.round(255 * Math.max(0, Math.min(1, (anteil - ab) / (voll - ab))));
  }
  return aus;
}

/**
 * Wie weit die Karte zählt, `abstand` Meter (über die Erde) von Hannover, wenn dort `amBoni` Schnee liegt (0 … 1):
 * nah am Platz das Wetter der Welt, weit weg die Karte. Gibt den Faktor für die Deckung der Karte.
 */
export function kartenGewicht(abstand, amBoni, [innen, aussen] = SCHNEE.umkreis) {
  const k = Math.max(0, Math.min(1, (abstand - innen) / (aussen - innen))), w = k * k * (3 - 2 * k);
  return amBoni + (1 - amBoni) * w;
}

/** Wie deutlich die Hüllen bei `weite` Metern vom Platz zu sehen sind (1 hoch oben, 0 nah am Boden). */
export const schneeSicht = (weite, [ab, bis] = SCHNEE.bis) => Math.max(0, Math.min(1, (weite - bis) / (ab - bis)));

// ------------------------------------------------------------------ the page (browser)

/**
 * Die Schneemasken rechnet ein Hintergrund-Thread (schneewerk.js): auf dem Hauptthread kosteten sie zweimal 250–310 ms
 * am Stück. Gibt eine Funktion karte(z, gebiet, tage, r) → Promise { W, H, bild (RGBA, von Süden), geladen } oder null.
 */
function werkstatt() {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  const werk = new Worker(new URL('./schneewerk.js', import.meta.url), { type: 'module' }), warten = new Map();
  let nr = 0;
  werk.onmessage = ({ data }) => { const w = warten.get(data.id); if (w) { warten.delete(data.id); w(data.fehler ? null : data); } };
  return { karte: (z, gebiet, tage, r) => new Promise((ok) => { const id = ++nr; warten.set(id, ok); werk.postMessage({ id, z, gebiet, tage, r }); }), weg: () => werk.terminate() };
}

/**
 * Die Hüllen an die Erde hängen. `gruppe`: die Erde in ECEF (erde3.js). Die Hüllen liegen in Schicht 1 (auch über dem
 * Video, das nur diese Schicht zeichnet) und über allem, was die Erde zeichnet. Gibt { takt(weite), get geladen }.
 */
export function starteSchnee3({ THREE, gruppe, ort }) {
  const huellen = [], rad = Math.PI / 180;
  // Hannover in the sphere's own frame (its poles on y: erde3.js turns them onto z), and the snow there now
  const [lon, lat] = ort.map((g) => g * rad), ecef = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  const u = { u_mitte: { value: new THREE.Vector3(ecef[0], ecef[2], -ecef[1]) }, u_amBoni: { value: 0 }, u_umkreis: { value: new THREE.Vector2(...SCHNEE.umkreis.map((m) => m / 6371e3)) },
    u_nah: { value: new THREE.Vector4(SCHNEE.nah.w, SCHNEE.nah.s, SCHNEE.nah.e, SCHNEE.nah.n).multiplyScalar(rad) }, u_rand: { value: SCHNEE.rand * rad } };
  const huelle = ({ W, H, bild }, [w, s, e, n], hoehe, fein) => {
    const t = new THREE.DataTexture(bild, W, H, THREE.RGBAFormat); t.colorSpace = THREE.NoColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    // a piece of a sphere: three's phi runs from longitude 180° (u = 0) eastwards, theta from the north pole
    const geo = new THREE.SphereGeometry(1, Math.max(8, Math.round((e - w) / 2)), Math.max(4, Math.round((n - s) / 2)), (w + 180) * rad, (e - w) * rad, (90 - n) * rad, (n - s) * rad);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor, opacity: SCHNEE.staerke }));
    // near Hannover the world's weather decides (kartenGewicht, in the shader by the angle from the court)
    m.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, { u_fein: { value: fein ? 1 : 0 } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRichtung;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRichtung = normalize(position);');
      // the fine shell fades out at its edges and the coarse one in: inside the fine one's box only it is drawn
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRichtung; uniform vec3 u_mitte; uniform float u_amBoni; uniform vec2 u_umkreis; uniform vec4 u_nah; uniform float u_rand; uniform float u_fein;')
        .replace('#include <map_fragment>', `#include <map_fragment>
  vec3 r = normalize(vRichtung);
  float w = smoothstep(u_umkreis.x, u_umkreis.y, acos(clamp(dot(r, u_mitte), -1.0, 1.0)));
  diffuseColor.a *= u_amBoni + (1.0 - u_amBoni) * w;
  float lon = atan(-r.z, r.x), lat = asin(clamp(r.y, -1.0, 1.0));
  float innen = smoothstep(0.0, u_rand, min(min(lon - u_nah.x, u_nah.z - lon), min(lat - u_nah.y, u_nah.w - lat)));
  diffuseColor.a *= u_fein > 0.5 ? innen : 1.0 - innen;`);
    };
    m.material.customProgramCacheKey = () => 'boni-schnee';
    m.rotation.x = Math.PI / 2; m.scale.set(6378137 + hoehe, 6356752 + hoehe, 6378137 + hoehe); // as the earth below (erde3.js)
    m.renderOrder = 1001; m.frustumCulled = false; m.layers.enable(1);
    gruppe.add(m); huellen.push(m);
  };
  let geladen = false;
  const werk = werkstatt();
  (async () => {
    if (!werk) return;
    const tage = tageFuer(new Date());
    const { stufe, w, s, e, n } = SCHNEE.nah, nah = await werk.karte(stufe, [w, s, e, n], tage, SCHNEE.rauschen.r); // the near one first: it is what the end of the flight shows
    if (nah?.geladen) huelle(nah, [w, s, e, n], 1600, true);
    const weltweit = await werk.karte(SCHNEE.welt, [-180, -90, 180, 90], tage, 1); // (coarse pixels: a smaller neighbourhood, or the mountains' snow would go too)
    if (weltweit?.geladen) huelle(weltweit, [-180, -90, 180, 90], 1500, false);
  })().catch(() => {}).finally(() => { geladen = true; werk?.weg(); });
  return {
    get geladen() { return geladen; }, get anzahl() { return huellen.length; },
    /** How much snow lies at the Boni now (0 … 1, bodenZustand of the world's weather): round Hannover that is what shows. */
    amBoni(k) { u.u_amBoni.value = k; },
    /** Each frame of the flight: the shells fade out as the camera comes down. */
    takt(weite) { const k = schneeSicht(weite); for (const m of huellen) { m.visible = k > 0.01; m.material.opacity = SCHNEE.staerke * k; } },
  };
}
