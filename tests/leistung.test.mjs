// Smooth before pretty (src/welt/leistung.js): the picture levels and the controller that picks them by frame time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STUFEN, WAHLEN, REGLER, startStufe, neuerRegler, regle, p95, dauernd } from '../src/welt/leistung.js';

const lauf = (r, wert, von, bis, schritt = 250) => { for (let t = von; t <= bis; t += schritt) r = regle(r, wert, t); return r; };

test('leistung: the levels save step by step, the style stays', () => {
  for (let i = 1; i < STUFEN.length; i++) {
    const a = STUFEN[i - 1], b = STUFEN[i];
    assert.ok(b.kaskaden <= a.kaskaden && b.schattenGroesse <= a.schattenGroesse && b.schattenWeite <= a.schattenWeite && b.gse >= a.gse && b.aufloesung <= a.aufloesung, `${b.name} costs no more than ${a.name}`);
  }
  assert.ok(STUFEN.every((s) => s.aufloesung >= 0.75), 'never coarser than three quarters: the pixel art stays readable');
  assert.equal(STUFEN[0].kaskaden, 4, 'the full level is what was there before');
  assert.equal(WAHLEN.schoen, 0); assert.equal(WAHLEN.fluessig, STUFEN.length - 1); assert.equal(WAHLEN.automatisch, null);
  assert.equal(startStufe({ klein: true }), 1); assert.equal(startStufe({ touch: true }), 1); assert.equal(startStufe({}), 0);
});

test('leistung: too slow for 3 s: one level down; a short hitch is not enough', () => {
  let r = neuerRegler(0);
  r = lauf(r, 30, 0, 2000); assert.equal(r.stufe, 0, 'two seconds: not yet');
  r = lauf(r, 10, 2250, 2500); r = lauf(r, 30, 2750, 4500); assert.equal(r.stufe, 0, 'interrupted by good frames: the clock starts again');
  r = lauf(r, 30, 4750, 8000); assert.equal(r.stufe, 1);
  r = lauf(r, 30, 8250, 11500); assert.equal(r.stufe, 2);
  r = lauf(r, 30, 11750, 20000); assert.equal(r.stufe, STUFEN.length - 1, 'never beyond the last');
});

test('leistung: good for 20 s: one level up, but not straight after a change, and no see-saw', () => {
  let r = neuerRegler(0);
  r = lauf(r, 30, 0, 3000); assert.equal(r.stufe, 1);
  r = lauf(r, 8, 3250, 22000); assert.equal(r.stufe, 1, 'locked for 20 s after going down');
  r = lauf(r, 8, 22250, 44000); assert.equal(r.stufe, 0, 'then up again');
  // down again at once: a relapse; after two of them it stays down
  r = lauf(r, 30, 44250, 47500); assert.equal(r.stufe, 1); assert.equal(r.rueckfaelle, 1);
  r = lauf(r, 8, 47750, 90000); assert.equal(r.stufe, 0);
  r = lauf(r, 30, 90250, 93500); assert.equal(r.stufe, 1); assert.equal(r.rueckfaelle, 2);
  r = lauf(r, 8, 93750, 200000); assert.equal(r.stufe, 1, 'stays where it is smooth');
  assert.equal(regle(r, NaN, 300000), r, 'no measurement: no change');
  assert.ok(REGLER.gut < REGLER.zuLang);
});

test('leistung: p95 of the last frames, and the world draws every frame while it is to be seen', () => {
  assert.ok(Number.isNaN(p95([16, 16])));
  assert.equal(p95([...Array(95).fill(16), ...Array(5).fill(40)]), 16);
  assert.equal(p95([...Array(90).fill(16), ...Array(10).fill(40)]), 40);
  assert.equal(dauernd({ sichtbar: true }), true); assert.equal(dauernd({ sichtbar: false }), false); assert.equal(dauernd({ laedt: true }), false);
});
