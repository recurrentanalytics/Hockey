// The camera rig (src/welt/rig.js): states between views, the dolly zoom between perspective and orthographic, the
// change of view and its interruption; and the keys in the isometric view (src/welt/spieler.js) and the isometric
// view switching itself on and off (src/welt/iso.js), with stand-ins for CesiumJS and the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RIG, mische, weich, winkelMische, breiteBei, abstandBei, sichtwinkel, stand, amBoden, fuehrung, drehung } from '../src/welt/rig.js';
import { bezugsKurs, blickBei, kursEntlang, eingabeBezug } from '../src/welt/spieler.js';
import { ISO, richtung, starteIso, sichtBreite } from '../src/welt/iso.js';
import { KAMERA } from '../src/welt/baeume.js';

const nah = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const gleicherKurs = (a, b, eps = 1e-6) => Math.abs(drehung(a, b)) <= eps;
const ACHSE = 118.42; // the court's axis b, as the frame has it (locations/boni/geo/rahmen.json)
const FREI = (60 * Math.PI) / 180;
const perspektive = { ziel: [10, -5, 1], kurs: 118.2, neigung: 20, breite: 18, fov: FREI, ortho: false };
const ortho = { ziel: [12, 4, 0], kurs: richtung(ACHSE), neigung: ISO.neigung, breite: 100, fov: RIG.fovMin, ortho: true };

// ------------------------------------------------------------------ keys in the isometric view

test('iso keys: at each of the four turns, up drives up the screen and right to its right', () => {
  for (let dreh = 0; dreh < 4; dreh++) {
    const heading = richtung(ACHSE, dreh), z = { folgt: false, sichtKurs: heading, kurs: 0 };
    const basis = bezugsKurs(z), b = eingabeBezug(null, [0, 1], basis), boden = blickBei(b.kurs);
    // takt in spieler.js: the keys on the ground are rechts·x + vor·y of the bearing they were given against
    const hoch = boden.vor, rechts = boden.rechts;
    assert.ok(gleicherKurs(kursEntlang(hoch), heading), `turn ${dreh}: up runs along the view (${kursEntlang(hoch)} vs ${heading})`);
    assert.ok(gleicherKurs(kursEntlang(rechts), heading + 90), `turn ${dreh}: right runs to the view's right`);
    assert.ok(gleicherKurs(kursEntlang([-hoch[0], -hoch[1]]), heading + 180), `turn ${dreh}: down comes towards the camera`);
    // the same on the compass, through the rig's own map of screen directions
    const ost = amBoden([0, 1], heading);
    assert.ok(nah(Math.atan2(ost[0], ost[1]), (heading > 180 ? heading - 360 : heading) * Math.PI / 180, 1e-9));
  }
});

test('iso keys: without a view of its own the game camera decides, and the follow camera its own bearing', () => {
  assert.equal(bezugsKurs({ folgt: false, sichtKurs: null, kurs: 5 }), KAMERA.richtung, 'as before: the overview cameras');
  assert.equal(bezugsKurs({ folgt: true, sichtKurs: 200, kurs: 5 }), 5, 'the follow camera ignores a view it does not have');
  assert.equal(bezugsKurs({ folgt: false, sichtKurs: 200, kurs: 5 }), 200);
  // the bug this fixes: against the game camera, up in the isometric view went 45° off the screen's up
  const falsch = kursEntlang(blickBei(KAMERA.richtung).vor);
  assert.ok(Math.abs(drehung(falsch, richtung(ACHSE))) > 40);
});

// ------------------------------------------------------------------ states between views

test('rig: a state between two views starts at one and ends at the other', () => {
  const a = mische(perspektive, ortho, 0), b = mische(perspektive, ortho, 1);
  assert.deepEqual(a.ziel, perspektive.ziel); assert.ok(nah(a.kurs, perspektive.kurs, 1e-9)); assert.equal(a.neigung, 20); assert.ok(nah(a.breite, 18)); assert.ok(nah(a.fov, FREI));
  assert.deepEqual(b, ortho);
  const m = mische(perspektive, ortho, 0.5);
  assert.deepEqual(m.ziel, [11, -0.5, 0.5], 'the point looked at moves straight');
  assert.equal(m.neigung, (20 + ISO.neigung) / 2);
  assert.ok(nah(m.breite, Math.sqrt(18 * 100)), 'the framing changes evenly in scale');
  assert.equal(m.ortho, false, 'in between it is always a perspective');
  assert.ok(m.fov < FREI && m.fov > RIG.fovMin);
});

test('rig: the bearing turns the short way, across north and across south', () => {
  assert.ok(nah(winkelMische(350, 10, 0.5), 0));
  assert.ok(nah(winkelMische(10, 350, 0.5), 0));
  assert.ok(nah(winkelMische(170, 190, 0.5), 180));
  assert.ok(nah(winkelMische(359, 1, 0.25), 359.5));
  assert.ok(nah(mische({ ...perspektive, kurs: 340 }, { ...ortho, kurs: 20 }, 0.5).kurs, 0));
  for (let k = 0; k <= 1; k += 0.1) { const h = winkelMische(300, 60, k); assert.ok(h >= 0 && h < 360); }
});

test('rig: the dolly zoom keeps the framing: the picture is as wide at the point looked at all the way', () => {
  const a = { ...perspektive, breite: 60 }, b = { ...ortho, breite: 60 };
  let abstandVorher = 0;
  for (let i = 0; i <= 20; i++) {
    const s = mische(a, b, weich(i / 20)), d = abstandBei(s.breite, sichtwinkel(s));
    assert.ok(nah(s.breite, 60, 1e-9), 'the same width at every step');
    assert.ok(nah(breiteBei(d, sichtwinkel(s)), 60, 1e-9), 'as the camera draws it');
    assert.ok(d >= abstandVorher - 1e-9, 'the camera only backs away while the field of view closes'); abstandVorher = d;
  }
  // a narrow perspective of RIG.fovMin is practically flat: under 1 % between 50 m nearer and 50 m farther
  const d = abstandBei(100, RIG.fovMin);
  assert.ok((d + 50) / (d - 50) - 1 < 0.01);
  // the camera stands back along the view from the point it looks at
  const st = stand(b);
  assert.ok(nah(Math.hypot(...st.auge.map((p, i) => p - b.ziel[i])), st.abstand, 1e-6));
  assert.ok(st.auge[2] > b.ziel[2], 'above it, looking down');
  // a wider or narrower framing changes evenly, never past either end
  const w = [0.25, 0.5, 0.75].map((k) => mische(perspektive, ortho, k).breite);
  assert.ok(w[0] > 18 && w[0] < w[1] && w[1] < w[2] && w[2] < 100);
  // a portrait screen: CesiumJS's field of view is across the height there
  assert.ok(nah(breiteBei(abstandBei(40, FREI, 0.5), FREI, 0.5), 40));
});

// ------------------------------------------------------------------ the change of view

function kameraAttrappe(start) {
  const k = { gesetzt: [], gesten: [true, true, true, true, true], ruhe: 0, gelesen: 0, zustand: start };
  k.api = {
    lese: () => { k.gelesen++; return k.zustand; },
    setze: (s) => { k.gesetzt.push(s); k.zustand = s; },
    gesten: () => [...k.gesten],
    sperre: () => { k.gesten = k.gesten.map(() => false); },
    gib: (g) => { if (g) k.gesten = [...g]; },
    ruhe: () => { k.ruhe++; },
  };
  return k;
}

test('rig change: starts where the camera is, ends where the view is, then switches that view on', () => {
  const k = kameraAttrappe(perspektive), f = fuehrung(k.api); let an = 0, aus = 0;
  f.wechsle({ nach: () => ortho, vorher: () => aus++, amEnde: () => an++, dauer: 1, wohin: 'iso' });
  assert.equal(aus, 1); assert.equal(f.wohin, 'iso'); assert.ok(f.laeuft);
  assert.deepEqual(k.gesten, [false, false, false, false, false], 'no camera gestures while it moves');
  const erstes = k.gesetzt[0];
  assert.deepEqual(erstes.ziel, perspektive.ziel); assert.ok(nah(erstes.breite, perspektive.breite)); assert.ok(nah(erstes.fov, FREI), 'the first frame is the picture it started from');
  for (let i = 0; i < 9; i++) f.takt(0.1);
  assert.equal(an, 0, 'not there yet');
  f.takt(0.2);
  const letztes = k.gesetzt.at(-1);
  assert.deepEqual(letztes.ziel, ortho.ziel); assert.equal(letztes.kurs, ortho.kurs); assert.ok(nah(letztes.breite, 100));
  assert.equal(letztes.ortho, false); assert.equal(letztes.fov, RIG.fovMin, 'it arrives as the narrowest perspective; the view itself swaps the frustum');
  assert.equal(an, 1); assert.ok(!f.laeuft); assert.equal(f.wohin, null);
  assert.deepEqual(k.gesten, [true, true, true, true, true], 'gestures back'); assert.equal(k.ruhe, 1, 'field of view back');
  const n = k.gesetzt.length; f.takt(0.1); assert.equal(k.gesetzt.length, n, 'nothing more once there');
  // no frame jumps: neighbouring frames differ by little
  for (let i = 1; i < k.gesetzt.length; i++) {
    const p = k.gesetzt[i - 1], q = k.gesetzt[i];
    assert.ok(Math.abs(drehung(p.kurs, q.kurs)) < 15 && Math.abs(Math.log(q.breite / p.breite)) < 0.6 && Math.hypot(...q.ziel.map((z, j) => z - p.ziel[j])) < 5);
  }
});

test('rig change: the target is asked every frame, so it can follow the moving figure', () => {
  const k = kameraAttrappe(ortho), f = fuehrung(k.api); let x = 0;
  f.wechsle({ nach: () => ({ ...perspektive, ziel: [x, 0, 1] }), dauer: 0.5 });
  for (let i = 0; i < 5; i++) { x += 1; f.takt(0.1); }
  assert.deepEqual(k.gesetzt.at(-1).ziel, [5, 0, 1]);
  assert.equal(k.gesetzt.at(-1).fov, FREI);
});

test('rig change: the player interrupts it: straight to the end, that view switched on, controls back', () => {
  const k = kameraAttrappe(perspektive), f = fuehrung(k.api); let an = 0;
  f.wechsle({ nach: () => ortho, amEnde: () => an++, dauer: 1 });
  f.takt(0.3);
  f.beende();
  assert.equal(an, 1); assert.ok(!f.laeuft);
  assert.deepEqual(k.gesetzt.at(-1).ziel, ortho.ziel);
  assert.deepEqual(k.gesten, [true, true, true, true, true]); assert.equal(k.ruhe, 1);
  f.beende(); f.stoppe(); assert.equal(an, 1, 'once only');
});

test('rig change: a new change in the middle starts from where the camera is, and given up nothing is switched on', () => {
  const k = kameraAttrappe(perspektive), f = fuehrung(k.api); let an1 = 0, an2 = 0;
  f.wechsle({ nach: () => ortho, amEnde: () => an1++, dauer: 1 });
  f.takt(0.4);
  const dazwischen = k.gesetzt.at(-1);
  f.wechsle({ nach: () => perspektive, amEnde: () => an2++, dauer: 1 });
  assert.equal(k.gelesen, 1, 'the camera is not read again: the rig knows where it is');
  assert.deepEqual(k.gesetzt.at(-1).ziel, dazwischen.ziel); assert.ok(nah(k.gesetzt.at(-1).breite, dazwischen.breite)); assert.ok(nah(k.gesetzt.at(-1).fov, dazwischen.fov));
  assert.deepEqual(k.gesten, [false, false, false, false, false], 'still no gestures');
  for (let i = 0; i < 12; i++) f.takt(0.1);
  assert.equal(an1, 0, 'the first one never arrives'); assert.equal(an2, 1);
  assert.deepEqual(k.gesten, [true, true, true, true, true], 'the gestures as they were before the first change');
  // given up (the match takes the camera)
  f.wechsle({ nach: () => ortho, amEnde: () => an1++, dauer: 1 }); f.takt(0.2); f.stoppe();
  assert.equal(an1, 0); assert.ok(!f.laeuft); assert.deepEqual(k.gesten, [true, true, true, true, true]); assert.equal(k.ruhe, 2);
});

// ------------------------------------------------------------------ the isometric view on and off

function seite() {
  const lauscher = new Map(), zaehle = (art) => [...lauscher.values()].filter((l) => l.art === art).length;
  let id = 0;
  const an = (ziel) => ({
    addEventListener: (art, fn) => { lauscher.set(`${ziel}:${art}:${id++}`, { art, fn, ziel }); },
    removeEventListener: (art, fn) => { for (const [k, l] of lauscher) if (l.art === art && l.fn === fn && l.ziel === ziel) { lauscher.delete(k); return; } },
  });
  return { lauscher, zaehle, fenster: an('window'), leinwand: an('canvas') };
}

test('iso on and off: the camera and input settings come back exactly as they were, the picture is drawn as before', () => {
  const s = seite(), alt = { add: globalThis.addEventListener, remove: globalThis.removeEventListener };
  globalThis.addEventListener = s.fenster.addEventListener; globalThis.removeEventListener = s.fenster.removeEventListener;
  try {
    class OrthographicFrustum { constructor(o) { Object.assign(this, o); } }
    class PostProcessStage { constructor(o) { Object.assign(this, o); } }
    const Cesium = { OrthographicFrustum, PostProcessStage, Cartesian2: class { constructor(x, y) { this.x = x; this.y = y; } }, HeadingPitchRange: class { constructor(h, p, r) { Object.assign(this, { h, p, r }); } }, Matrix4: { IDENTITY: {} } };
    const stufen = [];
    const ssc = { enableRotate: true, enableTranslate: false, enableZoom: true, enableTilt: true, enableLook: false };
    const perspektiv = { fov: FREI };
    const canvas = { ...s.leinwand, clientWidth: 1200, clientHeight: 750, style: { imageRendering: 'auto' } };
    const camera = { frustum: perspektiv, lookAt: () => { camera.frustum.width = 57076; }, lookAtTransform: () => {} };
    const scene = { canvas, camera, screenSpaceCameraController: ssc, drawingBufferWidth: 600, drawingBufferHeight: 375,
      postProcessStages: { add: (p) => { stufen.push(p); return p; }, remove: (p) => { stufen.splice(stufen.indexOf(p), 1); } } };
    const viewer = { scene, camera, resolutionScale: 1.25, useBrowserRecommendedResolution: false };
    const iso = starteIso({ Cesium, viewer, pos: () => ({}), ursprung: [0, 0], ziel: [3, 4], achse: ACHSE });
    const vorher = s.lauscher.size;
    iso.an();
    assert.ok(camera.frustum instanceof OrthographicFrustum);
    assert.equal(camera.frustum.width, sichtBreite(1200, ISO.stufen[ISO.start]), 'the width set after the view');
    assert.equal(viewer.resolutionScale, 1.25, 'the same resolution as the other views'); assert.equal(canvas.style.imageRendering, 'auto');
    assert.equal(stufen.length, 0, 'no colour pass of its own'); assert.equal(ssc.enableRotate, false);
    assert.ok(camera.frustum.far > 900, 'the far plane reaches past the ground in the picture');
    assert.ok(s.lauscher.size > vorher);
    const b = iso.blick();
    assert.equal(b.neigung, ISO.neigung); assert.equal(b.kurs, richtung(ACHSE)); assert.equal(b.breite, camera.frustum.width);
    iso.aus();
    assert.equal(camera.frustum, perspektiv, 'the very same perspective frustum');
    assert.equal(viewer.resolutionScale, 1.25); assert.equal(viewer.useBrowserRecommendedResolution, false); assert.equal(canvas.style.imageRendering, 'auto');
    assert.deepEqual([ssc.enableRotate, ssc.enableTranslate, ssc.enableZoom, ssc.enableTilt, ssc.enableLook], [true, false, true, true, false]);
    assert.equal(s.lauscher.size, vorher, 'every key, pointer, wheel and resize handler gone');
    iso.aus(); assert.equal(viewer.resolutionScale, 1.25, 'switching off twice changes nothing');
    // while off, following the figure only sets the point the view will open on
    iso.folge([7, 8]); assert.deepEqual(iso.punkt, [7, 8]); assert.ok(!iso.aktiv);
  } finally { globalThis.addEventListener = alt.add; globalThis.removeEventListener = alt.remove; }
});
