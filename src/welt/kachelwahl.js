// Welche Kacheln der ganzen weißen Stadt (tools/stadt/ganzestadt.py, stadt.json `ganz`) zu sehen sind und welche als
// nächste geladen werden: nach der Entfernung vom Auge, die nächsten zuerst, nur ein paar zugleich. Rein, unter Node
// getestet (tests/kachelwahl.test.mjs); src/drei/stadt3.js lädt und zeigt danach.

/** How far the whole city is drawn (m) for an eye `hoehe` metres up, with the haze full at about 1.7 × `sichtweite`. */
export const reichweite = (hoehe, sichtweite) => Math.min(30000, Math.max(4000, sichtweite * 1.8, hoehe * 3));

/** The distance (m) from [x, y] to a tile of side `seite` round `mitte` (0 inside it). */
export function abstandZurKachel([x, y], mitte, seite = 1000) {
  const dx = Math.max(0, Math.abs(x - mitte[0]) - seite / 2), dy = Math.max(0, Math.abs(y - mitte[1]) - seite / 2);
  return Math.hypot(dx, dy);
}

/**
 * The choice for an eye at [x, y] (local metres): `zeigen` the tiles within `reichweite` (a Set of file names),
 * `laden` those of them not yet loaded or loading, nearest first, at most `parallel - laedt` at once.
 */
export function kachelWahl(kacheln, auge, { reichweite: r, seite = 1000, geladen = new Set(), laedt = 0, parallel = 3 }) {
  const mit = kacheln.map((k) => ({ k, d: abstandZurKachel(auge, k.mitte, seite) })).filter((x) => x.d <= r);
  const zeigen = new Set(mit.map((x) => x.k.datei));
  const laden = mit.filter((x) => !geladen.has(x.k.datei)).sort((a, b) => a.d - b.d).slice(0, Math.max(0, parallel - laedt)).map((x) => x.k.datei);
  return { zeigen, laden };
}
