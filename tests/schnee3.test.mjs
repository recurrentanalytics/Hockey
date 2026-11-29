// Der Schnee auf der Erde des Anflugs (src/drei/schnee3.js): welche Kacheln der NASA-Karte, die verirrten Punkte heraus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHNEE, kachelGrad, kachelnFuer, entrauschen, schneeSicht, kartenGewicht, tageFuer, istSchnee } from '../src/drei/schnee3.js';

test('the tiles of the snow map: the whole world coarse, Germany fine', () => {
  assert.equal(kachelGrad(2), 72); assert.equal(kachelGrad(5), 9);
  assert.equal(kachelnFuer(2, [-180, -90, 180, 90]).length, 15, '5 across, 3 down');
  assert.equal(kachelnFuer(SCHNEE.welt, [-180, -90, 180, 90]).length, 6, 'the coarse shell: 3 across, 2 down');
  const { stufe, w, s, e, n } = SCHNEE.nah;
  assert.deepEqual(kachelnFuer(stufe, [w, s, e, n]), [[20, 3], [21, 3], [22, 3], [20, 4], [21, 4], [22, 4], [20, 5], [21, 5], [22, 5]]);
  assert.ok(w < 9.74 && e > 9.74 && s < 46 && n > 52.39, 'the fine shell covers Hannover and the Alps');
  assert.match(SCHNEE.url(2, 0, 2, '2026-11-27'), /^https:\/\/gibs\.earthdata\.nasa\.gov\/.*MODIS_Terra_L3_NDSI_Snow_Cover_Daily\/default\/2026-11-27\/500m\/2\/0\/2\.png$/);
  assert.deepEqual(tageFuer(new Date('2026-11-29T12:00:00Z')), ['2026-11-27', '2026-11-26', '2026-11-25'], 'the last days, from the day before yesterday back');
  assert.match(SCHNEE.quelle, /NASA/);
});

test('a lone speck is no snow; a snowfield is, with soft edges', () => {
  const w = 20, h = 20, m = new Uint8Array(w * h);
  m[2 * w + 2] = 1; // a speck
  for (let y = 8; y < 18; y++) for (let x = 8; x < 18; x++) m[y * w + x] = 1; // a field
  const d = entrauschen(m, w, h);
  assert.equal(d[2 * w + 2], 0, 'the speck is gone');
  assert.equal(d[13 * w + 13], 255, 'the middle of the field is white');
  assert.ok(d[8 * w + 8] > 0 && d[8 * w + 8] < 255, 'its corner is soft');
  assert.equal(d[0], 0);
});

test('the shells fade as the camera comes down', () => {
  assert.equal(schneeSicht(1e6), 1); assert.equal(schneeSicht(5000), 0); assert.ok(schneeSicht(19000) > 0 && schneeSicht(19000) < 1);
});

test('round Hannover the world\'s weather decides, far away the map', () => {
  assert.equal(kartenGewicht(0, 0), 0, 'no snow at the Boni: none drawn round it, whatever the map says');
  assert.equal(kartenGewicht(0, 1), 1, 'snow at the Boni: the map\'s snow round it shows');
  assert.equal(kartenGewicht(2000e3, 0), 1, 'Scandinavia and the Alps: the map');
  const mitte = kartenGewicht((SCHNEE.umkreis[0] + SCHNEE.umkreis[1]) / 2, 0); assert.ok(mitte > 0.3 && mitte < 0.7, 'a soft edge');
});

test('only strong snow counts: the map draws weak values yellow, strong ones towards red', () => {
  assert.ok(istSchnee(240, 150, 143, 255), 'NDSI about 76');
  assert.ok(!istSchnee(240, 230, 130, 255), 'NDSI about 9: a cloud edge, not snow');
  assert.ok(!istSchnee(240, 150, 143, 0), 'nothing drawn');
  assert.ok(istSchnee(255, 0, 0, 255), 'NDSI 100');
});
