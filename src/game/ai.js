// Team AI for every skater no human controls.
//
// Each team reads the situation (we have the puck / they have it / it's loose)
// and gives every AI skater a job:
//   loose   – the closest skater chases, the rest hold a formation shifted with the puck
//   offence – the carrier drives, shoots or passes; the others find open ice to receive
//   defence – the closest skater pressures the carrier and pokes, the rest mark men goal-side
import { RINK, GOAL, SHOT } from '../config.js';
// positions below were tuned for the 60 m arena; they scale with the rink in use
const K = RINK.length / 60, KY = RINK.width / 30;
import { RINK_CORE } from '../world/rink.js';
import { zufall } from '../engine/rng.js';

const HW = GOAL.width / 2;
const TOR_MASS = Math.min(1, GOAL.width / 1.83);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// speed: share of top speed · react: seconds between decisions
// poke: chance to poke when in range · shotErr: aim error (m) · pass: chance to pass under pressure
// nah / weit: how keen it is to shoot from close in / from afar (Stufe G: the level is also judgement, not only pace)
// kniff: how often it uses the moves players have (Stufe I): the deke past a poke, the lob over a stick in the lane,
// the one-timer off a pass, the slap shot from the point
const LEVELS = {
  kids:   { speed: 0.7,  react: 0.5,  poke: 0.08, shotErr: 0.6, pass: 0.3, read: 0.85, nah: 0.8, weit: 1.5, kniff: 0.15 }, // slow, forgiving, rarely steals the ball
  easy:   { speed: 0.82, react: 0.38, poke: 0.18, shotErr: 0.4, pass: 0.45, read: 0.6, nah: 0.9, weit: 1.25, kniff: 0.4 },
  normal: { speed: 0.92, react: 0.24, poke: 0.3, shotErr: 0.26, pass: 0.65, read: 0.35, nah: 1, weit: 1, kniff: 0.7 },
  hard:   { speed: 1.0,  react: 0.14, poke: 0.45, shotErr: 0.15, pass: 0.85, read: 0.2, nah: 1.25, weit: 0.6, kniff: 1 },
};
// the reach of shots, scaled to the court (the Boni court is small, but not that small)
const REICH = Math.max(K, 0.55);

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Distance from point p to segment a→b. */
function segDist(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y;
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / (abx * abx + aby * aby || 1), 0, 1);
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

/** Keep a target on the rink and out of both creases. `m` is the distance kept from the boards. */
function legal(x, y, m = 1.0) {
  // the rink shrunk by m: works for big rounded corners (arena) and near-square ones (Boni court)
  const shrink = Math.max(0, m - RINK_CORE.radius);
  const hx = RINK_CORE.halfX - shrink, hy = RINK_CORE.halfY - shrink, r = Math.max(0, RINK_CORE.radius - m);
  const cx = clamp(x, -hx, hx), cy = clamp(y, -hy, hy);
  const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
  if (d > r) { x = cx + (d ? (dx / d) * r : 0); y = cy + (d ? (dy / d) * r : 0); }
  for (const side of [-1, 1]) {
    const gx = side * RINK.goalLineX;
    const ddx = x - gx, dd = Math.hypot(ddx, y);
    if (dd < RINK.creaseRadius + 0.4) {
      const k = (RINK.creaseRadius + 0.4) / (dd || 1);
      x = gx + (ddx || -side * 0.1) * k;
      y = y * k;
    }
    // stay out of the net itself
    if (side * x > RINK.goalLineX - 0.2 && side * x < RINK.goalLineX + GOAL.depth + 0.6 && Math.abs(y) < HW + 0.6) {
      y = Math.sign(y || 1) * (HW + 0.7);
    }
  }
  return { x, y };
}

export class AI {
  /**
   * @param match       the Match
   * @param sides       which sides the AI plays for ('home', 'away')
   * @param difficulty  level for teams with no human on them
   */
  constructor(match, { sides = ['home', 'away'], difficulty = 'normal' } = {}) {
    this.m = match;
    this.sides = new Set(sides);
    this.levels = {};
    for (const key of ['home', 'away']) {
      const hasHuman = match.humans.some((h) => h.side === key);
      // Teammates of human players play at normal level; opponents follow the difficulty.
      this.levels[key] = LEVELS[hasHuman ? 'normal' : difficulty] ?? LEVELS.normal;
    }
    this.controls = new Map();
    this.roleT = 0;
  }

  isAI(s) {
    return !s.human && this.sides.has(s.sideKey);
  }

  think(dt) {
    const m = this.m;
    this.controls.clear();
    if (m.state === 'goal') {
      for (const s of m.skaters) if (!s.human) this.controls.set(s, this.celebrate(s));
      return;
    }
    if (m.state !== 'play') return; // face-off and stoppages: everyone glides
    for (const key of ['home', 'away']) {
      if (!this.sides.has(key)) continue;
      this.thinkTeam(key, dt);
    }
  }

  /**
   * After a goal: the scorer peels away with a fist pump, teammates skate over for the
   * group hug, and the beaten team coasts off with their heads down.
   */
  celebrate(s) {
    const g = this.m.lastGoal;
    if (!g) return {};
    if (s.sideKey !== g.side) return {};
    const scorer = g.by && g.by.sideKey === g.side ? g.by : null;
    if (!scorer) return {};
    if (s === scorer) {
      // Keep gliding the way they were going, curling away a little.
      const v = s.speed;
      if (v < 1) return {};
      const a = Math.atan2(s.vel.y, s.vel.x) + 0.6;
      return { move: { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5 }, limit: 0.55 };
    }
    const dx = scorer.pos.x - s.pos.x, dy = scorer.pos.y - s.pos.y, d = Math.hypot(dx, dy);
    if (d < 1.15) {
      s.celebrateT = Math.max(s.celebrateT ?? 0, 0.4); // arrived: arms up together
      return {};
    }
    const k = Math.min(1, (d - 1.1) / 1.5);
    return { move: { x: (dx / d) * k, y: (dy / d) * k }, limit: 0.8 };
  }

  possession() {
    const p = this.m.puck;
    if (p.carrier) return p.carrier.sideKey;
    if (p.holder) return p.holder.sideKey;
    return null;
  }

  thinkTeam(key, dt) {
    const m = this.m, p = m.puck, lv = this.levels[key];
    const A = m.sides[key].attack;
    // without a stick (Stufe H): off to the team's stick place for a new one, and out of the team's plans until then
    for (const s of m.skaters) if (s.sideKey === key && s.ohneSchlaeger && this.isAI(s)) { s.ai ??= { decideT: 0, charging: false, chargeTo: 0, pokeT: 0 }; this.controls.set(s, this.steer(s, m.schlaegerStelle(key), lv, false)); }
    const team = m.skaters.filter((s) => s.sideKey === key && !s.ohneSchlaeger);
    const opps = m.skaters.filter((s) => s.sideKey !== key);
    const ownGoal = { x: -A * RINK.goalLineX, y: 0 };
    if (!team.length) return; // nobody on the ice (penalty shot / shootout)
    const pos = this.possession();
    const targets = new Map();
    for (const s of team) {
      if (!s.ai) s.ai = { decideT: zufall() * lv.react, charging: false, chargeTo: 0, pokeT: 0 };
    }

    if (pos === key) {
      // ---------------------------------------------------------------- offence
      const carrier = p.carrier ?? p.holder;
      const cX = A * carrier.pos.x, cy = carrier.pos.y;
      const support = team.filter((s) => s !== carrier && this.isAI(s));
      const spots = [];
      if (cX < -10) {
        // Breakout: give the carrier outlets up the boards and through the middle.
        spots.push({ X: cX + 12, y: 9 }, { X: cX + 12, y: -9 }, { X: cX + 18, y: 0 }, { X: cX + 4, y: -Math.sign(cy || 1) * 6 });
      } else {
        const side = Math.sign(cy || 1);
        spots.push(
          { X: 21, y: -side * 4.5 },               // back door
          { X: 15, y: side * 3 },                   // high slot
          { X: clamp(cX - 8, -6, 12), y: -side * 6 }, // point
          { X: clamp(cX - 8, -6, 12), y: side * 6 },
        );
      }
      // Forwards (low slots) take the attacking spots first, D take the rear ones.
      support.sort((a, b) => a.slot - b.slot);
      support.forEach((s, i) => {
        const sp = spots[i % spots.length];
        targets.set(s, legal(A * sp.X, sp.y));
      });
      if (p.carrier && this.isAI(p.carrier)) this.carrierThink(p.carrier, key, lv, dt);
    } else if (pos) {
      // ---------------------------------------------------------------- defence
      const carrier = p.carrier ?? p.holder;
      const presser = this.closest(team, carrier.pos);
      const markers = team.filter((s) => s !== presser);
      if (this.isAI(presser)) {
        if (p.holder) {
          targets.set(presser, legal(p.holder.pos.x + p.holder.out * 3.5, p.holder.pos.y));
        } else {
          // Close the gap goal-side, then go straight for the puck on the stick.
          const g = this.unit(carrier.pos, ownGoal);
          const dc = dist(presser.pos, carrier.pos);
          // the gap (Stufe H): a carrier coming at our net from far meets a defender goal-side who turns the body to
          // face him and skates backwards with him, three metres off; near the net the defender goes for the puck
          const kommt = carrier.vel.x * g.x + carrier.vel.y * g.y > 1;
          const torseitig = dist(presser.pos, ownGoal) < dist(carrier.pos, ownGoal);
          const front = kommt && torseitig && dist(carrier.pos, ownGoal) > 9 && dc < 10;
          const close = !front && dc < 2.5;
          const abstand = front ? 3 : 0.5;
          const t = close ? p.pos : { x: carrier.pos.x + g.x * abstand, y: carrier.pos.y + g.y * abstand };
          targets.set(presser, { x: t.x, y: t.y, chase: true, near: carrier.pos, front: front ? carrier.pos : null });
          if (!front) this.tryPoke(presser, carrier, lv, dt); // (holding the gap, not poking at the body)
        }
      }
      const free = markers.slice();
      // Slot guard: when the carrier is in our half, one defender blocks the lane to the net.
      if (-A * carrier.pos.x > 0 && free.length) {
        const g = this.unit(ownGoal, carrier.pos);
        const d = Math.min(4, dist(ownGoal, carrier.pos) * 0.45);
        const slot = legal(ownGoal.x + g.x * Math.max(2.4, d), ownGoal.y + g.y * Math.max(2.4, d));
        const guard = this.closest(free, slot);
        free.splice(free.indexOf(guard), 1);
        if (this.isAI(guard)) targets.set(guard, slot);
      }
      // Mark the most dangerous opponents (closest to our net) goal-side.
      const threats = opps.filter((o) => o !== carrier).sort((a, b) => dist(a.pos, ownGoal) - dist(b.pos, ownGoal));
      for (const o of threats) {
        if (!free.length) break;
        const d = this.closest(free, o.pos);
        free.splice(free.indexOf(d), 1);
        if (!this.isAI(d)) continue;
        const g = this.unit(o.pos, ownGoal);
        targets.set(d, legal(o.pos.x + g.x * 1.5, o.pos.y + g.y * 1.5));
      }
      free.forEach((s, i) => {
        if (this.isAI(s)) targets.set(s, legal(-A * 18, i % 2 ? 2.5 : -2.5));
      });
    } else {
      // ---------------------------------------------------------------- loose puck
      const lead = 0.35 + lv.read * 0.3;
      // Chasers go for the puck itself, right up to the boards: a target held a metre off them
      // left opposing chasers pinning each other there, with neither stick reaching the puck.
      const pp = legal(p.pos.x + p.vel.x * lead, p.pos.y + p.vel.y * lead, 0);
      let chaser = this.closest(team, pp);
      const rcv = p.passTo;
      if (rcv && rcv.sideKey === key) {
        chaser = rcv;
        if (this.isAI(rcv)) {
          // Step into the puck's path rather than chasing it from behind.
          const sp = Math.hypot(p.vel.x, p.vel.y) || 1;
          const ux = p.vel.x / sp, uy = p.vel.y / sp;
          const along = Math.max(0, (rcv.pos.x - p.pos.x) * ux + (rcv.pos.y - p.pos.y) * uy);
          const meet = legal(p.pos.x + ux * along, p.pos.y + uy * along, 0);
          targets.set(rcv, { ...meet, chase: true });
          this.direkt(rcv, key, lv, opps, dt); // (a one-timer sets its own controls; the rest of the team still moves)
        }
      }
      if (this.isAI(chaser) && !targets.has(chaser)) targets.set(chaser, { ...pp, chase: true });
      const others = team.filter((s) => s !== chaser && this.isAI(s)).sort((a, b) => a.slot - b.slot);
      const pX = A * p.pos.x;
      others.forEach((s) => {
        const fwd = s.slot < 2;
        const X = fwd ? clamp(pX + 4 * K, -12 * K, 18 * K) : clamp(pX - 9 * K, -20 * K, 6 * K);
        const y = (s.slot % 2 ? 1 : -1) * (fwd ? 6 : 4) * KY;
        targets.set(s, legal(A * X, y));
      });
    }

    for (const [s, t] of targets) {
      if (this.controls.has(s)) continue; // carrier already decided
      this.controls.set(s, this.steer(s, t, lv, t.chase));
    }
  }

  closest(list, pt) {
    let best = null, bd = Infinity;
    for (const s of list) {
      const d = dist(s.pos, pt);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  unit(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }

  steer(s, t, lv, chase = false) {
    const dx = t.x - s.pos.x, dy = t.y - s.pos.y, d = Math.hypot(dx, dy);
    if (d < 0.3 && !chase) return { move: { x: 0, y: 0 }, limit: lv.speed };
    const k = chase ? 1 : Math.min(1, d / 1.6);
    let mx = (dx / (d || 1)) * k, my = (dy / (d || 1)) * k;
    // Separation: spread out from teammates; when not chasing, skate around opponents too.
    for (const o of this.m.skaters) {
      if (o === s) continue;
      const mate = o.sideKey === s.sideKey;
      if (!mate && chase) continue;
      // Opponents closing fast get a wider berth (marking means shadowing, not ramming).
      const rel = mate ? 0 : Math.max(0, Math.hypot(s.vel.x - o.vel.x, s.vel.y - o.vel.y) - 3);
      const range = mate ? 2.2 : 1.6 + rel * 0.2, w = mate ? 0.25 : 0.6;
      const ox = s.pos.x - o.pos.x, oy = s.pos.y - o.pos.y, od = Math.hypot(ox, oy);
      if (od > 0 && od < range) { mx += (ox / od) * (range - od) * w; my += (oy / od) * (range - od) * w; }
    }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    // Ease off when closing on an opponent: contact at speed is a body-checking call.
    let limit = lv.speed;
    // Where checking the carrier is legal (inline-skaterhockey) the AI closes at full speed.
    if (t.near && !this.m.ref?.r.bodyCheck) {
      const dn = dist(s.pos, t.near);
      if (dn < 3) limit *= clamp(dn / 3, 0.45, 1);
    }
    // Racing an opponent to the same spot: real players ease up rather than crash head-on.
    let brace = false;
    for (const o of this.m.skaters) {
      if (o.sideKey === s.sideKey || o.downT > 0) continue;
      const ox = o.pos.x - s.pos.x, oy = o.pos.y - s.pos.y, od = Math.hypot(ox, oy);
      if (od > 3 || od < 1e-6) continue;
      const closing = ((s.vel.x - o.vel.x) * ox + (s.vel.y - o.vel.y) * oy) / od;
      if (closing > (chase ? 5.5 : 3.5)) { limit *= clamp(0.35 + (od / 3) * 0.4, 0.35, 0.75); brace = true; }
    }
    // holding the body towards someone (the gap, Stufe H): the brake held and the body turned towards him
    if (t.front) return { move: { x: mx, y: my }, limit, bremse: true, blick: Math.atan2(t.front.y - s.pos.y, t.front.x - s.pos.x) };
    return { move: { x: mx, y: my }, sprint: d > 7 && s.stamina > 0.35 && !t.near && !brace, limit };
  }

  tryPoke(s, carrier, lv, dt) {
    s.ai.pokeT -= dt;
    if (s.ai.pokeT > 0) return;
    s.ai.pokeT = lv.react;
    const b = s.bladePoint();
    if (dist(b, this.m.puck.pos) < 0.8 && zufall() < lv.poke) s.poke();
  }

  // ------------------------------------------------------------------ puck carrier

  carrierThink(s, key, lv, dt) {
    const m = this.m;
    const A = m.sides[key].attack;
    const gx = A * RINK.goalLineX;
    const X = A * s.pos.x;
    const goalDist = Math.hypot(gx - s.pos.x, s.pos.y);
    const opps = m.skaters.filter((o) => o.sideKey !== key);
    const near = opps.reduce((d, o) => Math.min(d, dist(o.pos, s.pos)), Infinity);

    // Winding up a shot: keep charging, then let it go.
    if (s.ai.charging) {
      s.charging = true;
      s.charge = Math.min(1, s.charge + dt / SHOT.chargeTime);
      this.aimShot(s, key, lv);
      if (s.charge >= s.ai.chargeTo || near < 1.0) {
        s.ai.charging = false;
        m.shoot(s, s.charge, { handgelenk: s.ai.chargeTo < 0.3 }); // (close in: a quick wrist shot, as players do: Stufe D/G)
        this.controls.set(s, { move: { x: 0, y: 0 }, limit: lv.speed });
        return;
      }
      this.controls.set(s, { move: { x: 0, y: 0 }, limit: lv.speed });
      return;
    }

    // the deke (Stufe I): a defender in front reaching for the puck – pull it aside past his stick, once per defender
    const b = s.bladePoint();
    const drohung = opps.find((o) => !o.ohneSchlaeger && !(o.downT > 0) && dist(o.bladePoint(), b) < 1.2
      && (o.pos.x - s.pos.x) * Math.cos(s.dir) + (o.pos.y - s.pos.y) * Math.sin(s.dir) > 0);
    if (!drohung) s.ai.dekeGegen = null;
    else if (s.ai.dekeGegen !== drohung) {
      s.ai.dekeGegen = drohung;
      // (?.: right after an update a browser may still hold the match.js from before deke(); then no deke, no crash)
      if ((s.dekeCd ?? 0) <= 0 && zufall() < lv.kniff * 0.35) m.deke?.(s);
    }

    s.ai.slowT = s.speed < 1.2 ? (s.ai.slowT ?? 0) + dt : 0;
    if (s.ai.slowT > 2) {
      // Pinned with nobody to pass to: chip it ahead along the boards.
      s.ai.slowT = 0;
      s.dir = Math.atan2(-s.pos.y * 0.3, A * 8);
      m.shoot(s, 0.25);
      return;
    }
    s.ai.decideT -= dt;
    if (s.ai.decideT <= 0) {
      s.ai.decideT = lv.react + zufall() * 0.15;
      const inFront = Math.abs(s.pos.y) < (A * (gx - s.pos.x)) * 0.9 + 1.5;
      // the slap shot from the point (Stufe I): from beyond the shooting range, wound up hard, when nobody is near to
      // block it and the lane is clear – it seldom goes in, but it brings rebounds and the goalie has to work
      if (X > 0 && goalDist >= 16 * REICH && goalDist < 21 * REICH && inFront && near > 3.5
        && !opps.some((o) => segDist(o.pos, s.pos, { x: gx, y: 0 }) < 0.9) && zufall() < 0.1 * lv.kniff) {
        s.ai.charging = true;
        s.ai.chargeTo = 0.75 + zufall() * 0.25;
        s.charging = true;
        s.charge = 0;
        this.aimShot(s, key, lv);
        this.controls.set(s, { move: { x: 0, y: 0 }, limit: lv.speed });
        return;
      }
      if (X > 8 * K && X < RINK.goalLineX - 0.5 && goalDist < 16 * REICH && inFront) {
        // the level decides how picky the shooter is (Stufe G): a hard AI waits for the close chance, an easy one tries from afar
        let chance = (goalDist < 8 ? 0.3 * lv.nah : goalDist < 12 ? 0.18 : 0.08 * lv.weit);
        // A defender in the shooting lane: look for a pass or a better angle instead.
        const goal = { x: gx, y: 0 };
        if (opps.some((o) => segDist(o.pos, s.pos, goal) < 0.9)) chance *= 0.25;
        if (zufall() < chance) {
          s.ai.charging = true;
          s.ai.chargeTo = goalDist < 7 ? zufall() * 0.3 : 0.3 + zufall() * 0.6;
          s.charging = true;
          s.charge = 0;
          this.aimShot(s, key, lv);
          this.controls.set(s, { move: { x: 0, y: 0 }, limit: lv.speed });
          return;
        }
      }
      const pick = this.passTarget(s, key, opps, zufall() < lv.kniff * 0.5);
      if (pick) {
        const { mate, open, lupfer } = pick;
        const pressured = near < 1.7;
        const better = A * mate.pos.x > X + 5 && open > 3;
        const stuck = s.ai.slowT > 1;
        // the pass across to a teammate better placed in front of the net, for the one-timer (Stufe I)
        const mateDist = Math.hypot(gx - mate.pos.x, mate.pos.y);
        // (only when the own shot is poor: from afar, or a defender in its lane)
        const eigenerSchlecht = goalDist > 9 * REICH || opps.some((o) => segDist(o.pos, s.pos, { x: gx, y: 0 }) < 0.9);
        const quer = !lupfer && eigenerSchlecht && X > 8 * K && mateDist < 9 * REICH && mateDist < goalDist - 1 && open > 2.5
          && Math.abs(mate.pos.y) < (A * (gx - mate.pos.x)) * 0.9 + 1.5;
        if (stuck || (pressured && zufall() < lv.pass) || (better && zufall() < 0.2) || (quer && zufall() < 0.3 * lv.kniff)) {
          s.dir = Math.atan2(mate.pos.y - s.pos.y, mate.pos.x - s.pos.x);
          m.pass(s, { lupfer });
          return;
        }
      }
    }

    // Skate: drive toward the slot, swerving around defenders in the way.
    let tx = A * Math.min(X + 6, 19), ty = clamp(s.pos.y * 0.6, -4.5, 4.5);
    if (X > 17) { tx = A * 19; ty = clamp(s.pos.y * 0.4, -3, 3); }
    let t = legal(tx, ty);
    for (const o of opps) {
      const ox = o.pos.x - s.pos.x, oy = o.pos.y - s.pos.y, od = Math.hypot(ox, oy);
      if (od < 3.5 && ox * A > -0.5) {
        const side = oy > 0 ? -1 : 1;
        t = legal(t.x, t.y + side * (3.5 - od) * 1.6);
      }
    }
    const c = this.steer(s, t, lv, true);
    c.sprint = X < 10 && s.stamina > 0.4;
    this.controls.set(s, c);
  }

  aimShot(s, key, lv) {
    const m = this.m;
    const A = m.sides[key].attack;
    const gx = A * RINK.goalLineX;
    const goalie = m.goalies.find((g) => g.sideKey !== key);
    if (s.ai.aimY == null || !s.charging) {
      // Shoot away from the goalie, with an error that depends on difficulty.
      const gy = goalie ? goalie.pos.y : 0;
      // (in proportion to the net: the Boni court's street-hockey goal is 1.37 m, the hall's 1.83 m)
      const corner = (gy > 0 ? -1 : 1) * (HW - 0.28 * TOR_MASS);
      s.ai.aimY = corner + (zufall() * 2 - 1) * lv.shotErr * TOR_MASS;
    }
    s.dir = Math.atan2(s.ai.aimY - s.pos.y, gx - s.pos.x);
  }

  /** The teammate to pass to, or null. With `lupfen` a lane blocked by a stick in the middle may be played over it
   * as a lob (Stufe I), when the receiver stands open beyond it. */
  passTarget(s, key, opps, lupfen = false) {
    const A = this.m.sides[key].attack;
    let best = null, bestScore = -Infinity;
    for (const mte of this.m.skaters) {
      if (mte === s || mte.sideKey !== key) continue;
      const d = dist(mte.pos, s.pos);
      if (d < 3 || d > 22) continue;
      // Where the pass will meet the receiver, and how much room defenders have to step into it.
      const lead = d / 14;
      const meet = { x: mte.pos.x + mte.vel.x * lead, y: mte.pos.y + mte.vel.y * lead };
      const frei = 0.95 + d * 0.035;
      const lane = opps.reduce((v, o) => Math.min(v, segDist(o.pos, s.pos, meet) - Math.hypot(o.vel.x, o.vel.y) * 0.08), Infinity);
      const open = opps.reduce((v, o) => Math.min(v, dist(o.pos, mte.pos)), Infinity);
      let lupfer = false;
      if (lane < frei) {
        // over the stick: only who is in the lane must be well away from both ends, and the receiver open
        if (!lupfen || d < 5 || d > 18 || open < 2) continue;
        const ueber = opps.every((o) => segDist(o.pos, s.pos, meet) >= frei + 0.3 || (dist(o.pos, s.pos) > 2.2 && dist(o.pos, meet) > 1.8));
        if (!ueber) continue;
        lupfer = true;
      }
      const score = A * mte.pos.x * 0.3 + Math.min(open, 5) - d * 0.05 - (lupfer ? 1.5 : 0);
      if (score > bestScore) { bestScore = score; best = { mate: mte, open, lupfer }; }
    }
    return best;
  }

  /**
   * The one-timer (Stufe I): a pass coming to the receiver in front of the net is shot straight off the blade, without
   * stopping it, when the net is not behind the receiver and the lane is open. Decided once as the puck
   * arrives. True when it shot.
   */
  direkt(s, key, lv, opps, dt) {
    const m = this.m, p = m.puck;
    if (s.ai.direktFuer === p.passNr || s.ohneSchlaeger || !p.loose || p.z > 0.6 || s.noPickup > 0) return false;
    // (the stick meets it within this step: the receiver reaches out for the pass before it settles on the blade)
    const b = s.bladePoint();
    const kommt = Math.max(0, -((p.pos.x - b.x) * (p.vel.x - s.vel.x) + (p.pos.y - b.y) * (p.vel.y - s.vel.y)) / (Math.hypot(p.pos.x - b.x, p.pos.y - b.y) || 1));
    const reich = 0.9 + kommt * dt * 1.5;
    if (Math.hypot(p.pos.x - b.x, p.pos.y - b.y) > reich) return false;
    const A = m.sides[key].attack, gx = A * RINK.goalLineX;
    const goalDist = Math.hypot(gx - s.pos.x, s.pos.y);
    const inFront = Math.abs(s.pos.y) < (A * (gx - s.pos.x)) * 0.9 + 1.5;
    const zumTor = Math.atan2(-s.pos.y, gx - s.pos.x);
    const dreh = Math.abs(Math.atan2(Math.sin(zumTor - s.dir), Math.cos(zumTor - s.dir)));
    s.ai.direktFuer = p.passNr; // (one decision per pass)
    if (!inFront || goalDist > 12 * REICH || A * (gx - s.pos.x) < 0.8 || dreh > 2.0) return false; // (the stick swings round to the net: up to a right angle and a bit past the pass)
    if (opps.some((o) => segDist(o.pos, s.pos, { x: gx, y: 0 }) < 0.6)) return false;
    if (zufall() >= lv.kniff * (goalDist < 8 * REICH ? 0.8 : 0.5)) return false;
    s.charging = false;
    // (aiming swings the blade round towards the net: it still meets the puck where the pass arrives)
    const dir0 = s.dir;
    this.aimShot(s, key, lv);
    const b2 = s.bladePoint();
    if (!m.oneTimer(s, reich + Math.hypot(b2.x - b.x, b2.y - b.y))) { s.dir = dir0; return false; }
    this.controls.set(s, { move: { x: 0, y: 0 }, limit: lv.speed });
    return true;
  }
}

export { LEVELS as AI_LEVELS };
