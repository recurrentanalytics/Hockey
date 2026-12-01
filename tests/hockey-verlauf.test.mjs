// Die Daten für die Entwicklungsseite (docs/hockey/verlauf.json, docs/hockey/ENTWICKLUNGSSEITE.md): vollständig und in
// der beschriebenen Form; der Kern der Geschichte (Kurven, Stopp, Tore) steht drin. Neu erzeugen mit
// node tools/test/hockey-verlauf.mjs --aus docs/hockey/verlauf.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const v = JSON.parse(readFileSync(new URL('../docs/hockey/verlauf.json', import.meta.url), 'utf8'));

test('the history data has every stage in the documented shape', () => {
  assert.equal(v.version, 1);
  assert.ok(v.stufen.length >= 4 && v.stufen[0].stufe === 'vorher');
  for (const s of v.stufen) {
    for (const k of ['stufe', 'titel', 'notiz', 'commit', 'datum', 'werte', 'gefuehl', 'balance']) assert.ok(k in s, `${s.stufe}: ${k}`);
    for (const ort of ['halle', 'boni']) {
      const g = s.gefuehl[ort], b = s.balance[ort];
      assert.ok(Number.isFinite(g.antritt_s) && Number.isFinite(g.stopp_m) && g.wende['3'], `${s.stufe} ${ort}: feel`);
      assert.ok(Number.isFinite(b.toreJeSpiel) && Array.isArray(b.nachEntfernung), `${s.stufe} ${ort}: balance`);
      assert.ok(s.werte[ort].SKATE.maxSpeed > 0, `${s.stufe} ${ort}: values`);
    }
  }
  const vorher = v.stufen[0], jetzt = v.stufen.at(-1);
  assert.ok(jetzt.gefuehl.halle.wende['7'].radius_m > 3 * vorher.gefuehl.halle.wende['7'].radius_m, 'the story: turns at speed are wide now');
});
