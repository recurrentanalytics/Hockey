// Der Schläger (docs/hockey/PLAN.md, Stufe H; Wunsch des Besitzers 01.12.): er biegt sich beim Schlagschuss und federt
// zurück, er kann brechen, und ohne Schläger gibt es keinen Puck, bis man an der Schlägerstelle der eigenen Seite einen
// neuen geholt hat (wenn einer da ist). Kopflos, mit festem Zufall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, seed, DT, INPUT } from './helpers/headless.mjs';
const { BRUCH } = await import('../src/game/match.js');

/** A practice match: one skater per side, play on, no referee. */
function partie(difficulty = 'normal') {
  const m = new Match({ home: { team: 'blazers', skaters: 1 }, away: { team: 'waves', skaters: 1 }, humans: [], ai: ['home', 'away'], difficulty });
  m.state = 'play'; m.ref = null;
  return m;
}
const mitPuck = (m, s) => { m.puck.carrier = s; s.hasPuck = true; m.puck.pos.x = s.pos.x; m.puck.pos.y = s.pos.y; };

test('a slap shot bends the shaft, and it springs back within a moment', () => {
  seed(1);
  const m = partie(), s = m.skaters[0];
  s.place(0, 0, 0); mitPuck(m, s);
  const alt = BRUCH.schuss; BRUCH.schuss = 0;
  try { m.shoot(s, 0.9); } finally { BRUCH.schuss = alt; }
  assert.ok(Math.abs(s.biegung()) > 0.5, `bent at once (${s.biegung().toFixed(2)})`);
  let wechsel = 0, vorher = s.biegung();
  for (let t = 0; t < 0.5; t += DT) { s.update(DT, {}); const b = s.biegung(); if (Math.sign(b) !== Math.sign(vorher) && Math.abs(b) > 0.01) wechsel++; vorher = b; }
  assert.equal(s.biegung(), 0, 'straight again after half a second');
  assert.ok(wechsel >= 1, 'it swings back through straight (a spring, not a fade)');
  // a wrist shot does not bend it
  const w = partie(), k = w.skaters[0]; k.place(0, 0, 0); mitPuck(w, k); w.shoot(k, 0.1, { handgelenk: true });
  assert.equal(k.biegung(), 0, 'a wrist shot: no bend');
});

test('a slap shot near full power sometimes breaks the stick: the shot dies, two pieces fly, the hands are empty', () => {
  seed(2);
  const alt = BRUCH.schuss; BRUCH.schuss = 1;
  try {
    const m = partie(), s = m.skaters[0];
    s.place(0, 0, 0); mitPuck(m, s);
    m.shoot(s, 1);
    assert.ok(s.ohneSchlaeger, 'the stick is broken');
    assert.ok(Math.hypot(m.puck.vel.x, m.puck.vel.y) < 32 * 0.6, 'the shot dies with it');
    assert.equal(m.bruchstuecke.length, 2, 'two pieces');
    assert.ok(m.events.some((e) => e.type === 'bruch' && e.by === s), 'an event for sound and notice');
    // below the threshold, and on the kinder level, it never breaks
    const n = partie(), k = n.skaters[0]; k.place(0, 0, 0); mitPuck(n, k); n.shoot(k, BRUCH.ab - 0.05);
    assert.ok(!k.ohneSchlaeger, 'below the threshold it holds');
    const c = partie('kids'), j = c.skaters[0]; j.place(0, 0, 0); mitPuck(c, j); c.shoot(j, 1);
    assert.ok(!j.ohneSchlaeger, 'kinder: sticks never break');
  } finally { BRUCH.schuss = alt; }
  // at the real rate it is rare
  assert.ok(BRUCH.schuss > 0 && BRUCH.schuss <= 0.05, 'rare: at most one in twenty full slap shots');
});

test('without a stick: no puck, no poke; the AI fetches a new one at its stick place, then plays on', () => {
  seed(3);
  const m = partie(), s = m.skaters[0], a = m.skaters[1];
  s.place(-3, 0, 0); a.place(5, 0, Math.PI);
  m.bricht(s);
  assert.ok(s.ohneSchlaeger && !s.poke(), 'no poke without a stick');
  // a loose puck right on the blade is not picked up
  m.puck.carrier = null; m.puck.pos.x = s.bladePoint().x; m.puck.pos.y = s.bladePoint().y; m.puck.vel.x = 0; m.puck.vel.y = 0;
  m.update(DT, INPUT);
  assert.notEqual(m.puck.carrier, s, 'no puck without a stick');
  // the AI skates to the stick place and gets a new one
  const st = m.schlaegerStelle('home');
  let t = 0;
  for (; t < 15 && s.ohneSchlaeger; t += DT) m.update(DT, INPUT);
  assert.ok(!s.ohneSchlaeger, `a new stick after ${t.toFixed(1)} s`);
  assert.ok(Math.hypot(s.pos.x - st.x, s.pos.y - st.y) < 1.6, 'fetched at the stick place');
  assert.ok(m.events.length >= 0 && m.bruchstuecke.length <= 2, 'the pieces are still lying or gone');
});

test('only if one is there: with no spare stick left the player stays without; at a stoppage everyone has one again', () => {
  seed(4);
  const m = partie(), s = m.skaters[0];
  m.ersatz.home = 0;
  s.place(0, 0, 0); m.bricht(s);
  s.pos.x = m.schlaegerStelle('home').x; s.pos.y = m.schlaegerStelle('home').y;
  for (let t = 0; t < 2; t += DT) m.schlaeger(DT);
  assert.ok(s.ohneSchlaeger, 'none there: none to get');
  m.ersatz.home = 1;
  for (let t = 0; t < 1; t += DT) m.schlaeger(DT);
  assert.ok(!s.ohneSchlaeger && m.ersatz.home === 0, 'one there: taken, the stock goes down');
  m.bricht(s); s.place(0, 0, 0);
  assert.ok(!s.ohneSchlaeger, 'a stoppage (place) gives everyone a stick');
});

test('the stick place is inside the court on both sides, by the near boards in each team\'s own half', () => {
  const m = partie();
  for (const side of ['home', 'away']) {
    const st = m.schlaegerStelle(side), A = m.sides[side].attack;
    assert.ok(Math.sign(st.x) === -A, `${side}: in its own half`);
    assert.ok(st.y > 0, `${side}: by the near boards`);
  }
});
