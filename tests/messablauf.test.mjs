// Die faire Leistungsmessung (src/drei/welt3/messablauf.js, Vertrag MESSUNG.md): Zeitplan, Kreis- und Flugkamera, Kennzahlen, Ausgabeformat.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ABLAUF, ABSCHNITTE, gpuKurz, zeitplan, abschnittBei, glatt, kreisKamera, flugKamera, kennzahlen, ergebnisBauen, tafelZeilen } from '../src/drei/welt3/messablauf.js';
import { bauBlatt, kameraVon } from '../src/drei/welt3/blatt.js';

const rahmen = JSON.parse(fs.readFileSync(new URL('../locations/boni/geo/rahmen.json', import.meta.url), 'utf8'));
const nah = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('Zeitplan: 3 s Aufwärmen, sechs Blätter je 8 s, Kreis 20 s, Flug 12 s; in dieser Reihenfolge', () => {
  const plan = zeitplan();
  assert.deepEqual(plan.map((p) => p.name), ['aufwaermen', 'start', 'boni', 'strasse', 'tauen', 'daemmerung', 'sturm', 'kreis', 'flug']);
  assert.deepEqual(ABSCHNITTE, ['start', 'boni', 'strasse', 'tauen', 'daemmerung', 'sturm', 'kreis', 'flug']);
  assert.deepEqual(plan.map((p) => p.bis_s - p.von_s), [3, 8, 8, 8, 8, 8, 8, 20, 12]);
  assert.equal(plan.at(-1).bis_s, 3 + 48 + 20 + 12);
  assert.equal(plan[0].gewertet, false); assert.ok(plan.slice(1).every((p) => p.gewertet));
  for (let i = 1; i < plan.length; i++) assert.equal(plan[i].von_s, plan[i - 1].bis_s, 'lückenlos');
});

test('abschnittBei: der Abschnitt zur Zeit, an der Grenze der neue, nach dem Ende keiner', () => {
  const plan = zeitplan();
  assert.equal(abschnittBei(plan, 0).name, 'aufwaermen'); assert.equal(abschnittBei(plan, 2.99).name, 'aufwaermen');
  assert.equal(abschnittBei(plan, 3).name, 'start'); assert.equal(abschnittBei(plan, 10.99).name, 'start'); assert.equal(abschnittBei(plan, 11).name, 'boni');
  assert.equal(abschnittBei(plan, 51).name, 'kreis'); assert.equal(abschnittBei(plan, 71).name, 'flug'); assert.equal(abschnittBei(plan, 82.99).name, 'flug');
  assert.equal(abschnittBei(plan, 83), null);
});

const basis = { fov: 50, nah: 0.3, fern: 4000 };
test('Kreis: Radius 35 m, Höhe 10 m, Blick auf die Mitte in 1 m, Start im Süden, gegen den Uhrzeigersinn, 360° in 20 s', () => {
  for (const s of [0, 3.3, 5, 10, 15, 19.9]) { const k = kreisKamera(s, basis); nah(Math.hypot(k.auge[0], k.auge[1]), 35); nah(k.auge[2], 10); assert.deepEqual(k.ziel, [0, 0, 1]); assert.equal(k.fov, 50); }
  const s0 = kreisKamera(0, basis).auge; nah(s0[0], 0); nah(s0[1], -35); // Süden
  const o = kreisKamera(5, basis).auge; nah(o[0], 35); nah(o[1], 0, 1e-9); // nach 5 s im Osten (gegen den Uhrzeigersinn: Süd, Ost, Nord, West)
  const n = kreisKamera(10, basis).auge; nah(n[0], 0, 1e-9); nah(n[1], 35);
  const w = kreisKamera(15, basis).auge; nah(w[0], -35); nah(w[1], 0, 1e-9);
  const ganz = kreisKamera(20, basis).auge; nah(ganz[0], 0, 1e-9); nah(ganz[1], -35); // einmal herum
});

test('Flug: von start nach boni in 12 s, smoothstep, Ort, Ziel und Sichtfeld linear dazwischen', () => {
  const start = kameraVon(bauBlatt('start', rahmen)), boni = kameraVon(bauBlatt('boni', rahmen));
  const a = flugKamera(0, start, boni), b = flugKamera(ABLAUF.flug_s, start, boni), m = flugKamera(6, start, boni);
  assert.deepEqual(a.auge, start.auge); assert.deepEqual(a.ziel, start.ziel);
  b.auge.forEach((v, i) => nah(v, boni.auge[i], 1e-9)); b.ziel.forEach((v, i) => nah(v, boni.ziel[i], 1e-9));
  m.auge.forEach((v, i) => nah(v, (start.auge[i] + boni.auge[i]) / 2, 1e-9)); // in der Mitte der Zeit die Mitte des Wegs (smoothstep(0,5) = 0,5)
  const q = flugKamera(3, start, boni), e = glatt(0.25); nah(q.auge[0], start.auge[0] + (boni.auge[0] - start.auge[0]) * e, 1e-9);
  assert.ok(e < 0.25, 'smoothstep fängt langsam an');
  nah(glatt(-1), 0); nah(glatt(2), 1);
});

test('Kennzahlen: Bilder durch Zeit, 1000 durch das 99. Perzentil (nächster Rang), Maximum, Hänger über 100 ms', () => {
  const k = kennzahlen(Array(100).fill(10));
  assert.deepEqual(k, { fps_mittel: 100, fps_1pct: 100, p99_ms: 10, max_ms: 10, haenger: 0 });
  // 98 Bilder zu 10 ms, eines zu 20, eines zu 150: das 99. Perzentil ist das 99. Bild (20 ms), das Maximum 150, ein Hänger
  const z = [...Array(98).fill(10), 20, 150], k2 = kennzahlen(z);
  assert.equal(k2.p99_ms, 20); assert.equal(k2.fps_1pct, 50); assert.equal(k2.max_ms, 150); assert.equal(k2.haenger, 1);
  assert.equal(k2.fps_mittel, Math.round((100 * 1000 / (980 + 170)) * 10) / 10);
  assert.equal(kennzahlen([]), null);
  assert.equal(kennzahlen([100, 100.5]).haenger, 1, 'genau 100 ms ist kein Hänger');
});

test('Ergebnis im Format des Vertrags: alle Felder, acht Abschnitte, Gesamt über alle Bilder', () => {
  const meta = { fassung: 'browser', commit: 'abc1234', geraet: 'Test', gpu: 'GPU', browser_oder_os: 'Chrome 1 · Mac', aufloesung: [1920, 1080], vsync: true };
  const bildzeiten = Object.fromEntries(ABSCHNITTE.map((n, i) => [n, Array(60).fill(16 + i)]));
  const e = ergebnisBauen({ meta, bildzeiten, ladezeit_s: 3.456 });
  assert.deepEqual(Object.keys(e), ['fassung', 'commit', 'geraet', 'gpu', 'browser_oder_os', 'aufloesung', 'vsync', 'ladezeit_s', 'abschnitte', 'gesamt']);
  assert.equal(e.ladezeit_s, 3.46); assert.deepEqual(e.aufloesung, [1920, 1080]);
  assert.deepEqual(e.abschnitte.map((a) => a.name), ABSCHNITTE);
  for (const a of e.abschnitte) assert.deepEqual(Object.keys(a), ['name', 'fps_mittel', 'fps_1pct', 'p99_ms', 'max_ms', 'haenger']);
  assert.deepEqual(Object.keys(e.gesamt), ['fps_mittel', 'fps_1pct', 'p99_ms', 'max_ms', 'haenger']);
  assert.equal(e.gesamt.max_ms, 23); assert.equal(e.abschnitte[0].p99_ms, 16);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(e)));
});

test('Tafel: Kopf, eine Zeile je Abschnitt, Gesamt, Ladezeit', () => {
  const meta = { fassung: 'browser', commit: 'abc1234', geraet: 'Test', gpu: 'GPU', browser_oder_os: 'Chrome 1 · Mac', aufloesung: [1920, 1080], vsync: false };
  const e = ergebnisBauen({ meta, bildzeiten: Object.fromEntries(ABSCHNITTE.map((n) => [n, Array(30).fill(16.7)])), ladezeit_s: 2 });
  const z = tafelZeilen(e);
  assert.match(z[0], /MESSUNG BROWSER 1920×1080 · VSync aus/); assert.match(z[2], /^abc1234 · Test/);
  assert.equal(z.length, 3 + 1 + 1 + 8 + 1 + 1 + 1);
  assert.match(z.at(-1), /Laden 2\.0 s/); assert.match(z.at(-3), /^GESAMT/);
  for (const n of ABSCHNITTE) assert.ok(z.some((l) => l.startsWith(n)), n);
  assert.ok(Math.max(...z.map((l) => l.length)) <= 62, 'passt in große Schrift');
  assert.equal(gpuKurz('ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)'), 'Apple M4');
  assert.ok(gpuKurz('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002487) Direct3D11 vs_5_0 ps_5_0, D3D11)').startsWith('NVIDIA GeForce RTX 3060'));
});
