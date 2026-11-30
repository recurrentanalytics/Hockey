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
import { hain, haltAbstand, kronenkarte, KAMERA, baumbilder, baumstand, standName } from '../welt/baeume.js';
import { usable, fahrbahnen, vomFahrdamm, bibliotheksPlan, frameImages, ersatzfarben, flucht, spots } from '../welt/bibliothek.js';
import { ladeSzenen, aufgeloest, besetzung, reaktion, kalenderSchmuck } from '../welt/szene.js';
import { schmuckAssets } from '../welt/schmuck.js';
import { stelleSchmuck3 } from './schmuck3.js';
import { starteAnflug, kamerapfad } from '../welt/anflug.js';
import { ANFLUG_VIDEO, videoFuer, sparsam, wolkenSchleier, unterWolken, WOLKEN } from '../welt/anflugvideo.js';
import { spieleAnflugVideo3, ladeAnflugVideo, videoFov } from './anflugvideo3.js';
import { starteErde3, ankunft, flugZustand, flugTiefe } from './erde3.js';
import { starteNachmittag, HERAUSFORDERUNG, trikotFarben, bildFarben } from '../welt/nachmittag.js';
import { load as ladeSpeicher, save as speichere } from '../engine/storage.js';
import { baueHindernisse, ersetzeZusatz } from '../welt/hindernisse.js';
import { schritt, neigungBei } from '../welt/spieler.js';
import { amBoden, fuehrung, stand, sichtwinkel, breiteBei, RIG } from '../welt/rig.js';
import { ISO, richtung, sichtBreite } from '../welt/iso.js';
import { FAHREN, UEBERBLICK, stufeBei, naechsteStufe, isoName, himmelsrichtung } from '../welt/zoomstufen.js';
import { starteBedienung, naechsteAnsicht } from '../welt/bedienung.js';
import { starteRahmen, starteMeldung, padNamen } from '../welt/rahmen.js';
import { hoere, PULT } from '../welt/steuerpult.js';
import { settings, saveSettings } from '../settings.js';
import { ladeBild } from '../welt/bild.js';
import { ausschnitt, tokenAufGeraet, KACHELN } from './kacheln3.js';
import { starteSpiel3 } from './spiel3.js';
import { aufDemPlatz, PLATZ_EINGAENGE } from '../welt/hindernisse.js';
import { bodenplan, bodenMaler } from '../welt/boden.js';
import { kleinteile, bodenZier, bodenZustand } from '../welt/bodenzier.js';
import { starteUmwelt3, hausLicht, lichtFlecken, LAMPEN3 } from './umwelt3.js';
import { LEUCHT_FARBE } from '../intro/environment.js';
import { starteSchatten3 } from './schatten3.js';
import { startePassanten3 } from './passanten3.js';
import { gehwege } from '../welt/passanten.js';
import { draussen, strassen, fahrten, fahre, eiswagenDa, eiswagenFahrt, scheinwerfer } from '../welt/verkehr.js';
import { stellplaetze, besetze, fahrraeder, grundrisse } from '../welt/autos.js';
import { stelleAutos3 } from './autos3.js';
import { fensterWerte } from './fenster3.js';
import { surfaceFor, setSurface } from '../game/surface.js';
import { pixelboden } from '../welt/pixelboden.js';
import { ladeGebacken, ladeBinaer, GEBACKEN } from '../welt/gebacken.js';
const GEBACKEN_ORDNER = GEBACKEN.ordner;
import { platzmeter } from '../welt/baeume.js';
import { bodenKacheln3, pixelboden3, BODEN3 } from './boden3.js';
import { planer } from '../welt/planer.js';
import { startePuck3 } from './puck3.js';
import { starteMusik3, spielKlang } from './musik3.js';
import { loese } from '../welt/hindernisse.js';
import ORT from '../../locations/boni/ort.js';

const Q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const melde = starteMeldung(); // the one place for messages, as in the world (src/welt/rahmen.js)

async function main() {
  melde('Lade die Welt …');
  // full screen: a button from the first moment (loading, approach, title); gone once full screen or not possible
  {
    const vk = $('vollbildKnopf'), geht = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled !== false);
    const frisch = () => { if (vk) vk.hidden = !geht || !!document.fullscreenElement; };
    if (vk) vk.onclick = () => { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); };
    document.addEventListener('fullscreenchange', frisch); frisch();
  }
  let geschichte = null; // the story (geschichte3.js, ?geschichte=1), once it runs
  const GEO = new URL('../../locations/boni/geo/', import.meta.url), ASSETS = new URL('../../assets/', import.meta.url);
  // where the start is (a start that hangs says where: globalThis.BONI_LADEN, read by tools/diag/profil.mjs)
  const ladeSchritt = (n) => { globalThis.BONI_LADEN = n; };
  const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); });
  // the video of the approach starts loading now, while the world builds itself (anflugvideo3.js, ladeAnflugVideo)
  const anflugGesehen = (() => { try { return localStorage.getItem('boni.anflug') === 'gesehen'; } catch { return false; } })();
  const videoGewollt = !Q.has('sicht') && !Q.has('ohneanflug') && Q.get('anflug') !== '0' && (!anflugGesehen || Q.get('anflug') === '1') && Q.get('video') !== '0' && !Q.has('roh');
  const videoSparen = sparsam(navigator.connection), videoArt = videoGewollt ? videoFuer({ breite: innerWidth, hoehe: innerHeight, dpr: devicePixelRatio || 1, sparen: videoSparen }) : null;
  const videoVorab = videoArt ? ladeAnflugVideo(new URL(ANFLUG_VIDEO.dateien[videoArt], ASSETS).href) : null;
  let videoStand = !videoGewollt ? 'nicht gewollt' : videoSparen ? 'Daten sparen' : videoArt ? `lädt (${videoArt})` : 'keine Fassung';
  // what is baked ahead (gebacken.js): taken instead of computing it; ?backen computes everything and hands it out
  // (tools/backen/backen.mjs saves it)
  const backen = Q.has('backen'), gebacken = backen || Q.get('gebacken') === '0' ? {} : await ladeGebacken(ASSETS); // (?gebacken=0: compute it all here, to compare)
  const ausgabe = (globalThis.welt3gebacken = backen ? {} : null);
  // all work besides the frame, with a fixed budget per frame (planer.js; ?planbudget=ms to try another)
  const nebenher = planer({ budget: Number(Q.get('planbudget')) || 2 });
  // the baked results that are plain data (gebacken.js: name.json, and a picture name.png where there is one), all
  // fetched at once, side by side; ofen(name, rechne) takes one, or computes it here (and hands it out when baking)
  const vorrat = Object.fromEntries(Object.entries(gebacken).filter(([, x]) => x.datei?.endsWith('.json')).map(([k, x]) => [k, Promise.all([
    fetch(new URL(GEBACKEN_ORDNER + x.datei, ASSETS)).then((r) => (r.ok ? r.json() : null)),
    x.bild ? ladeBild(new URL(GEBACKEN_ORDNER + x.bild, ASSETS).href) : null,
  ]).then(([daten, bild]) => (daten && (!x.bild || bild) ? { daten, bild } : null)).catch(() => null)]));
  const ofen = async (name, rechne) => {
    const x = await vorrat[name]; if (x) return x.daten;
    const w = await rechne(); if (ausgabe) ausgabe[name] = { json: JSON.parse(JSON.stringify(w)) }; return w;
  };
  ladeSchritt('geodaten');
  const [frame, gebaeude, wege, baeume, einfriedungen, platz, ausstattung, nutzung, flaechen, manifest, saetze, daecher, foto, bodenRegeln] = await Promise.all([
    ...['rahmen.json', 'gebaeude.geojson', 'wege.geojson', 'baeume.geojson', 'einfriedungen.geojson', 'platz.geojson', 'ausstattung.geojson', 'nutzung.geojson', 'flaechen.geojson'].map((f) => json(new URL(f, GEO))),
    json(new URL('manifest.json', ASSETS)), json(new URL('welt/haeuser/bausaetze.json', ASSETS)).catch(() => null), json(new URL('daecher.json', GEO)).catch(() => null), ladeLuftbild(ASSETS),
    json(new URL('welt/boden/boden.json', ASSETS)).catch(() => null),
  ]);
  const [E0, N0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
  const lokal = (en) => [en[0] - E0, en[1] - N0];
  const zuLokal = ([a, b]) => [a * A[0] + b * B[0], a * A[1] + b * B[1]]; // court metres → metres east/north of the origin

  // ---- the renderer: drawn in CSS pixels (as CesiumJS does), ?aufl=0.5 draws coarser and enlarges with hard pixels
  const aufl = Math.min(2, Math.max(0.25, Number(Q.get('aufl')) || 1)); // (2: twice as fine, for the recording of the approach, tools/anflug/aufnahme.mjs)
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
  // the grounds lie flat at 0 and are drawn first, without depth, in their order (boden3.js): photo, pixel ground, drawn ground
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fotoTextur, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  boden.renderOrder = BODEN3.reihenfolge.foto;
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
  // the window round the figure (fenster3.js): one uniform shared by the houses and the trees, set every frame
  const fenster = { value: new THREE.Vector4(0, 0, 0, 0) };
  // the houses' meshes and façade sheet baked ahead (gebacken.js), when they are there: else built here
  const hausGebacken = await (async () => {
    const x = gebacken.haeuser; if (!x) return null;
    const t = await ladeBinaer(new URL(GEBACKEN_ORDNER + x.datei, ASSETS).href, x.meta.kopf); if (!t) return null;
    return { teile: Array.from({ length: x.meta.netze }, (_, i) => Object.fromEntries(['position', 'normal', 'wand', 'bau', 'farbe', 'ton', 'index'].map((n) => [n, t[`${i}.${n}`]]))), atlas: t.atlas, tiefe: t.tiefe, W: x.meta.W, H: x.meta.H };
  })();
  const haeuser = baueHaeuser3({ THREE, gebaeude, wege, daecher, frame, saetze, basis: new URL('welt/haeuser/', ASSETS), fenster, gebacken: hausGebacken, ladeBild, liste: hausGebacken ? (await vorrat.hausliste)?.daten : null });
  welt.add(haeuser.gruppe);
  // ---- the trees: one batch per species, the summer picture
  const baumArten = usable(manifest, false).filter((a) => a.place.layer === 'baeume');
  ladeSchritt('kronenkarte');
  const krKarte = await kronenkarte(new URL('intro/boni_schatten_hoehen.png', ASSETS).href);
  const hausRinge = gebaeude.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []).map((v) => v[0]));
  const baumListe = await ofen('baeume', () => haltAbstand(hain(baeume.features, frame, baumArten, krKarte, { sperre: (a, b) => Math.abs(a) < 13.4 && Math.abs(b) < 9.8 }), hausRinge,
    (art) => { const a = baumArten.find((x) => x.id === art); return a ? a.frame.w / a.frame.h : 0.8; }, frame));
  // The trees wear the dress of the season, as in the world (baeume.js: baumstand, baumbilder): one batch for each species
  // and dress, and every tree turns on its own day, so a grove never turns all at once. Summer until the weather knows the day.
  const batches = [], baumOrte = []; // baumOrte: each tree's batch and place, so the match can move it out of the way
  const baumBatches = [], baumSaetze = new Map();
  const satz = (a, stand) => {
    const k = `${a.id}|${standName(stand)}`;
    if (!baumSaetze.has(k)) baumSaetze.set(k, baumbilder(a, ASSETS, stand).catch(() => null));
    return [k, baumSaetze.get(k)];
  };
  let baumKleid = '', baumRunde = 0, baumTag = null;
  async function kleideBaeume(tag) {
    const runde = ++baumRunde, gruppen = new Map();
    for (const t of baumListe) {
      const a = baumArten.find((x) => x.id === t.art); if (!a) continue;
      const [k, bild] = satz(a, tag == null ? { von: 'sommer', nach: 'sommer', anteil: 0 } : baumstand(t.id, tag));
      if (!gruppen.has(k)) gruppen.set(k, { a, bild, baeume: [] });
      gruppen.get(k).baeume.push(t);
    }
    const schluessel = [...gruppen.entries()].map(([k, g]) => `${k}:${g.baeume.map((x) => x.id).join('.')}`).sort().join('|');
    if (schluessel === baumKleid) return; // nobody changed dress
    const neu = [];
    for (const g of gruppen.values()) {
      const satzBild = await g.bild, bild = satzBild?.bild ?? (await ladeBild(new URL(g.a.file, ASSETS).href));
      const b = spriteBatch(THREE, bild, { bilder: g.a.frames ?? 1, anzahl: g.baeume.length, fenster });
      neu.push({ b, satz: satzBild, baeume: g.baeume, orte: g.baeume.map((x, i) => { const args = { ort: [...lokal(x.en), 0], w: x.hoehe * (g.a.frame.w / g.a.frame.h), h: x.hoehe, spiegel: x.spiegeln }; b.setze(i, args); return { batch: b, i, args }; }) });
    }
    if (runde !== baumRunde) { for (const { b } of neu) { b.mesh.geometry.dispose(); b.mesh.material.dispose(); } return; } // a newer day came meanwhile
    baumKleid = schluessel;
    for (const alt of baumBatches.splice(0)) {
      welt.remove(alt.mesh); batches.splice(batches.indexOf(alt), 1);
      alt.mesh.material.uniforms?.u_streifen?.value?.dispose(); alt.mesh.geometry.dispose(); alt.mesh.material.dispose();
    }
    baumOrte.length = 0;
    for (const { b, orte } of neu) { welt.add(b.mesh); batches.push(b); baumBatches.push(b); baumOrte.push(...orte); }
    schatten?.baeume(neu.filter((x) => x.satz).flatMap((x) => x.baeume.map((tt) => ({ t: tt, fuss: lokal(tt.en), bild: x.satz }))));
  }
  let schatten = null, sonneJetzt = null; // the shadows of houses and trees (schatten3.js), once the houses stand; the sun the weather last set
  ladeSchritt('baeume');
  await kleideBaeume(null);
  // ---- the drawn grounds, as in the CesiumJS world (Schritt 3 of docs/UMZUG-THREE.md, boden3.js): the pixel ground
  // round the court with the court's lines, and the drawn ground of streets, pavements, yards and lawns over it
  let bodenGezeichnet = null, bodenPlan = null, bodenTeile = null; // bodenPlan: the drawn ground's plan (boden.js), also the passers-by's kerbs; bodenTeile: its small parts (bodenzier.js), the bays for the cars
  if (bodenRegeln && Q.get('boden') !== '0') {
    try {
      const bilder = Object.fromEntries(await Promise.all(Object.entries(bodenRegeln.texturen).map(async ([name, tx]) => [name, await ladeBild(new URL('welt/boden/' + tx.datei, ASSETS).href)])));
      const plan = bodenplan({ nutzung, flaechen, wege, platz }, bodenRegeln);
      bodenPlan = plan;
      const teile = bodenRegeln.kleinteile && Q.get('kleinteile') !== '0' ? await ofen('kleinteile', () => kleinteile({ plan, nutzung, wege, ausstattung, baeume: baumListe, frame, tueren: PLATZ_EINGAENGE }, bodenRegeln.kleinteile))
        : { gullys: [], scheiben: [], absenkungen: [], buchten: [], kreide: [], pfuetzen: [], lampen: [] };
      bodenTeile = teile;
      const zier = (zuBild, fahrbahnPfad) => bodenZier({ teile, baeume: baumListe, zuBild, pxJeM: bodenRegeln.px_je_m, fahrbahnPfad });
      const maler = bodenMaler({ plan, frame, bilder, pxJeM: bodenRegeln.px_je_m, zier });
      bodenGezeichnet = bodenKacheln3({ THREE, welt, maler, ursprung: [E0, N0], renderer, planer: nebenher });
    } catch (e) { console.error(e); melde('Gezeichneter Boden nicht geladen: ' + e.message); }
  }
  let pixelBoden = Promise.resolve(null); // (the story melts the snow over it: geschichte3.js)
  if (Q.get('pixelboden') !== '0') {
    const inMetern = (ring) => ring.map((q) => platzmeter(frame, q)), nah = (ring) => ring.some((q) => Math.hypot(...q) < 75);
    const platzFlaeche = flaechen.features.find((f) => f.properties.leisure === 'playground' && f.geometry.type === 'Polygon' && f.geometry.coordinates[0].some((q) => Math.hypot(...platzmeter(frame, q)) < 30));
    const umrisse = [
      ...platz.features.filter((f) => f.properties.art === 'zaun').map((f) => inMetern(f.geometry.coordinates[0])),
      ...flaechen.features.filter((f) => f.properties.leisure === 'playground' && f.geometry.type === 'Polygon').map((f) => inMetern(f.geometry.coordinates[0])),
      ...nutzung.features.filter((f) => f.properties.nutzart === 'Weg' && f.geometry.type === 'Polygon').map((f) => inMetern(f.geometry.coordinates[0])),
    ].filter(nah);
    // baked ahead: the picture as a file (on a phone computing it was one task of several hundred ms at the start)
    const fertig = gebacken.pixelboden ? Promise.resolve({ ...gebacken.pixelboden.meta, url: new URL(GEBACKEN_ORDNER + gebacken.pixelboden.datei, ASSETS).href })
      : pixelboden({ frame, foto, baeume: baumListe, linien: umrisse, platzRing: platzFlaeche ? inMetern(platzFlaeche.geometry.coordinates[0]) : null });
    pixelBoden = fertig.then((b) => { if (ausgabe) ausgabe.pixelboden = b; return pixelboden3({ THREE, welt, b, ursprung: [E0, N0] }); })
      .catch((e) => { console.error(e); melde('Pixelboden nicht erzeugt: ' + e.message); return null; });
  }
  // ---- the street lamps at night: the glow round their lanterns and their pools of light on the ground (in the colour
  // grade, umwelt3.js), as in the world; the poles are the art library's (below), at the same places (vomFahrdamm)
  const fahrdamm = fahrbahnen(nutzung); // the carriageways, once (nothing stands on them: vomFahrdamm)
  const lampenFuesse = [];
  let lampenSchein = null;
  {
    const lampe = manifest.assets.find((x) => x.id === 'prop.street-lamp' && x.approved);
    for (const f of ausstattung.features) if (f.properties.highway === 'street_lamp' && f.geometry.type === 'Point') { const en = vomFahrdamm(f.geometry.coordinates, fahrdamm, hausRinge); if (en) lampenFuesse.push(lokal(en)); }
    if (lampe && lampenFuesse.length) {
      const hoch = lampe.worldHeight ?? 4.5; // (the poles themselves the art library puts up, below)
      // the glow: 16 × 16 pixels in the key colour the grade keeps bright at night, dithered to its edge, at the lantern
      const c = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), g = c.getContext('2d'), BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      g.fillStyle = `rgb(${LEUCHT_FARBE.map((x) => Math.round(x * 255)).join(',')})`;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5) / 8; if (d < 1 && (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < (1 - d) * 1.3) g.fillRect(x, y, 1, 1); }
      lampenSchein = spriteBatch(THREE, c, { anzahl: lampenFuesse.length });
      lampenFuesse.forEach((q, i) => lampenSchein.setze(i, { ort: [q[0], q[1], hoch * LAMPEN3.kopf - 0.75], w: 1.5, h: 1.5 }));
      lampenSchein.mesh.visible = false;
      welt.add(lampenSchein.mesh);
    }
  }
  // ---- the people of the scene: one batch per figure, their flipbooks run in the shader
  ladeSchritt('szenen');
  const szenen = await ladeSzenen(new URL('../../locations/boni/szenen/', import.meta.url)).catch(() => null);
  let leute = 0, szene = null, schmuckJetzt = null, besetzungJetzt = []; // besetzungJetzt: the scene's figures, who can wave (nachmittag.js) // schmuckJetzt: the scene's pennants, lights and balloons (schmuck3.js)
  // the crowd cheers a goal as the scene says (szene.js, reaktion): until jubelBis it plays twice as fast and hops
  const stimmung = { jubelBis: 0 };
  let menschenZeit = 0, letzteZeit = performance.now();
  const bibliothekBatches = [], scheue = [];
  if (szenen) {
    const name = Q.get('szene') || (() => { try { return localStorage.getItem('boni.szene'); } catch { return null; } })() || szenen.standard;
    // the choice in the menu: remembered on the device like in the world; the probe builds its people once, so it loads anew
    const wahl = $('szene');
    if (wahl) {
      for (const n of Object.keys(szenen.szenen)) wahl.append(Object.assign(document.createElement('option'), { value: n, textContent: szenen.szenen[n].titel ?? n }));
      wahl.value = szenen.szenen[name] ? name : szenen.standard;
      wahl.onchange = () => { try { localStorage.setItem('boni.szene', wahl.value); } catch { /* private window */ } const u = new URL(location.href); u.searchParams.delete('szene'); location.href = u.href; };
    }
    szene = aufgeloest(szenen.szenen[name] ? name : szenen.standard, szenen.szenen);
    const frei = new Set(manifest.assets.filter((a) => a.approved).map((a) => a.id));
    const geo = { baeume, ausstattung, einfriedungen, wege, platz };
    const auftritt = besetzung(szene, szenen.orte, frei, geo, frame);
    besetzungJetzt = auftritt.filter((x) => x.id.startsWith('character.'));
    // the scene's decoration (schmuck.js), with what the calendar hangs up today under it (fairy lights in Advent,
    // pumpkins in October): the stalls join the cast like figures, pennants, lights and balloons are drawn (schmuck3.js).
    // The probe builds its people once: the calendar of the day it was loaded (?tag= for another day of the year)
    const tag = Q.has('tag') ? Number(Q.get('tag')) : Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 864e5);
    const schmuck = Q.get('kalender') === '0' ? szene.schmuck : { ...kalenderSchmuck(szenen.kalender, tag), ...(szene.schmuck ?? {}) };
    for (const b of schmuckAssets(schmuck)) auftritt.push({ id: b.id, en: spots({ place: { court: b.court } }, geo, frame)[0], gruppe: 'schmuck', kennung: b.kennung, kartiert: false, ersetzt: false });
    try { if (schmuck) schmuckJetzt = stelleSchmuck3({ THREE, welt, schmuck, zuLokal, fenster }); } catch (e) { console.error(e); melde('Schmuck: ' + e.message); }
    globalThis.BONI_3D.ereignis = (e) => { const r = reaktion(szene, e); if (r) stimmung.jubelBis = performance.now() + r.dauer; };
    // ---- the art library and the scene's figures, as in the world (bibliothek.js, bibliotheksPlan): one batch per
    // asset; a figure with colours of its own takes a strip of its own in that batch's picture
    const plan = bibliotheksPlan({ manifest, geo, frame, preview: false, auftritt, skip: (x) => x.place?.layer === 'baeume' || x.id === 'character.skater.stride',
      stelle: (en) => vomFahrdamm(en, fahrdamm, hausRinge) });
    const bilderVon = (asset, ersatz = null) => frameImages(asset, false, { ersatz, ziel: asset.frame.h, leinwand: true }); // (canvases: no PNG made and read back per frame)
    for (const { asset, orte, kleider } of plan) {
      if (!orte.length) continue;
      const n = asset.frames ?? 1, { w: fw0, h: fh0 } = asset.frame, eigen = kleider.map((k) => (k ? ersatzfarben(asset, k) : null));
      const reihenBilder = [await bilderVon(asset)];
      const reiheVon = eigen.map((e) => (e ? (reihenBilder.push(null), reihenBilder.length - 1) : 0));
      await Promise.all(eigen.map(async (e, k) => { if (e) reihenBilder[reiheVon[k]] = await bilderVon(asset, e); }));
      const c = Object.assign(document.createElement('canvas'), { width: fw0 * n, height: fh0 * reihenBilder.length }), g = c.getContext('2d');
      reihenBilder.forEach((reihe, r) => reihe.forEach((bild, f) => g.drawImage(bild, f * fw0, r * fh0)));
      const b = spriteBatch(THREE, c, { bilder: n, anzahl: orte.length, reihen: reihenBilder.length, fenster });
      const h = asset.worldHeight, w = (h * fw0) / fh0, fps = n > 1 ? 1000 / (asset.frameMs ?? 110) : 0;
      orte.forEach((o, k) => {
        const args = { ort: [...lokal(o.en), 0], w, h, phase: (k * 3) % n, spiegel: n > 1 && !asset.place?.fest && k % 2 === 1, fps, fest: n > 1 ? -1 : 0, reihe: reiheVon[k] };
        b.setze(k, args);
        if (asset.scheu) scheue.push({ b, k, args, en: o.en, sc: asset.scheu, flug: { seit: null, weg: [1, 0] } });
      });
      b.huepftHoch = asset.huepft > 0 ? asset.huepft : 0;
      welt.add(b.mesh); bibliothekBatches.push(b); leute += orte.length;
    }
  }
  // ---- the passers-by on the pavements (passanten3.js): the world's own rules and plans, the same people on the same day
  let passantenLauf = null, passantenRegeln = null, passantenStand = '';
  if (Q.get('passanten') !== '0') {
    passantenRegeln = await json(new URL('welt/passanten.json', ASSETS)).catch(() => null);
    if (passantenRegeln && bodenPlan) passantenLauf = startePassanten3({ THREE, welt, regeln: passantenRegeln, netz: await ofen('gehwege', () => gehwege({ plan: bodenPlan, wege, frame }, passantenRegeln)), manifest, lokal, fenster });
  }
  // ---- the figure: the club's skater, with the world's own physics (spieler.js, schritt) and walls (hindernisse.js)
  let figurAsset = manifest.assets.find((a) => a.id === 'character.skater.stride');
  ladeSchritt('figur');
  let figur = spriteBatch(THREE, await ladeBild(new URL(figurAsset.file, ASSETS).href), { bilder: figurAsset.frames ?? 8, anzahl: 1 });
  welt.add(figur.mesh);
  /** Put another figure up (the story's chosen child, geschichte3.js): same place, its own pictures and height. */
  async function figurWechseln(id, ersatz = {}) {
    const a = manifest.assets.find((x) => x.id === id); if (!a) return;
    const quelle = new URL(a.file, ASSETS).href;
    const bild = Object.keys(ersatz).length ? await (await import('../rpg/faerben.js')).gefaerbt(quelle, ersatz) : await ladeBild(quelle); // (an own child: its colours)
    const neu = spriteBatch(THREE, bild, { bilder: a.frames ?? 1, anzahl: 1 });
    welt.remove(figur.mesh); welt.add(neu.mesh); figur = neu; figurAsset = a;
    fh = a.worldHeight ?? 1.44; fw = fh * (a.frame.w / a.frame.h);
  }
  const hindernisse = baueHindernisse({ gebaeude, einfriedungen, platz, frame });
  // ---- the cars (autos3.js), as in the world: parked in the marked bays, bicycles at the stands (both walls for the
  // figure, the bicycles not), and the moving ones on the streets (verkehr.js), as many as light and weather let out
  let autos = null, verkehr = null, verkehrNeu = null, verkehrRegeln = null, verkehrStand = '';
  const verkehrBlase = { mitte: null, figur: null }; // the centre of the bubble the cars show in, and the figure they wait for (UTM)
  if (Q.get('autos') !== '0' && bodenTeile && bodenPlan) {
    const autoRegeln = await json(new URL('welt/autos.json', ASSETS)).catch(() => null);
    const stil = Q.has('autostil') ? Number(Q.get('autostil')) : autoRegeln?.stil;
    if (autoRegeln && stil) {
      try {
        // the cars' shapes and their sheet baked ahead (gebacken.js), for the usual style and pictures: then the side pictures need not load
        const autoOfen = !Q.has('autostil') && Q.get('autobilder') !== '0' ? await vorrat.autos : null;
        const bilder = {};
        if (autoRegeln.bilder && Q.get('autobilder') !== '0' && !autoOfen) await Promise.all(Object.entries(autoRegeln.bilder).map(async ([k, b]) => { try { bilder[k] = await ladeBild(new URL('welt/' + b.datei, ASSETS).href); } catch (e) { console.error(e); } }));
        const radLinien = wege.features.filter((f) => f.geometry.type === 'LineString' && ['footway', 'path', 'cycleway', 'pedestrian'].includes(f.properties.highway)).map((f) => f.geometry.coordinates);
        const plaetze = stellplaetze(bodenTeile.buchten, { umkreis: autoRegeln.umkreis, mitte: frame.ursprung_utm32, frei: ausstattung.features.filter((f) => f.properties.amenity === 'bicycle_parking').map((f) => f.geometry.coordinates) });
        const fuelle = szene?.fahrzeuge?.fuelle ?? autoRegeln.fuelle, liste = besetze(plaetze, fuelle, autoRegeln);
        if (autoRegeln.fahrraeder) liste.push(...fahrraeder(ausstattung, [...bodenPlan.kanten, ...radLinien], autoRegeln.fahrraeder, fuelle, { umkreis: autoRegeln.umkreis, mitte: frame.ursprung_utm32, stelle: (en) => vomFahrdamm(en, fahrdamm, hausRinge) }));
        if (liste.length) autos = stelleAutos3({ THREE, welt, autos: liste, stil, bilder, lokal, fenster, konvergenz: frame.meridiankonvergenz_grad ?? 0, gebacken: autoOfen && { ...autoOfen.daten, bild: autoOfen.bild } });
        if (ausgabe && autos && !Q.has('autostil')) ausgabe.autos = autos.zumBacken();
        ersetzeZusatz(hindernisse, grundrisse(liste, stil, (p) => platzmeter(frame, p)));
      } catch (e) { console.error(e); melde('Autos: ' + e.message); }
    }
    verkehrRegeln = autos && Q.get('verkehr') !== '0' ? await json(new URL('welt/verkehr.json', ASSETS)).catch(() => null) : null;
    if (verkehrRegeln) {
      const netz = strassen(wege, verkehrRegeln);
      verkehrNeu = (anzahl, tag, eis) => {
        verkehr?.weg();
        const plaene = fahrten(anzahl, tag, netz, verkehrRegeln, [E0, N0]);
        if (eis && verkehrRegeln.eiswagen) { const e = eiswagenFahrt(netz, [E0, N0], verkehrRegeln); if (e) plaene.push(e); }
        verkehr = fahre({ werkstatt: () => autos, plaene, netz, regeln: verkehrRegeln, mitte: () => verkehrBlase.mitte, figur: () => verkehrBlase.figur });
      };
    }
  }
  const z = { ab: [0, -2], tasten: [0, 0], ziel: null, rechts: true, faehrt: false, phase: 0, gas: 1, sprint: false };
  // what the story asks of the figure (geschichte3.js): slower in snow, pushed by the wind, higher in a jump, lower in a drift
  const zusatz = { gas: 1, schub: [0, 0], hoch: 0 };
  let figurDa = true;
  let fh = figurAsset.worldHeight ?? 1.44, fw = fh * (figurAsset.frame.w / figurAsset.frame.h);

  // ---- cameras: behind the figure (Fahren), isometric (Iso), free over the quarter (Überblick). A change of view runs
  // smoothly over the world's rig (src/welt/rig.js, fuehrung): one perspective that closes to the orthographic one as
  // a dolly zoom, while the figure drives on. Only the in-between perspective (kameraW) is the rig's.
  const kameraP = new THREE.PerspectiveCamera(50, 1, 0.5, 4000), kameraO = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 5000), kameraW = new THREE.PerspectiveCamera(50, 1, 1, 4000);
  const merke = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* private window */ } return null; };
  let ansicht = Q.get('sicht') === 'iso' || Q.get('sicht') === 'schraeg' ? Q.get('sicht') : !Q.has('sicht') && merke(ISO.schluessel) === 'iso' ? 'iso' : 'fahren';
  let kurs = KAMERA.richtung, abstand = 11, dreh = 0, stufe = ISO.start, isoVersatz = [0, 0]; // isoVersatz: dragged away from the figure (metres); driving brings it back
  const ueber = { kurs: 25, neigung: 38, abstand: 330, ziel: [0, 0, 0] }; // the overview, as in the CesiumJS world (VIEWS.schraeg)
  // the overview's reach (30.11.): from just over the roofs out to the whole planet; beyond `fern` metres it is drawn as the
  // approach is (the earth, erde3.js), below that the white city shows round the quarter, all of Hannover (ganzestadt.py);
  // tilt from straight down to the horizon
  const UEBER = { min: 60, max: 2.2e7, fern: 20000, stadt: 700, neigung: [0, 85], weg: 25000 };
  const ueberZoom = (f) => { ueber.abstand = Math.min(UEBER.max, Math.max(UEBER.min, ueber.abstand * f)); };
  const ueberKippen = (d) => { ueber.neigung = Math.min(UEBER.neigung[1], Math.max(UEBER.neigung[0], ueber.neigung + d)); };
  const ueberSchieben = ([x, y]) => { const l = Math.hypot(ueber.ziel[0] + x, ueber.ziel[1] + y), k = l > UEBER.weg ? UEBER.weg / l : 1; ueber.ziel = [(ueber.ziel[0] + x) * k, (ueber.ziel[1] + y) * k, 0]; }; // (it stays over Hannover)
  /** How far the overview may tilt at a distance: all the way over the city, easing to straight down from space. */
  const ueberNeigungBis = (weite) => { const k = Math.max(0, Math.min(1, (Math.log(weite) - Math.log(2e4)) / (Math.log(3e6) - Math.log(2e4)))); return UEBER.neigung[1] * (1 - k * k * (3 - 2 * k)); };
  const rad = (g) => (g * Math.PI) / 180;
  const inSzene = ([x, y, h]) => new THREE.Vector3(x, h, -y); // east/north/up → the scene's x/y/z
  let kacheln = null; // the Google tiles, once loaded (further down)
  let weitSicht = false; // the far city shows (the flight, the overview): its snow plain reaches the horizon (stadt3.js)
  const fern = () => (weitSicht ? 70000 : kacheln?.istAn ? KACHELN.fern : 4000);
  // the window's size, kept: reading innerWidth in the frame can make the browser lay the page out first (the profile
  // had aspekt at 77 ms of its own at the start)
  const flaeche = { w: innerWidth, h: innerHeight };
  addEventListener('resize', () => { flaeche.w = innerWidth; flaeche.h = innerHeight; });
  const aspekt = () => flaeche.w / Math.max(1, flaeche.h);
  // the rig counts a field of view across the wider side (as CesiumJS does), Three.js counts the height
  const FOV = 50, fovRig = (a) => (a >= 1 ? 2 * Math.atan(Math.tan(rad(FOV) / 2) * a) : rad(FOV));
  const fovThree = (r, a) => ((a >= 1 ? 2 * Math.atan(Math.tan(r / 2) / a) : r) * 180) / Math.PI;
  /** What a view shows now, in the rig's terms (local metres east/north/up, compass degrees). */
  let gleit = [0, 0]; // (local metres) the camera behind the figure for a moment: a switch to another child glides over (buehne.gleite)
  const kamPunkt = () => { const f = zuLokal(z.ab); return [f[0] + gleit[0], f[1] + gleit[1]]; };
  function zustand(name) {
    const f = kamPunkt(), a = aspekt();
    if (name === 'iso') return { ziel: [f[0] + isoVersatz[0], f[1] + isoVersatz[1], 0], kurs: richtung(frame.kompassrichtung_b_grad, dreh), neigung: ISO.neigung, breite: sichtBreite(flaeche.w, ISO.stufen[stufe]), fov: RIG.fovMin, ortho: true };
    if (name === 'schraeg') return { ziel: [...ueber.ziel], kurs: ueber.kurs, neigung: ueber.neigung, breite: breiteBei(ueber.abstand, fovRig(a), a), fov: fovRig(a), ortho: false };
    return { ziel: [f[0], f[1], 1], kurs, neigung: neigungBei(abstand), breite: breiteBei(abstand, fovRig(a), a), fov: fovRig(a), ortho: false };
  }
  let wechselZustand = null;
  let flugJetzt = null; // the approach's camera, in the rig's terms (erde3.js, flugZustand), while it is shown
  const fahrt = fuehrung({ lese: () => flugJetzt ?? zustand(ansicht), setze: (s) => { wechselZustand = s; }, gesten: () => null, sperre() {}, gib() {}, ruhe() {} });
  /** A perspective camera for a rig state (the one in between two views). */
  function perspektive(kam, s) {
    const a = aspekt(), { auge, abstand: d } = stand(s, a);
    kam.fov = fovThree(sichtwinkel(s), a); kam.aspect = a; kam.near = Math.max(0.5, d * 0.05); kam.far = d + fern();
    kam.updateProjectionMatrix();
    kam.position.copy(inSzene(auge)); kam.lookAt(inSzene(s.ziel));
    return kam;
  }
  let breiteJetzt = 0;
  function stelleKamera() {
    if (fahrt.laeuft && wechselZustand) return perspektive(kameraW, wechselZustand);
    if (flugJetzt) { // the approach: from space down to the court; deep enough for the whole earth behind it
      const k = perspektive(kameraW, flugJetzt), t = flugTiefe(stand(flugJetzt, aspekt()).abstand);
      k.near = t.near; k.far = t.far; k.updateProjectionMatrix();
      k.layers.mask = anflugVideo?.verdeckt ? (anflugVideo.dom ? 0 : 2) : 3; // under the video only its own layer (the video, the snow); then the whole world (as a page element: nothing under it)
      return k;
    }
    const w = flaeche.w, h = flaeche.h, f = kamPunkt();
    if (ansicht === 'fahren') {
      const p = rad(neigungBei(abstand)), k = rad(kurs), ziel = [f[0], f[1], 1];
      const auge = [ziel[0] - Math.sin(k) * Math.cos(p) * abstand, ziel[1] - Math.cos(k) * Math.cos(p) * abstand, ziel[2] + Math.sin(p) * abstand];
      kameraP.fov = FOV; kameraP.aspect = w / h; kameraP.near = 0.5; kameraP.far = fern(); kameraP.updateProjectionMatrix();
      kameraP.position.copy(inSzene(auge)); kameraP.lookAt(inSzene(ziel));
      return kameraP;
    }
    if (ansicht === 'schraeg') return perspektive(kameraP, zustand('schraeg'));
    const hd = rad(richtung(frame.kompassrichtung_b_grad, dreh)), p = rad(ISO.neigung), breite = sichtBreite(w, ISO.stufen[stufe]);
    breiteJetzt = breite;
    const weit = Math.max(900, breite * 1.5); // far enough back that the lower edge of a wide view is not behind the eye
    const m = [f[0] + isoVersatz[0], f[1] + isoVersatz[1]];
    const auge = [m[0] - Math.sin(hd) * Math.cos(p) * weit, m[1] - Math.cos(hd) * Math.cos(p) * weit, Math.sin(p) * weit];
    Object.assign(kameraO, { left: -breite / 2, right: breite / 2, top: (breite * h) / w / 2, bottom: -(breite * h) / w / 2, near: 1, far: weit + (kacheln?.istAn ? KACHELN.fern : 5000) });
    kameraO.updateProjectionMatrix();
    kameraO.position.copy(inSzene(auge)); kameraO.lookAt(inSzene([m[0], m[1], 0]));
    return kameraO;
  }
  /** The bearing the screen is turned to: keys and the stick mean the screen, also while a change of view runs. */
  const bildKurs = () => (fahrt.laeuft && wechselZustand ? wechselZustand.kurs : ansicht === 'fahren' ? kurs : ansicht === 'iso' ? richtung(frame.kompassrichtung_b_grad, dreh) : ueber.kurs);
  const ansichtJetzt = () => fahrt.wohin ?? ansicht;
  let nachFlug = null; // what the approach still has to tidy when its last change of view is cut short by another
  // (the cinema bars, the earth, the cloud deck: gone even if the change after „Losfahren“ never ends; every change of
  // camera calls it, also the story's own cues, which cut that change short at once: 30.11., the bars stayed)
  const flugAufraeumen = () => { if (nachFlug) { const f = nachFlug; nachFlug = null; f(); } };
  function view(name) {
    if (spiel.imSpiel || name === ansichtJetzt()) return;
    flugAufraeumen();
    if (name === 'iso' || name === 'fahren') merke(ISO.schluessel, name === 'iso' ? 'iso' : 'a'); // remembered for the next visit, however it was chosen
    if (name === 'schraeg') ueber.ziel = [...zuLokal(z.ab), 0]; // the overview opens over the figure
    fahrt.wechsle({ nach: () => zustand(name), amEnde: () => { ansicht = name; }, wohin: name });
    rahmen?.frisch();
  }

  // ---- the match on the court (spiel3.js): the game's own see-through canvas over this scene, its fixed camera
  const spiel = starteSpiel3({ THREE, ort: ORT, A, B, zuLokal, inSzene, baeume: baumOrte, fern,
    beiWechsel: (an) => { document.body.classList.toggle('imspiel', an); gedrueckt.clear(); padWert = [0, 0]; stick = [0, 0]; flugAufraeumen(); fahrt.stoppe(); rahmen?.frisch(); } });
  const amPlatz = () => !geschichte && aufDemPlatz(z.ab) && ansichtJetzt() !== 'schraeg'; // the match starts from a view that shows the figure (not in the story)
  const starteSpiel = () => { if (amPlatz()) spiel.betrete(); };

  // ---- input. The keys, the touch pad and the gamepad as in the world; the frame (menu, messages, help) is the world's
  const gedrueckt = new Set();
  let padWert = [0, 0], stick = [0, 0], kameraStick = [0, 0], padSprint = false, padKippen = 0;
  const iso = { zoom: (r) => { stufe = Math.min(ISO.stufen.length - 1, Math.max(0, stufe + r)); }, dreh: (r) => { dreh += r; } };
  const bedienung = starteBedienung({ Q, ansicht: ansichtJetzt, view, iso: () => (ansicht === 'iso' ? iso : null), spieler: () => ({ beruehre(v) { padWert = v; } }),
    imSpiel: () => spiel.imSpiel, geraet: () => ({ art: rahmen?.geraetJetzt ?? 'tastatur', namen: rahmen?.namen ?? padNamen() }) });
  let tonZuletzt = settings.sound > 0 ? settings.sound : 0.75;
  const rahmen = starteRahmen({
    ton: { an: () => (settings.sound ?? 0.75) > 0, setze: (an) => { if (!an && settings.sound > 0) tonZuletzt = settings.sound; settings.sound = an ? tonZuletzt : 0; saveSettings(); } },
    musik: { an: () => settings.musik !== false, setze: (an) => { settings.musik = !!an; saveSettings(); } },
    anflug: () => { const u = new URL(location.href); u.searchParams.set('anflug', '1'); for (const k of ['sicht', 'ohneanflug']) u.searchParams.delete(k); location.href = u.href; }, // as in the world
    zeigeHilfe: (an) => bedienung.zeigeHilfe(an),
    zustand: () => ({ ansicht: ansichtJetzt(), aufPlatz: amPlatz(), imSpiel: spiel.imSpiel }),
  });
  let flug = null; // the approach (anflug.js), once it runs
  /** The title's buttons that show, in order; moves the focus `d` steps among them (round), gives the focused one. */
  const titelSchritt = (d = 0) => {
    const knoepfe = [...document.querySelectorAll('#landung button')].filter((b) => !b.hidden && b.getClientRects().length);
    if (!knoepfe.length) return null;
    const i = knoepfe.indexOf(document.activeElement), j = i < 0 ? 0 : (i + d + knoepfe.length) % knoepfe.length;
    if (knoepfe[j] !== document.activeElement) knoepfe[j].focus({ preventScroll: true });
    return knoepfe[j];
  };
  // full screen from the first press on (30.11.): a browser lets a page go full screen only from a click, a tap or a key
  // (not from a pad's button); whoever leaves it keeps it left for this visit, the menu brings it back
  let vollbildVerlassen = false;
  const vollbildAnfang = (ev) => {
    if (vollbildVerlassen || settings.autoFullscreen === false || Q.has('fenster') || navigator.webdriver || document.fullscreenElement || !document.fullscreenEnabled) return; // (?fenster and the browser tests: none)
    if (ev.type === 'keydown' && ev.key === 'Escape') return;
    document.documentElement.requestFullscreen?.()?.catch?.(() => {});
  };
  for (const art of ['pointerdown', 'keydown']) addEventListener(art, vollbildAnfang, { capture: true });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) vollbildVerlassen = true; rahmen?.frisch?.(); });
  // the music (musik3.js): from the first press on, coloured by the situation; the match's hits in its time
  const musik = starteMusik3({ lautstaerke: () => (Q.get('ton') === '0' ? 0 : settings.sound ?? 0.75), an: () => settings.musik !== false });
  globalThis.BONI_3D.klang = (typ, mehr) => { const k = spielKlang(typ, mehr); if (k) musik.ereignis(...k); };
  const musikLage = () => (spiel.imSpiel ? 'spiel' : document.body.classList.contains('anflug') ? 'anflug' : document.body.classList.contains('gelandet') ? 'titel' : 'welt');
  addEventListener('keydown', (e) => {
    if (document.body.classList.contains('anflug')) { flug?.ueberspringe(); return; } // any key skips the approach
    if (document.body.classList.contains('gelandet')) { // the title: its buttons have the keys; the arrows walk them
      const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (d) { e.preventDefault(); titelSchritt(d); }
      return;
    }
    if (spiel.imSpiel || rahmen.menue.offen || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return; // the game, the menu or a field have the keys
    if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat && geschichte && !e.target?.closest?.('button, summary, a')) { if (geschichte.aktion()) { e.preventDefault(); return; } } // the story's action: jump, look, dig …
    if (e.key === 'Enter' && !e.repeat && !geschichte && !e.target?.closest?.('button, summary, a')) { starteSpiel(); return; }
    if (e.key === 'Shift') z.sprint = true;
    gedrueckt.add(e.code);
    if (ansicht === 'iso' && (e.key === 'q' || e.key === 'Q')) iso.dreh(-1);
    if (ansicht === 'iso' && (e.key === 'e' || e.key === 'E')) iso.dreh(1);
    const zoomFrei = !geschichte?.sperrt && !document.body.matches('.laedt, .anflug, .gelandet');
    if ((e.key === '+' || e.key === '=') && zoomFrei) zoomSchritt(1); // + and − one level in every view (zoomstufen.js)
    if (e.key === '-' && zoomFrei) zoomSchritt(-1);
    if (/^(Arrow|Key[QE])/.test(e.code) || e.key === '+' || e.key === '-') fahrt.beende(); // the player takes over: straight to where the change was going
    if (/^Arrow/.test(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => { gedrueckt.delete(e.code); if (e.key === 'Shift') z.sprint = false; });
  addEventListener('blur', () => { gedrueckt.clear(); z.sprint = false; });
  const taste = () => [(gedrueckt.has('ArrowRight') || gedrueckt.has('KeyD') ? 1 : 0) - (gedrueckt.has('ArrowLeft') || gedrueckt.has('KeyA') ? 1 : 0), (gedrueckt.has('ArrowUp') || gedrueckt.has('KeyW') ? 1 : 0) - (gedrueckt.has('ArrowDown') || gedrueckt.has('KeyS') ? 1 : 0)];
  // a gamepad (steuerpult.js), as in the world: drive, turn and zoom the camera, START opens the menu, the stick walks
  // its rows, the north button changes the view, the confirm button starts the match on the court
  hoere((s, f) => {
    if (f.irgendein || s.fahren[0] || s.fahren[1] || s.kamera[0] || s.kamera[1]) rahmen.geraet('controller', padNamen(s.stil));
    if (spiel.imSpiel || document.body.classList.contains('laedt')) { stick = [0, 0]; kameraStick = [0, 0]; return; } // the game reads the pad itself
    // the approach: any button skips it; on the title left and right choose, the confirm button or START presses (as in the world)
    if (document.body.classList.contains('anflug')) { if (f.irgendein) flug?.ueberspringe(); return; }
    if (document.body.classList.contains('gelandet')) {
      const d = f.links || f.hoch ? -1 : f.rechts || f.runter ? 1 : 0;
      const k = titelSchritt(d); // (the visible ones only: the story's menu hides „Gleich ein Spiel“ and shows its own)
      if ((f.ok || f.start) && k) k.click();
      return;
    }
    if (f.start) rahmen.menue.zeige(!rahmen.menue.offen, { fokus: true });
    if (rahmen.menue.offen) {
      stick = [0, 0]; kameraStick = [0, 0];
      if (f.hoch) rahmen.menue.schritt(-1);
      if (f.runter) rahmen.menue.schritt(1);
      if (f.ok) rahmen.menue.druecke();
      if (f.zurueck) rahmen.menue.zeige(false);
      return;
    }
    if (f.wechsel) view(naechsteAnsicht(ansichtJetzt()));
    if (ansicht === 'iso' && !geschichte?.sperrt) { if (f.l) { fahrt.beende(); iso.dreh(-1); } if (f.r) { fahrt.beende(); iso.dreh(1); } } // the shoulders turn the iso view a quarter
    stick = s.fahren; kameraStick = s.kamera; padSprint = ansicht === 'iso' ? !!s.zr : !!s.r; padKippen = ansicht === 'schraeg' ? (s.r ? 1 : 0) - (s.l ? 1 : 0) : 0;
    if (f.ok) { if (geschichte) geschichte.aktion(); else starteSpiel(); }
  });
  let zug = null;
  $('drei').addEventListener('pointerdown', (ev) => { zug = [ev.clientX, ev.clientY]; fahrt.beende(); });
  addEventListener('pointerup', () => { zug = null; });
  /** A drag of (dx, dy) screen pixels as metres on the ground, for a view at bearing `kursG` and tilt `neigungG` that is `breite` metres wide. */
  const amBodenGezogen = (dx, dy, kursG, neigungG, breite) => {
    const mpp = breite / flaeche.w, h = rad(kursG), rechts = [Math.cos(h), -Math.sin(h)], vor = [Math.sin(h), Math.cos(h)], tief = 1 / Math.max(0.2, Math.sin(rad(neigungG)));
    return [-(rechts[0] * dx * mpp) + vor[0] * dy * mpp * tief, -(rechts[1] * dx * mpp) + vor[1] * dy * mpp * tief];
  };
  addEventListener('pointermove', (ev) => {
    if (!zug) return;
    const dx = ev.clientX - zug[0], dy = ev.clientY - zug[1];
    if (ansicht === 'fahren') kurs = (kurs - dx * 0.3 + 360) % 360;
    else if (ansicht === 'iso') { const d = amBodenGezogen(dx, dy, richtung(frame.kompassrichtung_b_grad, dreh), ISO.neigung, sichtBreite(flaeche.w, ISO.stufen[stufe])); isoVersatz = [isoVersatz[0] + d[0], isoVersatz[1] + d[1]]; }
    else if (ansicht === 'schraeg' && (ev.ctrlKey || ev.metaKey)) { ueber.kurs = (ueber.kurs - dx * 0.3 + 360) % 360; ueberKippen(dy * 0.2); } // Ctrl + drag: turn and tilt
    else if (ansicht === 'schraeg') { const s = zustand('schraeg'), d = amBodenGezogen(dx, dy, ueber.kurs, ueber.neigung, s.breite); ueberSchieben(d); }
    zug = [ev.clientX, ev.clientY];
  });
  $('drei').addEventListener('wheel', (ev) => {
    fahrt.beende();
    if (ansicht === 'fahren') abstand = Math.min(400, Math.max(6.5, abstand * Math.exp(ev.deltaY * 0.001)));
    else if (ansicht === 'schraeg') ueberZoom(Math.exp(ev.deltaY * 0.0015));
    else iso.zoom(ev.deltaY < 0 ? 1 : -1);
    zoomZiel = null; // (the wheel takes over from a + or − on its way)
    ev.preventDefault();
  }, { passive: false });
  for (const b of document.querySelectorAll('#ansicht [data-sicht]')) b.onclick = () => view(b.dataset.sicht);
  for (const b of document.querySelectorAll('[data-zoom]')) b.onclick = () => zoomSchritt(Number(b.dataset.zoom)); // − and + of the level bar

  // ---- light and weather (umwelt3.js): the world's own weather, its colour grade, the sky, the houses' light; and what
  // the weather does to the rest, as in the world (welt.js, beiUmwelt): the ground, the court for the game's physics,
  // the figures' sun shadows in the match, the weather button
  let bodenStand = null, licht = null; // (licht is set once starteUmwelt3 returns; a picked weather is applied at once, before that)
  // what happened while measuring (src/diag/fps.js puts it into the report): how often the weather came and what it
  // renewed, how many frames took long in JavaScript, the browser's long tasks, how many shaders were built
  const zaehler = { wetter: 0, schatten: 0, passanten: 0, verkehr: 0, baeume: 0, boden: 0, bilderLang: 0, jsMax: 0, langeAufgaben: [], teile: {}, arbeiten: [] };
  // the jobs the weather sets off, with when they ran (s since the page opened) and how long their synchronous part took:
  // to tell which of them a long task belongs to (on the phone the first seconds of the approach stuttered, 29.11.2026)
  const sek = (t = performance.now()) => (t / 1000).toFixed(1);
  const arbeit = (name, fn) => { const a = performance.now(), r = fn(), d = performance.now() - a;
    const fertig = () => { zaehler.arbeiten.push(`${name} ${sek(a)}–${sek()}s sync ${Math.round(d)}ms`); if (zaehler.arbeiten.length > 40) zaehler.arbeiten.shift(); };
    if (r?.then) r.then(fertig, fertig); else fertig(); return r; };
  // how long each part of a frame takes: marke(name) closes the part before it and opens the next (the report: mean and longest, ms)
  let markeName = null, markeZeit = 0;
  const marke = (name) => {
    const t = performance.now();
    if (markeName) { const x = (zaehler.teile[markeName] ??= { summe: 0, n: 0, max: 0 }), d = t - markeZeit; x.summe += d; x.n++; if (d > x.max) x.max = d; }
    markeName = name; markeZeit = t;
  };
  globalThis.BONI_3D.gemessen = (d) => { if (!spiel?.imSpiel) return; const x = (zaehler.teile.spielzug ??= { summe: 0, n: 0, max: 0 }); x.summe += d; x.n++; if (d > x.max) x.max = d; };
  // each long task with where it was: during the approach its height (m) and whether the video played (v), else the view
  const wo = () => { try { if (document.body.classList.contains('laedt')) return `laden:${globalThis.BONI_LADEN ?? '?'}`; return flugJetzt ? `${anflugVideo?.laeuft ? 'v' : ''}${Math.round(flugWeite)}m` : spiel.imSpiel ? 'spiel' : ansichtJetzt(); } catch { return 'laden'; } }; // (laden: before the approach is set up)
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { zaehler.langeAufgaben.push(`${Math.round(e.duration)}@${wo()}@${sek(e.startTime)}s`); if (zaehler.langeAufgaben.length > 60) zaehler.langeAufgaben.shift(); } }).observe({ type: 'longtask' }); } catch { /* not every browser */ }
  // the sky: the weather's colour, turning to the black of space on the way up (the approach: ankunftJetzt.all)
  let himmelJetzt = [0.6, 0.7, 0.8], ankunftJetzt = null;
  const himmelSetze = () => { const a = ankunftJetzt?.all ?? 0, all = [0.01, 0.012, 0.035]; scene.background.setRGB(...himmelJetzt.map((c, i) => c + (all[i] - c) * a)); };
  // (declared here: the weather may answer while the world still loads, and asks for the earth)
  let erde = null, flugWeite = 0, viertelAn = true, googleFlug = null, anflugVideo = null; // anflugVideo: the video of the approach while it plays
  let jahrestag = Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 864e5), wetterLook = 'sun', schneeAmBoni = 0; // the weather's day of the year and its look (the approach takes them)
  licht = starteUmwelt3({ THREE, renderer, haeuser, himmelSetzen: (f) => { himmelJetzt = f; himmelSetze(); }, beiWetter: (st) => {
    zaehler.wetter++; zaehler.arbeiten.push(`wetter ${sek()}s`);
    if (Number.isFinite(st.visuals?.season?.tag)) { jahrestag = st.visuals.season.tag; erde?.jahreszeit(jahrestag); }
    schneeAmBoni = bodenZustand(st.visuals).schnee ?? 0; erde?.schnee?.amBoni(schneeAmBoni); // round Hannover the snow of the approach is the world's own
    wetterLook = st.look ?? wetterLook;
    const v = st.visuals, az = (v.sun.az * Math.PI) / 180;
    if (v.sunlit < 0.04 || v.sun.alt < 1) globalThis.BONI_3D.shadow = null;
    else {
      const k = Math.min(4, 1 / Math.tan((Math.max(v.sun.alt, 8) * Math.PI) / 180)), dE = -Math.sin(az), dN = -Math.cos(az); // away from the sun
      const a = dE * A[0] + dN * A[1], b = dE * B[0] + dN * B[1], steigung = Math.tan((v.sun.alt * Math.PI) / 180);
      globalThis.BONI_3D.shadow = {
        x: a * k, y: -b * k, alpha: 0.22 + 0.33 * v.sunlit, leaf: v.leaf,
        /** 0 in the shade of a tree or house … 1 in full sun, for a figure at game position (x, y): a ray towards the sun through the canopy survey */
        lit(x, y) {
          let treffer = 0;
          for (let t = 0.5; t < 45; t += 0.5) if (krKarte.roh(x - a * t, -y - b * t) > 0.9 + t * steigung && ++treffer > 1) break;
          const laub = this.leaf ?? 0.85;
          return treffer > 1 ? Math.max(0, 1 - laub * 1.1) : treffer ? 1 - laub * 0.5 : 1;
        },
      };
    }
    const hin = ((st.air.windDir + 180) * Math.PI) / 180, wE = Math.sin(hin), wN = Math.cos(hin);
    const belag = surfaceFor({ look: st.look, temp: st.air.temp, wind: st.air.wind, windTo: { x: wE * A[0] + wN * A[1], y: -(wE * B[0] + wN * B[1]) }, leaves: st.air.leaves, amount: st.air.amount });
    setSurface(belag);
    if (licht) licht.umwelt.surfaceLabel = belag.label;
    $('surface').textContent = belag.label;
    const zeichen = { sun: '☀️', partly: '🌤️', clouds: '☁️', rain: '🌧️', snow: '❄️', fog: '🌫️' }[st.look] ?? '⛅', grad = st.air?.temp, wx = $('wxBtn'), echt = (st.mode ?? 'live') === 'live';
    wx.textContent = Number.isFinite(grad) ? `${zeichen} ${Math.round(grad)}°` : zeichen; wx.classList.toggle('an', !echt);
    wx.title = `${belag.label}${echt ? '' : ' (gewähltes Wetter, nicht das echte)'}`;
    sonneJetzt = hausLicht(v); if (schatten) { arbeit('schatten', () => schatten.sonne(sonneJetzt)); zaehler.schatten++; } // the sun's shadows follow the hour and the weather
    if (lampenSchein) lampenSchein.mesh.visible = sonneJetzt.nacht > 0.3; // the lanterns glow at night
    autos?.sonne(sonneJetzt);
    // the moving cars of this day, as many as the scene says, fewer at night and in rain; on a warm summer afternoon the ice-cream van
    if (verkehrNeu) {
      const tag = Math.floor(v.season?.tag ?? 172), anzahl = Math.round((szene?.fahrzeuge?.fahrend ?? verkehrRegeln.anzahl) * draussen(v, st.look));
      const eis = Q.get('eiswagen') === '1' || (!!st.date && eiswagenDa({ stunde: st.date.getHours() + st.date.getMinutes() / 60, monat: st.date.getMonth(), look: st.look, temp: st.air?.temp ?? 15 }, verkehrRegeln));
      const k = `${tag}|${anzahl}|${eis}`;
      if (k !== verkehrStand) { verkehrStand = k; arbeit('verkehr', () => verkehrNeu(anzahl, tag, eis)); zaehler.verkehr++; }
    }
    // the passers-by of this day, as many as the scene says, fewer at night and in rain (verkehr.js, draussen)
    if (passantenLauf) {
      const tagJetzt = Math.floor(v.season?.tag ?? 172), wieviel = Math.round((szene?.passanten?.anzahl ?? passantenRegeln.anzahl) * draussen(v, st.look)), k = `${tagJetzt}|${wieviel}`;
      if (k !== passantenStand) { passantenStand = k; zaehler.passanten++; arbeit('passanten', () => passantenLauf.neu(wieviel, tagJetzt)).catch((e) => console.error('Passanten:', e)); }
    }
    // the trees in the dress of this day of the year
    const tagImJahr = Math.round(v.season?.tag);
    if (Number.isFinite(tagImJahr) && tagImJahr !== baumTag) { baumTag = tagImJahr; zaehler.baeume++; arbeit('baeume', () => kleideBaeume(tagImJahr)).catch((e) => console.error('Bäume:', e)); }
    // wet asphalt and puddles, leaves, snow on the drawn ground (bodenzier.js): a new state paints its tiles afresh
    const z = Q.get('bodenwetter') === '0' ? {} : bodenZustand(v), schluessel = JSON.stringify(z);
    if (schluessel !== bodenStand) { bodenStand = schluessel; zaehler.boden++; arbeit('boden', () => bodenGezeichnet?.zustand(z)); autos?.wetter(z); }
  } });

  // ---- the frame: move, place the camera, draw. Nothing else runs per frame.
  const groesse = () => { renderer.setSize(innerWidth, innerHeight, false); };
  addEventListener('resize', groesse); groesse();
  let zuletzt = performance.now();
  const start = zuletzt;
  const startKnopf = $('spielstart');
  startKnopf.onclick = starteSpiel;
  let amPlatzWar = null, lichterAn = false;
  /** The library's people on their own clock: twice as fast while the crowd cheers, hopping as it fades; the pigeons fly up when the figure comes near. */
  function menschen(jetzt, f) {
    const dt = Math.min(0.1, (jetzt - letzteZeit) / 1000); letzteZeit = jetzt;
    const jubel = Math.max(0, Math.min(1, (stimmung.jubelBis - jetzt) / 400));
    menschenZeit += dt * (jetzt < stimmung.jubelBis ? 2 : 1);
    for (const b of bibliothekBatches) { b.zeit(menschenZeit); if (b.huepftHoch) b.huepfen(b.huepftHoch * jubel); }
    const t = jetzt / 1000, wo = f ? [E0 + f[0], N0 + f[1]] : null;
    for (const x of scheue) {
      if (x.flug.seit === null && wo) { const d = Math.hypot(x.en[0] - wo[0], x.en[1] - wo[1]); if (d < x.sc.abstand) { x.flug.seit = t; x.flug.weg = d > 0.01 ? [(x.en[0] - wo[0]) / d, (x.en[1] - wo[1]) / d] : [1, 0]; } }
      if (x.flug.seit === null) continue;
      const anteil = (t - x.flug.seit) / x.sc.sekunden;
      if (anteil >= 1) { x.flug.seit = null; x.b.setze(x.k, x.args); continue; }
      const [de, dn, dh] = flucht(anteil, x.flug.weg, x.sc);
      x.b.setze(x.k, { ...x.args, ort: [x.args.ort[0] + de, x.args.ort[1] + dn, dh] });
    }
  }
  const lampeQ = new THREE.Vector3();
  /** The pools of light of the nearest street lamps at night, in the colour grade, for this camera (`neigung`: its tilt below the horizon). */
  function lampenLicht(kam, f, neigung) {
    const nacht = sonneJetzt?.nacht ?? 0;
    // the headlights of the moving cars come first (they move, the eye follows them), then the nearest street lamps
    const fahrend = nacht > 0.3 && verkehr ? scheinwerfer(verkehr.sichtbar, verkehrBlase.mitte).map((l) => ({ lf: lokal(l.p), weite: l.weite, vorn: true })) : [];
    if (!(nacht > 0.3) || (!lampenFuesse.length && !fahrend.length) || flugJetzt) { if (lichterAn) { licht.lichter([]); lichterAn = false; } return; }
    const ortho = !!kam.isOrthographicCamera, auge = kam.position;
    const lampen = [...fahrend, ...lampenFuesse.map((lf) => ({ lf }))].map(({ lf, weite, vorn }) => { lampeQ.copy(inSzene([lf[0], lf[1], 0])); const d = ortho ? Math.hypot(lf[0] - f[0], lf[1] - f[1]) : lampeQ.distanceTo(auge); lampeQ.project(kam); return { ndc: [lampeQ.x, lampeQ.y], abstand: d, ort: [lf[0], -lf[1]], weite, vorn }; }); // (ort: the foot in the scene's x and z)
    renderer.getDrawingBufferSize(puffer);
    licht.lichter(lichtFlecken(lampen, { nacht, hoehePx: puffer.y, ortho, brennPx: ortho ? 0 : puffer.y / 2 / Math.tan((((kam.fov ?? 50) / 2) * Math.PI) / 180), pxJeM: ortho ? puffer.x / (kam.right - kam.left) : 0 }),
      puffer.x / puffer.y, Math.sin(Math.max(0.2, (neigung * Math.PI) / 180)));
    lichterAn = true;
  }
  const puffer = new THREE.Vector2();
  /** How far the camera is, for things that must be seen from far: iso by the picture's width, else the eye's distance to the court. */
  const abstandJetzt = (kam) => (kam.isOrthographicCamera ? (kam.right - kam.left) / (kam.zoom || 1) * 0.5 : kam.position.distanceTo(inSzene([0, 0, 0])));
  // what others want done in every frame: before it (things that move), after it (the afternoon's bubbles over the picture)
  const vorBild = [], nachBild = [];
  vorBild.push(() => musik.takt(musikLage(), geschichte?.musik ?? null)); // (the music follows the situation: musik3.js)
  let kameraJetzt = null; // the camera of the last frame drawn
  /** One frame, and how long its JavaScript took (for the report). */
  function bild(jetzt) {
    const a = performance.now();
    nebenher.bild();
    marke('anfang'); for (const fn of vorBild) fn(); bildInnen(jetzt); marke('danach'); for (const fn of nachBild) fn(); marke('nebenher'); nebenher.takt(); marke(null);
    const d = performance.now() - a;
    if (d > 8) zaehler.bilderLang++;
    if (d > zaehler.jsMax) zaehler.jsMax = Math.round(d);
  }
  function bildInnen(jetzt) {
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
    if (spiel.imSpiel) { // the match has the court: the world stands, seen through the game camera
      figur.setze(0, { ort: [0, 0, 0], w: 0, h: 0 });
      for (const b of batches) b.zeit((jetzt - start) / 1000);
      marke('menschen'); menschen(jetzt, null);
      marke('passanten'); if (passantenLauf) { const k = rad(ORT.blick.richtung); passantenLauf.takt((Date.now() / 1000) % 86400, [E0, N0], null, [Math.cos(k), -Math.sin(k)], (jetzt - start) / 1000); }
      marke('verkehr'); verkehrBlase.mitte = [E0, N0]; verkehrBlase.figur = null; verkehr?.takt();
      fenster.value.set(0, 0, 0, 0); // the match clears the way itself (spiel3.js)
      spiel.takt(); marke('kacheln'); kacheln?.takt(spiel.kamera); stadt?.takt(spiel.kamera, renderer); marke('boden'); bodenGezeichnet?.takt(spiel.kamera);
      marke('lampen'); lampenLicht(spiel.kamera, [0, 0], 90 - ORT.blick.neigung);
      marke('zeichnen'); kameraJetzt = spiel.kamera; licht.zeichne(scene, spiel.kamera);
      requestAnimationFrame(bild);
      return;
    }
    const drin = !geschichte && amPlatz(); // (in the story the button at that place is the story's: aktionKnopf)
    if (drin !== amPlatzWar && !geschichte) { amPlatzWar = drin; startKnopf.style.display = drin ? 'block' : 'none'; rahmen.frisch(); }
    // the way: the stick, else a finger on the pad, else the keys; a stick or pad pushed a little drives slowly
    const gesperrt = rahmen.menue.offen || geschichte?.sperrt; // (a conversation or the character choice has the keys and the pad)
    const k = gesperrt ? [0, 0] : taste(), quelle = gesperrt ? k : stick[0] || stick[1] ? stick : padWert[0] || padWert[1] ? padWert : k;
    // the overview: the way moves the view over the ground (as fast as it is high), the figure stands; Q and E turn it,
    // R and F (or L and R on the pad) tilt it
    const imUeberblick = ansicht === 'schraeg' && !fahrt.laeuft && !gesperrt;
    if (imUeberblick) {
      if (quelle[0] || quelle[1]) { const w = amBoden(quelle, ueber.kurs), v = Math.min(ueber.abstand, 4e5) * 0.9 * dt; ueberSchieben([w[0] * v, w[1] * v]); }
      const t = (a, b) => (gedrueckt.has(a) ? 1 : 0) - (gedrueckt.has(b) ? 1 : 0);
      ueber.kurs = (ueber.kurs + t('KeyE', 'KeyQ') * 70 * dt + 360) % 360;
      ueberKippen((t('KeyR', 'KeyF') + padKippen) * 40 * dt);
    }
    const fuss = imUeberblick ? [0, 0] : quelle;
    z.gas = quelle === k ? 1 : Math.min(1, Math.hypot(...quelle));
    const sprint = z.sprint; z.sprint = sprint || padSprint;
    const en = amBoden(fuss, bildKurs()); // the way on the screen, on the ground
    z.tasten = [en[0] * A[0] + en[1] * A[1], en[0] * B[0] + en[1] * B[1]];
    z.gas *= zusatz.gas;
    marke('figur'); schritt(z, dt, baumListe, hindernisse);
    if (zusatz.schub[0] || zusatz.schub[1]) { const vor = z.ab; z.ab = loese([z.ab[0] + zusatz.schub[0] * dt, z.ab[1] + zusatz.schub[1] * dt], vor, hindernisse); } // (the wind of the story pushes; walls hold)
    z.sprint = sprint;
    if (z.faehrt && (isoVersatz[0] || isoVersatz[1])) isoVersatz = [isoVersatz[0] * Math.exp(-4 * dt), isoVersatz[1] * Math.exp(-4 * dt)].map((v) => (Math.abs(v) < 0.05 ? 0 : v)); // driving: the view comes back over the figure
    const r = rad(bildKurs()), rechtsBild = [Math.cos(r), -Math.sin(r)];
    if (Math.abs(en[0] * rechtsBild[0] + en[1] * rechtsBild[1]) > 0.1) z.rechts = en[0] * rechtsBild[0] + en[1] * rechtsBild[1] > 0;
    // the right stick turns the camera and runs it nearer or farther
    if (kameraStick[0] || kameraStick[1]) {
      fahrt.beende();
      if (ansicht === 'fahren') { kurs = (kurs + kameraStick[0] * PULT.drehen * dt + 360) % 360; abstand = Math.min(400, Math.max(6.5, abstand * Math.exp(-kameraStick[1] * 1.5 * dt))); }
      else if (ansicht === 'schraeg') { ueber.kurs = (ueber.kurs + kameraStick[0] * PULT.drehen * dt + 360) % 360; ueberZoom(Math.exp(-kameraStick[1] * 2.6 * dt)); }
      if (kameraStick[1]) zoomZiel = null;
    }
    fahrt.takt(dt);
    const f = zuLokal(z.ab);
    figur.setze(0, figurDa ? { ort: [f[0], f[1], zusatz.hoch], w: fw, h: fh, spiegel: !z.rechts, fest: z.faehrt ? Math.floor(z.phase) % (figurAsset.frames ?? 8) : 0 } : { ort: [0, 0, -100], w: 0, h: 0 });
    const s = (jetzt - start) / 1000;
    for (const b of batches) b.zeit(s);
    marke('menschen'); menschen(jetzt, f);
    // the passers-by: in the bubble round the figure, or round the place the overview looks at (none from high up)
    marke('passanten');
    if (passantenLauf) {
      const folgt = ansichtJetzt() !== 'schraeg', k = rad(bildKurs());
      const mitte = folgt ? [E0 + f[0], N0 + f[1]] : ueber.abstand < 600 ? [E0 + ueber.ziel[0], N0 + ueber.ziel[1]] : null;
      passantenLauf.takt((Date.now() / 1000) % 86400, mitte, folgt ? mitte : null, [Math.cos(k), -Math.sin(k)], (jetzt - start) / 1000);
    }
    // the moving cars: in the same bubble; they wait for the figure on the lane ahead
    marke('verkehr'); { const folgt = ansichtJetzt() !== 'schraeg'; verkehrBlase.mitte = folgt ? [E0 + f[0], N0 + f[1]] : ueber.abstand < 600 ? [E0 + ueber.ziel[0], N0 + ueber.ziel[1]] : null; verkehrBlase.figur = folgt ? verkehrBlase.mitte : null; verkehr?.takt(); }
    bedienung.markiere();
    zoomFolgen(dt); leisteZeigen(); // (a + or − on its way; the bar top left shows the level)
    if (gleit[0] || gleit[1]) { const k = Math.exp(-4.5 * dt); gleit = gleit.map((v) => (Math.abs(v * k) < 0.02 ? 0 : v * k)); }
    kamerafahrtTakt(jetzt); // (a trip over the city: the story's way to school, kamerafahrt)
    ueberblickFern(); // (far out in the overview: the earth, as in the approach)
    marke('kamera'); const kam = stelleKamera();
    // the window round the figure in the views that follow it; none in the overview
    if (ansichtJetzt() === 'schraeg') fenster.value.set(0, 0, 0, 0);
    else {
      kam.updateMatrixWorld(); const p = inSzene([f[0], f[1], 1]), tiefe = -p.clone().applyMatrix4(kam.matrixWorldInverse).z, ndc = p.clone().project(kam);
      renderer.getDrawingBufferSize(puffer);
      fenster.value.set(...fensterWerte({ ndc: [ndc.x, ndc.y], tiefe, ortho: !!kam.isOrthographicCamera, fov: kam.fov ?? 50, breiteM: kam.isOrthographicCamera ? kam.right - kam.left : 1, breitePx: puffer.x, hoehePx: puffer.y, ...(geschichte ? { radius: kam.isOrthographicCamera ? 9 : 4 } : {}) })); // (the story: a wider window, the family stands round the child)
    }
    marke('kacheln'); if (!flugJetzt || (ankunftJetzt?.google && !anflugVideo?.verdeckt)) kacheln?.takt(kam);
    stadt?.takt(kam, renderer);
    if (akt === 0) { for (const c of welt.children) if (!bleibt(c)) c.visible = false; if (!geschichte) ball?.takt((jetzt - start) / 1000, abstandJetzt(kam)); } // (the story beats the puck itself)
    if (flugJetzt) { if (anflugVideo?.verdeckt) erde?.schnee?.takt(flugWeite); else erde?.takt(kam, flugWeite); }
    marke('boden'); if (!fahrt.laeuft && (!flugJetzt || ankunftJetzt?.viertel)) bodenGezeichnet?.takt(kam);
    marke('lampen'); lampenLicht(kam, f, fahrt.laeuft && wechselZustand ? wechselZustand.neigung : ansicht === 'iso' ? ISO.neigung : ansicht === 'schraeg' ? ueber.neigung : neigungBei(abstand)); // not while the view changes: every tile would want another fineness at once (measured: 18 % of frames late)
    marke('zeichnen'); kameraJetzt = kam; licht.zeichne(scene, kam);
    requestAnimationFrame(bild);
  }
  ladeSchritt('haeuser');
  await haeuser.gemalt;
  if (ausgabe) { ausgabe.haeuser = haeuser.zumBacken(); ausgabe.hausliste = { json: haeuser.liste.map((h) => ({ ring: h.ring })) }; }
  melde('bereit');

  // ---- the Google 3D tiles round the quarter (kacheln3.js, 3DTilesRendererJS): only with the club's Cesium token on
  // this device, never stored. ?google=0 leaves them out; the button switches them.
  const token = tokenAufGeraet(Q), knopf = $('googleZeile');
  const rechteck = ausschnitt(frame, haeuser.liste.map((h) => h.ring));
  // ---- the shadows of houses and trees on the ground (schatten3.js); ?schatten=0 leaves them out
  if (Q.get('schatten') !== '0') {
    ladeSchritt('schatten'); schatten = starteSchatten3({ THREE, renderer, welt, rechteck, haeuser, konvergenz: frame.meridiankonvergenz_grad ?? 0 });
    if (sonneJetzt) schatten.sonne(sonneJetzt);
    baumKleid = ''; await kleideBaeume(baumTag); // the casting faces of the trees in their present dress
  }
  function googleAn(ja) {
    kacheln?.an(ja);
    bodenAuf(ja ? rechteck : null);
    licht.dunstig(ja); // the haze becomes the sky, so the horizon melts into it
    kameraP.far = ja ? KACHELN.fern : 4000; kameraP.updateProjectionMatrix();
    if (knopf) { knopf.setAttribute('aria-pressed', String(ja)); $('googleWert').textContent = ja ? 'an' : 'aus'; }
  }
  async function ladeGoogle() {
    melde('Lade Google-3D-Kacheln …');
    try {
      const { starteKacheln } = await import('./kacheln3.js');
      kacheln = await starteKacheln({ THREE, welt, scene, renderer, frame, rechteck, token, melde });
      googleAn(true);
      melde('bereit');
    } catch (e) { console.error(e); melde('Google-3D-Kacheln nicht geladen: ' + e.message); }
  }
  // the city round the quarter is the white architectural model (docs/bibel/ENTSCHEIDUNGEN.md, E1): Google's
  // photographed city only with ?stadt=0
  const stadtStil = Q.get('stadt') || 'a', mitStadt = stadtStil !== '0';
  if (token && knopf && !mitStadt) {
    knopf.hidden = false;
    knopf.onclick = () => { if (!kacheln) ladeGoogle(); else googleAn(!kacheln.istAn); };
    if (Q.get('google') !== '0') ladeGoogle();
  }
  // ---- the white city round the quarter (stadt3.js, docs/ARCHITEKTURWELT.md): the adults' world, white and still;
  // ?stadt=b|c the other treatments (M switches them), ?stadt=0 the photo instead
  let stadt = null, ball = null;
  const geschichteGruppe = new THREE.Group(); welt.add(geschichteGruppe); // (the story's things: geschichte3.js)
  // the story is the game (since Stand 151): it runs at the bare address, in the grey world of act 0. ?geschichte=0 opens
  // the free world without it (the colourful quarter, the afternoon, the festival); so do the test views (?sicht=…)
  const mitGeschichte = Q.has('geschichte') ? Q.get('geschichte') !== '0' : !Q.has('sicht') && !Q.has('akt');
  const akt = Q.has('akt') ? Number(Q.get('akt')) : mitGeschichte ? 0 : null; // (the story's acts; ?akt=0 shows the grey start without the story)
  // in act 0 only these stay in the world: the white model, the figure, the ball, the earth of the approach
  const bleibt = (c) => c === stadt?.gruppe || c === figur.mesh || c === ball?.gruppe || c === erde?.gruppe || c === geschichteGruppe;
  if (mitStadt) {
    ladeSchritt('stadt');
    const [vw, vs, ve, vn] = frame.ausschnitt_utm32, viertelM = [vw - E0, vs - N0, ve - E0, vn - N0];
    // how far the Boni has woken the city (locations/boni/erwachen.json, kept by the club; ?erwachen=1…6 to look at a stage)
    const erwachen = await json(new URL('erwachen.json', new URL('../../locations/boni/', import.meta.url))).catch(() => null);
    const stufeNr = Number(Q.get('erwachen')) || erwachen?.stufe || 1, saum = erwachen?.stufen?.find((x) => x.nr === stufeNr)?.saum_m ?? 0;
    stadt = await import('./stadt3.js').then((m) => m.starteStadt3({ THREE, welt, assets: ASSETS, licht: haeuser.material.uniforms, viertel: viertelM, utm0: [E0, N0], stil: stadtStil, saum, fenster }))
      .catch((e) => { console.error(e); melde('Stadtmodell nicht geladen: ' + e.message); return null; });
    if (stadt) {
      bodenAuf(viertelM); await stadt.geladen;
      // ---- the story's start (docs/bibel/STORY.md), so far only to look at with ?akt=0: winter, everything white, the
      // Boni too, nobody about; only the red ball beats under the snow in the middle of the court
      if (akt === 0) {
        stadt.viertelWeiss(true);
        ball = startePuck3({ THREE }); welt.add(ball.gruppe);
        licht.umwelt.set({ mode: 'pick', look: 'snow', season: 'winter', hour: 15 });
      } $('quellenStadt').hidden = false; // (the LGLN asks for its note right at the picture)
      addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) stadt.stil = { a: 'b', b: 'c', c: 'a' }[stadt.stil]; });
    }
  }
  // the sources of what is on screen: Google's own line while its tiles show
  // the tiles' sources, and the pictures among them (Google's logo, as the old world showed it through CesiumJS)
  let quellenStand = '';
  setInterval(() => {
    const q = kacheln?.istAn ? kacheln.quellen() : [], b = kacheln?.istAn ? kacheln.quellenBilder?.() ?? [] : [];
    const text = q.length ? ' · ' + q.join(' · ') : kacheln?.istAn ? ' · Google' : '', stand = text + b.join();
    if (stand === quellenStand) return; quellenStand = stand;
    const ziel = $('quellenGoogle'); ziel.textContent = text; $('quellen').classList.toggle('google', !!text);
    for (const src of b) ziel.append(Object.assign(document.createElement('img'), { src, alt: 'Google', style: 'height:1em;vertical-align:middle;margin-left:.4em' }));
  }, 1000);
  // ---- the afternoon (src/welt/nachmittag.js), as in the world: the kid at the court who challenges, a ball to bring
  // back, waving people, the pirouette at the climbing frame, experiences and jerseys. The kid and the ball are drawn
  // here, the bubbles follow this camera.
  let nachmittag = null;
  const tafel = (bilder, w, h) => { // frames side by side, for a sprite batch
    const c = Object.assign(document.createElement('canvas'), { width: bilder[0].width * bilder.length, height: bilder[0].height }), g = c.getContext('2d');
    bilder.forEach((b, i) => g.drawImage(b, i * b.width, 0)); return { c, w, h };
  };
  const laden = async (urls) => Promise.all(urls.map((u) => ladeBild(u)));
  const vonPlatz = ([a, b]) => [E0 + a * A[0] + b * B[0], N0 + a * A[1] + b * B[1]];
  const zuPlatzmeter = ([e, n]) => [(e - E0) * A[0] + (n - N0) * A[1], (e - E0) * B[0] + (n - N0) * B[1]];
  const projiziert = new THREE.Vector3();
  ladeSchritt('nachmittag');
  if (Q.get('nachmittag') !== '0' && akt !== 0) arbeit('nachmittag', () => starteNachmittag({
    ab: () => z.ab, zuGitter: vonPlatz, zuPlatz: zuPlatzmeter, manifest, frameImages, stimmung, melde, anstossen: () => {}, imSpiel: () => spiel.imSpiel,
    figuren: () => besetzungJetzt.map((x) => ({ kennung: x.kennung, en: x.en })),
    zumBild: (en, hoehe) => {
      if (!kameraJetzt) return null;
      const [x, y] = lokal(en); projiziert.copy(inSzene([x, y, hoehe])).project(kameraJetzt);
      if (projiziert.z > 1 || projiziert.z < -1) return null; // behind the eye
      return { x: ((projiziert.x + 1) / 2) * flaeche.w, y: ((1 - projiziert.y) / 2) * flaeche.h };
    },
    jedesBild: (fn) => nachBild.push(fn),
    stelleKind: async ({ bilder, en, asset, tempo }) => {
      const b = spriteBatch(THREE, tafel(await laden(bilder)).c, { bilder: bilder.length, anzahl: 1, fenster }), h = asset.worldHeight, w = (h * asset.frame.w) / asset.frame.h;
      welt.add(b.mesh);
      let fps = null;
      vorBild.push(() => { const t = tempo(); if (t !== fps) { fps = t; b.setze(0, { ort: [...lokal(en), 0], w, h, fps }); } b.zeit(performance.now() / 1000); });
    },
    stelleBall: async ({ bild, ort }) => {
      const b = spriteBatch(THREE, (await laden([bild]))[0], { anzahl: 1, fenster });
      welt.add(b.mesh);
      let war = undefined;
      vorBild.push(() => { const en = ort(), k = en ? en.join() : ''; if (k === war) return; war = k; b.setze(0, en ? { ort: [...lokal(en), 0.02], w: 0.32, h: 0.25, fest: 0 } : { ort: [0, 0, -100], w: 0, h: 0 }); });
    },
    herausfordern: () => { if (!spiel.imSpiel) spiel.herausfordern({ ...HERAUSFORDERUNG, onFinish: (e) => nachmittag?.spielEnde(e) }); },
    // a jersey from the afternoon: the figure's club green becomes its colour (null: the club green as drawn)
    trikot: async (farbe) => {
      const bilder = await frameImages(figurAsset, false, farbe ? { ersatz: trikotFarben(bildFarben(await ladeBild(new URL(figurAsset.file, ASSETS).href)), farbe), ziel: figurAsset.frame.h, leinwand: true } : { ziel: figurAsset.frame.h, leinwand: true });
      const t = new THREE.Texture(tafel(bilder).c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
      const u = figur.mesh.material.uniforms.u_streifen; u.value.dispose(); u.value = t;
    },
  }, { load: ladeSpeicher, save: speichere })).then((n) => {
    nachmittag = n;
    if (!n.stand.spiele && !['anflug', 'gelandet'].some((k) => document.body.classList.contains(k))) setTimeout(() => melde('Fahr los! Am Platz wartet jemand auf dich.'), 1500); // the one word a first afternoon needs (after the approach: at „Losfahren“)
  }).catch((e) => console.error('Nachmittag:', e));
  $('erlebnisseKnopf')?.addEventListener('click', () => { $('menue').hidden = true; nachmittag?.zeigeAlbum(); });
  window.welt3 = { THREE, renderer, scene, z, spiel, musik, // lage: for the measurement (src/diag/fps.js): which view, moving, far out
    get lage() { return { laden: document.body.classList.contains('laedt'), anflug: document.body.classList.contains('anflug'), titel: document.body.classList.contains('gelandet'), imSpiel: spiel.imSpiel, wechsel: fahrt.laeuft, ansicht: ansicht === 'iso' ? 'iso' : 'fahren', bewegt: !!z.faehrt, weit: ansicht === 'iso' ? breiteJetzt > 600 : ansicht === 'schraeg' ? ueber.abstand > 400 : abstand > 60 }; },
    get kacheln() { return kacheln; }, googleAn, get boden() { return bodenGezeichnet; }, get umwelt() { return licht.umwelt; }, stimmung, scheue, get passanten() { return passantenLauf; }, get autos() { return autos; }, get flug() { return flug; }, get erde() { return erde; }, get nachmittag() { return nachmittag; }, get zaehler() { return { ...zaehler, video: videoStand, nebenher: nebenher.stand(), teile: Object.fromEntries(Object.entries(zaehler.teile).map(([k, x]) => [k, [Math.round((x.summe / x.n) * 100) / 100, Math.round(x.max)]])), shader: renderer.info.programs?.length ?? null }; }, zaehlerNeu() { nebenher.neu(); for (const k of Object.keys(zaehler)) zaehler[k] = Array.isArray(zaehler[k]) ? [] : typeof zaehler[k] === 'object' ? {} : 0; }, get schmuck() { return schmuckJetzt; }, get verkehr() { return verkehr; }, get stadt() { return stadt; }, zumPlatz: ([e, n]) => [(e - E0) * A[0] + (n - N0) * A[1], (e - E0) * B[0] + (n - N0) * B[1]], get baumKleid() { return baumKleid; }, get ansicht() { return ansichtJetzt(); }, set ansicht(a) { view(a); }, get blick() { return { dreh, ueber: { ...ueber, ziel: [...ueber.ziel] }, fern: ueberFern }; }, view, fahrt, rahmen, haeuser, leute, baeume: baumListe.length, info: () => renderer.info.render };
  // ---- the approach (src/welt/anflug.js, erde3.js), as in the world: from the whole planet down onto the Boni, told in
  // the words of the intro, ending over the court; then the title with „Losfahren“ and „Gleich ein Spiel“. Seen
  // before: straight to the title (the menu or ?anflug=1 shows it again); ?sicht=… or ?ohneanflug opens without it.
  erde = null; flugWeite = 0; viertelAn = true; googleFlug = null; anflugVideo = null; // anflugVideo: the video of the approach while it plays
  /** The quarter (everything drawn round the court) hides while the camera is far up; the earth and Google's tiles stay. */
  const viertelZeigen = (ja) => {
    if (ja === viertelAn) return; viertelAn = ja;
    for (const o of welt.children) {
      if (o === erde?.gruppe || o === kacheln?.tiles?.group) continue;
      if (!ja) { o.userData.vorFlug = o.visible; o.visible = false; } else if ('vorFlug' in o.userData) { o.visible = o.userData.vorFlug; delete o.userData.vorFlug; }
    }
  };
  /** What shows at `weite` metres from the court: the quarter, the weather's colours, the sky of space, Google's tiles. */
  const landen = (weite, wolken = WOLKEN) => {
    const a = ankunft(weite); ankunftJetzt = a;
    viertelZeigen(a.viertel);
    if (kacheln && googleFlug !== a.viertel) { googleFlug = a.viertel; kacheln.flug(!a.viertel); }
    if (kacheln?.tiles) kacheln.tiles.group.visible = kacheln.istAn && (a.google || a.viertel);
    licht.roh(Q.has('roh') ? 1 : a.roh); himmelSetze(); // (?roh: the satellite's own colours all the way, for the recording of the approach)
    // through the cloud deck on a dull day (anflugvideo.js); rain and snow only below it
    const nebel = Q.has('roh') ? 0 : wolkenSchleier(weite, wetterLook, wolken), nacht = sonneJetzt?.nacht ?? 0;
    schleier.material.opacity = nebel; schleier.visible = nebel > 0.005;
    schleier.material.color.setRGB(...[0.8, 0.82, 0.85].map((c, i) => c + ([0.1, 0.11, 0.14][i] - c) * nacht));
    document.body.classList.toggle('unterwolken', unterWolken(weite, wolken));
  };
  // ---- the overview far out (30.11.): above `UEBER.fern` metres it is drawn as the approach is, from the earth (erde3.js,
  // loaded now if the approach did not); over the city the far city shows round the quarter (fernstadt.py)
  let ueberFern = false, erdeLaedt = null;
  // the overview's cloud deck lies high (30.11.): the approach's (1.3–3.2 km) came from the old fog rule and stood in the way
  const UEBER_WOLKEN = { oben: 16000, mitte: 11000, unten: 8000, dicht: Object.fromEntries(Object.entries(WOLKEN.dicht).map(([k, v]) => [k, v * 0.7])) };
  // ---- a trip over the white city (the story's way to school and back, buehne.kamerafahrt): the approach's camera
  // along a path of its own, the far city round it, the cinema bars with the captions; then back to the view as it was
  let fahrtJetzt = null, fahrtLoslassen = null;
  function kamerafahrt(punkte, zeilen, halten = false) {
    fahrtLoslassen?.();
    return new Promise((fertig) => {
      const f = kamerapfad(punkte), ende = Math.max(...punkte.map((p) => p.t)), t0 = performance.now(), u = $('untertitel');
      document.body.classList.add('kino'); stadt?.fernLaden(); if (stadt) { stadt.fern = true; stadt.sichtweite = 5200; } weitSicht = true;
      fahrtJetzt = (jetzt) => {
        const t = (jetzt - t0) / 1000, k = f(Math.min(t, ende));
        flugWeite = Math.min(k.weite, 600); flugJetzt = flugZustand(k, k.ziel, fovRig(aspekt()), aspekt()); landen(flugWeite);
        const z = zeilen.find((x) => t >= x.at && t < x.until); u.textContent = z?.text ?? ''; u.classList.toggle('an', !!z);
        if (t < ende) return;
        const aufraeumen = () => {
          fahrtJetzt = null; fahrtLoslassen = null; landen(UEBER.min); flugJetzt = null; ankunftJetzt = null; weitSicht = false;
          if (stadt) { stadt.fern = false; stadt.sichtweite = null; }
          document.body.classList.remove('kino', 'unterwolken'); u.classList.remove('an'); u.textContent = '';
          licht.roh(0); himmelSetze(); schleier.visible = false; kameraW.layers.mask = 1; rahmen.frisch();
        };
        if (halten) { if (!fahrtLoslassen) { fahrtLoslassen = aufraeumen; u.classList.remove('an'); fertig(); } return; } // (the last picture stays until let go)
        aufraeumen(); fertig();
      };
    });
  }
  const kamerafahrtTakt = (jetzt) => fahrtJetzt?.(jetzt);
  // ---- zoom levels (zoomstufen.js): + and − step, the bar top left shows the level and, in iso, which way is up
  let zoomZiel = null; // { fahren | schraeg: metres } while a step glides
  function zoomSchritt(r) {
    fahrt.beende();
    const v = ansichtJetzt();
    if (v === 'iso') { iso.zoom(r); zoomZiel = null; }
    else if (v === 'fahren') zoomZiel = { fahren: naechsteStufe(FAHREN, zoomZiel?.fahren ?? abstand, r) };
    else zoomZiel = { schraeg: naechsteStufe(UEBERBLICK, zoomZiel?.schraeg ?? ueber.abstand, r) };
  }
  function zoomFolgen(dt) {
    if (!zoomZiel) return;
    const k = Math.min(1, dt * 5), weich = (a, b) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * k);
    if (zoomZiel.fahren && ansicht === 'fahren') { abstand = weich(abstand, zoomZiel.fahren); if (Math.abs(Math.log(abstand / zoomZiel.fahren)) < 0.01) { abstand = zoomZiel.fahren; zoomZiel = null; } }
    else if (zoomZiel.schraeg && ansicht === 'schraeg') { ueber.abstand = weich(ueber.abstand, zoomZiel.schraeg); if (Math.abs(Math.log(ueber.abstand / zoomZiel.schraeg)) < 0.01) { ueber.abstand = zoomZiel.schraeg; zoomZiel = null; } }
    else zoomZiel = null;
  }
  let leisteWar = '';
  function leisteZeigen() {
    const el = $('zoomStufen'); if (!el) return;
    const v = ansichtJetzt();
    let n, an, name = '';
    if (v === 'iso') { n = ISO.stufen.length; an = stufe; name = isoName(sichtBreite(flaeche.w, ISO.stufen[stufe])); }
    else if (v === 'fahren') { n = FAHREN.length; an = n - 1 - stufeBei(FAHREN, zoomZiel?.fahren ?? abstand); }
    else { n = UEBERBLICK.length; const i = stufeBei(UEBERBLICK, zoomZiel?.schraeg ?? ueber.abstand); an = n - 1 - i; name = UEBERBLICK[i].name; }
    const viertel = ((dreh % 4) + 4) % 4, oben = v === 'iso' ? himmelsrichtung(richtung(frame.kompassrichtung_b_grad, dreh)) : '';
    const k = `${v}|${n}|${an}|${name}|${viertel}|${oben}`;
    if (k === leisteWar) return; leisteWar = k;
    el.innerHTML = Array.from({ length: n }, (_, i) => `<i${i === an ? ' class="an"' : i < an ? ' class="davor"' : ''}></i>`).join(''); // (far on the left, near on the right: as − and +)
    el.setAttribute('aria-valuenow', String(an + 1)); el.setAttribute('aria-valuemax', String(n));
    const nm = $('zoomName'); if (nm) { nm.textContent = name; nm.hidden = !name; }
    const ko = $('kompass'); if (ko) { ko.querySelector('b').textContent = oben; ko.dataset.viertel = String(viertel); ko.title = `Oben ist ${oben}`; }
  }
  function holeErde() {
    if (erde || erdeLaedt) return;
    const ecken = Object.values(ORT.geo.ecken_wgs84), mitteGeo = [0, 1].map((i) => ecken.reduce((s, e) => s + e[i], 0) / ecken.length);
    erdeLaedt = starteErde3({ THREE, welt, renderer, ursprung: [E0, N0], ort: mitteGeo, assets: ASSETS }).then((e) => {
      erde = e; erde.jahreszeit(jahrestag); erde.an(false);
      if (akt === 0) erde.schnee?.an(true); erde.schnee?.amBoni(schneeAmBoni);
    }).catch((e) => { console.error(e); melde('Erde nicht geladen: ' + e.message); });
  }
  function ueberblickFern() {
    if (fahrtJetzt) return; // (a trip over the city drives the far city itself)
    const imFlug = document.body.classList.contains('anflug') || document.body.classList.contains('gelandet') || spiel.imSpiel;
    if (imFlug) { ueberFern = false; return; } // (the approach and the title drive the earth themselves)
    const drin = ansicht === 'schraeg' && !fahrt.laeuft;
    document.body.classList.toggle('weitoben', drin && ueber.abstand > 450); // (speech bubbles only near the ground: rahmen.css)
    if (drin && ueber.abstand > UEBER.fern) holeErde();
    if (drin && ueber.abstand > UEBER.fern && erde) {
      const k = { weite: ueber.abstand, richtung: ueber.kurs, neigung: Math.min(ueber.neigung, ueberNeigungBis(ueber.abstand)) }; // (far up the tilt eases off: the planet stays round Hannover)
      flugWeite = ueber.abstand; flugJetzt = flugZustand(k, ueber.ziel, fovRig(aspekt()), aspekt()); landen(flugWeite, UEBER_WOLKEN);
      if (!ueberFern) { ueberFern = true; erde.an(true); document.body.classList.add('fernblick'); $('quellenEox').hidden = false; if (erde.schnee && akt === 0) $('quellenSchnee').hidden = false; }
      if (akt === 0) erde.grau?.(Math.max(0, Math.min(1, (6000 - flugWeite) / 3000)));
    } else if (ueberFern) {
      landen(UEBER.min); flugJetzt = null; ankunftJetzt = null; erde?.an(false); ueberFern = false; document.body.classList.remove('fernblick');
      $('quellenEox').hidden = true; $('quellenSchnee').hidden = true; schleier.visible = false; kameraW.layers.mask = 1; document.body.classList.remove('unterwolken'); himmelSetze();
    }
    const fernStadt = drin && !ueberFern && ueber.abstand > UEBER.stadt; // (out over the city: the far city round the quarter)
    if (stadt && stadt.fern !== fernStadt) { stadt.fern = fernStadt; weitSicht = fernStadt; if (fernStadt) stadt.fernLaden(); else stadt.sichtweite = null; }
    if (stadt && fernStadt) stadt.sichtweite = Math.max(5200, ueber.abstand * 2.2); // (higher up the haze lies farther: the whole city from above)
  }
  // the cloud deck: a veil over the whole picture (both layers), drawn last
  const schleier = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, opacity: 0 }));
  schleier.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4(transformed, 1.0); gl_Position = vec4(position.xy, 0.0, 1.0);'); };
  schleier.frustumCulled = false; schleier.renderOrder = 2000; schleier.visible = false; schleier.layers.enable(1);
  scene.add(schleier);
  /**
   * The approach's field of view (rig degrees): while the video plays, the video's own on this screen (videoFov: else the
   * snow drawn over it lies beside its earth on screens wider than the video); after it, back to the usual over 3 s.
   */
  let videoSeiten = null;
  const fovFlug = (t = 99) => {
    const a = aspekt(), normal = fovRig(a);
    if (anflugVideo?.seiten) videoSeiten = anflugVideo.seiten;
    if (!videoSeiten) return normal;
    const v = rad(videoFov(videoSeiten, a)), k = Math.max(0, Math.min(1, (t - ANFLUG_VIDEO.bis) / 3)), w = k * k * (3 - 2 * k);
    return v + (normal - v) * w;
  };
  const mitFlug = !Q.has('sicht') && !Q.has('ohneanflug') && Q.get('anflug') !== '0';
  let menueZuerst = false, nachIntro = null, startNeu = null, losWeiter = null, stummGelandet = false;
  // the start menu's picture (30.11.): the grey city from far above, the heart beating small and red at the Boni in the
  // middle, the camera going round it slowly; it gives nothing away of the story. Only while the menu stands.
  const TITELBILD = { weite: 1700, neigung: 52, richtung: 200, grad_je_s: 1.2, versatz: [380, 380], sicht: 2400 }; // (sicht: how far the city is drawn there, m: the menu stays light, and so the pad quick) // (versatz: m right of and beyond the Boni the eye aims at)
  let flugSetze = null, titelKreis = null; // (titelKreis: since when the menu's camera goes round, or null)
  vorBild.push(() => {
    if (titelKreis == null || !flugSetze || !document.body.classList.contains('gelandet')) return;
    const s = (performance.now() - titelKreis) / 1000, r = (TITELBILD.richtung + s * TITELBILD.grad_je_s) % 360, b = rad(r);
    // the eye looks at a point beside the Boni, so the heart beats below and right of the logo, not behind it
    const vor = [Math.sin(b), Math.cos(b)], rechts = [Math.cos(b), -Math.sin(b)], [ra, va] = TITELBILD.versatz;
    flugSetze({ ziel: [-rechts[0] * ra + vor[0] * va, -rechts[1] * ra + vor[1] * va, 0], weite: TITELBILD.weite, neigung: TITELBILD.neigung, richtung: r, stadt: true, t: 999 });
    if (stadt) stadt.sichtweite = TITELBILD.sicht;
  }); // (the story's start menu, below)
  let losGegangen = null; const vomTitel = mitFlug ? new Promise((ok) => { losGegangen = ok; }) : Promise.resolve(); // (the story waits for „Losfahren“)
  if (mitFlug) {
    document.body.classList.add('anflug');
    const ecken = Object.values(ORT.geo.ecken_wgs84), mitteGeo = [0, 1].map((i) => ecken.reduce((s, e) => s + e[i], 0) / ecken.length);
    $('quellenEox').hidden = false; // the satellite picture is on screen: its source too
    ladeSchritt('erde'); erde = await starteErde3({ THREE, welt, renderer, ursprung: [E0, N0], ort: mitteGeo, assets: ASSETS, fehler: Number(Q.get('erdefehler')) || undefined }).catch((e) => { console.error(e); melde('Erde nicht geladen: ' + e.message); return null; });
    if (!Q.has('roh')) erde?.jahreszeit(jahrestag); // (the recording keeps the summer picture: the season comes when it plays)
    if (akt === 0 && !Q.has('roh')) erde?.schnee?.an(true); // the story's Germany: grey and snowed in, the rest of the world as it is (ENTSCHEIDUNGEN E1)
    stadt?.fernLaden(); // the far city for the flight over Hannover (fernstadt.py): it loads while the approach comes down from space
    if (erde?.schnee) { $('quellenSchnee').hidden = false; erde.schnee.amBoni(schneeAmBoni); }
    // the quarter's shaders and pictures made ready now, while it still shows: hidden for the flight, it came all at once
    // on landing, in one frame (measured with tools/diag/profil.mjs, CPU slowed 4×: 210–220 ms, texSubImage2D, image
    // decoding and shader compiling)
    {
      // (the pictures one at a time with the planner, in slices: one task of 170 ms at the start before. Not
      // compileAsync: in Three.js 0.170 it threw in its own polling, the promise never came, and the flight stayed black)
      ladeSchritt('shader'); const kam = stelleKamera(); renderer.compile(scene, kam);
      const texturen = new Set(), sammle = (t) => { if (t?.isTexture) texturen.add(t); };
      scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) { for (const k of ['map', 'alphaMap', 'normalMap']) sammle(m[k]); for (const u of Object.values(m.uniforms ?? {})) sammle(u?.value); } });
      ladeSchritt('hochladen'); const hoch = nebenher.auftrag('hochladen', (function* () { for (const t of texturen) { renderer.initTexture(t); yield; } })());
      await nebenher.leeren({ budget: 12 }); await hoch;
      // and drawn once, still under the loading screen, with nothing left out for being off the picture: so every
      // mesh's geometry goes up to the graphics card now (on the phone the quarter's first frame at landing took 134 ms)
      ladeSchritt('erstesBild');
      const ausgelassen = []; scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; ausgelassen.push(o); } });
      licht.zeichne(scene, kam);
      for (const o of ausgelassen) o.frustumCulled = true;
      // and wiped again: that picture is the court from the drive camera, and it stayed on the canvas until the
      // approach drew its first frame; on a slow device the Boni flashed up between loading screen and video (30.11.)
      { const farbe = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
        renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.setClearColor(farbe, alpha); }
    }
    flug = starteAnflug({
      // (over the city, flugweg.js: the camera's target moves; the quarter and the far city show, the letterbox comes)
      setze: flugSetze = (k) => {
        flugWeite = k.stadt ? Math.min(k.weite, 600) : k.weite; flugJetzt = flugZustand(k, k.ziel ?? [0, 0, 0], fovFlug(k.t), aspekt()); landen(flugWeite);
        if (stadt && stadt.fern !== k.stadt) { stadt.fern = k.stadt; weitSicht = k.stadt; stadt.sichtweite = k.stadt ? 5200 : null; erde?.an(!k.stadt); } // (over the city the white ground lies on its own: the satellite earth would draw over it)
        if (akt === 0) erde?.grau(Math.max(0, Math.min(1, (6000 - flugWeite) / 3000))); // (low over Hannover, where the grey cover fades: the picture itself grey)
        document.body.classList.toggle('kino', !!k.stadt);
      },
      untertitel: $('untertitel'), stimmen: new URL('voice/', ASSETS), renderEreignis: { addEventListener: (fn) => vorBild.push(fn) },
      lautstaerke: () => (Q.get('ton') === '0' ? 0 : settings.sound ?? 0.75),
      beiZeile: (g) => { if (g.puls) musik.ereignis('puls'); }, // (the heart under the snow beats in the music)
      amEnde: () => {
        document.body.classList.remove('anflug'); document.body.classList.add('gelandet'); rahmen.frisch();
        if (!stummGelandet) try { localStorage.setItem('boni.anflug', 'gesehen'); } catch { /* private window */ } // (not when the menu only stands at the last picture)
        if (nachIntro) { const n = nachIntro; nachIntro = null; n(); return; } // („Neues Spiel“: after the intro straight into the story)
        if (menueZuerst) titelKreis = performance.now(); // (back at the menu after „Intro ansehen“: its picture from far above again)
        $('los').focus({ preventScroll: true });
      },
    });
    $('ueberspringen').onclick = () => flug.ueberspringe();
    // off the title: into the remembered view (smoothly, out of the approach's last picture), or straight into a match
    const los = (mitSpiel) => {
      titelKreis = null;
      document.body.classList.remove('gelandet'); $('los').blur(); $('losSpiel').blur();
      const fertig = () => { flugJetzt = null; ankunftJetzt = null; erde?.an(false); weitSicht = false; if (stadt) { stadt.fern = false; stadt.sichtweite = null; } document.body.classList.remove('kino'); $('quellenEox').hidden = true; $('quellenSchnee').hidden = true; licht.roh(0); himmelSetze(); kameraW.layers.mask = 1; schleier.visible = false; document.body.classList.remove('unterwolken'); rahmen.frisch(); };
      if (mitSpiel && !geschichte) { fertig(); starteSpiel(); return; }
      if (geschichte) { geschichte.vorLos?.(); ansicht = 'iso'; stufe = 8; isoVersatz = [0, 0]; } // the story: the red light leads home (geschichte3.js)
      losGegangen?.();
      const nach = ansicht;
      nachFlug = fertig;
      fahrt.wechsle({ nach: () => zustand(nach), amEnde: () => { nachFlug = null; fertig(); }, wohin: nach });
      flugJetzt = null; // (the rig has read it: the change starts from the approach's picture)
      if (nachmittag && !nachmittag.stand.spiele) setTimeout(() => melde('Fahr los! Am Platz wartet jemand auf dich.'), 1500);
    };
    $('los').onclick = () => los(false);
    $('losSpiel').onclick = () => los(true);
    // the intro: from space to above the city as a video (anflugvideo.js), when it is there in time; else all of it
    // live. ?video=0 flies live; the recording (?roh) never plays it; the video plays once (a second intro flies live)
    let videoFrei = !!videoVorab;
    const introStarten = () => {
      titelKreis = null; if (stadt?.fern) stadt.sichtweite = 5200; // (the intro's own distance again: TITELBILD.sicht was the menu's)
      document.body.classList.remove('gelandet'); document.body.classList.add('anflug'); rahmen.frisch();
      if (videoFrei && erde) {
        videoFrei = false;
        flug.setze(0); // held at the start until the video plays or is given up
        ladeSchritt('video'); anflugVideo = spieleAnflugVideo3({ THREE, renderer, video: videoVorab, flug, szene: scene, jahreszeitU: erde.jahreszeitU, grauU: erde.grauU, jedesBild: (fn) => vorBild.push(fn), beiErgebnis: (t) => { videoStand = `${t}, ${videoArt}`; } });
        anflugVideo.bereit.then((laeuft) => { if (!laeuft && !flug.fertig) flug.laufe(0); });
      } else flug.laufe(0);
    };
    // the story starts at its menu (30.11.): „Neues Spiel“ shows the intro the first time and then goes straight into the
    // story, „Weiterspielen“ goes on where the save stands, „Intro ansehen“ shows it again and comes back here. The
    // first press there also lets the browser play sound and go full screen. ?anflug=1 plays the intro first, as before.
    menueZuerst = mitGeschichte && Q.get('anflug') !== '1';
    if (menueZuerst) {
      stummGelandet = true; flug.ueberspringe(); stummGelandet = false; // (the intro is not seen yet)
      titelKreis = performance.now(); // (the menu's own picture from far above, TITELBILD)
      $('introKnopf').onclick = () => { nachIntro = null; introStarten(); };
      losWeiter = () => los(false);
      const introGesehen = () => { try { return localStorage.getItem('boni.anflug') === 'gesehen'; } catch { return true; } };
      startNeu = () => { if (introGesehen()) los(false); else { nachIntro = () => los(false); introStarten(); } };
    } else if (anflugGesehen && Q.get('anflug') !== '1') flug.ueberspringe();
    else if (videoVorab && erde) introStarten();
  }
  if (anflugVideo?.warm) { ladeSchritt('videowarm'); await anflugVideo.warm; } // (the video warmed up under the loading screen)
  // ---- the story (geschichte3.js, docs/rpg/), in the grey world of act 0 (mitGeschichte above). The world lends it a
  // stage: the figure and how it moves, the camera, a group for its things, the puck, the pixel ground
  if (mitGeschichte) {
    if (!ball) { ball = startePuck3({ THREE }); welt.add(ball.gruppe); }
    const knopfText = { jetzt: undefined };
    /** The story's camera cues (dialogue and direction data): smoothly, from where the camera is. */
    const kameraCue = (cue) => {
      flugAufraeumen();
      const f = zuLokal(z.ab);
      if (cue === 'zuhause' || cue === 'iso' || cue === 'mittelkreis') {
        stufe = cue === 'zuhause' ? 10 : 9; isoVersatz = cue === 'mittelkreis' ? [-f[0], -f[1]] : [0, 0];
        fahrt.wechsle({ nach: () => zustand('iso'), amEnde: () => { ansicht = 'iso'; }, wohin: 'iso' }); rahmen.frisch();
      } else if (cue === 'hinter_figur' || cue === 'puck') {
        kurs = ((Math.atan2(-f[0], -f[1]) * 180) / Math.PI + 360) % 360; abstand = cue === 'puck' ? 7 : 12; // (looking from the child towards the court)
        fahrt.wechsle({ nach: () => zustand('fahren'), amEnde: () => { ansicht = 'fahren'; }, wohin: 'fahren' }); rahmen.frisch();
      } else console.debug('Kamera: unbekannter Hinweis', cue);
    };
    const bildPunkt = new THREE.Vector3();
    const buehne = {
      THREE, z, zusatz, gruppe: geschichteGruppe, puck: ball, pixelBoden, fenster, bereit: vomTitel, ohneFlug: !mitFlug,
      achsenWinkel: Math.atan2(A[1], A[0]), // (court axis a in local metres: things along the court turn with it)
      zuLokal, zuPlatz: ([x, y]) => [x * A[0] + y * A[1], x * B[0] + y * B[1]],
      setzeFigur(ab) { z.ab = [...ab]; z.ziel = null; },
      frei: (ab, von) => loese(ab, von ?? ab, hindernisse), // (out of walls and fences, towards `von`)
      figurWechseln, figurZeigen(ja) { figurDa = ja; }, figurHoehe: () => fh,
      /** Another figure, drawn `mass` times its pictures' height (a child as tall as its age: geschichte3.js, figuren.js). */
      async figurWechselnMass(id, ersatz = {}, mass = 1) { await figurWechseln(id, ersatz); fh *= mass; fw *= mass; },
      /** The iso view at zoom step `stufe` (ISO.stufen), looking at `ziel` (local metres) instead of the figure (the house being chosen). */
      isoBlick({ stufe: s = stufe, ziel = null } = {}) { stufe = Math.max(0, Math.min(ISO.stufen.length - 1, s)); const f = zuLokal(z.ab); isoVersatz = ziel ? [ziel[0] - f[0], ziel[1] - f[1]] : [0, 0]; },
      zumBild([x, y, h]) {
        if (!kameraJetzt) return null;
        bildPunkt.copy(inSzene([x, y, h])).project(kameraJetzt);
        if (bildPunkt.z > 1 || bildPunkt.z < -1) return null; // behind the eye
        return { x: ((bildPunkt.x + 1) / 2) * flaeche.w, y: ((1 - bildPunkt.y) / 2) * flaeche.h };
      },
      kamera: kameraCue,
      rechts: () => { const k = rad(bildKurs()); return [Math.cos(k), -Math.sin(k)]; },
      abstand: () => (kameraJetzt ? abstandJetzt(kameraJetzt) : 20),
      /** The button at the fixed place (bottom middle, where „Spiel starten“ is): what the child can do now, or nothing. */
      aktionKnopf(text) { if (text === knopfText.jetzt) return; knopfText.jetzt = text; startKnopf.textContent = text ? `${text} ▶` : ''; startKnopf.style.display = text ? 'block' : 'none'; },
      jedesBild(fn) { let t = performance.now(); vorBild.push(() => { const n = performance.now(); fn(Math.min(0.1, (n - t) / 1000)); t = n; }); },
      lautstaerke: () => (Q.get('ton') === '0' ? 0 : settings.sound ?? 0.75),
      klang: (name, staerke) => musik.ereignis(name, staerke), // (a story moment in the music: the puck's beat)
      schneefall(ja) { const fx = $('weatherFx'); if (fx) fx.style.visibility = ja ? '' : 'hidden'; }, // (the world's falling snow, over the picture)
      zuhauseMenue(fn) { const b = $('zuhauseZeile'); if (b) { b.hidden = false; b.onclick = () => { rahmen.menue.zeige(false); fn(); }; } },
      /** A menu row of the story (shown only in the story): its id in welt.html, what it does. */
      menueZeile(id, fn) { const b = $(id); if (b) { b.hidden = false; b.onclick = () => { rahmen.menue.zeige(false); fn(); }; } },
      /** A trip over the white city (kapitel 1: to school and back): the camera along `punkte` (anflug.js kamerapfad),
       * `zeilen` [{ at, until, text }] in the cinema bars. Resolves when it is over; the view is as before. */
      kamerafahrt: ({ punkte, zeilen = [], halten = false }) => kamerafahrt(punkte, zeilen, halten),
      /** After a trip that holds its last picture (halten): back to the view as it was. */
      kamerafahrtLoslassen: () => { fahrtLoslassen?.(); },
      /** The figure moved to another place at once (a switch to another child): the camera glides over from `vonAb`. */
      gleite(vonAb) { const a = zuLokal(vonAb), b = zuLokal(z.ab); gleit = [a[0] - b[0] + gleit[0], a[1] - b[1] + gleit[1]]; },
    };
    geschichte = await import('./geschichte3.js').then((m) => m.starteGeschichte3({ manifest, assets: ASSETS, ort: new URL('../../locations/boni/geschichte/', import.meta.url), buehne }))
      .catch((e) => { console.error(e); melde('Geschichte nicht geladen: ' + e.message); return null; });
    if (geschichte) { startKnopf.onclick = () => geschichte.aktion(); startKnopf.style.display = 'none'; if (!mitFlug) { ansicht = 'iso'; stufe = 10; } }
    window.welt3.geschichte = geschichte;
  }
  // the start menu's words: „Weiterspielen“ once a family is chosen (a story under way), else „Neues Spiel“ (above)
  if (menueZuerst && geschichte) {
    const weiter = geschichte.begonnen;
    $('los').textContent = weiter ? 'Weiterspielen ▶' : 'Neues Spiel ▶';
    $('los').onclick = weiter ? losWeiter : startNeu;
    $('neuKnopf').hidden = !weiter; $('neuKnopf').onclick = () => geschichte.vonVorn();
    $('introKnopf').hidden = false; $('losSpiel').hidden = true;
  }
  document.body.classList.remove('laedt'); // the world stands: its controls may show
  melde('bereit'); rahmen.frisch(); bedienung.markiere();
  requestAnimationFrame(bild);
}
main().catch((e) => { console.error(e); melde(`Die Welt konnte nicht geladen werden. (${e.message})`); });
