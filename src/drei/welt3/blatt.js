// Die Blattkameras (`welt.html?blatt=<name>`): sechs feste Bilder der Welt im Look `fluch`, wie in der Geschichte, aber ohne
// Google-Kacheln, ohne Oberfläche und mit angehaltener Zeit. Zweck: der Vergleich Browser gegen Godot (docs/godot/PLAN_GODOT.md,
// Look-Beweis P0): jedes Motiv aus derselben Kamera in beiden Welten. Teil von src/drei/welt3.js (nur Prüfhaken; der geteilte
// Zustand in ./zustand.js: `wz.blatt`).
//
// Oben rein rechnend (tests/blatt.test.mjs): die sechs Motive als Daten (Platzrahmen: a längs, b quer, Höhe in Metern; der
// Platz ist 25,2 × 18 m, sein Ursprung die Mitte) und `bauBlatt`, das daraus die Kamera und den Weltzustand in Meter Ost/Nord/Hoch
// um den Ursprung, in UTM 32N und im Platzrahmen macht (docs/godot/BLATTKAMERAS.json, geschrieben von tools/test/blatt.mjs).
// Unten die Seite: der Weltzustand wird gesetzt, die Zeit angehalten, die Kamera übernommen.
import { festeSonne, sonnenFlackern } from '../look3.js';
import { herzschlag } from '../puck3.js';
import { titelKamera, TITELBILD } from './start.js';
import { flugZustand } from '../erde3.js';
import { stand } from '../../welt/rig.js';
import { FOV, fovRig } from './kamera.js';
import { baueBuehne } from './buehne.js';

/** Die Größe der Bilder (Pixel) und das Seitenverhältnis, für das die Sichtfelder gelten. */
export const BLATT = Object.freeze({ breite: 1920, hoehe: 1080, fov_senkrecht_grad: FOV, nah_m: 0.3, fern_m: 4000 });

/** Der Winter der Geschichte (welt3.js, Akt 0): Wetter und Stunde, aus denen Himmel und Farbstimmung kommen. */
export const WETTER = Object.freeze({ modus: 'pick', look: 'snow', jahreszeit: 'winter', stunde: 15 });

/** Die Figur: das Kind im Winteranzug (assets/manifest.json), sichtbare Höhe in Metern vom Boden. */
export const FIGUR = Object.freeze({ kennung: 'character.kind-a.winter', hoehe_m: 1.35 });

/**
 * Die sechs Motive. Orte im Platzrahmen [a, b] (Meter; Höhen in Metern über dem Boden):
 *  - kamera `{ auge, ziel, fov }`: Position, Blickpunkt und senkrechtes Sichtfeld (Grad); `start` ist die Kamera des Startmenüs
 *    (TITELBILD, zum Zeitpunkt 0) und kommt aus `titelKamera`;
 *  - figur `{ ab }` oder null: wo das Kind steht;
 *  - welt: was die Bühne (V2) und die Teile der Welt zeigen: `tau` (getauter Kreis der Stadt: Mitte, Radius, Stärke) und `tauBoden`
 *    (Radius des Pixelbodens, den der Puck freigibt), `daemmerung` 0 … 1, `fenster` (Häuser, deren Fenster warm leuchten),
 *    `sturm` 0 … 1 (Staubsturm mit Papier), `puck` (`vergraben` | `frei` | `getragen`).
 */
export const MOTIVE = Object.freeze({
  start: { titel: 'Startmenü: graue Stadt von oben, das Herz pocht am Boni', kamera: 'titelbild', figur: null, welt: { tau: null, tauBoden: 0, daemmerung: 0, fenster: [], sturm: 0, puck: 'vergraben' } },
  boni: { titel: 'Boni im Fluch: der Platz, das Kind, das Herz in der Mitte', kamera: { auge: [-11.2, 6.8, 2.6], ziel: [1, -1, 0.9], fov: 50 }, figur: { ab: [-5.5, 2.2] }, welt: { tau: null, tauBoden: 0, daemmerung: 0, fenster: [], sturm: 0, puck: 'vergraben' } },
  strasse: { titel: 'Straße im Viertel: grau, gleichförmig, Autos unter Staub', kamera: { auge: [-25.5, -16, 2.5], ziel: [-25.5, 12, 1.7], fov: 50 }, figur: { ab: [-24.5, -3] }, welt: { tau: null, tauBoden: 0, daemmerung: 0, fenster: [], sturm: 0, puck: 'vergraben' } },
  tauen: { titel: 'Taukreis am Boni: Farbe und Pixel kommen zurück', kamera: { auge: [-11.2, 7.4, 4.0], ziel: [0, 0, 0.2], fov: 50 }, figur: { ab: [-4.5, 3.5] }, welt: { tau: { mitte: [0, 0], radius: 26, staerke: 1 }, tauBoden: 9, daemmerung: 0, fenster: [], sturm: 0, puck: 'frei' } },
  daemmerung: { titel: 'Heimweg in der Dämmerung: Fensterlicht, das Kind trägt das Herz', kamera: { auge: [-24.5, -10, 1.9], ziel: [-27, 12, 3.2], fov: 50 }, figur: { ab: [-24.2, -2.5] }, welt: { tau: null, tauBoden: 0, daemmerung: 0.9, fenster: { naechste: 14, heim: 1 }, sturm: 0, puck: 'getragen' } },
  sturm: { titel: 'Staubsturm mit Papier: nur das Herz leuchtet durch', kamera: { auge: [-10.5, 6.5, 2.8], ziel: [0, 0, 1.2], fov: 50 }, figur: { ab: [-5, 2.5] }, welt: { tau: null, tauBoden: 0, daemmerung: 0, fenster: [], sturm: 0.85, puck: 'vergraben' } },
});

export const BLATT_NAMEN = Object.freeze(Object.keys(MOTIVE));

/** Der Platzrahmen aus `locations/boni/geo/rahmen.json`: Umrechnung zwischen Platzmetern, Metern Ost/Nord und UTM 32N. */
export function platzRahmen(rahmen) {
  const [E0, N0] = rahmen.ursprung_utm32, A = rahmen.achse_a, B = rahmen.achse_b;
  const r = (v) => Math.round(v * 1000) / 1000 + 0; // (+ 0: aus −0 wird 0, die Datei kennt kein −0)
  return {
    E0, N0,
    /** [a, b, h] → [Ost, Nord, h] in Metern um den Ursprung. */
    lokal: ([a, b, h = 0]) => [a * A[0] + b * B[0], a * A[1] + b * B[1], h],
    /** [Ost, Nord, h] (um den Ursprung) → [a, b, h]. */
    platz: ([x, y, h = 0]) => [r(x * A[0] + y * A[1]), r(x * B[0] + y * B[1]), r(h)],
    /** [Ost, Nord, h] (um den Ursprung) → [E, N, h] in UTM 32N. */
    utm: ([x, y, h = 0]) => [r(E0 + x), r(N0 + y), r(h)],
  };
}

/** Das Winkelmaß der festen Sonne des Fluchs (look3.js): Richtung zur Sonne in Ost/Nord/Hoch, Kompassrichtung, Höhe. */
export function sonneDesFluchs() {
  const [x, y, z] = festeSonne(0, false), hoehe = (Math.asin(z) * 180) / Math.PI, kompass = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
  const r = (v) => Math.round(v * 1e4) / 1e4 + 0;
  return { richtung_ost_nord_hoch: [r(x), r(y), r(z)], kompass_grad: Math.round(kompass * 100) / 100, hoehe_grad: Math.round(hoehe * 100) / 100, flackern: 1, wolkenschatten: 0, wandert: false };
}

/** Die Kamera des Startmenüs zum Zeitpunkt 0 (start.js, TITELBILD): Auge und Ziel in Metern Ost/Nord/Hoch um den Ursprung. */
export function titelbildKamera(aspekt = BLATT.breite / BLATT.hoehe) {
  const k = titelKamera(0), s = flugZustand(k, k.ziel, fovRig(aspekt), aspekt), st = stand(s, aspekt);
  return { auge: st.auge, ziel: [...k.ziel], fov: FOV, ferne: 70000, sichtweite: TITELBILD.sicht, fern_stadt: true };
}

/**
 * Das Motiv `name` für den Platzrahmen `rahmen` (rahmen.json), fertig für die Seite und für die Datei der Blattkameras. Kamera und Figur
 * stehen dreifach da: lokal (Ost/Nord/Hoch um den Ursprung, wie die Welt rechnet), im Platzrahmen und in UTM 32N.
 */
export function bauBlatt(name, rahmen) {
  const m = MOTIVE[name]; if (!m) throw new Error(`Unbekanntes Blatt: ${name}`);
  const pr = platzRahmen(rahmen);
  const drei = (lok) => ({ lokal_ost_nord_hoch: lok.map((v) => Math.round(v * 1000) / 1000 + 0), platz_a_b_hoch: pr.platz(lok), utm32_ost_nord_hoch: pr.utm(lok) });
  const k = m.kamera === 'titelbild' ? titelbildKamera() : { auge: pr.lokal(m.kamera.auge), ziel: pr.lokal(m.kamera.ziel), fov: m.kamera.fov, ferne: BLATT.fern_m, sichtweite: null, fern_stadt: false };
  return {
    name, titel: m.titel,
    kamera: { auge: drei(k.auge), ziel: drei(k.ziel), fov_senkrecht_grad: k.fov, nah_m: BLATT.nah_m, fern_m: k.ferne, sichtweite_m: k.sichtweite, ferne_stadt: k.fern_stadt },
    figur: m.figur ? { kennung: FIGUR.kennung, hoehe_m: FIGUR.hoehe_m, ort: drei(pr.lokal([...m.figur.ab, 0])) } : null,
    welt: { ...m.welt, tau: m.welt.tau ? { ...m.welt.tau, mitte_lokal: pr.lokal(m.welt.tau.mitte).slice(0, 2) } : null },
  };
}

/**
 * Die angehaltene Uhr der Seite (performance.now, ms): ein fester Wert, damit alles, was die Uhr bewegt (Staubkörnchen, Fenster-
 * schimmer, Wolken, Sonnenflackern), jedes Mal gleich steht. Die Sonne flackert zu dieser Zeit nicht (`sonnenFlackern` = 1).
 */
export const FEST_MS = 600_000;

/**
 * Wann das Herz angehalten wird: die erste Bildzeit `t` ab `frueh` (ms), bei der es auf dem Höhepunkt seines ersten Schlags steht
 * (`herzschlag`, vom Start der Seite `start` an gerechnet). Das ist der Zeitstempel der Bilder (requestAnimationFrame); die Uhr der
 * Seite (performance.now) steht auf FEST_MS.
 */
export function haltZeit(start, frueh, takt = 1.15) {
  const phase = takt * 0.08 * 1000; // der erste Schlag (herzschlag: Höhepunkt bei 8 % des Taktes)
  return start + Math.max(0, Math.ceil((frueh - start - phase) / (takt * 1000))) * takt * 1000 + phase;
}

/** Der Wert des Herzschlags zur angehaltenen Zeit (Beweis, dass das Herz auf dem Höhepunkt steht). */
export const herzAmHalt = (start, t) => herzschlag((t - start) / 1000);

// ------------------------------------------------------------------ die Seite (Browser)

/** Die Fläche eines Rings (m²), Gaußsche Trapezformel: kleine Schuppen sollen nicht leuchten. */
export const flaeche = (ring) => Math.abs(ring.reduce((s, q, i) => { const r = ring[(i + 1) % ring.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;

/** Nur die Zeichenfläche (und die Schicht des Sturms, die Tafel der Messung) bleibt sichtbar. */
export const AUS = '.blatt-aus, body.blatt > *:not(#drei):not(#sturm):not(#messtafel):not(script):not(style){display:none !important} body.blatt{background:#000;overflow:hidden} body.blatt #drei{display:block !important}';

/**
 * Hält die Zeit der Seite an, auf Befehl: die Uhr (performance.now) und der Zeitstempel der Bilder (requestAnimationFrame) je auf einen
 * festen Wert. `echt` ist die wirkliche Uhr.
 */
function zeitHalter() {
  const echt = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  let uhr = null, bild = null;
  performance.now = () => uhr ?? echt();
  window.requestAnimationFrame = (fn) => raf((t) => fn(bild ?? t));
  return { echt, haltUhr(t) { uhr = t; }, haltBild(t) { bild = t; }, get uhr() { return uhr; }, get bild() { return bild; } };
}

/** Ein deterministischer Zufall (mulberry32) für den Staubsturm: das Blatt zeigt jedes Mal dieselben Blätter. */
function saat(s) { return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * Der Weltzustand der Motive, umschaltbar: das Blatt setzt einen (starteBlatt), die Messung (messablauf.js) schaltet durch alle. `setze(spez)`
 * stellt Taukreis, Dämmerung, Figur, Herz, Pixelboden und ferne Stadt auf das Motiv `spez` (bauBlatt). Gibt { buehne, setze, ferne,
 * kameraSetzen, fensterAn, herzWahl, traeger } zurück. `wz`: der geteilte Zustand; `haeuser`: die Häuser (welt3.js); `rahmen`: rahmen.json.
 */
export async function bauWelt(wz, { figurWechseln, haeuser, rahmen }) {
  const { THREE } = wz, buehne = baueBuehne(wz, { figurWechseln }), stadt = wz.stadt, pr = platzRahmen(rahmen);
  stadt?.wolken?.(0); // (keine Wolkenschatten: das Bild soll jedes Mal gleich sein)
  let ferneAn = false, tauWar = false, tauBoden = null, figurKennung = null, zustandJetzt = null;
  const pucks = {}, gelichtet = new Set();

  /** Die ferne Stadt (das Startmenü: weit oben über der Stadt) an oder aus. */
  const ferne = (an, sichtweite = null) => {
    if (!stadt) return;
    if (an) { stadt.fern = true; wz.weitSicht = true; stadt.sichtweite = sichtweite; wz.fern.landen(600); ferneAn = true; }
    else if (ferneAn) { stadt.fern = false; wz.weitSicht = false; stadt.sichtweite = null; wz.fern.landen(60); wz.fern.schleier.visible = false; document.body.classList.remove('unterwolken'); wz.himmelSetze(); ferneAn = false; }
  };
  /** Die Perspektivkamera `kam` auf `k` = { auge, ziel (Meter Ost/Nord/Hoch), fov (senkrecht, Grad), nah, fern (m) }. */
  const kameraSetzen = (kam, k) => {
    kam.fov = k.fov; kam.aspect = wz.flaeche.w / Math.max(1, wz.flaeche.h); kam.near = k.nah; kam.far = k.fern; kam.updateProjectionMatrix();
    kam.position.copy(wz.inSzene(k.auge)); kam.lookAt(wz.inSzene(k.ziel)); return kam;
  };
  /** Das Herz in einem Zustand (vergraben | frei | getragen): das der Welt, für weitere Zustände eigene, immer nur eins sichtbar. */
  const herzWahl = async (zustand) => {
    const { startePuck3 } = await import('../puck3.js');
    let p = pucks[zustand];
    if (!p) {
      if (!Object.keys(pucks).length && wz.ball) p = wz.ball; else { p = startePuck3({ THREE }); wz.welt.add(p.gruppe); }
      if (zustand === 'frei') p.frei();
      if (zustand === 'getragen') { p.tragen(true); p.traegerLicht(true); }
      if (zustand === 'vergraben') p.stufe(0);
      pucks[zustand] = p;
    }
    for (const q of Object.values(pucks)) q.gruppe.visible = q === p;
    wz.ball = p; zustandJetzt = zustand;
    return p;
  };
  /** Die Fenster: die nächsten Häuser um die Figur des Motivs leuchten, das Heimathaus am wärmsten (V2 fensterLicht). */
  const fensterAn = (spez) => {
    const w = spez.welt;
    if (!w.fenster?.naechste || !stadt || gelichtet.has(spez.name)) return;
    gelichtet.add(spez.name);
    const mitte = wz.zuLokal(spez.figur.ort.platz_a_b_hoch.slice(0, 2)), mittelpunkt = (h) => { const r = h.ring, n = r.length; return [r.reduce((s, q) => s + q[0], 0) / n, r.reduce((s, q) => s + q[1], 0) / n]; }; // (der Ring der Häuser ist schon in Metern Ost/Nord um den Ursprung)
    const nah = haeuser.liste.filter((h) => flaeche(h.ring) > 120).map(mittelpunkt).map((p) => ({ p, d: Math.hypot(p[0] - mitte[0], p[1] - mitte[1]) })).filter((x) => x.d > 6).sort((a, b) => a.d - b.d).slice(0, w.fenster.naechste);
    nah.forEach((x, i) => buehne.fensterLicht(x.p, true, i < w.fenster.heim ? { radius: 18, leute: true, schimmer: 0.5 } : { radius: 12, leute: true, schimmer: i % 2 ? 0.4 : 0.2 }));
    w.fenster_haeuser = nah.map((x, i) => ({ heim: i < w.fenster.heim, radius_m: i < w.fenster.heim ? 18 : 12, lokal_ost_nord: x.p.map((v) => Math.round(v * 10) / 10), platz_a_b: pr.platz([...x.p, 0]).slice(0, 2), utm32_ost_nord: pr.utm([...x.p, 0]).slice(0, 2) }));
  };
  /** Die Welt auf das Motiv `spez` stellen (Taukreis, Dämmerung, ferne Stadt, Figur, Herz, Pixelboden, Fenster). */
  const setze = async (spez) => {
    const w = spez.welt, k = spez.kamera;
    if (stadt) {
      if (k.ferne_stadt) ferne(true, k.sichtweite_m); else ferne(false);
      if (w.tau) { buehne.tauen({ x: w.tau.mitte_lokal[0], y: w.tau.mitte_lokal[1], radius: w.tau.radius, staerke: w.tau.staerke }); tauWar = true; }
      else if (tauWar) { buehne.tauen({ radius: 0 }); tauWar = false; }
      buehne.daemmerung(w.daemmerung);
    }
    wz.figurDa = !!spez.figur;
    if (spez.figur) {
      if (figurKennung !== spez.figur.kennung) { await figurWechseln(spez.figur.kennung); figurKennung = spez.figur.kennung; }
      const f = spez.figur.ort.platz_a_b_hoch; wz.z.ab = [f[0], f[1]]; wz.z.ziel = null; wz.z.rechts = true;
    }
    const ball = await herzWahl(w.puck);
    if (w.puck === 'getragen') ball.nacht(w.daemmerung);
    if (w.tauBoden > 0 || tauBoden) {
      if (!tauBoden && w.tauBoden > 0) {
        const boden = await wz.pixelBoden;
        if (boden) { const { tauKreise } = await import('../winter3.js'); tauBoden = tauKreise(THREE, boden); wz.geschichteGruppe.add(tauBoden.mesh); }
      }
      if (tauBoden) { tauBoden.setze(w.tauBoden > 0 ? [{ mitte: [0, 0], radius: w.tauBoden }] : []); tauBoden.mesh.visible = w.tauBoden > 0; }
    }
    fensterAn(spez);
  };
  return { buehne, setze, ferne, kameraSetzen, fensterAn, herzWahl, traeger: () => (zustandJetzt === 'getragen' ? { ort: wz.zuLokal(wz.z.ab), rechts: wz.z.rechts } : null) };
}

/** Die Kamera eines Motivs (bauBlatt) für `kameraSetzen`. */
export const kameraVon = (spez) => ({ auge: spez.kamera.auge.lokal_ost_nord_hoch, ziel: spez.kamera.ziel.lokal_ost_nord_hoch, fov: spez.kamera.fov_senkrecht_grad, nah: spez.kamera.nah_m, fern: spez.kamera.fern_m });

/**
 * Das Blatt auf der Seite: setzt den Weltzustand, die Kamera und die angehaltene Zeit. `wz`: der geteilte Zustand (zustand.js),
 * `welt`: `{ figurWechseln, haeuser, rahmen (rahmen.json) }`; die Bühne (V2) baut es selbst. Setzt `wz.blatt` und gibt es zurück; `wz.blatt.fertig`
 * wird wahr, wenn das Bild steht, `wz.blatt.spez` ist die Beschreibung (bauBlatt) mit dem, was wirklich gezeichnet wurde.
 */
export async function starteBlatt(wz, { figurWechseln, haeuser, rahmen }) {
  const { THREE, Q } = wz, name = Q.get('blatt') || 'start';
  if (!MOTIVE[name]) { wz.melde(`Blatt „${name}“ gibt es nicht: ${BLATT_NAMEN.join(', ')}`); throw new Error(`Unbekanntes Blatt: ${name}`); }
  const spez = bauBlatt(name, rahmen), w = spez.welt;
  document.head.append(Object.assign(document.createElement('style'), { textContent: AUS }));
  document.body.classList.add('blatt'); document.body.classList.remove('laedt');
  const zeit = zeitHalter();
  const blatt = (wz.blatt = { name, spez, fertig: false, zeit, traeger: () => null, kamera: null });
  const welt = await bauWelt(wz, { figurWechseln, haeuser, rahmen });
  // ---- die Kamera: eine Perspektivkamera, wie sie die Spezifikation beschreibt (senkrechtes Sichtfeld, Seitenverhältnis des Fensters)
  const k = kameraVon(spez);
  blatt.kamera = (kam) => welt.kameraSetzen(kam, k);
  // ---- die Welt: der Fluch (Akt 0, welt3.js) steht schon; hier die Teile dieses Motivs
  await welt.setze(spez);
  blatt.traeger = welt.traeger;
  // ---- die Zeit: die Uhr sofort angehalten, die Bildzeit ein paar Bilder später (das Herz steht auf dem Höhepunkt seines Schlags)
  zeit.haltUhr(FEST_MS); // (die Fenster gehen im Lauf von etwa 11 s an, von der Seitenzeit 0 an gerechnet: bei 600 s sind sie ganz an)
  // ---- der Sturm: seine Schicht über dem Bild, mit festem Zufall und festen Schritten (30 je Sekunde) bis zum Bild
  let sturmFertig = !(w.sturm > 0), bilder = 0;
  const sturmLauf = async () => {
    const { starteSturm3 } = await import('../sturm3.js'), sturm = starteSturm3({ lautstaerke: () => 0 }), zufall = Math.random;
    Math.random = saat(20261201);
    try {
      sturm.richtung(1, 0.12); sturm.schneit(false); sturm.sturm(w.sturm, 0);
      const f = wz.zumBildPunkt?.([...wz.zuLokal(spez.figur.ort.platz_a_b_hoch.slice(0, 2)), 0.7]), h = wz.zumBildPunkt?.([0, 0, 0.1]);
      for (let i = 0; i < 300; i++) sturm.takt(1 / 30, { figur: f, lichter: h ? [{ x: h.x, y: h.y, r: 120, a: 0.9 }] : [], funken: [], spur: [] });
    } finally { Math.random = zufall; }
    sturmFertig = true;
  };
  const projiziert = new THREE.Vector3();
  wz.zumBildPunkt = ([x, y, h]) => { if (!wz.kameraJetzt) return null; projiziert.copy(wz.inSzene([x, y, h])).project(wz.kameraJetzt); return { x: ((projiziert.x + 1) / 2) * wz.flaeche.w, y: ((1 - projiziert.y) / 2) * wz.flaeche.h }; };
  wz.nachBild.push(() => {
    bilder++;
    if (bilder === 3 && !sturmFertig) sturmLauf();
    if (bilder === 4) zeit.haltBild(haltZeit(wz.startZeit, zeit.echt()));
    if (bilder === 12 && sturmFertig) {
      blatt.fertig = true;
      blatt.stand = { uhr_ms: zeit.uhr, herz: Math.round(herzAmHalt(wz.startZeit, zeit.bild) * 1000) / 1000, kamera_gezeichnet: wz.kameraJetzt && { auge_lokal_ost_nord_hoch: [wz.kameraJetzt.position.x, -wz.kameraJetzt.position.z, wz.kameraJetzt.position.y].map((v) => Math.round(v * 1000) / 1000 + 0), fov_senkrecht_grad: wz.kameraJetzt.fov, seitenverhaeltnis: Math.round(wz.kameraJetzt.aspect * 1000) / 1000 } };
    }
  });
  if (window.welt3) window.welt3.blatt = blatt; // (tools/test/blatt.mjs und die Prüfung lesen es dort)
  return blatt;
}
