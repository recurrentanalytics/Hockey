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
