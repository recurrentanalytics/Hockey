// The parts of the Three.js world (src/drei/welt3/): the pure logic that came out of welt3.js, the story's stage
// (contract V2, its shape) and the story's camera cues.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neuerZustand, rad } from '../src/drei/welt3/zustand.js';
import { UEBER, FOV, fovRig, fovThree, ueberNeigungBis, ueberAbstand, ueberNeigung, ueberZiel } from '../src/drei/welt3/kamera.js';
import { tasteRichtung, amBodenGezogen } from '../src/drei/welt3/eingabe.js';
import { TITELBILD, titelKamera } from '../src/drei/welt3/start.js';
import { baueBuehne, kameraCue } from '../src/drei/welt3/buehne.js';
import { ISO } from '../src/welt/iso.js';

const nah = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('zustand: the shared state starts with the views as before (fahren, iso step, the overview over the court)', () => {
  const wz = neuerZustand({ Q: new URLSearchParams(''), melde: () => {} });
  assert.equal(wz.ansicht, 'fahren');
  assert.equal(wz.abstand, 11);
  assert.equal(wz.stufe, ISO.start);
  assert.deepEqual(wz.isoVersatz, [0, 0]);
  assert.deepEqual(wz.ueber, { kurs: 25, neigung: 38, abstand: 330, ziel: [0, 0, 0] });
  assert.ok(wz.gedrueckt instanceof Set && wz.vorBild.length === 0 && wz.nachBild.length === 0);
  assert.notEqual(neuerZustand({}).ueber, wz.ueber, 'each world its own state');
});

test('kamera: the overview stays within its reach (distance, tilt, over Hannover)', () => {
  assert.equal(ueberAbstand(330, 1e9), UEBER.max);
  assert.equal(ueberAbstand(330, 1e-9), UEBER.min);
  nah(ueberAbstand(330, 2), 660);
  assert.equal(ueberNeigung(80, 10), UEBER.neigung[1]);
  assert.equal(ueberNeigung(5, -10), UEBER.neigung[0]);
  assert.deepEqual(ueberZiel([0, 0, 0], [3, 4]), [3, 4, 0]);
  const weit = ueberZiel([0, 0, 0], [UEBER.weg * 2, 0]);
  nah(weit[0], UEBER.weg); nah(weit[1], 0);
});

test('kamera: far up the overview tilts less, straight down from space', () => {
  assert.equal(ueberNeigungBis(100), UEBER.neigung[1]);
  assert.equal(ueberNeigungBis(2e4), UEBER.neigung[1]);
  nah(ueberNeigungBis(3e6), 0);
  const mitte = ueberNeigungBis(Math.sqrt(2e4 * 3e6));
  nah(mitte, UEBER.neigung[1] / 2, 1e-9);
});

test('kamera: the rig counts the field of view across the wider side, Three.js the height; both meet again', () => {
  nah(fovRig(1), rad(FOV));
  nah(fovRig(0.5), rad(FOV)); // portrait: the height is the wider one's own
  assert.ok(fovRig(2) > rad(FOV));
  for (const a of [0.5, 1, 1.6, 2.4]) nah(fovThree(fovRig(a), a), FOV, 1e-9);
});

test('eingabe: arrows and WASD point the way; opposite keys cancel', () => {
  assert.deepEqual(tasteRichtung(new Set(['ArrowUp', 'KeyD'])), [1, 1]);
  assert.deepEqual(tasteRichtung(new Set(['ArrowLeft', 'KeyS'])), [-1, -1]);
  assert.deepEqual(tasteRichtung(new Set(['ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS'])), [0, 0]);
  assert.deepEqual(tasteRichtung(new Set()), [0, 0]);
});

test('eingabe: a drag moves the ground under the finger, farther where the view lies flat', () => {
  // north up, looking straight down, 1 m per pixel: right moves the view west, down moves it north
  const [e1, n1] = amBodenGezogen(10, 0, 0, 90, 100, 100); nah(e1, -10); nah(n1, 0);
  const [e2, n2] = amBodenGezogen(0, 10, 0, 90, 100, 100); nah(e2, 0); nah(n2, 10);
  const [, n3] = amBodenGezogen(0, 10, 0, 30, 100, 100); nah(n3, 20); // sin 30° = 1/2: twice as far
  const [e4, n4] = amBodenGezogen(0, 10, 90, 90, 100, 100); nah(e4, 10); nah(n4, 0); // facing east
});

test('start: the menu camera goes round the Boni from far above, aiming beside it', () => {
  const k0 = titelKamera(0), k10 = titelKamera(10);
  assert.equal(k0.richtung, TITELBILD.richtung);
  nah(k10.richtung, (TITELBILD.richtung + 10 * TITELBILD.grad_je_s) % 360);
  assert.equal(k0.weite, TITELBILD.weite); assert.equal(k0.neigung, TITELBILD.neigung);
  assert.equal(k0.stadt, true); assert.equal(k0.t, 999);
  nah(Math.hypot(k0.ziel[0], k0.ziel[1]), Math.hypot(...TITELBILD.versatz), 1e-9);
  assert.equal(k0.ziel[2], 0);
});

/** A small world for the stage: what baueBuehne and kameraCue read. */
function kleineWelt() {
  const wechsel = [];
  const wz = neuerZustand({ Q: new URLSearchParams(''), melde: () => {} });
  Object.assign(wz, {
    THREE: { Vector3: class { copy() { return this; } project() { return this; } } },
    A: [1, 0], B: [0, 1], zuLokal: (ab) => [...ab], inSzene: (p) => p, z: { ab: [3, 4], ziel: [1, 1] }, zusatz: { gas: 1, schub: [0, 0], hoch: 0 },
    rahmen: { frisch() {}, menue: { zeige() {} } },
    kamera: { flugAufraeumen() { wechsel.push('aufgeraeumt'); }, fahrt: { wechsle(o) { wechsel.push(o); } }, zustand: (n) => n, bildKurs: () => 0, abstandJetzt: () => 5 },
    fern: { kamerafahrt: async () => 'fahrt', kamerafahrtLoslassen() {} },
  });
  return { wz, wechsel };
}

test('buehne (V2): the stage has exactly the fields of the contract', () => {
  const { wz } = kleineWelt();
  const b = baueBuehne(wz, { figurWechseln: async () => {} });
  const V2 = ['THREE', 'z', 'zusatz', 'gruppe', 'puck', 'pixelBoden', 'fenster', 'bereit', 'ohneFlug', 'achsenWinkel', 'zuLokal', 'zuPlatz',
    'setzeFigur', 'frei', 'figurWechseln', 'figurZeigen', 'figurHoehe', 'figurWechselnMass', 'isoBlick', 'zumBild', 'kamera', 'rechts', 'abstand',
    'aktionKnopf', 'jedesBild', 'lautstaerke', 'klang', 'tauen', 'daemmerung', 'fensterLicht', 'schneefall', 'zuhauseMenue', 'menueZeile', 'kamerafahrt', 'kamerafahrtLoslassen', 'gleite'];
  assert.deepEqual(Object.keys(b).sort(), [...V2].sort());
  assert.equal(b.z, wz.z, 'the figure is the world\'s own, not a copy');
  b.setzeFigur([7, 8]); assert.deepEqual(wz.z.ab, [7, 8]); assert.equal(wz.z.ziel, null);
  b.figurZeigen(false); assert.equal(wz.figurDa, false);
  b.isoBlick({ stufe: 99, ziel: [10, 10] }); assert.equal(wz.stufe, ISO.stufen.length - 1); assert.deepEqual(wz.isoVersatz, [3, 2]);
  b.gleite([0, 0]); assert.deepEqual(wz.gleit, [-7, -8]);
  assert.equal(b.abstand(), 20, 'no frame drawn yet');
});

test('buehne: the story\'s camera cues set the view and change to it smoothly', () => {
  const { wz, wechsel } = kleineWelt();
  kameraCue(wz, 'zuhause');
  assert.equal(wz.stufe, 10); assert.deepEqual(wz.isoVersatz, [0, 0]);
  assert.equal(wechsel[0], 'aufgeraeumt'); assert.equal(wechsel[1].wohin, 'iso');
  wechsel[1].amEnde(); assert.equal(wz.ansicht, 'iso');
  kameraCue(wz, 'mittelkreis');
  assert.equal(wz.stufe, 9); assert.deepEqual(wz.isoVersatz, [-3, -4]);
  kameraCue(wz, 'hinter_figur');
  nah(wz.kurs, ((Math.atan2(-3, -4) * 180) / Math.PI + 360) % 360); assert.equal(wz.abstand, 12);
  wechsel.at(-1).amEnde(); assert.equal(wz.ansicht, 'fahren');
  kameraCue(wz, 'puck'); assert.equal(wz.abstand, 4); // (close to the puck at the find, V3)
  const vorher = wechsel.length, debug = console.debug; console.debug = () => {};
  try { kameraCue(wz, 'gibtsnicht'); } finally { console.debug = debug; }
  assert.equal(wechsel.length, vorher + 1, 'an unknown cue tidies, changes nothing');
});
