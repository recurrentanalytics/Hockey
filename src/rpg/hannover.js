// Hannover für den Alltag (30.11.): jede Adresse der Stadt (locations/boni/hannover/adressen.json.gz, aus ALKIS), jede
// Schule, Kita, Krippe und jeder Hort und die Halte von Stadtbahn und Bus (locations/boni/hannover/einrichtungen.json,
// aus OpenStreetMap). Dazu, was ein Weg bedeutet: wie weit, zu Fuß, mit Roller, Rad, Bus oder Bahn, wie lange, und wo
// eine Reise in das begehbare Viertel um den Boni hineinkommt; und eine Kamerafahrt über die weiße Stadt von A nach B
// (im Format von locations/boni/flugweg.js, kamera). Welche Adresse das eigene Zuhause ist und welche Schule ein Kind
// besucht, steht nur auf dem Gerät. Alle Orte in Metern um den Platz [Ost, Nord] (rahmen.json). Rein, unter Node
// getestet (tests/hannover.test.mjs); nur ladeAdressen und ladeEinrichtungen brauchen den Browser (fetch).

/** Street names compared without case, umlauts or ß, and without punctuation: „Lister Meile“ = „lister-meile“. */
export const normal = (s) => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/str\.(?=\s|$)/g, 'strasse').replace(/[^a-z0-9]+/g, ' ').trim();

const abstand = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A grid of points for the nearest one (cells of `zelle` metres). */
function raster(punkte, zelle = 200) {
  const z = new Map(), k = (x, y) => `${Math.floor(x / zelle)},${Math.floor(y / zelle)}`;
  punkte.forEach((p, i) => { const s = k(p[0], p[1]); if (!z.has(s)) z.set(s, []); z.get(s).push(i); });
  return {
    /** The index of the nearest point, or -1 (searching rings of cells outward until the best is surely found). */
    naechster(q, bis = Infinity) {
      const cx = Math.floor(q[0] / zelle), cy = Math.floor(q[1] / zelle);
      let best = -1, bd = Infinity;
      for (let r = 0; r < 400; r++) {
        for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          for (const i of z.get(`${cx + dx},${cy + dy}`) ?? []) { const d = abstand(punkte[i], q); if (d < bd) { bd = d; best = i; } }
        }
        if (best >= 0 && bd <= r * zelle) break; // (nothing in a farther ring can be nearer)
        if (r * zelle > bis) break;
      }
      return bd <= bis ? best : -1;
    },
  };
}

/**
 * The address book of the city from adressen.json ({ strassen: { name: [[nr, ost, nord, wohnen]] } }). Returns
 * { anzahl, strassen (names), suche(text, n), hausnummern(strasse), adresse(strasse, nr), bei(punkt, { nurWohnen }) }.
 * An address is { strasse, nr, ort: [ost, nord], wohnen }.
 */
export function adressbuch(daten) {
  const namen = Object.keys(daten?.strassen ?? {}), norm = namen.map(normal);
  const alle = [];
  for (const s of namen) for (const [nr, x, y, w] of daten.strassen[s]) alle.push({ strasse: s, nr: String(nr), ort: [x, y], wohnen: !!w });
  const r = raster(alle.map((a) => a.ort)), rWohnen = alle.filter((a) => a.wohnen), r2 = raster(rWohnen.map((a) => a.ort));
  const strasseVon = (s) => { const n = normal(s), i = norm.indexOf(n); return i >= 0 ? namen[i] : null; };
  return {
    get anzahl() { return alle.length; },
    get strassen() { return namen; },
    /** Streets whose name, or one of its words, begins with `text` (the beginning of the name first), at most n. */
    suche(text, n = 12) {
      const q = normal(text); if (!q) return [];
      const vorn = [], wort = [];
      norm.forEach((s, i) => { if (s.startsWith(q)) vorn.push(namen[i]); else if (s.split(' ').some((w) => w.startsWith(q)) || s.includes(` ${q}`)) wort.push(namen[i]); });
      return [...vorn.sort((a, b) => a.localeCompare(b, 'de')), ...wort.sort((a, b) => a.localeCompare(b, 'de'))].slice(0, n);
    },
    /** The house numbers of a street, in order (1, 2, 2A, 3 …). */
    hausnummern: (strasse) => (daten.strassen[strasseVon(strasse)] ?? []).map((x) => String(x[0])),
    /** One address, or null. */
    adresse(strasse, nr) {
      const s = strasseVon(strasse), x = s && daten.strassen[s].find((h) => String(h[0]).toLowerCase() === String(nr).toLowerCase().replace(/\s/g, ''));
      return x ? { strasse: s, nr: String(x[0]), ort: [x[1], x[2]], wohnen: !!x[3] } : null;
    },
    /** The address nearest to a point (only homes, if asked), or null. */
    bei(punkt, { nurWohnen = false } = {}) { const i = (nurWohnen ? r2 : r).naechster(punkt); return i < 0 ? null : (nurWohnen ? rWohnen : alle)[i]; },
  };
}

/**
 * Schools, childcare and stops from einrichtungen.json. Returns { liste, halte, fuer(alter, punkt, { radius, n, art }),
 * naechsterHalt(punkt, art) }. `fuer`: the facilities a child of that age can go to, nearest first.
 */
export function einrichtungsbuch(daten) {
  const liste = daten?.einrichtungen ?? [], halte = daten?.halte ?? [];
  return {
    liste, halte,
    fuer(alter, punkt = [0, 0], { radius = Infinity, n = Infinity, art = null } = {}) {
      return liste.filter((e) => !e.arten.includes('sonstige') && alter >= e.alter[0] && alter < e.alter[1] + (e.alter[1] >= 19 ? 1 : 0) && (!art || e.arten.includes(art)))
        .map((e) => ({ ...e, abstand: abstand(e.ort, punkt) })).filter((e) => e.abstand <= radius).sort((a, b) => a.abstand - b.abstand).slice(0, n);
    },
    /** The nearest stop of a kind ('bahn' or 'bus'), with its distance, or null. */
    naechsterHalt(punkt, art = 'bahn') {
      let best = null;
      for (const h of halte) if (h.art === art) { const d = abstand(h.ort, punkt); if (!best || d < best.abstand) best = { ...h, abstand: d }; }
      return best;
    },
  };
}

/** What kind of place a child of `alter` goes to on a weekday: krippe, kita, grundschule, weiterfuehrend (or none). */
export const alltagsArt = (alter) => (alter < 3 ? 'krippe' : alter < 6 ? 'kita' : alter < 10 ? 'grundschule' : alter < 19 ? 'weiterfuehrend' : null);

/** The detailed, walkable quarter round the Boni (the near city: stadt.json radius_m). */
export const VIERTEL = { radius: 1500, rand: 0.94 };
export const imViertel = (p, { radius = VIERTEL.radius } = {}) => Math.hypot(p[0], p[1]) <= radius;

/**
 * Where a trip from `von` comes into the quarter: on its edge, on the way towards the court; moved onto the nearest
 * walkable point within 150 m (`wege`: [[ost, nord] …], e.g. the points of wege.geojson) if there is one. A point
 * inside the quarter is its own way in.
 */
export function eintritt(von, { radius = VIERTEL.radius, wege = null } = {}) {
  if (imViertel(von, { radius })) return [...von];
  const d = Math.hypot(von[0], von[1]), k = (radius * VIERTEL.rand) / d, p = [von[0] * k, von[1] * k];
  if (!wege?.length) return p;
  let best = null, bd = 150;
  for (const w of wege) { const x = abstand(w, p); if (x < bd && imViertel(w, { radius })) { bd = x; best = w; } }
  return best ? [...best] : p;
}

/**
 * How a child of `alter` goes `distanzM` metres: 'laufen' (short ways; little legs shorter), 'roller' (4–9 years, up to
 * 2 km), 'rad' (from 8, up to 4 km), else 'bahn' (from 3 km, or when a Stadtbahn stop is near both ends) or 'bus'.
 * Nobody walks 3 km. `bahnNah`: a Stadtbahn stop within reach at both ends (from the stops), if known.
 */
export const WEG = { laufen: [600, 900, 1200], roller: 2000, rad: 4000, bahnAb: 3000 };
export function wegArt(distanzM, alter = 8, { bahnNah = null } = {}) {
  const laufen = alter <= 5 ? WEG.laufen[0] : alter <= 9 ? WEG.laufen[1] : WEG.laufen[2];
  if (distanzM <= laufen) return 'laufen';
  if (alter >= 4 && alter <= 9 && distanzM <= WEG.roller) return 'roller';
  if (alter >= 8 && distanzM <= WEG.rad) return 'rad';
  return (bahnNah ?? distanzM >= WEG.bahnAb) ? 'bahn' : 'bus';
}

/** How long a way takes (seconds): speed by kind, a detour of a fifth, and for bus and train the waiting. */
export const TEMPO = { laufen: 1.1, roller: 2.2, rad: 4.0, bus: 5.5, bahn: 7.5 };
export const reisezeit = (distanzM, art) => Math.round((distanzM * 1.2) / (TEMPO[art] ?? TEMPO.laufen) + (art === 'bus' || art === 'bahn' ? 240 : 0));

const richtungVon = (a, b) => ((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI + 360) % 360;
const klemme = (x, a, b) => Math.max(a, Math.min(b, x));

/**
 * A cinematic trip over the white city from `von` to `nach` (metres round the court) by `art`: { dauer (s, 8–25),
 * kamera: [{ t, ziel: [x, y, 0], weite, richtung, neigung }] (flugweg.js's format), zeilen: [{ at, until }] (2–4 slots
 * for words) }. Higher and longer for longer trips, the camera looking ahead along the way; it starts and ends lower,
 * over the two places.
 */
export function fahrtKamera(von, nach, art = 'bahn') {
  const d = abstand(von, nach), dauer = klemme(6 + d / 350, 8, 25);
  const hoch = { laufen: 0.2, roller: 0.22, rad: 0.25, bus: 0.32, bahn: 0.35 }[art] ?? 0.3;
  const weite = klemme(d * hoch, 120, 2600), unten = klemme(weite * 0.45, 70, 900), r = richtungVon(von, nach);
  const auf = (k) => [von[0] + (nach[0] - von[0]) * k, von[1] + (nach[1] - von[1]) * k, 0];
  const kamera = [
    { t: 0, ziel: auf(0), weite: unten, richtung: r, neigung: 58 },
    { t: dauer * 0.22, ziel: auf(0.28), weite, richtung: r, neigung: 52 }, // (rising, looking ahead along the way)
    { t: dauer * 0.5, ziel: auf(0.55), weite: weite * 1.05, richtung: r, neigung: 50 },
    { t: dauer * 0.78, ziel: auf(0.85), weite, richtung: r, neigung: 54 },
    { t: dauer, ziel: auf(1), weite: unten, richtung: r, neigung: 60 },
  ];
  const n = d < 1500 ? 2 : d < 5000 ? 3 : 4, zeilen = [];
  for (let i = 0; i < n; i++) { const a = (dauer * (i + 0.15)) / n; zeilen.push({ at: +a.toFixed(2), until: +Math.min(dauer - 0.3, a + (dauer / n) * 0.75).toFixed(2) }); }
  return { dauer: +dauer.toFixed(2), kamera, zeilen };
}

/** The camera of a trip at second t: smooth between its points (the target and the tilt eased, the distance in log
 * space, the bearing the shorter way round). { ziel, weite, richtung, neigung }. */
export function kameraBei(pfad, t) {
  const k = pfad.kamera ?? pfad, n = k.length;
  if (t <= k[0].t) return { ...k[0], ziel: [...k[0].ziel] };
  if (t >= k[n - 1].t) return { ...k[n - 1], ziel: [...k[n - 1].ziel] };
  let i = 0; while (i < n - 2 && t > k[i + 1].t) i++;
  const a = k[i], b = k[i + 1], s = (t - a.t) / (b.t - a.t), e = s * s * (3 - 2 * s);
  let dr = b.richtung - a.richtung; while (dr > 180) dr -= 360; while (dr < -180) dr += 360;
  return {
    ziel: [0, 1, 2].map((j) => a.ziel[j] + (b.ziel[j] - a.ziel[j]) * e),
    weite: Math.exp(Math.log(a.weite) + (Math.log(b.weite) - Math.log(a.weite)) * e),
    richtung: (a.richtung + dr * e + 360) % 360, neigung: a.neigung + (b.neigung - a.neigung) * e,
  };
}

// ------------------------------------------------------------------ the page (browser)

/** The address book, loaded (gzip, as the browser unpacks it). */
export async function ladeAdressen(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const text = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
  return adressbuch(JSON.parse(text));
}
/** The schools, childcare and stops, loaded. */
export async function ladeEinrichtungen(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return einrichtungsbuch(await r.json());
}
