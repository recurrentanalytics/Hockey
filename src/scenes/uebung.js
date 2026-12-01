// Übungen (docs/hockey/PLAN.md, Stufe E): die Liste mit Sternen und Bestwerten (UebungenScene, im Menü MEHR → ÜBUNGEN)
// und die Szene einer Übung (UebungScene): das Spiel ohne Gegner (RinkScene, Modus 'uebung'), dazu Hütchen, Ziele,
// Passtore und Linien auf dem Platz, Zeit, Fortschritt und am Ende die Sterne. Die Logik steht in src/game/uebung.js.
import { PAL } from '../engine/palette.js';
import { drawText, textWidth } from '../engine/font.js';
import { panel } from '../engine/draw.js';
import { GOAL, RINK } from '../config.js';
import { MenuScene } from './menuScene.js';
import { RinkScene } from './rink.js';
import { project } from '../world/projection.js';
import { UEBUNGEN, starteUebung } from '../game/uebung.js';
import { SKILL } from '../game/goalie.js';
import * as speicher from '../engine/storage.js';

const SCHLUESSEL = 'uebungen';
/** Best results on this device: { [id]: { best (s), sterne } }. */
export const bestwerte = () => speicher.load(SCHLUESSEL, {}) ?? {};
/** A drill is open when it is the first, or the one before has at least one star. */
export const offen = (i, b = bestwerte()) => i === 0 || (b[UEBUNGEN[i - 1].id]?.sterne ?? 0) > 0;
/** Keep a result if it is better (more stars, or the same stars faster). Returns true when it is a new best. */
export function merke(id, ergebnis, sterne) {
  const b = bestwerte(), alt = b[id];
  if (alt && (alt.sterne > sterne || (alt.sterne === sterne && alt.best <= ergebnis))) return false;
  b[id] = { best: ergebnis, sterne };
  speicher.save(SCHLUESSEL, b);
  return true;
}
const stern = (n) => '*'.repeat(n) + '-'.repeat(3 - n);

export class UebungenScene extends MenuScene {
  constructor(app) {
    super(app, { title: 'ÜBUNGEN', subtitle: 'STERNE SAMMELN, BESTZEITEN SCHLAGEN', items: [], top: 52, width: 250 });
    this.rebuild();
  }
  resume() { this.rebuild(); }
  rebuild() {
    const b = bestwerte();
    this.menu.items = [
      ...UEBUNGEN.map((u, i) => ({
        label: offen(i, b) ? u.titel : `${u.titel} (ZU)`,
        value: () => (offen(i, b) ? `${stern(b[u.id]?.sterne ?? 0)}${b[u.id] ? ` ${b[u.id].best.toFixed(1)}S` : ''}` : ''),
        onSelect: () => { if (offen(i, b)) this.app.push(new UebungScene(this.app, { def: u })); else this.app.audio.play('back'); },
      })),
      { label: 'ZURÜCK', onSelect: () => this.app.pop() },
    ];
  }
  drawExtra(ctx, W, H) {
    const u = UEBUNGEN[this.menu.index];
    if (u) drawText(ctx, u.ziel.toUpperCase(), W / 2, H - 30, { color: PAL.mist, align: 'center' });
  }
}

export class UebungScene extends RinkScene {
  constructor(app, { def, humans = [{ controller: 'any', side: 'home' }], onFinish = null }) {
    super(app, { title: def.titel, mode: 'uebung', humans });
    this.def = def; this.amEnde = onFinish;
    this.aufstellen();
  }
  /** The drill from the start: the player on its spot (with the puck where it needs one), no goalies unless asked for. */
  aufstellen() {
    const m = this.match, ich = m.humans[0].skater, p = m.puck;
    m.goalies = this.def.torwart ? m.goalies.filter((g) => g.sideKey === 'away') : [];
    for (const g of m.goalies) g.skill = SKILL[this.def.torwart === true ? 'easy' : this.def.torwart]; // (a drill's goalie: kind, a level of its own)
    m.state = 'play'; m.timer = 0; m.draw = null;
    this.lauf = starteUebung(this.def, { spieler: ich, puck: p, tor: m.sides.home.attack ?? 1 });
    const [x, y] = this.lauf.aufbau.start;
    ich.pos.x = x * (m.sides.home.attack ?? 1); ich.pos.y = y; ich.vel.x = 0; ich.vel.y = 0; ich.dir = (m.sides.home.attack ?? 1) > 0 ? 0 : Math.PI;
    if (this.lauf.aufbau.mitPuck) { p.carrier = ich; ich.hasPuck = true; p.pos.x = ich.pos.x; p.pos.y = ich.pos.y; p.vel.x = 0; p.vel.y = 0; p.z = 0; p.vz = 0; }
    else { p.carrier = null; ich.hasPuck = false; p.pos.x = 0; p.pos.y = RINK_AUS; p.vel.x = 0; p.vel.y = 0; }
    this.neu = false; this.fertigT = 0;
  }
  /** „Neu starten“ in the pause menu: the drill from the start (not a plain match). */
  restart() { const i = this.app.scenes.indexOf(this); if (i >= 0) this.app.scenes.splice(i + 1); this.aufstellen(); }
  update(dt) {
    const echt = this.slowT > 0 ? dt * 0.35 : dt; // (the clock runs with the game, also in the slow motion after a goal)
    super.update(dt);
    if (this.app.top !== this) return;
    const m = this.match, z = this.lauf.zustand();
    if (z.phase === 'bereit' || z.phase === 'laeuft') {
      this.lauf.takt(echt, { events: m.events });
      // after a goal in a drill: no face-off, the puck back at once (ecken: the next corner from the spot)
      if (m.state === 'goal' && this.lauf.zustand().phase === 'laeuft') {
        const ich = m.humans[0].skater, p = m.puck, [x] = this.lauf.aufbau.start;
        m.state = 'play'; m.timer = 0;
        if (this.def.art === 'ecken') { ich.pos.x = x * (m.sides.home.attack ?? 1); ich.pos.y = 0; ich.vel.x = 0; ich.vel.y = 0; p.carrier = ich; ich.hasPuck = true; p.pos.x = ich.pos.x; p.pos.y = 0; p.vel.x = p.vel.y = 0; p.z = 0; p.vz = 0; }
      }
      const nach = this.lauf.zustand();
      if (nach.phase === 'fertig' || nach.phase === 'abgebrochen') {
        if (m.state === 'goal') { m.state = 'play'; m.timer = 0; this.replayAt = null; } // (the last goal: no face-off, no replay over the result)
        this.neu = nach.phase === 'fertig' && merke(this.def.id, Math.round((nach.ergebnis + nach.fehler * 2) * 100) / 100, nach.sterne); // (the best counts with its penalty seconds)
        this.app.audio.play(nach.sterne >= 2 ? 'horn' : 'confirm');
        this.amEnde?.(nach);
      }
    } else {
      // finished: confirm tries again, back returns to the list
      this.fertigT += dt;
      const { input } = this.app;
      if (this.fertigT > 0.6 && input.menu.confirm) this.aufstellen();
      else if (this.fertigT > 0.6 && (input.menu.back || input.taps.length > 0)) this.app.pop();
    }
  }
  effects() {
    const out = super.effects();
    const t = performance.now() / 1000;
    for (const d of this.lauf.dinge()) {
      if (d.art === 'huetchen') out.push(kegel(d.x * d.tor, d.y, d.aktiv, t));
      else if (d.art === 'tor') { out.push(kegel(d.x * d.tor, d.y - d.breite / 2, d.aktiv, t)); out.push(kegel(d.x * d.tor, d.y + d.breite / 2, d.aktiv, t)); }
      else if (d.art === 'linie') out.push(linie(d.x * d.tor, d.aktiv || d.start || d.ziel, this.match));
      else if (d.art === 'ziel' && d.aktiv) out.push(ziel(d.tor, d.y, d.hoch, t));
    }
    return out;
  }
  drawScoreboard(ctx, W) {
    const z = this.lauf.zustand();
    const kopf = `${this.def.titel}   ${z.zeit.toFixed(1)} S   ${z.fortschritt[0]}/${z.fortschritt[1]}${z.fehler ? `   FEHLER ${z.fehler}` : ''}`;
    const w = textWidth(kopf) + 12, x = Math.round(W / 2 - w / 2);
    panel(ctx, x, 2, w, 11, { fill: PAL.ink, border: PAL.slate, alpha: 0.85 });
    drawText(ctx, kopf, W / 2, 5, { color: PAL.white, align: 'center' });
    const zeile = z.phase === 'bereit' ? `LOS GEHT'S AB DER LINIE: ${z.text}` : z.phase === 'fertig' ? `GESCHAFFT IN ${z.ergebnis.toFixed(1)} S${z.fehler ? ` (+${z.fehler * 2} S)` : ''}   ${stern(z.sterne)}${this.neu ? '   BESTWERT!' : ''}` : z.phase === 'abgebrochen' ? 'ZU LANG - NOCH EINMAL?' : z.text;
    drawText(ctx, zeile.toUpperCase(), W / 2, 16, { color: z.phase === 'fertig' ? PAL.yellow : PAL.mist, align: 'center', shadow: PAL.ink });
    if (z.phase === 'fertig' || z.phase === 'abgebrochen') drawText(ctx, `${this.app.input.confirmLabel()} NOCHMAL   ${this.app.input.backLabel()} ZUR LISTE`, W / 2, 27, { color: PAL.white, align: 'center', shadow: PAL.ink });
  }
}

const RINK_AUS = 0; // (no puck in the drill: it lies still in the middle)

/** A cone on the court (a small orange triangle; the next one to pass glows). */
function kegel(x, y, aktiv, t) {
  return { sortY: y, draw: (ctx, ox, oy) => {
    const p = project(x, y, 0), cx = Math.round(p.x + ox), cy = Math.round(p.y + oy), h = aktiv ? 9 + Math.round(Math.sin(t * 6)) : 8;
    ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.moveTo(cx - 4, cy + 1); ctx.lineTo(cx + 4, cy + 1); ctx.lineTo(cx, cy - h - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = aktiv ? PAL.yellow : PAL.orange; ctx.beginPath(); ctx.moveTo(cx - 3, cy); ctx.lineTo(cx + 3, cy); ctx.lineTo(cx, cy - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.white; ctx.fillRect(cx - 1, cy - Math.round(h * 0.55), 3, 1);
  } };
}
/** A line across the court at x. */
function linie(x, hell, m) {
  return { sortY: -1e5, draw: (ctx, ox, oy) => {
    const w = 8.5, a = project(x, -w, 0), b = project(x, w, 0);
    ctx.strokeStyle = hell ? PAL.yellow : PAL.white; ctx.globalAlpha = hell ? 0.85 : 0.5; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(a.x + ox, a.y + oy); ctx.lineTo(b.x + ox, b.y + oy); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    void m;
  } };
}
/** The corner to hit, glowing in the goal mouth (near or far post, low or high). */
function ziel(tor, seite, hoch, t) {
  return { sortY: seite, draw: (ctx, ox, oy) => {
    const x = tor * RINK.goalLineX, y = seite * GOAL.width * 0.3, z = hoch ? GOAL.height * 0.75 : GOAL.height * 0.2;
    const p = project(x, y, z), r = 4 + Math.round(Math.abs(Math.sin(t * 5)) * 2);
    ctx.strokeStyle = PAL.yellow; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, r, 0, Math.PI * 2); ctx.stroke();
  } };
}
