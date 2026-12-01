// The controls on the picture (src/welt/bedienung.js): the touch screen's pad of direction keys, the V key between
// driving and the isometric view, the help card for each view; and the gamepad's north button for the same change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { padRichtung, naechsteAnsicht, istTouch, hilfeFuer, hilfeHtml, ueberblickZiel, BLICK, istZug, blickZug, blickRueckkehr, kneifFaktor } from '../src/welt/bedienung.js';
import { lies } from '../src/welt/steuerpult.js';

const nah = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('pad: up on the pad drives into the picture, right to the right; a still middle, never faster than full', () => {
  assert.deepEqual(padRichtung(0, 0, 60), [0, 0]);
  assert.deepEqual(padRichtung(5, -5, 60), [0, 0], 'the dead middle');
  const hoch = padRichtung(0, -60, 60), rechts = padRichtung(60, 0, 60);
  assert.ok(nah(hoch[0], 0) && nah(hoch[1], 1), 'screen y runs down: a finger above the middle is up');
  assert.ok(nah(rechts[0], 1) && nah(rechts[1], 0));
  const weit = padRichtung(300, -300, 60);
  assert.ok(nah(Math.hypot(...weit), 1) && nah(weit[0], -weit[1] * -1), 'beyond the rim: full speed, the same direction');
  const halb = padRichtung(0, -35, 60);
  assert.ok(halb[1] > 0.3 && halb[1] < 0.7, 'half way out: about half speed');
  for (let w = 0; w < 360; w += 15) { const r = (w * Math.PI) / 180, v = padRichtung(Math.sin(r) * 50, -Math.cos(r) * 50, 60); assert.ok(nah(Math.atan2(v[0], v[1]), Math.atan2(Math.sin(r), Math.cos(r)), 1e-9), 'any direction, not only four'); }
});

test('views: V swaps driving and the isometric view, and from the overview it starts driving', () => {
  assert.equal(naechsteAnsicht('fahren'), 'iso');
  assert.equal(naechsteAnsicht('iso'), 'schraeg', 'one key goes through all three views');
  assert.equal(naechsteAnsicht('schraeg'), 'fahren');
  for (const v of ['schraeg', 'oben', 'platz', 'spiel']) assert.equal(naechsteAnsicht(v), 'fahren');
});

test('touch screen: a coarse pointer, or the address says so', () => {
  const q = (s) => new URLSearchParams(s), grob = () => ({ matches: true }), fein = () => ({ matches: false });
  assert.equal(istTouch(q(''), grob), true); assert.equal(istTouch(q(''), fein), false);
  assert.equal(istTouch(q('?touch=1'), fein), true); assert.equal(istTouch(q('?touch=0'), grob), false);
  assert.equal(istTouch(q('')), false, 'no matchMedia: no pad');
});

test('help: each view has its card for keys, controller and touch; the card shows only the device in the hand', () => {
  const n = { ok: 'A', nord: 'X', west: 'Y', r: 'R', l: 'L', zr: 'ZR', zl: 'ZL', start: 'START' };
  for (const v of ['fahren', 'iso', 'schraeg']) {
    const h = hilfeFuer(v);
    for (const teil of ['tastatur', 'controller', 'touch']) assert.ok(h[teil](n).length > 0, `${v}: ${teil}`);
    assert.ok(h.tastatur(n).some((z) => z.includes('V: nächste Ansicht')), `${v}: the V key is told`);
  }
  assert.equal(hilfeFuer('oben'), hilfeFuer('schraeg'), 'the other overviews share the overview card');
  assert.ok(hilfeFuer('iso').tastatur(n).some((z) => z.includes('Q und E')));
  assert.ok(hilfeFuer('iso').controller(n).some((z) => z.includes('L und R: in Vierteln drehen')), 'the shoulders turn the iso view');
  assert.ok(hilfeFuer('schraeg').controller(n).some((z) => z.includes('kippen')) && hilfeFuer('schraeg').tastatur(n).some((z) => z.includes('ganze Erde')), 'the overview tilts and goes out to the planet');
  assert.ok(hilfeFuer('iso').touch(n).some((z) => z.includes('Steuerkreuz')) && hilfeFuer('fahren').touch(n).some((z) => z.includes('Steuerkreuz')));
  // one device at a time
  const tasten = hilfeHtml('fahren', 'tastatur'), pad = hilfeHtml('fahren', 'controller', n), finger = hilfeHtml('fahren', 'touch');
  assert.ok(tasten.includes('Pfeiltasten') && !tasten.includes('Stick') && !tasten.includes('Steuerkreuz unten links'));
  assert.ok(pad.includes('Linker Stick') && !pad.includes('Pfeiltasten'));
  assert.ok(finger.includes('Steuerkreuz unten links') && !finger.includes('Pfeiltasten'));
  // the pad's own letters: on a Nintendo-lettered pad the top button is X, on an Xbox pad Y
  assert.ok(pad.includes('X: nächste Ansicht') && pad.includes('R: sprinten'));
  assert.ok(hilfeHtml('fahren', 'controller').includes('Y: nächste Ansicht'), 'without names: Xbox letters');
  // every card says how a match starts and where the menu is, and can be closed
  for (const h of [tasten, pad, finger]) { assert.ok(h.includes('Spiel starten: auf den Platz fahren')); assert.ok(h.includes('Menü')); assert.ok(h.includes('class="k zu"')); }
  assert.ok(pad.includes('dann A') && tasten.includes('dann Enter'));
  assert.ok(hilfeHtml('iso', 'gibtsnicht').includes('Pfeiltasten'), 'an unknown device reads as the keyboard');
});

test('gamepad: the north button (Y on an Xbox pad) is the change of view', () => {
  const knoepfe = (n, an) => Array.from({ length: n }, (_, i) => ({ pressed: an.includes(i), value: an.includes(i) ? 1 : 0 }));
  const pad = (an) => ({ id: 'Xbox Wireless Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: knoepfe(17, an) });
  assert.equal(lies(pad([3])).wechsel, true);
  assert.equal(lies(pad([0])).wechsel, false, 'A is not it');
});

test('match: the start button shows on the court in the follow view and in the isometric view, not in the overview', async () => {
  const { amPlatzSichtbar } = await import('../src/welt/spieler.js');
  const mitte = [0, 0], draussen = [30, 0];
  assert.equal(amPlatzSichtbar({ folgt: true, sichtKurs: null, ab: mitte }), true, 'driving');
  assert.equal(amPlatzSichtbar({ folgt: false, sichtKurs: 163.4, ab: mitte }), true, 'isometric');
  assert.equal(amPlatzSichtbar({ folgt: false, sichtKurs: null, ab: mitte }), false, 'overview: the figure is not what one looks at');
  assert.equal(amPlatzSichtbar({ folgt: false, sichtKurs: 163.4, ab: draussen }), false, 'off the court');
});

test('figure: in the isometric view the pictures drawn from above, turned the way it drives; elsewhere as before', async () => {
  const { bildSatz } = await import('../src/welt/spieler.js');
  const b = { rechts: 'R', links: 'L', hinten: 'H', vorn: 'V', isoVorn: { rechts: 'iVR', links: 'iVL' }, isoHinten: { rechts: 'iHR', links: 'iHL' } };
  const iso = { folgt: false, sichtKurs: 163.4 };
  assert.equal(bildSatz({ ...iso, oben: false, rechts: true }, b), 'iVR', 'down and right: from the front, facing right');
  assert.equal(bildSatz({ ...iso, oben: false, rechts: false }, b), 'iVL', 'down and left: mirrored');
  assert.equal(bildSatz({ ...iso, oben: true, rechts: true }, b), 'iHR', 'up and right: from behind');
  assert.equal(bildSatz({ ...iso, oben: true, rechts: false }, b), 'iHL');
  assert.equal(bildSatz({ folgt: true, sichtKurs: null, sicht: 'hinten', rechts: true }, b), 'H', 'the follow view keeps its pictures');
  assert.equal(bildSatz({ folgt: false, sichtKurs: null, sicht: 'seite', rechts: false }, b), 'L', 'the overview too');
  assert.equal(bildSatz({ ...iso, oben: true, rechts: true, sicht: 'seite' }, { ...b, isoVorn: null }), 'R', 'without the iso pictures: as before');
});

test('pad: the figure comes up to speed quickly, rolls out a little slower, and the arrows show the way', async () => {
  const { glaette, pfeileFuer, PAD } = await import('../src/welt/bedienung.js');
  let v = [0, 0];
  for (let i = 0; i < 3; i++) v = glaette(v, [0, 1], 1 / 60);
  assert.ok(v[1] > 0.3 && v[1] < 0.8, `after 50 ms about half way: ${v[1]}`);
  for (let i = 0; i < 30; i++) v = glaette(v, [0, 1], 1 / 60);
  assert.deepEqual(v, [0, 1], 'after half a second: the finger\'s speed exactly');
  let w = [0, 1];
  for (let i = 0; i < 3; i++) w = glaette(w, [0, 0], 1 / 60);
  assert.ok(w[1] > 1 - v[1] * 0 - 0.8 && w[1] < 1, 'letting go: still rolling');
  let a = [0, 0], b = [0, 1];
  for (let i = 0; i < 3; i++) { a = glaette(a, [0, 1], 1 / 60); b = glaette(b, [0, 0], 1 / 60); }
  assert.ok(1 - b[1] < a[1], 'rolling out is gentler than starting');
  for (let i = 0; i < 120; i++) w = glaette(w, [0, 0], 1 / 60);
  assert.deepEqual(w, [0, 0], 'and then it stands still exactly');
  assert.deepEqual(glaette([0.5, 0], [0.5, 0], 0.1), [0.5, 0]);
  assert.ok(PAD.anlauf < PAD.auslauf);
  assert.deepEqual(pfeileFuer([0, 1]), { hoch: true, runter: false, rechts: false, links: false });
  assert.deepEqual(pfeileFuer([0.7, 0.7]), { hoch: true, runter: false, rechts: true, links: false }, 'diagonal: two arrows');
  assert.deepEqual(pfeileFuer([0.1, -0.1]), { hoch: false, runter: false, rechts: false, links: false });
});

test('overview key: in from anywhere, back to the view before (driving when none)', () => {
  assert.equal(ueberblickZiel('fahren', 'iso'), 'schraeg');
  assert.equal(ueberblickZiel('iso', 'fahren'), 'schraeg');
  assert.equal(ueberblickZiel('schraeg', 'iso'), 'iso');
  assert.equal(ueberblickZiel('schraeg', 'fahren'), 'fahren');
  assert.equal(ueberblickZiel('schraeg', undefined), 'fahren');
});

test('help cards name the overview key for every device and the pad button in its own lettering', () => {
  assert.match(hilfeHtml('fahren', 'tastatur'), /O: Überblick/);
  assert.match(hilfeHtml('fahren', 'controller'), /VIEW: Überblick an oder aus/);
  assert.match(hilfeHtml('iso', 'controller', { ...{ nord: 'X', l: 'L', r: 'R', zr: 'ZR' }, select: '−' }), /−: Überblick an oder aus/);
  assert.match(hilfeHtml('ueberblick', 'controller'), /VIEW: zurück/);
  assert.doesNotMatch(hilfeHtml('fahren', 'touch'), /dorthin fahren/, 'tap-to-drive is not there, the card must not promise it');
});

test('look round by touch: a tap stays a tap, a drag turns and tilts within limits, the tilt eases back after a pause', () => {
  assert.equal(istZug(3, 4), false, 'a short tap or a wobble');
  assert.equal(istZug(BLICK.schwelle, 5), true);
  const l = blickZug(-100, 0); assert.ok(l.kurs > 0 && l.neig === 0, 'finger left: bearing changes, no tilt');
  assert.equal(blickZug(0, 100000).neig, BLICK.neigMin, 'finger far down: looks up, to the limit');
  assert.equal(blickZug(0, -100000).neig, BLICK.neigMax);
  assert.ok(blickZug(0, 40, 5).neig < 5, 'down looks up from where it was');
  let s = { neig: 20, ruhe: 0 };
  for (let t = 0; t < 1.0; t += 0.05) s = blickRueckkehr(s.neig, s.ruhe, 0.05);
  assert.equal(s.neig, 20, 'held while the pause lasts');
  for (let t = 0; t < 6; t += 0.05) s = blickRueckkehr(s.neig, s.ruhe, 0.05);
  assert.equal(s.neig, 0, 'then back to the rail');
});

test('pinch: spreading brings the camera nearer, pinching takes it back, a jump is limited', () => {
  assert.ok(kneifFaktor(100, 120) < 1 && kneifFaktor(120, 100) > 1);
  assert.equal(kneifFaktor(100, 1000), 0.67);
  assert.equal(kneifFaktor(0, 100), 1);
});
