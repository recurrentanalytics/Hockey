// The approach flight of the world view (src/welt/anflug.js): from the planet down to the city, then over Hannover
// (locations/boni/flugweg.js: Eilenriede, Maschsee, round the Neues Rathaus, Altstadt, Hauptbahnhof, Lister Meile) to the Boni.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kamera, zeile, GESCHICHTE, ENDE, STADTFLUG, kamerapfad } from '../src/welt/anflug.js';
import FLUGWEG from '../locations/boni/flugweg.js';

test('approach: starts above the whole planet and only comes down until the flight over the city begins', () => {
  const a = kamera(0);
  assert.ok(a.weite > 1.2e7 && a.richtung === 0 && a.neigung === 0, 'straight down on the planet at the start');
  let zuvor = Infinity;
  for (let t = 0; t <= STADTFLUG; t += 0.1) {
    const k = kamera(t);
    assert.ok(k.weite <= zuvor + 1e-6, `backs off at ${t}`); zuvor = k.weite;
    assert.deepEqual(k.ziel, [0, 0, 0], 'over the court'); assert.equal(k.stadt, false);
  }
  assert.ok(STADTFLUG >= 20.1, 'the recorded video (up to 20.1 s) is not touched');
  assert.deepEqual(kamera(-5), kamera(0)); assert.deepEqual(kamera(ENDE + 5), kamera(ENDE));
});

test('the flight over the city: smooth at the joint and all along, through its points, ending close over the court', () => {
  const vor = kamera(STADTFLUG - 0.01), nach = kamera(STADTFLUG + 0.01);
  assert.ok(Math.abs(Math.log(vor.weite / nach.weite)) < 0.03 && Math.abs(vor.richtung - nach.richtung) < 0.5, 'no jump where the city begins');
  for (const p of FLUGWEG.kamera.filter((k) => !k.anschluss)) {
    const k = kamera(p.t);
    assert.ok(Math.hypot(k.ziel[0] - p.ziel[0], k.ziel[1] - p.ziel[1]) < 1e-6 && Math.abs(k.weite - p.weite) < 1e-6, `through the point at ${p.t} s`);
  }
  let alt = kamera(STADTFLUG);
  for (let t = STADTFLUG + 0.05; t <= ENDE; t += 0.05) {
    const k = kamera(t), schritt = Math.hypot(k.ziel[0] - alt.ziel[0], k.ziel[1] - alt.ziel[1]);
    assert.ok(schritt < 40, `the target leaps at ${t.toFixed(2)} s (${schritt.toFixed(1)} m in 50 ms)`);
    assert.ok(Math.abs(Math.log(k.weite / alt.weite)) < 0.05, `the distance leaps at ${t.toFixed(2)} s`);
    assert.ok(k.neigung >= 0 && k.neigung <= 85 && k.stadt);
    alt = k;
  }
  const z = kamera(ENDE);
  assert.ok(Math.hypot(z.ziel[0], z.ziel[1]) < 1 && z.weite < 60, 'it ends close over the light at the court');
});

test('the landmarks lie on the way: each one within reach of the camera\'s target at some moment', () => {
  for (const id of ['eilenriede', 'zoo', 'maschsee', 'rathaus', 'marktkirche', 'bahnhof', 'boni']) {
    const w = FLUGWEG.wahrzeichen[id].ort; let naechst = Infinity;
    for (let t = STADTFLUG; t <= ENDE; t += 0.25) { const k = kamera(t); naechst = Math.min(naechst, Math.hypot(k.ziel[0] - w[0], k.ziel[1] - w[1])); }
    assert.ok(naechst < 700, `${id}: ${naechst.toFixed(0)} m from the camera's target at best`);
  }
});

test('approach: every line of the story is told once, in order, with pauses, and the flight outlasts the last one', () => {
  assert.equal(GESCHICHTE.length, 19);
  for (let i = 0; i < GESCHICHTE.length; i++) {
    assert.equal(zeile((GESCHICHTE[i].at + GESCHICHTE[i].until) / 2), i);
    if (i) assert.ok(GESCHICHTE[i].at >= GESCHICHTE[i - 1].until);
  }
  const pausen = GESCHICHTE.slice(1).filter((g, i) => g.at - GESCHICHTE[i].until >= 2.5).length;
  assert.ok(pausen >= 3, 'room without words, for the city');
  assert.ok(GESCHICHTE.some((g) => /Farbe/.test(g.text)) && GESCHICHTE.some((g) => /flach und grau/.test(g.text)) && GESCHICHTE.some((g) => /Eis/.test(g.text)), 'the houses lost their colour, grey and flat; the lake is ice');
  assert.ok(GESCHICHTE.some((g) => /Menschen hier sind grau/.test(g.text)) && GESCHICHTE.some((g) => /graues Land/.test(g.text)), 'a grey land, grey people');
  assert.ok(!GESCHICHTE.some((g) => /Ball/.test(g.text)), 'a puck now, and a secret');
  assert.ok(GESCHICHTE.some((g) => /Eilenriede/.test(g.text)) && GESCHICHTE.some((g) => /Rathaus/.test(g.text)) && GESCHICHTE.some((g) => /Zoo/.test(g.text)), 'the city forest, the zoo and the town hall have their lines');
  assert.equal(zeile(0), -1);
  assert.ok(ENDE >= GESCHICHTE.at(-1).until);
});

test('the town hall: the camera goes once all the way round its dome, close and above it, looking at it', () => {
  const r = FLUGWEG.wahrzeichen.rathaus.ort, nah = [];
  for (let t = STADTFLUG; t <= ENDE; t += 0.1) { const k = kamera(t); if (Math.hypot(k.ziel[0] - r[0], k.ziel[1] - r[1]) < 1) nah.push(k); }
  assert.ok(nah.length > 50, 'it holds on the town hall');
  let gedreht = 0; // (the bearing unwrapped while the camera looks at the dome)
  for (let i = 1; i < nah.length; i++) { let d = nah[i].richtung - nah[i - 1].richtung; while (d > 180) d -= 360; while (d < -180) d += 360; gedreht += d; }
  assert.ok(gedreht >= 350, `round the dome: ${gedreht.toFixed(0)}°`);
  for (const k of nah) {
    const hoehe = k.ziel[2] + k.weite * Math.cos((k.neigung * Math.PI) / 180);
    assert.ok(hoehe > 110 && k.weite < 450, `above the dome (${hoehe.toFixed(0)} m) and close (${k.weite.toFixed(0)} m)`);
  }
});

test('a camera path of its own (a trip over the city): through its points, smooth, still at the ends, the shorter way round', () => {
  const f = kamerapfad([{ t: 0, ziel: [0, 0, 0], weite: 300, richtung: 350, neigung: 50 }, { t: 6, ziel: [1500, -800, 0], weite: 900, richtung: 20, neigung: 60 }, { t: 12, ziel: [3000, -2000, 0], weite: 250, richtung: 40, neigung: 55 }]);
  assert.deepEqual(f(0).ziel, [0, 0, 0]); assert.ok(Math.abs(f(6).weite - 900) < 1e-6); assert.deepEqual(f(99).ziel, [3000, -2000, 0]);
  let alt = f(0);
  for (let t = 0.05; t <= 12; t += 0.05) { const k = f(t); assert.ok(Math.hypot(k.ziel[0] - alt.ziel[0], k.ziel[1] - alt.ziel[1]) < 40, `smooth at ${t}`); alt = k; }
  const r = [3, 4.5].map((t) => f(t).richtung); assert.ok(r.every((x) => x > 340 || x < 30), 'over north, not round the long way');
});
