// The controls on the picture (src/welt/bedienung.js): the touch screen's pad of direction keys, the V key between
// driving and the isometric view, the help card for each view; and the gamepad's north button for the same change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { padRichtung, naechsteAnsicht, istTouch, hilfeFuer, hilfeHtml } from '../src/welt/bedienung.js';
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
  assert.equal(naechsteAnsicht('iso'), 'fahren');
  for (const v of ['schraeg', 'oben', 'platz', 'spiel']) assert.equal(naechsteAnsicht(v), 'fahren');
});

test('touch screen: a coarse pointer, or the address says so', () => {
  const q = (s) => new URLSearchParams(s), grob = () => ({ matches: true }), fein = () => ({ matches: false });
  assert.equal(istTouch(q(''), grob), true); assert.equal(istTouch(q(''), fein), false);
  assert.equal(istTouch(q('?touch=1'), fein), true); assert.equal(istTouch(q('?touch=0'), grob), false);
  assert.equal(istTouch(q('')), false, 'no matchMedia: no pad');
});

test('help: each view has its card, with keys, controller and touch; the touch part first on a touch screen', () => {
  for (const v of ['fahren', 'iso', 'schraeg']) {
    const h = hilfeFuer(v);
    for (const teil of ['tastatur', 'controller', 'touch']) assert.ok(h[teil].length > 0, `${v}: ${teil}`);
    assert.ok(h.tastatur.some((z) => z.includes('V')), `${v}: the V key is told`);
  }
  assert.equal(hilfeFuer('oben'), hilfeFuer('schraeg'), 'the other overviews share the overview card');
  assert.ok(hilfeFuer('iso').tastatur.some((z) => z.includes('Q und E')));
  assert.ok(hilfeFuer('iso').touch.some((z) => z.includes('Steuerkreuz')) && hilfeFuer('fahren').touch.some((z) => z.includes('Steuerkreuz')));
  const html = hilfeHtml('iso', true);
  assert.ok(html.indexOf('Touch') < html.indexOf('Tastatur'), 'touch first');
  assert.ok(hilfeHtml('iso', false).indexOf('Tastatur') < hilfeHtml('iso', false).indexOf('Touch'));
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
