// Umfärben einer Figur im Browser (docs/rpg/SCHEMA.md, Aussehen): jede Farbe aus `ersatz` ({ '#quelle': '#ziel' })
// wird ersetzt, auch nahe Töne (mit ihrem kleinen Unterschied), Pixel für Pixel; die Form bleibt die des Bildes. Ergebnis: eine Leinwand (für Three.js und für die
// Anzeige als Bild-URL). Zwischengespeichert je Bild und Ersatz.

const cache = new Map();
const lade = (url) => new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nein(new Error(`Bild ${url}`)); i.src = url; });

/**
 * Replace colours in RGBA pixel data (in place): a source and colours very near it (rounding of the palette) take its
 * target, shifted by the pixel's own small difference, so shading stays; transparent pixels stay. `paare`: [['#quelle', '#ziel']].
 * Each picture names its own sources (figuren.json, quelle_bild), so skin never meets a jacket's colour.
 */
export function ersetzePixel(p, paare) {
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const liste = paare.map(([von, zu]) => [rgb(von), rgb(zu)]), NAH = 10 * 10, fertig = new Map();
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 8) continue;
    const k = (p[i] << 16) | (p[i + 1] << 8) | p[i + 2];
    let z = fertig.get(k);
    if (z === undefined) {
      z = null; let best = NAH;
      for (const [q, t] of liste) {
        const d2 = (p[i] - q[0]) ** 2 + (p[i + 1] - q[1]) ** 2 + (p[i + 2] - q[2]) ** 2;
        if (d2 < best) { best = d2; z = [0, 1, 2].map((j) => Math.max(0, Math.min(255, t[j] + p[i + j] - q[j]))); }
      }
      fertig.set(k, z);
    }
    if (z) { p[i] = z[0]; p[i + 1] = z[1]; p[i + 2] = z[2]; }
  }
  return p;
}

/** The picture at `url` with its colours replaced; without replacements the picture itself. */
export async function gefaerbt(url, ersatz = {}) {
  const paare = Object.entries(ersatz);
  if (!paare.length) return lade(url);
  const schluessel = `${url}|${JSON.stringify(paare)}`;
  if (cache.has(schluessel)) return cache.get(schluessel);
  const versprechen = lade(url).then((bild) => {
    const c = Object.assign(document.createElement('canvas'), { width: bild.naturalWidth, height: bild.naturalHeight }), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(bild, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    ersetzePixel(p, paare);
    g.putImageData(d, 0, 0);
    return c;
  });
  cache.set(schluessel, versprechen);
  return versprechen;
}

/** As a URL for an <img> or a CSS background. */
export async function gefaerbtUrl(url, ersatz = {}) {
  if (!Object.keys(ersatz).length) return url;
  return (await gefaerbt(url, ersatz)).toDataURL('image/png');
}
