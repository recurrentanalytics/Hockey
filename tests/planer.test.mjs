// Der Planer (src/welt/planer.js): festes Budget je Bild, mindestens ein Schritt, Aufträge über viele Bilder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planer } from '../src/welt/planer.js';

/** A clock that only moves when work says so. */
const uhrwerk = () => { let t = 0; return { uhr: () => t, vor: (ms) => { t += ms; } }; };

test('a frame takes steps while the budget lasts, and at least one', () => {
  const u = uhrwerk(), p = planer({ budget: 2, uhr: u.uhr });
  p.bild();
  let n = 0;
  while (p.darf()) p.miss('x', () => { u.vor(0.7); n++; });
  assert.equal(n, 3); // 0.7, 1.4, 2.1: the third started at 1.4 < 2
  p.bild();
  n = 0;
  while (p.darf() && n < 10) p.miss('x', () => { u.vor(50); n++; });
  assert.equal(n, 1, 'a long step still runs, once');
  assert.deepEqual(p.stand().x, [4, 52, 50]);
});

test('a job runs over frames, the higher rank first, and resolves with its value', async () => {
  const u = uhrwerk(), p = planer({ budget: 2, uhr: u.uhr }), reihe = [];
  const job = (name, n, ms) => (function* () { for (let i = 0; i < n; i++) { u.vor(ms); reihe.push(name); yield; } return name; })();
  const a = p.auftrag('a', job('a', 3, 1.5));
  const b = p.auftrag('b', job('b', 1, 1), { vorrang: 1 });
  p.bild(); p.takt(); // b (1 ms), then a starts (at 1 < 2): 2.5 ms
  assert.deepEqual(reihe, ['b', 'a']);
  p.bild(); p.takt(); // a, a? the first at 0, ends 1.5 < 2: the second starts too
  assert.deepEqual(reihe, ['b', 'a', 'a', 'a']);
  assert.equal(p.leer, false, 'the generator has not said done yet');
  p.bild(); p.takt();
  assert.equal(p.leer, true);
  assert.equal(await a, 'a'); assert.equal(await b, 'b');
});

test('a job that throws is dropped and rejects; the others go on', async () => {
  const p = planer({ budget: 2, uhr: () => 0 });
  const kaputt = p.auftrag('kaputt', (function* () { yield; throw new Error('weg'); })());
  const gut = p.auftrag('gut', (function* () { yield; return 1; })());
  p.bild(); for (let i = 0; i < 5; i++) p.takt();
  await assert.rejects(kaputt, /weg/);
  assert.equal(await gut, 1);
});

test('leeren works everything off without frames', async () => {
  const u = uhrwerk(), p = planer({ budget: 2, uhr: u.uhr });
  let pausen = 0;
  const fertig = p.auftrag('viel', (function* () { for (let i = 0; i < 10; i++) { u.vor(5); yield; } return 'ok'; })());
  await p.leeren({ budget: 12, pause: async () => { pausen++; } });
  assert.equal(await fertig, 'ok');
  assert.equal(pausen, 4, 'slices of 12 ms: 3 steps (0, 5, 10 start), 3, 3, then the last and done');
  assert.equal(p.budget, 2, 'the frame budget is back');
});
