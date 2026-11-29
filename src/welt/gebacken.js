// Vorgebackenes: was die Welt beim Start sonst selbst rechnet und das nur an Dateien im Repository hängt, einmal vorab
// berechnet und als Datei geliefert (Schritt 1 von docs/LEISTUNG.md). Gebacken wird mit genau dem Code der Seite:
// tools/backen/backen.mjs öffnet die Probe mit ?backen in Chrome ohne Fenster und speichert, was sie rechnet. Jede
// gebackene Datei trägt einen Fingerabdruck ihrer Eingaben; tests/gebacken.test.mjs meldet, wenn eine Eingabe sich
// geändert hat und neu gebacken werden muss. Fehlt eine Datei, rechnet die Seite wie bisher selbst.
// Oben rein (auch für Node), unten das Laden in der Seite.

/** Wo die gebackenen Dateien liegen (unter assets/) und welche Datei sie aufzählt. */
export const GEBACKEN = { ordner: 'welt/gebacken/', liste: 'welt/gebacken/gebacken.json' };

/** Die Daten des Orts, auf denen fast alles steht (Ordner zählen ganz). */
const ORT = ['locations/boni/geo/', 'locations/boni/ort.js', 'assets/manifest.json'];
const BAEUME = [...ORT, 'src/welt/baeume.js', 'src/welt/bibliothek.js', 'src/welt/bild.js', 'src/bau/streuung.js', 'assets/intro/boni_schatten_hoehen.png'];
const BODEN = [...BAEUME, 'src/welt/boden.js', 'src/welt/bodenzier.js', 'src/welt/utm.js', 'assets/welt/boden/boden.json'];

/**
 * Wovon jedes Gebackene abhängt: Dateien relativ zum Repository. Ändert sich eine, ist das Gebackene veraltet.
 * Nicht mitgezählt sind die Aufrufe selbst in src/drei/welt3.js (deren Werte): wer dort einen ändert, backt neu.
 * pixelboden: der Pixelboden um den Platz (src/welt/pixelboden.js), aus Luftbild, Umrissen und den Bäumen.
 * Die übrigen sind Daten (Name.json, dazu ein Bild Name.png, wo es eins gibt; in welt3.js: ofen).
 */
export const EINGABEN = {
  pixelboden: [
    'src/welt/pixelboden.js', 'src/welt/baeume.js', 'src/welt/luftbild.js',
    'locations/boni/geo/rahmen.json', 'locations/boni/geo/platz.geojson', 'locations/boni/geo/flaechen.geojson', 'locations/boni/geo/nutzung.geojson',
    'locations/boni/geo/baeume.geojson', 'locations/boni/geo/gebaeude.geojson',
    'assets/welt/boni_umgebung.json', 'assets/welt/boni_umgebung.jpg', 'assets/intro/boni_schatten_hoehen.png', 'assets/manifest.json',
  ],
  // haeuser: die Netze aller Häuser und der Atlas ihrer Fassaden (src/drei/haeuser3.js; Ordner zählen ganz)
  haeuser: [
    'src/bau/haus.js', 'src/bau/streuung.js', 'src/welt/haeuser.js', 'src/drei/haeuser3.js',
    'locations/boni/geo/rahmen.json', 'locations/boni/geo/gebaeude.geojson', 'locations/boni/geo/wege.geojson', 'locations/boni/geo/daecher.json',
    'assets/welt/haeuser/',
  ],
  // hausliste: die Umrisse der Häuser ({ ring }), die die Seite neben den gebackenen Netzen braucht
  hausliste: [
    'src/bau/haus.js', 'src/bau/streuung.js', 'src/welt/haeuser.js', 'src/drei/haeuser3.js',
    'locations/boni/geo/rahmen.json', 'locations/boni/geo/gebaeude.geojson', 'locations/boni/geo/wege.geojson', 'locations/boni/geo/daecher.json',
  ],
  baeume: BAEUME, // die Liste der Bäume (baeume.js: hain, haltAbstand)
  kleinteile: [...BODEN, 'src/welt/hindernisse.js'], // Gullys, Baumscheiben, Parkbuchten, Kreide … (bodenzier.js)
  gehwege: [...BODEN, 'src/welt/passanten.js', 'assets/welt/passanten.json'], // das Netz der Passanten (passanten.js)
  // autos: die Formen der Autotypen und ihr Atlas (autos.js, autos3.js), für den Stil und die Bilder aus autos.json
  autos: ['src/welt/autos.js', 'src/welt/bodenzier.js', 'src/bau/streuung.js', 'src/drei/autos3.js', 'assets/welt/autos.json', 'assets/welt/autos/'],
};

/** Typed arrays by name, packed into one buffer: { kopf [{ name, typ, laenge, versatz }], daten (Uint8Array) }. */
export function packe(teile) {
  const kopf = [];
  let versatz = 0;
  for (const [name, a] of Object.entries(teile)) {
    versatz = Math.ceil(versatz / 8) * 8; // every array aligned for its own view
    kopf.push({ name, typ: a.constructor.name, laenge: a.length, versatz });
    versatz += a.byteLength;
  }
  const daten = new Uint8Array(versatz);
  for (const k of kopf) { const a = teile[k.name]; daten.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), k.versatz); }
  return { kopf, daten };
}

/** The other way round: views onto `puffer` (an ArrayBuffer) by `kopf`, as packe made them. */
export function entpacke(kopf, puffer) {
  const typen = { Float32Array, Float64Array, Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array };
  return Object.fromEntries(kopf.map((k) => [k.name, new typen[k.typ](puffer, k.versatz, k.laenge)]));
}

// ------------------------------------------------------------------ the page (browser)

/** Eine gepackte Binärdatei (gzip) laden und auspacken: die Arrays nach `kopf`, oder null. */
export async function ladeBinaer(url, kopf) {
  try {
    const r = await fetch(url); if (!r.ok || typeof DecompressionStream === 'undefined') return null;
    return entpacke(kopf, await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  } catch { return null; }
}

/** Die Liste des Gebackenen laden ({ name: { hash, datei, meta } }), oder {} (dann rechnet die Seite selbst). */
export async function ladeGebacken(assets) {
  try { const r = await fetch(new URL(GEBACKEN.liste, assets), { cache: 'no-cache' }); return r.ok ? await r.json() : {}; } catch { return {}; }
}
