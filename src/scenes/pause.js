import { PAL } from '../engine/palette.js';
import { dim } from '../engine/draw.js';
import { Menu } from '../ui/menu.js';
import { header, hintBar } from '../ui/hud.js';
import { SettingsScene } from './settingsScene.js';
import { ControlsScene } from './controls.js';
import { TEAMS } from '../config.js';
import { drawText } from '../engine/font.js';

export class PauseScene {
  constructor(app, under) {
    this.app = app;
    this.under = under;
    this.transparent = true;
    this.menuPad = true;
    const m = under.match;
    const ref = m?.ref;
    // leaving the match and starting it again ask once more: the row must be pressed twice, and moving away takes the question back
    this.sure = null;
    const twice = (key, label, color, run) => ({
      label, color, key,
      value: () => (this.sure === key ? 'NOCHMAL DRÜCKEN' : ''),
      onSelect: () => { if (this.sure !== key) { this.sure = key; return; } this.sure = null; run(); },
    });
    const isMenu = (s) => s.isTournament || s.isMainMenu, hasMenu = app.scenes.some(isMenu);
    const items = [{ label: 'WEITER', onSelect: () => app.pop() }];
    // One time-out item per side with a human player. It is taken at the next stoppage.
    for (const side of [...new Set((m?.humans ?? []).map((h) => h.side))]) {
      if (!ref?.r.timeouts) break;
      const team = TEAMS[m.sides[side].team].name;
      items.push({
        label: `AUSZEIT ${team}`,
        value: () => (ref.timeoutRequest[side] ? 'BEANTRAGT' : `NOCH ${ref.timeoutsLeft[side]}`),
        disabled: () => !ref.timeoutAllowed(side) || ref.timeoutRequest[side],
        onSelect: () => { ref.requestTimeout(side); app.toasts.push('AUSZEIT BEI DER NÄCHSTEN UNTERBRECHUNG'); app.pop(); },
      });
    }
    items.push(
      ...(under.restart && !under.onFinish ? [twice('neu', 'NEU STARTEN', null, () => { app.audio.stopSong(); under.restart(); })] : []), // (not in a tournament: its matches count)
      { label: 'STEUERUNG', value: () => '>', onSelect: () => app.push(new ControlsScene(app)) },
      { label: 'EINSTELLUNGEN', value: () => '>', onSelect: () => app.push(new SettingsScene(app)) },
      // a match without a menu under it (the world's challenge at the court) ends back in the world
      twice('menue', hasMenu ? 'ZUM MENÜ' : 'SPIEL BEENDEN', PAL.red, () => {
        app.audio.stopSong();
        if (hasMenu) app.popTo(isMenu); else if (globalThis.BONI_3D?.zurWelt) globalThis.BONI_3D.zurWelt(); else app.pop();
      }),
    );
    this.menu = new Menu(items, { width: 190, top: 74 });
  }

  update() {
    const { input } = this.app;
    const row = this.menu.index;
    this.menu.update(this.app);
    if (this.app.top !== this) return; // a row has acted (START on "WEITER" is confirm and pause at once: one step back, not two)
    if (this.menu.index !== row) this.sure = null;
    const resume = input.menu.back || input.controller('any').pressed.pause;
    if (resume) this.app.pop();
  }

  draw() {
    const { display, input } = this.app;
    const ctx = display.uctx;
    dim(ctx, display.width, display.height, 0.6);
    ctx.save(); ctx.translate(0, 12); header(ctx, display.width, 'PAUSE'); ctx.restore(); // under the scoreboard, which stays
    this.menu.draw(ctx, display.width);
    const m = this.under.match;
    if (m?.ref) {
      const energy = (side) => {
        const team = m.roster.filter((s) => s.sideKey === side);
        return Math.round(100 * (1 - team.reduce((a, s) => a + (s.fatigue ?? 0), 0) / team.length));
      };
      const text = `AUSDAUER  ${TEAMS[m.sides.home.team].name} ${energy('home')}%   ${TEAMS[m.sides.away.team].name} ${energy('away')}%`;
      drawText(ctx, text, display.width / 2, 74 + this.menu.items.length * 11 + 8, { color: PAL.cloud, align: 'center', shadow: PAL.ink });
    }
    hintBar(ctx, display.width, display.height, [[input.confirmLabel(), 'AUSWÄHLEN'], [input.backLabel(), 'WEITER']]);
  }
}
