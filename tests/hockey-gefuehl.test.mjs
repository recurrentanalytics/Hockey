// Das Hockeygefühl in Zahlen (docs/hockey/PLAN.md): Antritt, Ausrollen, Stopp, Wenderadius je Tempo, in der Halle und
// auf dem Boni-Platz (tools/test/gefuehl.mjs, je in einem eigenen Prozess, weil der Ort beim Laden festgelegt wird).
// Stufe A hält die Werte fest, damit jede Änderung am Fahren sichtbar wird: eine gewollte Änderung schreibt die
// Referenz neu mit UPDATE_REFERENZ=1 node --test tests/hockey-gefuehl.test.mjs (und gehört in den Commit-Text).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const REF = new URL('./referenz/hockey-gefuehl.json', import.meta.url);
const miss = (ort) => JSON.parse(execFileSync(process.execPath, [new URL('../tools/test/gefuehl.mjs', import.meta.url).pathname, ...(ort === 'boni' ? ['--boni'] : [])], { encoding: 'utf8' }));

test('the feel in numbers stays as recorded (halle and Boni court)', () => {
  const jetzt = { halle: miss('halle'), boni: miss('boni') };
  if (process.env.UPDATE_REFERENZ || !existsSync(REF)) { writeFileSync(REF, JSON.stringify(jetzt, null, 1) + '\n'); return; }
  const ref = JSON.parse(readFileSync(REF, 'utf8'));
  const vergleiche = (a, b, wo) => {
    if (typeof b === 'number') { assert.ok(Math.abs(a - b) <= Math.max(0.02, Math.abs(b) * 0.02), `${wo}: ${a} statt ${b}`); return; }
    if (b && typeof b === 'object') { for (const k of Object.keys(b)) vergleiche(a?.[k], b[k], `${wo}.${k}`); return; }
    assert.equal(a, b, wo);
  };
  vergleiche(jetzt, ref, 'gefuehl');
});

test('the measurement itself is sane: speeding up takes time, a stop is shorter than rolling out, all finite', () => {
  for (const ort of ['halle', 'boni']) {
    const m = miss(ort);
    assert.ok(m.antritt_s > 0.2 && m.antritt_s < 2, `${ort} antritt ${m.antritt_s}`);
    assert.ok(m.stopp_m <= m.ausrollen_m, `${ort}: stop ${m.stopp_m} vs roll ${m.ausrollen_m}`);
    for (const w of Object.values(m.wende)) assert.ok(Number.isFinite(w.radius_m) && w.radius_m > 0, `${ort} radius`);
  }
});

// Stufe B (30.11.): the targets of skating on edges (docs/hockey/PLAN.md). Slow is tight, fast is wide, a turn at
// speed costs little, the hockey stop is short, rolling out is longer than the stop.
test('skating on edges: turns widen with speed and cost little, the stop is short (targets of Stufe B)', () => {
  const h = miss('halle'), b = miss('boni');
  assert.ok(h.wende[7].radius_m >= 3.5, `halle: radius at 7 m/s ${h.wende[7].radius_m} (≥ 3.5)`);
  assert.ok(h.wende[3].radius_m <= 1.2, `halle: radius at 3 m/s ${h.wende[3].radius_m} (≤ 1.2)`);
  assert.ok(h.wende[3].radius_m < h.wende[5].radius_m && h.wende[5].radius_m < h.wende[7].radius_m, 'halle: wider with speed');
  assert.ok(h.wende[5].tempoverlust <= 0.1 && h.wende[7].tempoverlust <= 0.1, 'halle: a turn at speed keeps the speed');
  assert.ok(b.wende[5].tempoverlust <= 0.15, `boni: a turn at 5 m/s keeps the speed (${b.wende[5].tempoverlust})`);
  assert.ok(h.stopp_m <= 1.8 && b.stopp_m <= 1.3, `stop: halle ${h.stopp_m} (≤ 1.8), boni ${b.stopp_m} (≤ 1.3)`);
  assert.ok(h.ausrollen_m > 2 * h.stopp_m && b.ausrollen_m > 2 * b.stopp_m, 'rolling out is far longer than a stop');
  assert.ok(h.antritt_s >= 0.4 && h.antritt_s <= 0.8 && b.antritt_s >= 0.4 && b.antritt_s <= 0.8, 'a quick start (0.4–0.8 s to 90 %)');
});
