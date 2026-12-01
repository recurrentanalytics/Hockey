// A gamepad in the world view (src/welt/steuerpult.js): the 8BitDo SN30 Pro in its modes, and any other pad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PULT, RUHE, stick, lies, stickAchsen, waehle, hoere } from '../src/welt/steuerpult.js';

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

test('gamepad: a press seen between two frames counts in the next frame, even if it is over by then', () => {
  // the fault (30.11.): at a slow frame a short press of A fell between two rounds and was lost
  let jetzt = [standard('Xbox A')]; const warte = [], gesehen = []; let zwischen = null;
  hoere((s, f) => gesehen.push(f.ok), { pads: () => jetzt, naechstes: (f) => warte.push(f), lausche: (f) => { zwischen = f; } });
  warte.shift()(); // a frame: nothing pressed
  jetzt = [standard('Xbox A', [0, 0, 0, 0], [0])]; zwischen(); // between frames: A down …
  jetzt = [standard('Xbox A')]; zwischen(); // … and up again
  warte.shift()(); warte.shift()(); // the next frames
  assert.deepEqual(gesehen, [false, true, false]);
});

test('gamepad: an axis that does not rest at 0 is no stick: the camera stands still when nobody touches the pad', () => {
  // the fault: a pad whose third axis is a trigger resting at −1 (left stick, left trigger, right stick, right trigger).
  // Read as "right stick fully to the left", it turned the camera without end.
  const ruhe = [0, 0, -1, 0, 0, -1], pad = (achsen, gedrueckt = []) => ({ id: 'Generic USB Joystick (Vendor: 0079 Product: 0006)', mapping: '', connected: true, index: 0, axes: achsen, buttons: knoepfe(12, gedrueckt) });
  assert.ok(lies(pad(ruhe)).kamera[0] < -0.9, 'without knowing its rest, such a pad reads as a held stick');
  let s = lies(pad(ruhe), ruhe);
  assert.deepEqual(s.kamera, [0, 0], 'measured at rest: nothing turns'); assert.deepEqual(s.fahren, [0, 0]);
  assert.deepEqual(stickAchsen(pad(ruhe), ruhe).rechts, [3, 4], 'its right stick is the next two axes that rest in the middle');
  s = lies(pad([0, 0, -1, 0.9, 0, -1]), ruhe); assert.ok(s.kamera[0] > 0.8, 'and that stick turns the camera');
  s = lies(pad([0, 0, 1, 0, 0, -1]), ruhe); assert.deepEqual(s.kamera, [0, 0], 'pulling the trigger turns nothing');
  // a standard pad whose stick has worn off the middle a little
  const schief = [0.02, -0.03, 0.14, 0.05];
  s = lies(standard('Xbox', schief), schief); assert.deepEqual(s.kamera, [0, 0]); assert.deepEqual(s.fahren, [0, 0]);
  s = lies(standard('Xbox', [0.02, -0.03, 0.34, 0.05]), schief); assert.deepEqual(s.kamera, [0, 0], 'a touch of the right stick is not yet a turn (its dead zone is wider)');
  s = lies(standard('Xbox', [0.02, -0.03, 0.9, 0.05]), schief); assert.ok(s.kamera[0] > 0.6);
  // a raw 8BitDo: the hat rests outside its range and is no stick; the right stick stays on 2 and 5 when both rest in the middle
  const acht = [0, 0, 0, -1, -1, 0, 0, 0, 0, 1.2857];
  assert.deepEqual(stickAchsen(roh8(acht), acht).rechts, [2, 5]); assert.deepEqual(lies(roh8(acht), acht).kamera, [0, 0]);
  // nothing left for a right stick: none, not a guess
  assert.equal(stickAchsen(pad([0, 0, -1]), [0, 0, -1]).rechts, null); assert.deepEqual(lies(pad([0, 0, -1]), [0, 0, -1]).kamera, [0, 0]);
  assert.ok(RUHE.grenze > 0.3 && RUHE.totRechts > PULT.tot);
});

test('gamepad: the rest is measured when a pad is first seen, and a stick held at that moment is found out', () => {
  const pad = { id: 'Generic (Vendor: 0079)', mapping: '', connected: true, index: 0, axes: [0, 0, -1, 0, 0, -1], buttons: knoepfe(12, [0]) };
  const gesehen = [], warte = [];
  hoere((s, f, roh) => gesehen.push({ kamera: [...s.kamera], ruhe: [...roh.ruhe], rechts: s.achsen.rechts }), { pads: () => [pad], naechstes: (f) => warte.push(f) });
  const bild = () => warte.shift()();
  bild(); assert.deepEqual(gesehen.at(-1), { kamera: [0, 0], ruhe: [0, 0, -1, 0, 0, -1], rechts: [3, 4] }, 'first sight: the trigger axes are known for what they are');
  pad.axes = [0, 0, -1, -0.8, 0, -1]; bild(); assert.ok(gesehen.at(-1).kamera[0] < -0.6, 'the real right stick works');
  // a pad first seen while its right stick was held hard: at first that axis counts as no stick …
  const zwei = { id: 'Pro Controller 057e', mapping: 'standard', connected: true, index: 1, axes: [0, 0, 0.95, 0], buttons: knoepfe(17, [1]) }, g2 = [], w2 = [];
  hoere((s) => g2.push([...s.kamera]), { pads: () => [zwei], naechstes: (f) => w2.push(f) });
  w2.shift()(); assert.deepEqual(g2.at(-1), [0, 0]);
  // … then the stick is let go and rests in the middle: after a moment it is read again
  zwei.axes = [0, 0, 0, 0]; for (let i = 0; i < RUHE.zurueck + 2; i++) w2.shift()();
  zwei.axes = [0, 0, 0.9, 0]; w2.shift()(); assert.ok(g2.at(-1)[0] > 0.6, 'found out: it is a stick after all');
});

test('gamepad: one stumble never ends the listening', () => {
  // a fault in what listens (or a pad that reports something unexpected) in one round: the next round still comes
  const pad = standard('Pro Controller 057e', [0, 0, 0, 0], [1]), warte = []; let rufe = 0, kaputt = true;
  const h = hoere(() => { rufe++; if (kaputt) throw new Error('gestolpert'); }, { pads: () => [pad], naechstes: (f) => warte.push(f) });
  warte.shift()(); assert.equal(rufe, 1); assert.equal(h.fehler?.message, 'gestolpert'); assert.equal(warte.length, 1, 'the next round is asked for all the same');
  kaputt = false; warte.shift()(); warte.shift()(); assert.equal(rufe, 3, 'and it listens on');
  // a pad list that cannot be read at all
  const w2 = []; const h2 = hoere(() => {}, { pads: () => { throw new Error('keine Liste'); }, naechstes: (f) => w2.push(f) });
  w2.shift()(); assert.equal(h2.fehler?.message, 'keine Liste'); assert.equal(w2.length, 1); assert.equal(h2.da, false);
  // odd pads do not stumble it: no axes, no buttons, holes in the list
  const w3 = [], g3 = []; hoere((s) => g3.push(s.fahren), { pads: () => [null, { id: 'Nackt', mapping: '', connected: true, index: 1 }, undefined], naechstes: (f) => w3.push(f) });
  w3.shift()(); assert.deepEqual(g3, [[0, 0]]);
});

test('gamepad: the left stick is read from the first moment, also when it is already pushed as the pad appears', () => {
  // the fault of the first rest measurement: a stick held when the pad was first seen counted as "no stick", and the pad
  // seemed not to be there at all (reported by the owner; it also failed the browser test, which pushes the stick at once)
  const pad = { id: 'Pro Controller 057e', mapping: 'standard', connected: true, index: 0, axes: [0, -1, 0, 0], buttons: knoepfe(17) }, g = [], w = [];
  hoere((s) => g.push({ fahren: [...s.fahren], kamera: [...s.kamera] }), { pads: () => [pad], naechstes: (f) => w.push(f) });
  w.shift()(); assert.ok(g.at(-1).fahren[1] > 0.99, 'pushed up from the first frame: it drives');
  pad.axes = [0.9, 0, 0, 0]; w.shift()(); assert.ok(g.at(-1).fahren[0] > 0.8);
  // the same on a raw 8BitDo, and with nothing known about its rest
  assert.ok(lies(roh8([0, -1, 0, -1, -1, 0, 0, 0, 0, 1.2857]), [0, -1, 0, -1, -1, 0, 0, 0, 0, 1.2857]).fahren[1] > 0.99);
  // a pad that reports 0 on a trigger until its first real report, and −1 from then on: taken for resting there after a while
  const spaet = { id: 'Generic (Vendor: 0079)', mapping: '', connected: true, index: 2, axes: [0, 0, 0, 0, 0, 0], buttons: knoepfe(12, [0]) }, g2 = [], w2 = [];
  hoere((s) => g2.push([...s.kamera]), { pads: () => [spaet], naechstes: (f) => w2.push(f) });
  w2.shift()(); spaet.axes = [0, 0, -1, 0, 0, -1];
  w2.shift()(); assert.ok(g2.at(-1)[0] < -0.9, 'at first it reads as a held stick …');
  for (let i = 0; i < RUHE.starr + 2; i++) w2.shift()();
  assert.deepEqual(g2.at(-1), [0, 0], '… but an axis that never moves from the rim is at rest there: the turning ends');
  spaet.axes = [0, 0, -1, 0.9, 0, -1]; w2.shift()(); assert.ok(g2.at(-1)[0] > 0.6, 'and the real right stick is found on the axes that rest in the middle');
  // a right stick really held does not count as resting: a hand never holds it perfectly still for ten seconds
  const hand = { id: 'Pro Controller 057e', mapping: 'standard', connected: true, index: 3, axes: [0, 0, 0, 0], buttons: knoepfe(17, [1]) }, g3 = [], w3 = [];
  hoere((s) => g3.push([...s.kamera]), { pads: () => [hand], naechstes: (f) => w3.push(f) });
  w3.shift()();
  for (let i = 0; i < RUHE.starr + 50; i++) { hand.axes = [0, 0, 0, 0.93 + 0.02 * Math.sin(i)]; w3.shift()(); }
  assert.ok(g3.at(-1)[1] < -0.6, 'still zooming after ten seconds');
});

test('gamepad: the shoulder buttons sprint, bring the camera back, show an overview and look round', async () => {
  const { SCHULTER, FAHRT, TEMPO, schritt, schiene, mitUmsehen, kursEntlang, blickBei, neigungBei } = await import('../src/welt/spieler.js');
  // where they are, in the pad's modes
  const sw = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)';
  for (const [i, k] of [[4, 'l'], [5, 'r'], [6, 'zl'], [7, 'zr']]) { const s = lies(standard(sw, [0, 0, 0, 0], [i])); assert.deepEqual([s.l, s.r, s.zl, s.zr], ['l', 'r', 'zl', 'zr'].map((n) => n === k), `standard: button ${i} is ${k.toUpperCase()}`); }
  for (const [i, k] of [[6, 'l'], [7, 'r'], [8, 'zl'], [9, 'zr']]) assert.ok(lies(roh8(ruhe, [i]))[k], `D-input: button ${i} is ${k.toUpperCase()}`);
  // L counts once when it goes down
  const pad = standard(sw, [0, 0, 0, 0], [4]), g = [], w = []; hoere((s, f) => g.push(f.l), { pads: () => [pad], naechstes: (f) => w.push(f) });
  w.shift()(); w.shift()(); assert.deepEqual(g, [true, false]);
  // R: faster by the factor, in the same direction
  // walking (the world's way to move): the speed at once
  const gehe = (sprint) => { const z = { ab: [0, 0], tasten: [0, 1], ziel: null, rechts: true, faehrt: false, phase: 0, sprint }; schritt(z, 1, []); return z.ab[1]; };
  assert.ok(Math.abs(gehe(false) - TEMPO) < 1e-9); assert.ok(Math.abs(gehe(true) - TEMPO * SCHULTER.sprint) < 1e-9); assert.ok(SCHULTER.sprint > 1.2 && SCHULTER.sprint <= 2);
  // on inline skates (a later feature, z.skates): the top speed, reached after a few seconds
  const rolle = (sprint) => { const z = { ab: [0, 0], tasten: [0, 1], ziel: null, rechts: true, faehrt: false, phase: 0, sprint, skates: true }; for (let i = 0; i < 240; i++) schritt(z, 1 / 60, []); return z.tempo; };
  assert.ok(Math.abs(rolle(false) - TEMPO) < 0.05); assert.ok(Math.abs(rolle(true) - TEMPO * SCHULTER.sprint) < 0.08);
  // L: the bearing along the last drive is the one whose "into the picture" is that drive
  for (const v of [[0, 1], [1, 0], [-0.6, 0.8], [0, -1]]) { const { vor } = blickBei(kursEntlang(v)); assert.ok(Math.abs(vor[0] - v[0]) < 1e-9 && Math.abs(vor[1] - v[1]) < 1e-9, `behind a drive along ${v}`); }
  // ZL: high enough to see the quarter, and never lower than the distance chosen
  assert.ok(SCHULTER.ueberblick >= 200 && SCHULTER.ueberblick <= 500 && SCHULTER.ueberblick < FAHRT.weit);
  // ZR: the free look on top of the rail; looking up, the camera stays above the ground and looks at a point above the figure
  const bahn = schiene(FAHRT.viertel, 0);
  assert.equal(mitUmsehen(bahn, 0), bahn, 'no free look: the rail as it is');
  const hoch = mitUmsehen(bahn, SCHULTER.hoch), tief = mitUmsehen(bahn, -SCHULTER.tief), auge = (o) => o.ziel + o.abstand * Math.sin((o.neigung * Math.PI) / 180);
  assert.ok(hoch.neigung < -20, `it looks ${(-hoch.neigung).toFixed(0)}° above the horizon`); assert.ok(Math.abs(auge(hoch) - FAHRT.tief) < 1e-9 && hoch.ziel > 3);
  assert.equal(tief.neigung, neigungBei(FAHRT.viertel) + SCHULTER.tief); assert.equal(tief.ziel, 1, 'looking down keeps looking at the figure'); assert.ok(auge(tief) > auge(bahn));
  for (const u of [-25, -10, 5, 20, 35, 50]) assert.ok(auge(mitUmsehen(bahn, u)) >= FAHRT.tief - 1e-9, `above the ground at ${u}°`);
  assert.ok(mitUmsehen(schiene(FAHRT.weit, 0), -60).neigung <= 88, 'never past straight down');
});

test('match input: an untouched or doubled pad steers nothing, a resting trigger is no direction, the pad in use is not pulled by keys', async () => {
  const { ruheWaechter, achsenwert, padWach, mischen, RUHE } = await import('../src/input/pads.js');
  // axes at rest: a trigger at -1, a hat at 1.29, a slightly worn stick
  const ruheVon = ruheWaechter(), pad = { index: 0, id: 'x', axes: [0, 0, 0.08, -1, -1, 0, 1, 0, 0, 1.29] };
  const ruhe = ruheVon(pad);
  assert.equal(achsenwert(pad.axes, ruhe, 3), 0, 'a resting trigger is not "left held"');
  assert.equal(achsenwert(pad.axes, ruhe, 6), 0); assert.equal(achsenwert(pad.axes, ruhe, 9), 0);
  assert.equal(achsenwert(pad.axes, ruhe, 2), 0, 'the small offset is taken off');
  assert.equal(achsenwert([0.7, -0.4], ruhe, 0), 0.7, 'the left stick is read as it is'); assert.equal(achsenwert([0.7, -0.4], ruhe, 1), -0.4);
  assert.ok(Math.abs(achsenwert([0, 0, 0.9], ruhe, 2) - 0.82) < 1e-9);
  // a stick held when first seen is a stick again after it has rested in the middle
  const gehalten = { index: 1, id: 'y', axes: [0, 0, 0.9, 0] }, r2 = ruheWaechter();
  assert.equal(achsenwert(gehalten.axes, r2(gehalten), 2), 0);
  gehalten.axes = [0, 0, 0, 0]; for (let i = 0; i < RUHE.zurueck + 1; i++) r2(gehalten);
  assert.equal(achsenwert([0, 0, 0.9, 0], r2({ ...gehalten }), 2), 0.9);
  // awake: a button going down, a button already down when first seen, or the left stick moving; not a still listing
  const still = {}; for (let i = 0; i < 200; i++) assert.equal(padWach(still, [0, 0], [1, -1, 0, 0]), false, 'axes that never move wake nothing');
  const knopf = {}; assert.equal(padWach(knopf, [0, 0], [0, 0]), false); assert.equal(padWach(knopf, [0, 1], [0, 0]), true); assert.equal(padWach(knopf, [0, 0], [0, 0]), true, 'awake stays awake');
  assert.equal(padWach({}, [1, 0], [0, 0]), true, 'held from the start: the hand is on it');
  const stick = {}; assert.equal(padWach(stick, [0], [0.05, 0]), false); assert.equal(padWach(stick, [0], [0.2, 0]), false); assert.equal(padWach(stick, [0], [0.6, 0]), true);
  // merged device: the largest push wins among those that count
  const A = ['shoot', 'pass'], g = (kind, x, extra = {}) => ({ kind, connected: true, wach: true, down: {}, move: { x, y: 0 }, ...extra });
  const taste = g('keyboard', -1, { down: { pass: true } }), echtes = g('gamepad', 0.4, { down: { shoot: true } }), geist = g('gamepad', 1, { wach: false });
  let m = mischen([taste, echtes, geist], 'gamepad', A);
  assert.deepEqual(m, { down: { shoot: true, pass: false }, move: { x: 0.4, y: 0 } }, 'pad in use: neither the key nor the untouched listing counts');
  m = mischen([taste, echtes, geist], 'keyboard', A);
  assert.equal(m.move.x, -1); assert.equal(m.down.pass, true); assert.equal(m.down.shoot, true, 'keys in use: everything awake counts, as before');
  assert.deepEqual(mischen([taste, geist], 'gamepad', A).move, { x: -1, y: 0 }, 'no pad awake: the keys steer');
  assert.deepEqual(mischen([g('gamepad', 1, { connected: false })], 'gamepad', A).move, { x: 0, y: 0 });
});
