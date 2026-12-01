// Cameras and views of the Three.js world (part of src/drei/welt3.js; shared state in ./zustand.js).
// Behind the figure (Fahren), isometric (Iso), free over the quarter (Überblick, 'schraeg'). A change of view runs
// smoothly over the world's rig (src/welt/rig.js, fuehrung): one perspective that closes to the orthographic one as a
// dolly zoom, while the figure drives on. Only the in-between perspective (kameraW) is the rig's. Also the zoom
// levels (+ and −, the bar top left) and the overview's reach.
import { blickRueckkehr } from '../../welt/bedienung.js';
import { neigungBei } from '../../welt/spieler.js';
import { fuehrung, stand, sichtwinkel, breiteBei, RIG } from '../../welt/rig.js';
import { ISO, richtung, sichtBreite } from '../../welt/iso.js';
import { FAHREN, UEBERBLICK, stufeBei, naechsteStufe, isoName, himmelsrichtung } from '../../welt/zoomstufen.js';
import { flugTiefe } from '../erde3.js';
import { KACHELN } from '../kacheln3.js';
import { rad, merke } from './zustand.js';

/**
 * The overview's reach (30.11.): from just over the roofs out to the whole planet; beyond `fern` metres it is drawn as
 * the approach is (the earth, erde3.js), below that the white city shows round the quarter, all of Hannover
 * (ganzestadt.py); tilt from straight down to the horizon; `weg`: how far its centre may wander from the court.
 */
export const UEBER = { min: 60, max: 2.2e7, fern: 20000, stadt: 700, neigung: [0, 85], weg: 25000 };

/** The field of view (deg): the rig counts it across the wider side (as CesiumJS does), Three.js counts the height. */
export const FOV = 50;
export const fovRig = (a) => (a >= 1 ? 2 * Math.atan(Math.tan(rad(FOV) / 2) * a) : rad(FOV));
export const fovThree = (r, a) => ((a >= 1 ? 2 * Math.atan(Math.tan(r / 2) / a) : r) * 180) / Math.PI;

/** How far the overview may tilt at a distance: all the way over the city, easing to straight down from space. */
export const ueberNeigungBis = (weite) => { const k = Math.max(0, Math.min(1, (Math.log(weite) - Math.log(2e4)) / (Math.log(3e6) - Math.log(2e4)))); return UEBER.neigung[1] * (1 - k * k * (3 - 2 * k)); };

/** The overview's distance times `f`, within its reach. */
export const ueberAbstand = (abstand, f) => Math.min(UEBER.max, Math.max(UEBER.min, abstand * f));
/** The overview's tilt plus `d` degrees, within its reach. */
export const ueberNeigung = (neigung, d) => Math.min(UEBER.neigung[1], Math.max(UEBER.neigung[0], neigung + d));
/** The overview's centre moved by [x, y] metres; it stays over Hannover (within UEBER.weg of the court). */
export const ueberZiel = (ziel, [x, y]) => { const l = Math.hypot(ziel[0] + x, ziel[1] + y), k = l > UEBER.weg ? UEBER.weg / l : 1; return [(ziel[0] + x) * k, (ziel[1] + y) * k, 0]; };

/** The cameras, the views and the zoom levels. Sets wz.ansicht and wz.flaeche; returns what the other parts call. */
export function starteKamera(wz) {
  const { THREE, Q, frame, inSzene, zuLokal } = wz;
  const $ = (id) => document.getElementById(id);
  const kameraP = new THREE.PerspectiveCamera(50, 1, 0.5, 4000), kameraO = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 5000), kameraW = new THREE.PerspectiveCamera(50, 1, 1, 4000);
  wz.ansicht = Q.get('sicht') === 'iso' || Q.get('sicht') === 'schraeg' ? Q.get('sicht') : !Q.has('sicht') && merke(ISO.schluessel) === 'iso' ? 'iso' : 'fahren';
  wz.blick ??= { neig: 0, ruhe: 0 }; // the look-round tilt of one finger in the driving view (bedienung.js, BLICK)
  const fahrNeigung = () => Math.min(85, Math.max(2, neigungBei(wz.abstand) + wz.blick.neig));
  const ueberZoom = (f) => { wz.ueber.abstand = ueberAbstand(wz.ueber.abstand, f); };
  const ueberKippen = (d) => { wz.ueber.neigung = ueberNeigung(wz.ueber.neigung, d); };
  const ueberSchieben = (d) => { wz.ueber.ziel = ueberZiel(wz.ueber.ziel, d); };
  const fern = () => (wz.weitSicht ? 70000 : wz.kacheln?.istAn ? KACHELN.fern : 4000);
  // the window's size, kept: reading innerWidth in the frame can make the browser lay the page out first (the profile
  // had aspekt at 77 ms of its own at the start)
  const flaeche = wz.flaeche;
  flaeche.w = innerWidth; flaeche.h = innerHeight;
  addEventListener('resize', () => { flaeche.w = innerWidth; flaeche.h = innerHeight; });
  const aspekt = () => flaeche.w / Math.max(1, flaeche.h);
  /** What a view shows now, in the rig's terms (local metres east/north/up, compass degrees). */
  const kamPunkt = () => { const f = zuLokal(wz.z.ab); return [f[0] + wz.gleit[0], f[1] + wz.gleit[1]]; };
  function zustand(name) {
    const f = kamPunkt(), a = aspekt(), ueber = wz.ueber;
    if (name === 'iso') return { ziel: [f[0] + wz.isoVersatz[0], f[1] + wz.isoVersatz[1], 0], kurs: richtung(frame.kompassrichtung_b_grad, wz.dreh), neigung: ISO.neigung, breite: sichtBreite(flaeche.w, ISO.stufen[wz.stufe]), fov: RIG.fovMin, ortho: true };
    if (name === 'schraeg') return { ziel: [...ueber.ziel], kurs: ueber.kurs, neigung: ueber.neigung, breite: breiteBei(ueber.abstand, fovRig(a), a), fov: fovRig(a), ortho: false };
    return { ziel: [f[0], f[1], 1], kurs: wz.kurs, neigung: fahrNeigung(), breite: breiteBei(wz.abstand, fovRig(a), a), fov: fovRig(a), ortho: false };
  }
  const fahrt = fuehrung({ lese: () => wz.flugJetzt ?? zustand(wz.ansicht), setze: (s) => { wz.wechselZustand = s; }, gesten: () => null, sperre() {}, gib() {}, ruhe() {} });
  /** A perspective camera for a rig state (the one in between two views). */
  function perspektive(kam, s) {
    const a = aspekt(), { auge, abstand: d } = stand(s, a);
    kam.fov = fovThree(sichtwinkel(s), a); kam.aspect = a; kam.near = Math.max(0.5, d * 0.05); kam.far = d + fern();
    kam.updateProjectionMatrix();
    kam.position.copy(inSzene(auge)); kam.lookAt(inSzene(s.ziel));
    return kam;
  }
  // ---- the skate camera's feel: a little nearer and lower the faster the figure goes, a wider view in a sprint, a slight
  // lean into turns and a nod as a hockey stop bites. Small, soft (filtered over about a sixth of a second) and only behind
  // the figure; ?ruhig keeps the camera still for children who get queasy
  const ruhig = Q.has('ruhig') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, sg = { naeher: 1, tief: 0, weiter: 0, rollen: 0, nicken: 0, zeit: 0, weg: null };
  const SKATE_KAM = { naeher: 0.1, tief: 0.25, weiter: 7, rollen: rad(3), nicken: 1.8 };
  function skateGefuehl() {
    const jetzt = performance.now(), dt = Math.min(0.1, Math.max(0, (jetzt - (sg.zeit || jetzt)) / 1000)); sg.zeit = jetzt;
    if (ruhig || !wz.z.skates) return sg; // (only on inline skates, a later feature: walking keeps the camera as it was)
    const z = wz.z, v = z.vel ?? [0, 0], tempo = z.tempo ?? 0, r = Math.min(1.6, tempo / 5.5);
    const weg = tempo > 1 ? Math.atan2(v[1], v[0]) : null;
    let drehung = 0;
    if (weg !== null && sg.weg !== null && dt > 0) { let d = weg - sg.weg; d = Math.atan2(Math.sin(d), Math.cos(d)); drehung = d / dt; }
    sg.weg = weg;
    const ziel = {
      naeher: 1 - SKATE_KAM.naeher * Math.min(1, r), tief: SKATE_KAM.tief * Math.min(1, r),
      weiter: SKATE_KAM.weiter * Math.max(0, Math.min(1, (r - 1) / 0.6)),
      rollen: Math.max(-1, Math.min(1, drehung * 0.6)) * SKATE_KAM.rollen * Math.min(1, r), // (court axes: a turn to the left leans left)
      nicken: z.lauf?.stoppt ? SKATE_KAM.nicken : 0,
    };
    const k = 1 - Math.exp(-6 * dt);
    for (const n of Object.keys(ziel)) sg[n] += (ziel[n] - sg[n]) * k;
    return sg;
  }
  function stelleKamera() {
    if (wz.blatt) return wz.blatt.kamera(kameraP); // (?blatt: the fixed camera of the sheet, blatt.js)
    if (fahrt.laeuft && wz.wechselZustand) return perspektive(kameraW, wz.wechselZustand);
    if (wz.flugJetzt) { // the approach: from space down to the court; deep enough for the whole earth behind it
      const k = perspektive(kameraW, wz.flugJetzt), t = flugTiefe(stand(wz.flugJetzt, aspekt()).abstand);
      k.near = t.near; k.far = t.far; k.updateProjectionMatrix();
      k.layers.mask = wz.anflugVideo?.verdeckt ? (wz.anflugVideo.dom ? 0 : 2) : 3; // under the video only its own layer (the video, the snow); then the whole world (as a page element: nothing under it)
      return k;
    }
    const breitePx = flaeche.w, h = flaeche.h, f = kamPunkt();
    if (wz.ansicht === 'fahren') {
      const g = skateGefuehl(); // (speed you can feel: docs/hockey/PLAN.md, Stufe C; ?ruhig leaves it out)
      const p = rad(fahrNeigung() + g.nicken), k = rad(wz.kurs), ziel = [f[0], f[1], 1 - g.tief], abstand = wz.abstand * g.naeher; // (the tilt from the touch camera, Welle 2a, plus the skating feel)
      const auge = [ziel[0] - Math.sin(k) * Math.cos(p) * abstand, ziel[1] - Math.cos(k) * Math.cos(p) * abstand, ziel[2] + Math.sin(p) * abstand];
      kameraP.fov = FOV + g.weiter; kameraP.aspect = breitePx / h; kameraP.near = 0.5; kameraP.far = fern(); kameraP.updateProjectionMatrix();
      kameraP.position.copy(inSzene(auge)); kameraP.lookAt(inSzene(ziel));
      if (g.rollen) kameraP.rotateZ(g.rollen);
      return kameraP;
    }
    if (wz.ansicht === 'schraeg') return perspektive(kameraP, zustand('schraeg'));
    const hd = rad(richtung(frame.kompassrichtung_b_grad, wz.dreh)), p = rad(ISO.neigung), breite = sichtBreite(breitePx, ISO.stufen[wz.stufe]);
    wz.breiteJetzt = breite;
    const weit = Math.max(900, breite * 1.5); // far enough back that the lower edge of a wide view is not behind the eye
    const m = [f[0] + wz.isoVersatz[0], f[1] + wz.isoVersatz[1]];
    const auge = [m[0] - Math.sin(hd) * Math.cos(p) * weit, m[1] - Math.cos(hd) * Math.cos(p) * weit, Math.sin(p) * weit];
    Object.assign(kameraO, { left: -breite / 2, right: breite / 2, top: (breite * h) / breitePx / 2, bottom: -(breite * h) / breitePx / 2, near: 1, far: weit + (wz.kacheln?.istAn ? KACHELN.fern : 5000) });
    kameraO.updateProjectionMatrix();
    kameraO.position.copy(inSzene(auge)); kameraO.lookAt(inSzene([m[0], m[1], 0]));
    return kameraO;
  }
  /** The bearing the screen is turned to: keys and the stick mean the screen, also while a change of view runs. */
  const bildKurs = () => (fahrt.laeuft && wz.wechselZustand ? wz.wechselZustand.kurs : wz.ansicht === 'fahren' ? wz.kurs : wz.ansicht === 'iso' ? richtung(frame.kompassrichtung_b_grad, wz.dreh) : wz.ueber.kurs);
  const ansichtJetzt = () => fahrt.wohin ?? wz.ansicht;
  // what the approach still has to tidy when its last change of view is cut short by another (wz.nachFlug: the cinema
  // bars, the earth, the cloud deck: gone even if the change after „Losfahren“ never ends; every change of camera
  // calls it, also the story's own cues, which cut that change short at once: 30.11., the bars stayed)
  const flugAufraeumen = () => { if (wz.nachFlug) { const f = wz.nachFlug; wz.nachFlug = null; f(); } };
  function view(name) {
    if (wz.spiel.imSpiel || name === ansichtJetzt()) return;
    flugAufraeumen();
    if (name === 'iso' || name === 'fahren') merke(ISO.schluessel, name === 'iso' ? 'iso' : 'a'); // remembered for the next visit, however it was chosen
    if (name === 'schraeg') wz.ueber.ziel = [...zuLokal(wz.z.ab), 0]; // the overview opens over the figure
    fahrt.wechsle({ nach: () => zustand(name), amEnde: () => { wz.ansicht = name; if (name !== 'fahren') wz.blick.neig = 0; }, wohin: name });
    wz.rahmen?.frisch();
  }
  const iso = { zoom: (r) => { wz.stufe = Math.min(ISO.stufen.length - 1, Math.max(0, wz.stufe + r)); }, dreh: (r) => { wz.dreh += r; } };
  /** How far the camera is, for things that must be seen from far: iso by the picture's width, else the eye's distance to the court. */
  const abstandJetzt = (kam) => (kam.isOrthographicCamera ? (kam.right - kam.left) / (kam.zoom || 1) * 0.5 : kam.position.distanceTo(inSzene([0, 0, 0])));

  // ---- zoom levels (zoomstufen.js): + and − step, the bar top left shows the level and, in iso, which way is up
  function zoomSchritt(r) {
    fahrt.beende();
    const v = ansichtJetzt();
    if (v === 'iso') { iso.zoom(r); wz.zoomZiel = null; }
    else if (v === 'fahren') wz.zoomZiel = { fahren: naechsteStufe(FAHREN, wz.zoomZiel?.fahren ?? wz.abstand, r) };
    else wz.zoomZiel = { schraeg: naechsteStufe(UEBERBLICK, wz.zoomZiel?.schraeg ?? wz.ueber.abstand, r) };
  }
  function zoomFolgen(dt) {
    const zoomZiel = wz.zoomZiel, ueber = wz.ueber;
    if (wz.blick.neig && !wz.blickGehalten) Object.assign(wz.blick, blickRueckkehr(wz.blick.neig, wz.blick.ruhe, dt)); // the tilt eases back after the finger left
    if (!zoomZiel) return;
    const k = Math.min(1, dt * 5), weich = (a, b) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * k);
    if (zoomZiel.fahren && wz.ansicht === 'fahren') { wz.abstand = weich(wz.abstand, zoomZiel.fahren); if (Math.abs(Math.log(wz.abstand / zoomZiel.fahren)) < 0.01) { wz.abstand = zoomZiel.fahren; wz.zoomZiel = null; } }
    else if (zoomZiel.schraeg && wz.ansicht === 'schraeg') { ueber.abstand = weich(ueber.abstand, zoomZiel.schraeg); if (Math.abs(Math.log(ueber.abstand / zoomZiel.schraeg)) < 0.01) { ueber.abstand = zoomZiel.schraeg; wz.zoomZiel = null; } }
    else wz.zoomZiel = null;
  }
  let leisteWar = '';
  function leisteZeigen() {
    const el = $('zoomStufen'); if (!el) return;
    const v = ansichtJetzt();
    let n, an, name = '';
    if (v === 'iso') { n = ISO.stufen.length; an = wz.stufe; name = isoName(sichtBreite(flaeche.w, ISO.stufen[wz.stufe])); }
    else if (v === 'fahren') { n = FAHREN.length; an = n - 1 - stufeBei(FAHREN, wz.zoomZiel?.fahren ?? wz.abstand); }
    else { n = UEBERBLICK.length; const i = stufeBei(UEBERBLICK, wz.zoomZiel?.schraeg ?? wz.ueber.abstand); an = n - 1 - i; name = UEBERBLICK[i].name; }
    const viertel = ((wz.dreh % 4) + 4) % 4, oben = v === 'iso' ? himmelsrichtung(richtung(frame.kompassrichtung_b_grad, wz.dreh)) : '';
    const k = `${v}|${n}|${an}|${name}|${viertel}|${oben}`;
    if (k === leisteWar) return; leisteWar = k;
    el.innerHTML = Array.from({ length: n }, (_, i) => `<i${i === an ? ' class="an"' : i < an ? ' class="davor"' : ''}></i>`).join(''); // (far on the left, near on the right: as − and +)
    el.setAttribute('aria-valuenow', String(an + 1)); el.setAttribute('aria-valuemax', String(n));
    const nm = $('zoomName'); if (nm) { nm.textContent = name; nm.hidden = !name; }
    const ko = $('kompass'); if (ko) { ko.querySelector('b').textContent = oben; ko.dataset.viertel = String(viertel); ko.title = `Oben ist ${oben}`; }
  }

  return {
    kameraP, kameraO, kameraW, fahrt, iso, fern, aspekt, kamPunkt, zustand, perspektive, stelleKamera, bildKurs, ansichtJetzt,
    flugAufraeumen, view, abstandJetzt, ueberZoom, ueberKippen, ueberSchieben, zoomSchritt, zoomFolgen, leisteZeigen,
  };
}
