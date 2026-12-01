// Goalie: holds an arc in front of the net, tracks the puck, reacts to shots.
import { RINK, GOAL, TEAMS, RES } from '../config.js';
import { project } from '../world/projection.js';
import { SURF } from './surface.js';
import { goalieFigures, shadowSprite, GK_W, GK_AX, GK_AY } from '../world/sprites.js';
import { pixelTorwart, kelle, MASS } from '../world/pixelfiguren.js';
import { PAL } from '../engine/palette.js';
import { pixelLine } from '../engine/draw.js';
import { zufall } from '../engine/rng.js';

// react: seconds before moving on a shot · err: how far off the read can be (m)
export const SKILL = {
  kids:   { react: 0.34, speed: 2.5, dive: 2.2, err: 0.5 },
  easy:   { react: 0.26, speed: 3.1, dive: 2.7, err: 0.36 },
  normal: { react: 0.2, speed: 3.9, dive: 3.2, err: 0.22 },
  hard:   { react: 0.16, speed: 4.5, dive: 3.7, err: 0.17 },
};
const HW = GOAL.width / 2;
const TOR_MASS = Math.min(1, GOAL.width / 1.83);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Goalie {
  constructor({ team, side, sideKey, difficulty = 'normal' }) {
    this.team = TEAMS[team];
    this.sideKey = sideKey;
    this.setSide(side);
    this.radius = 0.5;                   // body vs skaters
    this.skill = SKILL[difficulty] ?? SKILL.normal;
    this.sprites = goalieFigures(this.team);
    this.pos = { x: 0, y: 0 };
    this.vel = { x: 0, y: 0 };
    this.reset();
  }

  /** Which net to guard: -1 = left, +1 = right. */
  setSide(side) {
    this.side = side;
    this.gx = side * RINK.goalLineX;
    this.out = -side;                    // direction the goalie faces
    if (this.pos) this.reset();
  }

  reset() {
    this.pos.x = this.gx + this.out * 0.8;
    this.pos.y = 0;
    this.vel.x = 0; this.vel.y = 0;
    this.holdT = 0;
    this.reactT = 0;
    this.diving = false;
  }

  /** Blocking radius by puck height. */
  blockRadius(z = 0) {
    // sized to the net: the hall's 1.83 m goal is the measure; the Boni court's street-hockey goal (1.37 m) has a
    // goalie in proportion, or it is nearly shut (measured: 98.8 % saves, docs/hockey/MESSUNGEN.md)
    const r = (this.diving ? 0.45 : 0.38) * TOR_MASS;
    if (z < 0.3) return r + 0.1 * TOR_MASS;   // butterfly: pads seal the bottom of the net
    return z > 0.8 ? r * 0.8 : r;   // top corners are the way in
  }

  update(dt, puck) {
    const dxOut = (puck.pos.x - this.gx) * this.out;
    const ang = clamp(Math.atan2(puck.pos.y, Math.max(0.2, dxOut)), -1.2, 1.2);
    let tx = this.gx + this.out * Math.cos(ang) * 0.85;
    let ty = clamp(Math.sin(ang) * 0.85, -HW - 0.1, HW + 0.1);
    // the court: on wet, snowy or icy ground a goalie pushes off slower and misreads by sliding past
    const halt = Math.min(1, SURF.accel * (0.6 + 0.4 * Math.min(1, SURF.grip)));
    let speed = this.skill.speed * halt;
    this.diving = false;

    // Read a shot heading for the net and slide across to meet it.
    const towardNet = -puck.vel.x * this.out;
    if (puck.loose && towardNet > 5) {
      const t = (this.pos.x - puck.pos.x) / puck.vel.x;
      const yHit = puck.pos.y + puck.vel.y * t;
      if (t > 0 && t < 1.2 && Math.abs(yHit) < HW + 0.5) {
        this.reactT += dt;
        // Hold the stance while reading the shot, then push across.
        tx = this.pos.x;
        ty = this.pos.y;
        speed = 0;
        // Quick wrist shots are harder to read than wound-up slap shots.
        const quick = puck.shot ? 0.16 * (1 - (puck.shot.charge ?? 1)) : 0;
        // Goalies square up to shooters in close, so they react sooner to short-range shots.
        const near = Math.max(0.7, Math.min(1, 0.55 + (puck.shot?.dist ?? 10) * 0.06));
        if (this.reactT >= (this.skill.react + quick) * near) {
          if (this.guess == null) this.guess = (zufall() * 2 - 1) * this.skill.err * (1 + SURF.slip);
          tx = this.pos.x;
          ty = clamp(yHit + this.guess, -HW - 0.15, HW + 0.15);
          speed = this.skill.dive * halt;
          this.diving = true;
          // Low shots: drop into the butterfly. High ones: glove or blocker, by side.
          const zHit = puck.z + puck.vz * t - 4.9 * t * t;
          if (!this.diveKind) this.diveKind = zHit < 0.45 ? 'butterfly' : (ty - this.pos.y) * this.out >= 0 ? 'glove' : 'blocker';
        }
      }
    } else {
      this.reactT = 0;
      this.guess = null;
      this.diveKind = null;
    }
    this.saveT = Math.max(0, (this.saveT ?? 0) - dt);
    this.t = (this.t ?? Math.random() * 5) + dt;

    const dx = tx - this.pos.x, dy = ty - this.pos.y, d = Math.hypot(dx, dy);
    const step = Math.min(d, speed * dt);
    this.vel.x = d > 1e-6 ? (dx / d) * step / dt : 0;
    this.vel.y = d > 1e-6 ? (dy / d) * step / dt : 0;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
  }

  /** Where a covered puck sits: on the ice just in front of the pads. */
  holdPoint() {
    return { x: this.pos.x + this.out * 0.35, y: this.pos.y + 0.05 };
  }

  get sortY() { return this.pos.y; }

  drawShadow(ctx, ox, oy) {
    const p = project(this.pos.x, this.pos.y);
    ctx.drawImage(shadowSprite(), Math.round(p.x + ox - 7), Math.round(p.y + oy - 2));
  }

  /**
   * The goalie's stick for the figures from the art library, in their pixel size: a straight shaft from the butt end
   * through the blocker hand, wide towards the bottom (the paddle), the blade only at the bottom. Outlined like the figure.
   */
  drawKelle(ctx, X, Y, f, seite) {
    const k = kelle(f.kelle), x0 = Math.round(X / MASS), y0 = Math.round(Y / MASS), R = (v) => Math.round(v);
    const P = (q) => [x0 + seite * R(q.x), y0 + R(q.y)];
    const linie = (a, b, dx = 0, dy = 0) => pixelLine(ctx, a[0] + dx, a[1] + dy, b[0] + dx, b[1] + dy);
    const ende = P(k.ende), paddel = P(k.paddel), ferse = P(k.ferse), bx = Math.min(ferse[0], ferse[0] + seite * (R(k.spitze.x) - R(k.ferse.x)));
    const breite = Math.abs(R(k.spitze.x) - R(k.ferse.x)) + 1;
    ctx.save();
    ctx.scale(MASS, MASS);
    ctx.fillStyle = '#270c03';                                   // the outline first, one pixel round everything
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { linie(ende, ferse, dx, dy); linie(paddel, ferse, dx + seite, dy); }
    ctx.fillRect(bx - 1, ferse[1] - 2, breite + 2, 4);
    ctx.fillStyle = PAL.wood; linie(ende, ferse);                // the shaft
    ctx.fillStyle = '#eae9e9'; linie(paddel, ferse); linie(paddel, ferse, seite, 0); // the paddle: wider, white like the pads
    ctx.fillStyle = this.team.main; { const m = [Math.round((paddel[0] + ferse[0]) / 2), Math.round((paddel[1] + ferse[1]) / 2)]; ctx.fillRect(Math.min(m[0], m[0] + seite), m[1], 2, 1); } // a band in the team's colour
    ctx.fillStyle = '#eae9e9'; ctx.fillRect(bx, ferse[1] - 1, breite, 2);   // the blade
    ctx.fillStyle = this.team.main; ctx.fillRect(bx + (seite > 0 ? 2 : breite - 4), ferse[1] - 1, 2, 2);
    ctx.restore();
  }

  /** Current frame: covering, saving, reading a shot, shuffling across or set in the stance. */
  frame() {
    const S = pixelTorwart(this.team) ?? this.sprites;   // the drawn goalie from the art library, once it is there
    if (this.holdT > 0) return S.cover;
    if (this.saveT > 0) return S[this.saveKind] ?? S.butterfly;
    if (this.diving) return S[this.diveKind ?? 'butterfly'];
    if (Math.hypot(this.vel.x, this.vel.y) > 0.6) return Math.floor(this.t * 8) % 2 ? S.shuffleA : S.shuffleB;
    return Math.floor(this.t / 0.9) % 2 ? S.breathe : S.stance;
  }

  draw(ctx, ox, oy) {
    const p = project(this.pos.x, this.pos.y);
    const right = this.out > 0;
    const f = this.frame();
    const img = right ? f.right : f.left;
    const W = f.w ?? GK_W, AX = f.ax ?? GK_AX, AY = f.ay ?? GK_AY;
    const ax = right ? AX : W - 1 - AX;
    ctx.save();
    ctx.scale(1 / RES, 1 / RES);
    ctx.drawImage(img, Math.round((p.x + ox) * RES) - ax, Math.round((p.y + oy) * RES) - AY);
    if (f.kelle) this.drawKelle(ctx, Math.round((p.x + ox) * RES), Math.round((p.y + oy) * RES), f, right ? 1 : -1);
    ctx.restore();
  }
}
