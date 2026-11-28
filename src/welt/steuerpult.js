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
//   ZL held              an overview from high up          ZR held    the right stick looks round freely (SCHULTER in spieler.js)
import { identify, LAYOUTS, hatValue } from '../input/pads.js';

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
 * A pad at rest does not report 0 on every axis: a trigger rests at −1 or 1, a hat at about 1.29, a worn stick a
 * little off the middle. Read as a stick, such an axis turned the camera for ever (reported by the owner: "it turns
 * without end, also standing still, right from the start"). So the axes are measured when the pad is first seen:
 * `grenze`: an axis resting farther from 0 than this is no stick; `versatz`: a stick resting off the middle by less
 * than this has that much taken off; `zurueck`: frames near 0 after which an axis is a stick after all (it was held
 * when the pad was first seen); `starr`: frames an axis may sit perfectly still far from the middle before it is
 * taken for resting there (a pad may report 0 on a trigger until its first real report arrives).
 *
 * This holds for the RIGHT stick only. The left stick is axes 0 and 1 on every pad and is always read as it is: a
 * player who is already pushing it when the pad is first seen must not find it dead (that was the fault of the
 * first version of this, and it left the pad seeming not to be there at all).
 */
export const RUHE = { grenze: 0.5, versatz: 0.2, zurueck: 40, nahNull: 0.15, totRechts: 0.3, starr: 600, starrUm: 0.002 };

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
    l: knopf(gp, L.l), r: knopf(gp, L.r), zl: knopf(gp, L.zl), zr: knopf(gp, L.zr),
    irgendein: (gp.buttons ?? []).some((b) => b?.pressed || (b?.value ?? 0) > 0.5),
    name: art.family === '8bitdo' ? '8BitDo' : art.family === 'nintendo' ? 'Switch-Controller' : art.family === 'xbox' ? 'Xbox-Controller' : art.family === 'playstation' ? 'PlayStation-Controller' : 'Controller',
    okName: nintendo ? 'A' : art.style === 'playstation' ? 'Kreuz' : 'A',
    layout: art.layout, achsen,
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
 * ({ ok, zurueck, start, select, irgendein, links, rechts }: the last two are the stick or d-pad flicked sideways);
 * `roh` is { gp, ruhe }: the pad as the browser reports it and its axes at rest, for the display of ?pult.
 * Returns { da, fehler }: whether a pad is listened to, and the last fault of a round, if there was one.
 */
export function hoere(bei, { pads = () => navigator.getGamepads?.() ?? [], naechstes = (f) => requestAnimationFrame(f) } = {}) {
  let vorher = null, da = false;
  const ruhen = new Map(); // pad → { ruhe: its axes when first seen, nah: frames each far-off axis has now spent near 0 }
  const ruheVon = (p) => {
    const k = `${p.index ?? 0}|${p.id ?? ''}|${(p.axes ?? []).length}`;
    if (!ruhen.has(k)) ruhen.set(k, { ruhe: [...(p.axes ?? [])], nah: [], starr: [], zuletzt: [] });
    const m = ruhen.get(k);
    (p.axes ?? []).forEach((v, i) => {
      if (Math.abs(m.ruhe[i] ?? 0) > RUHE.grenze) {
        // taken for a trigger, but now it sits near the middle: a stick that was held at first; read it from now on
        m.nah[i] = Math.abs(v) < RUHE.nahNull ? (m.nah[i] ?? 0) + 1 : 0;
        if (m.nah[i] >= RUHE.zurueck) { m.ruhe[i] = 0; m.starr[i] = 0; }
      } else {
        // taken for a stick, but it sits perfectly still far from the middle for ten seconds: it rests there
        m.starr[i] = Math.abs(v) > RUHE.grenze && Math.abs(v - (m.zuletzt[i] ?? 9)) < RUHE.starrUm ? (m.starr[i] ?? 0) + 1 : 0;
        if (m.starr[i] >= RUHE.starr) { m.ruhe[i] = v; m.nah[i] = 0; }
      }
      m.zuletzt[i] = v;
    });
    return m.ruhe;
  };
  let fehler = null;
  const runde = () => {
    // Whatever goes wrong in one round (a pad that reports something unexpected, a fault in what listens), the next
    // round comes: a single stumble must never end the listening for good. The fault is kept for the display.
    try {
      const gp = waehle(pads(), ruheVon);
      da = !!gp;
      if (gp) {
        const ruhe = ruheVon(gp), s = lies(gp, ruhe), v = vorher ?? { fahren: [0, 0] };
        const flanke = (k) => s[k] && !v[k];
        vorher = s; // before the call: a fault in the listener must not make every button look newly pressed
        bei(s, { ok: flanke('ok'), zurueck: flanke('zurueck'), start: flanke('start'), select: flanke('select'), irgendein: flanke('irgendein'), l: flanke('l'),
          links: s.fahren[0] < -0.6 && !(v.fahren[0] < -0.6), rechts: s.fahren[0] > 0.6 && !(v.fahren[0] > 0.6) }, { gp, ruhe });
      } else vorher = null;
    } catch (e) { fehler = e; }
    naechstes(runde);
  };
  naechstes(runde);
  return { get da() { return da; }, get fehler() { return fehler; } };
}
