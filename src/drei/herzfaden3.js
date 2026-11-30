// Der Herzfaden (Welle 2a, Paket H): die Führungslinie der Geschichte. Ein schmaler roter Lichtfaden liegt am Boden
// entlang der Straßen zum Ziel, kleine Pixel-Herzen wandern im Takt des Herzschlags darauf zum Ziel hin, der Faden wird
// heller, je näher das Kind kommt. Liegt das Ziel außerhalb des Bildes, zeigt ein kleines Pixel-Herz am Bildrand die
// Richtung. Ein Netz für den Faden, Instanzen für die Herzen; alle Maße in lokalen Metern (Ost, Nord, Hoch), die Teile
// unter „rein“ rechnen ohne Browser (tests/herzfaden.test.mjs). Keine Bilder: das Herz ist dasselbe Pixelbild wie das
// Kreidemotiv „herz“ des Bodens (src/welt/bodenzier.js, MOTIVE), hier als Punktmuster.
import { herzschlag } from './puck3.js';

/** Das Pixel-Herz (wie das Kreideherz des Bodens): '#' Strich, 'o' Füllung, '.' leer. */
export const HERZ = [
  '.###...###.',
  '#ooo#.#ooo#',
  '#oooo#oooo#',
  '#ooooooooo#',
  '.#ooooooo#.',
  '..#ooooo#..',
  '...#ooo#...',
  '....#o#....',
  '.....#.....',
];
const ROT = '#e8242c', FUELLUNG = '#ff7f86';

// ---------------------------------------------------------------- rein

/** The trail every `schritt` metres at most (corners kept): { p: [[x, y]], s: [metres from the first] }. */
export function verdichte(pfad, schritt = 3, max = 600) {
  const p = [], s = [];
  let lauf = 0;
  for (let i = 0; i < pfad.length; i++) {
    if (i) {
      const a = pfad[i - 1], b = pfad[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / schritt));
      for (let k = 1; k <= n; k++) { const t = k / n; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); s.push(lauf + l * t); }
      lauf += l;
    } else { p.push([...pfad[0]]); s.push(0); }
  }
  if (p.length > max) { const k = Math.ceil(p.length / max); return { p: p.filter((_, i) => i % k === 0 || i === p.length - 1), s: s.filter((_, i) => i % k === 0 || i === s.length - 1) }; }
  return { p, s };
}

/** The point at `s` metres along a trail given by `v = verdichte(...)`, or null beyond its ends. */
export function punktBei(v, s) {
  const { p, s: l } = v;
  if (!p.length || s < 0 || s > l.at(-1)) return null;
  let i = 0; while (i < l.length - 2 && l[i + 1] < s) i++;
  const d = l[i + 1] - l[i] || 1, t = Math.max(0, Math.min(1, (s - l[i]) / d));
  return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t];
}

/** The strip's vertices: for every point two (side −1, +1) with the normal of the path there. */
export function streifen(v) {
  const { p } = v, n = p.length, pos = new Float32Array(n * 6), seite = new Float32Array(n * 6), laenge = new Float32Array(n * 2), index = [];
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    for (let k = 0; k < 2; k++) {
      const j = i * 2 + k;
      pos.set([p[i][0], p[i][1], 0], j * 3);
      seite.set([-ty, tx, k ? 1 : -1], j * 3);
      laenge[j] = v.s[i];
    }
    if (i < n - 1) { const j = i * 2; index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  }
  return { pos, seite, laenge, index };
}

/** How bright the thread is: 0 far from the goal … 1 at it (`rest` metres to go). */
export const hellDurch = (rest, fern = 200) => Math.max(0, Math.min(1, 1 - rest / fern));

/**
 * The hearts on the thread at second `t`: they jump on at each beat of the heart (a pulse of the puck: herzschlag) and
 * ease on. Returns the distances along the trail (metres), within [`ab`, `ab` + `lang`], at most `max`.
 */
export function herzStrecken(t, ab, { abstand = 9, lang = 144, max = 16, takt = 1.15 } = {}) {
  const ph = t / takt, schub = abstand * (Math.floor(ph) + (() => { const f = ph - Math.floor(ph), k = Math.min(1, f / 0.4); return k * k * (3 - 2 * k); })());
  const aus = [];
  for (let k = Math.ceil((ab - schub) / abstand); aus.length < max; k++) {
    const s = k * abstand + schub;
    if (s > ab + lang) break;
    if (s >= ab + 1.5) aus.push(s);
  }
  return aus;
}

/** Where on the edge of a picture `w` × `h` the pointer sits for the direction (dx, dy) on the screen (y down) from the middle; `rand` pixels in, `unten` more at the bottom. */
export function randPunkt(dx, dy, w, h, { rand = 44, unten = 110, oben = 64 } = {}) {
  const cx = w / 2, cy = h / 2, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  const hx = cx - rand, hy = uy > 0 ? cy - unten : cy - oben, hyOben = cy - oben;
  const tx = ux ? hx / Math.abs(ux) : Infinity, ty = uy ? (uy > 0 ? hy : hyOben) / Math.abs(uy) : Infinity, t = Math.min(tx, ty);
  return { x: cx + ux * t, y: cy + uy * t };
}

/** Sizes in metres for a view that shows `pxm` pixels to the metre: the thread's width, a heart's width, the distance of the hearts (about 150 px apart on the screen, in steps of two). */
export function masse(pxm) {
  const p = Math.max(0.05, pxm || 40);
  return { breite: Math.max(0.6, Math.min(12, 10 / p)), herz: Math.max(0.9, Math.min(16, 38 / p)), raster: 4 * Math.pow(2, Math.max(0, Math.ceil(Math.log2(150 / (4 * p))))) };
}

/** Screen up on the ground for the camera's screen right `rechts` (both local metres, unit vectors). */
export const vorAus = (rechts) => [-rechts[1], rechts[0]];

// ---------------------------------------------------------------- Browser

function herzBild(dokument, px = 1) {
  const c = dokument.createElement('canvas'); c.width = 11 * px; c.height = 9 * px;
  const g = c.getContext('2d');
  HERZ.forEach((z, y) => [...z].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = ch === '#' ? ROT : FUELLUNG; g.fillRect(x * px, y * px, px, px); }));
  return c;
}

/**
 * The thread. `THREE`; returns { mesh (a group for the stage), setzeWeg(punkte lokal | null), takt(dt, zustand), randzeiger,
 * entferne() }. `takt(dt, { ab: [x, y] lokal (the child), s: metres of the child along the trail, rechts: [x, y] (screen
 * right on the ground), pxm: screen pixels to the metre at the child, sichtbar })`.
 */
export function herzfaden(THREE, { dokument = document } = {}) {
  const gruppe = new THREE.Group(); gruppe.renderOrder = 4;
  // ---- the thread: one mesh, a strip whose width follows the camera's distance
  const uf = { u_breite: { value: 0.5 }, u_ab: { value: 0 }, u_hell: { value: 0 }, u_puls: { value: 0 }, u_deckung: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uf, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute vec3 seite; attribute float laenge; uniform float u_breite; varying float v_q; varying float v_l;
      void main() { v_q = seite.z; v_l = laenge; vec2 p = position.xy + seite.xy * seite.z * u_breite * 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.07, 1.0); }`,
    fragmentShader: `uniform float u_ab; uniform float u_hell; uniform float u_puls; uniform float u_deckung; varying float v_q; varying float v_l;
      void main() { if (v_l < u_ab - 1.0) discard;
        float an = smoothstep(u_ab - 1.0, u_ab + 5.0, v_l), kern = 1.0 - smoothstep(0.55, 1.0, abs(v_q)), glut = 1.0 - smoothstep(0.0, 0.55, abs(v_q));
        vec3 farbe = mix(vec3(0.78, 0.06, 0.12), vec3(1.0, 0.42, 0.38), 0.25 + 0.55 * u_hell + 0.2 * u_puls) + vec3(0.25) * glut * u_hell;
        gl_FragColor = vec4(farbe, kern * an * u_deckung * (0.72 + 0.28 * u_hell) * (0.9 + 0.1 * u_puls)); }`,
  });
  let netz = null, strecke = null;
  // ---- the hearts: instances (x, y, size, alpha), flat on the ground, upright to the camera
  const MAX = 16;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const ort = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); ort.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('ort', ort); g.instanceCount = MAX;
  const tex = new THREE.CanvasTexture(herzBild(dokument, 1)); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  const hu = { u_karte: { value: tex }, u_rechts: { value: new THREE.Vector2(1, 0) }, u_vor: { value: new THREE.Vector2(0, 1) }, u_kipp: { value: 1 } };
  const herzMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: hu, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: `attribute vec4 ort; uniform vec2 u_rechts; uniform vec2 u_vor; uniform float u_kipp; varying vec2 v_uv; varying float v_a;
      void main() { v_uv = uv; v_a = ort.w; // (u_kipp 1: lying on the ground, seen from above; 0: standing upright, seen from the side)
        vec2 p = ort.xy + (position.x * u_rechts + position.y * u_vor * u_kipp) * ort.z;
        float h = 0.09 + (1.0 - u_kipp) * (position.y + 0.5) * ort.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, h, 1.0); }`,
    fragmentShader: `uniform sampler2D u_karte; varying vec2 v_uv; varying float v_a;
      void main() { vec4 c = texture2D(u_karte, v_uv); if (c.a < 0.5 || v_a <= 0.01) discard; gl_FragColor = vec4(c.rgb, c.a * v_a); }`,
  });
  const herzen = new THREE.Mesh(g, herzMat); herzen.frustumCulled = false; herzen.renderOrder = 5; gruppe.add(herzen);
  for (let i = 0; i < MAX; i++) ort.array[i * 4 + 3] = 0;

  // ---- the pointer at the edge of the picture (a heart; its style here, no style sheet)
  const zeiger = dokument.createElement('canvas'); zeiger.width = 11; zeiger.height = 9;
  zeiger.getContext('2d').drawImage(herzBild(dokument, 1), 0, 0);
  Object.assign(zeiger.style, { position: 'fixed', left: '0', top: '0', width: '44px', height: '36px', marginLeft: '-22px', marginTop: '-18px', imageRendering: 'pixelated', pointerEvents: 'none', zIndex: '4', display: 'none', filter: 'drop-shadow(0 2px 0 #0007)' });
  zeiger.setAttribute('aria-hidden', 'true');
  dokument.body.appendChild(zeiger);
  let zeigerAn = false, zeit = 0;

  return {
    mesh: gruppe,
    /** A new way (lokal [[x, y], …], starting at the child) or none. */
    setzeWeg(punkte) {
      if (netz) { netz.removeFromParent(); netz.geometry.dispose(); netz = null; }
      strecke = null;
      if (!Array.isArray(punkte) || punkte.length < 2) return;
      strecke = verdichte(punkte, 3);
      const st = streifen(strecke), geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(st.pos, 3)); geo.setAttribute('seite', new THREE.BufferAttribute(st.seite, 3)); geo.setAttribute('laenge', new THREE.BufferAttribute(st.laenge, 1));
      geo.setIndex(st.index);
      netz = new THREE.Mesh(geo, material); netz.frustumCulled = false; netz.renderOrder = 4; gruppe.add(netz);
    },
    get laenge() { return strecke?.s.at(-1) ?? 0; },
    /** Each frame. `sichtbar` false: nothing (a conversation, the builder, the house choice: the pointer is gone then). */
    takt(dt, { s = 0, rechts = [1, 0], pxm = 40, sichtbar = true, zeigerDarf = true, kipp = 1, zielBild = null, zielRichtung = null, bild = { w: innerWidth, h: innerHeight } } = {}) {
      zeit += dt;
      const an = sichtbar && !!strecke;
      gruppe.visible = an;
      if (an) {
        const rest = Math.max(0, strecke.s.at(-1) - s), puls = herzschlag(zeit);
        uf.u_ab.value = s; uf.u_hell.value = hellDurch(rest); uf.u_puls.value = puls;
        const m = masse(pxm); uf.u_breite.value = m.breite;
        uf.u_deckung.value = rest < 3 ? Math.max(0, rest / 3) : 1; // (at the goal the thread ends softly)
        hu.u_rechts.value.set(rechts[0], rechts[1]); hu.u_vor.value.set(...vorAus(rechts)); hu.u_kipp.value += (Math.max(0, Math.min(1, kipp)) - hu.u_kipp.value) * Math.min(1, dt * 6);
        const raster = m.raster, gr = m.herz * (1 + 0.28 * puls);
        const strecken = herzStrecken(zeit, s, { abstand: raster, lang: raster * MAX, max: MAX });
        for (let i = 0; i < MAX; i++) {
          const p = i < strecken.length ? punktBei(strecke, strecken[i]) : null;
          if (!p) { ort.array[i * 4 + 3] = 0; continue; }
          const aus = Math.min(1, (strecken[i] - s) / 6, (strecke.s.at(-1) - strecken[i]) / 6 + 0.001);
          ort.array.set([p[0], p[1], gr, Math.max(0, aus)], i * 4);
        }
        ort.needsUpdate = true;
      }
      // the pointer: only when the goal is out of the picture
      let p = null;
      if (an && zeigerDarf) {
        const ausserhalb = !zielBild || zielBild.x < 8 || zielBild.x > bild.w - 8 || zielBild.y < 8 || zielBild.y > bild.h - 8;
        if (ausserhalb && zielRichtung) p = randPunkt(zielRichtung[0], zielRichtung[1], bild.w, bild.h);
      }
      if (p) {
        const k = 1 + 0.18 * herzschlag(zeit);
        zeiger.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) scale(${k.toFixed(3)})`;
        if (!zeigerAn) { zeiger.style.display = 'block'; zeigerAn = true; }
      } else if (zeigerAn) { zeiger.style.display = 'none'; zeigerAn = false; }
    },
    get randzeiger() { return zeigerAn; },
    /** For the browser tests: how the hearts are laid out now. */
    get lage() { return { kipp: hu.u_kipp.value, rechts: hu.u_rechts.value.toArray(), vor: hu.u_vor.value.toArray(), herzen: Array.from(ort.array).filter((_, i) => i % 4 === 3 && ort.array[i] > 0).length }; },
    entferne() { zeiger.remove(); netz?.geometry.dispose(); g.dispose(); tex.dispose(); material.dispose(); herzMat.dispose(); gruppe.removeFromParent(); },
  };
}
