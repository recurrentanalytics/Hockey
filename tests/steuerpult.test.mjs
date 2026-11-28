// A gamepad in the world view (src/welt/steuerpult.js): the 8BitDo SN30 Pro in its modes, and any other pad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PULT, stick, lies, waehle, hoere } from '../src/welt/steuerpult.js';

const knoepfe = (n, gedrueckt = []) => Array.from({ length: n }, (_, i) => ({ pressed: gedrueckt.includes(i), value: gedrueckt.includes(i) ? 1 : 0 }));
const standard = (id, achsen = [0, 0, 0, 0], gedrueckt = []) => ({ id, mapping: 'standard', connected: true, axes: achsen, buttons: knoepfe(17, gedrueckt) });
const roh8 = (achsen, gedrueckt = []) => ({ id: '8BitDo SN30 Pro (Vendor: 2dc8 Product: 6101)', mapping: '', connected: true, axes: achsen, buttons: knoepfe(16, gedrueckt) });
const ruhe = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1.2857]; // a raw pad at rest: the hat axis rests outside −1 … 1

test('gamepad: a stick has a round dead zone, reaches 1 at its rim, and up is up', () => {
  assert.deepEqual(stick(0.1, -0.1), [0, 0]); assert.deepEqual(stick(), [0, 0]);
  const [x, y] = stick(0, -1); assert.ok(Math.abs(x) < 1e-9 && Math.abs(y - 1) < 1e-9, 'pushed up reads as +1');
  const halb = stick(0.6, 0); assert.ok(halb[0] > 0.4 && halb[0] < 0.6 && halb[1] === 0, 'half way drives slower');
  const schraeg = stick(1, 1); assert.ok(Math.abs(Math.hypot(...schraeg) - 1) < 1e-9, 'a corner is no faster than straight');
  assert.ok(PULT.langsamstes > 0.2 && PULT.langsamstes < 0.6);
});

test('gamepad: the SN30 Pro in its standard modes (Switch, macOS, X-input): sticks, d-pad, A confirms', () => {
  const sw = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)';
  let s = lies(standard(sw, [0, -1, 0.9, 0]));
  assert.ok(s.fahren[1] > 0.99 && s.fahren[0] === 0, 'left stick up drives into the picture'); assert.ok(s.kamera[0] > 0.8, 'right stick right turns the camera');
  s = lies(standard(sw, [0, 0, 0, 0], [14])); assert.deepEqual(s.fahren, [-1, 0], 'd-pad left');
  s = lies(standard(sw, [0, 0, 0, 0], [12, 15])); assert.ok(Math.abs(s.fahren[0] - Math.SQRT1_2) < 1e-9 && Math.abs(s.fahren[1] - Math.SQRT1_2) < 1e-9, 'd-pad up and right, no faster than straight');
  s = lies(standard(sw, [0, 0, 0, 0], [1])); assert.ok(s.ok && !s.zurueck, 'A is the right-hand button on a Nintendo-lettered pad'); assert.equal(s.okName, 'A');
  s = lies(standard(sw, [0, 0, 0, 0], [0])); assert.ok(s.zurueck && !s.ok, 'B is the bottom one');
  s = lies(standard(sw, [0, 0, 0, 0], [9])); assert.ok(s.start && s.irgendein); s = lies(standard(sw, [0, 0, 0, 0], [8])); assert.ok(s.select);
  assert.equal(lies(standard('8BitDo SN30 Pro (STANDARD GAMEPAD Vendor: 2dc8 Product: 6101)')).name, '8BitDo');
  // an Xbox pad confirms with its bottom button
  s = lies(standard('Xbox 360 Controller (XInput STANDARD GAMEPAD)', [0, 0, 0, 0], [0])); assert.ok(s.ok); assert.equal(s.name, 'Xbox-Controller');
});

test('gamepad: the SN30 Pro in D-input mode (raw, no standard mapping): hat for the d-pad, its own button numbers', () => {
  let s = lies(roh8(ruhe)); assert.deepEqual(s.fahren, [0, 0], 'at rest nothing drives (the hat rests outside its range)'); assert.equal(s.irgendein, false);
  s = lies(roh8([...ruhe.slice(0, 9), -1])); assert.deepEqual(s.fahren, [0, 1], 'hat up');
  s = lies(roh8([...ruhe.slice(0, 9), 0.7143])); assert.deepEqual(s.fahren, [-1, 0], 'hat left');
  s = lies(roh8([...ruhe.slice(0, 9), -0.4286])); assert.deepEqual(s.fahren, [1, 0], 'hat right');
  s = lies(roh8([0.9, 0, 0, 0, 0, 0, 0, 0, 0, 1.2857])); assert.ok(s.fahren[0] > 0.8, 'left stick');
  s = lies(roh8([0, 0, -0.9, 0, 0, 0.9, 0, 0, 0, 1.2857])); assert.ok(s.kamera[0] < -0.6 && s.kamera[1] < -0.6 && Math.abs(Math.hypot(...s.kamera) - 1) < 1e-9, 'right stick on axes 2 and 5 (pushed into a corner: length 1)');
  s = lies(roh8(ruhe, [1])); assert.ok(s.ok, 'A is button 1'); s = lies(roh8(ruhe, [11])); assert.ok(s.start, 'START is button 11'); s = lies(roh8(ruhe, [10])); assert.ok(s.select);
});

test('gamepad: the pad that does something is the one listened to; buttons count once when they go down', () => {
  const still = standard('Xbox A'), aktiv = standard('Xbox B', [0, -1, 0, 0]);
  assert.equal(waehle([null, still, aktiv]), aktiv); assert.equal(waehle([null, still]), still); assert.equal(waehle([]), null); assert.equal(waehle(null), null);
  // three frames: A goes down, stays down, the stick flicks right
  const bilder = [[standard('Pro Controller 057e', [0, 0, 0, 0], [1])], [standard('Pro Controller 057e', [0, 0, 0, 0], [1])], [standard('Pro Controller 057e', [1, 0, 0, 0], [1])], []];
  const gesehen = []; let i = 0; const warte = [];
  const h = hoere((s, f) => gesehen.push({ ok: f.ok, rechts: f.rechts, irgendein: f.irgendein }), { pads: () => bilder[Math.min(i, bilder.length - 1)], naechstes: (f) => warte.push(f) });
  while (i < 4) { warte.shift()(); i++; }
  assert.deepEqual(gesehen, [{ ok: true, rechts: false, irgendein: true }, { ok: false, rechts: false, irgendein: false }, { ok: false, rechts: true, irgendein: false }]);
  assert.equal(h.da, false, 'unplugged: nobody is listened to');
});
