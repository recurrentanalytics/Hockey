// The drawn grounds in the Three.js probe (src/drei/boden3.js): where a tile lies, how fine it is painted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { toUtm32, fromUtm32 } from '../src/welt/utm.js';
import { bildZuUtm, noetigeDichte, aufloesungFuer, BODEN3 } from '../src/drei/boden3.js';

const nah = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} statt ${b}`);

test('a picture of a longitude/latitude rectangle lands on the right UTM metres, corners and middle', () => {
  const [w, s] = fromUtm32(550350, 5804240), [e, n] = fromUtm32(551000, 5804890);
  const r = { west: w, south: s, east: e, north: n }, seite = 8192;
  const nw = bildZuUtm(r, seite, [0, 0]), se = bildZuUtm(r, seite, [seite, seite]);
  assert.deepEqual(nw.map(Math.round), toUtm32(w, n).map(Math.round), 'top left is north-west');
  assert.deepEqual(se.map(Math.round), toUtm32(e, s).map(Math.round), 'bottom right is south-east');
  const m = bildZuUtm(r, seite, [seite / 2, seite / 2]), [ml, mb] = [(w + e) / 2, (s + n) / 2];
  const [me, mn] = toUtm32(ml, mb); nah(m[0], me, 1e-6, 'middle east'); nah(m[1], mn, 1e-6, 'middle north');
});

test('how fine the ground must be: the nearer, the finer; a straight-down camera the same everywhere', () => {
  const nahD = noetigeDichte({ hoehePx: 800, fov: 50, abstand: 5 }), fernD = noetigeDichte({ hoehePx: 800, fov: 50, abstand: 200 });
  assert.ok(nahD > fernD * 30, 'near is far finer than far');
  nah(noetigeDichte({ hoehePx: 800, fov: 90, abstand: 400 }), 1, 1e-9, '800 px over 800 m');
  nah(noetigeDichte({ ortho: true, breitePx: 1000, breiteM: 250 }), 4, 1e-9, 'straight down: screen width over the width shown');
  assert.ok(Number.isFinite(noetigeDichte({ abstand: 0 })), 'never infinite at the eye');
});

test('a tile takes the smallest resolution that suffices, at most the finest', () => {
  assert.equal(aufloesungFuer(0.1, 82), 64, 'far away: the coarsest');
  assert.equal(aufloesungFuer(2, 82), 256, '164 px needed → 256');
  assert.equal(aufloesungFuer(12.5, 82), 1024, 'the house fronts\' pixel size → the finest');
  assert.equal(aufloesungFuer(100, 82), 1024, 'never finer than the finest');
  assert.deepEqual(BODEN3.aufloesungen, [...BODEN3.aufloesungen].sort((a, b) => a - b), 'resolutions in order');
  assert.ok(BODEN3.reihenfolge.foto < BODEN3.reihenfolge.pixel && BODEN3.reihenfolge.pixel < BODEN3.reihenfolge.boden, 'photo, pixel ground, drawn ground: in this order');
  assert.ok(BODEN3.schaerfe > 0 && BODEN3.schaerfe <= 1);
});
