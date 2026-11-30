// Die Häuser der Nachbarschaft, unter denen die Familie wohnen kann (Anfang der Geschichte: „Sie lebten hier.“). Aus
// den Gebäuden des Viertels (locations/<ort>/geo/gebaeude.geojson, ALKIS: Adresse, Funktion, Höhe) die Wohnhäuser mit
// Adresse, je Adresse eines (das größte), mit dem Punkt vor der Haustür: dort, wo die Hauswand ihrer Straße
// (wege.geojson, OSM) am nächsten ist, ein Stück auf die Straße zu. Sortiert Straße für Straße (die Straßen im
// Uhrzeigersinn um den Platz), in jeder Straße nach Hausnummer: so liegt das nächste Haus meist nebenan.
// Welches Haus gewählt wird, bleibt auf dem Gerät (der Spielstand), nie im Repository. Rein, unter Node getestet.

/** Which buildings are homes (ALKIS `funktion`). */
export const WOHNHAUS = /wohn/i;
/** How far in front of the wall the door point lies (m, towards the street). */
export const VOR_DER_TUER = 2.8; // (as the neutral home of orte.json: the family stands between the wall and here)

const adresseTeile = (a) => { const m = /^(.*?)\s+(\d+)\s*([a-z]?)(?:\s*[-–].*)?$/i.exec(String(a ?? '').split(/[;,]/)[0].trim()); /* (a corner house: its first address) */ return m ? { strasse: m[1], nummer: Number(m[2]), zusatz: m[3].toLowerCase() } : null; };
const flaeche = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; };
/** The point of segment a–b nearest to p. */
function amStueck(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return [a[0] + t * dx, a[1] + t * dy];
}
const abstand = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** Whether p lies inside the ring (even-odd). */
export function drinnen(p, ring) {
  let ja = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) ja = !ja;
  }
  return ja;
}

/**
 * The homes. `gebaeude`, `wege`: GeoJSON in UTM (EPSG:25832); `ursprung`: [E, N] of the local metres (rahmen.json).
 * Returns [{ adresse, strasse, nummer, ring (local [x, y]), hoehe (m), mitte, tuer (in front of the door), strassenPunkt }],
 * sorted street by street (clockwise round [0, 0], from north), by house number within a street.
 */
export function wohnorte(gebaeude, wege, ursprung) {
  const [e0, n0] = ursprung, lokal = ([x, y]) => [x - e0, y - n0];
  // the streets by name, as segments (local metres); the unnamed paths as a last resort
  const strassen = new Map(), alle = [];
  for (const f of wege?.features ?? []) {
    const g = f.geometry, linien = g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : [];
    for (const l of linien) for (let i = 1; i < l.length; i++) {
      const s = [lokal(l[i - 1]), lokal(l[i])];
      alle.push(s);
      const name = f.properties?.name; if (name) { if (!strassen.has(name)) strassen.set(name, []); strassen.get(name).push(s); }
    }
  }
  const proAdresse = new Map();
  for (const f of gebaeude?.features ?? []) {
    const p = f.properties ?? {}, t = adresseTeile(p.adresse);
    if (!t || !WOHNHAUS.test(p.funktion ?? '') || f.geometry?.type !== 'Polygon') continue;
    const ring = f.geometry.coordinates[0].map(lokal); if (ring.length > 3 && abstand(ring[0], ring.at(-1)) < 1e-6) ring.pop();
    const a = flaeche(ring), alt = proAdresse.get(p.adresse);
    if (!alt || a > alt.flaeche) proAdresse.set(p.adresse, { adresse: p.adresse, ...t, ring, flaeche: a, hoehe: Number(p.hoehe_m) || 10 });
  }
  const aus = [];
  for (const h of proAdresse.values()) {
    const stuecke = strassen.get(h.strasse) ?? alle;
    if (!stuecke.length) continue;
    // the wall nearest the street: its vertices and edge middles against every segment
    let best = null;
    for (let i = 0; i < h.ring.length; i++) {
      const a = h.ring[i], b = h.ring[(i + 1) % h.ring.length];
      for (const p of [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]) for (const [s0, s1] of stuecke) {
        const q = amStueck(p, s0, s1), d = abstand(p, q);
        if (!best || d < best.d) best = { d, wand: p, strasse: q };
      }
    }
    const richtung = best.d > 1e-3 ? [(best.strasse[0] - best.wand[0]) / best.d, (best.strasse[1] - best.wand[1]) / best.d] : [0, 0];
    const weit = Math.min(VOR_DER_TUER, best.d * 0.8);
    const mitte = [h.ring.reduce((s, p) => s + p[0], 0) / h.ring.length, h.ring.reduce((s, p) => s + p[1], 0) / h.ring.length];
    aus.push({ adresse: h.adresse.replace(/\s*;\s*/g, ' / '), strasse: h.strasse, nummer: h.nummer, zusatz: h.zusatz, ring: h.ring, hoehe: h.hoehe, mitte,
      tuer: [best.wand[0] + richtung[0] * weit, best.wand[1] + richtung[1] * weit], strassenPunkt: best.strasse });
  }
  // streets clockwise round the court from north (by the mean of their houses), then the numbers
  const winkel = new Map();
  for (const name of new Set(aus.map((h) => h.strasse))) {
    const hs = aus.filter((h) => h.strasse === name), x = hs.reduce((s, h) => s + h.mitte[0], 0) / hs.length, y = hs.reduce((s, h) => s + h.mitte[1], 0) / hs.length;
    winkel.set(name, (Math.atan2(x, y) + 2 * Math.PI) % (2 * Math.PI));
  }
  return aus.sort((a, b) => winkel.get(a.strasse) - winkel.get(b.strasse) || a.strasse.localeCompare(b.strasse) || a.nummer - b.nummer || a.zusatz.localeCompare(b.zusatz));
}

/** The index of the home nearest to `ort` (local metres), or 0. */
export function naechsterWohnort(liste, ort) {
  let best = 0, bd = Infinity;
  liste.forEach((h, i) => { const d = abstand(h.tuer, ort); if (d < bd) { bd = d; best = i; } });
  return best;
}

/** From home i, `schritt` houses on (±1), or to the first house of the next / previous street (`strasse` ±1); wraps round. */
export function blaettere(liste, i, { schritt = 0, strasse = 0 } = {}) {
  const n = liste.length; if (!n) return 0;
  if (schritt) return (((i + schritt) % n) + n) % n;
  if (!strasse) return i;
  const namen = [...new Set(liste.map((h) => h.strasse))], jetzt = namen.indexOf(liste[i].strasse);
  const ziel = namen[(((jetzt + strasse) % namen.length) + namen.length) % namen.length];
  return liste.findIndex((h) => h.strasse === ziel);
}
