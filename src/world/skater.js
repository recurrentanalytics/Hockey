// A skater: movement, aiming, stamina, and the live-drawn stick.
// Gameplay decisions (shooting, passing, pickups) live in game/match.js.
import { SKATE, TEAMS, RES } from '../config.js';
import { PAL } from '../engine/palette.js';
import { pixelLine } from '../engine/draw.js';
import { drawText } from '../engine/font.js';
import { RINK_CORE, goalBox } from './rink.js';
import { FIXED } from './projection.js';
import { SURF } from '../game/surface.js';
import { project } from './projection.js';
import { skaterFigures, SK_W, SK_AX, SK_AY } from './sprites.js';
import { zufall } from '../engine/rng.js';
import { skate } from '../game/skaten.js';

export const REACH = 0.72;      // body centre → blade, metres
export const POKE_TIME = 0.24;
const TURN_RATE = 9;            // rad/s
const CARRY_TURN_RATE = 7;
/** The body (Stufe H, docs/hockey/PLAN.md): the lean follows the sideways pull of a turn this fast (s), up to LAGE_MAX rad. */
const LAGE_ZEIT = 0.1, LAGE_MAX = 0.6;
/** The puck rests this far (m) to the stick side of the body. */
const STOCKSEITE = 0.1;
const winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function turnToward(a, b, max) {
  const TAU = Math.PI * 2;
  const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return a + Math.max(-max, Math.min(max, d));
}

/** A stick's shaft from (x0, y0) to (x1, y1), bowed `bogen` pixels out at its middle (a straight line at 0). */
function schaft(ctx, x0, y0, x1, y1, bogen) {
  if (Math.abs(bogen) < 0.5) { pixelLine(ctx, x0, y0, x1, y1); return; }
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, N = 6;
  let px = x0, py = y0;
  for (let i = 1; i <= N; i++) {
    const t = i / N, a = Math.sin(Math.PI * t) * bogen, x = Math.round(x0 + dx * t + nx * a), y = Math.round(y0 + dy * t + ny * a);
    pixelLine(ctx, px, py, x, y); px = x; py = y;
  }
}

/** Draw in full world-layer resolution (undoes the layer's RES scale). */
function hd(ctx, fn) {
  ctx.save();
  ctx.scale(1 / RES, 1 / RES);
  fn();
  ctx.restore();
}

let shadowCanvas = null;
/** Soft oval shadow under the skates, full resolution. */
function softShadow() {
  if (shadowCanvas) return shadowCanvas;
  const c = document.createElement('canvas');
  c.width = 30; c.height = 8;
  const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 30; x++) {
    const dx = (x + 0.5 - 15) / 15, dy = (y + 0.5 - 4) / 4, r = dx * dx + dy * dy;
    if (r > 1) continue;
    g.fillStyle = `rgba(42,31,61,${r < 0.45 ? 0.38 : 0.24})`;
    g.fillRect(x, y, 1, 1);
  }
  shadowCanvas = c;
  return c;
}

const rings = new Map();
/** Pixel ellipse ring (19×7) with a darker back half, cached per colour. */
function ringSprite(color) {
  let c = rings.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 19; c.height = 7;
  const g = c.getContext('2d');
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 19; x++) {
      const dx = (x + 0.5 - 9.5) / 9, dy = (y + 0.5 - 3.5) / 3;
      const r = dx * dx + dy * dy;
      if (r <= 1 && r > 0.45) {
        g.globalAlpha = y < 3 ? 0.55 : 1;
        g.fillStyle = color;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  rings.set(color, c);
  return c;
}

export class Skater {
  constructor({ team, x = 0, y = 0, facing = 1, number = 0, look = {} }) {
    this.team = TEAMS[team];
    this.teamId = team;
    this.number = number;
    this.pos = { x, y };
    this.vel = { x: 0, y: 0 };
    this.radius = SKATE.radius;
    this.dir = facing > 0 ? 0 : Math.PI; // aim / stick direction
    this.facing = facing;                 // sprite flip
    this.anim = 0;
    this.pushing = false;
    this.stamina = 1;
    this.sprinting = false;
    this.hasPuck = false;
    this.charging = false;
    this.charge = 0;
    this.pokeT = 0;
    this.pokeCd = 0;
    this.followT = 0;
    this.noPickup = 0;
    this.human = null;  // set when a player controls this skater
    this.sideKey = null;
    this.look = look;
    // the stick side (Stufe H): +1 or −1, the side of the body the blade and the puck are on (the forehand). From the
    // look where it says so, else most players shoot left, as in European hockey
    this.seite = look.schuss === 'rechts' ? -1 : look.schuss === 'links' ? 1 : (number % 5 === 2 || number % 5 === 4 ? -1 : 1);
    this.front = false;  // the body held facing where it faces (brake held after the stop)
    this.lage = 0;       // lean into the turn, rad (+ towards the left of the way)
    this.sprites = skaterFigures(this.team, look);
  }

  get speed() {
    return Math.hypot(this.vel.x, this.vel.y);
  }

  place(x, y, dir) {
    this.pos.x = x; this.pos.y = y;
    this.vel.x = 0; this.vel.y = 0;
    this.dir = dir;
    this.facing = Math.cos(dir) >= 0 ? 1 : -1;
    this.charging = false; this.charge = 0;
    this.pokeT = 0; this.followT = 0; this.noPickup = 0;
    this.front = false; this.lage = 0; this.kurs = null;
    this.ohneSchlaeger = false; this.holT = 0; this.biegeT = null; // (at a stoppage everyone has a stick again)
  }

  update(dt, { move = { x: 0, y: 0 }, sprint = false, bremse = false, limit = 1, blick = null } = {}) {
    // Knocked down: no skating until back on the wheels.
    this.downT = Math.max(0, (this.downT ?? 0) - dt);
    this.celebrateT = Math.max(0, (this.celebrateT ?? 0) - dt);
    this.happyT = Math.max(0, (this.happyT ?? 0) - dt);
    this.sadT = Math.max(0, (this.sadT ?? 0) - dt);
    this.releaseT = Math.max(0, (this.releaseT ?? 0) - dt);
    this.brakeT = Math.max(0, (this.brakeT ?? 0) - dt);
    this.crossT = Math.max(0, (this.crossT ?? 0) - dt);
    this.t = (this.t ?? Math.random() * 10) + dt;
    if (this.downT > 0) {
      move = { x: 0, y: 0 };
      sprint = false;
      this.noPickup = Math.max(this.noPickup, 0.1);
    }
    const mlen = Math.hypot(move.x, move.y);
    this.sprinting = sprint && mlen > 0.2 && this.stamina > 0.02;
    let max = this.sprinting ? SKATE.sprintSpeed : SKATE.maxSpeed;
    max *= limit * SURF.speed;
    // Fatigue builds with hard skating and costs up to 15% top speed; time-outs and breaks restore it.
    this.fatigue = this.fatigue ?? 0;
    max *= 1 - 0.15 * this.fatigue;
    if (this.hasPuck) max *= 0.92;
    if (this.charging) max *= 0.8;
    this.stamina = Math.max(0, Math.min(1, this.stamina + (this.sprinting ? -0.28 : 0.16) * dt));

    // the body held (Stufe H): the brake held once slow (after the stop) keeps the body facing where it faces; the
    // stick then pushes backwards or sideways, slower. The AI may turn the held body towards something (`blick`), and
    // with that it turns into it at any speed (a pivot) rather than stopping first.
    this.front = bremse && this.downT <= 0 && (this.front || (mlen > 0.05 && (this.speed <= SKATE.stoppBis || blick != null))); // (the AI pivots at speed)
    let antrittFaktor = 1;
    if (this.front && mlen > 0.05) {
      const vor = (move.x * Math.cos(this.dir) + move.y * Math.sin(this.dir)) / mlen; // 1 ahead … −1 straight back
      const k = vor >= 0 ? 0.8 + 0.2 * vor : 0.8 + (SKATE.rueckTempo - 0.8) * -vor;
      max *= k; antrittFaktor = vor >= 0 ? 1 : SKATE.rueckAntritt + (1 - SKATE.rueckAntritt) * (1 + vor);
    }
    if (this.front) {
      if (blick != null) this.dir = turnToward(this.dir, blick, TURN_RATE * dt);
    } else if (mlen > 0.05 && !(bremse && this.downT <= 0 && blick == null)) { // (braking: the body stays as it is, also during the stop)
      // slippery court (wet, snow, ice, wet leaves): a hard turn at speed can take the skates away
      const sp0 = this.speed;
      if (SURF.slip > 0 && this.downT <= 0 && sp0 > SKATE.maxSpeed * SURF.speed * 0.6) {
        const turn = 1 - (this.vel.x * move.x + this.vel.y * move.y) / (mlen * sp0); // 0 straight on … 2 full reversal
        if (turn > 0.7 && zufall() < SURF.slip * (turn - 0.6) * 1.2 * (sp0 / SKATE.maxSpeed) ** 2 * dt) {
          this.downT = this.downMax = 0.9; this.charging = false; this.slipped = true;
        }
      }
      const rate = (this.hasPuck ? CARRY_TURN_RATE : TURN_RATE) * dt;
      this.dir = turnToward(this.dir, Math.atan2(move.y, move.x), rate);
    }
    const c = Math.cos(this.dir);
    if (c > 0.2) this.facing = 1;
    else if (c < -0.2) this.facing = -1;
    // the skating itself (src/game/skaten.js): edges, the hockey stop, crossovers, rolling out
    this.lauf = skate(this, { move, bremse: bremse && this.downT <= 0 && (!this.front || mlen <= 0.05), max, front: this.front, antrittFaktor }, dt, SKATE, SURF);
    // the lean: as far as the sideways pull of the turn (speed × how fast the way turns) against gravity, eased
    {
      const sp = this.speed, kurs = Math.atan2(this.vel.y, this.vel.x);
      const ziel = sp > 1 && dt > 0 && this.kurs != null && !this.front && this.downT <= 0 ? Math.max(-LAGE_MAX, Math.min(LAGE_MAX, Math.atan((sp * winkel(kurs - this.kurs)) / dt / 9.81))) : 0;
      this.lage += (ziel - this.lage) * Math.min(1, dt / LAGE_ZEIT);
      this.kurs = sp > 0.3 ? kurs : null;
    }
    if (this.lauf.stoppt) this.brakeT = 0.15;
    if (this.lauf.schub && this.speed > 2) this.crossT = 0.2;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;

    this.collideBoards();
    for (const side of [-1, 1]) this.collideBox(goalBox(side));

    this.pokeT = Math.max(0, this.pokeT - dt);
    this.pokeCd = Math.max(0, this.pokeCd - dt);
    this.followT = Math.max(0, this.followT - dt);
    this.noPickup = Math.max(0, this.noPickup - dt);
    this.protectT = Math.max(0, (this.protectT ?? 0) - dt);
    this.hitCd = Math.max(0, (this.hitCd ?? 0) - dt);
    this.dekeT = Math.max(0, (this.dekeT ?? 0) - dt); this.dekeCd = Math.max(0, (this.dekeCd ?? 0) - dt);
    if (this.biegeT != null) this.biegeT = this.biegeT > 0.4 ? null : this.biegeT + dt;

    const effort = (this.speed / SKATE.maxSpeed) ** 2;
    this.fatigue = Math.min(1, Math.max(0, this.fatigue + ((0.004 * effort + (this.sprinting ? 0.006 : 0)) * SURF.tire - (this.speed < 2 ? 0.01 : 0)) * dt));

    this.pushing = mlen > 0.05 && this.speed > 0.6;
    // (skating backwards with the body held: the strides run the other way)
    const rueck = this.front && this.vel.x * Math.cos(this.dir) + this.vel.y * Math.sin(this.dir) < -0.3;
    if (this.pushing) this.anim += (rueck ? -1 : 1) * dt * (2.2 + this.speed * 0.45);
    // Stickhandling: the puck dances from side to side on the blade.
    if (this.hasPuck) this.dribble = (this.dribble ?? 0) + dt * (6 + this.speed * 0.6);

  }

  poke() {
    if (this.pokeCd > 0 || this.ohneSchlaeger) return false;
    this.pokeT = POKE_TIME;
    this.pokeCd = 0.65;
    return true;
  }

  bladeReach() {
    if (this.celebrateT > 0) return 0.25;
    if (this.pokeT > 0) return REACH + 0.65 * Math.sin(Math.PI * (1 - this.pokeT / POKE_TIME));
    if (this.charging) return REACH - 0.45 * this.charge;
    if (this.followT > 0) return REACH + 0.3;
    return REACH;
  }

  /** How far the shaft is bent now (Stufe H): after a slap shot it bows and springs back, a damped swing (−1 … 1). */
  biegung() {
    if (this.biegeT == null) return 0;
    return (this.biegeStaerke ?? 0) * Math.exp(-this.biegeT / 0.09) * Math.cos(this.biegeT * 32);
  }

  bladeHeight() {
    if (this.celebrateT > 0) return 2.3;
    if (this.charging) return 0.55 * this.charge;
    if (this.followT > 0) return 0.45;
    return 0;
  }

  bladePoint() {
    let r = this.bladeReach();
    const c = Math.cos(this.dir), sn = Math.sin(this.dir);
    let side = this.hasPuck && !this.charging ? (this.seite ?? 1) * STOCKSEITE : 0; // (the puck on the forehand side)
    if (this.hasPuck && !this.charging && this.pokeT <= 0) {
      // Stickhandling: side to side across the body, with a little toe drag in and out.
      const d = this.dribble ?? 0;
      side += Math.sin(d) * 0.17;
      r += Math.cos(d * 2) * 0.05;
      // a deke (the check button while carrying, Stufe D): the puck pulled wide to one side and back
      if (this.dekeT > 0) side += (this.dekeSeite ?? 1) * 0.42 * Math.sin(Math.PI * (1 - this.dekeT / 0.35));
    }
    return { x: this.pos.x + c * r - sn * side, y: this.pos.y + sn * r + c * side };
  }

  /** Where the blade is drawn (shot wind-ups and follow-throughs go well off the ice). */
  stickPoint() {
    const c = Math.cos(this.dir), sn = Math.sin(this.dir);
    const at = (r, z) => ({ x: this.pos.x + c * r, y: this.pos.y + sn * r, z });
    if (this.celebrateT > 0) return at(0.25, 2.3);
    if (this.charging) {
      // Wind-up: the blade swings back behind the skates and up over the shoulder.
      const k = this.charge;
      return at(0.45 - 1.55 * k, 0.15 + 1.45 * k);
    }
    if (this.releaseT > 0 && this.releaseKind === 'shot') {
      // Follow-through: blade sweeps through the puck and finishes high toward the target.
      const u = 1 - this.releaseT / 0.38;
      return at(REACH + 0.35 * Math.min(1, u * 2), Math.max(0, (u - 0.15) * 1.6) * (0.5 + this.releaseCharge));
    }
    if (this.stance === 'draw') return at(0.62, 0);
    if (this.sadT > 0 && this.speed < 3) return at(0.5, 0);
    const b = this.bladePoint();
    return { ...b, z: this.bladeHeight() };
  }

  collideBoards() {
    const { halfX, halfY, radius } = RINK_CORE;
    const cx = Math.max(-halfX, Math.min(halfX, this.pos.x));
    const cy = Math.max(-halfY, Math.min(halfY, this.pos.y));
    const dx = this.pos.x - cx, dy = this.pos.y - cy;
    const d = Math.hypot(dx, dy);
    const limit = radius - this.radius;
    if (d > limit) {
      const nx = dx / d, ny = dy / d;
      this.pos.x = cx + nx * limit;
      this.pos.y = cy + ny * limit;
      const vn = this.vel.x * nx + this.vel.y * ny;
      if (vn > 0) {
        this.vel.x -= (1 + SKATE.boardBounce) * vn * nx;
        this.vel.y -= (1 + SKATE.boardBounce) * vn * ny;
      }
    }
  }

  collideBox(b) {
    const qx = Math.max(b.minX, Math.min(b.maxX, this.pos.x));
    const qy = Math.max(b.minY, Math.min(b.maxY, this.pos.y));
    let dx = this.pos.x - qx, dy = this.pos.y - qy;
    let d = Math.hypot(dx, dy);
    if (d >= this.radius) return;
    if (d < 1e-6) { dx = this.pos.x < (b.minX + b.maxX) / 2 ? -1 : 1; dy = 0; d = 1; }
    const nx = dx / d, ny = dy / d;
    this.pos.x = qx + nx * this.radius;
    this.pos.y = qy + ny * this.radius;
    const vn = this.vel.x * nx + this.vel.y * ny;
    if (vn < 0) { this.vel.x -= 1.2 * vn * nx; this.vel.y -= 1.2 * vn * ny; }
  }

  /** Push this skater out of an immovable circle (e.g. a goalie). */
  collideStatic(o, r) {
    const dx = this.pos.x - o.x, dy = this.pos.y - o.y;
    const min = this.radius + r, d = Math.hypot(dx, dy);
    if (d >= min || d < 1e-6) return;
    const nx = dx / d, ny = dy / d;
    this.pos.x = o.x + nx * min;
    this.pos.y = o.y + ny * min;
    const vn = this.vel.x * nx + this.vel.y * ny;
    if (vn < 0) { this.vel.x -= 1.3 * vn * nx; this.vel.y -= 1.3 * vn * ny; }
  }

  /** Equal-mass bump between two skaters. */
  static collide(a, b) {
    const dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y;
    const min = a.radius + b.radius, d = Math.hypot(dx, dy);
    if (d >= min || d < 1e-6) return;
    const nx = dx / d, ny = dy / d, push = (min - d) / 2;
    a.pos.x -= nx * push; a.pos.y -= ny * push;
    b.pos.x += nx * push; b.pos.y += ny * push;
    const vn = (b.vel.x - a.vel.x) * nx + (b.vel.y - a.vel.y) * ny;
    if (vn < 0) {
      const j = -1.3 * vn / 2;
      a.vel.x -= j * nx; a.vel.y -= j * ny;
      b.vel.x += j * nx; b.vel.y += j * ny;
    }
  }

  // ---- rendering (ox/oy convert world pixels → layer pixels)

  get sortY() { return this.pos.y; }

  drawShadow(ctx, ox, oy) {
    const p = project(this.pos.x, this.pos.y);
    hd(ctx, () => {
      const sun = FIXED && globalThis.BONI_3D?.shadow;
      // in sunshine (not under the trees): checked a few times a second, eased so it never flickers
      if (sun && (this.litAt = (this.litAt ?? 0) - 1) <= 0) { this.litAt = 8; this.litGoal = sun.lit(this.pos.x, this.pos.y); }
      this.lit = sun ? (this.lit ?? 1) + ((this.litGoal ?? 1) - (this.lit ?? 1)) * 0.2 : 0;
      if (sun && this.lit > 0.02) {
        // on the real court: a shadow thrown away from the sun, as long as the sun is low
        const e = project(this.pos.x + sun.x * 1.25, this.pos.y + sun.y * 1.25);
        const dx = (e.x - p.x) * RES, dy = (e.y - p.y) * RES, len = Math.hypot(dx, dy);
        ctx.save(); ctx.globalAlpha = sun.alpha * this.lit;
        ctx.translate(Math.round((p.x + ox) * RES), Math.round((p.y + oy) * RES)); ctx.rotate(Math.atan2(dy, dx));
        ctx.drawImage(softShadow(), -4, -5, len + 10, 10);
        ctx.restore();
      }
      ctx.drawImage(softShadow(), Math.round((p.x + ox) * RES) - 15, Math.round((p.y + oy) * RES) - 4);
    });
    // Controlled player: a ring in the player's colour round the skates.
    if (this.human) ctx.drawImage(ringSprite(this.human.color), Math.round(p.x + ox - 9), Math.round(p.y + oy - 3));
  }

  /** Stick in full resolution: shaft from the top hand through the bottom hand to a taped blade. */
  drawStick(ctx, X, Y, fr) {
    if (fr.pixel) return this.drawStickPixel(ctx, X, Y, fr);
    const f = this.facing;
    const hx = X + f * fr.hand.x, hy = Y + fr.hand.y;
    const b = this.stickPoint();
    const bp = project(b.x, b.y, b.z);
    const bx = Math.round((bp.x + this.ox) * RES), by = Math.round((bp.y + this.oy) * RES);
    const wood = PAL.wood, dark = PAL.woodDark;
    if (fr.top) {
      const tx = X + f * fr.top.x, ty = Y + fr.top.y;
      // butt end sticks out a little past the top hand
      const dx = tx - hx, dy = ty - hy, d = Math.hypot(dx, dy) || 1;
      ctx.fillStyle = dark;
      pixelLine(ctx, hx, hy + 1, Math.round(tx + (dx / d) * 3), Math.round(ty + (dy / d) * 3) + 1);
      ctx.fillStyle = wood;
      pixelLine(ctx, hx, hy, Math.round(tx + (dx / d) * 3), Math.round(ty + (dy / d) * 3));
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(Math.round(tx + (dx / d) * 3) - 1, Math.round(ty + (dy / d) * 3) - 1, 2, 2);
    }
    const bogen = this.biegung() * 6;
    ctx.fillStyle = dark;
    schaft(ctx, hx, hy + 1, bx, by, bogen);
    ctx.fillStyle = wood;
    schaft(ctx, hx, hy, bx, by - 1, bogen);
    // The blade points the way the stick swings: back during a wind-up.
    let toward = Math.abs(Math.cos(this.dir)) > 0.15 ? Math.sign(Math.cos(this.dir)) : f;
    if (bx * toward < hx * toward) toward = -toward;
    const x0 = toward > 0 ? bx - 1 : bx - 8;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(x0 - 1, by - 2, 11, 4);
    ctx.fillStyle = '#2a2438';
    ctx.fillRect(x0, by - 1, 9, 2);
    ctx.fillStyle = PAL.white;               // white tape on the blade
    ctx.fillRect(x0 + (toward > 0 ? 2 : 3), by - 1, 4, 2);
  }

  /**
   * Stick for the figures from the art library: in their pixel size, and one straight line from the butt end
   * past the hand to the blade (a stick is never bent at the top).
   */
  drawStickPixel(ctx, X, Y, fr) {
    const K = 2, f = this.facing, g = (v) => Math.round(v / K);
    const hx = g(X + f * fr.hand.x), hy = g(Y + fr.hand.y);
    const b = this.stickPoint(), bp = project(b.x, b.y, b.z);
    const bx = g((bp.x + this.ox) * RES), by = g((bp.y + this.oy) * RES);
    const dx = hx - bx, dy = hy - by, d = Math.hypot(dx, dy) || 1;
    const ex = Math.round(hx + (dx / d) * 4), ey = Math.round(hy + (dy / d) * 4);
    ctx.save();
    ctx.scale(K, K);
    const bogen = this.biegung() * 3; // (pixels the middle of the shaft bows out)
    ctx.fillStyle = PAL.woodDark;
    schaft(ctx, ex, ey + 1, bx, by, bogen);
    ctx.fillStyle = PAL.wood;
    schaft(ctx, ex, ey, bx, by - 1, bogen);
    let toward = Math.abs(Math.cos(this.dir)) > 0.15 ? Math.sign(Math.cos(this.dir)) : f;
    if (bx * toward < hx * toward) toward = -toward;
    const x0 = toward > 0 ? bx : bx - 4;
    ctx.fillStyle = '#270c03';
    ctx.fillRect(x0 - 1, by - 1, 7, 3);
    ctx.fillStyle = '#2a2438';
    ctx.fillRect(x0, by, 5, 1);
    ctx.fillStyle = PAL.white;               // white tape on the blade
    ctx.fillRect(x0 + (toward > 0 ? 1 : 2), by, 2, 1);
    ctx.restore();
  }

  /** Jersey number on the back, drawn upright after mirroring so it always reads right. */
  drawNumber(ctx, X, Y, fr) {
    if (this.number == null || !fr.num) return;
    const text = String(this.number);
    const w = text.length * 4 - 1;
    const nx = X + this.facing * fr.num.x - Math.floor(w / 2), ny = Y + Math.round(fr.num.y) - 2;
    drawText(ctx, text, nx, ny, { color: this.team.stripe ?? this.team.trim });
  }

  /** Which pose to show, from what the skater is doing right now. */
  pose() {
    const t = this.t ?? 0;
    const happy = this.happyT > 0, sad = this.sadT > 0;
    let mood = happy ? 'happy' : sad ? 'sad' : 'normal';
    if (this.downT > 0) {
      const f = this.downT / (this.downMax || 1);
      if (f > 0.82) return { pose: 'stumble', mood: 'dizzy' };
      if (f > 0.34) return { pose: 'sprawl', mood: 'dizzy', lying: true };
      if (f > 0.14) return { pose: 'kneel', mood: 'dizzy' };
      return { pose: 'rise', mood: 'normal' };
    }
    if (this.celebrateT > 0) return { pose: Math.floor(t * 5) % 2 ? 'cheerB' : 'cheerA', mood: 'happy', hop: true };
    if (this.stance === 'draw') return { pose: 'draw', mood };
    if (this.stance === 'ready') return { pose: 'ready', mood };
    // winding up: past a tap it is the slap shot's high backswing (Stufe H pictures), else the short wind-up
    if (this.charging) return { pose: this.charge > 0.25 ? (this.charge > 0.6 ? 'slapB' : 'slapA') : 'windup', mood: this.charge > 0.55 ? 'effort' : mood };
    if (this.releaseT > 0) {
      const u = 1 - this.releaseT / 0.38; // (0 at the release … 1 at the end of the follow-through)
      if (this.releaseKind === 'shot' && this.releaseRueckhand) return { pose: u < 0.25 ? 'backhandIn' : 'backhand', mood };
      if (this.releaseKind === 'shot' && this.releaseCharge > 0.3) return { pose: u < 0.3 ? 'slapHit' : 'slapOut', mood: 'effort' };
      if (this.releaseKind === 'shot') return { pose: 'release', mood: this.releaseCharge > 0.5 ? 'effort' : mood };
      return { pose: 'passOut', mood };
    }
    if (this.dekeT > 0) return { pose: `deke${Math.min(3, Math.floor((1 - this.dekeT / 0.35) * 4))}`, mood };
    if (this.pokeT > 0) return { pose: 'lunge', mood: 'effort' };
    if (sad && this.speed < 3) return { pose: 'sad', mood: 'sad' };
    if (this.brakeT > 0) return { pose: 'stop', mood };
    // the body held (Stufe H): backwards or sideways strides, by the way it goes against the way it faces
    if (this.front && this.pushing) {
      const vor = (this.vel.x * Math.cos(this.dir) + this.vel.y * Math.sin(this.dir)) / (this.speed || 1);
      const i = ((Math.floor(this.anim * 2) % 8) + 8) % 8;
      if (vor < -0.5) return { pose: `back${i}`, mood };
      if (vor < 0.5) return { pose: `side${i}`, mood };
    }
    if (this.crossT > 0) return { pose: `cross${((Math.floor(this.anim * 2) % 4) + 4) % 4}`, mood };
    if (this.pushing) return { pose: `${this.sprinting ? 'sprint' : 'stride'}${((Math.floor(this.anim * 2) % 8) + 8) % 8}`, mood, hop: happy };
    // Blink now and then while gliding or standing.
    this.blinkT = (this.blinkT ?? Math.random() * 4) - 1 / 60;
    if (this.blinkT < -0.12) this.blinkT = 2 + Math.random() * 4;
    if (mood === 'normal' && this.blinkT < 0) mood = 'blink';
    if (this.speed > 0.6) return { pose: 'glide', mood, hop: happy };
    if ((this.fatigue ?? 0) > 0.5 || this.stamina < 0.25) return { pose: Math.floor(t * 3) % 2 ? 'tiredB' : 'tiredA', mood: mood === 'normal' ? 'effort' : mood };
    // Breathing while standing still
    return { pose: Math.floor(t / 1.1) % 2 ? 'idleB' : 'idleA', mood, hop: happy };
  }

  draw(ctx, ox, oy) {
    const st = this.pose();
    // Jump for joy after a goal
    if (st.hop) oy -= Math.abs(Math.sin((this.t ?? 0) * 9)) * 3;
    const p = project(this.pos.x, this.pos.y);
    this.ox = ox; this.oy = oy;
    const right = this.facing >= 0;
    const fr = this.sprites.frame(st.pose, st.mood);
    const img = right ? fr.right : fr.left;
    const X = Math.round((p.x + ox) * RES), Y = Math.round((p.y + oy) * RES);
    // a figure from the art library brings its own frame size and anchor
    const W = fr.w ?? SK_W, AX = fr.ax ?? SK_AX, AY = fr.ay ?? SK_AY;
    const ax = right ? AX : W - 1 - AX;
    hd(ctx, () => {
      if (st.lying) {
        if (fr.liegt) ctx.drawImage(img, X - ax, Y - AY);      // drawn lying down already
        else {
          // On the floor: the sprawled figure turned 90° (exact quarter turns stay pixel-crisp).
          ctx.save();
          ctx.translate(X, Y);
          ctx.rotate(right ? Math.PI / 2 : -Math.PI / 2);
          ctx.drawImage(img, -ax, -AY + 8);
          ctx.restore();
        }
        const tt = performance.now() / 180;
        const hx = X + (fr.kopf ? (right ? 1 : -1) * fr.kopf.x : right ? 30 : -30), hy = Y + (fr.kopf ? fr.kopf.y - 8 : -12);
        for (let i = 0; i < 3; i++) {
          const a = tt + (i * Math.PI * 2) / 3;
          ctx.fillStyle = i === 1 ? PAL.white : PAL.yellow;
          ctx.fillRect(hx + Math.round(Math.cos(a) * 9), hy + Math.round(Math.sin(a) * 4), 2, 2);
        }
      } else if (this.downT > 0) {
        ctx.drawImage(img, X - ax, Y - AY);
      } else {
        // the lean into a turn (Stufe H): the figure sheared about the skates, its head towards the inside of the turn
        // (on screen only the sideways part shows; half the real angle, so it reads without tipping over)
        // (the inside of the turn as the screen shows it: through the projection, so it also holds on the 3D court)
        let kipp = 0;
        const sp = this.speed;
        if (sp > 0.5 && Math.abs(this.lage ?? 0) > 0.03) {
          const q = project(this.pos.x - this.vel.y / sp, this.pos.y + this.vel.x / sp), qx = q.x - p.x, qy = q.y - p.y;
          kipp = (qx / (Math.hypot(qx, qy) || 1)) * Math.sin(this.lage) * 0.5;
        }
        if (Math.abs(kipp) > 0.02) { ctx.save(); ctx.transform(1, 0, -kipp, 1, kipp * Y, 0); }
        const stock = !this.ohneSchlaeger, behind = stock && this.stickPoint().y < this.pos.y - 0.05;
        if (behind) this.drawStick(ctx, X, Y, fr);
        ctx.drawImage(img, X - ax, Y - AY);
        this.drawNumber(ctx, X, Y, fr);
        if (stock && !behind) this.drawStick(ctx, X, Y, fr);
        if (Math.abs(kipp) > 0.02) ctx.restore();
      }
    });
    const y = (Y + fr.headTop) / RES - 6;

    const h = this.human;
    if (!h) return;
    const tx = Math.round(p.x + ox), ty = Math.round(y);
    drawText(ctx, h.tag, tx, ty, { color: h.color, align: 'center', shadow: PAL.ink });
    ctx.fillStyle = h.color;
    ctx.fillRect(tx - 1, ty + 6, 3, 1);
    ctx.fillRect(tx, ty + 7, 1, 1);
    if (this.charging) {
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(tx - 8, ty - 6, 16, 5);
      ctx.fillStyle = this.charge >= 1 ? PAL.red : PAL.yellow;
      ctx.fillRect(tx - 7, ty - 5, Math.max(1, Math.round(14 * this.charge)), 3);
    }
    if (this.stamina < 0.98) {
      const w = Math.round(14 * this.stamina), leer = this.stamina < 0.25;
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(tx - 8, Math.round(p.y + oy) + 3, 16, 4);
      ctx.fillStyle = leer ? PAL.red : PAL.green;
      ctx.fillRect(tx - 7, Math.round(p.y + oy) + 4, Math.max(leer ? 1 : 0, w), 2);
      // nearly empty: the bar blinks, so it is not told by colour alone
      if (leer && Math.floor(performance.now() / 250) % 2 === 0) { ctx.fillStyle = PAL.white; ctx.fillRect(tx - 8, Math.round(p.y + oy) + 3, 16, 1); }
    }
  }
}
