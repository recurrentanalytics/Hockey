// Die KI nutzt die Züge der Spieler (docs/hockey/PLAN.md, Stufe I): Täuschen gegen einen Stockcheck, Lupfpass über einen
// Schläger in der Passbahn, Querpass vors Tor mit Direktschuss, Schlagschuss von der Spitze. Wie oft, entscheidet die
// Stufe (`kniff`). Kopflos, mit festem Zufall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, seed, DT, INPUT } from './helpers/headless.mjs';
const { RINK } = await import('../src/config.js');
const { AI_LEVELS } = await import('../src/game/ai.js');

/** Home (AI, `difficulty`) against away, play on, no referee. */
function partie(difficulty, heim = 2, gast = 1) {
  const m = new Match({ home: { team: 'blazers', skaters: heim }, away: { team: 'waves', skaters: gast }, humans: [], ai: ['home', 'away'], difficulty });
  m.state = 'play'; m.timer = 0; m.draw = null; m.ref = null;
  return m;
}

test('the levels: the harder, the more the AI uses the moves; kinder hardly at all', () => {
  const k = ['kids', 'easy', 'normal', 'hard'].map((l) => AI_LEVELS[l].kniff);
  assert.deepEqual(k, [...k].sort((a, b) => a - b), 'rising with the level');
  assert.ok(k[0] <= 0.2 && k[3] === 1, `kinder ${k[0]}, hard ${k[3]}`);
});

test('a lob over a stick in the lane: only when asked for and the receiver stands open beyond it', () => {
  seed(1);
  const m = partie('normal', 2, 1);
  const [a, b] = m.skaters.filter((s) => s.sideKey === 'home');
  const o = m.skaters.find((s) => s.sideKey === 'away');
  const A = m.sides.home.attack;
  a.place(0, 0, A > 0 ? 0 : Math.PI); b.place(A * 10, 0, 0); o.place(A * 5, 0.2, 0);
  for (const s of m.skaters) { s.vel.x = 0; s.vel.y = 0; }
  const opps = [o];
  assert.equal(m.ai.passTarget(a, 'home', opps, false), null, 'along the floor the lane is shut');
  const lob = m.ai.passTarget(a, 'home', opps, true);
  assert.ok(lob?.mate === b && lob.lupfer, 'over the stick it is a lob to the open teammate');
  // the defender right at the receiver: no lob either (it would come down on his stick)
  o.place(A * 9.2, 0.2, 0);
  assert.equal(m.ai.passTarget(a, 'home', opps, true), null, 'no lob onto a marked receiver');
});

test('a pass across to the slot is taken as a one-timer: shot straight off the blade, without stopping it', () => {
  let direkt = 0, angenommen = 0;
  for (let n = 0; n < 12; n++) {
    seed(100 + n);
    const m = partie('hard', 2, 0);
    const [a, b] = m.skaters;
    const A = m.sides.home.attack, gx = A * RINK.goalLineX;
    // the passer by the boards, the receiver in the slot facing him
    a.place(gx - A * 6, 6, 0); b.place(gx - A * 6, -1.5, Math.PI / 2);
    for (const s of m.skaters) { s.vel.x = 0; s.vel.y = 0; s.ai = { decideT: 9, charging: false, chargeTo: 0, pokeT: 0 }; }
    m.puck.carrier = a; a.hasPuck = true; m.puck.pos.x = a.pos.x; m.puck.pos.y = a.pos.y;
    a.dir = Math.atan2(b.pos.y - a.pos.y, b.pos.x - a.pos.x);
    m.pass(a);
    let schuss = null;
    for (let t = 0; t < 1.5 && !schuss; t += DT) {
      m.update(DT, INPUT);
      schuss = m.events.find((e) => e.type === 'shot' && e.by === b) ?? null;
      if (m.puck.carrier === b && !schuss) { angenommen++; break; }
    }
    if (schuss?.direkt) {
      direkt++;
      assert.ok(Math.sign(m.puck.vel.x) === A, 'the shot goes towards the net');
    }
  }
  assert.ok(direkt >= 6, `hard takes most of them direct (${direkt} of 12, ${angenommen} stopped)`);
});

test('in games: dekes, lobs, one-timers and slap shots from the point happen, more on hard than on kinder; the game still flows', () => {
  const zaehle = (level) => {
    const z = { deke: 0, lupfer: 0, direkt: 0, weit: 0, schuesse: 0 };
    for (let g = 0; g < 2; g++) {
      seed(500 + g);
      const m = new Match({ home: { team: 'blazers', skaters: 4 }, away: { team: 'waves', skaters: 4 }, humans: [], ai: ['home', 'away'], difficulty: level });
      for (let t = 0; t < 300; t += DT) {
        m.update(DT, INPUT);
        for (const e of m.events) {
          if (e.type === 'deke') z.deke++;
          if (e.type === 'pass' && e.lupfer) z.lupfer++;
          if (e.type === 'shot') { z.schuesse++; if (e.direkt) z.direkt++; if (m.puck.shot?.dist >= 16 && m.puck.shot.charge >= 0.75) z.weit++; }
        }
      }
    }
    return z;
  };
  const hart = zaehle('hard'), kinder = zaehle('kids');
  assert.ok(hart.deke > 2 * kinder.deke && hart.deke > 20, `dekes: hard ${hart.deke}, kinder ${kinder.deke}`);
  assert.ok(hart.lupfer > kinder.lupfer && hart.lupfer > 5, `lobs: hard ${hart.lupfer}, kinder ${kinder.lupfer}`);
  assert.ok(hart.direkt > kinder.direkt && hart.direkt >= 3, `one-timers: hard ${hart.direkt}, kinder ${kinder.direkt}`);
  assert.ok(hart.weit >= 1, `slap shots from the point on hard (${hart.weit})`);
  assert.ok(hart.schuesse > 25 && kinder.schuesse > 25, `shots still happen (hard ${hart.schuesse}, kinder ${kinder.schuesse})`);
});
