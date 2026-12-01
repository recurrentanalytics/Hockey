// The game menu: everything a match needs on one short page, the rest one step further ("MEHR").
// The hall version reaches it from the title, the world view (welt.html) opens it on the court before a match.
import { PAL } from '../engine/palette.js';
import { drawText, textWidth } from '../engine/font.js';
import { panel } from '../engine/draw.js';
import { choice, avoidSameTeam } from '../ui/menu.js';
import { settings, saveSettings, OPTIONS, stepOpponent } from '../settings.js';
import { TEAMS } from '../config.js';
import { periodLabel } from '../game/rules.js';
import { MenuScene } from './menuScene.js';
import { TwoPlayerScene } from './twoPlayer.js';
import { SettingsScene } from './settingsScene.js';
import { RinkScene, vorbacken } from './rink.js';
import { TournamentScene } from './tournamentScene.js';
import { FIXED } from '../world/projection.js';
import { UebungenScene } from './uebung.js';

/** The opponent row: steps through the teams and skips the own one. */
function opponent() {
  const step = (d) => { settings.awayTeam = stepOpponent(OPTIONS.awayTeam, settings.homeTeam, settings.awayTeam, d); saveSettings(); };
  return { label: 'GEGNER', value: () => TEAMS[settings.awayTeam]?.name ?? '', onLeft: () => step(-1), onRight: () => step(1), onSelect: () => step(1), isChoice: true };
}

export class MainMenuScene extends MenuScene {
  /** onBack: where "back" leads from here (the world view: off the court); without it, back to the title. */
  constructor(app, { onBack = null } = {}) {
    super(app, {
      title: 'TAUWETTER',
      subtitle: FIXED ? 'SPIEL AUF DEM BONI' : 'SPIELMENÜ',
      top: 64,
      width: 216,
      items: [
        { label: 'LOS GEHTS', color: PAL.yellow, onSelect: () => this.start() }, // first and under the cursor: one press starts
        opponent(),
        choice('SPIELER', 'players'),
        { ...choice('SPIELZEIT', 'periodLength'), value: () => periodLabel(settings.ruleset, settings.periodLength) },
        choice('STUFE', 'difficulty'),
        { label: 'MEHR', value: () => '>', onSelect: () => app.push(new MoreMenuScene(app)) },
        ...(onBack ? [{ label: 'ZURÜCK INS VIERTEL', onSelect: () => onBack() }] : []), // the world view: the way off the court, for mouse and finger too
      ],
    });
    this.isMainMenu = true;
    this.onBack = onBack;
    if (settings.awayTeam === settings.homeTeam) { settings.awayTeam = stepOpponent(OPTIONS.awayTeam, settings.homeTeam, settings.awayTeam); saveSettings(); }
  }

  update(...args) {
    const r = super.update(...args);
    // the figures of the match LOS GEHTS starts, baked while the menu is open (rink.js, vorbacken): no long frame at the
    // first face-off; again when another opponent is chosen
    const k = `${settings.homeTeam}|${settings.awayTeam}`;
    if (settings.players === 'one' && k !== this.vorgebacken) { this.vorgebacken = k; vorbacken({ mode: 'ai', humans: [{ controller: 'any', side: 'home' }] }); }
    return r;
  }

  start() {
    const { app } = this;
    if (settings.players === 'one') {
      app.push(new RinkScene(app, { title: FIXED ? 'AUF DEM BONI' : 'GEGEN KI', mode: 'ai', humans: [{ controller: 'any', side: 'home' }] }));
      return;
    }
    settings.twoPlayerMode = settings.players;
    saveSettings();
    app.push(new TwoPlayerScene(app));
  }

  back() {
    if (!this.onBack) return super.back();
    this.app.audio.play('back');
    this.onBack();
  }

  resume() {
    this.menu.index = 0; // after a match the cursor is on "LOS GEHTS" again: once more with one press
  }

  drawExtra(ctx, W) {
    const n = FIXED ? 3 : 4;
    const note = `${TEAMS[settings.homeTeam]?.name ?? ''} GEGEN ${TEAMS[settings.awayTeam]?.name ?? ''} - ${n} GEGEN ${n} MIT TORHÜTERN`;
    const nw = textWidth(note) + 10, y = this.menu.top + this.menu.items.length * 11 + 8;
    panel(ctx, Math.round(W / 2 - nw / 2), y - 3, nw, 11, { fill: PAL.ink, border: null, alpha: 0.7 });
    drawText(ctx, note, W / 2, y, { color: PAL.cloud, align: 'center' });
  }
}

/** What is chosen less often: the own team, the rulebook, the ball, the other kinds of play, the device. */
export class MoreMenuScene extends MenuScene {
  constructor(app) {
    super(app, {
      title: 'MEHR',
      top: 56,
      width: 216,
      items: [
        choice('DEIN TEAM', 'homeTeam', () => avoidSameTeam('awayTeam')),
        choice('REGELN', 'ruleset'),
        choice('BALL ODER PUCK', 'gameBall'),
        ...(FIXED ? [] : [choice('SPIELORT', 'venue')]), // the real Boni court has no other venue
        { label: 'TURNIER', value: () => '>', onSelect: () => app.push(new TournamentScene(app)) },
        { label: 'TRAINING', value: () => '>', onSelect: () => app.push(new RinkScene(app, { title: 'TRAINING', mode: 'practice', humans: [{ controller: 'any', side: 'home' }] })) },
        { label: 'ÜBUNGEN', value: () => '>', onSelect: () => app.push(new UebungenScene(app)) }, // (drills with stars and best times: src/scenes/uebung.js)
        { label: 'EINSTELLUNGEN', value: () => '>', onSelect: () => app.push(new SettingsScene(app)) },
        { label: 'ZURÜCK', onSelect: () => app.pop() },
      ],
    });
  }
}
