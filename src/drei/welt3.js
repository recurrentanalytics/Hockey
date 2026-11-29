// Probe: der Boni mit Three.js statt CesiumJS (welt-three.html). Dieselben Daten, Regeln und Bilder wie die Welt
// (src/welt/welt.js): Luftbild, Häuser mit Fassaden, Bäume, die Leute der Szene, die Spielfigur mit ihrer Physik.
// Neu ist nur, wer zeichnet: keine Erdkugel, keine Kachel-Mischung, kein Entity-System, sondern eine kleine feste
// Szene in Metern um den Platz. Ziel: auf dem Handy messen, ob das flüssig läuft (?fps), bevor wir umziehen.
// Ansichten: Fahren (hinter der Figur) und Iso (orthografisch, wie Grafik B); V wechselt, Q/E drehen in Iso.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { baueHaeuser3 } from './haeuser3.js';
import { spriteBatch } from './figuren3.js';
import { ladeLuftbild } from '../welt/luftbild.js';
import { hain, haltAbstand, kronenkarte, KAMERA } from '../welt/baeume.js';
import { usable } from '../welt/bibliothek.js';
import { ladeSzenen, aufgeloest, besetzung } from '../welt/szene.js';
import { baueHindernisse } from '../welt/hindernisse.js';
import { schritt, neigungBei } from '../welt/spieler.js';
import { amBoden } from '../welt/rig.js';
import { ISO, richtung, sichtBreite } from '../welt/iso.js';
import { padRichtung, glaette } from '../welt/bedienung.js';
import { ladeBild } from '../welt/bild.js';
import { ausschnitt, tokenAufGeraet, KACHELN } from './kacheln3.js';
import { starteSpiel3 } from './spiel3.js';
import { aufDemPlatz } from '../welt/hindernisse.js';
import ORT from '../../locations/boni/ort.js';

const Q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const melde = (t) => { const m = $('meldung'); if (m) { m.textContent = t; m.hidden = !t; } };

async function main() {
  melde('Lade …');
  const GEO = new URL('../../locations/boni/geo/', import.meta.url), ASSETS = new URL('../../assets/', import.meta.url);
  const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); });
  const [frame, gebaeude, wege, baeume, einfriedungen, platz, ausstattung, manifest, saetze, daecher, foto] = await Promise.all([
    ...['rahmen.json', 'gebaeude.geojson', 'wege.geojson', 'baeume.geojson', 'einfriedungen.geojson', 'platz.geojson', 'ausstattung.geojson'].map((f) => json(new URL(f, GEO))),
    json(new URL('manifest.json', ASSETS)), json(new URL('welt/haeuser/bausaetze.json', ASSETS)).catch(() => null), json(new URL('daecher.json', GEO)).catch(() => null), ladeLuftbild(ASSETS),
  ]);
  const [E0, N0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
  const lokal = (en) => [en[0] - E0, en[1] - N0];
  const zuLokal = ([a, b]) => [a * A[0] + b * B[0], a * A[1] + b * B[1]]; // court metres → metres east/north of the origin

  // ---- the renderer: drawn in CSS pixels (as CesiumJS does), ?aufl=0.5 draws coarser and enlarges with hard pixels
  const aufl = Math.min(1, Math.max(0.25, Number(Q.get('aufl')) || 1));
  const renderer = new THREE.WebGLRenderer({ canvas: $('drei'), antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(aufl);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the pictures' own colours, untouched (as in the CesiumJS world)
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a9c8e2');
  const welt = new THREE.Group(); welt.rotation.x = -Math.PI / 2; scene.add(welt); // inside: x east, y north, z up

  // ---- the ground: the place's own aerial photo, as one picture (it lies in the same UTM grid as everything else).
  // With the Google tiles only the part over the drawn quarter shows (bodenAuf): round it lies Google's city.
  const [uw, us, ue, un] = foto.meta.utm32;
  const fotoTextur = new THREE.Texture(foto.img); fotoTextur.colorSpace = THREE.NoColorSpace; fotoTextur.anisotropy = 4; fotoTextur.needsUpdate = true;
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fotoTextur }));
  boden.position.z = -0.02;
  welt.add(boden);
  /** The photo over a rectangle in metres round the court ([w, s, e, n]); null: the whole photo. */
  function bodenAuf(r) {
    const [w, s, e, n] = r ?? [uw - E0, us - N0, ue - E0, un - N0];
    const g = new THREE.PlaneGeometry(e - w, n - s), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + (w + e) / 2 + E0 - uw) / (ue - uw), (p.getY(i) + (s + n) / 2 + N0 - us) / (un - us));
    boden.geometry.dispose(); boden.geometry = g;
    boden.position.x = (w + e) / 2; boden.position.y = (s + n) / 2;
  }
  bodenAuf(null);
  // ---- the court: the same model as in the CesiumJS world (assets/intro/boni_platz.glb), turned onto the court's axes
  new GLTFLoader().loadAsync(new URL('intro/boni_platz.glb', ASSETS).href).then((g) => {
    const m = g.scene;
    // glTF is y-up; its x runs along the court (axis a), its -z across (axis b): as CesiumJS places it (welt.js, modellMatrix)
    m.matrixAutoUpdate = false;
    m.matrix.set(A[0], 0, -B[0], 0, 0, 1, 0, 0.03, -A[1], 0, B[1], 0, 0, 0, 0, 1);
    m.traverse((o) => { if (o.isMesh) { const alt = o.material, map = alt.map; if (map) map.colorSpace = THREE.NoColorSpace; o.material = new THREE.MeshBasicMaterial({ map, color: map ? 0xffffff : alt.color, alphaTest: alt.alphaTest || (alt.transparent ? 0.5 : 0), transparent: false, side: alt.side }); } });
    scene.add(m);
  }).catch((e) => console.error('Platzmodell:', e));
  // ---- the houses: same meshes, same kits, same shader
  const haeuser = baueHaeuser3({ THREE, gebaeude, wege, daecher, frame, saetze, basis: new URL('welt/haeuser/', ASSETS) });
  welt.add(haeuser.gruppe);
  // ---- the trees: one batch per species, the summer picture
  const baumArten = usable(manifest, false).filter((a) => a.place.layer === 'baeume');
  const krKarte = await kronenkarte(new URL('intro/boni_schatten_hoehen.png', ASSETS).href);
  const hausRinge = gebaeude.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []).map((v) => v[0]));
  const baumListe = haltAbstand(hain(baeume.features, frame, baumArten, krKarte, { sperre: (a, b) => Math.abs(a) < 13.4 && Math.abs(b) < 9.8 }), hausRinge,
    (art) => { const a = baumArten.find((x) => x.id === art); return a ? a.frame.w / a.frame.h : 0.8; }, frame);
  const batches = [], baumOrte = []; // baumOrte: each tree's batch and place, so the match can move it out of the way
  for (const a of baumArten) {
    const meine = baumListe.filter((t) => t.art === a.id);
    if (!meine.length) continue;
    const b = spriteBatch(THREE, await ladeBild(new URL(a.file, ASSETS).href), { bilder: a.frames ?? 1, anzahl: meine.length });
    meine.forEach((t, i) => { const args = { ort: [...lokal(t.en), 0], w: t.hoehe * (a.frame.w / a.frame.h), h: t.hoehe, spiegel: t.spiegeln }; b.setze(i, args); baumOrte.push({ batch: b, i, args }); });
    welt.add(b.mesh); batches.push(b);
  }
  // ---- the people of the scene: one batch per figure, their flipbooks run in the shader
  const szenen = await ladeSzenen(new URL('../../locations/boni/szenen/', import.meta.url)).catch(() => null);
  let leute = 0;
  if (szenen) {
    const name = Q.get('szene') || (() => { try { return localStorage.getItem('boni.szene'); } catch { return null; } })() || szenen.standard;
    const szene = aufgeloest(szenen.szenen[name] ? name : szenen.standard, szenen.szenen);
    const frei = new Set(manifest.assets.filter((a) => a.approved).map((a) => a.id));
    const geo = { baeume, ausstattung, einfriedungen, wege, platz };
    const wer = besetzung(szene, szenen.orte, frei, geo, frame).filter((x) => x.id.startsWith('character.') || x.id.startsWith('prop.'));
    const jeAsset = new Map();
    for (const x of wer) (jeAsset.get(x.id) ?? jeAsset.set(x.id, []).get(x.id)).push(x);
    for (const [id, liste] of jeAsset) {
      const a = manifest.assets.find((y) => y.id === id); if (!a?.worldHeight) continue;
      const b = spriteBatch(THREE, await ladeBild(new URL(a.file, ASSETS).href), { bilder: a.frames ?? 1, anzahl: liste.length });
      const breite = a.worldHeight * (a.frame.w / a.frame.h);
      liste.forEach((x, i) => b.setze(i, { ort: [...lokal(x.en), 0], w: breite, h: a.worldHeight, phase: (i * 2.7) % (a.frames ?? 1), spiegel: i % 2 === 1, fps: (a.frames ?? 1) > 1 ? 6 : 0 }));
      welt.add(b.mesh); batches.push(b); leute += liste.length;
    }
  }
  // ---- the figure: the club's skater, with the world's own physics (spieler.js, schritt) and walls (hindernisse.js)
  const figurAsset = manifest.assets.find((a) => a.id === 'character.skater.stride');
  const figur = spriteBatch(THREE, await ladeBild(new URL(figurAsset.file, ASSETS).href), { bilder: figurAsset.frames ?? 8, anzahl: 1 });
  welt.add(figur.mesh);
  const hindernisse = baueHindernisse({ gebaeude, einfriedungen, platz, frame });
  const z = { ab: [0, -2], tasten: [0, 0], ziel: null, rechts: true, faehrt: false, phase: 0, gas: 1, sprint: false };
  const fh = figurAsset.worldHeight ?? 1.44, fw = fh * (figurAsset.frame.w / figurAsset.frame.h);

  // ---- cameras: behind the figure, or isometric
  const kameraP = new THREE.PerspectiveCamera(50, 1, 0.5, 4000), kameraO = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 5000);
  let ansicht = Q.get('sicht') === 'iso' ? 'iso' : 'fahren', kurs = KAMERA.richtung, abstand = 11, dreh = 0, stufe = ISO.start;
  const rad = (g) => (g * Math.PI) / 180;
  const inSzene = ([x, y, h]) => new THREE.Vector3(x, h, -y); // east/north/up → the scene's x/y/z
  function stelleKamera() {
    const w = innerWidth, h = innerHeight, f = zuLokal(z.ab);
    if (ansicht === 'fahren') {
      const p = rad(neigungBei(abstand)), k = rad(kurs), ziel = [f[0], f[1], 1];
      const auge = [ziel[0] - Math.sin(k) * Math.cos(p) * abstand, ziel[1] - Math.cos(k) * Math.cos(p) * abstand, ziel[2] + Math.sin(p) * abstand];
      kameraP.aspect = w / h; kameraP.updateProjectionMatrix();
      kameraP.position.copy(inSzene(auge)); kameraP.lookAt(inSzene(ziel));
      return kameraP;
    }
    const hd = rad(richtung(frame.kompassrichtung_b_grad, dreh)), p = rad(ISO.neigung), breite = sichtBreite(w, ISO.stufen[stufe]);
    breiteJetzt = breite;
    const weit = Math.max(900, breite * 1.5); // far enough back that the lower edge of a wide view is not behind the eye
    const auge = [f[0] - Math.sin(hd) * Math.cos(p) * weit, f[1] - Math.cos(hd) * Math.cos(p) * weit, Math.sin(p) * weit];
    Object.assign(kameraO, { left: -breite / 2, right: breite / 2, top: (breite * h) / w / 2, bottom: -(breite * h) / w / 2, near: 1, far: weit + (kacheln?.istAn ? KACHELN.fern : 5000) });
    kameraO.updateProjectionMatrix();
    kameraO.position.copy(inSzene(auge)); kameraO.lookAt(inSzene([f[0], f[1], 0]));
    return kameraO;
  }
  let breiteJetzt = 0;
  // ---- the match on the court (spiel3.js): the game's own see-through canvas over this scene, its fixed camera
  let kacheln = null; // the Google tiles, once loaded (further down)
  const spiel = starteSpiel3({ THREE, ort: ORT, A, B, zuLokal, inSzene, baeume: baumOrte, fern: () => (kacheln?.istAn ? KACHELN.fern : 4000),
    beiWechsel: (an) => { document.body.classList.toggle('imspiel', an); gedrueckt.clear(); padZiel = [0, 0]; } });
  const bildKurs = () => (ansicht === 'fahren' ? kurs : richtung(frame.kompassrichtung_b_grad, dreh));

  // ---- input: keys, the touch pad, dragging to turn, the wheel to zoom
  const gedrueckt = new Set();
  addEventListener('keydown', (e) => {
    if (spiel.imSpiel) return; // the game reads the keys itself
    if (e.key === 'Enter' && !e.repeat && aufDemPlatz(z.ab) && !e.target?.closest?.('button')) { spiel.betrete(); return; }
    gedrueckt.add(e.code);
    if (e.key === 'v' || e.key === 'V') ansicht = ansicht === 'fahren' ? 'iso' : 'fahren';
    if (ansicht === 'iso' && (e.key === 'q' || e.key === 'Q')) dreh -= 1;
    if (ansicht === 'iso' && (e.key === 'e' || e.key === 'E')) dreh += 1;
    if (ansicht === 'iso' && (e.key === '+' || e.key === '=')) stufe = Math.min(ISO.stufen.length - 1, stufe + 1);
    if (ansicht === 'iso' && e.key === '-') stufe = Math.max(0, stufe - 1);
    if (/^Arrow/.test(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => gedrueckt.delete(e.code));
  const taste = () => [(gedrueckt.has('ArrowRight') || gedrueckt.has('KeyD') ? 1 : 0) - (gedrueckt.has('ArrowLeft') || gedrueckt.has('KeyA') ? 1 : 0), (gedrueckt.has('ArrowUp') || gedrueckt.has('KeyW') ? 1 : 0) - (gedrueckt.has('ArrowDown') || gedrueckt.has('KeyS') ? 1 : 0)];
  let padZiel = [0, 0], padWert = [0, 0];
  const pad = $('fahrpad');
  if (pad) {
    let finger = null;
    const setze = (ev) => { const r = pad.getBoundingClientRect(), rad2 = r.width / 2; padZiel = padRichtung(ev.clientX - r.left - rad2, ev.clientY - r.top - rad2, rad2 * 0.8); };
    pad.addEventListener('pointerdown', (ev) => { finger = ev.pointerId; pad.setPointerCapture?.(ev.pointerId); setze(ev); ev.preventDefault(); });
    pad.addEventListener('pointermove', (ev) => { if (ev.pointerId === finger) setze(ev); });
    for (const art of ['pointerup', 'pointercancel']) pad.addEventListener(art, (ev) => { if (ev.pointerId === finger) { finger = null; padZiel = [0, 0]; } });
  }
  let zug = null;
  $('drei').addEventListener('pointerdown', (ev) => { zug = [ev.clientX, ev.clientY]; });
  addEventListener('pointerup', () => { zug = null; });
  addEventListener('pointermove', (ev) => { if (!zug) return; if (ansicht === 'fahren') kurs = (kurs - (ev.clientX - zug[0]) * 0.3 + 360) % 360; zug = [ev.clientX, ev.clientY]; });
  $('drei').addEventListener('wheel', (ev) => { if (ansicht === 'fahren') abstand = Math.min(400, Math.max(6.5, abstand * Math.exp(ev.deltaY * 0.001))); else stufe = Math.min(ISO.stufen.length - 1, Math.max(0, stufe + (ev.deltaY < 0 ? 1 : -1))); ev.preventDefault(); }, { passive: false });
  for (const b of document.querySelectorAll('[data-sicht]')) b.onclick = () => { ansicht = b.dataset.sicht; };

  // ---- the frame: move, place the camera, draw. Nothing else runs per frame.
  const groesse = () => { renderer.setSize(innerWidth, innerHeight, false); };
  addEventListener('resize', groesse); groesse();
  let zuletzt = performance.now();
  const start = zuletzt;
  const startKnopf = $('spielstart');
  if (startKnopf) startKnopf.onclick = () => spiel.betrete();
  function bild(jetzt) {
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
    if (spiel.imSpiel) { // the match has the court: the world stands, seen through the game camera
      figur.setze(0, { ort: [0, 0, 0], w: 0, h: 0 });
      for (const b of batches) b.zeit((jetzt - start) / 1000);
      spiel.takt(); kacheln?.takt(spiel.kamera);
      renderer.render(scene, spiel.kamera);
      requestAnimationFrame(bild);
      return;
    }
    if (startKnopf) startKnopf.hidden = !aufDemPlatz(z.ab);
    padWert = glaette(padWert, padZiel, dt);
    const k = taste(), wahl = padWert[0] || padWert[1] ? padWert : k;
    z.gas = padWert[0] || padWert[1] ? Math.min(1, Math.hypot(...padWert)) : 1;
    const en = amBoden(wahl, bildKurs()); // the way on the screen, on the ground
    z.tasten = [en[0] * A[0] + en[1] * A[1], en[0] * B[0] + en[1] * B[1]];
    schritt(z, dt, baumListe, hindernisse);
    const r = rad(bildKurs()), rechtsBild = [Math.cos(r), -Math.sin(r)];
    if (Math.abs(en[0] * rechtsBild[0] + en[1] * rechtsBild[1]) > 0.1) z.rechts = en[0] * rechtsBild[0] + en[1] * rechtsBild[1] > 0;
    const f = zuLokal(z.ab);
    figur.setze(0, { ort: [f[0], f[1], 0], w: fw, h: fh, spiegel: !z.rechts, fest: z.faehrt ? Math.floor(z.phase) % (figurAsset.frames ?? 8) : 0 });
    const s = (jetzt - start) / 1000;
    for (const b of batches) b.zeit(s);
    const kam = stelleKamera();
    kacheln?.takt(kam);
    renderer.render(scene, kam);
    requestAnimationFrame(bild);
  }
  await haeuser.gemalt;
  melde('');

  // ---- the Google 3D tiles round the quarter (kacheln3.js, 3DTilesRendererJS): only with the club's Cesium token on
  // this device, never stored. ?google=0 leaves them out; the button switches them.
  const token = tokenAufGeraet(Q), knopf = $('googleKnopf'), himmel = scene.background.clone(), dunst = new THREE.Color(...KACHELN.farbe.map((v) => v / 255));
  const rechteck = ausschnitt(frame, haeuser.liste.map((h) => h.ring));
  function googleAn(ja) {
    kacheln?.an(ja);
    bodenAuf(ja ? rechteck : null);
    scene.background = ja ? dunst : himmel; // the haze becomes the sky, so the horizon melts into it
    kameraP.far = ja ? KACHELN.fern : 4000; kameraP.updateProjectionMatrix();
    if (knopf) knopf.setAttribute('aria-pressed', String(ja));
  }
  async function ladeGoogle() {
    melde('Lade Google-3D-Kacheln …');
    try {
      const { starteKacheln } = await import('./kacheln3.js');
      kacheln = await starteKacheln({ THREE, welt, scene, renderer, frame, rechteck, token, melde });
      googleAn(true);
      melde('');
    } catch (e) { console.error(e); melde('Google-3D-Kacheln nicht geladen: ' + e.message); }
  }
  if (token && knopf) {
    knopf.hidden = false;
    knopf.onclick = () => { if (!kacheln) ladeGoogle(); else googleAn(!kacheln.istAn); };
    if (Q.get('google') !== '0') ladeGoogle();
  }
  // the sources of what is on screen: Google's own line while its tiles show
  setInterval(() => { const q = kacheln?.istAn ? kacheln.quellen() : []; $('quellenGoogle').textContent = q.length ? ' · ' + q.join(' · ') : kacheln?.istAn ? ' · Google' : ''; }, 1000);
  window.welt3 = { THREE, renderer, scene, z, spiel, // lage: for the measurement (src/diag/fps.js): which view, moving, far out
    get lage() { return { imSpiel: spiel.imSpiel, ansicht: ansicht === 'iso' ? 'iso' : 'fahren', bewegt: !!z.faehrt, weit: ansicht === 'iso' ? breiteJetzt > 600 : abstand > 60 }; },
    get kacheln() { return kacheln; }, googleAn, get ansicht() { return ansicht; }, set ansicht(a) { ansicht = a; }, haeuser, leute, baeume: baumListe.length, info: () => renderer.info.render };
  document.body.classList.remove('laedt');
  requestAnimationFrame(bild);
}
main().catch((e) => { console.error(e); melde('Fehler: ' + e.message); });
