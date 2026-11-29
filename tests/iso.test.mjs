// Graphics option B, the isometric pixel view: angles, zoom steps, whole pixels (src/welt/iso.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ISO, istIso, treppe, richtung, zoomStufe, sichtBreite, einrasten, ziehen } from '../src/welt/iso.js';

test('iso: a line on the ground runs two pixels across for one up; the view is turned 45° to the court and turns in quarters', () => {
  assert.ok(Math.abs(treppe() - 0.5) < 1e-12, 'the 2:1 stair');
  assert.ok(Math.abs(richtung(118.42) - 163.42) < 1e-9);
  assert.ok(Math.abs(richtung(118.42, 4) - richtung(118.42)) < 1e-9, 'four quarter turns: back where it began');
  assert.equal(richtung(0, -1), 315);
  for (let d = -3; d <= 3; d++) { const h = richtung(10, d); assert.ok(h >= 0 && h < 360); }
});

test('iso: zoom in whole steps of pixels per metre, the view as wide as the screen allows', () => {
  // whole pixels per metre, or whole metres per pixel when zoomed far out
  assert.ok(ISO.stufen.every((s) => s > 0 && (Number.isInteger(s) || Number.isInteger(1 / s))), 'whole pixels per metre, or metres per pixel');
  assert.ok(ISO.stufen.every((s, i) => i === 0 || s > ISO.stufen[i - 1]), 'in order');
  // as far out as the other views (the follow camera reaches 2.2 km), as near as before
  assert.ok(sichtBreite(1200, ISO.stufen[0]) >= 2200, 'the whole district across a wide window');
  assert.ok(sichtBreite(1200, ISO.stufen.at(-1)) <= 50);
  assert.ok(Math.abs(sichtBreite(1200, ISO.stufen[ISO.start]) - 100) < 1, 'it opens about 100 m wide, as before');
  assert.equal(ISO.aufloesung, 1, 'drawn at the same resolution as the other views: no break when the view changes');
  assert.equal(zoomStufe(0, -1), 0); assert.equal(zoomStufe(ISO.stufen.length - 1, 1), ISO.stufen.length - 1); assert.equal(zoomStufe(2, 1), 3);
  assert.equal(sichtBreite(1200, 12, 3), 1200 / 3 / 12);
});

test('iso: the camera holds on whole render pixels, and a drag moves the ground with the hand', () => {
  for (const [e, n] of [[3.37, -12.81], [101.05, 44.4], [-0.01, 0.02]]) for (const h of [45, 163.42, 300]) {
    const px = 12, [a, b] = einrasten([e, n], h, px), r = (h * Math.PI) / 180;
    const quer = (a * Math.cos(r) - b * Math.sin(r)) * px, laengs = (a * Math.sin(r) + b * Math.cos(r)) * 0.5 * px;
    assert.ok(Math.abs(quer - Math.round(quer)) < 1e-6 && Math.abs(laengs - Math.round(laengs)) < 1e-6, 'on whole pixels across and along');
    assert.ok(Math.hypot(a - e, b - n) < 0.2, 'never more than a pixel or two away');
  }
  // looking north at 12 render px/m, 3 screen px a render px (4 screen px a metre): 36 px to the right moves the view 9 m west
  const [de, dn] = ziehen([36, 0], 0, 12, 3);
  assert.ok(Math.abs(de + 9) < 1e-9 && Math.abs(dn) < 1e-9);
  const [de2, dn2] = ziehen([0, 18], 0, 12, 3);
  assert.ok(Math.abs(de2) < 1e-9 && Math.abs(dn2 - 9) < 1e-9, 'down the screen: 4.5 m on the screen are 9 m along the ground');
});

test('iso: the address decides, then the device; ?grafik=a always goes back', () => {
  const q = (s) => new URLSearchParams(s);
  assert.equal(istIso(q('?grafik=iso'), null), true); assert.equal(istIso(q('?grafik=a'), 'iso'), false);
  assert.equal(istIso(q(''), 'iso'), true); assert.equal(istIso(q(''), 'a'), false); assert.equal(istIso(q(''), null), false);
});
