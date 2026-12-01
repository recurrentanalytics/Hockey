// Der Körper (docs/hockey/PLAN.md, Stufe H): Blickrichtung getrennt von der Fahrt (Bremse halten: rückwärts und seitlich
// mit Blick nach vorn), Schräglage in der Kurve, Stockseite und Rückhand, Standfestigkeit beim Körperkontakt, die KI
// hält den Abstand rückwärts. Kopflos, mit festem Zufall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, seed, DT, INPUT } from './helpers/headless.mjs';
const { SKATE } = await import('../src/config.js');
const { Skater } = await import('../src/world/skater.js');
const { RUECKHAND, rueckhandWinkel, standfestigkeit } = await import('../src/game/match.js');

const neu = (x = -5) => { const s = new Skater({ team: 'blazers', x, y: 0, facing: 1 }); s.stamina = 1; s.fatigue = 0; return s; };
const fahre = (s, sek, e) => { for (let t = 0; t < sek; t += DT) s.update(DT, typeof e === 'function' ? e(s, t) : e); };

test('brake held and stick back: skating backwards, slower, the body still facing forward', () => {
  seed(1);
  const s = neu(5);
  fahre(s, 3, { move: { x: -1, y: 0 }, bremse: true });
  assert.ok(s.front, 'the body is held');
  assert.ok(Math.cos(s.dir) > 0.95, `still facing +x (dir ${s.dir.toFixed(2)})`);
  assert.ok(s.vel.x < -0.5 * SKATE.maxSpeed * SKATE.rueckTempo, `skates backwards (${s.vel.x.toFixed(2)} m/s)`);
  assert.ok(-s.vel.x <= SKATE.maxSpeed * SKATE.rueckTempo + 0.05, 'but not faster than backwards allows');
  // sideways: also held, in between
  const q = neu(0);
  fahre(q, 1.2, { move: { x: 0, y: 1 }, bremse: true }); // (not as far as the boards)
  assert.ok(Math.cos(q.dir) > 0.95 && q.vel.y > SKATE.maxSpeed * SKATE.rueckTempo, `sideways ${q.vel.y.toFixed(2)} m/s, facing forward`);
  // without the brake the figure turns round, as always
  const o = neu(5);
  fahre(o, 1.5, { move: { x: -1, y: 0 } });
  assert.ok(Math.cos(o.dir) < -0.9 && !o.front, 'no brake: turns round');
});

test('the brake at speed is still the hockey stop; the body is held only once slow', () => {
  seed(2);
  const s = neu(-15);
  fahre(s, 1.5, { move: { x: 1, y: 0 } });
  const v0 = s.speed;
  let gehalten = false;
  fahre(s, 0.6, (k) => { if (k.vel.x > SKATE.stoppBis + 0.5 && k.front) gehalten = true; return { move: { x: -1, y: 0 }, bremse: true }; });
  assert.ok(v0 > 6 && !gehalten, 'not held while fast: it stops first');
  assert.ok(s.front && s.vel.x <= 0.1, 'then held, and going backwards or still');
  assert.ok(Math.cos(s.dir) > 0.95, 'and the body did not turn round during the stop (it still faces the way it came)');
});

test('the AI may pivot into a held body at speed and turns it towards what it looks at', () => {
  seed(3);
  const s = neu(-15);
  fahre(s, 1.2, { move: { x: 1, y: 0 } });
  fahre(s, 0.5, { move: { x: 1, y: 0 }, bremse: true, blick: Math.PI });
  assert.ok(s.front, 'held');
  assert.ok(Math.cos(s.dir) < -0.9, 'faces back, towards the carrier');
  assert.ok(s.vel.x > 2, `keeps going the way it went (${s.vel.x.toFixed(2)} m/s), backwards`);
});

test('the body leans into a turn, none when going straight, and the strides run backwards when skating backwards', () => {
  seed(4);
  const s = neu(-15);
  fahre(s, 1.2, { move: { x: 1, y: 0 } });
  assert.ok(Math.abs(s.lage) < 0.05, `straight: upright (${s.lage.toFixed(3)})`);
  fahre(s, 0.3, (k) => { const w = Math.atan2(k.vel.y, k.vel.x) + Math.PI / 2; return { move: { x: Math.cos(w), y: Math.sin(w) } }; });
  assert.ok(s.lage > 0.3, `leans into the turn (${s.lage.toFixed(2)} rad)`);
  const r = neu(5); const a0 = r.anim;
  fahre(r, 1, { move: { x: -1, y: 0 }, bremse: true });
  assert.ok(r.anim < a0, 'backwards: the stride animation runs the other way');
  assert.match(r.pose().pose, /^back[0-7]$/, 'backwards: the backwards strides (Stufe H pictures)');
  const q = neu(0); fahre(q, 0.8, { move: { x: 0, y: 1 }, bremse: true });
  assert.match(q.pose().pose, /^side[0-7]$/, 'sideways: the side steps');
});

test('the stick side: the puck rests on the forehand side, and a shot across to the backhand side is weaker', () => {
  seed(5);
  const s = neu(0); s.dir = 0; s.hasPuck = true; s.dribble = 0;
  const b = s.bladePoint();
  assert.ok((b.y - s.pos.y) * s.seite > 0.05, 'the puck on the stick side');
  assert.ok(rueckhandWinkel(s, -0.3 * s.seite) && !rueckhandWinkel(s, 0.3 * s.seite) && !rueckhandWinkel(s, 0), 'backhand only across the body');
  // the same shot, forehand and backhand: the backhand comes off slower
  const schuss = (seite) => {
    seed(9);
    const m = new Match({ home: { team: 'blazers', skaters: 1 }, away: { team: 'waves', skaters: 0 }, humans: [], ai: [], difficulty: 'normal' });
    m.state = 'play';
    const k = m.skaters[0]; k.place(0, 0, 0); k.seite = seite; m.puck.carrier = k; k.hasPuck = true;
    m.shoot(k, 0.8);
    return { v: Math.hypot(m.puck.vel.x, m.puck.vel.y), rh: m.puck.shot.rueckhand, ang: Math.atan2(m.puck.vel.y, m.puck.vel.x) };
  };
  // facing straight along +x towards the net at the centre: put the skater off to one side so the aim pulls across
  const quer = (seite) => {
    seed(9);
    const m = new Match({ home: { team: 'blazers', skaters: 1 }, away: { team: 'waves', skaters: 0 }, humans: [{ side: 'home', controller: 'p' }], ai: [], difficulty: 'kids' });
    m.state = 'play';
    const k = m.skaters[0], A = m.sides.home.attack;
    k.place(A * 14, 4, A > 0 ? 0 : Math.PI); k.seite = seite; m.puck.carrier = k; k.hasPuck = true;
    m.shoot(k, 0.8);
    return { v: Math.hypot(m.puck.vel.x, m.puck.vel.y), rh: m.puck.shot.rueckhand };
  };
  assert.equal(schuss(1).rh, false, 'straight ahead is a forehand');
  const a = quer(1), c = quer(-1);
  assert.notEqual(a.rh, c.rh, 'one side pulls across the forehand, the other across the backhand');
  const [vor, rueck] = a.rh ? [c, a] : [a, c];
  assert.ok(rueck.v < vor.v * (RUECKHAND.wucht + 0.12), `backhand ${rueck.v.toFixed(1)} vs forehand ${vor.v.toFixed(1)} m/s`);
});

test('standing firm: a player standing or holding the body is pushed less and stays up longer than one winding up', () => {
  const steht = neu(0), haelt = neu(0), holt = neu(0);
  haelt.front = true; holt.vel.x = 5; holt.charging = true;
  assert.ok(standfestigkeit(haelt) > standfestigkeit(steht) && standfestigkeit(steht) > standfestigkeit(holt), 'held > standing > winding up');
  // the same hit on a standing and on a gliding player
  const stoss = (opfer) => {
    seed(11);
    const m = new Match({ home: { team: 'blazers', skaters: 1 }, away: { team: 'waves', skaters: 1 }, humans: [], ai: [], difficulty: 'normal' });
    m.ref = null;
    const [a, b] = m.skaters;
    a.place(0, 0, 0); b.place(0.75, 0, Math.PI);
    a.vel.x = 6; if (opfer === 'gleitet') { b.vel.x = 3; b.vel.y = 0; }
    m.contact(a, b);
    return { schub: Math.abs(b.vel.x - (opfer === 'gleitet' ? 3 : 0)), rueckprall: 6 - a.vel.x };
  };
  const st = stoss('steht'), gl = stoss('gleitet');
  assert.ok(st.schub < 6 * 0.35 && st.rueckprall > 0, `standing: pushed ${st.schub.toFixed(2)}, the hitter bounces ${st.rueckprall.toFixed(2)}`);
  assert.ok(gl.rueckprall === 0, 'a gliding player gives no bounce');
});

test('in a game the AI holds the gap backwards now and then, and the game still flows', () => {
  seed(21);
  const m = new Match({ home: { team: 'blazers', skaters: 4 }, away: { team: 'waves', skaters: 4 }, humans: [], ai: ['home', 'away'], difficulty: 'normal' });
  let front = 0, n = 0, rueck = 0, schuesse = 0;
  for (let t = 0; t < 240; t += DT) {
    m.update(DT, INPUT);
    schuesse += m.events.filter((e) => e.type === 'shot').length;
    for (const s of m.skaters) { n++; if (s.front) { front++; if (s.vel.x * Math.cos(s.dir) + s.vel.y * Math.sin(s.dir) < -0.5) rueck++; } }
  }
  assert.ok(front / n > 0.003, `held now and then (${(100 * front / n).toFixed(2)} % of the time)`);
  assert.ok(rueck > 30, `and skating backwards while held (${rueck} steps)`);
  assert.ok(schuesse > 5, `shots still happen (${schuesse})`);
});

test('the new pictures exist for every new pose (the strip and its manifest entry)', async () => {
  const { readFileSync } = await import('node:fs');
  const { bildFuer } = await import('../src/world/pixelfiguren.js');
  const a = JSON.parse(readFileSync(new URL('../assets/manifest.json', import.meta.url), 'utf8')).assets.find((x) => x.id === 'character.hockey.feld');
  for (const pose of ['back0', 'back7', 'side3', 'cross2', 'slapA', 'slapB', 'slapHit', 'slapOut', 'backhandIn', 'backhand', 'deke0', 'deke3']) {
    const f = bildFuer(a.posen, pose);
    assert.ok(f >= 24 && f < a.frames, `${pose} → frame ${f} of the new pictures`);
    assert.ok(a.bilder[f].hand, `${pose}: the hand is measured (the stick is drawn from it)`);
  }
});
