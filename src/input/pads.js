// Gamepad identification and per-layout defaults.
//
// 8BitDo SN30 Pro modes (hold while switching on):
//   START + X  Windows / X-input  → browser sees an Xbox pad ("standard" mapping, Xbox ids)
//   START + B  Android / D-input  → raw HID pad, vendor 2dc8, no standard mapping in browsers
//   START + A  macOS              → usually standard mapping
//   START + Y  Switch             → "Pro Controller" (vendor 057e), standard mapping
// Raw D-input indices follow SDL's mapping for the SN30 Pro:
//   B=0 A=1 Y=3 X=4 L=6 R=7 L2=8 R2=9 SELECT=10 START=11 L3=13 R3=14, d-pad on a hat axis.

/** What we can tell about a pad from the browser's id and mapping. */
export function identify(gp) {
  const id = (gp.id || '').toLowerCase();
  const standard = gp.mapping === 'standard';
  const eightBitDo = /8bitdo|2dc8/.test(id);
  const switchPro = /057e|pro controller|nintendo/.test(id);
  if (eightBitDo && !standard) return { layout: 'dinput8bitdo', family: '8bitdo', mode: 'D-INPUT', style: 'nintendo' };
  if (eightBitDo) return { layout: 'standard', family: '8bitdo', mode: 'MAC/STANDARD', style: 'nintendo' };
  if (switchPro) return { layout: 'standard', family: 'nintendo', mode: 'SWITCH', style: 'nintendo' };
  if (/xinput|xbox|045e/.test(id)) return { layout: standard ? 'standard' : 'raw', family: 'xbox', mode: 'X-INPUT', style: 'xbox' };
  if (/054c|playstation|dualshock|dualsense|wireless controller/.test(id)) return { layout: standard ? 'standard' : 'raw', family: 'playstation', mode: '', style: 'playstation' };
  return { layout: standard ? 'standard' : 'raw', family: 'generic', mode: '', style: 'xbox' };
}

// Physical buttons per layout. Bindings: 'b:N' button, 'a:N+/-' axis, 'h:N:V' hat axis at value V.
// Chrome reports a D-input hat on one axis (up = -1, right = -0.43, down = 0.14, left = 0.71,
// neutral ≈ 1.29); Firefox on Linux uses two axes (6/7). Both are listed.
export const LAYOUTS = {
  standard: {
    south: 'b:0', east: 'b:1', west: 'b:2', north: 'b:3', l: 'b:4', r: 'b:5', zl: 'b:6', zr: 'b:7',
    select: 'b:8', start: 'b:9',
    up: ['a:1-', 'b:12'], down: ['a:1+', 'b:13'], left: ['a:0-', 'b:14'], right: ['a:0+', 'b:15'],
  },
  dinput8bitdo: {
    south: 'b:0', east: 'b:1', west: 'b:3', north: 'b:4', l: 'b:6', r: 'b:7', zl: 'b:8', zr: 'b:9',
    select: 'b:10', start: 'b:11',
    up: ['a:1-', 'h:9:-1', 'h:9:1', 'h:9:-0.71', 'a:7-'],
    down: ['a:1+', 'h:9:0.14', 'h:9:-0.14', 'h:9:0.43', 'a:7+'],
    left: ['a:0-', 'h:9:0.71', 'h:9:0.43', 'h:9:1', 'a:6-'],
    right: ['a:0+', 'h:9:-0.43', 'h:9:-0.71', 'h:9:-0.14', 'a:6+'],
  },
  raw: {
    south: 'b:0', east: 'b:1', west: 'b:2', north: 'b:3', l: 'b:4', r: 'b:5', zl: 'b:6', zr: 'b:7',
    select: 'b:8', start: 'b:9',
    up: ['a:1-'], down: ['a:1+'], left: ['a:0-'], right: ['a:0+'],
  },
};

/**
 * Game actions on physical buttons.
 * Nintendo-lettered pads (8BitDo, Switch) are laid out by letter:
 *   A pass · B shoot (+ZR) · Y poke check · X / L switch · R sprint (+ZL) · START pause
 * Xbox/PlayStation-style pads by position: bottom pass, left shoot, right poke, LB switch.
 */
export function actionsFor(L, style = 'xbox') {
  const dirs = { up: [...L.up], down: [...L.down], left: [...L.left], right: [...L.right] };
  const menu = { south: L.south, east: L.east, start: L.start };
  if (style === 'nintendo') {
    return {
      ...dirs,
      pass: [L.east], shoot: [L.south, L.zr], check: [L.west], switch: [L.north, L.l],
      sprint: [L.r], brake: [L.zl], pause: [L.start], menu, style,
    };
  }
  return {
    ...dirs,
    shoot: [L.west, L.zr], pass: [L.south], check: [L.east], switch: [L.l],
    sprint: [L.r], brake: [L.zl], pause: [L.start], menu,
  };
}

/** Names printed on the buttons, per label style. */
export const PRINTED = {
  nintendo: { south: 'B', east: 'A', west: 'Y', north: 'X', l: 'L', r: 'R', zl: 'ZL', zr: 'ZR', select: 'SELECT', start: 'START' },
  xbox: { south: 'A', east: 'B', west: 'X', north: 'Y', l: 'LB', r: 'RB', zl: 'LT', zr: 'RT', select: 'VIEW', start: 'MENU' },
  playstation: { south: 'CROSS', east: 'CIRCLE', west: 'SQUARE', north: 'TRIANGLE', l: 'L1', r: 'R1', zl: 'L2', zr: 'R2', select: 'SHARE', start: 'OPTIONS' },
};

/** Value of a binding on a pad snapshot. Hat bindings match one of the hat's 8 positions. */
export function hatValue(axes, binding) {
  const m = /^h:(\d+):(-?[\d.]+)$/.exec(binding);
  if (!m) return null;
  const v = axes[+m[1]];
  if (v === undefined) return 0;
  return Math.abs(v - Number(m[2])) < 0.08 ? 1 : 0;
}

// ------------------------------------------------------------------ a pad at rest, a pad that is really there

/**
 * A pad at rest does not report 0 on every axis: a trigger rests at −1 or 1, a hat at about 1.29, a worn stick a
 * little off the middle. Read as a direction, such an axis moves the figure (or turns the camera) for ever. So the
 * axes are measured when the pad is first seen. `grenze`: an axis resting farther from 0 than this is no stick;
 * `versatz`: a stick resting off the middle by less than this has that much taken off; `zurueck`: frames near 0
 * after which an axis is a stick after all (it was held when the pad was first seen); `starr`: frames an axis may
 * sit perfectly still far from the middle before it is taken for resting there (a pad may report 0 on a trigger
 * until its first real report arrives). The left stick (axes 0 and 1 on every pad) is always read as it is.
 */
export const RUHE = { grenze: 0.5, versatz: 0.2, zurueck: 40, nahNull: 0.15, totRechts: 0.3, starr: 600, starrUm: 0.002, wachAb: 0.3 };

/**
 * Keeps every pad's axes at rest. Returns ruheVon(pad): call it once per frame with the pad as the browser reports
 * it; it gives the axes at rest (one number per axis) and corrects them as the pad shows what it is.
 */
export function ruheWaechter() {
  const ruhen = new Map(); // pad → { ruhe: its axes when first seen, nah: frames each far-off axis has now spent near 0 }
  return (p) => {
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
}

/**
 * An axis as a direction or a trigger reads it, given where it rests: nothing from an axis (other than the left
 * stick's two) that rests far from the middle, a small rest offset taken off the others.
 */
export function achsenwert(axes, ruhe, i) {
  const v = axes[i] ?? 0, r = ruhe?.[i] ?? 0;
  if (i < 2) return v;
  if (Math.abs(r) > RUHE.grenze) return 0;
  return Math.max(-1, Math.min(1, v - (Math.abs(r) < RUHE.versatz ? r : 0)));
}

/**
 * Is somebody really holding this pad? A browser may list a pad twice, or list a thing that is no gamepad at all
 * (its axes sit at odd values and never move). Such a listing must not steer the player. A pad counts from the
 * moment a button on it goes down or its left stick has moved away from where it was when first seen.
 * `merk` is the pad's own memory ({}), kept by the caller.
 */
export function padWach(merk, buttons, axes) {
  if (merk.wach) return true;
  merk.erst ??= [axes[0] ?? 0, axes[1] ?? 0];
  const knopf = buttons.some((b, i) => b > 0.5 && !((merk.knoepfe?.[i] ?? 0) > 0.5)) && merk.knoepfe !== undefined;
  const gehalten = merk.knoepfe === undefined && buttons.some((b) => b > 0.5); // a button already down when first seen: the hand is on it
  merk.knoepfe = [...buttons];
  const bewegt = Math.abs((axes[0] ?? 0) - merk.erst[0]) > RUHE.wachAb || Math.abs((axes[1] ?? 0) - merk.erst[1]) > RUHE.wachAb;
  if (knopf || gehalten || bewegt) merk.wach = true;
  return !!merk.wach;
}

/**
 * One player on "any device": whose input counts? While a gamepad is the device in use, only the gamepads steer
 * (a key held by accident, a finger on the screen or a second listing of the pad must not pull against it); a key
 * or a touch takes over again the moment it is used. `geraete`: [{ kind, connected, wach, down, move }];
 * `zuletzt`: the kind used last ('gamepad', 'keyboard' or 'touch'). Returns { down, move }.
 */
export function mischen(geraete, zuletzt, aktionen) {
  const da = geraete.filter((c) => c.connected !== false && (c.kind !== 'gamepad' || c.wach));
  const pads = da.filter((c) => c.kind === 'gamepad');
  const zaehlt = zuletzt === 'gamepad' && pads.length ? pads : da;
  const down = {}; let move = { x: 0, y: 0 };
  for (const c of zaehlt) {
    for (const a of aktionen) down[a] ||= !!c.down[a];
    if (Math.hypot(c.move.x, c.move.y) > Math.hypot(move.x, move.y)) move = c.move;
  }
  return { down, move };
}
