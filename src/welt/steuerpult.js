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
//   R                    sprint (as in the match)          L          the camera back behind the figure
//   L, R in the iso view turn it a quarter left or right (sprint there: ZR)
//   north (Y on Xbox)    the next view: driving, isometric, overview, and round again (as V on the keys)
//   west (X on Xbox)     in the story with several children out: the next child (geschichte3.js, wechsle)
//   in the overview      the left stick moves it, the right stick turns and zooms out to the whole planet, L and R
//                        held tilt it
import { identify, LAYOUTS, hatValue, RUHE, ruheWaechter } from '../input/pads.js';

export { RUHE }; // the rest of a pad's axes is the game's own business now (src/input/pads.js): the match reads pads the same way

/** Dead zone of the sticks; degrees a second the camera turns at a full right stick; the slowest drive. (How fast it zooms and looks up: FAHRT in spieler.js.) */
export const PULT = { tot: 0.22, drehen: 115, langsamstes: 0.35 };

const knopf = (gp, b) => { if (!b?.startsWith('b:')) return false; const k = gp.buttons?.[+b.slice(2)]; return !!k && (k.pressed === true || (k.value ?? 0) > 0.5); };
/** A stick as [x, y] with a round dead zone, length 0 … 1; y up is positive (pads report down as positive). */
export function stick(x = 0, y = 0, tot = PULT.tot) {
  const l = Math.hypot(x, y);
  if (!(l > tot)) return [0, 0];
  const k = Math.min(1, (l - tot) / (1 - tot)) / l;
  return [x * k, -y * k];
}

/**
 * Which axes are the sticks, for a pad that rested at `ruhe` (its axes when first seen; null: assume a clean pad).
 * The left stick is axes 0 and 1. The right stick is where the layout says (2 and 3 on a standard pad, 2 and 5 on a
 * raw 8BitDo) if those axes rest near 0; otherwise the first two later axes that do. Returns { links, rechts } as
 * pairs of axis numbers, `rechts` null when there is none.
 */
export function stickAchsen(gp, ruhe = null) {
  const n = (gp.axes ?? []).length, still = (i) => i < n && Math.abs(ruhe?.[i] ?? 0) <= RUHE.grenze;
  const lieber = identify(gp).layout === 'dinput8bitdo' ? [2, 5] : [2, 3];
  const wahl = [...new Set([...lieber, ...Array.from({ length: Math.max(0, n - 2) }, (_, k) => k + 2)])].filter(still);
  return { links: [0, 1], rechts: wahl.length >= 2 ? (still(lieber[0]) && still(lieber[1]) ? lieber : wahl.slice(0, 2)) : null };
}

/**
 * What a pad says right now, the same shape for every layout:
 * { fahren: [x, y] (to the right, into the picture; length ≤ 1), kamera: [x, y], ok, zurueck, start, select,
 *   irgendein (any button down), name }. `ruhe`: the pad's axes when it was first seen (see RUHE).
 */
export function lies(gp, ruhe = null) {
  const art = identify(gp), L = LAYOUTS[art.layout] ?? LAYOUTS.raw, a = gp.axes ?? [];
  // the d-pad: buttons on a standard pad, one hat axis (or two axes) on a raw one; the stick's own axes are read below
  const richtung = (liste) => liste.some((b) => (b.startsWith('b:') ? knopf(gp, b) : b.startsWith('h:') ? hatValue(a, b) === 1 : false));
  const kreuz = [(richtung(L.right) ? 1 : 0) - (richtung(L.left) ? 1 : 0), (richtung(L.up) ? 1 : 0) - (richtung(L.down) ? 1 : 0)], kl = Math.hypot(kreuz[0], kreuz[1]);
  // an axis as a stick reads it: a small rest offset taken off; for the right stick, nothing from an axis that rests far from the middle
  const roh = (i) => { const r = ruhe?.[i] ?? 0; return Math.max(-1, Math.min(1, (a[i] ?? 0) - (Math.abs(r) < RUHE.versatz ? r : 0))); };
  const wert = (i) => (Math.abs(ruhe?.[i] ?? 0) > RUHE.grenze ? 0 : roh(i));
  const achsen = stickAchsen(gp, ruhe), links = stick(roh(achsen.links[0]), roh(achsen.links[1]));
  const rechts = achsen.rechts ? stick(wert(achsen.rechts[0]), wert(achsen.rechts[1]), RUHE.totRechts) : [0, 0];
  const nintendo = art.style === 'nintendo';
  return {
    fahren: kl ? [kreuz[0] / kl, kreuz[1] / kl] : links, kamera: rechts,
    ok: knopf(gp, nintendo ? L.east : L.south), zurueck: knopf(gp, nintendo ? L.south : L.east), start: knopf(gp, L.start), select: knopf(gp, L.select),
    l: knopf(gp, L.l), r: knopf(gp, L.r), zl: knopf(gp, L.zl), zr: knopf(gp, L.zr), wechsel: knopf(gp, L.north), west: knopf(gp, L.west),
    irgendein: (gp.buttons ?? []).some((b) => b?.pressed || (b?.value ?? 0) > 0.5),
    name: art.family === '8bitdo' ? '8BitDo' : art.family === 'nintendo' ? 'Switch-Controller' : art.family === 'xbox' ? 'Xbox-Controller' : art.family === 'playstation' ? 'PlayStation-Controller' : 'Controller',
    okName: nintendo ? 'A' : art.style === 'playstation' ? 'Kreuz' : 'A',
    layout: art.layout, stil: art.style, achsen,
  };
}

/** The pad to listen to: the one that is doing something, otherwise the first that is there. `ruheVon(pad)`: its rest axes, if known. */
export function waehle(pads, ruheVon = () => null) {
  const da = [...(pads ?? [])].filter((p) => p && p.connected !== false);
  return da.find((p) => { const s = lies(p, ruheVon(p)); return s.irgendein || s.fahren[0] || s.fahren[1] || s.kamera[0] || s.kamera[1]; }) ?? da[0] ?? null;
}

/**
 * Listen to the pads for as long as the page lives. `bei` gets, once per display frame while a pad is there:
 * bei(stand, flanken, roh) with `stand` as from `lies` and `flanken` the buttons that went down just now
 * ({ ok, zurueck, start, select, irgendein, links, rechts, hoch, runter }: the last four are the stick or d-pad flicked that way);
 * `roh` is { gp, ruhe }: the pad as the browser reports it and its axes at rest, for the display of ?pult.
 * Returns { da, fehler }: whether a pad is listened to, and the last fault of a round, if there was one.
 */
export function hoere(bei, { pads = () => navigator.getGamepads?.() ?? [], naechstes = (f) => requestAnimationFrame(f), lausche = typeof window !== 'undefined' ? (f) => setInterval(f, 8) : null } = {}) {
  let vorher = null, da = false;
  // the buttons are also looked at between frames, and a press seen there counts in the next round even if it is over
  // by then: at a slow frame (the start menu drew under 1 frame a second in software, 30.11.) short presses fell between
  // two rounds and were lost. `gemerkt`: per pad index, the buttons seen down since the last round.
  const gemerkt = new Map();
  const merke = () => { try { for (const p of pads() ?? []) if (p?.buttons) p.buttons.forEach((k, i) => { if (k && (k.pressed === true || (k.value ?? 0) > 0.5)) { const m = gemerkt.get(p.index) ?? new Set(); m.add(i); gemerkt.set(p.index, m); } }); } catch { /* no pads now */ } };
  if (lausche) lausche(merke);
  const mitGemerkten = (gp) => {
    const m = gemerkt.get(gp.index); gemerkt.clear();
    if (!m?.size) return gp;
    return { id: gp.id, mapping: gp.mapping, connected: gp.connected, index: gp.index, axes: gp.axes, buttons: [...gp.buttons].map((k, i) => (m.has(i) ? { pressed: true, value: 1 } : k)) };
  };
  const ruheVon = ruheWaechter(); // each pad's axes at rest (src/input/pads.js)
  let fehler = null;
  const runde = () => {
    // Whatever goes wrong in one round (a pad that reports something unexpected, a fault in what listens), the next
    // round comes: a single stumble must never end the listening for good. The fault is kept for the display.
    try {
      const gp0 = waehle(pads(), ruheVon), gp = gp0 && mitGemerkten(gp0);
      da = !!gp;
      if (gp) {
        const ruhe = ruheVon(gp), s = lies(gp, ruhe), v = vorher ?? { fahren: [0, 0] };
        const flanke = (k) => s[k] && !v[k];
        vorher = s; // before the call: a fault in the listener must not make every button look newly pressed
        bei(s, { ok: flanke('ok'), zurueck: flanke('zurueck'), start: flanke('start'), select: flanke('select'), irgendein: flanke('irgendein'), l: flanke('l'), r: flanke('r'), wechsel: flanke('wechsel'), west: flanke('west'),
          links: s.fahren[0] < -0.6 && !(v.fahren[0] < -0.6), rechts: s.fahren[0] > 0.6 && !(v.fahren[0] > 0.6),
          hoch: s.fahren[1] > 0.6 && !(v.fahren[1] > 0.6), runter: s.fahren[1] < -0.6 && !(v.fahren[1] < -0.6) }, { gp, ruhe });
      } else vorher = null;
    } catch (e) { fehler = e; }
    naechstes(runde);
  };
  naechstes(runde);
  return { get da() { return da; }, get fehler() { return fehler; } };
}
