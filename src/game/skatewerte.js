// The skating values of the hall and of the real Boni court, without anything else (src/config.js picks one as SKATE).
// This module imports nothing and does not read globalThis.BONI_3D, so the world (src/welt/spieler.js) can load it
// before the game knows where it plays: importing config.js that early would fix RINK, GOAL and SKATE to the hall.
//
// Skating feel. grip: how fast sideways drift dies when steering (no "soap"); brakeDrag: how fast
// a skater stops without input. On the small real court everything runs ~25 % slower so the
// game stays wild but readable.
export const ARENA_SKATE = {
  radius: 0.4,
  accel: 15,
  maxSpeed: 7.5,
  sprintSpeed: 9.5,
  glideDrag: 0.5,
  brakeDrag: 3.2,
  grip: 4.5,
  boardBounce: 0.25,
  // the edges (src/game/skaten.js, docs/hockey/PLAN.md, Stufe B): above kanteAb m/s (fully from kanteAb + kanteBreite)
  // the way turns at most kurveLangsam … kurveSchnell rad/s (at rest … at top speed: slow is tight, fast is wide),
  // a turn costs kurvenVerlust of the speed per radian; crossovers push uebersetzen m/s² in a held turn; the hockey
  // stop brakes stopp m/s² (stick against the way or the brake button) down to stoppBis m/s
  kanteAb: 1.5, kanteBreite: 2, kurveLangsam: 4.2, kurveSchnell: 1.7, kurvenVerlust: 0.05, uebersetzen: 2.5, stopp: 22, stoppBis: 0.8,
  // the body (Stufe H): holding the brake after the stop keeps the body facing where it faces; skating backwards then
  // reaches rueckTempo of top speed (sideways halfway between), pushing off at rueckAntritt of the forward push
  rueckTempo: 0.6, rueckAntritt: 0.6,
};
// the old rolling-out (glideDrag 0.5, brakeDrag 3.2) was the only brake; with a real stop the wheels roll on longer
ARENA_SKATE.glideDrag = 0.4; ARENA_SKATE.brakeDrag = 1.2;
/** The real court's values, whatever page loaded (the figure in the world skates with them too). */
export const BONI_SKATE = { ...ARENA_SKATE, accel: 13, maxSpeed: 5.7, sprintSpeed: 7.2, glideDrag: 0.6, brakeDrag: 1.6, grip: 7.5, boardBounce: 0.2,
  kanteAb: 1.2, kanteBreite: 1.8, kurveLangsam: 4.8, kurveSchnell: 2.4, stopp: 20, uebersetzen: 2 };
