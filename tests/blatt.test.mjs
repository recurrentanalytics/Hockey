// Die Blattkameras (src/drei/welt3/blatt.js): die sechs Motive als Daten, die Umrechnung zwischen Platzrahmen, Meter Ost/Nord und UTM,
// die angehaltene Zeit und die Beschreibung für Godot (docs/godot/BLATTKAMERAS.json, geschrieben von tools/test/blatt.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MOTIVE, BLATT_NAMEN, BLATT, FEST_MS, bauBlatt, platzRahmen, haltZeit, herzAmHalt, sonneDesFluchs, titelbildKamera } from '../src/drei/welt3/blatt.js';
import { sonnenFlackern } from '../src/drei/look3.js';
import { TITELBILD } from '../src/drei/welt3/start.js';

const rahmen = JSON.parse(fs.readFileSync(new URL('../locations/boni/geo/rahmen.json', import.meta.url), 'utf8'));
const nah = (a, b, eps = 1e-2) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('sechs Blätter mit den Namen der Aufgabe', () => {
  assert.deepEqual(BLATT_NAMEN, ['start', 'boni', 'strasse', 'tauen', 'daemmerung', 'sturm']);
  assert.equal(BLATT.breite, 1920); assert.equal(BLATT.hoehe, 1080);
  assert.throws(() => bauBlatt('gibtsnicht', rahmen), /Unbekanntes Blatt/);
});

test('Platzrahmen: hin und zurück, und die Mitte ist der Ursprung', () => {
  const pr = platzRahmen(rahmen);
  assert.deepEqual(pr.utm([0, 0, 0]), [rahmen.ursprung_utm32[0], rahmen.ursprung_utm32[1], 0]);
  for (const ab of [[3, -2, 1.5], [-12.6, 9, 0], [20, 30, 5]]) { const r = pr.platz(pr.lokal(ab)); nah(r[0], ab[0]); nah(r[1], ab[1]); nah(r[2], ab[2]); }
  // a läuft von A nach D: 12,6 m vor der Mitte in a ist die Ecke D (rahmen/platz.geojson: platz_ab D = 12,62; −9,0)
  const d = pr.utm(pr.lokal([12.62, -9, 0]));
  nah(d[0], 550661.62, 0.15); nah(d[1], 5804559.28, 0.15);
});

test('jedes Motiv: Kamera, Figur und Welt in allen drei Rahmen, Zahlen endlich, Sichtfeld senkrecht', () => {
  for (const n of BLATT_NAMEN) {
    const b = bauBlatt(n, rahmen), m = MOTIVE[n];
    assert.equal(b.name, n); assert.ok(b.titel.length > 10);
    for (const p of [b.kamera.auge, b.kamera.ziel]) for (const k of ['lokal_ost_nord_hoch', 'platz_a_b_hoch', 'utm32_ost_nord_hoch']) { assert.equal(p[k].length, 3); assert.ok(p[k].every(Number.isFinite), `${n} ${k}`); }
    assert.ok(b.kamera.fov_senkrecht_grad > 10 && b.kamera.fov_senkrecht_grad < 90);
    assert.ok(b.kamera.fern_m > b.kamera.nah_m);
    // der Blick geht nach unten oder waagerecht, nie in den Himmel, und die Kamera steht über dem Boden
    assert.ok(b.kamera.auge.lokal_ost_nord_hoch[2] > 1, `${n}: Kamera über dem Boden`);
    { const [a, z] = [b.kamera.auge.lokal_ost_nord_hoch, b.kamera.ziel.lokal_ost_nord_hoch], steigung = (Math.atan2(z[2] - a[2], Math.hypot(z[0] - a[0], z[1] - a[1])) * 180) / Math.PI;
      assert.ok(steigung < 15, `${n}: der Blick geht höchstens leicht nach oben (${steigung.toFixed(1)}°), nicht in den Himmel`); }
    assert.equal(!!b.figur, !!m.figur);
    if (b.figur) { assert.equal(b.figur.kennung, 'character.kind-a.winter'); assert.deepEqual(b.figur.ort.platz_a_b_hoch.slice(0, 2).map((v) => Math.round(v * 10) / 10), m.figur.ab); }
  }
});

test('Platzrahmen und UTM der Kamera stimmen miteinander überein', () => {
  const pr = platzRahmen(rahmen);
  for (const n of ['boni', 'strasse', 'tauen', 'daemmerung', 'sturm']) {
    const b = bauBlatt(n, rahmen), ab = MOTIVE[n].kamera.auge, u = b.kamera.auge.utm32_ost_nord_hoch;
    const lok = pr.lokal(ab); nah(u[0], rahmen.ursprung_utm32[0] + lok[0], 2e-3); nah(u[1], rahmen.ursprung_utm32[1] + lok[1], 2e-3); nah(u[2], ab[2], 1e-3);
    nah(b.kamera.auge.platz_a_b_hoch[0], ab[0], 2e-3); nah(b.kamera.auge.platz_a_b_hoch[1], ab[1], 2e-3);
  }
});

test('start: die Kamera des Startmenüs (TITELBILD, Zeit 0): 1700 m vom Ziel, 38° nach unten, Blick nach 200°', () => {
  const t = titelbildKamera(), z = t.ziel, a = t.auge;
  const d = Math.hypot(a[0] - z[0], a[1] - z[1], a[2] - z[2]);
  nah(d, TITELBILD.weite, 0.5);
  nah((Math.asin((a[2] - z[2]) / d) * 180) / Math.PI, 90 - TITELBILD.neigung, 0.05); // Blickwinkel unter dem Horizont
  const kurs = ((Math.atan2(z[0] - a[0], z[1] - a[1]) * 180) / Math.PI + 360) % 360;
  nah(kurs, TITELBILD.richtung, 0.05);
  const b = bauBlatt('start', rahmen);
  assert.equal(b.kamera.sichtweite_m, TITELBILD.sicht); assert.equal(b.kamera.ferne_stadt, true); assert.ok(b.kamera.fern_m >= 5000);
  assert.equal(b.figur, null);
});

test('Sonne des Fluchs: fest, tief, im Südwesten', () => {
  const s = sonneDesFluchs();
  nah(Math.hypot(...s.richtung_ost_nord_hoch), 1, 1e-3);
  assert.ok(s.hoehe_grad > 5 && s.hoehe_grad < 25);
  assert.ok(s.kompass_grad > 180 && s.kompass_grad < 270);
  assert.equal(s.wolkenschatten, 0);
});

test('angehaltene Zeit: das Herz steht auf dem Höhepunkt, die Sonne flackert nicht, nie vor der Wunschzeit', () => {
  assert.equal(sonnenFlackern(FEST_MS / 1000), 1); assert.ok(FEST_MS > 20_000, 'später als jede Ladezeit');
  for (const [start, frueh] of [[1000, 1400], [52_123.4, 60_000], [900, 190_000]]) {
    const t = haltZeit(start, frueh);
    assert.ok(t >= frueh - 1e-6 && t < frueh + 1150 + 1, 'höchstens ein Takt nach der Wunschzeit');
    assert.ok(herzAmHalt(start, t) > 0.99, `Herz ${herzAmHalt(start, t)}`);
    assert.equal(haltZeit(start, frueh), t);
  }
});

test('Weltzustand je Motiv: Tauen, Dämmerung, Fenster und Sturm nur dort, wo das Blatt sie zeigt', () => {
  const w = (n) => bauBlatt(n, rahmen).welt;
  assert.ok(w('tauen').tau.radius > 0 && w('tauen').tauBoden > 0 && w('tauen').puck === 'frei');
  assert.ok(w('daemmerung').daemmerung > 0.5 && w('daemmerung').fenster.naechste > 0 && w('daemmerung').puck === 'getragen');
  assert.ok(w('sturm').sturm > 0.3);
  for (const n of ['start', 'boni', 'strasse']) { const x = w(n); assert.equal(x.tau, null); assert.equal(x.daemmerung, 0); assert.equal(x.sturm, 0); }
  assert.ok(w('daemmerung').fenster.naechste <= 24, 'höchstens so viele Fenstergruppen, wie der Shader hält');
});

test('docs/godot/BLATTKAMERAS.json (wenn da): sechs Motive, so wie bauBlatt sie beschreibt', { skip: !fs.existsSync(new URL('../docs/godot/BLATTKAMERAS.json', import.meta.url)) }, () => {
  const j = JSON.parse(fs.readFileSync(new URL('../docs/godot/BLATTKAMERAS.json', import.meta.url), 'utf8'));
  assert.equal(j.look, 'fluch'); assert.deepEqual(j.motive.map((m) => m.name), BLATT_NAMEN);
  assert.deepEqual(j.ursprung_utm32, rahmen.ursprung_utm32);
  for (const m of j.motive) { const b = bauBlatt(m.name, rahmen); assert.deepEqual(m.kamera, b.kamera, `${m.name}: Kamera`); assert.deepEqual(m.figur, b.figur, `${m.name}: Figur`); }
  assert.deepEqual(j.sonne, sonneDesFluchs());
});
