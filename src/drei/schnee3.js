// Deutschland im Anflug (welt.html, nur in der Geschichte): fahl und grau und ganz verschneit, der Rest der Welt ist der
// normale Globus (docs/bibel/ENTSCHEIDUNGEN.md, E1, 30.11. abends: nur hier ist es seltsam); jenseits der Grenze
// verblasst der Schnee langsam, die Städte der Nachbarn behalten ein wenig länger davon (keine harte Kante). Eine Decke
// über dem Land, vorab gebacken (tools/schnee/siedlungsschnee.mjs: die Grenze aus Natural Earth, die Städte heller nach den
// Nachtlichtern der Erde), als Hülle über dem Satellitenbild, auf dem Video des Anflugs wie auf der live gezeichneten
// Erde. Sie verblasst, wenn die Kamera tief kommt (dann zeigt die Welt ihren eigenen Schnee). Oben rein rechnend
// (tests/schnee3.test.mjs), unten die Seite.

/** Die Hülle: wie hoch sie verblasst, wie deckend. */
export const SCHNEE = {
  bis: [9000, 3500],                // the cover fades from 9 km down to 3.5 km (below, the camera is over the city)
  staerke: 0.9,                     // how much it covers the satellite picture (a little of the land shows through)
};

/** Das Land: sein Gebiet [w, s, e, n] in Grad (Deutschland und rund 300 km drumherum), die Größe eines Bildpunkts, die
 * Farben, die Lichter der Städte, und wie weit der Schnee über die Grenze strahlt (30.11.: keine harte Kante). */
export const LAND = {
  gebiet: [1.5, 44.5, 20.0, 58.0],
  grad: 0.0125,                     // about 0.85 × 1.4 km a pixel
  grau: [0.79, 0.81, 0.84],         // pale, cool snow-grey
  hell: [0.95, 0.955, 0.965],       // the towns: whiter
  hellAb: 0.05, hellVoll: 0.22,     // yellowness of the night lights from which a place is a town, and fully
  rand: 2,                          // pixels over which the cover is softened at the border
  ueber: 40,                        // km beyond the border over which the snow fades out (land and sea alike)
  staedte: 200,                     // km beyond the border to which lit towns keep a little snow
  staedteStaerke: 0.45,             // how much snow such a town keeps right at the border
};

/** Wie viele Grad eine Kachel der Stufe z deckt (NASA GIBS, EPSG:4326). */
export const kachelGrad = (z) => 288 / 2 ** z;

/** Die Kacheln [x, y] der Stufe z, die das Gebiet [w, s, e, n] (Grad) decken; x von −180° nach Osten, y von +90° nach Süden. */
export function kachelnFuer(z, [w, s, e, n]) {
  const g = kachelGrad(z), aus = [];
  for (let y = Math.floor((90 - n) / g); y * g < 90 - s; y++) for (let x = Math.floor((w + 180) / g); x * g < e + 180; x++) aus.push([x, y]);
  return aus;
}

/** Wie viel eines Bildpunkts innerhalb der Ringe liegt (gerade-ungerade, Länge/Breite), W × H über [w, s, e, n], `ueber` Proben je Richtung. */
export function innen(ringe, [w, s, e, n], W, H, ueber = 3) {
  const aus = new Float32Array(W * H), kanten = [];
  for (const r of ringe) for (let i = 0; i < r.length; i++) kanten.push([r[i], r[(i + 1) % r.length]]);
  for (let y = 0; y < H * ueber; y++) {
    const lat = n - ((y + 0.5) / (H * ueber)) * (n - s), xs = [];
    for (const [[x1, y1], [x2, y2]] of kanten) if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + ((lat - y1) * (x2 - x1)) / (y2 - y1));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.floor(((xs[k] - w) / (e - w)) * W * ueber)), b = Math.min(W * ueber, Math.ceil(((xs[k + 1] - w) / (e - w)) * W * ueber));
      for (let x = a; x < b; x++) aus[Math.floor(y / ueber) * W + Math.floor(x / ueber)] += 1 / (ueber * ueber);
    }
  }
  return aus;
}

/** A box blur of radius r over w × h (summed-area table), as means. */
function verwische(werte, w, h, r) {
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let zeile = 0; for (let x = 0; x < w; x++) { zeile += werte[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + zeile; } }
  const aus = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    aus[y * w + x] = Math.max(0, (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)));
  }
  return aus;
}

const weich = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

/** Kilometres a pixel row y spans across and down, for W × H pixels over [w, s, e, n] (degrees). */
export const kmJePixelIn = ([w, s, e, n], W, H) => (y) => {
  const lat = n - ((y + 0.5) / H) * (n - s);
  return [((e - w) / W) * 111.32 * Math.cos((lat * Math.PI) / 180), ((n - s) / H) * 110.6];
};

/**
 * How far each pixel lies from the land (km): 0 where `maske` ≥ ½, else the distance to the nearest such pixel, by a
 * two-pass chamfer over the eight neighbours (each row its own kilometres across, `kmJePixel(y)` → [x, y]).
 */
export function abstand(maske, W, H, kmJePixel) {
  const d = Float32Array.from(maske, (m) => (m >= 0.5 ? 0 : Infinity));
  const km = Array.from({ length: H }, (_, y) => kmJePixel(y));
  const schau = (i, j, w) => { if (d[j] + w < d[i]) d[i] = d[j] + w; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // forwards: from the left and above
    const i = y * W + x, [kx, ky] = km[y], kd = Math.hypot(kx, ky);
    if (x > 0) schau(i, i - 1, kx);
    if (y > 0) { schau(i, i - W, ky); if (x > 0) schau(i, i - W - 1, kd); if (x < W - 1) schau(i, i - W + 1, kd); }
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { // backwards: from the right and below
    const i = y * W + x, [kx, ky] = km[y], kd = Math.hypot(kx, ky);
    if (x < W - 1) schau(i, i + 1, kx);
    if (y < H - 1) { schau(i, i + W, ky); if (x < W - 1) schau(i, i + W + 1, kd); if (x > 0) schau(i, i + W - 1, kd); }
  }
  return d;
}

/**
 * How much snow a place `d` km beyond the border keeps (0 … 1): all of it at the border, fading out over `ueber` km;
 * a lit town (`stadt` 0 … 1) keeps up to `staedteStaerke` of it, fading out over `staedte` km. Smooth, no rings.
 */
export function abstrahlen(d, stadt = 0, { ueber = LAND.ueber, staedte = LAND.staedte, staedteStaerke = LAND.staedteStaerke } = {}) {
  if (!(d > 0)) return 1;
  return Math.max(1 - weich(d / ueber), Math.min(1, stadt) * staedteStaerke * (1 - weich(d / staedte)));
}

/**
 * Die Decke über dem Land: aus der Helligkeit der Nachtlichter (0 … 1) und dem Anteil Land je Bildpunkt (0 … 1), W × H.
 * Gibt { farbe (RGB 0 … 1, W × H × 3): grau, in den Städten heller, deckung (0 … 1): das Land ganz, jenseits der Grenze
 * verblassend (abstrahlen), die Städte der Nachbarn länger }. `kmJePixel(y)`: die Größe eines Bildpunkts in km.
 */
export function landDecke(hell, maske, W, H, { grau = LAND.grau, hellFarbe = LAND.hell, hellAb = LAND.hellAb, hellVoll = LAND.hellVoll, rand = LAND.rand,
  kmJePixel = kmJePixelIn(LAND.gebiet, W, H), ...weit } = {}) {
  const stadt = verwische(Float32Array.from(hell, (b) => weich((b - hellAb) / (hellVoll - hellAb))), W, H, 1);
  const d = abstand(maske, W, H, kmJePixel), roh = new Float32Array(W * H), farbe = new Float32Array(W * H * 3);
  const stadtWeit = verwische(stadt, W, H, 3); // (beyond the border the towns as soft patches, no speckle)
  for (let i = 0; i < W * H; i++) {
    roh[i] = Math.min(1, Math.max(maske[i], abstrahlen(d[i], Math.min(1, stadtWeit[i] * 2), weit)));
    const k = Math.min(1, stadt[i] * 1.4); for (let c = 0; c < 3; c++) farbe[i * 3 + c] = grau[c] + (hellFarbe[c] - grau[c]) * k;
  }
  const deckung = rand > 0 ? verwische(roh, W, H, rand) : roh;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // (and nothing at the picture's own edge)
    const r = Math.min(x, y, W - 1 - x, H - 1 - y), i = y * W + x;
    deckung[i] = Math.min(1, deckung[i]) * (r < 4 ? r / 4 : 1); // (≤ 1: 256 would wrap round to a hole in the picture)
  }
  return { farbe, deckung };
}

/** Wie deutlich die Hülle bei `weite` Metern vom Platz zu sehen ist (1 hoch oben, 0 nah am Boden). */
export const schneeSicht = (weite, [ab, bis] = SCHNEE.bis) => Math.max(0, Math.min(1, (weite - bis) / (ab - bis)));

// ------------------------------------------------------------------ the page (browser)

/**
 * Die Decke an die Erde hängen. `gruppe`: die Erde in ECEF (erde3.js); `assets`: URL von assets/. Sie liegt in Schicht 1
 * (auch über dem Video, das nur diese Schicht zeichnet) und über allem, was die Erde zeichnet; gezeigt nur, wenn
 * `an(true)` (die Geschichte). Gibt { takt(weite), an(ja), get geladen }.
 */
export function starteSchnee3({ THREE, gruppe, assets }) {
  const huellen = [], rad = Math.PI / 180;
  let geladen = false, zeigen = false;
  const lade = (src) => new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = src; });
  (async () => {
    const ordner = new URL('welt/schnee/', assets), karte = (await (await fetch(new URL('schnee.json', ordner))).json()).deutschland;
    const bild = await lade(new URL(karte.datei, ordner).href), [w, s, e, n] = karte.gebiet;
    const t = new THREE.Texture(bild); t.colorSpace = THREE.NoColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    // a piece of a sphere: three's phi runs from longitude 180° (u = 0) eastwards, theta from the north pole
    const geo = new THREE.SphereGeometry(1, Math.max(16, Math.round((e - w) * 4)), Math.max(16, Math.round((n - s) * 4)), (w + 180) * rad, (e - w) * rad, (90 - n) * rad, (n - s) * rad);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, opacity: SCHNEE.staerke }));
    m.rotation.x = Math.PI / 2; m.scale.set(6378137 + 1200, 6356752 + 1200, 6378137 + 1200); // as the earth below (erde3.js)
    m.renderOrder = 1001; m.frustumCulled = false; m.layers.enable(1); m.visible = false;
    gruppe.add(m); huellen.push(m);
  })().catch((e) => console.warn('Deutschland-Decke nicht geladen:', e)).finally(() => { geladen = true; });
  return {
    get geladen() { return geladen; }, get anzahl() { return huellen.length; },
    /** Only in the story (act 0): the grey, snowed-in country. */
    an(ja) { zeigen = !!ja; },
    /** (kept for the world's weather: the cover is the story's, not the weather's) */
    amBoni() {},
    /** Each frame of the flight: the cover fades as the camera comes down. */
    takt(weite) { const k = schneeSicht(weite); for (const m of huellen) { m.visible = zeigen && k > 0.01; m.material.opacity = SCHNEE.staerke * k; } },
  };
}
