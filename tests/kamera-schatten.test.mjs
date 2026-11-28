// The follow camera of the quarter and the shadows of the figures: the numbers behind them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAHRT, neigungBei } from '../src/welt/spieler.js';
import { vorDerFigur } from '../src/welt/baeume.js';
import { FLECK, fleckRadius, querZumLicht } from '../src/welt/figurenschatten.js';

test('follow camera: near and flat between the houses, far and steep above the court', () => {
  assert.ok(FAHRT.nah < FAHRT.viertel && FAHRT.viertel < FAHRT.platz && FAHRT.platz < FAHRT.weit);
  assert.equal(neigungBei(FAHRT.nah), FAHRT.flachste);
  assert.ok(neigungBei(FAHRT.viertel) > 15 && neigungBei(FAHRT.viertel) < 22, `the quarter is seen ${neigungBei(FAHRT.viertel).toFixed(1)}° below the horizon`);
  assert.ok(Math.abs(neigungBei(FAHRT.platz) - 30) < 3, 'on the court about the game camera\'s tilt, so entering a match is no jump');
  assert.equal(neigungBei(2), neigungBei(FAHRT.nah)); assert.equal(neigungBei(999), neigungBei(FAHRT.weit));
  for (let d = FAHRT.nah; d < FAHRT.weit; d += 1) assert.ok(neigungBei(d + 1) > neigungBei(d), 'the farther, the steeper');
  // the camera stays above head height, also at its nearest
  const hoehe = (d) => 1 + d * Math.sin((neigungBei(d) * Math.PI) / 180);
  assert.ok(hoehe(FAHRT.nah) > 2.2, `nearest camera ${hoehe(FAHRT.nah).toFixed(1)} m up`); assert.ok(hoehe(FAHRT.viertel) > 3.5 && hoehe(FAHRT.viertel) < 6);
});

test('window in the trees: only trees that could cover the player are redrawn with one', () => {
  const punkt = [0, 0], kamera = [0, -10], baum = (a, b, krone = 3) => ({ ab: [a, b], krone });
  assert.ok(vorDerFigur(punkt, kamera, baum(0, -5)), 'between camera and player');
  assert.ok(vorDerFigur(punkt, kamera, baum(2, -9)), 'beside the camera, its crown reaches into the view');
  assert.ok(vorDerFigur(punkt, kamera, baum(0, -12)), 'just behind the camera: the crown hangs over it');
  assert.ok(!vorDerFigur(punkt, kamera, baum(0, 6)), 'beyond the player');
  assert.ok(!vorDerFigur(punkt, kamera, baum(9, -5)), 'far to the side');
  assert.ok(!vorDerFigur(punkt, kamera, baum(0, -20)), 'far behind the camera');
  assert.ok(vorDerFigur(punkt, kamera, baum(7, -5), 6), 'a wide sprite counts by its width');
});

test('figure shadows: the cast face stands across the light, the patch fits under the feet', () => {
  const nah = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
  // sun in the south: the face runs east–west; sun in the east: north–south
  let q = querZumLicht(180); nah(Math.abs(q[0]), 1); nah(q[1], 0);
  q = querZumLicht(90); nah(q[0], 0); nah(Math.abs(q[1]), 1);
  for (const az of [0, 37, 118, 250, 359]) { const [x, y] = querZumLicht(az), s = [Math.sin((az * Math.PI) / 180), Math.cos((az * Math.PI) / 180)]; nah(x * x + y * y, 1); nah(x * s[0] + y * s[1], 0); }
  nah(querZumLicht(92, 2)[0], querZumLicht(90)[0]);
  assert.ok(fleckRadius(0.05) === FLECK.kleinster && fleckRadius(9) === FLECK.groesster);
  assert.ok(fleckRadius(1.1) > 0.3 && fleckRadius(1.1) < 0.6, 'a child\'s patch is about as wide as its feet');
  assert.ok(FLECK.nachts < FLECK.tags && FLECK.tags <= 0.5);
});
