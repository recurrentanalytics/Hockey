// On-ice scene: runs a Match and draws it with single, shared or split cameras.
import { PAL } from '../engine/palette.js';
import { drawText, textWidth, fitText, drawTextOutlined, drawArt } from '../engine/font.js';
import { panel, pixelLine } from '../engine/draw.js';
import { PLAYER_COLORS, TEAMS, RINK, GOAL, isBoarTeam, kitClash } from '../config.js';
import { settings } from '../settings.js';
import { Camera } from '../world/camera.js';
import { BAKE } from '../world/rink.js';
import { project, FIXED, fixedZoom } from '../world/projection.js';
import { Match } from '../game/match.js';
import { Particles } from '../world/particles.js';
import { resolveRules } from '../game/rules.js';
import { hintBar } from '../ui/hud.js';
import { PauseScene } from './pause.js';
import { Recorder, Replay } from '../game/replay.js';

const SPLIT_ZOOM = 0.9;
// Closer than the whole-rink view: detailed players read better, like TV hockey.
const CLOSE_ZOOM = 1.35;
const otherTeam = (t) => Object.keys(TEAMS).find((k) => k !== t && !TEAMS[k].hidden);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const m0 = (scene) => scene.match;
const BOAR_TEAMS = { has: (key) => isBoarTeam(key) };
const fmt = (sec) => { const s = Math.max(0, Math.ceil(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const LOOKAHEAD = 0.3;

/** Line-ups per mode. `ai` lists the sides the team AI plays for. */
const N = FIXED ? 3 : 4;
const MODES = {
  practice: { home: { team: 'blazers', skaters: 2 }, away: { team: 'waves', skaters: 0 }, ai: [] },
  uebung:   { home: { team: 'blazers', skaters: 1 }, away: { team: 'waves', skaters: 0 }, ai: [] }, // (the drills: src/scenes/uebung.js)
  // on the small real Boni court (23 × 17 m) it is 3 on 3 plus goalies, like the kids play there
  ai:       { home: { team: 'blazers', skaters: N, lines: 2 }, away: { team: 'waves', skaters: N, lines: 2 }, ai: ['home', 'away'] },
  versus:   { home: { team: 'blazers', skaters: N, lines: 2 }, away: { team: 'waves', skaters: N, lines: 2 }, ai: ['home', 'away'] },
  coop:     { home: { team: 'blazers', skaters: N, lines: 2 }, away: { team: 'waves', skaters: N, lines: 2 }, ai: ['home', 'away'] },
};
// Why the referee stopped play, in words (the reasons are the referee's own: src/game/referee.js). A penalty has its own board.
const WHISTLE = { 'DEAD PUCK': 'BALL BLOCKIERT - BULLY', GEHALTEN: 'TORWART HÄLT DEN BALL - BULLY' };

/** The match a scene plays: rules, teams in kits that do not clash, the line-up. Also for baking its figures ahead (vorbacken). */
function baueMatch({ mode = 'practice', humans, teams = null, regeln = null, schwierigkeit = null }) {
  // a challenge brings its own length: overtime and penalties follow it, not the menu's period length (Stufe G)
  const laenge = regeln?.periodSeconds ? regeln.periodSeconds / 60 : settings.periodLength;
  const rules = mode === 'practice' || mode === 'uebung' ? null : { ...resolveRules(settings.ruleset, laenge), ...(regeln ?? {}) };
  let homeKey = teams?.home ?? settings.homeTeam;
  let awayKey = teams?.away ?? (mode === 'practice' || mode === 'uebung' ? otherTeam(settings.homeTeam) : settings.awayTeam);
  // Kit clash (same colours): the away side wears its cream away kit.
  if (isBoarTeam(homeKey) && isBoarTeam(awayKey) && TEAMS[`${awayKey}_away`]) awayKey = `${awayKey}_away`;
  // Kits that look alike (green against green): whoever has an away kit wears it, the guests first.
  else if (kitClash(homeKey, awayKey)) { if (TEAMS[`${awayKey}_away`]) awayKey = `${awayKey}_away`; else if (TEAMS[`${homeKey}_away`]) homeKey = `${homeKey}_away`; }
  const lineup = MODES[mode];
  const match = new Match({
    ...lineup,
    home: { ...lineup.home, team: homeKey },
    away: { ...lineup.away, team: awayKey },
    rules,
    ball: settings.gameBall !== 'puck',
    difficulty: schwierigkeit ?? settings.difficulty,
    humans: humans.map((h, i) => ({ ...h, tag: `P${i + 1}`, color: PLAYER_COLORS[i] })),
  });
  return { rules, match };
}

/**
 * Bake the figures of the match `opts` would start, ahead, one player at a time while the browser is idle (the menu):
 * the first face-off then finds them ready. Measured before (tools/diag/profil.mjs, CPU slowed 4×): 125 ms in one frame
 * at the face-off, recolouring every kit at once. Figures are cached by team and look, so the real match takes them.
 */
export function vorbacken(opts) {
  let reihe;
  try { reihe = [...baueMatch(opts).match.roster]; } catch { return; }
  const plane = (fn) => (globalThis.requestIdleCallback ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(() => fn({ timeRemaining: () => 8 }), 60));
  const schritt = (frist) => {
    do reihe.shift()?.sprites?.warm?.(); while (reihe.length && (frist?.timeRemaining?.() ?? 0) > 6);
    if (reihe.length) plane(schritt);
  };
  plane(schritt);
}

export class RinkScene {
  /**
   * mode:    'practice' | 'ai' | 'versus' | 'coop'
   * humans:  [{ controller, side }]
   * camera:  'single' | 'shared' | 'split'
   */
  // `regeln`: changes to the resolved rules for this match (e.g. the world's challenge: one short period, first to three);
  // `schwierigkeit`: the AI's level for this match instead of the setting
  constructor(app, { title, mode = 'practice', humans, camera = 'single', teams = null, onFinish = null, regeln = null, schwierigkeit = null }) {
    this.opts = { title, mode, humans, camera, teams, onFinish, regeln, schwierigkeit }; // "once more" builds the same match anew
    this.onFinish = onFinish;
    this.app = app;
    this.title = title;
    this.mode = mode;
    // on the real Boni court the camera is fixed, so there is never a split screen
    this.cameraMode = humans.length > 1 && !FIXED ? camera : 'single';
    this.zoom = fixedZoom(CLOSE_ZOOM);
    ({ rules: this.rules, match: this.match } = baueMatch({ mode, humans, teams, regeln, schwierigkeit }));
    for (const sk of this.match.roster) sk.sprites.warm(); // (quick when the menu has baked them ahead: vorbacken)
    this.cams = this.match.humans.map(() => new Camera());
    this.shared = new Camera();
    this.banner = null;
    this.fx = new Particles();
    this.recorder = new Recorder(6);
    this.replay = null;
    this.replayCam = new Camera();
    const teamsInGame = [this.match.sides.home.team, this.match.sides.away.team];
    app.world.configure({ venue: settings.venue, logo: teamsInGame.some((t) => BOAR_TEAMS.has(t)) ? 'boar' : 'puck' });
    this.snapCameras();
    if (mode !== 'practice' && mode !== 'uebung') setTimeout(() => app.audio.say('start', { force: true }), 900);
  }

  get usesTouch() {
    return this.match.humans.some((h) => h.controller === 'touch' || h.controller === 'any');
  }

  wantsTouch() {
    return this.usesTouch && this.app.input.touchVisible;
  }

  viewSize() {
    const { width, height } = this.app.display;
    if (this.cameraMode === 'split') {
      const lw = Math.round(width / SPLIT_ZOOM), lh = Math.round(height / SPLIT_ZOOM);
      const h1 = Math.floor((lh - 2) / 2);
      return { w: lw, h: h1, h1 };
    }
    return { w: Math.round(width / this.zoom), h: Math.round(height / this.zoom) };
  }

  /** Camera target for one player: their skater, pulled a little toward the puck. */
  target(h) {
    const s = h.skater, p = this.match.puck;
    const sp = project(s.pos.x + s.vel.x * LOOKAHEAD, s.pos.y + s.vel.y * LOOKAHEAD);
    const pp = project(p.pos.x, p.pos.y);
    const k = this.cameraMode === 'split' ? 0.2 : 0.3;
    return { x: sp.x + (pp.x - sp.x) * k, y: sp.y + (pp.y - sp.y) * k - 12 };
  }

  snapCameras() {
    const v = this.viewSize();
    this.match.humans.forEach((h, i) => { const t = this.target(h); this.cams[i].snap(t.x, t.y, v.w, v.h); });
    const m = this.midpoint();
    this.shared.snap(m.x, m.y, v.w, v.h);
  }

  midpoint() {
    const ts = this.match.humans.map((h) => this.target(h));
    return { x: ts.reduce((a, t) => a + t.x, 0) / ts.length, y: ts.reduce((a, t) => a + t.y, 0) / ts.length };
  }

  pause() {
    this.app.push(new PauseScene(this.app, this));
  }

  /** The same match once more, from the first face-off: this scene is replaced by a fresh one. */
  restart() {
    const i = this.app.scenes.indexOf(this);
    if (i < 0) return;
    this.app.scenes.splice(i, this.app.scenes.length - i, new RinkScene(this.app, this.opts));
  }

  /** The side the player(s) of this device play for, when all of them play for one side (else null: each has a colour). */
  get ownSide() {
    const sides = [...new Set(this.match.humans.map((h) => h.side))];
    return sides.length === 1 ? sides[0] : null;
  }

  update(dt) {
    if (this.torT > 0) this.torT -= dt;
    // a short slow motion right after a goal
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.35; }
    const { input } = this.app;
    if (input.touch.pausePressed) return this.pause();
    for (const h of this.match.humans) {
      const c = input.controller(h.controller);
      if (!c || c.connected === false) {
        this.app.toasts.push(`${h.tag} CONTROLLER GETRENNT`);
        return this.pause();
      }
      if (c.pressed.pause) return this.pause();
    }
    const m = this.match;
    if (m.state === 'final') {
      this.finalT = (this.finalT ?? 0) + dt;
      if (this.finalT > 0.8) {
        // a tournament (onFinish) goes on with any press; a single match offers "once more" (confirm) or the menu (back, a tap)
        const weiter = input.menu.confirm, zurueck = input.menu.back || input.taps.length > 0;
        if (this.onFinish ? weiter || zurueck : zurueck) {
          this.app.audio.stopSong();
          if (this.onFinish) this.onFinish({ score: { ...m.score }, how: m.ref?.result?.how ?? '', winner: m.ref?.result?.winner });
          else this.app.popTo((s) => s.isMainMenu);
          return;
        }
        if (weiter) { this.app.audio.stopSong(); this.restart(); return; }
      }
    }
    // Finish baking the less common player frames a few at a time: one per drawn frame at most, also when a late frame
    // makes the loop catch up several steps at once (on a phone that stacked up to frames of 50 ms and more)
    const jetzt = performance.now();
    if (!this.warmed && jetzt - (this.warmZeit ?? 0) > 12) {
      this.warmZeit = jetzt;
      let left = false;
      for (const sk of this.match.roster) if (sk.sprites.warmStep(1)) { left = true; break; }
      this.warmed = !left;
    }
    if (this.replay) return this.updateReplay(dt, input);
    // Start the replay at the end of the goal celebration, before the next face-off.
    if (this.replayAt != null && m.state === 'goal' && m.timer <= dt * 1.5) return this.startReplay();
    if (m.state !== 'goal') this.replayAt = null;
    m.update(dt, input);
    if (m.state === 'play') this.playT = (this.playT ?? 0) + dt;
    // Replays start from play, never from the line-up before a face-off.
    if (m.state === 'faceoff') this.recorder.clear();
    else this.recorder.capture(m);
    const name = (side) => TEAMS[m.sides[side].team].name;
    const sfx = this.app.audio;
    for (const e of m.events) {
      globalThis.BONI_3D?.ereignis?.(e); // the world around the court answers (the crowd of the scene, src/welt/szene.js)
      switch (e.type) {
        case 'shot': sfx.play('shot', 0.5 + (m.puck.shot?.charge ?? 0.5) * 0.5); globalThis.BONI_3D?.klang?.('shot', { staerke: m.puck.shot?.charge ?? 0.5 }); break;
        case 'pass': case 'steal': sfx.play('stick', 0.8); if (e.type === 'pass') globalThis.BONI_3D?.klang?.('pass', { staerke: 0.8 }); break; // (the world's music echoes it: musik3.js)
        case 'pickup': sfx.play('stick', 0.4); break;
        case 'boards': sfx.play('boards', e.speed / 15); if (e.speed > 6) globalThis.BONI_3D?.klang?.('boards', { staerke: e.speed / 15 }); break;
        case 'post': sfx.play('post', e.speed / 20); globalThis.BONI_3D?.klang?.('post', { staerke: e.speed / 20 }); sfx.play('ooh'); sfx.say('post'); this.shake = Math.max(this.shake, 0.15); this.app.world.jiggle(Math.sign(m.puck.pos.x), 0.35); break;
        case 'save': sfx.play('save'); globalThis.BONI_3D?.klang?.('save'); this.fx.puff(m.puck.pos.x, m.puck.pos.y); if (e.speed > 20 || e.dist < 5) { sfx.play('ooh', 0.8); sfx.say('save'); } break;
        case 'bruch': sfx.play('post', 0.7); sfx.play('hit', 0.4); this.fx.puff(e.by.pos.x, e.by.pos.y, 0.3, 6); this.notice = { text: e.by.human ? 'SCHLÄGER GEBROCHEN - NEUEN AN DER BANDE HOLEN' : 'SCHLÄGER GEBROCHEN', t: 2.4 }; break;
        case 'neuerSchlaeger': sfx.play('stick', 0.7); break;
        case 'slip': sfx.play('hit', 0.35); this.fx.puff(e.skater.pos.x, e.skater.pos.y, 0.1, 7); break;
        case 'hit': if (e.approach > 4.5 || e.victim.downT > 0) sfx.play('hit', e.approach / 8); if (e.approach > 5) { this.shake = Math.max(this.shake, 0.2); this.fx.stars(e.victim.pos.x, e.victim.pos.y); } if (e.victim.downT > 0) this.fx.puff(e.victim.pos.x, e.victim.pos.y, 0.1, 9); break;
        case 'goal': { const gegen = this.ownSide !== null && e.side !== this.ownSide; sfx.play('horn'); globalThis.BONI_3D?.klang?.('goal'); sfx.say(BOAR_TEAMS.has(m.sides[e.side].team) ? 'goalBoar' : 'goal', { force: true }); this.shake = gegen ? 0.2 : 0.5; this.slowT = gegen ? 0.5 : 1.1; if (!e.shootout && !gegen) { this.torT = 2.2; this.torBoar = BOAR_TEAMS.has(m.sides[e.side].team); } this.cheerT = 3; this.lampSide = Math.sign(m.puck.pos.x); this.app.world.jiggle(this.lampSide, 1); if (e.side === 'home') this.waveT = 3.5; if (!gegen) this.fx.confetti(m.puck.pos.x - Math.sign(m.puck.pos.x) * 3, m.puck.pos.y); break; }
        case 'whistle': sfx.play('whistle'); if (WHISTLE[e.reason]) this.notice = { text: WHISTLE[e.reason], t: 2.2 }; break; // why play stopped
        case 'break': case 'final': sfx.play('buzzer'); if (e.type === 'final') sfx.play('cheer'); sfx.say(e.type, { force: true }); break;
        case 'attempt': if (!e.scored) sfx.play('save', 0.6); break;
      }
      // Rumble on the pads of the players involved.
      const rumble = (h, strong, weak, ms) => h && this.app.input.rumble(h.controller, strong, weak, ms);
      switch (e.type) {
        case 'shot': rumble(e.by.human, 0.15, 0.4, 60); break;
        case 'hit': rumble(e.victim.human, 0.8, 0.5, 180); rumble(e.hitter.human, 0.4, 0.3, 100); break;
        case 'post': for (const h of m.humans) rumble(h, 0.2, 0.6, 90); break;
        case 'goal': for (const h of m.humans) rumble(h, h.side === e.side ? 0.6 : 1, 0.8, h.side === e.side ? 300 : 450); break;
        case 'steal': rumble(e.from.human, 0.3, 0.3, 80); break;
        case 'faceoffWon': sfx.play('stick', 0.9); this.fx.stars(m.puck.pos.x, m.puck.pos.y, 0.3, 4); break;
        case 'faceoffEarly': this.notice = { text: 'ZU FRÜH - BULLY VERLOREN', t: 1.5 }; break;
        case 'lineChange': if (m.humans.some((h) => h.side === e.side)) this.notice = { text: `LINIENWECHSEL - ${name(e.side)}`, t: 1.5 }; break;
        case 'timeoutRequested': this.notice = { text: `AUSZEIT BEANTRAGT - ${name(e.side)}`, t: 2 }; break;
      }
      if (e.type === 'goal') {
        const boar = BOAR_TEAMS.has(m.sides[e.side].team);
        // the TOOOR! burst (pixel art) is the headline; the banner keeps the scorer line
        const gegen = this.ownSide !== null && e.side !== this.ownSide;
        this.banner = { text: e.shootout ? 'TRIFFT!' : gegen ? `TOR FÜR ${name(e.side)}` : ' ', sub: e.shootout ? name(e.side) : gegen ? null : this.goalText(e), t: 2.4, small2: gegen };
        void boar;
        // The club hymn is the Borstentiere goal song.
        if (boar && !e.shootout) this.app.audio.song('audio/hymne.mp3', 10);
        if (!e.shootout) this.notice = { text: this.creditText(e), t: 3 };
        if (!e.shootout && settings.replays) this.replayAt = this.recorder.last;
      }
      if (e.type === 'save' && !this.banner) this.banner = { text: 'GEHALTEN!', t: 0.8, small: true };
      if (e.type === 'foul') this.notice = { text: `${e.name} - ${name(e.offender.sideKey)} #${e.offender.number}`, t: 2.5 };
      if (e.type === 'penalty') this.app.audio.say('penalty');
      if (e.type === 'penalty') this.banner = { text: e.major ? 'GROSSE STRAFE' : 'STRAFE', sub: `${name(e.side)} #${e.skater.number} - ${e.foul} - ${fmt(e.seconds)}`, t: 2.6, small2: true };
      if (e.type === 'penaltyShot') this.banner = { text: 'PENALTY', sub: `${e.name} AN #${e.shooter.number}`, t: 2.6, small2: true };
      if (e.type === 'attempt' && !e.scored) this.banner = { text: 'KEIN TOR', t: 1.4, small: true };
      if (e.type === 'break') this.banner = { text: e.text, t: 3, small2: true };
      if (e.type === 'final') {
        const own = this.ownSide;
        this.banner = { text: this.mode === 'practice' || own === null || this.mode === 'versus' ? 'ENDSTAND' : !e.winner ? 'UNENTSCHIEDEN' : e.winner === own ? 'GEWONNEN!' : 'VERLOREN', sub: this.finalText(e), t: Infinity, final: true };
        if (e.winner && BOAR_TEAMS.has(m.sides[e.winner].team)) { this.banner.sub2 = 'ZUSAMMEN SIND WIR STARK!'; this.app.audio.song('audio/hymne.mp3', 20); this.boarWin = true; setTimeout(() => this.app.audio.say('win', { force: true }), 2600); }
      }
      if (e.type === 'release') this.notice = { text: `${name(e.side)} WIEDER VOLLZÄHLIG`, t: 2 };
    }
    // Wheel sparkles on fast skaters, a glowing trail behind hard shots.
    for (const s of m.skaters) {
      if (s.speed > 6 && Math.random() < 0.3) this.fx.spray(s);
      // Hockey stops kick up a spray ahead of the skates.
      if (s.brakeT > 0 && s.speed > 3 && Math.random() < 0.7) this.fx.spray(s, true);
      // the hockey stop is heard (src/game/skaten.js): once as it begins, from the players' own skaters
      const stoppt = !!s.lauf?.stoppt;
      if (stoppt && !s.stopptVorher && s.human && s.speed > 3) sfx.play('stopp', Math.min(1, s.speed / 7));
      s.stopptVorher = stoppt;
    }
    // La-Ola: after home goals, and now and then when the game is flowing.
    if (this.waveT > 0 && (this.waveT -= dt) <= 0) this.app.world.startWave(2);
    if (m.state === 'play' && Math.random() < dt / 70) this.app.world.startWave(1);
    if (m.puck.loose && m.puck.speed > 14) this.fx.trail(m.puck);
    this.fx.update(dt);
    this.shake = Math.max(0, (this.shake ?? 0) - dt);
    this.cheerT = Math.max(0, (this.cheerT ?? 0) - dt);
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    if (this.notice && (this.notice.t -= dt) <= 0) this.notice = null;
    this.updateCameras(dt);
  }

  /** Goal light over the net and the crowd jumping up after a goal. */
  effects() {
    const out = [];
    const t = performance.now() / 1000;
    // the teammate a pass would reach now, for a player carrying the puck: a small arrow in the player's colour
    for (const h of this.match.humans) {
      const s = h.skater, ziel = s?.hasPuck && this.match.state === 'play' ? this.match.passZiel(s) : null;
      if (!ziel) continue;
      out.push({ sortY: Infinity, draw: (ctx, ox, oy) => {
        const q = project(ziel.pos.x, ziel.pos.y, 2.2), x = Math.round(q.x + ox), y = Math.round(q.y + oy - Math.abs(Math.sin(t * 5)) * 2);
        ctx.fillStyle = PAL.ink; ctx.fillRect(x - 3, y - 4, 7, 3); ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = h.color; ctx.fillRect(x - 2, y - 3, 5, 1); ctx.fillRect(x, y - 2, 1, 2);
      } });
    }
    // broken sticks (Stufe H): the pieces on the court, and where the player without one gets a new one
    for (const b of this.match.bruchstuecke) {
      out.push({ sortY: b.y, draw: (ctx, ox, oy) => {
        const c = Math.cos(b.rot) * b.lang * 0.5, sn = Math.sin(b.rot) * b.lang * 0.5;
        const a = project(b.x - c, b.y - sn, b.z), e = project(b.x + c, b.y + sn, b.z);
        ctx.fillStyle = PAL.woodDark; pixelLine(ctx, Math.round(a.x + ox), Math.round(a.y + oy) + 1, Math.round(e.x + ox), Math.round(e.y + oy) + 1);
        ctx.fillStyle = PAL.wood; pixelLine(ctx, Math.round(a.x + ox), Math.round(a.y + oy), Math.round(e.x + ox), Math.round(e.y + oy));
        if (b.kelle) { ctx.fillStyle = '#2a2438'; ctx.fillRect(Math.round(e.x + ox) - 1, Math.round(e.y + oy) - 1, 3, 2); }
      } });
    }
    for (const h of this.match.humans) {
      if (!h.skater?.ohneSchlaeger || this.match.state !== 'play') continue;
      const st = this.match.schlaegerStelle(h.side);
      out.push({ sortY: st.y, draw: (ctx, ox, oy) => {
        const q = project(st.x, st.y, 0), x = Math.round(q.x + ox), y = Math.round(q.y + oy), an = Math.floor(t * 4) % 2;
        ctx.fillStyle = PAL.ink; ctx.fillRect(x - 1, y - 13, 3, 12); ctx.fillRect(x - 1, y - 2, 6, 3);
        ctx.fillStyle = an ? h.color : PAL.wood; ctx.fillRect(x, y - 12, 1, 11); ctx.fillRect(x, y - 1, 4, 1);
      } });
    }
    if (this.cheerT > 0) {
      out.push({
        sortY: -100,
        draw: (ctx, ox, oy) => {
          const colors = [PAL.yellow, PAL.white, PAL.red, PAL.sky, PAL.orange];
          for (let i = 0; i < 260; i++) {
            const x = ((i * 97) % 1000) - 500;
            const y = -140 - ((i * 53) % 70);
            if (((i * 7 + Math.floor(t * 8)) % 3) !== 0) continue;
            ctx.fillStyle = colors[i % colors.length];
            ctx.fillRect(Math.round(x + ox), Math.round(y + oy - (Math.floor(t * 8 + i) % 2)), 2, 1);
          }
        },
      });
    }
    if (this.cheerT > 0 && this.lampSide && Math.floor(t * 6) % 2 === 0) {
      const p = project(this.lampSide * (RINK.goalLineX + GOAL.depth), 0, 1.7);
      out.push({
        sortY: 0.01,
        draw: (ctx, ox, oy) => {
          ctx.fillStyle = PAL.ink;
          ctx.fillRect(Math.round(p.x + ox - 3), Math.round(p.y + oy - 3), 7, 5);
          ctx.fillStyle = PAL.red;
          ctx.fillRect(Math.round(p.x + ox - 2), Math.round(p.y + oy - 2), 5, 3);
          ctx.fillStyle = PAL.yellow;
          ctx.fillRect(Math.round(p.x + ox - 1), Math.round(p.y + oy - 2), 2, 1);
        },
      });
    }
    return out;
  }

  // ------------------------------------------------------------------ replay

  startReplay() {
    const m = this.match;
    const goal = this.replayAt;
    this.replayAt = null;
    // From about three seconds before the goal to a moment after it.
    const frames = this.recorder.around(goal, 180, 45);
    const live = [...m.roster, ...m.goalies, m.puck];
    this.replay = new Replay(frames, live, { speed: 0.55 });
    this.banner = null;
    this.cheerT = 0;
    this.fx.list.length = 0;
    const p = frames[0]?.ents.find((o) => o.e === m.puck);
    if (p) { const v = this.viewSize(); const t = project(p.x, p.y); this.replayCam.snap(t.x, t.y - 12, v.w, v.h); }
  }

  updateReplay(dt, input) {
    const r = this.replay, m = this.match, sfx = this.app.audio;
    const skip = input.menu.confirm || input.taps.length || m.humans.some((h) => input.controller(h.controller)?.pressed.shoot);
    for (const e of r.update(dt)) {
      if (e.type === 'goal') {
        const side = Math.sign(m.puck.pos.x);
        sfx.play('cheer');
        this.app.world.jiggle(side, 1);
        this.fx.confetti(m.puck.pos.x - side * 3, m.puck.pos.y, 50);
      }
      else if (e.type === 'hit') sfx.play('hit', e.level / 8);
      else if (e.type === 'boards') sfx.play('boards', e.level / 15);
      else if (e.type === 'post') sfx.play('post', e.level / 20);
      else if (e.type === 'pass') sfx.play('stick', 0.8);
      else sfx.play(e.type);
    }
    if (m.puck.speed > 14 && m.puck.z >= 0) this.fx.trail(m.puck);
    this.fx.update(dt * r.speed);
    const v = this.viewSize(), p = project(m.puck.pos.x, m.puck.pos.y);
    this.zoom = CLOSE_ZOOM;
    this.replayCam.follow(p.x, p.y - 12, dt, v.w, v.h, 3);
    if (r.done || skip) {
      r.restore();
      this.replay = null;
      this.fx.list.length = 0;
    }
  }

  /** "TOR #61  VORLAGEN #7 #10" */
  creditText(e) {
    const who = (s) => (s.human ? `${s.human.tag} #${s.number}` : `#${s.number}`);
    if (!e.by || e.by.sideKey !== e.side) return 'EIGENTOR';
    const a = e.assists ?? [];
    return `TOR ${who(e.by)}${a.length ? `  VORLAGE${a.length > 1 ? 'N' : ''} ${a.map(who).join(' ')}` : '  OHNE VORLAGE'}`;
  }

  /** Three stars of the game: points for goals, assists, shots, saves; a bonus for winning. */
  stars() {
    const m = this.match, win = m.ref?.result?.winner;
    const list = [];
    for (const s of m.roster) {
      const score = (s.g ?? 0) * 3 + (s.a ?? 0) * 2 + (s.sog ?? 0) * 0.4 + (s.sideKey === win ? 0.5 : 0);
      if (score > 0.6) list.push({ who: `#${s.number}${s.human ? ' ' + s.human.tag : ''}`, side: s.sideKey, line: `${s.g ?? 0} TORE ${s.a ?? 0} VORL. ${s.sog ?? 0} SCH.`, score, look: s.look });
    }
    for (const g of m.goalies) {
      const sv = g.saves ?? 0, ga = g.ga ?? 0;
      const score = sv * 0.35 - ga * 0.8 + (ga === 0 && sv > 0 ? 2 : 0) + (g.sideKey === win ? 0.5 : 0);
      if (sv > 0) list.push({ who: 'TORHÜTER', side: g.sideKey, line: `${sv} PARADEN  ${sv + ga ? Math.round((sv / (sv + ga)) * 100) : 0}% GEHALTEN`, score });
    }
    return list.sort((a, b) => b.score - a.score).slice(0, 3);
  }

  drawStars(ctx, W, y) {
    const m = this.match, top = this.stars();
    if (!top.length) return;
    const w = 200, x = Math.round(W / 2 - w / 2), h = 11 + top.length * 8;
    panel(ctx, x, y, w, h, { fill: PAL.ink, border: PAL.yellow, alpha: 0.85 });
    drawText(ctx, 'DREI STERNE', W / 2, y + 3, { color: PAL.yellow, align: 'center' });
    top.forEach((st, i) => {
      const ry = y + 11 + i * 8;
      for (let k = 0; k <= 2 - i; k++) drawText(ctx, '*', x + 6 + k * 4, ry, { color: PAL.yellow });
      drawText(ctx, `${TEAMS[m.sides[st.side].team].name} ${st.who}`, x + 20, ry, { color: PAL.white });
      drawText(ctx, st.line, x + w - 6, ry, { color: PAL.mist, align: 'right' });
    });
  }

  /** The ball drawn once more, faintly, over everything: you can see it behind players. */
  ballGhost() {
    const p = this.match.puck;
    return {
      sortY: Infinity,
      draw: (ctx, ox, oy) => {
        ctx.save();
        ctx.globalAlpha = 0.5;
        p.draw(ctx, ox, oy, true);
        ctx.restore();
      },
    };
  }

  /** Arrow at the screen edge pointing to the ball when the camera can't see it. */
  drawBallArrow(ctx, cam, W, H) {
    const { display } = this.app;
    const p = this.match.puck;
    const wp = project(p.pos.x, p.pos.y, p.z);
    const k = W / display.worldWidth;
    const sx = (wp.x - cam.x) * k + W / 2, sy = (wp.y - cam.y) * k + H / 2;
    const m = 10;
    if (sx > m && sx < W - m && sy > 20 && sy < H - m) return;
    const cx = Math.max(m, Math.min(W - m, sx)), cy = Math.max(20, Math.min(H - m, sy));
    const a = Math.atan2(sy - cy || sy - H / 2, sx - cx || sx - W / 2);
    const blink = Math.floor(performance.now() / 250) % 2;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(Math.round(cx) - 3, Math.round(cy) - 3, 7, 7);
    ctx.fillStyle = blink ? '#ff2a2a' : PAL.white;
    ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 5, 5);
    // a little pointer toward the ball
    ctx.fillStyle = PAL.ink;
    for (let i = 4; i <= 6; i++) ctx.fillRect(Math.round(cx + Math.cos(a) * i), Math.round(cy + Math.sin(a) * i), 1, 1);
  }

  drawStats(ctx, W, y) {
    const m = this.match, st = m.stats;
    const a = TEAMS[m.sides.home.team].name, b = TEAMS[m.sides.away.team].name;
    const rows = [
      ['TORSCHÜSSE', m.shots.home, m.shots.away],
      ['ÜBERZAHL', `${st.home.ppGoals}/${st.home.ppOpp}`, `${st.away.ppGoals}/${st.away.ppOpp}`],
      ['STRAFZEIT', fmt(st.home.pim), fmt(st.away.pim)],
      ['BULLYS GEWONNEN', st.home.faceoffs, st.away.faceoffs],
      ['CHECKS', st.home.hits, st.away.hits],
    ];
    const w = 200, x = Math.round(W / 2 - w / 2), h = 12 + rows.length * 8;
    panel(ctx, x, y, w, h, { fill: PAL.ink, border: PAL.slate, alpha: 0.85 });
    drawText(ctx, a, x + w - 64, y + 3, { color: PAL.cloud, align: 'right' });
    drawText(ctx, b, x + w - 6, y + 3, { color: PAL.cloud, align: 'right' });
    rows.forEach(([label, h1, a1], i) => {
      const ry = y + 11 + i * 8;
      drawText(ctx, label, x + 6, ry, { color: PAL.mist });
      drawText(ctx, String(h1), x + w - 64, ry, { color: PAL.white, align: 'right' });
      drawText(ctx, String(a1), x + w - 6, ry, { color: PAL.white, align: 'right' });
    });
  }

  finalText(e) {
    const m = this.match;
    const a = TEAMS[m.sides.home.team].name, b = TEAMS[m.sides.away.team].name;
    const score = `${m.score.home}-${m.score.away}`;
    if (!e.winner) return `UNENTSCHIEDEN ${score}`;
    return `${e.winner === 'home' ? a : b} GEWINNEN ${score}${e.how ? ' ' + e.how : ''}`;
  }

  goalText(e) {
    const key = this.match.sides[e.side].team;
    const team = TEAMS[key].name;
    // Club chants from the Boni Borstentiere website and comic
    if (e.by?.look?.kind === 'boar') return 'BONNY! BONNY! BONNY!';
    if (key.startsWith('borstentiere')) return pick(['WAS SIND WIR? EIN BORSTENTIER!', 'LOS BORSTENTIERE!', 'ZUSAMMEN SIND WIR STARK!']);
    if (key.startsWith('borstis')) return pick(['HAARE OPTIONAL!', 'WO BLADING AUF BALDING TRIFFT', 'ZU ALT FUER AUSREDEN!']);
    const by = e.by?.human ? e.by.human.tag : e.by ? `#${e.by.number}` : '';
    return by && e.by.sideKey === e.side ? `${team} - ${by}` : `${team}`;
  }

  updateCameras(dt) {
    const { width, height } = this.app.display;
    if (this.cameraMode === 'shared') {
      const ts = this.match.humans.map((h) => this.target(h));
      const spanX = Math.abs(ts[0].x - ts[1].x) + 150, spanY = Math.abs(ts[0].y - ts[1].y) + 100;
      const minZoom = height / (BAKE.h - 8);
      const want = Math.max(minZoom, Math.min(CLOSE_ZOOM, width / spanX, height / spanY));
      this.zoom += (want - this.zoom) * (1 - Math.exp(-3 * dt));
      const v = this.viewSize();
      const m = this.midpoint();
      this.shared.follow(m.x, m.y, dt, v.w, v.h, 4);
    } else {
      this.zoom = fixedZoom(this.cameraMode === 'split' ? SPLIT_ZOOM : CLOSE_ZOOM);
      const v = this.viewSize();
      this.match.humans.forEach((h, i) => { const t = this.target(h); this.cams[i].follow(t.x, t.y, dt, v.w, v.h, 5); });
    }
  }

  draw(isTop = true) {
    const { display, world, input } = this.app;
    display.setZoom(this.zoom);
    world.cheer = (this.cheerT ?? 0) > 0 || this.match.state === 'final';
    const ctx = display.wctx, W = display.width, H = display.height;
    if (this.replay) return this.drawReplay();
    const ents = [...this.match.entities, ...this.effects(), ...this.fx.entities(), this.ballGhost()];

    if (this.cameraMode === 'split') {
      const v = this.viewSize();
      world.draw(ctx, { x: 0, y: 0, w: display.worldWidth, h: v.h1 }, this.cams[0], ents);
      world.draw(ctx, { x: 0, y: v.h1 + 2, w: display.worldWidth, h: display.worldHeight - v.h1 - 2 }, this.cams[1], ents);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, v.h1, display.worldWidth, 2);
    } else {
      const base = this.cameraMode === 'shared' ? this.shared : this.cams[0];
      const s = (this.shake ?? 0) * 8;
      const cam = s > 0 ? { x: base.x + (Math.random() - 0.5) * s, y: base.y + (Math.random() - 0.5) * s } : base;
      world.draw(ctx, { x: 0, y: 0, w: display.worldWidth, h: display.worldHeight }, cam, ents);
    }

    const ui = display.uctx;
    if (this.cameraMode !== 'split' && this.match.state === 'play') this.drawBallArrow(ui, this.cameraMode === 'shared' ? this.shared : this.cams[0], W, H);
    this.drawScoreboard(ui, W, isTop);
    if (this.cameraMode === 'split') {
      const y2 = Math.round((this.viewSize().h1 + 2) * SPLIT_ZOOM) + 4;
      drawText(ui, 'P1', 4, 4, { color: this.match.humans[0].color, shadow: PAL.ink });
      drawText(ui, 'P2', 4, y2, { color: this.match.humans[1].color, shadow: PAL.ink });
    }
    if (isTop || this.banner?.final) this.drawBanner(ui, W, H);
    if (this.boarWin && this.banner?.final) drawArt(ui, 'bonny_jubel', W / 2 + 150, H * 0.2 - Math.abs(Math.sin(performance.now() / 160)) * 5, 96);
    if (this.torT > 0) {
      const age = 2.2 - this.torT, pop = age < 0.25 ? 0.3 + (age / 0.25) * 0.9 : age < 0.4 ? 1.2 - ((age - 0.25) / 0.15) * 0.2 : 1;
      drawArt(ui, 'tor', W / 2, H * 0.06, 92, { scale: pop, alpha: Math.min(1, this.torT / 0.35) });
      // Borstentiere goal: Bonny jumps for joy next to the burst
      if (this.torBoar) drawArt(ui, 'bonny_jubel', W / 2 - 118, H * 0.1 - Math.abs(Math.sin(age * 9)) * 6, 74, { scale: Math.min(1, pop), alpha: Math.min(1, this.torT / 0.35) });
    }

    if (!isTop) return;
    if (input.touch.enabled) {
      input.touch.draw(ui, W, H);
    } else if (this.match.humans.length === 1 && this.match.state !== 'final') {
      const id = this.match.humans[0].controller;
      const pairs = [
        [input.moveLabel(id), 'LAUFEN'],
        [input.actionLabel('shoot', id), 'SCHUSS'],
        [input.actionLabel('pass', id), 'PASS'],
        [input.actionLabel('check', id), 'CHECK'],
      ];
      if (W >= 360) pairs.push([input.actionLabel('sprint', id), 'SPRINT'], [input.actionLabel('switch', id), 'WECHSEL']);
      if (W >= 430) pairs.push([input.actionLabel('brake', id), 'STOPP']);
      // Fades out once you've played a while; comes back during stoppages.
      const a = Math.max(0, Math.min(1, 1 - ((this.playT ?? 0) - 25) / 2));
      const show = this.match.state !== 'play' ? 1 : a;
      if (show > 0.02) { ui.save(); ui.globalAlpha = show; hintBar(ui, W, H, pairs); ui.restore(); }
    }
  }

  drawReplay() {
    const { display, world } = this.app;
    display.setZoom(fixedZoom(CLOSE_ZOOM));
    world.cheer = false;
    const ctx = display.wctx;
    const ents = [...this.replay.entities, ...this.fx.entities(), this.ballGhost()];
    world.draw(ctx, { x: 0, y: 0, w: display.worldWidth, h: display.worldHeight }, this.replayCam, ents);
    const ui = display.uctx, W = display.width, H = display.height;
    // TV look: letterbox bars, a blinking red dot, a progress bar
    ui.fillStyle = PAL.ink;
    ui.fillRect(0, 0, W, 14);
    ui.fillRect(0, H - 14, W, 14);
    if (Math.floor(performance.now() / 400) % 2 === 0) { ui.fillStyle = PAL.red; ui.fillRect(6, 4, 5, 5); }
    drawText(ui, 'WIEDERHOLUNG', 14, 4, { color: PAL.white, big: true });
    const m = this.match;
    const a = TEAMS[m.sides.home.team].name, b = TEAMS[m.sides.away.team].name;
    drawText(ui, `${a} ${m.score.home} - ${m.score.away} ${b}`, W - 30, 5, { color: PAL.cloud, align: 'right' });
    ui.fillStyle = PAL.slate;
    ui.fillRect(6, H - 9, W - 12, 2);
    ui.fillStyle = PAL.yellow;
    ui.fillRect(6, H - 9, Math.round((W - 12) * Math.min(1, this.replay.progress)), 2);
    drawText(ui, `${this.app.input.confirmLabel()}: ÜBERSPRINGEN`, W - 6, H - 7, { color: PAL.mist, align: 'right' });
    if (this.notice) drawText(ui, this.notice.text, 6, H - 7, { color: PAL.white });
  }

  /**
   * The scoreboard: the score large in the middle, each team with its jersey colour, the clock beside it. The own
   * team carries "DU" and an arrow to the goal it shoots at (the ends change at half time). Under it, on a dark
   * strip each, what is going on (power play, face-off, why play stopped); under a pause only the board itself.
   */
  drawScoreboard(ctx, W, lines = true) {
    const m = this.match, ref = m.ref;
    if (this.mode === 'practice') {
      const text = `TRAINING   TORE ${m.score.home}   SCHÜSSE ${m.shots.home}`;
      const w = textWidth(text) + 12, x = Math.round(W / 2 - w / 2);
      panel(ctx, x, 2, w, 11, { fill: PAL.ink, border: PAL.slate, alpha: 0.85 });
      drawText(ctx, text, W / 2, 5, { color: PAL.white, align: 'center' });
    } else {
      const a = TEAMS[m.sides.home.team], b = TEAMS[m.sides.away.team];
      const score = `${m.score.home}:${m.score.away}`, sw = textWidth(score, 2, true);
      const clock = ref ? [ref.periodLabel, ref.clockText] : null, cw = clock ? Math.max(textWidth(clock[0]), textWidth(clock[1], 1, true)) + 8 : 0;
      const side = Math.min(Math.max(textWidth(a.name), textWidth(b.name)) + 10, Math.floor((W - sw - cw - 40) / 2));
      const w = side * 2 + sw + 16 + cw, x = Math.round(W / 2 - (side * 2 + sw + 16) / 2), mid = x + side + 8 + sw / 2;
      panel(ctx, x - 2, 2, w + 4, 20, { fill: PAL.ink, border: PAL.slate, alpha: 0.9 });
      drawText(ctx, score, mid, 5, { color: PAL.white, scale: 2, align: 'center', big: true });
      const own = this.ownSide;
      const team = (t, key, right) => {
        const name = fitText(t.name, side - 10), nw = textWidth(name), nx = right ? mid + sw / 2 + 8 + 8 : mid - sw / 2 - 8 - nw;
        ctx.fillStyle = PAL.ink; ctx.fillRect(nx - 8, 5, 6, 6); ctx.fillStyle = t.main; ctx.fillRect(nx - 7, 6, 4, 4); // the jersey colour
        drawText(ctx, name, nx, 5, { color: PAL.white });
        // who plays here, and towards which goal
        const dir = m.sides[key].attack > 0 ? '>' : '<';
        if (own === key) drawText(ctx, m.sides[key].attack > 0 ? `DU ${dir}` : `${dir} DU`, nx, 13, { color: PAL.yellow });
        else if (own === null) { const hs = m.humans.filter((h) => h.side === key); hs.forEach((h, i) => drawText(ctx, m.sides[key].attack > 0 ? `${h.tag} ${dir}` : `${dir} ${h.tag}`, nx + i * 24, 13, { color: h.color })); }
      };
      team(a, 'home', false); team(b, 'away', true);
      if (clock) {
        const cx = x + side * 2 + sw + 16 + cw / 2;
        drawText(ctx, clock[0], cx, 4, { color: PAL.mist, align: 'center' });
        drawText(ctx, clock[1], cx, 11, { color: PAL.white, align: 'center', big: true });
      }
    }
    if (!lines) return;
    const out = [];
    if (ref && ref.phase !== 'final') {
      for (const side of ['home', 'away']) {
        const pens = ref.penaltiesOf(side);
        if (!pens.length) continue;
        const other = side === 'home' ? 'away' : 'home';
        out.push({ text: `ÜBERZAHL ${TEAMS[m.sides[other].team].name} ${fmt(Math.min(...pens.map((p) => p.t)))}`, color: PAL.yellow });
      }
      if (ref.pending) out.push({ text: 'STRAFE ANGEZEIGT', color: PAL.orange });
      if (ref.so) {
        const mark = (log) => log.map((g) => (g ? 'O' : 'X')).join(' ') || '-';
        out.push({ text: `${TEAMS[m.sides.home.team].name} ${mark(ref.so.log.home)}  |  ${TEAMS[m.sides.away.team].name} ${mark(ref.so.log.away)}`, color: PAL.white });
      }
    }
    if (m.state === 'faceoff' && !ref?.attempt) {
      const humanCenter = m.draw && Object.values(m.draw.centers).some((c) => c?.human);
      const key = this.app.input.actionLabel('shoot', m.humans[0]?.controller);
      out.push({ text: humanCenter ? `BULLY - ${key ?? 'SCHUSS'} BEIM EINWURF DRÜCKEN` : 'BULLY', color: PAL.yellow });
    }
    if (this.notice) out.push({ text: this.notice.text, color: PAL.white });
    const top = this.mode === 'practice' ? 16 : 25;
    out.forEach((l, i) => {
      const text = fitText(l.text, W - 16), tw = textWidth(text) + 10, y = top + i * 10;
      panel(ctx, Math.round(W / 2 - tw / 2), y - 2, tw, 9, { fill: PAL.ink, border: null, alpha: 0.75 });
      drawText(ctx, text, W / 2, y, { color: l.color, align: 'center' });
    });
  }

  drawBanner(ctx, W, H) {
    const b = this.banner;
    if (!b) return;
    if (b.small) {
      drawTextOutlined(ctx, b.text, W / 2, 48, { color: PAL.white, scale: 2, align: 'center', big: true });
      return;
    }
    const scale = b.small2 ? 2 : 3;
    const y = Math.round(H * 0.3);
    const th = scale * 7;
    const h = th + (b.sub ? 22 : 14) + (b.final ? 10 : 0) + (b.sub2 ? 10 : 0);
    const sub = b.sub ? fitText(b.sub, W - 40, 1, true) : null;
    const bw = Math.min(W - 16, Math.max(textWidth(b.text, scale, true), textWidth(sub ?? '', 1, true)) + 40);
    panel(ctx, W / 2 - bw / 2, y - 7, bw, h, { fill: PAL.ink, border: PAL.pink, alpha: 0.85 });
    drawTextOutlined(ctx, b.text, W / 2, y, { color: PAL.yellow, scale, align: 'center', shadow: PAL.redDark, big: true });
    if (sub) drawText(ctx, sub, W / 2, y + th + 5, { color: PAL.white, align: 'center', big: true });
    const more = b.sub2 ? 10 : 0; // the club's motto after a win of its own, on a line of its own
    if (b.sub2) drawText(ctx, fitText(b.sub2, bw - 12, 1, true), W / 2, y + th + 15, { color: PAL.pink, align: 'center', big: true });
    if (b.final) {
      const { input } = this.app, touch = input.pointers.touchSeen && input.lastKind === 'touch';
      const was = this.onFinish ? `${input.confirmLabel()}: WEITER` : touch ? 'TIPPEN: ZUM MENÜ' : `${input.confirmLabel()}: NOCHMAL   ${input.backLabel()}: MENÜ`;
      drawText(ctx, was, W / 2, y + th + 15 + more, { color: PAL.yellow, align: 'center' });
      this.drawStats(ctx, W, y + h + 2);
      if (this.mode !== 'practice') this.drawStars(ctx, W, y + h + 2 + 12 + 5 * 8 + 3);
    }
  }
}
