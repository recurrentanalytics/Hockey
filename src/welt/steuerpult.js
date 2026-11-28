// A gamepad in the world view, at any moment: through the approach, on the title, driving through the quarter.
// (In a match the game reads the pad itself: src/input/manager.js.) Made for the club's 8BitDo SN30 Pro, by cable
// or Bluetooth, in any of its modes; any other pad the browser knows works the same way. The layouts are the
// game's own (src/input/pads.js), so a button means the same thing in the world and on the court.
//
//   left stick, d-pad    drive (the stick also slowly: how far it is pushed is how fast the figure goes)
//   right stick          left and right turn the camera; up and down run along its rail: up nearer and, at the near end,
//                        on into looking up at the houses and the sky; down farther, out to a view over the whole city
//   A (the confirm button of the pad's lettering), START    go: skip the approach, choose on the title, start the match on the court
//   SELECT               leave the court
import { identify, LAYOUTS, hatValue } from '../input/pads.js';

/** Dead zone of the sticks; degrees a second the camera turns at a full right stick; the slowest drive. (How fast it zooms and looks up: FAHRT in spieler.js.) */
export const PULT = { tot: 0.22, drehen: 115, langsamstes: 0.35 };

const knopf = (gp, b) => (b?.startsWith('b:') ? (gp.buttons[+b.slice(2)]?.value ?? (gp.buttons[+b.slice(2)]?.pressed ? 1 : 0)) > 0.5 : false);
/** A stick as [x, y] with a round dead zone, length 0 … 1; y up is positive (pads report down as positive). */
export function stick(x = 0, y = 0, tot = PULT.tot) {
  const l = Math.hypot(x, y);
  if (!(l > tot)) return [0, 0];
  const k = Math.min(1, (l - tot) / (1 - tot)) / l;
  return [x * k, -y * k];
}

/**
 * What a pad says right now, the same shape for every layout:
 * { fahren: [x, y] (to the right, into the picture; length ≤ 1), kamera: [x, y], ok, zurueck, start, select,
 *   irgendein (any button down), name }.
 */
export function lies(gp) {
  const art = identify(gp), L = LAYOUTS[art.layout] ?? LAYOUTS.raw, a = gp.axes ?? [];
  // the d-pad: buttons on a standard pad, one hat axis (or two axes) on a raw one; the stick's own axes are read below
  const richtung = (liste) => liste.some((b) => (b.startsWith('b:') ? knopf(gp, b) : b.startsWith('h:') ? hatValue(a, b) === 1 : false));
  const kreuz = [(richtung(L.right) ? 1 : 0) - (richtung(L.left) ? 1 : 0), (richtung(L.up) ? 1 : 0) - (richtung(L.down) ? 1 : 0)], kl = Math.hypot(kreuz[0], kreuz[1]);
  const links = stick(a[0], a[1]);
  // the right stick: axes 2 and 3 on a standard pad; a raw 8BitDo reports its second stick on axes 2 and 5
  const rechts = art.layout === 'dinput8bitdo' ? stick(a[2], a[5] ?? a[3]) : stick(a[2], a[3]);
  const nintendo = art.style === 'nintendo';
  return {
    fahren: kl ? [kreuz[0] / kl, kreuz[1] / kl] : links, kamera: rechts,
    ok: knopf(gp, nintendo ? L.east : L.south), zurueck: knopf(gp, nintendo ? L.south : L.east), start: knopf(gp, L.start), select: knopf(gp, L.select),
    irgendein: (gp.buttons ?? []).some((b) => b?.pressed || (b?.value ?? 0) > 0.5),
    name: art.family === '8bitdo' ? '8BitDo' : art.family === 'nintendo' ? 'Switch-Controller' : art.family === 'xbox' ? 'Xbox-Controller' : art.family === 'playstation' ? 'PlayStation-Controller' : 'Controller',
    okName: nintendo ? 'A' : art.style === 'playstation' ? 'Kreuz' : 'A',
  };
}

/** The pad to listen to: the one that is doing something, otherwise the first that is there. */
export function waehle(pads) {
  const da = [...(pads ?? [])].filter((p) => p && p.connected !== false);
  return da.find((p) => { const s = lies(p); return s.irgendein || s.fahren[0] || s.fahren[1] || s.kamera[0] || s.kamera[1]; }) ?? da[0] ?? null;
}

/**
 * Listen to the pads for as long as the page lives. `bei` gets, once per display frame while a pad is there:
 * bei(stand, flanken) with `stand` as from `lies` and `flanken` the buttons that went down just now
 * ({ ok, zurueck, start, select, irgendein, links, rechts }: the last two are the stick or d-pad flicked sideways).
 * Returns { get da() }.
 */
export function hoere(bei, { pads = () => navigator.getGamepads?.() ?? [], naechstes = (f) => requestAnimationFrame(f) } = {}) {
  let vorher = null, da = false;
  const runde = () => {
    let gp = null;
    try { gp = waehle(pads()); } catch { gp = null; }
    da = !!gp;
    if (gp) {
      const s = lies(gp), v = vorher ?? { fahren: [0, 0] };
      const flanke = (k) => s[k] && !v[k];
      bei(s, { ok: flanke('ok'), zurueck: flanke('zurueck'), start: flanke('start'), select: flanke('select'), irgendein: flanke('irgendein'),
        links: s.fahren[0] < -0.6 && !(v.fahren[0] < -0.6), rechts: s.fahren[0] > 0.6 && !(v.fahren[0] > 0.6) });
      vorher = s;
    } else vorher = null;
    naechstes(runde);
  };
  naechstes(runde);
  return { get da() { return da; } };
}
