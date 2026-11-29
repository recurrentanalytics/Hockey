// The pixel world, stage 1: a real 2D pixel engine for the quarter round the Boni, in one fixed 2:1 view.
// Baked once from the same data as the 3D world (ground plan, buildings, trees, court), then drawn every frame
// into a small inner picture (PIXEL.breite × PIXEL.hoehe) that the page enlarges by whole steps: every pixel sits.
//
//   ground    the ground plan of boden.js (land use, paths, kerbs) with its textures, painted through the projection
//   court     its asphalt, the real markings (pixelboden.js, markierung), the fence and the goals
//   houses    every building as a block from its footprint and height: walls lit from the left, rows of windows,
//             a roof; each house is baked once into its own little picture
//   trees     the mapped trees as the art library's sprites, at their own pixel size
//   figure    the roaming figure (arrow keys or WASD, in screen directions); walls stop it (hindernisse.js)
// Things are drawn back to front by their depth on the screen. Open: pixelwelt.html; docs/PIXELWELT.md.
import { PIXEL, zuSchirm, matrix, vomSchirm, ganz, sichtbareWaende, tiefe } from './projektion.js';
import { bodenplan } from '../welt/boden.js';
import { markierung } from '../welt/pixelboden.js';
import { baueHindernisse, loese } from '../welt/hindernisse.js';
import { streuung } from '../bau/streuung.js';

const RADIUS = 150;           // metres round the court that are baked
const KONTUR = '#2a1d1a';
const WAENDE = ['#e8dcc0', '#d9c79a', '#c9a57a', '#e2b8a0', '#b9b3a4', '#f0e2c8', '#c8553d', '#d7c3a5'];
const DAECHER = ['#8a3324', '#a34d24', '#6b4a2f', '#5d5a57', '#7d3a2c'];

const ladeBild = (url) => new Promise((ok, fehler) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fehler(new Error('Bild fehlt: ' + url)); i.src = url; });
const leinwand = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
const mal = (hex, f) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) * f); return `rgb(${v.map((x) => Math.min(255, Math.round(x))).join(',')})`; };

export async function starte({ ziel, basis = new URL('../../', import.meta.url) }) {
  const json = (p) => fetch(new URL(p, basis), { cache: 'reload' }).then((r) => r.json());
  const G = 'locations/boni/geo/';
  const [frame, gebaeude, nutzung, flaechen, wege, platz, baeume, einfriedungen, regeln, manifest] = await Promise.all(
    ['rahmen.json', 'gebaeude.geojson', 'nutzung.geojson', 'flaechen.geojson', 'wege.geojson', 'platz.geojson', 'baeume.geojson', 'einfriedungen.geojson'].map((n) => json(G + n))
      .concat([json('assets/welt/boden/boden.json'), json('assets/manifest.json')]));
  const [e0, n0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
  const zuPlatz = ([e, n]) => [(e - e0) * A[0] + (n - n0) * A[1], (e - e0) * B[0] + (n - n0) * B[1]];
  const nah = (ab) => Math.abs(ab[0]) < RADIUS && Math.abs(ab[1]) < RADIUS;
  const k = PIXEL.k;

  // ---- the world picture's frame: every point within RADIUS, and room above for the houses
  const ecken = [[-RADIUS, -RADIUS], [RADIUS, -RADIUS], [RADIUS, RADIUS], [-RADIUS, RADIUS]].map((p) => zuSchirm(p));
  const x0 = Math.min(...ecken.map((p) => p[0])), y0 = Math.min(...ecken.map((p) => p[1])) - 40 * k * PIXEL.hoch;
  const W = Math.max(...ecken.map((p) => p[0])) - x0, H = Math.max(...ecken.map((p) => p[1])) - y0;
  const bild = (p, z = 0) => { const [x, y] = zuSchirm(p, z); return [x - x0, y - y0]; }; // court metres → pixel of the world picture

  // ---- 1. the ground: the plan of boden.js, painted through the projection (UTM → court metres → screen in one affine map)
  const boden = leinwand(W, H), g = boden.getContext('2d');
  g.imageSmoothingEnabled = false;
  const texturen = Object.fromEntries(await Promise.all(Object.entries(regeln.texturen).map(async ([name, t]) => [name, await ladeBild(new URL('assets/welt/boden/' + t.datei, basis).href)])));
  const muster = Object.fromEntries(Object.entries(texturen).map(([name, b]) => { const m = g.createPattern(b, 'repeat'); m.setTransform(new DOMMatrix().scale(1 / regeln.px_je_m)); return [name, m]; }));
  const [ma, mb, mc, md] = matrix(k);
  // UTM metres → court metres is a rotation; combined with the projection: one setTransform
  const utm = (fn) => {
    g.save();
    // court (a, b) = R · (e − e0, n − n0); screen = M · (a, b) − (x0, y0)
    const r = [A[0], A[1], B[0], B[1]];
    const m11 = ma * r[0] + mc * r[2], m12 = mb * r[0] + md * r[2], m21 = ma * r[1] + mc * r[3], m22 = mb * r[1] + md * r[3];
    g.setTransform(m11, m12, m21, m22, -m11 * e0 - m21 * n0 - x0, -m12 * e0 - m22 * n0 - y0);
    fn(); g.restore();
  };
  const plan = bodenplan({ nutzung, flaechen, wege, platz }, regeln);
  const pfad = (ringe, zu) => { const p = new Path2D(); for (const ring of ringe) { ring.forEach(([e, n], i) => (i ? p.lineTo(e, n) : p.moveTo(e, n))); if (zu) p.closePath(); } return p; };
  const fahrbahn = pfad(plan.fahrbahn.flat(), true);
  const mittelfarbe = (name, hell = 1) => { const c = leinwand(texturen[name].width, texturen[name].height), cg = c.getContext('2d'); cg.drawImage(texturen[name], 0, 0); const d = cg.getImageData(0, 0, c.width, c.height).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) s[j] += d[i + j]; return `rgb(${s.map((v) => Math.min(255, Math.round((v / (d.length / 4)) * hell))).join(',')})`; };
  g.fillStyle = '#5d5a57'; g.fillRect(0, 0, W, H);
  utm(() => {
    for (const s of plan.schritte) {
      if (s.art === 'loch') continue; // the court gets its own floor below
      if (s.art === 'linie') {
        g.save(); if (s.in === 'fahrbahn') g.clip(fahrbahn, 'evenodd');
        g.strokeStyle = s.textur ? muster[s.textur] : mittelfarbe(s.farbeVon, s.hell ?? 1); g.lineWidth = s.breite; g.lineJoin = 'round'; g.lineCap = s.kappe;
        for (const l of s.linien) g.stroke(pfad([l], false));
        g.restore();
      } else { g.fillStyle = muster[s.textur]; for (const v of s.vielecke) g.fill(pfad(v, true), 'evenodd'); }
    }
  });
  // the court: asphalt, its real markings, pixel by pixel in court metres
  {
    const sp = 0.125;
    for (let a = -13.2; a <= 13.2; a += sp) for (let b = -9.6; b <= 9.6; b += sp) {
      const linie = markierung(a, b, 0.25), [x, y] = bild([a, b]);
      g.fillStyle = linie ? `rgb(${linie.join(',')})` : Math.abs(a) > 12.6 || Math.abs(b) > 9 ? '#7d7868' : (streuung(`${Math.round(a * 4)}|${Math.round(b * 4)}`) < 0.15 ? '#5d5a57' : '#6d6a66');
      g.fillRect(Math.round(x), Math.round(y), 2, 1);
    }
  }

  // ---- 2. what stands: houses, trees, the fence; each with its depth
  const stehen = [];
  // houses: a block per footprint, walls lit from the left, rows of windows, a flat roof
  for (const f of gebaeude.features) {
    if (f.properties.art === 'Bauteil') continue;
    const vielecke = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
    for (const v of vielecke) {
      const ring = v[0].map(zuPlatz);
      if (!ring.some(nah)) continue;
      const h = f.properties.hoehe_m ?? 10, id = f.properties.oid ?? JSON.stringify(ring[0]);
      const wand = WAENDE[Math.floor(streuung(`${id}|wand`) * WAENDE.length)], dach = DAECHER[Math.floor(streuung(`${id}|dach`) * DAECHER.length)];
      const punkte = ring.flatMap((p) => [bild(p), bild(p, h)]);
      const bx0 = Math.floor(Math.min(...punkte.map((p) => p[0]))) - 1, by0 = Math.floor(Math.min(...punkte.map((p) => p[1]))) - 1;
      const c = leinwand(Math.max(...punkte.map((p) => p[0])) - bx0 + 2, Math.max(...punkte.map((p) => p[1])) - by0 + 2), cg = c.getContext('2d', { willReadFrequently: true });
      const hier = (p, z) => { const [x, y] = bild(p, z); return [x - bx0, y - by0]; };
      const flaeche = (pts, farbe) => { cg.beginPath(); pts.forEach(([x, y], i) => (i ? cg.lineTo(x, y) : cg.moveTo(x, y))); cg.closePath(); cg.fillStyle = farbe; cg.fill(); };
      // the walls the camera sees, far ones first
      const waende = sichtbareWaende(ring).sort((i, j) => tiefe(ring[i]) + tiefe(ring[i + 1]) - tiefe(ring[j]) - tiefe(ring[j + 1]));
      for (const i of waende) {
        const p = ring[i], q = ring[i + 1], richtungA = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]);
        const farbe = mal(wand, richtungA ? 1.0 : 0.78); // light from the left: the faces along a in the light
        flaeche([hier(p, 0), hier(q, 0), hier(q, h), hier(p, h)], farbe);
        // windows: a row every storey, one every 3 m along the wall
        const lang = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(lang / 3);
        for (let s = 0; s < Math.floor((h - 1) / 3); s++) for (let w = 0; w < n; w++) {
          const t = (w + 0.5) / n, m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [x, y] = hier(m, 1.2 + s * 3 + 1.4);
          cg.fillStyle = KONTUR; cg.fillRect(Math.round(x) - 2, Math.round(y) - 3, 4, 6);
          cg.fillStyle = streuung(`${id}|${i}|${s}|${w}`) < 0.2 ? '#cfe3ec' : '#4f6b7d'; cg.fillRect(Math.round(x) - 1, Math.round(y) - 2, 2, 4);
        }
        // the wall's foot and edges, drawn
        cg.strokeStyle = KONTUR; cg.lineWidth = 1;
        for (const [u, v] of [[hier(p, 0), hier(q, 0)], [hier(p, 0), hier(p, h)], [hier(q, 0), hier(q, h)]]) { cg.beginPath(); cg.moveTo(u[0] + 0.5, u[1] + 0.5); cg.lineTo(v[0] + 0.5, v[1] + 0.5); cg.stroke(); }
      }
      // the roof
      const oben = ring.map((p) => hier(p, h));
      flaeche(oben, dach);
      // roof tiles: rows of darker pixels along axis a, clipped to the roof
      cg.save(); cg.beginPath(); oben.forEach(([x, y], i) => (i ? cg.lineTo(x, y) : cg.moveTo(x, y))); cg.closePath(); cg.clip();
      cg.fillStyle = mal(dach, 0.78);
      const rx0 = Math.min(...oben.map((v) => v[0])), rx1 = Math.max(...oben.map((v) => v[0])), ry0 = Math.min(...oben.map((v) => v[1])), ry1 = Math.max(...oben.map((v) => v[1]));
      for (let y = Math.floor(ry0); y <= ry1; y++) for (let x = Math.floor(rx0); x <= rx1; x++) if ((((x >> 1) + y) % 4 === 0) || (((x >> 1) - y) % 8 === 0 && y % 2 === 0)) cg.fillRect(x, y, 1, 1);
      cg.restore();
      cg.strokeStyle = KONTUR; cg.beginPath(); oben.forEach(([x, y], i) => (i ? cg.lineTo(x + 0.5, y + 0.5) : cg.moveTo(x + 0.5, y + 0.5))); cg.closePath(); cg.stroke();
      stehen.push({ bild: c, x: bx0, y: by0, tiefe: Math.max(...ring.map(tiefe)), haus: true });
    }
  }
  // trees: the mapped ones, as the art library's tree sprites at their own size, foot on the spot
  const baumArten = manifest.assets.filter((a) => a.approved && a.place?.layer === 'baeume');
  const baumBilder = await Promise.all(baumArten.map((a) => ladeBild(new URL('assets/' + a.file, basis).href)));
  for (const f of baeume.features) {
    if (f.geometry.type !== 'Point') continue;
    const ab = zuPlatz(f.geometry.coordinates);
    if (!nah(ab) || (Math.abs(ab[0]) < 13.4 && Math.abs(ab[1]) < 9.8)) continue;
    const i = Math.floor(streuung(`${f.properties.osm}|art`) * baumArten.length), b = baumBilder[i], a = baumArten[i];
    const [x, y] = bild(ab), fuss = a.anchor ?? { x: a.frame.w / 2, y: a.frame.h - 1 };
    stehen.push({ bild: b, x: Math.round(x - fuss.x), y: Math.round(y - fuss.y), tiefe: tiefe(ab), sx: 0, sy: 0, sw: a.frame.w, sh: a.frame.h });
  }
  // the fence: posts every 2.5 m, a rail on top and at the foot, the mesh as a light screen of dark pixels
  {
    const zaun = [[-12.6, -9], [12.6, -9], [12.6, 9], [-12.6, 9], [-12.6, -9]];
    for (let s = 0; s < 4; s++) {
      const p = zaun[s], q = zaun[s + 1], lang = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const pts = [bild(p, 0), bild(q, 0), bild(q, 4), bild(p, 4)];
      const bx0 = Math.floor(Math.min(...pts.map((v) => v[0]))) - 1, by0 = Math.floor(Math.min(...pts.map((v) => v[1]))) - 1;
      const c = leinwand(Math.max(...pts.map((v) => v[0])) - bx0 + 2, Math.max(...pts.map((v) => v[1])) - by0 + 2), cg = c.getContext('2d');
      for (let t = 0; t <= lang; t += 1 / k) { const m = [p[0] + ((q[0] - p[0]) * t) / lang, p[1] + ((q[1] - p[1]) * t) / lang]; const [xa, ya] = bild(m, 0), [, yb] = bild(m, 4);
        for (let y = Math.round(yb); y <= Math.round(ya); y++) if ((Math.round(xa) + y) % 3 === 0) { cg.fillStyle = 'rgba(42,60,44,0.55)'; cg.fillRect(Math.round(xa) - bx0, y - by0, 1, 1); } }
      for (let t = 0; t <= lang + 1e-6; t += 2.5) { const m = [p[0] + ((q[0] - p[0]) * t) / lang, p[1] + ((q[1] - p[1]) * t) / lang]; const [xa, ya] = bild(m, 0), [, yb] = bild(m, 4); cg.fillStyle = '#2c4a2a'; cg.fillRect(Math.round(xa) - bx0, Math.round(yb) - by0, 1, Math.round(ya - yb)); }
      cg.strokeStyle = '#2c4a2a'; for (const z of [0, 4]) { const [u, v] = [bild(p, z), bild(q, z)]; cg.beginPath(); cg.moveTo(u[0] - bx0 + 0.5, u[1] - by0 + 0.5); cg.lineTo(v[0] - bx0 + 0.5, v[1] - by0 + 0.5); cg.stroke(); }
      stehen.push({ bild: c, x: bx0, y: by0, tiefe: Math.max(tiefe(p), tiefe(q)) - (s === 0 || s === 1 ? 0 : 0.01) });
    }
  }

  // ---- 3. the figure
  const figur = manifest.assets.find((a) => a.id === 'character.skater.stride');
  const figurBild = await ladeBild(new URL('assets/' + figur.file, basis).href);
  const welt = baueHindernisse({ gebaeude, einfriedungen, platz, frame });
  const z = { ab: [0, -4], blick: 1, phase: 0 };
  const gedrueckt = new Set();
  addEventListener('keydown', (e) => { if (/^(Arrow|Key[WASD])/.test(e.code)) { gedrueckt.add(e.code); e.preventDefault(); } });
  addEventListener('keyup', (e) => gedrueckt.delete(e.code));

  // ---- 4. every frame: move, follow, draw back to front into the small picture, enlarge by whole steps
  const ausgabe = ziel, ag = ausgabe.getContext('2d'), innen = leinwand(PIXEL.breite, PIXEL.hoehe), ig = innen.getContext('2d');
  ig.imageSmoothingEnabled = false; ag.imageSmoothingEnabled = false;
  const groesse = () => {
    const f = Math.max(1, Math.floor(Math.min(innerWidth / PIXEL.breite, innerHeight / PIXEL.hoehe)));
    ausgabe.width = PIXEL.breite * f; ausgabe.height = PIXEL.hoehe * f; ausgabe.style.width = `${PIXEL.breite * f}px`; ausgabe.style.height = `${PIXEL.hoehe * f}px`;
    ag.imageSmoothingEnabled = false; return f;
  };
  let faktor = groesse(); addEventListener('resize', () => { faktor = groesse(); });
  let zuletzt = performance.now(), bilder = 0, seit = zuletzt, fps = 0;
  const messung = { ms: 0 };
  function takt(jetzt) {
    const dt = Math.min(0.05, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
    const t0 = performance.now();
    const dx = (gedrueckt.has('ArrowRight') || gedrueckt.has('KeyD') ? 1 : 0) - (gedrueckt.has('ArrowLeft') || gedrueckt.has('KeyA') ? 1 : 0);
    const dy = (gedrueckt.has('ArrowDown') || gedrueckt.has('KeyS') ? 1 : 0) - (gedrueckt.has('ArrowUp') || gedrueckt.has('KeyW') ? 1 : 0);
    if (dx || dy) { const r = vomSchirm([dx, dy]); const vor = z.ab; z.ab = loese([z.ab[0] + r[0] * PIXEL.tempo * dt, z.ab[1] + r[1] * PIXEL.tempo * dt], vor, welt); if (dx) z.blick = dx; z.phase += dt * 10; }
    // the camera on whole pixels, the figure in the middle
    const [fx, fy] = ganz(bild(z.ab));
    const kx = fx - PIXEL.breite / 2, ky = fy - PIXEL.hoehe / 2 - 16;
    ig.fillStyle = '#2a2633'; ig.fillRect(0, 0, PIXEL.breite, PIXEL.hoehe);
    ig.drawImage(boden, kx, ky, PIXEL.breite, PIXEL.hoehe, 0, 0, PIXEL.breite, PIXEL.hoehe);
    const sichtbar = stehen.filter((s) => s.x - kx < PIXEL.breite && s.x + (s.sw ?? s.bild.width) - kx > 0 && s.y - ky < PIXEL.hoehe && s.y + (s.sh ?? s.bild.height) - ky > 0);
    const spieler = { tiefe: tiefe(z.ab) + 0.3, male: () => {
      const w = figur.frame.w, h = figur.frame.h, nr = (dx || dy) ? Math.floor(z.phase) % figur.frames : 0;
      ig.save(); if (z.blick < 0) { ig.translate(fx - kx, 0); ig.scale(-1, 1); ig.translate(-(fx - kx), 0); }
      ig.fillStyle = 'rgba(42,29,26,0.35)'; ig.fillRect(fx - kx - 6, fy - ky - 1, 12, 3);
      ig.drawImage(figurBild, nr * w, 0, w, h, fx - kx - Math.round(w / 2), fy - ky - h + 2, w, h); ig.restore(); } };
    // a house between the camera and the figure is seen through, so the figure is never lost
    const vorFigur = (s) => s.haus && s.tiefe > spieler.tiefe && fx - s.x > 0 && fx - s.x < s.bild.width && fy - 20 - s.y > 0 && fy - 20 - s.y < s.bild.height
      && s.bild.getContext('2d').getImageData(fx - s.x, fy - 20 - s.y, 1, 1).data[3] > 0;
    for (const s of [...sichtbar, spieler].sort((p, q) => p.tiefe - q.tiefe)) {
      if (s.male) s.male();
      else if (vorFigur(s)) { ig.globalAlpha = 0.35; ig.drawImage(s.bild, s.x - kx, s.y - ky); ig.globalAlpha = 1; }
      else if (s.sw) ig.drawImage(s.bild, s.sx, s.sy, s.sw, s.sh, s.x - kx, s.y - ky, s.sw, s.sh);
      else ig.drawImage(s.bild, s.x - kx, s.y - ky);
    }
    ag.drawImage(innen, 0, 0, ausgabe.width, ausgabe.height);
    messung.ms = performance.now() - t0;
    bilder++; if (jetzt - seit > 1000) { fps = (bilder * 1000) / (jetzt - seit); bilder = 0; seit = jetzt; }
    requestAnimationFrame(takt);
  }
  requestAnimationFrame(takt);
  return { get fps() { return fps; }, get ms() { return messung.ms; }, zustand: z, stehen: stehen.length, faktor: () => faktor };
}
