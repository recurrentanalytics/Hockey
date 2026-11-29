// Die Google-3D-Kacheln für die Three.js-Probe (welt-three.html), mit 3DTilesRendererJS statt CesiumJS.
// Wie in der Cesium-Welt (src/welt/welt.js, showGoogle): nur mit dem Cesium-ion-Token des Vereins, über dem
// gezeichneten Viertel ausgeschnitten (dort bleibt unsere eigene Pixelwelt), auf die Höhe des Luftbilds gesenkt und
// nach außen in Dunst getaucht. Die Kacheln werden nur gestreamt, nie gespeichert (der Service Worker lässt fremde
// Adressen durch, sw.js).
// Oben rein rechnend (tests/kacheln3.test.mjs), unten die Seite.
import { fromUtm32 } from '../welt/utm.js';

/** Cesium-ion-Asset der Google Photorealistic 3D Tiles (wie im Intro und in der Welt). */
export const GOOGLE_3D_TILES = '2275207';
/** Wo der Token auf dem Gerät liegt (derselbe Schlüssel wie in welt.html). */
export const TOKEN_KEY = 'boniCesiumToken';
/** Version der Bibliothek, fest (kein Build-Schritt; die Import-Map in welt-three.html nennt sie auch). */
export const BIBLIOTHEK = '3d-tiles-renderer@0.5.4';

/**
 * Stellschrauben. boden: Höhe des Bodens am Platz über dem Ellipsoid in Metern, bis die Kacheln sie selbst melden
 * (so hat ihn die Cesium-Welt in der feinsten Stufe gemessen). fehler: wie grob die Kacheln sein dürfen, in Bildpunkten (größer: weniger laden).
 * dunst: [klar bis, voll ab] Meter außerhalb des Ausschnitts, und wie stark; farbe: Dunst und Himmel.
 */
export const KACHELN = { boden: 97.9, fehler: 20, dunst: [0, 1500, 0.8], farbe: [204, 214, 219], fern: 20000 };

const A = 6378137.0, F = 1 / 298.257223563, E2 = F * (2 - F);
/** Erdfeste Koordinaten (ECEF, Meter) eines Punkts aus Länge und Breite in Grad und Höhe über dem Ellipsoid. */
export function geoZuEcef(lon, lat, h = 0) {
  const l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180, s = Math.sin(p), c = Math.cos(p);
  const n = A / Math.sqrt(1 - E2 * s * s);
  return [(n + h) * c * Math.cos(l), (n + h) * c * Math.sin(l), (n * (1 - E2) + h) * s];
}

/**
 * Die Abbildung vom Meter-Gitter der Welt (x Ost, y Nord im UTM-Gitter, z hoch; Ursprung am Platz) in erdfeste
 * Koordinaten, als 4×4-Matrix spaltenweise (wie THREE.Matrix4.fromArray). Die Gitterachsen werden an Ort und Stelle
 * gemessen: so sind die Meridiankonvergenz (das Gitter steht am Boni etwa 0,6° schräg zum echten Norden) und der
 * Maßstab des Gitters schon darin. `h`: Höhe des Gitter-Nullpunkts über dem Ellipsoid.
 */
export function gitterZuEcef([e0, n0], h = 0) {
  const at = (de, dn, dh = 0) => { const [lon, lat] = fromUtm32(e0 + de, n0 + dn); return geoZuEcef(lon, lat, h + dh); };
  const o = at(0, 0), d = 50;
  const diff = (a, b) => a.map((v, i) => (v - b[i]) / (2 * d));
  const ost = diff(at(d, 0), at(-d, 0)), nord = diff(at(0, d), at(0, -d));
  const [lon, lat] = fromUtm32(e0, n0), l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180;
  const hoch = [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
  return [...ost, 0, ...nord, 0, ...hoch, 0, ...o, 1];
}

/** Ein Punkt durch eine spaltenweise 4×4-Matrix. */
export const durch = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);

/** Die Umkehrung einer Abbildung aus drei Achsen und einem Ursprung (spaltenweise 4×4), allgemein, nicht nur für Drehungen. */
export function umkehren(m) {
  const [a, b, c, , d, e, f, , g, h, i] = m, det = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e);
  const inv = [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det, (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det, (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det];
  const t = [m[12], m[13], m[14]];
  const r = (k) => -(inv[k] * t[0] + inv[3 + k] * t[1] + inv[6 + k] * t[2]);
  return [inv[0], inv[1], inv[2], 0, inv[3], inv[4], inv[5], 0, inv[6], inv[7], inv[8], 0, r(0), r(1), r(2), 1];
}

/**
 * Der Ausschnitt, über dem die Kacheln fehlen: ein Rechteck um den Datenausschnitt und jedes gezeichnete Haus, in
 * Metern um den Platz ([west, süd, ost, nord]). `ringe`: die Grundrisse der Häuser, schon in diesen Metern.
 */
export function ausschnitt(frame, ringe = []) {
  const [e0, n0] = frame.ursprung_utm32, a = frame.ausschnitt_utm32;
  const p = [...ringe.flat(), ...(a ? [[a[0] - e0, a[1] - n0], [a[2] - e0, a[3] - n0]] : [])];
  if (!p.length) return null;
  return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];
}

/** Ist dieser Punkt (Meter um den Platz) im Ausschnitt? Wie der Shader entscheidet. */
export const imAusschnitt = (r, [x, y]) => !!r && x > r[0] && x < r[2] && y > r[1] && y < r[3];

/** Wie stark der Dunst an einem Punkt ist (0 … stärke): nach dem Abstand vom Ausschnitt, nicht von der Kamera. */
export function dunstBei(r, [x, y], [klar, voll, staerke] = KACHELN.dunst) {
  const mx = (r[0] + r[2]) / 2, my = (r[1] + r[3]) / 2, hx = (r[2] - r[0]) / 2, hy = (r[3] - r[1]) / 2;
  const d = Math.hypot(Math.max(Math.abs(x - mx) - hx, 0), Math.max(Math.abs(y - my) - hy, 0));
  const t = Math.min(1, Math.max(0, (d - klar) / (voll - klar)));
  return staerke * t * t * (3 - 2 * t);
}

/** Nur Text, Verweise und Bilder aus den Quellenangaben der Kacheln (sie kommen als HTML von Cesium ion). */
export function quellenText(attributionen = []) {
  return attributionen.map((a) => (a.type === 'html' ? String(a.value).replace(/<[^>]*>/g, ' ') : a.type === 'string' ? String(a.value) : '')).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

/** The pictures in the attributions (Google's logo comes so, from Cesium ion): their addresses, only https or data. */
export function quellenBilder(attributionen = []) {
  const bilder = [];
  for (const a of attributionen) if (a.type === 'html') for (const [, src] of String(a.value).matchAll(/<img[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi)) if (/^(https:|data:image\/)/.test(src) && !bilder.includes(src)) bilder.push(src);
  return bilder;
}

// ------------------------------------------------------------------ the page (browser)

/** Der Token: ?token=…, die Android-App, oder was welt.html auf diesem Gerät gespeichert hat. Nie im Repository. */
export function tokenAufGeraet(Q) {
  return Q.get('token') || globalThis.BoniAndroid?.token?.() || (() => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } })();
}

/**
 * Die Kacheln in die Szene bringen. `welt`: die Gruppe in Metern um den Platz (x Ost, y Nord, z hoch); `rechteck`:
 * der Ausschnitt (ausschnitt()). Lädt die Bibliothek erst jetzt. Gibt { an(ja), istAn, takt(kamera), boden, fehler, info(), quellen() }.
 */
export async function starteKacheln({ THREE, welt, scene, renderer, frame, rechteck, token, melde = () => {} }) {
  const [{ TilesRenderer }, { CesiumIonAuthPlugin, GLTFExtensionsPlugin, TileCompressionPlugin }, { DRACOLoader }] = await Promise.all([
    import('3d-tiles-renderer/three'), import('3d-tiles-renderer/three/plugins'), import('three/addons/loaders/DRACOLoader.js'),
  ]);
  const tiles = new TilesRenderer();
  tiles.registerPlugin(new CesiumIonAuthPlugin({ apiToken: token, assetId: GOOGLE_3D_TILES, autoRefreshToken: true }));
  tiles.registerPlugin(new TileCompressionPlugin());
  const draco = new DRACOLoader().setDecoderPath(new URL('../../vendor/three@0.170.0/examples/jsm/libs/draco/gltf/', import.meta.url).href); // (ours: vendor/)
  tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
  tiles.errorTarget = Number(new URLSearchParams(location.search).get('kachelfehler')) || KACHELN.fehler;

  // in our metres: the earth-fixed tiles turned and moved so the court is at the origin and the ground at 0
  const zuGitter = new THREE.Matrix4().fromArray(umkehren(gitterZuEcef(frame.ursprung_utm32, 0)));
  // Lowered onto the aerial photo's level by the height of Google's ground at the court. That height is the one the
  // CesiumJS world measured at the finest level (sampleHeightMostDetailed); measuring it here with a ray hit coarse
  // tiles whenever the view was wide (once 80 km off, once 21 m) and set the whole city wrong. ?kachelboden= overrides it.
  const boden = Number(new URLSearchParams(location.search).get('kachelboden')) || KACHELN.boden;
  const lege = () => { tiles.group.matrix.makeTranslation(0, 0, -boden).multiply(zuGitter); tiles.group.matrixWorldNeedsUpdate = true; };
  tiles.group.matrixAutoUpdate = false; lege();
  welt.add(tiles.group);

  // one material for every tile: the photo as it is (no light: the tiles carry their own), cut away over the quarter,
  // misted with distance from it. All share one program and one set of uniforms.
  const [hr, hg, hb] = KACHELN.farbe.map((v) => v / 255);
  const u = {
    u_rechteck: { value: new THREE.Vector4(...(rechteck ?? [0, 0, 0, 0])) },
    u_dunst: { value: new THREE.Vector3(...KACHELN.dunst) },
    u_farbe: { value: new THREE.Color(hr, hg, hb) },
  };
  const kleide = (m) => {
    const map = m.map ?? null;
    if (map) { map.colorSpace = THREE.NoColorSpace; map.needsUpdate = true; } // the pictures' own colours, as everywhere in the probe
    const neu = new THREE.MeshBasicMaterial({ map, color: map ? 0xffffff : m.color, side: THREE.FrontSide });
    neu.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGitter;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wPos = modelMatrix * vec4(transformed, 1.0); vGitter = vec2(wPos.x, -wPos.z);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGitter; uniform vec4 u_rechteck; uniform vec3 u_dunst; uniform vec3 u_farbe;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          vec2 mitte = 0.5 * (u_rechteck.xy + u_rechteck.zw), halb = 0.5 * (u_rechteck.zw - u_rechteck.xy);
          vec2 aussen = abs(vGitter - mitte) - halb;
          if (halb.x > 0.0 && aussen.x < 0.0 && aussen.y < 0.0) discard; // the quarter is ours
          float d = length(max(aussen, 0.0));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, u_farbe, u_dunst.z * smoothstep(u_dunst.x, u_dunst.y, d));`);
    };
    neu.customProgramCacheKey = () => 'boni-kachel';
    return neu;
  };
  tiles.addEventListener('load-model', ({ scene: s }) => s.traverse((o) => { if (o.material) { const alt = o.material; o.material = kleide(alt); alt.dispose(); } }));
  tiles.addEventListener('dispose-model', ({ scene: s }) => s.traverse((o) => { if (o.material) o.material.dispose(); }));
  let fehler = null;
  tiles.addEventListener('load-error', ({ error }) => { if (!fehler) { fehler = error; melde(`Google-3D-Kacheln nicht geladen: ${error?.message ?? error}`); } });

  let kamera = null, an = true;
  return {
    get boden() { return boden; }, get fehler() { return fehler; }, tiles,
    an(ja) { an = ja; tiles.group.visible = ja; },
    get istAn() { return an; },
    /** The approach (erde3.js): while the quarter is not drawn yet, no hole over it and no haze round it. */
    flug(ja) { u.u_rechteck.value.set(...(ja || !rechteck ? [0, 0, 0, 0] : rechteck)); u.u_dunst.value.z = ja ? 0 : KACHELN.dunst[2]; },
    /** Je Bild vor dem Zeichnen: Kamera melden, Kacheln nachladen. */
    takt(k) {
      if (!an) return;
      if (k !== kamera) { if (kamera) tiles.deleteCamera(kamera); tiles.setCamera(k); kamera = k; }
      tiles.setResolutionFromRenderer(k, renderer);
      k.updateMatrixWorld();
      tiles.update();
    },
    quellen: () => quellenText(tiles.getAttributions?.() ?? []),
    quellenBilder: () => quellenBilder(tiles.getAttributions?.() ?? []), // (the logo the tiles' terms ask for)
    info: () => ({ geladen: tiles.stats?.loaded ?? null, sichtbar: tiles.visibleTiles?.size ?? null, laden: tiles.stats?.downloading ?? null, boden }),
  };
}
