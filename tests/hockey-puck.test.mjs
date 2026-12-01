// Puck und Schuss (docs/hockey/PLAN.md, Stufe D): Handgelenk- und Schlagschuss, Lupfpass, Täuschung, Puckverlust in
// harten Wenden nach Stufe, Zielhilfe nach Stufe, ein Torwart im Maß des Tores. Kopflos, mit festem Zufall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, seed, DT, openPlay } from './helpers/headless.mjs';
const { SHOT } = await import('../src/config.js');
const { PUCKVERLUST, ZIELHILFE, BRUCH } = await import('../src/game/match.js');
BRUCH.schuss = 0; // (a stick breaking is tested in hockey-schlaeger.test.mjs; here every slap shot holds)

/** A practice match with one human on the home side (and one teammate), opponents none; returns it and a pad. */
function partie(difficulty = 'normal') {
  const m = openPlay(new Match({ home: { team: 'blazers', skaters: 2 }, away: { team: 'waves', skaters: 0 }, humans: [{ side: 'home', controller: 'p' }], ai: [], difficulty }));
  const pad = { move: { x: 0, y: 0 }, down: {}, pressed: {}, released: {} };
  const input = { controller: () => pad };
  const ich = m.humans[0].skater;
  const gib = () => { m.puck.carrier = ich; ich.hasPuck = true; m.puck.pos.x = ich.pos.x; m.puck.pos.y = ich.pos.y; ich.protectT = 0; };
  /** Hold a button for `s` seconds, then let go (one step with released). */
  const halte = (taste, s) => {
    for (let t = 0; t < s; t += DT) { pad.down = { [taste]: true }; pad.pressed = t === 0 ? { [taste]: true } : {}; pad.released = {}; m.update(DT, input); }
    pad.down = {}; pad.pressed = {}; pad.released = { [taste]: true }; m.update(DT, input); pad.released = {};
  };
  return { m, pad, input, ich, gib, halte };
}

test('a tap is a quick, low wrist shot; holding winds up a harder slap shot', () => {
  seed(5);
  const a = partie(); a.gib(); a.halte('shoot', 0.05);
  assert.equal(a.m.puck.shot?.art, 'handgelenk');
  const v1 = Math.hypot(a.m.puck.vel.x, a.m.puck.vel.y);
  const b = partie(); b.gib(); b.halte('shoot', 0.9);
  assert.equal(b.m.puck.shot?.art, 'schlag');
  const v2 = Math.hypot(b.m.puck.vel.x, b.m.puck.vel.y);
  assert.ok(v1 > SHOT.minSpeed * 1.2, `wrist shot has bite: ${v1.toFixed(1)}`);
  assert.ok(v2 > v1 * 1.25, `slap ${v2.toFixed(1)} clearly harder than wrist ${v1.toFixed(1)}`);
});

test('a pass held a moment is a lob over the sticks; a tap stays on the floor', () => {
  seed(6);
  const a = partie(); a.gib(); a.halte('pass', 0.05);
  assert.ok(a.m.puck.vz <= 0.01 && a.m.puck.z < 0.1, 'tap: on the floor');
  const b = partie(); const mit = b.m.skaters.find((x) => x !== b.ich && x.sideKey === 'home'); b.ich.dir = 0; mit.pos.x = b.ich.pos.x + 9; mit.pos.y = b.ich.pos.y; b.gib(); b.halte('pass', 0.4);
  assert.ok(b.m.puck.vz > 1.5 || b.m.puck.z > 0.1, `held: in the air (z ${b.m.puck.z.toFixed(2)}, vz ${b.m.puck.vz.toFixed(2)})`);
  // and it comes down near the receiver (low enough to take there)
  const an = b.m.puck.passTo; assert.ok(an, 'a receiver');
  let naechst = 99, hoch = 9;
  for (let t = 0; t < 2.5 && naechst > 0.5; t += DT) { b.m.update(DT, b.input); const d = Math.hypot(b.m.puck.pos.x - an.pos.x, b.m.puck.pos.y - an.pos.y); if (d < naechst) { naechst = d; hoch = b.m.puck.z; } }
  assert.ok(naechst < 1.2 && hoch < 0.6, `lands at the receiver: ${naechst.toFixed(2)} m away at ${hoch.toFixed(2)} m height`);
});

test('the check button while carrying is a deke: the puck pulled aside, safe from a poke for a moment', () => {
  seed(7);
  const a = partie(); a.gib();
  const vorher = a.ich.bladePoint();
  a.pad.pressed = { check: true }; a.m.update(DT, a.input); a.pad.pressed = {};
  for (let i = 0; i < 10; i++) a.m.update(DT, a.input);
  const nachher = a.ich.bladePoint();
  assert.ok(a.ich.dekeT > 0 && a.ich.protectT > 0, 'deke on, protected');
  assert.ok(Math.hypot(nachher.x - vorher.x, nachher.y - vorher.y) > 0.2, 'the blade swept aside');
  assert.ok(a.ich.hasPuck, 'still has the puck');
});

test('puck control is a skill: in hard turns at speed the puck comes off, by level (kinder hardly ever)', () => {
  const verloren = (stufe) => {
    let n = 0;
    for (let k = 0; k < 40; k++) {
      seed(100 + k);
      const a = partie(stufe); a.ich.pos.x = -6; a.ich.pos.y = 0;
      for (let t = 0; t < 1.2; t += DT) { a.pad.move = { x: 1, y: 0 }; a.m.update(DT, a.input); } // up to speed
      a.gib();
      for (let t = 0; t < 1.5 && a.ich.hasPuck; t += DT) { const w = Math.atan2(a.ich.vel.y, a.ich.vel.x) + Math.PI / 2; a.pad.move = { x: Math.cos(w), y: Math.sin(w) }; a.m.update(DT, a.input); }
      if (!a.ich.hasPuck) n++;
    }
    return n;
  };
  const kids = verloren('kids'), hart = verloren('hard');
  assert.ok(PUCKVERLUST.kids < PUCKVERLUST.easy && PUCKVERLUST.easy < PUCKVERLUST.normal && PUCKVERLUST.normal < PUCKVERLUST.hard);
  assert.ok(kids <= 4, `kinder lose it at most rarely: ${kids}/40`);
  assert.ok(hart > kids + 8, `hard loses it clearly more often: ${hart}/40 against ${kids}/40`);
});

test('the aim assist reaches wider the easier the level', () => {
  assert.ok(ZIELHILFE.kids > ZIELHILFE.easy && ZIELHILFE.easy > ZIELHILFE.normal && ZIELHILFE.normal > ZIELHILFE.hard);
  assert.ok(ZIELHILFE.hard > 0.15 && ZIELHILFE.kids <= 0.8);
});

test('Stufe G: the players\' own goalie stays at least normal on an easy level', async () => {
  const { Referee } = await import('../src/game/referee.js');
  void Referee;
  const m = new Match({ home: { team: 'blazers', skaters: 3 }, away: { team: 'waves', skaters: 3 }, humans: [{ side: 'home', controller: 'p' }], ai: ['home', 'away'], difficulty: 'kids' });
  const eigen = m.goalies.find((g) => g.sideKey === 'home'), fremd = m.goalies.find((g) => g.sideKey === 'away');
  assert.ok(eigen.skill.react < fremd.skill.react, 'the own goalie reacts faster than the kids-level opponent');
});

test('the marked pass receiver is the one the pass goes to', () => {
  seed(9);
  const m = new Match({ home: { team: 'blazers', skaters: 3 }, away: { team: 'waves', skaters: 0 }, humans: [{ side: 'home', controller: 'p' }], ai: [], rules: null });
  openPlay(m);
  const ich = m.humans[0].skater, [a, b] = m.skaters.filter((x) => x !== ich && x.sideKey === 'home');
  ich.pos.x = 0; ich.pos.y = 0; ich.dir = 0; a.pos.x = 8; a.pos.y = 1; b.pos.x = -6; b.pos.y = 0;
  m.puck.carrier = ich; ich.hasPuck = true;
  const markiert = m.passZiel(ich);
  assert.equal(markiert, a, 'the one ahead');
  m.pass(ich);
  assert.equal(m.puck.passTo, markiert);
});
