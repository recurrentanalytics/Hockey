// Das Hockeyspiel auf dem Platz der Three.js-Probe (welt-three.html), Schritt 1 von docs/UMZUG-THREE.md.
// Wie in der CesiumJS-Welt (src/welt/welt.js, betrete/spielkamera/toCss): Das Spiel zeichnet seine Figuren auf seine
// eigene durchsichtige Leinwand (#screen) und fragt die Welt nur, wo ein Punkt in Spielmetern auf dem Bildschirm liegt
// (globalThis.BONI_3D.toCss). Die Welt stellt dafür die feste Spielkamera: der Zaun füllt die Breite, 60° von oben.
// Oben rein rechnend (tests/spiel3.test.mjs), unten die Seite.

/** Die feste Spielkamera, wie in der Welt: 20° Bildwinkel quer, wie weit der Zaun die Breite füllt (quer, hoch). */
export const SPIELKAMERA = { fov: 20, fuellt: { quer: 0.84, hoch: 0.95 }, hub: 0.025 };

/**
 * Wo die Spielkamera steht. `ort`: locations/boni/ort.js (blick.richtung, blick.neigung von der Senkrechten, zaun.laenge);
 * `aspekt`: Breite durch Höhe des Bildes. Gibt in Platzmetern (a längs, b quer) das Ziel, dazu Kurs und Neigung
 * unter die Waagrechte in Grad, den Abstand in Metern und den senkrechten Bildwinkel in Grad (Three.js zählt senkrecht).
 */
export function spielBlick(ort, aspekt) {
  const breite = ort.zaun.laenge / (aspekt >= 1 ? SPIELKAMERA.fuellt.quer : SPIELKAMERA.fuellt.hoch);
  const halb = (SPIELKAMERA.fov / 2) * (Math.PI / 180);
  return {
    ziel: [0, breite * SPIELKAMERA.hub], // a little beyond the centre, so the court sits just below the middle
    kurs: ort.blick.richtung, neigung: 90 - ort.blick.neigung,
    abstand: breite / (2 * Math.tan(halb)),
    fovSenkrecht: (2 * Math.atan(Math.tan(halb) / aspekt) * 180) / Math.PI, // the width keeps its 20°, in either format
    breite,
  };
}

/** Das Auge einer Kamera, die aus `abstand` Metern unter `neigung` Grad mit dem Kurs `kurs` auf `ziel` (x Ost, y Nord, z hoch) schaut. */
export function augeVor(ziel, kurs, neigung, abstand) {
  const k = (kurs * Math.PI) / 180, p = (neigung * Math.PI) / 180;
  return [ziel[0] - Math.sin(k) * Math.cos(p) * abstand, ziel[1] - Math.cos(k) * Math.cos(p) * abstand, (ziel[2] ?? 0) + Math.sin(p) * abstand];
}

/**
 * Spielmeter → Szene der Probe, als 4×4 spaltenweise. Das Spiel rechnet x längs des Platzes (Achse a), y zur Kamera
 * hin (gegen Achse b), z hoch; die Szene x Ost, y hoch, z Süd (welt3.js, inSzene). `A`, `B`: die Achsen des Platzes
 * in Ost/Nord (rahmen.json).
 */
export function spielZuSzene(A, B) {
  // east = x·A0 − y·B0 · north = x·A1 − y·B1 · up = z; scene = (east, up, −north)
  return [A[0], 0, -A[1], 0, -B[0], 0, B[1], 0, 0, 1, 0, 0, 0, 0, 0, 1];
}

/** Ein Punkt durch eine spaltenweise 4×4-Projektion zu Bildschirmpunkten (CSS) in einem Bild von w × h. */
export function zuBild(m, [x, y, z], w, h) {
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  return { x: ((cx / cw + 1) / 2) * w, y: ((1 - cy / cw) / 2) * h };
}

/**
 * Steht ein Ding (Bildrechteck `ding`, Abstand zur Kamera `weit`) vor dem Platz (Bildrechteck `platz`, Abstand
 * `platzWeit`)? Dann verdeckt es das Spiel. Rechtecke als [links, oben, rechts, unten].
 */
export const verdeckt = (ding, weit, platz, platzWeit) =>
  weit < platzWeit && ding[0] < platz[2] && ding[2] > platz[0] && ding[1] < platz[3] && ding[3] > platz[1];

// ------------------------------------------------------------------ the page (browser)

/**
 * Das Spiel an die Probe hängen. `zuLokal`: Platzmeter → Meter Ost/Nord; `inSzene`: [Ost, Nord, hoch] → Szene;
 * `ort`: locations/boni/ort.js; `baeume`: [{ batch, i, args }] der Bäume (versteckt, solange sie den Platz verdecken);
 * `beiWechsel(imSpiel)`: die Probe blendet ihre Bedienung aus und ein.
 * Gibt { betrete(), herausfordern(onFinish), verlasse(), get imSpiel, kamera, takt() }: `herausfordern` beginnt die
 * Herausforderung des Nachmittags (src/welt/nachmittag.js) ohne Menü, und nach ihr geht es zurück ins Viertel.
 */
export function starteSpiel3({ THREE, ort, A, B, zuLokal, inSzene, baeume = [], beiWechsel = () => {}, fern = () => 4000 }) {
  const kamera = new THREE.PerspectiveCamera(20, 1, 1, 4000);
  const zuSzene = new THREE.Matrix4().fromArray(spielZuSzene(A, B)), matrix = new THREE.Matrix4();
  let imSpiel = false, geladen = false, vorbei = false, menue = null, rink = null, naechstes = null, direkt = false; // naechstes: the challenge waiting; direkt: past the menu once
  const B3 = (globalThis.BONI_3D ??= { pausiert: true });

  function stelle() {
    const w = innerWidth, h = innerHeight, b = spielBlick(ort, w / Math.max(1, h));
    const ziel = [...zuLokal(b.ziel), 0];
    kamera.fov = b.fovSenkrecht; kamera.aspect = w / h; kamera.near = 1; kamera.far = fern();
    kamera.position.copy(inSzene(augeVor(ziel, b.kurs, b.neigung, b.abstand)));
    kamera.lookAt(inSzene(ziel));
    kamera.updateProjectionMatrix(); kamera.updateMatrixWorld();
    matrix.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse).multiply(zuSzene);
  }
  B3.toCss = (x, y, z) => zuBild(matrix.elements, [x, y, z], innerWidth, innerHeight);

  // trees between the camera and the court step aside for the match, as in the world
  const weg = [];
  function raeume(an) {
    for (const t of weg.splice(0)) t.batch.setze(t.i, t.args);
    if (!an) return;
    const p = (q) => { const v = inSzene(q).project(kamera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; };
    const ecken = [[-12.6, -9], [12.6, -9], [12.6, 9], [-12.6, 9]].flatMap(([a, b]) => { const l = zuLokal([a, b]); return [p([...l, 0]), p([...l, 2.5])]; });
    const platz = [Math.min(...ecken.map((e) => e[0])), Math.min(...ecken.map((e) => e[1])), Math.max(...ecken.map((e) => e[0])), Math.max(...ecken.map((e) => e[1]))];
    const auge = kamera.position, platzWeit = inSzene([...zuLokal([0, 9]), 0]).distanceTo(auge); // the near fence
    for (const t of baeume) {
      const [x, y] = t.args.ort, r = t.args.w / 2, q = [p([x, y, 0]), p([x, y, t.args.h]), p([x - r, y, t.args.h / 2]), p([x + r, y, t.args.h / 2]), p([x, y - r, t.args.h / 2]), p([x, y + r, t.args.h / 2])];
      const ding = [Math.min(...q.map((e) => e[0])), Math.min(...q.map((e) => e[1])), Math.max(...q.map((e) => e[0])), Math.max(...q.map((e) => e[1]))];
      if (verdeckt(ding, inSzene([x, y, 0]).distanceTo(auge), platz, platzWeit)) { weg.push(t); t.batch.setze(t.i, { ...t.args, w: 0, h: 0 }); }
    }
  }

  function neuesMatch(app) {
    app.scenes.length = 0;
    vorbei = false;
    if (naechstes && rink) { // the challenge of the afternoon: straight into a short match, back into the quarter after it (as welt.js)
      const { regeln, schwierigkeit, titel, onFinish } = naechstes; naechstes = null;
      app.push(new rink.RinkScene(app, { title: titel, mode: 'ai', humans: [{ controller: 'any', side: 'home' }], regeln, schwierigkeit,
        onFinish: (ergebnis) => { vorbei = true; verlasse(); onFinish?.(ergebnis); } }));
      return;
    }
    naechstes = null;
    const m = new menue.MainMenuScene(app, { onBack: () => B3.zurWelt() });
    app.push(m);
    if (direkt) { direkt = false; m.start(); } // (?anpfiff: as if „LOS GEHTS“ were pressed; after the match, the menu)
  }
  async function betrete({ sofort = false } = {}) {
    if (imSpiel) return;
    direkt = sofort;
    imSpiel = true; beiWechsel(true);
    stelle(); raeume(true);
    B3.pausiert = false;
    if (!geladen) {
      geladen = true;
      [menue, rink] = await Promise.all([import('../scenes/mainMenu.js'), import('../scenes/rink.js')]);
      B3.start = neuesMatch;                     // main.js calls this instead of showing the title
      B3.zurWelt = () => { vorbei = true; verlasse(); };
      await import('../main.js');
    } else if (vorbei) neuesMatch(globalThis.app);
    document.getElementById('screen')?.focus({ preventScroll: true });
  }
  function verlasse() {
    if (!imSpiel) return;
    imSpiel = false; B3.pausiert = true; // the match sleeps where it was
    try { globalThis.app?.audio?.setAmbient?.(false); } catch { /* no sound running */ }
    raeume(false); beiWechsel(false);
  }
  addEventListener('resize', () => { if (imSpiel) { stelle(); raeume(true); } });
  return {
    betrete, verlasse, kamera,
    /** The challenge (nachmittag.js, HERAUSFORDERUNG and what to do after it): a short match without the menu. */
    herausfordern(spiel) { naechstes = spiel; vorbei = true; return betrete(); },
    /** The trees were dressed anew (welt3.js kleideBaeume): the ones before the court step aside again, during a match. */
    baeumeNeu() { if (!imSpiel) return; weg.length = 0; raeume(true); },
    get imSpiel() { return imSpiel; },
    /** Je Bild im Spiel: die Kamera steht fest; nur die Ferne folgt, wenn die Google-Kacheln an- oder ausgehen. */
    takt() { if (kamera.far !== fern()) stelle(); },
  };
}
