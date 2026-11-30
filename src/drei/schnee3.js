// Der Schnee auf der Erde des Anflugs (welt.html): Die Welt der Großen ist weiß (docs/bibel/ENTSCHEIDUNGEN.md, E1).
// Wo Menschen leben, liegt viel Schnee, je mehr Natur, desto weniger, in weichen Übergängen; das darf unnatürlich
// aussehen. Die Karte ist vorab gebacken (tools/schnee/siedlungsschnee.mjs, aus den Nachtlichtern der Erde: NASA Black
// Marble 2016) und liegt in assets/welt/schnee/: die ganze Welt grob, Europa fein, als zwei weiße Hüllen über dem
// Satellitenbild, auf dem Video des Anflugs wie auf der live gezeichneten Erde. Im Browser wird nichts mehr von der
// NASA geladen (die tägliche Live-Karte scheiterte an CORS). Wie stark sie zu sehen ist, sagt das Wetter am Boni: im
// Sommer gar nicht, im Winter und in der Geschichte ganz. Oben rein rechnend (tests/schnee3.test.mjs), unten die Seite.

/** Die Hüllen: wie hoch sie verblassen, wie weiß, wie weich die feine in die grobe übergeht, wie bläulich der Schnee. */
export const SCHNEE = {
  bis: [3e4, 8000],                 // the shells fade out from 30 km down to 8 km (below, the ground of the world says it)
  staerke: 0.92,                    // how white snow is drawn over the picture (screen: the land stays faintly seen)
  rand: 2,                          // degrees over which the fine shell fades into the coarse one at its edges
  farbe: [0.9, 0.94, 1.0],          // a cool, slightly blue white
  voll: 0.6,                        // the snow at the Boni (0 … 1, bodenZustand) from which the map shows in full
};

/** Die Karte der Nachtlichter: wie hell ist eine Siedlung, wie weit reicht ihr Schnee ins Land, das feine Gebiet Europas. */
export const SIEDLUNG = {
  hellAb: 0.05, hellVoll: 0.2,       // yellowness of the night lights ((r + g) / 2 − b, 0 … 1) from which a place is lived in, and fully
  streuung: 3.4,                    // how strongly the snow spreads round settlements into the land
  grund: 0.82,                      // a thin snow over all land (nature: less, never none), more near people
  europa: [-12, 34, 34, 66],        // the fine map [w, s, e, n] in degrees: from Portugal to Finland, Ireland to the Black Sea
};

/** Wie viele Grad eine Kachel der Stufe z deckt (NASA GIBS, EPSG:4326). */
export const kachelGrad = (z) => 288 / 2 ** z;

/** Die Kacheln [x, y] der Stufe z, die das Gebiet [w, s, e, n] (Grad) decken; x von −180° nach Osten, y von +90° nach Süden. */
export function kachelnFuer(z, [w, s, e, n]) {
  const g = kachelGrad(z), aus = [];
  for (let y = Math.floor((90 - n) / g); y * g < 90 - s; y++) for (let x = Math.floor((w + 180) / g); x * g < e + 180; x++) aus.push([x, y]);
  return aus;
}

/** A box blur of radius r over w × h (summed-area table), as means 0 … 1. */
function verwische(werte, w, h, r) {
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let zeile = 0; for (let x = 0; x < w; x++) { zeile += werte[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + zeile; } }
  const aus = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    aus[y * w + x] = (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
  }
  return aus;
}

/**
 * Die Deckung mit Schnee (0 … 1 je Bildpunkt) aus der Helligkeit der Nachtlichter (0 … 1), w × h: voll, wo Menschen
 * leben; um die Siedlungen herum ins Land hinein weniger (`weite` Bildpunkte), weich; ein dünner Grund über allem Land
 * (`land`: Anteil Land je Bildpunkt). Meere bleiben frei.
 */
export function deckung(hell, w, h, { hellAb = SIEDLUNG.hellAb, hellVoll = SIEDLUNG.hellVoll, streuung = SIEDLUNG.streuung, grund = SIEDLUNG.grund, weite = 4, land = null } = {}) {
  const weich = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
  const siedlung = Float32Array.from(hell, (b) => weich((b - hellAb) / (hellVoll - hellAb)));
  let streu = siedlung; for (let i = 0; i < 3; i++) streu = verwische(streu, w, h, weite); // (three box blurs: nearly a Gaussian)
  // (`land`: the share of land per pixel, 0 … 1; snow only there, and a thin cover over all land near people)
  return Float32Array.from(siedlung, (s, i) => {
    const l = land ? land[i] : 1, nah = Math.min(1, streu[i] * 8);
    return l * Math.min(1, Math.max(s, Math.max(0, Math.min(1, streu[i] * streuung)) ** 0.6, grund * (0.75 + 0.25 * nah))); // (snow over all land; the towns whitest)
  });
}

/** Wie deutlich die Hüllen bei `weite` Metern vom Platz zu sehen sind (1 hoch oben, 0 nah am Boden). */
export const schneeSicht = (weite, [ab, bis] = SCHNEE.bis) => Math.max(0, Math.min(1, (weite - bis) / (ab - bis)));

/** Wie stark die Karte gilt, wenn am Boni `amBoni` Schnee liegt (0 … 1): im Sommer nichts, im Winter alles. */
export const kartenStaerke = (amBoni, voll = SCHNEE.voll) => Math.max(0, Math.min(1, amBoni / voll));

// ------------------------------------------------------------------ the page (browser)

/**
 * Die Hüllen an die Erde hängen. `gruppe`: die Erde in ECEF (erde3.js); `assets`: URL von assets/. Die Hüllen liegen in
 * Schicht 1 (auch über dem Video, das nur diese Schicht zeichnet) und über allem, was die Erde zeichnet.
 * Gibt { takt(weite), amBoni(k), get geladen }.
 */
export function starteSchnee3({ THREE, gruppe, assets }) {
  const huellen = [], rad = Math.PI / 180;
  const u = { u_staerke: { value: 0 }, u_farbe: { value: new THREE.Vector3(...SCHNEE.farbe) }, u_nah: { value: new THREE.Vector4(...SIEDLUNG.europa).multiplyScalar(rad) }, u_rand: { value: SCHNEE.rand * rad } };
  const huelle = (bild, [w, s, e, n], hoehe, fein) => {
    const t = new THREE.Texture(bild); t.colorSpace = THREE.NoColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    // a piece of a sphere: three's phi runs from longitude 180° (u = 0) eastwards, theta from the north pole
    const geo = new THREE.SphereGeometry(1, Math.max(8, Math.round((e - w) / 2)), Math.max(4, Math.round((n - s) / 2)), (w + 180) * rad, (e - w) * rad, (90 - n) * rad, (n - s) * rad);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor, opacity: SCHNEE.staerke }));
    m.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, { u_fein: { value: fein ? 1 : 0 } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRichtung;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRichtung = normalize(position);');
      // the fine shell fades out at its edges and the coarse one in: inside the fine one's box only it is drawn
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRichtung; uniform float u_staerke; uniform vec3 u_farbe; uniform vec4 u_nah; uniform float u_rand; uniform float u_fein;')
        .replace('#include <map_fragment>', `#include <map_fragment>
  vec3 r = normalize(vRichtung);
  float lon = atan(-r.z, r.x), lat = asin(clamp(r.y, -1.0, 1.0));
  float innen = smoothstep(0.0, u_rand, min(min(lon - u_nah.x, u_nah.z - lon), min(lat - u_nah.y, u_nah.w - lat)));
  float a = diffuseColor.a * u_staerke * (u_fein > 0.5 ? innen : 1.0 - innen);
  diffuseColor = vec4(u_farbe * a, a); // (premultiplied: the screen blend whitens by the cover)`);
    };
    m.material.customProgramCacheKey = () => 'boni-siedlungsschnee';
    m.rotation.x = Math.PI / 2; m.scale.set(6378137 + hoehe, 6356752 + hoehe, 6378137 + hoehe); // as the earth below (erde3.js)
    m.renderOrder = 1001; m.frustumCulled = false; m.layers.enable(1);
    gruppe.add(m); huellen.push(m);
  };
  let geladen = false;
  const lade = (src) => new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = src; });
  (async () => {
    const ordner = new URL('welt/schnee/', assets), karte = await (await fetch(new URL('schnee.json', ordner))).json();
    const [eu, welt] = await Promise.all([lade(new URL(karte.europa.datei, ordner).href), lade(new URL(karte.welt.datei, ordner).href)]);
    huelle(eu, karte.europa.gebiet, 1600, true); huelle(welt, karte.welt.gebiet, 1500, false);
  })().catch((e) => console.warn('Schneekarte nicht geladen:', e)).finally(() => { geladen = true; });
  return {
    get geladen() { return geladen; }, get anzahl() { return huellen.length; },
    /** How much snow lies at the Boni now (0 … 1, bodenZustand of the world's weather): it says how much of the map shows. */
    amBoni(k) { u.u_staerke.value = kartenStaerke(k); },
    /** Each frame of the flight: the shells fade out as the camera comes down. */
    takt(weite) { const k = schneeSicht(weite); for (const m of huellen) { m.visible = k > 0.01; m.material.opacity = SCHNEE.staerke * k; } },
  };
}
