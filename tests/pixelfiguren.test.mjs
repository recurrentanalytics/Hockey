// The match figures from the art library (src/world/pixelfiguren.js, assets/characters/hockey/): one drawn kid for
// every team, dressed by swapping colours; the manifest says which frame is which pose and where hand and head are.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodePng } from '../tools/assets/png.mjs';
import { FELD, TORWART, MASS, KELLE, kelle, kleidung, zielfarben, einfaerben, zutaten, bildmasse, bildFuer } from '../src/world/pixelfiguren.js';
import { SKATER_POSES } from '../src/world/figures.js';
import { TEAMS, RES } from '../src/config.js';

const manifest = JSON.parse(fs.readFileSync(new URL('../assets/manifest.json', import.meta.url), 'utf8'));
const feld = manifest.assets.find((a) => a.id === FELD), torwart = manifest.assets.find((a) => a.id === TORWART);
const bild = (a) => decodePng(fs.readFileSync(new URL(`../assets/${a.file}`, import.meta.url)));
const hex = (d, i) => '#' + [0, 1, 2].map((j) => d[i + j].toString(16).padStart(2, '0')).join('');
const hsl = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2; if (!d) return [0, 0, l]; const t = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(t * 60 + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l]; };

test('hockey figures: the strips are in the library with a frame for every pose the match asks for', () => {
  assert.ok(feld && torwart, 'skater and goalie are listed in the manifest');
  assert.equal(MASS, RES, 'one sprite pixel is one pixel of the rink art');
  for (const pose of Object.keys(SKATER_POSES)) {
    const f = bildFuer(feld.posen, pose);
    assert.ok(Number.isInteger(f) && f >= 0 && f < feld.frames, `${pose} → frame ${f}`);
  }
  // the animated cycles really cycle, and an unknown pose falls back to gliding
  assert.equal(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => bildFuer(feld.posen, `stride${i}`))).size, 8);
  assert.equal(new Set([0, 1, 2, 3].map((i) => bildFuer(feld.posen, `cross${i}`))).size, 4);
  assert.equal(bildFuer(feld.posen, 'handstand'), bildFuer(feld.posen, 'glide'));
  assert.notEqual(bildFuer(feld.posen, 'cheerA'), bildFuer(feld.posen, 'cheerB'));
  for (const pose of ['stance', 'breathe', 'shuffleA', 'shuffleB', 'butterfly', 'glove', 'blocker', 'cover']) assert.ok(bildFuer(torwart.posen, pose) < torwart.frames, pose);
  assert.equal(feld.bilder.length, feld.frames); assert.equal(torwart.bilder.length, torwart.frames);
});

test('hockey figures: every part\'s colours are in the picture, and helmet and jersey can be told apart', () => {
  for (const a of [feld, torwart]) {
    const im = bild(a), da = new Set();
    for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) da.add(hex(im.data, i));
    const alle = Object.values(a.teile).flat();
    for (const f of alle) assert.ok(da.has(f), `${a.id}: the picture has ${f}`);
    assert.equal(new Set(alle).size, alle.length, `${a.id}: no colour belongs to two parts`);
  }
  for (const teil of ['trikot', 'helm', 'streifen', 'saum', 'hose', 'handschuh', 'haut', 'haar']) assert.ok(feld.teile[teil]?.length, `skater has ${teil}`);
});

test('hockey figures: a team\'s kit keeps the shading and puts the team colour on the main shade', () => {
  const storm = kleidung(feld.teile, TEAMS.storm, { hair: '#c4632e' });
  assert.equal(storm.get(feld.teile.trikot[0]), TEAMS.storm.main);
  assert.equal(storm.get(feld.teile.helm[0]), TEAMS.storm.helmet);
  assert.equal(storm.get(feld.teile.haar[0]), '#c4632e');
  // the jersey's darker shade stays darker, in the same hue
  const [h0, , l0] = hsl(storm.get(feld.teile.trikot[0])), [h1, , l1] = hsl(storm.get(feld.teile.trikot[1]));
  assert.ok(l1 < l0 && Math.abs(h0 - h1) < 2, 'shade of the same purple');
  // every team gets a kit of its own
  const kits = new Set(Object.values(TEAMS).map((t) => [...kleidung(feld.teile, t)].join()));
  assert.equal(kits.size, Object.keys(TEAMS).length);
  // looks: skin, Bonny's fur, a Borsti's grey hair
  assert.notEqual(zielfarben(TEAMS.waves, { skin: 2 }).haut, zielfarben(TEAMS.waves, { skin: 0 }).haut);
  assert.notEqual(zielfarben(TEAMS.borstentiere, { kind: 'boar' }).haut, zielfarben(TEAMS.borstentiere, {}).haut);
  assert.notEqual(zielfarben(TEAMS.borstis, { kind: 'bald' }).haar, zielfarben(TEAMS.borstis, {}).haar);
  // recolouring touches the kit only: outline and skates stay as drawn, nothing becomes see-through
  const im = bild(feld), neu = einfaerben(im.data, storm);
  let gleich = 0, anders = 0;
  for (let i = 0; i < neu.length; i += 4) { assert.equal(neu[i + 3], im.data[i + 3]); if (!im.data[i + 3]) continue; if (hex(neu, i) === hex(im.data, i)) gleich++; else anders++; }
  assert.ok(anders > 3000 && gleich > 3000, `${anders} pixels dressed, ${gleich} left as drawn`);
});

test('hockey figures: Bonny gets snout and ear, a Borsti glasses, everybody else nothing', () => {
  const im = bild(feld), deckt = (x, y) => im.data[(y * im.width + x) * 4 + 3] > 0;
  assert.deepEqual(zutaten(feld, {}, deckt), []);
  assert.deepEqual(zutaten(feld, { hair: '#f2c14e', skin: 1 }, deckt), []);
  const keiler = zutaten(feld, { kind: 'boar' }, deckt), brille = zutaten(feld, { kind: 'bald' }, deckt);
  assert.ok(keiler.length > feld.frames * 6 && brille.length > feld.frames * 3, `${keiler.length} and ${brille.length} pixels`);
  for (const [x, y, farbe] of [...keiler, ...brille]) {
    assert.ok(x >= 0 && x < im.width && y >= 0 && y < im.height && /^#[0-9a-f]{6}$/.test(farbe));
  }
  // every frame seen from the side gets its snout; each pixel stays inside its own frame
  const Z = feld.frame.w, jeBild = new Map();
  for (const [x] of keiler) jeBild.set(Math.floor(x / Z), (jeBild.get(Math.floor(x / Z)) ?? 0) + 1);
  for (const pose of ['glide', 'stride0', 'stride4', 'windup', 'release', 'stop', 'cheerA']) assert.ok(jeBild.get(bildFuer(feld.posen, pose)) >= 6, `${pose} shows the boar`);
});

test('hockey figures: frame geometry for the match: anchor between the skates, the hand on the glove, lying frames marked', () => {
  const g = bildmasse(feld, bildFuer(feld.posen, 'glide'));
  assert.equal(g.w, feld.frame.w * MASS); assert.equal(g.ax, feld.anchor.x * MASS); assert.equal(g.ay, feld.anchor.y * MASS);
  assert.ok(g.pixel && !g.liegt && g.top === null && g.num === null);
  assert.ok(g.hand.x > 0 && g.hand.x < 24 && g.hand.y < -12 && g.hand.y > -40, `hand in front of the body: ${JSON.stringify(g.hand)}`);
  assert.ok(g.headTop < -56 && g.headTop > -72, `a kid of about 32 sprite pixels: ${g.headTop}`);
  assert.ok(bildmasse(feld, bildFuer(feld.posen, 'sprawl')).liegt, 'the sprawl is drawn lying down');
  assert.ok(bildmasse(feld, bildFuer(feld.posen, 'sprawl')).headTop > -40, 'and is low');
  // wind-up: the fists are behind the body; cheering: above the head, on the same side in both frames
  assert.ok(bildmasse(feld, bildFuer(feld.posen, 'windup')).hand.x < 0);
  const a = bildmasse(feld, bildFuer(feld.posen, 'cheerA')).hand, b = bildmasse(feld, bildFuer(feld.posen, 'cheerB')).hand;
  assert.ok(a.y < -50 && b.y < -50 && Math.sign(a.x) === Math.sign(b.x), 'stick stays in one hand while cheering');
  // every hand and eye lies inside its frame and on the figure
  const im = bild(feld), Z = feld.frame.w;
  feld.bilder.forEach((b2, f) => {
    assert.ok(b2.hand && b2.hand[0] >= 0 && b2.hand[0] < Z && b2.hand[1] >= 0 && b2.hand[1] < feld.frame.h, `frame ${f} has a hand`);
    for (const [x, y] of b2.augen ?? []) assert.ok(im.data[(y * im.width + f * Z + x) * 4 + 3] > 0, `frame ${f}: eye on the figure`);
  });
  const t = bildmasse(torwart, 0);
  assert.equal(t.ax, torwart.anchor.x * MASS); assert.ok(t.headTop < -56);
});

test('hockey figures: the goalie holds a stick: straight from the butt end through the blocker hand, the blade only at the bottom', () => {
  for (const [pose, nr] of Object.entries(torwart.posen)) {
    const g = bildmasse(torwart, nr);
    assert.ok(g.kelle, `${pose}: the blocker hand is measured`);
    assert.ok(g.kelle.x < 0, `${pose}: the blocker is on the goalie's back side (${g.kelle.x})`);
    const k = kelle(g.kelle);
    // one straight line: butt end, hand, paddle and heel lie on it
    const quer = (p) => Math.abs((k.ferse.x - k.ende.x) * (p.y - k.ende.y) - (k.ferse.y - k.ende.y) * (p.x - k.ende.x)) / Math.hypot(k.ferse.x - k.ende.x, k.ferse.y - k.ende.y);
    assert.ok(quer(k.hand) < 1e-6 && quer(k.paddel) < 1e-6, `${pose}: no bend at the hand`);
    assert.ok(k.ende.y < k.hand.y && k.hand.y < k.paddel.y && k.paddel.y <= k.ferse.y + 1e-9, `${pose}: butt end on top, heel at the bottom`);
    assert.ok(Math.abs(Math.hypot(k.ferse.x - k.hand.x, k.ferse.y - k.hand.y) - KELLE.laenge) < 0.01, `${pose}: the stick keeps its length`);
    assert.equal(k.spitze.y, k.ferse.y); assert.equal(k.spitze.x - k.ferse.x, KELLE.blatt);
    assert.ok(k.ferse.x > k.hand.x, `${pose}: the blade is in front of the hand`);
  }
  // in the stance and on the knees the blade stands on the ground in front of the pads; with the blocker up the stick comes up
  const an = (pose) => kelle(bildmasse(torwart, bildFuer(torwart.posen, pose)).kelle);
  for (const pose of ['stance', 'breathe', 'shuffleA', 'shuffleB', 'butterfly', 'glove', 'cover']) { assert.ok(an(pose).amBoden, pose); assert.equal(an(pose).ferse.y, 0); }
  assert.ok(!an('blocker').amBoden && an('blocker').ferse.y < -6, 'blocker save: the blade is in the air');
  assert.ok(an('cover').ferse.x > an('stance').ferse.x + 5, 'covering the ball: the stick lies flat ahead');
});
