// Übungen (docs/hockey/PLAN.md, Stufe E): jede Übung lässt sich mit einer gesteuerten Musterlösung schaffen (mindestens
// Bronze), Nichtstun schafft nichts; Sterne nach Schwellen; der Aufbau passt auf den Platz. Kopflos, fester Zufall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, seed, DT } from './helpers/headless.mjs';
const { RINK, GOAL } = await import('../src/config.js');
const { UEBUNGEN, aufbau, starteUebung, sterneFuer } = await import('../src/game/uebung.js');
const { SKILL } = await import('../src/game/goalie.js');

/** A drill as the scene sets it up (src/scenes/uebung.js, aufstellen), driven by `steuer(lage) → pad`. */
function spiele(def, steuer, sekunden = 90) {
  seed(42);
  const m = new Match({ home: { team: 'blazers', skaters: 1 }, away: { team: 'waves', skaters: 0 }, humans: [{ side: 'home', controller: 'p' }], ai: [], rules: null });
  m.state = 'play'; m.timer = 0; m.draw = null;
  m.goalies = def.torwart ? m.goalies.filter((g) => g.sideKey === 'away') : [];
  for (const g of m.goalies) g.skill = SKILL[def.torwart === true ? 'easy' : def.torwart];
  const ich = m.humans[0].skater, p = m.puck, tor = m.sides.home.attack ?? 1;
  const lauf = starteUebung(def, { spieler: ich, puck: p, tor });
  const [x, y] = lauf.aufbau.start;
  ich.pos.x = x * tor; ich.pos.y = y; ich.dir = tor > 0 ? 0 : Math.PI;
  if (lauf.aufbau.mitPuck) { p.carrier = ich; ich.hasPuck = true; p.pos.x = ich.pos.x; p.pos.y = y; }
  let pad = { move: { x: 0, y: 0 }, down: {}, pressed: {}, released: {} };
  const input = { controller: () => pad };
  for (let t = 0; t < sekunden && ['bereit', 'laeuft'].includes(lauf.zustand().phase); t += DT) {
    pad = { move: { x: 0, y: 0 }, down: {}, pressed: {}, released: {}, ...steuer({ m, ich, p, tor, lauf, t }) };
    m.update(DT, input);
    lauf.takt(DT, { events: m.events });
    if (m.state === 'goal') { m.state = 'play'; m.timer = 0; if (def.art === 'ecken') { ich.pos.x = x * tor; ich.pos.y = 0; ich.vel.x = ich.vel.y = 0; p.carrier = ich; ich.hasPuck = true; p.pos.x = ich.pos.x; p.pos.y = 0; p.vel.x = p.vel.y = 0; p.z = 0; p.vz = 0; } }
  }
  return lauf.zustand();
}
const hin = (ich, ziel, tor) => { const dx = ziel[0] * tor - ich.pos.x, dy = ziel[1] - ich.pos.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d }; };

test('stars by thresholds; the layout fits the court', () => {
  assert.equal(sterneFuer(10, [12, 20, 30]), 3); assert.equal(sterneFuer(15, [12, 20, 30]), 2); assert.equal(sterneFuer(25, [12, 20, 30]), 1); assert.equal(sterneFuer(40, [12, 20, 30]), 0);
  assert.equal(sterneFuer(5, [4, 3, 1], false), 3); assert.equal(sterneFuer(null, [1, 2, 3]), 0);
  for (const u of UEBUNGEN) {
    const a = aufbau(u);
    for (const d of a.dinge) if (Number.isFinite(d.x)) assert.ok(Math.abs(d.x) < RINK.length / 2 && Math.abs(d.y ?? 0) < RINK.width / 2, `${u.id}: ${d.art} on the court`);
    assert.ok(a.sterne[0] < a.sterne[1] && a.sterne[1] < a.sterne[2], `${u.id}: thresholds rise`);
  }
});

test('doing nothing earns nothing', () => {
  for (const u of UEBUNGEN) assert.equal(spiele(u, () => ({}), 20).sterne, 0, u.id);
});

test('slalom, tempo and combination: a steered model run finishes with stars', () => {
  const slalom = UEBUNGEN.find((u) => u.id === 'slalom'), kombi = UEBUNGEN.find((u) => u.id === 'kombi'), tempo = UEBUNGEN.find((u) => u.id === 'tempo');
  const huetchenWeg = (def) => ({ ich, tor, lauf }) => {
    const z = lauf.zustand(), h = lauf.aufbau.dinge.filter((d) => d.art === 'huetchen'), n = z.fortschritt[0];
    if (n < h.length) {
      // like a player: across to the cone's side, braking a little when the way across is still long at speed
      const quer = Math.abs(h[n].seite * 1.6 - ich.pos.y), vorn = h[n].x * tor - ich.pos.x;
      return { move: hin(ich, [h[n].x + 0.6, h[n].seite * 1.6], tor), down: { brake: quer > 1.2 && ich.speed > 3.5 && vorn < 4 } };
    }
    if (def.art === 'slalom') return { move: { x: tor, y: 0 } };
    return null;
  };
  const s = spiele(slalom, (l) => huetchenWeg(slalom)(l));
  // (on „normal“ a hard turn near top speed can cost the puck: Stufe D; one mistake is allowed here)
  assert.equal(s.phase, 'fertig'); assert.ok(s.sterne >= 1 && s.fehler <= 1, `slalom ${s.ergebnis} s, ${s.sterne} stars, ${s.fehler} mistakes`);
  const t = spiele(tempo, () => ({ move: { x: 1, y: 0 }, down: { sprint: true } }));
  assert.equal(t.phase, 'fertig'); assert.ok(t.sterne >= 2, `tempo ${t.ergebnis} s, ${t.sterne} stars`);
  let schuss = 0;
  const k = spiele(kombi, (l) => {
    const w = huetchenWeg(kombi)(l); if (w) return w;
    const { ich, tor, p } = l, ziel = [RINK.goalLineX, 0];
    if (Math.abs(ich.pos.x - ziel[0] * tor) > 6 && ich.hasPuck) return { move: hin(ich, ziel, tor) };
    if (ich.hasPuck) { schuss++; const ab = schuss % 20; ich.dir = Math.atan2(GOAL.width * 0.4 * (schuss % 40 < 20 ? 1 : -1) - ich.pos.y, ziel[0] * tor - ich.pos.x); return ab < 15 ? { down: { shoot: true } } : ab === 15 ? { released: { shoot: true } } : {}; }
    return { move: hin(ich, [p.pos.x * tor, p.pos.y], tor) };
  });
  assert.equal(k.phase, 'fertig', `combination: ${JSON.stringify(k)}`);
});

test('stop and start: three rounds, each stop on its line', () => {
  const def = UEBUNGEN.find((u) => u.id === 'stopp');
  const z = spiele(def, ({ ich, tor, lauf }) => {
    const st = lauf.aufbau.dinge.filter((d) => d.stopp), ziel = st[(lauf.zustand().schritt + 1) % 2], dx = ziel.x * tor - ich.pos.x;
    const weg = (ich.speed * ich.speed) / 44 + 0.3;
    if (Math.abs(dx) < weg && ich.speed > 0.4) return { down: { brake: true } };
    if (Math.abs(dx) < 0.6) return {};
    return { move: { x: Math.sign(dx), y: 0 } };
  });
  assert.equal(z.phase, 'fertig', JSON.stringify(z)); assert.ok(z.sterne >= 1, `${z.ergebnis} s, ${z.sterne} stars`);
});

test('corners: low with a tap, high with a held shot', () => {
  const def = UEBUNGEN.find((u) => u.id === 'ecken');
  let n = 0;
  const z = spiele(def, ({ ich, tor, lauf }) => {
    if (!ich.hasPuck) return {};
    const soll = lauf.aufbau.dinge.filter((d) => d.art === 'ziel')[lauf.zustand().schritt];
    ich.dir = Math.atan2(soll.y * GOAL.width * 0.3 - ich.pos.y, RINK.goalLineX * tor - ich.pos.x);
    n++;
    if (!soll.hoch) return n % 3 === 1 ? { down: { shoot: true } } : n % 3 === 2 ? { released: { shoot: true } } : {};
    const ab = n % 70; return ab < 60 ? { down: { shoot: true } } : ab === 60 ? { released: { shoot: true } } : {};
  });
  assert.equal(z.phase, 'fertig', JSON.stringify(z)); assert.ok(z.sterne >= 1, `${z.ergebnis} s, ${z.sterne} stars`);
});

test('tempo: a lost puck counts once, not every step', async () => {
  const { starteUebung, UEBUNGEN } = await import('../src/game/uebung.js');
  const def = UEBUNGEN.find((u) => u.id === 'tempo');
  const ich = { pos: { x: -20, y: 0 }, hasPuck: false, speed: 0 }, puck = { pos: { x: -10, y: 0 }, carrier: null };
  const l = starteUebung(def, { spieler: ich, puck, tor: 1 });
  ich.pos.x = -17; l.takt(1 / 60); ich.pos.x = -16; l.takt(1 / 60); // over the start line: it runs
  for (let i = 0; i < 120; i++) l.takt(1 / 60);
  assert.equal(l.zustand().fehler, 1);
});

test('pass through gates: drive up to each gate, pass flat through it, collect the puck again', () => {
  const def = UEBUNGEN.find((u) => u.id === 'passtore');
  let n = 0;
  const z = spiele(def, ({ ich, p, tor, lauf }) => {
    const t = lauf.aufbau.dinge.filter((d) => d.art === 'tor')[lauf.zustand().schritt];
    if (!t) return {};
    if (!ich.hasPuck) return { move: hin(ich, [p.pos.x * tor, p.pos.y], tor) };     // after the puck
    const vor = [t.x - 3, t.y], d = Math.hypot(vor[0] * tor - ich.pos.x, vor[1] - ich.pos.y);
    if (d > 0.6) { n = 0; return { move: hin(ich, vor, tor), down: { brake: d < 1.2 && ich.speed > 2 } }; }
    ich.dir = Math.atan2(t.y - ich.pos.y, t.x * tor - ich.pos.x); n++;
    return n === 1 ? { down: { pass: true } } : n === 2 ? { released: { pass: true } } : {};
  });
  assert.equal(z.phase, 'fertig', JSON.stringify(z)); assert.ok(z.sterne >= 1, `${z.ergebnis} s, ${z.sterne} stars`);
});
