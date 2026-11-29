// The pixel world's one fixed view: a 2:1 isometric projection of the court's own metres (axis a along the court,
// axis b across it). Pure functions, no browser (tests/pixelwelt.test.mjs).
//
//   axis a runs down to the right, axis b up to the right, both two pixels across for one down/up;
//   a metre up stands HOCH pixels per k higher on the screen.
// Every point of the world lands on the screen through one affine map, so the ground can be painted straight
// onto a canvas with setTransform, and everything else is placed with the same numbers.

export const PIXEL = {
  k: 8,          // screen pixels across per metre along an axis (a metre along a: 8 across, 4 down)
  hoch: 1.2,     // a metre of height is hoch · k pixels up
  breite: 640,   // the inner picture, in pixels; the page enlarges it by whole steps
  hoehe: 360,
  tempo: 4,      // the figure, metres a second
};

/** Court metres (a, b, height z) to screen pixels (x right, y down) of the world picture, origin at the court's centre. */
export const zuSchirm = ([a, b], z = 0, k = PIXEL.k) => [k * (a + b), (k / 2) * (a - b) - z * k * PIXEL.hoch];

/** The affine map court metres → screen as the six numbers of canvas setTransform (without the shift). */
export const matrix = (k = PIXEL.k) => [k, k / 2, k, -k / 2];

/** A direction on the screen (dx right, dy down) as a direction on the ground, in court metres, of length 1. */
export function vomSchirm([dx, dy]) {
  // x = k(a + b), y = k/2 (a − b)  ⇒  a = x/2k + y/k, b = x/2k − y/k
  const a = dx / 2 + dy, b = dx / 2 - dy, l = Math.hypot(a, b);
  return l ? [a / l, b / l] : [0, 0];
}

/** Whole pixels: the camera and everything placed on the screen stand on the grid. */
export const ganz = ([x, y]) => [Math.round(x), Math.round(y)];

/**
 * Which side of a footprint the camera sees. The camera looks along the screen's y axis, down into the picture: a
 * wall is seen when its outward normal points towards the viewer (down the screen) or sideways towards it.
 * `ring` is counter-clockwise in court metres. Returns the visible edges [i, i+1].
 */
export function sichtbareWaende(ring) {
  const aus = [];
  const flaeche = ring.slice(0, -1).reduce((s, p, i) => s + p[0] * ring[i + 1][1] - ring[i + 1][0] * p[1], 0);
  const dreh = flaeche >= 0 ? 1 : -1; // outward normal of an edge: to the right of a counter-clockwise ring
  for (let i = 0; i + 1 < ring.length; i++) {
    const [a0, b0] = ring[i], [a1, b1] = ring[i + 1], n = [dreh * (b1 - b0), -dreh * (a1 - a0)];
    // the viewer sits towards −b and +a (down the screen): y grows with a − b
    if (n[0] - n[1] > 1e-9) aus.push(i);
  }
  return aus;
}

/** The depth of a thing standing at (a, b): what lies further down the screen is nearer and is drawn later. */
export const tiefe = ([a, b]) => a - b;
