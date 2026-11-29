// World view of a place: the official aerial photo on the ground, the real building footprints as
// volumes, streets, paths, trees and the court from locations/<ort>/geo (tools/ort/geodaten.py).
// Same 3D stack as the intro (CesiumJS from the CDN). With the club's Cesium ion token on this
// device the Google photorealistic 3D tiles can be switched on as well; without it the view
// stands on the aerial photo alone. An inspection view, not gameplay yet.
import ORT from '../../locations/boni/ort.js';
import { RELIEF } from '../bau/haus.js';
import { fromUtm32, toUtm32 } from './utm.js';
import { placeLibrary, usable, frameImages, fahrbahnen, vomFahrdamm, spots, varianten, ersatzfarben } from './bibliothek.js';
import { figurenschatten } from './figurenschatten.js';
import { wolken } from './wolken.js';
import '../native/pads.js'; // inside the Android app the pads come from the app itself (no effect anywhere else)
import { hoere } from './steuerpult.js';
import { spuren } from './spuren.js';
import { ladeSzenen, aufgeloest, besetzung, reaktion, kalenderSchmuck } from './szene.js';
import { zeichneSchmuck, schmuckAssets } from './schmuck.js';
import { hain, haltAbstand, kronenkarte, baumbilder, pflanze, schattenwerfer, wiegeMass, baumstand, standName, laubfall, laubtreiben, LICHT } from './baeume.js';
import { createEnvironment, weatherPanel, LEUCHT_FARBE } from '../intro/environment.js';
import { surfaceFor, setSurface } from '../game/surface.js';
import { starte, schritt } from './spieler.js';
import { pixelboden } from './pixelboden.js';
import { starteAnflug } from './anflug.js';
import { baueHindernisse, davor, ersetzeZusatz } from './hindernisse.js';
import { ladeLuftbild, rechteck, ausschnitt } from './luftbild.js';
import { platzmeter } from './baeume.js';
import { baueHaeuser } from './haeuser.js';
import { bodenplan, bodenKacheln } from './boden.js';
import { kleinteile, bodenZier, bodenZustand } from './bodenzier.js';
import { stellplaetze, besetze, stelleAutos, grundrisse, fahrraeder } from './autos.js';
import { gehwege, passanten, zeigePassanten } from './passanten.js';
import { strassen, fahrten, fahre, draussen, eiswagenDa, eiswagenFahrt, scheinwerfer } from './verkehr.js';
import { starteGeraeusche } from './geraeusche.js';
import { ISO, istIso, starteIso } from './iso.js';
import { RIG, breiteBei, fuehrung, kameraAdapter } from './rig.js';
import { starteBedienung, naechsteAnsicht } from './bedienung.js';
import { starteNachmittag, HERAUSFORDERUNG, trikotFarben, bildFarben } from './nachmittag.js';
import { STUFEN, WAHLEN, startStufe, neuerRegler, regle, p95, dauernd } from './leistung.js';
import { load as ladeSpeicher, save as speichere } from '../engine/storage.js';
import { starteMeldung, starteRahmen, padNamen, QUELLEN_KURZ } from './rahmen.js';
import { PLATZ_EINGAENGE } from './hindernisse.js';
import { ladeBild, tafelmass } from './bild.js';

const CESIUM_VERSION = '1.147.0';    // keep in step with tools/android/build.sh and package.json
const GOOGLE_3D_TILES = 2275207;     // Cesium ion asset, as in the intro
const TOKEN_KEY = 'boniCesiumToken'; // the Cesium ion token on this device
const LGLN = 'https://opendata.lgln.niedersachsen.de/doorman/noauth/';
const FALLBACK_HEIGHT = 10;          // metres, for footprints without any height information
const GAME_VIEW = { heading: ORT.blick.richtung, tilt: ORT.blick.neigung }; // the game camera: looking A → B, 60° from vertical (locations/boni/ort.js)
// The houses of haeuser.js wait for the owner's approval: ?haeuser=neu shows the whole quarter dressed in the
// SpriteCook façade kits (assets/welt/haeuser/bausaetze.json); without it every footprint stays the plain volume it was.

const Q = new URLSearchParams(location.search);
// ?fassadenschatten=0 … 1: how strong the shade painted on the façades is (cornices, sills, reveals); 0 shows the flat pictures
const FASSADENSCHATTEN = Q.has('fassadenschatten') ? Math.min(1, Math.max(0, Number(Q.get('fassadenschatten')) || 0)) : 1;
// distance haze on the Google tiles and coarser far tiles (see showGoogle). ?dunst=0 off; ?dunst=a,b,s tunes it:
// clear up to a metres beyond the edge of the drawn quarter, full strength s (0–1) from b metres beyond it
const DUNST = Q.get('dunst') !== '0';
const DUNST_WERTE = (() => { const v = (Q.get('dunst') ?? '').split(',').map(Number); return v.length === 3 && v.every(Number.isFinite) ? v : [0, 1500, 0.8]; })();
const ort = Q.get('ort') || 'boni';
const base = new URL(`../../locations/${ort}/geo/`, import.meta.url);
const load = (name) => fetch(new URL(name, base)).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json(); });
const $ = (id) => document.getElementById(id);
// what the world has to say: for everyone on the picture (one place, rahmen.js), for the makers in the workshop
const melde = starteMeldung();
const status = (text) => { $('status').textContent = text; melde(text); };

function loadCesium(dir) {
  window.CESIUM_BASE_URL = dir;
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = `${dir}Widgets/widgets.css`;
  document.head.appendChild(css);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = `${dir}Cesium.js`; s.onload = () => res(window.Cesium); s.onerror = () => rej(new Error('CesiumJS konnte nicht geladen werden (Netz?)'));
    document.head.appendChild(s);
  });
}

const LAYERS = [
  { id: 'luftbild', name: 'Luftbild (eigene Kopie, 0,5 m)', on: true },
  { id: 'luftbildlive', name: 'Luftbild live vom LGLN (0,2 m)', on: true },
  { id: 'pixelboden', name: 'Pixel-Boden um den Platz', on: true },
  { id: 'google', name: 'Google-3D-Kacheln', on: false },
  { id: 'nutzung', name: 'Straßen, Wege, Flächen (ALKIS)', on: false },
  { id: 'gebaeude', name: 'Gebäude als Volumen (ALKIS)', on: true },
  { id: 'relief', name: 'Fassaden-Relief (3D, um den Platz)', on: Q.get('relief') !== '0' },
  { id: 'wurf', name: 'Schlagschatten der Häuser (bei Sonne)', on: Q.get('schlagschatten') !== '0' },
  { id: 'wege', name: 'Wegelinien (OSM)', on: false },
  { id: 'baeume', name: 'Bäume mit Schatten (OSM-Standorte)', on: true },
  { id: 'einfriedungen', name: 'Zäune, Mauern (OSM)', on: true },
  { id: 'platz', name: 'Bolzplatz: Zaun und Tore (Platzmodell)', on: true },
  { id: 'platzmarken', name: 'Platz-Ecken und Achsen (Prüfung)', on: false },
  { id: 'bibliothek', name: 'Art-Bibliothek (SpriteCook)', on: true },
];
const USE_COLOR = { 'Straßenverkehr': '#8d8a85', 'Weg': '#d9c79a', 'Wohnbaufläche': '#e8dcc0', 'Sport-, Freizeit- und Erholungsfläche': '#8fbf6a' };

async function main() {
  // The game reads this once when its modules load (config.js, projection.js): it marks the real court.
  // Set before anything from the game is imported; toCss and the rest follow once the scene exists.
  globalThis.BONI_3D = { pausiert: true };
  // ?relieftiefe=3 makes the façade relief that many times deeper: a trial switch for comparing looks
  // (docs/art/HAEUSER.md, Relief). Without it the measured depths of haus.js apply.
  { const k = Number(Q.get('relieftiefe')); if (k > 0 && k !== 1) for (const teil of ['rahmen', 'bank', 'gesims']) RELIEF[teil] *= Math.min(k, 8); }
  // the list of picture options in the menu remembers whether it was open
  {
    const merke = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* private window */ } return null; };
    const klappe = $('ebenenKlappe');
    klappe.open = merke('boni.ebenen') === 'auf';
    klappe.ontoggle = () => merke('boni.ebenen', klappe.open ? 'auf' : 'zu');
  }
  status('Lade Geodaten …');
  const [frame, gebaeude, nutzung, wege, baeume, einfriedungen, platz, ausstattung, flaechen] = await Promise.all(
    ['rahmen.json', 'gebaeude.geojson', 'nutzung.geojson', 'wege.geojson', 'baeume.geojson', 'einfriedungen.geojson', 'platz.geojson', 'ausstattung.geojson', 'flaechen.geojson'].map(load));
  // The art library: sprites stand where their manifest entry binds them (see bibliothek.js)
  const manifest = await fetch(new URL('../../assets/manifest.json', import.meta.url), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { assets: [] })).catch(() => ({ assets: [] }));
  const preview = Q.get('preview') === 'art';
  // Scenes: who is in the quarter and how the crowd answers the match (szene.js, locations/<ort>/szenen/, docs/SZENEN.md).
  // ?szene=name picks one; otherwise the one chosen on this device, otherwise the place's standard.
  const szenenDaten = await ladeSzenen(new URL(`../../locations/${ort}/szenen/`, import.meta.url)).catch((e) => { console.error(e); return { standard: null, orte: {}, szenen: {} }; });
  const stimmung = { jubelBis: 0 }; // until when the crowd cheers (performance.now()), read by the figures' animation
  let szeneAkt = null;
  const geo = { baeume, ausstattung, einfriedungen, wege, platz };
  // The grove: size from the canopy survey where it reaches, species and mirroring by the tree's id (baeume.js)
  const ASSETS = new URL('../../assets/', import.meta.url);
  const baumArten = usable(manifest, preview).filter((a) => a.place.layer === 'baeume');
  // mapped trees, plus the crowns the canopy survey shows where OSM has no tree (not on the court itself)
  const krKarte = await kronenkarte(new URL('intro/boni_schatten_hoehen.png', ASSETS).href);
  // … and no tree grows into a house: too wide for its place it is drawn smaller, or left out (baeume.js, haltAbstand)
  const hausRinge = gebaeude.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []).map((v) => v[0]));
  const baumListe = haltAbstand(hain(baeume.features, frame, baumArten, krKarte,
    { sperre: (a, b) => Math.abs(a) < 13.4 && Math.abs(b) < 9.8 }), hausRinge, (art) => { const a = baumArten.find((x) => x.id === art); return a ? a.frame.w / a.frame.h : 0.8; }, frame);
  // nothing of the art library stands on a carriageway: such a mapped point moves behind the kerb (bibliothek.js, vomFahrdamm)
  const fahrdamm = fahrbahnen(nutzung);
  // The trees' pictures. Every tree wears the dress of its own day of the year (baeume.js, baumstand): one of the four
  // seasons, or a step on the way from one to the next. A picture is made once per species and dress, when first needed.
  const baumBilder = Object.fromEntries(await Promise.all(baumArten.map(async (a) => [a.id, await baumbilder(a, ASSETS)]))); // the summer trees: what shows until the season is known
  const baumSaetze = new Map(baumArten.map((a) => [`${a.id}|sommer`, Promise.resolve(baumBilder[a.id])])), baumKleid = new Map(); // "species|dress" → pictures (a promise); tree id → its pictures
  const baumSatz = (art, stand) => { const k = `${art}|${standName(stand)}`; if (!baumSaetze.has(k)) baumSaetze.set(k, baumbilder(baumArten.find((a) => a.id === art), ASSETS, stand).catch(() => baumBilder[art])); return [k, baumSaetze.get(k)]; };
  const bildVon = (t) => (t.art ? baumKleid.get(t.id) ?? baumBilder[t.art] : null);
  let kleines = null, atmerListe = []; // kleines: traces and small movement (spuren.js), made with the first picture; atmerListe: who breathes in the cold
  let baumTag = null, laub = null; // laub: the falling leaves (baeume.js, laubtreiben), made with the first picture drawn
  const laubSpender = (tag) => baumListe.map((t) => ({ en: t.en, hoehe: t.hoehe, krone: t.krone, faellt: laubfall(baumstand(t.id, tag)) }));
  async function kleideBaeume(tag) { // dress the grove for this day; redraw it only if a tree changed
    baumTag = tag;
    const neu = new Map();
    for (const t of baumListe) if (t.art && baumBilder[t.art]) { const [, satz] = baumSatz(t.art, baumstand(t.id, tag)); neu.set(t.id, await satz); }
    if (baumTag !== tag) return; // the day moved on meanwhile
    let anders = false;
    for (const t of baumListe) if (neu.has(t.id) && bildVon(t) !== neu.get(t.id)) { anders = true; baumKleid.set(t.id, neu.get(t.id)); }
    laub?.setze(laubSpender(tag)); // who sheds leaves today
    if (anders) build();
  }
  const figur = manifest.assets.find((a) => a.id === 'character.skater.stride' && (a.approved || preview));
  // The roaming figure is the art library's skater (the 32 px chibi in the club's jersey), at stage scale.
  // `trikot`: the main colour of a jersey from the afternoon (nachmittag.js); null: the club green as drawn
  const farbenVon = async (a) => bildFarben(await ladeBild(new URL(a.file, ASSETS).href));
  async function ladeFigurBilder(trikot = null) {
    const kleid = async (a) => (trikot ? { ersatz: trikotFarben(await farbenVon(a), trikot) } : {});
    const b = { rechts: await frameImages(figur, false, await kleid(figur)), links: await frameImages(figur, true, await kleid(figur)), seiten: figur.frame.w / figur.frame.h };
    // the camera turns with the figure: where there are pictures of it from behind and from the front, it shows them
    for (const [sicht, id] of [['hinten', 'character.skater.stride-hinten'], ['vorn', 'character.skater.stride-vorn']]) {
      const a = manifest.assets.find((x) => x.id === id && (x.approved || preview));
      if (a) b[sicht] = await frameImages(a, false, await kleid(a));
    }
    // in the isometric view: pictures drawn from above, from the front and from behind, facing right (mirrored for the left)
    for (const [sicht, id] of [['isoVorn', 'character.skater.stride-iso-vorn'], ['isoHinten', 'character.skater.stride-iso-hinten']]) {
      const a = manifest.assets.find((x) => x.id === id && (x.approved || preview));
      if (a) b[sicht] = { rechts: await frameImages(a, false, await kleid(a)), links: await frameImages(a, true, await kleid(a)) };
    }
    return b;
  }
  const figurBilder = figur ? await ladeFigurBilder() : null;
  const einstellungen = await import('../settings.js');
  const foto = await ladeLuftbild(ASSETS).catch(() => null); // the place's own aerial photo; the world stands on it
  let grove = { baeume: baumListe, zeige() {} };
  let baumwerfer = []; // the faces the trees cast their shadows with (they follow the sun: rebuilt with the grove)
  let flug = null;
  const hindernisse = baueHindernisse({ gebaeude, einfriedungen, platz, frame });
  const haeuser = []; // drawn building volumes, so the ones hiding the player can turn see-through
  const hausArt = Q.get('haeuser') ?? 'neu'; // every house dressed in the façade kits; ?haeuser=alt shows plain volumes
  let viertelHaeuser = null;                 // the houses of haeuser.js
  const saetze = hausArt === 'alt' ? null : await fetch(new URL('welt/haeuser/bausaetze.json', ASSETS)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  // measured roofs and heights (LoD2 of the LGLN, tools/ort/lod2.py); without them the rules estimate from OSM
  const daecher = hausArt === 'alt' ? null : await load('daecher.json').catch(() => null);
  // the drawn ground belongs to the same review: streets, pavements and yards in SpriteCook textures (boden.js)
  const bodenRegeln = hausArt === 'alt' ? null : await fetch(new URL('welt/boden/boden.json', ASSETS)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (bodenRegeln) LAYERS.splice(LAYERS.findIndex((l) => l.id === 'pixelboden') + 1, 0, { id: 'boden', name: 'Gezeichneter Boden im Viertel (SpriteCook)', on: true });
  let verkehrRegelnJetzt = null; // the traffic rules, once loaded
  let ton = null, hoerer = () => null, umweltJetzt = { v: {}, look: 'sun' }; // the sound of the quarter (geraeusche.js), where one listens from, the light and weather now
  let autosImBild = () => [], bildMitte = () => null; // the moving cars in view and the centre of what is shown (set where the traffic starts): for their headlights
  let verkehrNeu = null, draussenJetzt = 1, eisJetzt = false; // eisJetzt: the ice-cream van is out (verkehr.js) // the moving cars (verkehr.js); how many are out by light and weather
  let passantenNeu = null, passantenTag = null; // the passers-by (passanten.js): put up again for a scene or a day
  let autos = null, autosNeu = null, lampenSchein = null; // lampenSchein: the glow of the street lamps at night // the parked cars (autos.js); autosNeu() puts them up again for the scene
  let bodenLayer = null, bodenStand = { nass: 0, schnee: 0, laub: 0, nacht: 0 };
  /** The ground answers the weather: a new state paints its tiles afresh, the old layer goes once the new one lies over it. */
  const bodenWetter = (z) => {
    const key = JSON.stringify(z);
    if (key === JSON.stringify(bodenStand)) return;
    bodenStand = z;
    if (!bodenLayer) return;
    const alt = bodenLayer, p = alt.imageryProvider;
    p.zustand = z;
    autos?.wetter(z);
    bodenLayer = new Cesium.ImageryLayer(p, { magnificationFilter: Cesium.TextureMagnificationFilter.NEAREST, show: alt.show });
    viewer.imageryLayers.add(bodenLayer, viewer.imageryLayers.indexOf(alt) + 1);
    setTimeout(() => { viewer.imageryLayers.remove(alt, true); anstossen(400); }, 2500);
    anstossen(3000);
  };
  const bodenAn = () => !!bodenLayer?.show;
  let spieler = null, nachmittag = null, besetzungJetzt = [];
  status('Lade 3D-Ansicht …');
  // inside the Android app CesiumJS comes from the copy bundled in the APK (tools/android/build.sh)
  const Cesium = await loadCesium(Q.get('cesiumBase') || (location.host === 'appassets.androidplatform.net' ? 'vendor/cesium/' : `https://cdn.jsdelivr.net/npm/cesium@${CESIUM_VERSION}/Build/Cesium/`));
  Cesium.Ion.defaultAccessToken = undefined; // nothing here needs Cesium ion unless the Google layer is switched on

  const [E0, N0] = frame.ursprung_utm32, A = frame.achse_a, B = frame.achse_b;
  const around = (de, dn) => fromUtm32(E0 + de, N0 + dn);
  // The aerial photo: LGLN's open WMS, asked for in Web Mercator tiles (plain x/y order, no axis ambiguity)
  const luftbild = new Cesium.ImageryLayer(new Cesium.UrlTemplateImageryProvider({
    url: `${LGLN}dop_wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ni_dop20&STYLES=&CRS=EPSG:3857&BBOX={westProjected},{southProjected},{eastProjected},{northProjected}&WIDTH=256&HEIGHT=256&FORMAT=image/jpeg`,
    tilingScheme: new Cesium.WebMercatorTilingScheme(), maximumLevel: 21,
    rectangle: Cesium.Rectangle.fromDegrees(...around(-1500, -1500), ...around(1500, 1500)), // 3 km round the place; nothing is asked for outside
    credit: new Cesium.Credit('Luftbild und ALKIS © GeoBasis-DE / LGLN, CC BY 4.0', false),
  }));
  const viewer = new Cesium.Viewer('cesium', {
    baseLayer: false, animation: false, timeline: false, baseLayerPicker: false, geocoder: false, homeButton: false,
    sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
    scene3DOnly: true,
    // draw only when something changes (camera, figure, weather, loading): a still view costs nothing.
    // Things that change without the camera moving ask for a frame themselves (anstossen, spieler.js, haeuser.js).
    requestRenderMode: true, maximumRenderTimeChange: Infinity,
    msaaSamples: 1, // pixel art needs no smoothed edges
  });
  const { scene, camera } = viewer;
  // the whole planet for the approach: the Natural Earth picture that ships with CesiumJS (needs no account)
  Cesium.TileMapServiceImageryProvider.fromUrl(Cesium.buildModuleUrl('Assets/Textures/NaturalEarthII')).then((p) => viewer.imageryLayers.addImageryProvider(p, 0)).catch(() => {});
  // Real satellite pictures all the way down: Sentinel-2 without clouds, the whole planet at up to 10 m, so the
  // approach shows the real Earth, the real country and the real city until the quarter's own pictures take over.
  // The 2016 mosaic is free to use with its source named (CC BY 4.0, docs/BONI_ORT.md). Without it (?satellit=0,
  // or the service not answering) the Natural Earth picture above stays.
  if (Q.get('satellit') !== '0') {
    viewer.imageryLayers.addImageryProvider(new Cesium.UrlTemplateImageryProvider({ url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', maximumLevel: 14,
      credit: new Cesium.Credit('Satellitenbild: EOxCloudless (cloudless.eox.at) von EOX IT Services GmbH, enthält veränderte Copernicus-Sentinel-Daten 2016, CC BY 4.0', false) }));
  }
  // a short burst of frames after loading or any input, and until the houses are built in the background
  let bisWann = performance.now() + 8000;
  const anstossen = (ms = 1500) => { bisWann = Math.max(bisWann, performance.now() + ms); };
  scene.preUpdate.addEventListener(() => {
    for (const [id, c] of Object.entries(buendel)) { const an = sources[id]?.show ?? true; if (c.show !== an) { c.show = an; scene.requestRender(); } }
    const haus = viertelHaeuser?.primitive;
    if (performance.now() < bisWann || (haus && !haus.ready)) scene.requestRender();
  });
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'change']) addEventListener(ev, () => anstossen(ev === 'pointermove' ? 300 : 1500), { passive: true });
  // ground: the own copy first, the live service on top while it answers (sharper); it switches itself off when it fails
  let lokal = null;
  if (foto) {
    const r = rechteck(frame.ursprung_utm32, 595), kante = 2380;
    lokal = viewer.imageryLayers.addImageryProvider(new Cesium.SingleTileImageryProvider({ url: ausschnitt(foto, r, kante).toDataURL('image/jpeg', 0.9),
      rectangle: Cesium.Rectangle.fromDegrees(r.west, r.south, r.east, r.north), tileWidth: kante, tileHeight: kante, credit: new Cesium.Credit('Luftbild © GeoBasis-DE / LGLN, CC BY 4.0', false) }));
  }
  viewer.imageryLayers.add(luftbild);
  let ausfaelle = 0;
  luftbild.imageryProvider.errorEvent.addEventListener(() => {
    if (++ausfaelle !== 6) return;
    luftbild.show = false; LAYERS.find((l) => l.id === 'luftbildlive').on = false;
    const haken = $('ebenen').querySelectorAll('input[type=checkbox]')[LAYERS.findIndex((l) => l.id === 'luftbildlive')];
    if (haken) haken.checked = false;
    status('LGLN-Dienst antwortet nicht: es gilt die eigene Kopie des Luftbilds');
  });
  scene.globe.baseColor = Cesium.Color.fromCssColorString('#3a4038');
  scene.globe.depthTestAgainstTerrain = false;
  scene.skyAtmosphere.show = false; scene.fog.enabled = false;
  // Cast shadows only as far as is looked at, so the shadow map's pixels go where they are seen: close to the ground
  // (a match, a ride through the streets) a short range and crisp shadows, down to a fence post's; from high up the
  // whole quarter. Four times the camera's height covers what a camera tilted like the game's sees.
  scene.shadowMap.maximumDistance = 1500;
  // ---- what moves, and the match's own picture
  // The crowns sway in the wind and their cast shadows with them, on every frame that is drawn anyway. During a match
  // the 3D picture is drawn on its own beat (20 times a second, slower where that costs too much) and everything goes
  // into the court: the shadow map covers just the court and its surroundings, twice as fine and with soft edges, the
  // chain-link mesh and the nets throw their shadows, and the crowns let sun flecks through that come and go. The
  // façade relief, which the game camera cannot make out, is not drawn meanwhile. The rules are the same everywhere;
  // the match only spends more on them.
  const KLEIN = Math.min(screen.width, screen.height) <= 820 || (navigator.deviceMemory ?? 8) < 4; // a phone: the shadow map stays at 2048
  let imSpiel = false; // a match runs on the court
  let tiles = null; // the Google photorealistic tiles, once switched on (showGoogle below); the picture level sets their detail
  // ---- smooth before pretty (leistung.js): the picture level, chosen by the measured frame time or fixed in the menu
  const bildWahl = (() => { try { return localStorage.getItem('boni.bild') ?? 'automatisch'; } catch { return 'automatisch'; } })();
  let stufenNr = Q.has('stufe') ? Math.max(0, Math.min(STUFEN.length - 1, Number(Q.get('stufe')) || 0)) : WAHLEN[bildWahl] ?? startStufe({ klein: KLEIN, touch: matchMedia?.('(pointer: coarse)').matches });
  let regler = neuerRegler(stufenNr), automatisch = !Q.has('stufe') && (WAHLEN[bildWahl] ?? null) === null;
  const stufe = () => STUFEN[stufenNr];
  /** Put a level into effect: resolution, the sun's shadow map (cascades, size), the Google tiles' detail. */
  function wendeStufeAn(nr) {
    stufenNr = nr; const s = stufe();
    viewer.resolutionScale = s.aufloesung;
    const alt = scene.shadowMap, kaskaden = alt._numberOfCascades ?? 4;
    if (kaskaden !== s.kaskaden) {
      // CesiumJS fixes the cascades when the shadow map is made: a new one with the same light and settings
      const neu = new Cesium.ShadowMap({ context: scene.context, lightCamera: alt._lightCamera, enabled: alt.enabled, numberOfCascades: s.kaskaden, maximumDistance: alt.maximumDistance, size: s.schattenGroesse, softShadows: false, darkness: alt.darkness, normalOffset: alt.normalOffset, fadingEnabled: alt.fadingEnabled });
      scene.shadowMap = neu; alt.destroy();
    } else if (!imSpiel) scene.shadowMap.size = s.schattenGroesse;
    if (tiles) tiles.maximumScreenSpaceError = s.gse;
    if (!s.laub) { laub?.zeige(false); kleines?.zeige(false); }
    scene.requestRender();
  }
  // the frame clock: every frame drawn outside a match, and the last two seconds of frame times for the controller
  { const zeiten = []; let vorher = 0, zuletztGeregelt = 0;
    const tick = (jetzt) => {
      const laedt = ['laedt', 'anflug', 'gelandet'].some((k) => document.body.classList.contains(k));
      if (!imSpiel && dauernd({ sichtbar: !document.hidden, laedt: document.body.classList.contains('laedt') })) scene.requestRender();
      if (vorher && !document.hidden && !laedt && !imSpiel) { zeiten.push(jetzt - vorher); if (zeiten.length > 120) zeiten.shift(); } else zeiten.length = 0;
      vorher = jetzt;
      if (automatisch && jetzt - zuletztGeregelt > 250) {
        zuletztGeregelt = jetzt; const neu = regle(regler, p95(zeiten), jetzt);
        if (neu.stufe !== regler.stufe) { regler = neu; wendeStufeAn(neu.stufe); zeiten.length = 0; } else regler = neu;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  wendeStufeAn(stufenNr); // the level from the start (a phone begins at the middle one)
  if ($('bildWahl')) { $('bildWahl').value = WAHLEN[bildWahl] === undefined ? 'automatisch' : bildWahl; $('bildWahl').onchange = (ev) => waehleBild(ev.target.value); }
  /** The choice in the menu: automatic, pretty or smooth (remembered on the device). */
  function waehleBild(wahl) {
    try { localStorage.setItem('boni.bild', wahl); } catch { /* private window */ }
    automatisch = (WAHLEN[wahl] ?? null) === null;
    const nr = automatisch ? startStufe({ klein: KLEIN, touch: matchMedia?.('(pointer: coarse)').matches }) : WAHLEN[wahl];
    regler = neuerRegler(nr); wendeStufeAn(nr);
  }
  const BEWEGT = { seit: performance.now(), luecken: 0.14, takt: 0, abstand: 50, dauer: 0, beginn: 0, zuletzt: 0, windVon: 240 };
  const wind = () => umwelt?.air?.wind ?? 3;
  let gitter = null; // the court model's shader: lets the mesh and the nets cast where the shadow map is fine enough
  scene.preRender.addEventListener(() => {
    BEWEGT.beginn = performance.now();
    const mitte = pos([E0, N0], 0), hoch = camera.positionCartographic.height - ground;
    scene.shadowMap.maximumDistance = imSpiel ? Cesium.Cartesian3.distance(camera.positionWC, mitte) + 35 : Math.min(stufe().schattenWeite, Math.max(120, 4 * hoch));
    const fein = scene.shadowMap.maximumDistance < 220, zeit = (BEWEGT.beginn - BEWEGT.seit) / 1000;
    gitter?.setUniform('u_gitter', fein ? 1 : 0);
    if (document.body.classList.contains('anflug')) return;
    grove.wiege?.(zeit, wind());
    if (!laub) { laub = laubtreiben({ Cesium, scene, pos }); if (baumTag != null) laub.setze(laubSpender(baumTag)); }
    { // falling leaves, where the world is lived in: a match, or walking through the quarter
      const lebt = (imSpiel || current === 'fahren' || current === 'iso') && stufe().laub; // (the thriftiest level leaves the leaves out)
      laub.zeige(lebt);
      if (lebt) { const hin = ((BEWEGT.windVon + 180) * Math.PI) / 180, ab = imSpiel ? [0, 0] : spieler?.zustand?.ab ?? [0, 0]; laub.takt(zeit - BEWEGT.zuletzt, wind(), [Math.sin(hin), Math.cos(hin)], platzmeterZuGitter(ab)); }
      // traces and small movement (spuren.js): what the figure stirs up, its track in the snow, breath, smoke, birds
      if (Q.get('spuren') !== '0') {
        if (!kleines) { kleines = spuren({ Cesium, scene, pos }); kleines.daecher(hindernisse.haeuser.map((h) => ({ id: h.id, en: platzmeterZuGitter([(h.box[0] + h.box[2]) / 2, (h.box[1] + h.box[3]) / 2]), hoehe: h.hoehe }))); kleines.atmer(atmerListe); }
        kleines.zeige(lebt);
        if (lebt) {
          const hin = ((BEWEGT.windVon + 180) * Math.PI) / 180, w = wind(), z = spieler?.zustand, hier = platzmeterZuGitter(imSpiel ? [0, 0] : z?.ab ?? [0, 0]);
          kleines.takt(zeit - BEWEGT.zuletzt, { figur: z && !imSpiel ? { en: hier, faehrt: z.faehrt, sprint: z.sprint } : null, boden: bodenZustand(umweltJetzt.v), wind: [Math.sin(hin) * w, Math.cos(hin) * w],
            temp: umweltJetzt.temp ?? 15, tag: umweltJetzt.v?.day ?? 1, look: umweltJetzt.look, jahrestag: umweltJetzt.v?.season?.tag ?? 0, mitte: hier, platz: [E0, N0] });
        }
      }
    }
    BEWEGT.zuletzt = zeit;
    for (const p of baumwerfer) { const u = p.appearance.uniforms; u.u_zeit = zeit; u.u_mass = wiegeMass(wind()); u.u_luecken = imSpiel ? BEWEGT.luecken : 0; }
  });
  scene.postRender.addEventListener(() => {
    if (!imSpiel) return;
    BEWEGT.dauer += (performance.now() - BEWEGT.beginn - BEWEGT.dauer) * 0.1; // a running mean of what a 3D frame costs here
    const soll = BEWEGT.dauer > 40 ? 200 : BEWEGT.dauer > 18 ? 100 : 50;
    if (soll !== BEWEGT.abstand) { BEWEGT.abstand = soll; takte(); }
  });
  // The beat of the living world: 20 pictures a second during a match (slower where they cost too much), 10 while
  // walking through the quarter (crowns sway, leaves fall even when the figure stands still), none in the overviews.
  // Outside a match the world draws every frame of the screen (leistung.js, dauernd): at a fixed beat of 10 or 20 a
  // second, as before Stand 84, cars, people and leaves moved in uneven steps, and that read as stutter.
  function takte() {
    clearInterval(BEWEGT.takt);
    const abstand = imSpiel ? BEWEGT.abstand : 0;
    BEWEGT.takt = abstand ? setInterval(() => { if (!document.hidden) scene.requestRender(); }, abstand) : 0;
  }
  function spielgrafik(an) {
    scene.shadowMap.softShadows = an && stufenNr === 0;
    scene.shadowMap.size = an && !KLEIN && stufenNr === 0 ? 4096 : stufe().schattenGroesse;
    viertelHaeuser?.relief(an ? false : LAYERS.find((l) => l.id === 'relief').on);
    BEWEGT.abstand = 50; BEWEGT.dauer = 0;
    takte();
    scene.requestRender();
  }
  // ---- the sky: once landed, CesiumJS's atmosphere stands over the quarter, lit by the clock's sun (blue at noon, warm
  // at dusk, dark at night, then with the stars), greyer and dimmer under clouds. With the Google tiles and their
  // haze the sky stays the haze colour (dunstAn); during the approach from space the sky is the approach's own.
  const HIMMEL = { grau: 0, tag: 1, dunstig: false };
  function himmel() {
    if (document.body.classList.contains('anflug')) return;
    const atm = scene.skyAtmosphere;
    scene.atmosphere.dynamicLighting = Cesium.DynamicAtmosphereLightingType.SUNLIGHT;
    atm.show = !HIMMEL.dunstig;
    atm.saturationShift = -0.75 * HIMMEL.grau; atm.brightnessShift = -0.2 * HIMMEL.grau;
    if (scene.skyBox && !HIMMEL.dunstig) scene.skyBox.show = HIMMEL.tag < 0.3;
    if (scene.moon) scene.moon.show = HIMMEL.tag < 0.3; // by day CesiumJS's moon is a dark dot in the blue sky: it comes out with the stars
    scene.requestRender();
  }
  // the sources: one short line stays on screen, the full texts with their licences open behind "Quellen"
  viewer.creditDisplay.addStaticCredit(new Cesium.Credit(QUELLEN_KURZ, true));
  { const c = viewer.creditDisplay.container, link = c?.querySelector('.cesium-credit-expand-link'), titel = c?.querySelector('.cesium-credit-lightbox-title');
    if (link) link.textContent = 'Quellen'; if (titel) titel.textContent = 'Quellen und Lizenzen'; }
  viewer.creditDisplay.addStaticCredit(new Cesium.Credit('Wege, Bäume, Höhen © OpenStreetMap-Mitwirkende, ODbL', false));
  if (daecher) viewer.creditDisplay.addStaticCredit(new Cesium.Credit(`Dächer und Gebäudehöhen ${daecher.quelle.split(':')[0]}`, false)); // © GeoBasis-DE / LGLN (Jahr), dl-de/by-2-0

  // ---- the pixel ground: the aerial photo round the court as pixel art, dissolving into the real photo (pixelboden.js)
  const inMetern = (ring) => ring.map((p) => platzmeter(frame, p));
  const nah = (ring) => ring.some((p) => Math.hypot(...p) < 75);
  const platzFlaeche = flaechen.features.find((f) => f.properties.leisure === 'playground' && f.geometry.type === 'Polygon' && f.geometry.coordinates[0].some((p) => Math.hypot(...platzmeter(frame, p)) < 30));
  const umrisse = [
    ...platz.features.filter((f) => f.properties.art === 'zaun').map((f) => inMetern(f.geometry.coordinates[0])),
    ...flaechen.features.filter((f) => f.properties.leisure === 'playground' && f.geometry.type === 'Polygon').map((f) => inMetern(f.geometry.coordinates[0])),
    ...nutzung.features.filter((f) => f.properties.nutzart === 'Weg' && f.geometry.type === 'Polygon').map((f) => inMetern(f.geometry.coordinates[0])),
  ].filter(nah);
  let pixelLayer = null;
  if (foto) pixelboden({ frame, foto, baeume: baumListe, linien: umrisse, platzRing: platzFlaeche ? inMetern(platzFlaeche.geometry.coordinates[0]) : null }).then((b) => {
    pixelLayer = new Cesium.ImageryLayer(new Cesium.SingleTileImageryProvider({ url: b.url, rectangle: Cesium.Rectangle.fromDegrees(b.west, b.south, b.east, b.north), tileWidth: b.px, tileHeight: b.px }),
      { magnificationFilter: Cesium.TextureMagnificationFilter.NEAREST, minificationFilter: Cesium.TextureMinificationFilter.NEAREST });
    pixelLayer.show = LAYERS.find((l) => l.id === 'pixelboden').on;
    viewer.imageryLayers.add(pixelLayer);
    if (bodenLayer) viewer.imageryLayers.raiseToTop(bodenLayer); // the drawn ground lies over it; only the court shows through
  }).catch((e) => status('Pixel-Boden nicht erzeugt: ' + e.message));

  // ---- geometry: UTM metres → positions on the globe. `ground` is the height everything stands on:
  // 0 on the plain aerial photo (the globe is the ellipsoid, no terrain model), the measured street
  // level once the Google tiles are shown.
  let ground = 0;
  const centre = fromUtm32(E0, N0);
  const pos = ([e, n], h = 0) => { const [lon, lat] = fromUtm32(e, n); return Cesium.Cartesian3.fromDegrees(lon, lat, ground + h); };
  // shadows for everything that is a sprite: a cast shadow in the sprite's shape and a patch under its feet (figurenschatten.js)
  const figSchatten = Q.get('figurenschatten') === '0' ? null : figurenschatten({ Cesium, scene, pos, frame, basis: ASSETS });
  const himmelWolken = Q.get('wolken') === '0' ? null : wolken({ Cesium, scene, pos, mitte: frame.ursprung_utm32 }); // clouds over the horizon, by weather and day (wolken.js)
  // At night the street lamps throw pools of light: the nearest eight, as places on the screen for the colour grade
  // (environment.js). In the pools the world keeps its own colours, warmed; everything else lies in the blue of the night.
  const lampenFuesse = [], LAMPENLICHT = { weite: 7, sicht: 170 }, lichtPunkt = new Cesium.Cartesian2();
  let lichterAn = false;
  scene.preRender.addEventListener(() => {
    const nacht = LICHT.nacht ?? 0;
    if (!umwelt?.lichter) return;
    // the headlights of the moving cars come first (they move, the eye follows them), then the nearest street lamps
    const fahrend = nacht > 0.3 ? scheinwerfer(autosImBild(), bildMitte()).map((l) => [pos(l.p, 0), l.weite]) : [];
    if (nacht <= 0.3 || (!lampenFuesse.length && !fahrend.length) || document.body.classList.contains('anflug')) { if (lichterAn) { umwelt.lichter([]); lichterAn = false; } return; }
    const w = scene.canvas.clientWidth, h = scene.canvas.clientHeight, brenn = h / 2 / Math.tan((camera.frustum.fovy ?? 0.7) / 2), auge = camera.positionWC;
    const nah = [...fahrend.map(([p, weite]) => [Cesium.Cartesian3.distance(p, auge), p, weite]), ...lampenFuesse.map((p) => [Cesium.Cartesian3.distance(p, auge), p, LAMPENLICHT.weite]).filter(([d]) => d < LAMPENLICHT.sicht).sort((a, b) => a[0] - b[0])], liste = [];
    for (const [d, p, weite] of nah) {
      if (liste.length === 8) break;
      if (d > LAMPENLICHT.sicht) continue;
      const q = scene.cartesianToCanvasCoordinates(p, lichtPunkt);
      if (!q || q.x < -w * 0.3 || q.x > w * 1.3 || q.y < -h * 0.3 || q.y > h * 1.5) continue;
      liste.push([q.x / w, 1 - q.y / h, (weite * brenn) / d / h, Math.min(1, (nacht - 0.3) / 0.4) * Math.min(1, (LAMPENLICHT.sicht - d) / 60)]);
    }
    umwelt.lichter(liste, w / h, Math.sin(Math.max(0.2, -camera.pitch)));
    lichterAn = true;
  });
  const ring = (r, h) => r.slice(0, -1).map((p) => pos(p, h));
  const hierarchy = (poly, h) => new Cesium.PolygonHierarchy(ring(poly[0], h), poly.slice(1).map((r) => new Cesium.PolygonHierarchy(ring(r, h))));
  const polygons = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
  const css = (c, a = 1) => Cesium.Color.fromCssColorString(c).withAlpha(a);
  const sources = {};
  const buendel = {}; // BillboardCollections by layer id (see build)
  const describe = (name, p) => `${name}\n` + Object.entries(p).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join('\n');

  const layer = (id) => { const s = new Cesium.CustomDataSource(id); s.show = LAYERS.find((l) => l.id === id).on; sources[id] = s; viewer.dataSources.add(s); return s.entities; };
  // still sprites of a layer in one collection (drawn together, nothing evaluated per frame); it follows the layer's switch
  const gebuendelt = (id) => { const c = scene.primitives.add(new Cesium.BillboardCollection({ scene })); c.show = sources[id]?.show ?? true; buendel[id] = c; return c; };
  // The art library and the scene's figures. On their own, so another scene only swaps the people, not the quarter.
  let aufstellung = 0, figurenZahl = 0, schmuckTag = null;
  // the day of the year the world shows (the weather's date), for the calendar's decorations; today until it is known
  const kalenderTag = () => passantenTag ?? Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 864e5);
  function bevoelkere() {
    const nr = ++aufstellung;
    if (sources.bibliothek) viewer.dataSources.remove(sources.bibliothek, true);
    if (buendel.bibliothek) scene.primitives.remove(buendel.bibliothek);
    const library = layer('bibliothek'), tafeln = gebuendelt('bibliothek');
    let auftritt = [];
    try { if (szeneAkt) auftritt = besetzung(szeneAkt, szenenDaten.orte, new Set(manifest.assets.filter((a) => a.approved || preview).map((a) => a.id)), geo, frame); }
    catch (e) { console.error(e); status('Szene: ' + e.message); }
    figurenZahl = auftritt.length;
    besetzungJetzt = auftritt.filter((x) => x.id.startsWith('character.')); // who can wave (nachmittag.js)
    // the scene's decoration: stalls join the cast like figures, pennants and balloons are drawn (schmuck.js)
    const vomPlatz = (ab) => spots({ place: { court: ab } }, geo, frame)[0];
    // what the calendar hangs up today (fairy lights in Advent, pumpkins in October) lies under the scene's own
    schmuckTag = kalenderTag();
    const schmuck = Q.get('kalender') === '0' ? szeneAkt?.schmuck : { ...kalenderSchmuck(szenenDaten.kalender, schmuckTag), ...(szeneAkt?.schmuck ?? {}) };
    for (const b of schmuckAssets(schmuck)) auftritt.push({ id: b.id, en: vomPlatz(b.court), gruppe: 'schmuck', kennung: b.kennung, kartiert: false, ersetzt: false });
    try { if (schmuck) zeichneSchmuck({ Cesium, entities: library, billboards: tafeln, schmuck, court: vomPlatz, pos }); }
    catch (e) { console.error(e); status('Schmuck: ' + e.message); }
    placeLibrary({ Cesium, entities: library, billboards: tafeln, manifest, geo, frame, pos, preview, auftritt, stimmung, schatten: (liste) => { if (nr !== aufstellung) return; figSchatten?.feste(liste).catch((e) => console.error(e)); atmerListe = liste.filter((f) => f.asset.kind === 'character' && f.hoehe > 0.6); kleines?.atmer(atmerListe); }, wo: () => (spieler?.zustand?.folgt ? platzmeterZuGitter(spieler.zustand.ab) : null), bewegt: () => anstossen(300), aufgeflogen: () => ton?.flatter(), skip: (a) => a.place?.layer === 'baeume' || a.id === figur?.id, stelle: (en) => vomFahrdamm(en, fahrdamm, hausRinge) })
      .then((n) => { if (nr === aufstellung) $('bibliothek').textContent = `${n} Sprites aus der Art-Bibliothek` + (preview ? ' (mit wartenden)' : '') + (szeneAkt ? `, Szene „${szeneAkt.titel}“` : ''); anstossen(1500); });
    scene.requestRender();
  }
  /** Another scene: by name (a file of locations/<ort>/szenen/). Returns false when there is none of that name. */
  function setzeSzene(name, merken = false) {
    if (!szenenDaten.szenen[name]) return false;
    try { szeneAkt = aufgeloest(name, szenenDaten.szenen); } catch (e) { console.error(e); status('Szene: ' + e.message); return false; }
    stimmung.jubelBis = 0;
    if (merken) { try { localStorage.setItem('boni.szene', name); } catch { /* private window */ } }
    const wahl = $('szene'); if (wahl) { wahl.value = name; $('szeneText').textContent = szeneAkt.beschreibung; }
    if (sources.bibliothek) bevoelkere(); // once the world stands; before that build() does it
    autosNeu?.(); passantenNeu?.(); verkehrNeu?.();
    return true;
  }
  {
    const wahl = $('szene'), namen = Object.keys(szenenDaten.szenen);
    for (const n of namen) wahl.append(Object.assign(document.createElement('option'), { value: n, textContent: szenenDaten.szenen[n].titel ?? n }));
    wahl.onchange = () => setzeSzene(wahl.value, true);
    if (!namen.length) $('szeneWahl').hidden = true;
    let gemerkt = null; try { gemerkt = localStorage.getItem('boni.szene'); } catch { /* private window */ }
    setzeSzene(Q.get('szene')) || setzeSzene(gemerkt) || setzeSzene(szenenDaten.standard) || setzeSzene(namen[0]);
  }

  function build() {
    anstossen(4000);
    for (const s of Object.values(sources)) viewer.dataSources.remove(s, true);
    for (const c of Object.values(buendel)) scene.primitives.remove(c);

    const use = layer('nutzung');
    for (const f of nutzung.features) for (const poly of polygons(f.geometry)) {
      use.add({ polygon: { hierarchy: hierarchy(poly, 0.05), perPositionHeight: true, material: css(USE_COLOR[f.properties.nutzart] || '#c9b8d8', 0.38),
        outline: true, outlineColor: css('#1d1a16', 0.55) }, properties: { text: describe('Nutzung (ALKIS)', f.properties) } });
    }
    const blocks = layer('gebaeude');
    haeuser.length = 0;
    if (hausArt !== 'alt' && scene.context.webgl2) {           // drawn houses: built once; ground, cover and records follow here
      viertelHaeuser ??= baueHaeuser({ Cesium, scene, gebaeude, wege, daecher, frame, pos, saetze, basis: new URL('welt/haeuser/', ASSETS), schatten: FASSADENSCHATTEN, wurf: LAYERS.find((l) => l.id === 'wurf').on, mitAnbauten: Q.get('anbauten') !== '0', wandern: Q.get('wandern') !== '0' }); // ?anbauten=0: the plain bodies, without eaves, balconies and bay windows
      viertelHaeuser.stelle(); viertelHaeuser.licht(LICHT); viertelHaeuser.deckung(google.on && !rundum ? 0.45 : 1); viertelHaeuser.sichtbar(LAYERS.find((l) => l.id === 'gebaeude').on); viertelHaeuser.relief(LAYERS.find((l) => l.id === 'relief').on); viertelHaeuser.verzeichne(blocks);
    }
    for (const f of gebaeude.features) {
      if (viertelHaeuser?.hat(f.properties.oid)) continue;
      const p = f.properties, part = p.art === 'Bauteil';      // passages and arcades: open at street level
      const h = p.hoehe_m ?? (part ? 4 : FALLBACK_HEIGHT), known = p.hoehe_m != null;
      const colour = part ? '#b9a48f' : p.name ? '#a8452f' : known ? '#c8664d' : '#d9b9a8';
      for (const poly of polygons(f.geometry)) {
        const haus = blocks.add({ polygon: { hierarchy: hierarchy(poly, part ? 3.2 : 0), perPositionHeight: true, extrudedHeight: ground + (part ? Math.max(h, 7) : h), material: css(colour, google.on ? 0.45 : 1),
          outline: true, outlineColor: css('#2a1d1a') }, properties: { text: describe(known ? 'Gebäude (ALKIS)' : 'Gebäude (ALKIS), Höhe unbekannt: angenommen', { ...p, dargestellte_hoehe_m: h }) } });
        haeuser.push({ id: p.oid, colour, haus, durch: false });
      }
    }
    const lines = layer('wege');
    for (const f of wege.features) {
      const foot = ['footway', 'path', 'steps', 'pedestrian', 'cycleway'].includes(f.properties.highway);
      lines.add({ polyline: { positions: f.geometry.coordinates.map((p) => pos(p, 0.25)), width: foot ? 2 : 3,
        material: foot ? new Cesium.PolylineDashMaterialProperty({ color: css('#7a4a12'), dashLength: 10 }) : css('#f4f1e8') },
        properties: { text: describe('Weg (OSM)', f.properties) } });
    }
    const trees = layer('baeume');
    for (const f of baeume.features) if (f.geometry.type !== 'Point') trees.add({ polyline: { positions: f.geometry.coordinates.map((p) => pos(p, 0.3)), width: 4, material: css('#2f7d32') }, properties: { text: describe('Baumreihe (OSM)', f.properties) } });
    // on the aerial photo the real cast shadows are already in the picture: contact shadows only (see schatten())
    // With cast shadows on and a drawn ground, the trees throw their own outline (baeume.js, schattenwerfer) instead of
    // the drawn ellipse: on the sand, the streets, the houses and the court alike.
    const fotoBoden = (lokal?.show || luftbild.show) && (!google.on || rundum) && !bodenAn();
    const baumWurf = LAYERS.find((l) => l.id === 'wurf').on && sources.baeume.show && !fotoBoden && Q.get('baumschatten') !== '0';
    const wirft = (t) => baumWurf && !!bildVon(t)?.bild;
    for (const p of baumwerfer) scene.primitives.remove(p);
    baumwerfer = baumWurf ? schattenwerfer({ Cesium, scene, baeume: baumListe, bilder: baumBilder, bildVon, frame, pos, licht: LICHT, welche: wirft }) : [];
    grove.raeume?.();
    pflanze({ Cesium, entities: trees, billboards: gebuendelt('baeume'), scene, baeume: baumListe, bilder: baumBilder, bildVon, frame, pos, fotoBoden, wirft }).then((g) => { grove = g; });
    const fences = layer('einfriedungen');
    for (const f of einfriedungen.features) {
      if (f.geometry.type === 'LineString') fences.add({ wall: { positions: f.geometry.coordinates.map((p) => pos(p, 1.4)), minimumHeights: f.geometry.coordinates.map(() => ground), material: css('#7a1fa2', 0.7) }, properties: { text: describe('Einfriedung (OSM), Höhe angenommen 1,4 m', f.properties) } });
      else fences.add({ position: pos(f.geometry.coordinates, 0.6), point: { pixelSize: 6, color: css('#7a1fa2') }, properties: { text: describe('Einfriedung (OSM)', f.properties) } });
    }
    const court = layer('platzmarken');
    stelleModell();
    for (const f of platz.features) {
      const p = f.properties;
      if (p.art === 'zaun') court.add({ polyline: { positions: f.geometry.coordinates[0].map((q) => pos(q, 0.35)), width: 4, material: css('#e00000') }, properties: { text: describe('Bolzplatz: Zaun (Verein, ±1 m)', p) } });
      if (p.art === 'ecke') court.add({ position: pos(f.geometry.coordinates, 0.4), point: { pixelSize: 7, color: css('#e00000'), outlineColor: css('#ffffff'), outlineWidth: 1 },
        label: { text: p.name, font: 'bold 14px sans-serif', fillColor: css('#ffffff'), outlineColor: css('#000000'), outlineWidth: 3, style: Cesium.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cesium.Cartesian2(10, -10), disableDepthTestDistance: Infinity } });
      if (p.art === 'achse') court.add({ polyline: { positions: f.geometry.coordinates.map((q) => pos(q, 0.4)), width: 3, material: new Cesium.PolylineArrowMaterialProperty(css(p.name === 'a' ? '#ffd23f' : '#3fd2ff')) } });
    }
    bevoelkere();
    scene.requestRender();
  }

  // The court as the intro shows it at its end: fence, football goals and street-hockey goals
  // (assets/intro/boni_platz.glb, tools/intro/court_glb.py), set on the same fence rectangle.
  let platzModell = null;
  function modellMatrix() {
    const enu = Cesium.Transforms.eastNorthUpToFixedFrame(pos([E0, N0], 0)), inv = Cesium.Matrix4.inverse(enu, new Cesium.Matrix4());
    const lokal = (en) => Cesium.Matrix4.multiplyByPoint(inv, pos(en, 0), new Cesium.Cartesian3());
    const o = lokal([E0, N0]), pa = lokal([E0 + 10 * A[0], N0 + 10 * A[1]]), pb = lokal([E0 + 10 * B[0], N0 + 10 * B[1]]);
    const u = { x: (pa.x - o.x) / 10, y: (pa.y - o.y) / 10 }, v = { x: (pb.x - o.x) / 10, y: (pb.y - o.y) / 10 };
    return Cesium.Matrix4.multiply(enu, new Cesium.Matrix4(u.x, v.x, 0, o.x, u.y, v.y, 0, o.y, 0, 0, 1, 0.03, 0, 0, 0, 1), new Cesium.Matrix4());
  }
  function stelleModell() { if (platzModell) platzModell.modelMatrix = modellMatrix(); }
  Cesium.Model.fromGltfAsync({ url: new URL('intro/boni_platz.glb', ASSETS).href, modelMatrix: modellMatrix(), forwardAxis: Cesium.Axis.X })
    .then((m) => {
      platzModell = scene.primitives.add(m); platzModell.show = LAYERS.find((l) => l.id === 'platz').on;
      // The court's own shadows: posts and goal frames always throw them. The chain-link mesh and the nets throw theirs
      // where the shadow map is fine enough to draw a pattern (a match, a ride close by: u_gitter); from far off they
      // would only flicker. Their real wires are too thin to show from the game camera, so in the shadow pass they
      // cast a bolder pattern of the same kind: diamonds for the chain-link fence (found by its place on the fence
      // rectangle, model metres), squares for the nets. u_draht: the wires' share of a mesh (more on a coarser map).
      platzModell.shadows = Cesium.ShadowMode.ENABLED;
      gitter = new Cesium.CustomShader({ uniforms: { u_gitter: { type: Cesium.UniformType.FLOAT, value: 0 }, u_draht: { type: Cesium.UniformType.FLOAT, value: KLEIN ? 0.26 : 0.18 } },
        fragmentShaderText: `void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        #ifdef SHADOW_MAP
        if (u_gitter < 0.5) { material.alpha = 0.0; return; }
        vec3 m = fsInput.attributes.positionMC;
        float anX = abs(abs(m.x) - ${(ORT.zaun.laenge / 2).toFixed(2)}), anZ = abs(abs(m.z) - ${(ORT.zaun.breite / 2).toFixed(2)});
        bool draht;
        if (min(anX, anZ) < 0.3) {
          float u = anX < anZ ? m.z : m.x;
          draht = fract((u + m.y) / 0.32) < u_draht || fract((u - m.y) / 0.32) < u_draht;
        } else draht = fract(m.x / 0.16) < u_draht || fract(m.y / 0.16) < u_draht || fract(m.z / 0.16) < u_draht;
        material.alpha = draht ? 1.0 : 0.0;
        #endif
      }` });
      platzModell.customShader = gitter;
    })
    .catch((e) => status('Platzmodell nicht geladen: ' + e.message));

  function zeigeHaeuser(ids) {
    viertelHaeuser?.zeige(ids);
    for (const h of haeuser) { const durch = ids.has(h.id); if (durch !== h.durch) { h.durch = durch; h.haus.polygon.material = css(h.colour, durch ? 0.2 : google.on ? 0.45 : 1); } }
  }

  // ---- Google photorealistic 3D tiles (the intro's 3D context), only with the club's token
  const google = LAYERS.find((l) => l.id === 'google');
  // the Android app keeps the token itself (shared by its live and bundled copy)
  let token = Q.get('token') || window.BoniAndroid?.token?.() || (() => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } })();
  google.available = !!token;
  // With the drawn houses the quarter stays ours when the tiles are on: they are cut away over it and lowered to the
  // aerial photo's level, and the globe (photo, pixel ground) is drawn only inside the cut. Google's city round the
  // quarter, nothing of Google and nothing see-through inside it. Without the drawn houses it is as it was.
  let rundum = false, googleBoden = null, schnitt = null;
  // Haze round the quarter ("fog of war"), painted into the Google tiles themselves: our own pixel world (aerial
  // photo, pixel ground, houses, trees, sprites) is never touched. Clear up to the edge of the cut, misting over
  // with distance from it (not from the camera), so the coarse far tiles read as distance, not as missing detail.
  // Only with the Google tiles; ?dunst=0 off. The sky becomes the haze colour, so the horizon melts into it.
  const DUNST_FARBE = Cesium.Color.fromBytes(204, 214, 219);
  const dunstShader = DUNST ? new Cesium.CustomShader({
    uniforms: {
      u_ecToEnu: { type: Cesium.UniformType.MAT4, value: new Cesium.Matrix4() },
      u_halb: { type: Cesium.UniformType.VEC2, value: new Cesium.Cartesian2() }, // half size of the clear area, metres
      u_dunst: { type: Cesium.UniformType.VEC3, value: new Cesium.Cartesian3(...DUNST_WERTE) },
      u_farbe: { type: Cesium.UniformType.VEC3, value: new Cesium.Cartesian3(DUNST_FARBE.red, DUNST_FARBE.green, DUNST_FARBE.blue) },
    },
    fragmentShaderText: `void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
      vec2 q = (u_ecToEnu * vec4(fsInput.attributes.positionEC, 1.0)).xy;
      float d = length(max(abs(q) - u_halb, 0.0)); // metres outside the clear rectangle
      material.diffuse = mix(material.diffuse, czm_srgbToLinear(u_farbe), u_dunst.z * smoothstep(u_dunst.x, u_dunst.y, d));
    }`,
  }) : undefined;
  let dunstEnu = null;
  function dunstGebiet() { // ENU frame at the centre of the clear area and its half size
    let lon = centre[0], lat = centre[1], halb = [0, 0];
    if (schnitt) {
      const r = schnitt.rechteck, m = Cesium.Rectangle.center(r);
      lon = Cesium.Math.toDegrees(m.longitude); lat = Cesium.Math.toDegrees(m.latitude);
      const enu = Cesium.Transforms.eastNorthUpToFixedFrame(Cesium.Cartesian3.fromDegrees(lon, lat, 0)), inv = Cesium.Matrix4.inverseTransformation(enu, new Cesium.Matrix4());
      const ne = Cesium.Matrix4.multiplyByPoint(inv, Cesium.Cartesian3.fromRadians(r.east, r.north, 0), new Cesium.Cartesian3());
      halb = [Math.abs(ne.x), Math.abs(ne.y)];
    }
    dunstEnu = Cesium.Matrix4.inverseTransformation(Cesium.Transforms.eastNorthUpToFixedFrame(Cesium.Cartesian3.fromDegrees(lon, lat, rundum ? 0 : googleBoden ?? 0)), new Cesium.Matrix4());
    dunstShader.setUniform('u_halb', new Cesium.Cartesian2(...halb));
  }
  if (dunstShader) scene.preRender.addEventListener(() => {
    if (!tiles?.show || !dunstEnu) return;
    dunstShader.setUniform('u_ecToEnu', Cesium.Matrix4.multiply(dunstEnu, scene.camera.inverseViewMatrix, new Cesium.Matrix4()));
  });
  function dunstAn(an) {
    if (!dunstShader) return;
    if (an) dunstGebiet();
    if (scene.skyBox) scene.skyBox.show = !an;
    scene.backgroundColor = an ? DUNST_FARBE : Cesium.Color.BLACK;
    HIMMEL.dunstig = an; himmel();
  }
  function viertelSchnitt() {
    // one rectangle round the data's cutout and every house that reaches beyond it: a single cut is the cheapest to draw
    const p = [...gebaeude.features.filter((f) => viertelHaeuser.hat(f.properties.oid)).flatMap((f) => polygons(f.geometry).flatMap((poly) => poly[0])), ...(frame.ausschnitt_utm32 ? [frame.ausschnitt_utm32.slice(0, 2), frame.ausschnitt_utm32.slice(2)] : [])];
    const w = Math.min(...p.map((q) => q[0])), s = Math.min(...p.map((q) => q[1])), e = Math.max(...p.map((q) => q[0])), n = Math.max(...p.map((q) => q[1]));
    const ecken = [[w, s], [e, s], [e, n], [w, n]].map((q) => fromUtm32(...q)), lon = ecken.map((q) => q[0]), lat = ecken.map((q) => q[1]);
    const rechteck = Cesium.Rectangle.fromDegrees(Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat));
    const vieleck = new Cesium.ClippingPolygon({ positions: Cesium.Cartesian3.fromRadiansArray([rechteck.west, rechteck.south, rechteck.east, rechteck.south, rechteck.east, rechteck.north, rechteck.west, rechteck.north]) });
    return { rechteck, vielecke: new Cesium.ClippingPolygonCollection({ polygons: [vieleck] }) };
  }
  function ganzerGlobus() { scene.globe.show = true; scene.globe.cartographicLimitRectangle = Cesium.Rectangle.MAX_VALUE; }
  async function showGoogle(on) {
    if (on && !tiles) {
      status('Lade Google-3D-Kacheln …');
      const ep = await (await fetch(`https://api.cesium.com/v1/assets/${GOOGLE_3D_TILES}/endpoint?access_token=${encodeURIComponent(token)}`)).json();
      if (!ep.options?.url) throw new Error(ep.message || 'Cesium ion: kein Zugriff');
      // the photoreal surroundings stay, but thriftier: a little coarser detail (most of it is far away
      // round the drawn quarter), even less at the horizon, and a bounded memory cache. The "dynamic" error
      // is Cesium's own distance fog for detail: full detail near the camera, ever coarser tiles further off.
      // Its default only bites after kilometres; with DUNST it bites at our scale (from about 500 m on).
      tiles = await Cesium.Cesium3DTileset.fromUrl(ep.options.url, {
        showCreditsOnScreen: true, maximumScreenSpaceError: stufe().gse, dynamicScreenSpaceError: true,
        ...(DUNST ? { dynamicScreenSpaceErrorDensity: 1.5e-3, dynamicScreenSpaceErrorFactor: 24 } : {}),
        foveatedScreenSpaceError: true, cullRequestsWhileMoving: true, cacheBytes: (KLEIN ? 128 : 256) * 1024 * 1024,
        customShader: dunstShader,
      });
      scene.primitives.add(tiles);
      for (const a of ep.attributions ?? []) viewer.creditDisplay.addStaticCredit(new Cesium.Credit(a.html, true));
    }
    if (tiles) tiles.show = on;
    rundum =on && !!viertelHaeuser && Cesium.ClippingPolygonCollection.isSupported(scene);
    ganzerGlobus();
    scene.globe.show = !on; // the tiles carry their own ground; the flat globe would cut through it
    ground = 0;
    if (on && googleBoden == null) {
      await new Promise((r) => setTimeout(r, 1500)); // let the first tiles arrive before measuring
      try { const [c] = await scene.sampleHeightMostDetailed([Cesium.Cartographic.fromDegrees(centre[0], centre[1])]); googleBoden = Number.isFinite(c?.height) ? c.height : 97.9; } catch { googleBoden = 97.9; }
    }
    if (rundum) {
      schnitt ??= viertelSchnitt();
      if (tiles.clippingPolygons !== schnitt.vielecke) tiles.clippingPolygons = schnitt.vielecke;
      const hoch = Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(pos([E0, N0], 0), new Cesium.Cartesian3());
      tiles.modelMatrix = Cesium.Matrix4.fromTranslation(Cesium.Cartesian3.multiplyByScalar(hoch, -googleBoden, hoch));
      scene.globe.show = true; scene.globe.cartographicLimitRectangle = schnitt.rechteck;
    } else if (on) ground = googleBoden;
    dunstAn(on);
    build(); view(current);
    status(!on ? 'bereit' : rundum ? `Google-3D-Kacheln rund um das Viertel, um ${googleBoden.toFixed(1)} m auf die Höhe des Luftbilds gesenkt` : `Google-3D-Kacheln an, Boden bei ${ground.toFixed(1)} m (Ellipsoid)`);
  }

  // ---- camera: orbit round the court centre; presets as on the buttons
  let current = 'schraeg';
  const VIEWS = {
    oben: { heading: 0, pitch: -90, range: 520 },
    schraeg: { heading: 25, pitch: -38, range: 330 },
    spiel: { heading: GAME_VIEW.heading, pitch: -(90 - GAME_VIEW.tilt), range: 75 },
    fahren: null, // the camera follows the player (spieler.js)
    platz: { heading: frame.kompassrichtung_b_grad, pitch: -90, range: 60 },
  };
  // graphics option B: the isometric pixel view (iso.js). Chosen on the panel or with ?grafik=iso; remembered on the device
  let iso = null;
  const isoGemerkt = (() => { try { return localStorage.getItem(ISO.schluessel); } catch { return null; } })();
  const isoGewuenscht = istIso(Q, null); // straight in only when the address asks for it; a remembered choice opens after the title
  const merkeAnsicht = (name) => { try { localStorage.setItem(ISO.schluessel, name === 'iso' ? 'iso' : 'a'); } catch { /* private window */ } };
  // Changing to or from the isometric view runs smoothly over the camera rig (rig.js): one perspective, closing to
  // the orthographic one as a dolly zoom, while the figure and the world go on. A drag, the wheel, Q/E or +/- end it
  // at once where it was going. Other changes of view stay as they were: at once.
  let kameraRig = null, fahrt = null;
  const rig = () => {
    kameraRig ??= kameraAdapter({ Cesium, viewer, ursprung: () => pos([E0, N0], 0), freiFov: FREIFOV });
    fahrt ??= fuehrung(kameraRig);
    return fahrt;
  };
  const rigZiel = {
    iso: () => {
      if (spieler?.zustand?.faehrt) iso.folge(platzmeterZuGitter(spieler.zustand.ab));
      const b = iso.blick();
      return { ziel: kameraRig.lokal(pos(b.en, 0)), kurs: b.kurs, neigung: b.neigung, breite: b.breite, fov: RIG.fovMin, ortho: true };
    },
    fahren: (kurs) => () => {
      const b = spieler.startBlick(kurs);
      return { ziel: kameraRig.lokal(pos(b.en, b.hoehe)), kurs: b.kurs, neigung: b.neigung, breite: breiteBei(b.abstand, FREIFOV, kameraRig.aspekt()), fov: FREIFOV };
    },
    ansicht: (v) => () => ({ ziel: kameraRig.lokal(pos([E0, N0], 0)), kurs: v.heading, neigung: -v.pitch, breite: breiteBei(v.range, FREIFOV, kameraRig.aspekt()), fov: FREIFOV }),
  };
  const ISO_STATUS = 'bereit';
  function view(name, { sofort = false } = {}) {
    const war = current, f = rig();
    if (!sofort && !imSpiel && war !== name && (war === 'iso' || name === 'iso' || f.laeuft) && (name !== 'fahren' || spieler)) { wechsleSanft(name); return; }
    f.stoppe();
    if (name === 'iso') {
      iso ??= starteIso({ Cesium, viewer, pos, ursprung: [E0, N0], ziel: [E0, N0], achse: frame.kompassrichtung_b_grad, anstossen });
      current = name; takte(); spieler?.folge(false); iso.an(); iso.folgt = true;
      spieler?.blickVon(iso.blick().kurs, ISO.neigung);
      status(ISO_STATUS);
      return;
    }
    iso?.aus();
    spieler?.blickVon(null);
    current = name;
    takte();
    spieler?.folge(name === 'fahren');
    if (name === 'fahren') { status(spieler ? 'bereit' : 'Kein freigegebener Spieler in der Art-Bibliothek'); rahmen?.frisch(); return; }
    const v = VIEWS[name];
    camera.lookAt(pos([E0, N0], 0), new Cesium.HeadingPitchRange(Cesium.Math.toRadians(v.heading), Cesium.Math.toRadians(v.pitch), v.range));
    camera.lookAtTransform(Cesium.Matrix4.IDENTITY); // free the camera again: drag, zoom and tilt as usual
    scene.requestRender();
  }
  function wechsleSanft(name) {
    iso ??= starteIso({ Cesium, viewer, pos, ursprung: [E0, N0], ziel: [E0, N0], achse: frame.kompassrichtung_b_grad, anstossen });
    const f = rig();
    current = name; takte();
    spieler?.folge(false);
    if (name === 'iso' && spieler) iso.folge(platzmeterZuGitter(spieler.zustand.ab)); // the isometric view opens over the figure
    f.wechsle({
      wohin: name,
      nach: name === 'iso' ? rigZiel.iso : name === 'fahren' ? rigZiel.fahren() : rigZiel.ansicht(VIEWS[name]),
      vorher: () => iso.aus(),
      amEnde: () => {
        if (name === 'iso') { iso.an(); iso.folgt = true; spieler?.blickVon(iso.blick().kurs, ISO.neigung); status(ISO_STATUS); return; }
        spieler?.blickVon(null);
        if (name === 'fahren') spieler.folge(true); // on the game camera's bearing, as the follow view always begins
        scene.requestRender();
      },
    });
  }
  // the rig's frame, after the figure's step (spieler.js runs on preUpdate too, and was added first)
  let rigZuletzt = performance.now();
  scene.preUpdate.addEventListener(() => {
    const jetzt = performance.now(), dt = Math.min(0.25, (jetzt - rigZuletzt) / 1000); rigZuletzt = jetzt; // (a slow frame may take a big step: the change stays about as long as asked)
    if (fahrt?.laeuft) {
      fahrt.takt(dt); anstossen(300);
      if (fahrt.laeuft) spieler?.blickVon(fahrt.zustand.kurs, fahrt.zustand.neigung); // keys mean the screen as it turns
    } else if (iso?.aktiv) spieler?.blickVon(iso.blick().kurs, ISO.neigung); // Q and E turn the isometric view
  });
  // the player takes over: straight to where the change was going, with that view's own controls
  const uebernimm = () => { if (fahrt?.laeuft) fahrt.beende(); };
  scene.canvas.addEventListener('pointerdown', uebernimm);
  scene.canvas.addEventListener('wheel', uebernimm, { passive: true });
  addEventListener('keydown', (ev) => { if (fahrt?.laeuft && ['q', 'Q', 'e', 'E', '+', '=', '-'].includes(ev.key)) uebernimm(); }, true);

  // ---- panel
  const list = $('ebenen');
  for (const l of LAYERS) {
    const label = document.createElement('label');
    if (!['google', 'wurf'].includes(l.id)) label.classList.add('werkstatt'); // the rest only in the workshop
    const usable = l.id !== 'google' || google.available;
    label.innerHTML = `<input type="checkbox" ${l.on ? 'checked' : ''} ${usable ? '' : 'disabled'}> ${l.name}${usable ? '' : ' <small>(braucht den Cesium-Token des Vereins)</small>'}`;
    label.querySelector('input').onchange = async (ev) => {
      l.on = ev.target.checked;
      if (l.id === 'pixelboden') { if (pixelLayer) pixelLayer.show = l.on; }
      else if (l.id === 'boden') { if (bodenLayer) bodenLayer.show = l.on; build(); } // the trees' shadows depend on the ground
      else if (l.id === 'platz') { if (platzModell) platzModell.show = l.on; }
      else if (l.id === 'relief') { viertelHaeuser?.relief(l.on); }
      else if (l.id === 'wurf') { viertelHaeuser?.wurf?.(l.on); build(); } // the trees' shadows follow the same switch
      else if (l.id === 'luftbild') { if (lokal) lokal.show = l.on; build(); }
      else if (l.id === 'luftbildlive') { luftbild.show = l.on; build(); } // the shadow rule depends on the ground
      else if (l.id === 'google') { try { await showGoogle(l.on); } catch (e) { l.on = false; ev.target.checked = false; status('Google-3D nicht geladen: ' + e.message + (/token|401|403|invalid|Zugriff/i.test(e.message) ? ' – Token prüfen: ?token=… an die Adresse hängen oder die Website-Daten löschen und neu einfügen.' : '')); rundum = false; ganzerGlobus(); } }
      else { sources[l.id].show = l.on; if (l.id === 'gebaeude') viertelHaeuser?.sichtbar(l.on); }
      scene.requestRender();
    };
    list.append(label);
  }
  // The token: always visible whether one is stored. It can be pasted right here, stays on this device
  // (same place the intro keeps it) and is only ever sent to Cesium ion when the Google layer is switched on.
  const tokenBox = document.createElement('div');
  list.append(tokenBox);
  const googleCheck = list.querySelectorAll('input[type=checkbox]')[LAYERS.indexOf(google)];
  function tokenUi(edit) {
    if (token && !edit) {
      tokenBox.innerHTML = '<small>Cesium-Token: auf diesem Gerät gespeichert ✓</small> <button>ändern</button>';
      tokenBox.querySelector('button').onclick = () => tokenUi(true);
      return;
    }
    tokenBox.innerHTML = '<small>Cesium-Token: keiner gespeichert</small><input type="password" autocomplete="off" placeholder="Cesium-Token hier einfügen" style="width:100%;box-sizing:border-box;margin:4px 0;font:inherit"><button>Token speichern</button>';
    tokenBox.querySelector('button').onclick = () => {
      const value = tokenBox.querySelector('input').value.trim();
      if (!value) return;
      try { localStorage.setItem(TOKEN_KEY, value); } catch { /* private window: kept until the page closes */ }
      try { window.BoniAndroid?.saveToken?.(value); } catch { /* not in the app */ }
      token = value; google.available = true;
      googleCheck.disabled = false; googleCheck.parentElement.querySelector('small')?.remove();
      tokenUi(false);
      status('Token gespeichert. Jetzt „Google-3D-Kacheln“ anhaken.');
    };
  }
  tokenUi(false);
  // a view chosen by the player (button, V, the pad's north button) is remembered for the next visit
  const waehleAnsicht = (name) => { if (name === 'iso' || name === 'fahren') merkeAnsicht(name); view(name); };
  for (const b of document.querySelectorAll('[data-sicht]')) b.onclick = () => waehleAnsicht(b.dataset.sicht);
  // the controls on the picture: the three views, the help, the pad of direction keys, the workshop (bedienung.js)
  let rahmen = null;
  const bedienung = starteBedienung({ Q, ansicht: () => current, view: waehleAnsicht, iso: () => iso, spieler: () => spieler, imSpiel: () => imSpiel,
    geraet: () => ({ art: rahmen?.geraetJetzt ?? 'tastatur', namen: rahmen?.namen ?? padNamen() }) });
  // the frame: the menu (help, weather, sound, full screen, scene, picture), the line for the device in the hand
  let tonZuletzt = einstellungen.settings.sound > 0 ? einstellungen.settings.sound : 0.75;
  rahmen = starteRahmen({
    ton: { an: () => (einstellungen.settings.sound ?? 0.75) > 0,
      setze: (an) => { if (!an && einstellungen.settings.sound > 0) tonZuletzt = einstellungen.settings.sound; einstellungen.settings.sound = an ? tonZuletzt : 0; einstellungen.saveSettings(); } },
    anflug: () => { const u = new URL(location.href); u.searchParams.set('anflug', '1'); for (const k of ['sicht', 'ohneanflug', 'grafik']) u.searchParams.delete(k); location.href = u.href; },
    zeigeHilfe: (an) => bedienung.zeigeHilfe(an),
    zustand: () => ({ ansicht: current, aufPlatz: !!spieler?.zustand?.aufPlatz, imSpiel }),
  });
  bedienung.markiere();
  scene.preUpdate.addEventListener(() => bedienung.markiere());
  // in the isometric view the camera keeps to the roaming figure while it drives
  setInterval(() => { if (iso?.aktiv && spieler?.zustand?.faehrt && !imSpiel) iso.folge(platzmeterZuGitter(spieler.zustand.ab)); }, 50);

  // ---- pointer: position in the grid and in court metres; click shows what is there
  const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
  const groundPoint = (p) => {
    const ray = camera.getPickRay(p);
    const hit = ray && (scene.globe.show ? scene.globe.pick(ray, scene) : Cesium.IntersectionTests.rayPlane(ray, Cesium.Plane.fromPointNormal(pos([E0, N0], 0), Cesium.Cartesian3.normalize(pos([E0, N0], 0), new Cesium.Cartesian3())), new Cesium.Cartesian3()));
    if (!hit) return null;
    const c = Cesium.Cartographic.fromCartesian(hit);
    return toUtm32(Cesium.Math.toDegrees(c.longitude), Cesium.Math.toDegrees(c.latitude));
  };
  handler.setInputAction((m) => {
    const en = groundPoint(m.endPosition);
    if (!en) return;
    const de = en[0] - E0, dn = en[1] - N0;
    $('lage').textContent = `Ost ${en[0].toFixed(1)}  Nord ${en[1].toFixed(1)}\nPlatz a ${(de * A[0] + dn * A[1]).toFixed(1)} m, b ${(de * B[0] + dn * B[1]).toFixed(1)} m`;
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
  handler.setInputAction((m) => {
    if (spieler?.tippe(m.position)) return;
    const hit = scene.pick(m.position);
    $('info').textContent = hit?.id?.properties?.text ? hit.id.properties.text.getValue() : 'Kein Objekt an dieser Stelle.';
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  // ---- the match on the court, in this same scene (no page change): the game draws its figures through this
  // camera onto a see-through canvas, exactly as it does at the end of the intro (globalThis.BONI_3D.toCss).
  const SPIELFOV = Cesium.Math.toRadians(20), FREIFOV = camera.frustum.fov, platzEcken = [[-12.6, -9], [12.6, -9], [12.6, 9], [-12.6, 9], [0, 0]];
  let spielGeladen = false, spielMatrix = null; // (imSpiel: declared further up, the frame clock reads it from the start)
  scene.postRender.addEventListener(() => {
    if (!imSpiel) return;
    const enu = Cesium.Transforms.eastNorthUpToFixedFrame(pos([E0, N0], 0)), inv = Cesium.Matrix4.inverse(enu, new Cesium.Matrix4());
    const lokal = (en) => Cesium.Matrix4.multiplyByPoint(inv, pos(en, 0), new Cesium.Cartesian3());
    const o = lokal([E0, N0]), pa = lokal([E0 + 10 * A[0], N0 + 10 * A[1]]), pb = lokal([E0 + 10 * B[0], N0 + 10 * B[1]]);
    const u = { x: (pa.x - o.x) / 10, y: (pa.y - o.y) / 10 }, v = { x: (pb.x - o.x) / 10, y: (pb.y - o.y) / 10 };
    // game metres: x along the court (axis a), y towards the camera (against axis b), z up
    const m = Cesium.Matrix4.multiply(camera.frustum.projectionMatrix, camera.viewMatrix, new Cesium.Matrix4());
    Cesium.Matrix4.multiply(m, enu, m);
    spielMatrix = Cesium.Matrix4.multiply(m, new Cesium.Matrix4(u.x, -v.x, 0, o.x, u.y, -v.y, 0, o.y, 0, 0, 1, 0, 0, 0, 0, 1), m);
  });
  const toCss = (x, y, z) => {
    const m = spielMatrix, cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    return { x: ((cx / cw + 1) / 2) * scene.canvas.clientWidth, y: ((1 - cy / cw) / 2) * scene.canvas.clientHeight };
  };
  function spielkamera() { // the fixed game camera of the intro's end: the court fills the width, seen 60° from the vertical
    const aspekt = scene.canvas.clientWidth / Math.max(1, scene.canvas.clientHeight), breite = ORT.zaun.laenge / (aspekt >= 1 ? 0.84 : 0.95); // (0.84: the court and its figures as large as the crowd behind the goals allows)
    camera.frustum.fov = aspekt >= 1 ? SPIELFOV : 2 * Math.atan(Math.tan(SPIELFOV / 2) / aspekt);
    const kurs = Cesium.Math.toRadians(GAME_VIEW.heading), hub = breite * 0.025;
    const ziel = platzmeterZuGitter([0, hub]); // a little beyond the centre, so the court sits just below the middle
    camera.lookAt(pos(ziel, 0), new Cesium.HeadingPitchRange(kurs, Cesium.Math.toRadians(-(90 - GAME_VIEW.tilt)), breite / (2 * Math.tan(SPIELFOV / 2))));
    camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
  }
  const platzmeterZuGitter = ([a, b]) => [E0 + a * A[0] + b * B[0], N0 + a * A[1] + b * B[1]];
  let isoNachSpiel = false;
  async function betrete() {
    if (imSpiel) return;
    isoNachSpiel = !!iso?.aktiv || fahrt?.wohin === 'iso'; fahrt?.stoppe(); iso?.aus(); spieler?.blickVon(null); // the match keeps its own camera
    if (current === 'iso') current = 'fahren'; // (the way back to the isometric view after the match is a change of view)
    imSpiel = true;
    spieler?.spielt(true);
    document.body.classList.add('imspiel');
    spielkamera();
    spielgrafik(true);
    // trees and houses between this camera and the court step aside for as long as the match runs
    grove.zeigeMehrere?.(platzEcken, [0, 1], 0.1); // almost gone: a crown at 0.3 lay over the play like a veil
    zeigeHaeuser(new Set(platzEcken.flatMap((p) => [...davor(p, hindernisse)])));
    for (let i = 0; i < 2; i++) { scene.render(); await new Promise((r) => setTimeout(r, 30)); } // camera drawn → matrix ready
    globalThis.BONI_3D.pausiert = false;
    if (!spielGeladen) {
      status('Lade das Spiel …');
      menueModul = await import('../scenes/mainMenu.js');
      rinkModul = await import('../scenes/rink.js');
      globalThis.BONI_3D.start = neuesMatch;      // main.js calls this instead of showing the title
      globalThis.BONI_3D.zurWelt = () => { matchVorbei = true; verlasse(); };
      await import('../main.js');
      spielGeladen = true;
    } else if (matchVorbei) neuesMatch(window.app);
    $('screen').focus({ preventScroll: true });
    status('bereit');
  }
  // On the court the game menu comes first (opponent, players, length, level, "MEHR" for the rest); its
  // "LOS GEHTS" starts the match, and after the final whistle the game is back in this menu. Leaving the
  // court puts whatever is on screen to sleep; "back" in the menu ends the visit, the next one starts afresh.
  let menueModul = null, rinkModul = null, matchVorbei = false, naechstes = null;
  function neuesMatch(app) {
    app.scenes.length = 0;
    if (naechstes === 'herausforderung' && rinkModul) { // the challenge of the afternoon: straight into a short match, back into the world after it
      naechstes = null; matchVorbei = false;
      app.push(new rinkModul.RinkScene(app, { title: HERAUSFORDERUNG.titel, mode: 'ai', humans: [{ controller: 'any', side: 'home' }], regeln: HERAUSFORDERUNG.regeln, schwierigkeit: HERAUSFORDERUNG.schwierigkeit,
        onFinish: (ergebnis) => { matchVorbei = true; verlasse(); nachmittag?.spielEnde(ergebnis); } }));
      return;
    }
    naechstes = null;
    app.push(new menueModul.MainMenuScene(app, { onBack: () => globalThis.BONI_3D.zurWelt() }));
    matchVorbei = false;
  }
  function verlasse() {
    if (!imSpiel) return;
    imSpiel = false;
    if (globalThis.BONI_3D) globalThis.BONI_3D.pausiert = true; // the match sleeps where it was
    try { window.app?.audio?.setAmbient?.(false); } catch { /* no sound running */ }
    document.body.classList.remove('imspiel');
    spielgrafik(false);
    spieler?.spielt(false);
    if (isoNachSpiel) view('iso'); // back to the isometric view the match was started from: smoothly, from the match camera as it is (its narrow field of view too)
    else { camera.frustum.fov = FREIFOV; view('fahren'); }
  }
  // ---- sun, weather and season: the intro's own module with the intro's own rules (src/intro/environment.js).
  // Colour grade, rain and snow, live weather, the weather panel; and passed on from here: the figures' sun
  // shadow and tree shade, the court's grip and wind for the physics, the direction and depth of the tree shadows.
  Object.assign(globalThis.BONI_3D, { toCss,
    /** The match reports what happens on the court (rink.js); the scene decides whether the crowd answers. */
    ereignis(e) { const r = szeneAkt && figurenZahl ? reaktion(szeneAkt, e) : null; if (r) { stimmung.jubelBis = performance.now() + r.dauer; anstossen(r.dauer + 600); } } });
  let umwelt = null, neuZeichnen = null;
  const beiUmwelt = (st) => {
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
    umweltJetzt = { v, look: st.look, temp: st.air?.temp };
    if (Q.get('bodenwetter') !== '0') bodenWetter(bodenZustand(v)); // wet asphalt and puddles, leaves, snow (bodenzier.js)
    if (Number.isFinite(v.season?.tag) && Math.floor(v.season.tag) !== passantenTag) { passantenTag = Math.floor(v.season.tag); passantenNeu?.(); verkehrNeu?.(); // a new day, new plans
      if (schmuckTag !== null && JSON.stringify(Object.keys(kalenderSchmuck(szenenDaten.kalender, passantenTag))) !== JSON.stringify(Object.keys(kalenderSchmuck(szenenDaten.kalender, schmuckTag)))) bevoelkere(); } // and the calendar may hang up something else
    { const d = draussen(v, st.look); if (d !== draussenJetzt) { draussenJetzt = d; passantenNeu?.(); verkehrNeu?.(); } } // night, rain, snow: fewer out
    if (verkehrRegelnJetzt && st.date) { const da = Q.get('eiswagen') === '1' || eiswagenDa({ stunde: st.date.getHours() + st.date.getMinutes() / 60, monat: st.date.getMonth(), look: st.look, temp: st.air?.temp ?? 15 }, verkehrRegelnJetzt); if (da !== eisJetzt) { eisJetzt = da; verkehrNeu?.(); } } // a warm summer afternoon: the ice-cream van
    if (umwelt) umwelt.surfaceLabel = belag.label;
    $('surface').textContent = belag.label;
    { const zeichen = { sun: '☀️', partly: '🌤️', clouds: '☁️', rain: '🌧️', snow: '❄️', fog: '🌫️' }[st.look] ?? '⛅', grad = st.air?.temp, k = $('wxBtn'), echt = (st.mode ?? 'live') === 'live';
      k.textContent = Number.isFinite(grad) ? `${zeichen} ${Math.round(grad)}°` : zeichen; k.classList.toggle('an', !echt);
      k.title = `${belag.label}${echt ? '' : ' (gewähltes Wetter, nicht das echte)'}`; }
    LICHT.azimut = v.sun.az; LICHT.hoehe = Math.max(v.sun.alt, 8); LICHT.staerke = Math.min(1, v.sunlit * 1.2);
    LICHT.nacht = Math.round(Math.min(1, Math.max(0, (0.55 - v.day) / 0.45)) * 8) / 8; LICHT.tag = Math.floor(v.season?.tag ?? 0) % 97; // evening and night: windows light up (haeuser.js)
    if (lampenSchein) lampenSchein.show = LICHT.nacht > 0.3; // and the street lamps
    viertelHaeuser?.licht(LICHT); // the houses take the light at once: three numbers, nothing is rebuilt
    figSchatten?.licht(LICHT);    // and so do the shadows of the figures
    himmelWolken?.setze(st.look, v.season?.tag); // the clouds of this weather and day
    HIMMEL.grau = { clouds: 1, rain: 1, fog: 1, snow: 0.9, partly: 0.3 }[st.look] ?? 0; HIMMEL.tag = v.day; himmel();
    BEWEGT.luecken = Math.min(0.5, 0.08 + 0.5 * (1 - (v.leaf ?? 0.85))); // fewer leaves, more light through the crown
    BEWEGT.windVon = st.air?.windDir ?? 240;
    if (Number.isFinite(v.season?.tag) && Math.round(v.season.tag) !== baumTag) kleideBaeume(Math.round(v.season.tag)); // the trees change their dress, and their cast shadows with it
    clearTimeout(neuZeichnen); neuZeichnen = setTimeout(() => { if (sources.baeume) build(); }, 400); // tree shadows turn with the sun
  };
  try {
    umwelt = createEnvironment({ Cesium, viewer, ground: {}, onChange: beiUmwelt });
    // cloud shadows drift over the quarter on sunny days; behind some lit windows a television flickers at night.
    // Both move by themselves: a few pictures a second while one of them shows (the scene draws on demand)
    if (Q.get('wolkenschatten') !== '0') {
      const o = pos([E0, N0], 0), richtung = (e, n) => Cesium.Cartesian3.normalize(Cesium.Cartesian3.subtract(pos([E0 + e, N0 + n], 0), o, new Cesium.Cartesian3()), new Cesium.Cartesian3());
      umwelt.wolkenschatten({ ort: o, ost: richtung(100, 0), nord: richtung(0, 100) });
    }
    setInterval(() => {
      if (document.hidden || document.body.classList.contains('anflug')) return;
      const fern = (LICHT.nacht ?? 0) > 0.3 && viertelHaeuser;
      if (fern) viertelHaeuser.flimmern(performance.now() / 1000);
      if (fern || umwelt.wolkenschattenAn) scene.requestRender();
    }, 250);
    weatherPanel(umwelt);
    $('wxBtn').hidden = false; $('surface').hidden = false;
  } catch (e) { status('Wetter nicht verfügbar: ' + e.message); }

  // Cast shadows cost a second pass over the houses. Where the view runs slowly with them (60 frames in a row at
  // under about 33 a second), they are taken away for a trial of 60 frames: if the view is then at least a fifth
  // faster they stay off and the panel says so (the layer list turns them back on); if not, they were not the
  // reason (a slow display, a throttled tab) and come back. One trial per visit.
  {
    let zuletzt = 0, summe = 0, n = 0, stand = 'messen', mit = 0, warten = 0;
    const seit = performance.now(), ebene = LAYERS.find((l) => l.id === 'wurf');
    scene.postRender.addEventListener(() => {
      const jetzt = performance.now(), dt = jetzt - zuletzt;
      zuletzt = jetzt;
      if (stand === 'fertig') return;
      if (!ebene.on || !scene.shadowMap.enabled || jetzt - seit < 15000 || dt > 120 || document.body.classList.contains('anflug')) { summe = 0; n = 0; return; }
      if (warten > 0) { warten--; return; }
      summe += dt;
      if (++n < 60) return;
      const schnitt = summe / n;
      summe = 0; n = 0;
      if (stand === 'messen') {
        if (schnitt <= 30) return;
        mit = schnitt; stand = 'probe'; warten = 10; viertelHaeuser?.wurf?.(false);
      } else {
        stand = 'fertig';
        if (schnitt < mit * 0.8) {
          ebene.on = false; setTimeout(build, 0); // the trees' cast shadows go with the houses'
          const haken = $('ebenen').querySelectorAll('input[type=checkbox]')[LAYERS.indexOf(ebene)];
          if (haken) haken.checked = false;
          status('Schlagschatten der Häuser aus: dieses Gerät zeichnet damit zu langsam (Ebenen schaltet sie wieder ein)');
        } else viertelHaeuser?.wurf?.(true);
      }
    });
  }
  window.addEventListener('resize', () => { if (imSpiel) spielkamera(); });
  function starteSpiel() { betrete().catch((err) => { status('Spiel nicht geladen: ' + err.message); verlasse(); if (window.boniHeile?.passt(err.message)) window.boniHeile.heile(); }); }
  $('spielstart').addEventListener('click', starteSpiel);
  // the page of experiences and jerseys, from the menu
  $('erlebnisseKnopf')?.addEventListener('click', () => { $('menue').hidden = true; nachmittag?.zeigeAlbum(); });
  /** The challenge of the afternoon (nachmittag.js): a short match to three goals, without the menu. */
  function herausfordern() { naechstes = 'herausforderung'; matchVorbei = true; starteSpiel(); }

  if (bodenRegeln) try { // the drawn ground: painted tile by tile as the view asks for it
    const bilder = Object.fromEntries(await Promise.all(Object.entries(bodenRegeln.texturen).map(async ([name, t]) => [name, await ladeBild(new URL('welt/boden/' + t.datei, ASSETS).href)])));
    const plan = bodenplan({ nutzung, flaechen, wege, platz }, bodenRegeln);
    // the small things of the ground, by rule (gullies, tree pits, bays, lowered kerbs, chalk); ?kleinteile=0 leaves them out
    const teile = bodenRegeln.kleinteile && Q.get('kleinteile') !== '0' ? kleinteile({ plan, nutzung, wege, ausstattung, baeume: baumListe, frame, tueren: PLATZ_EINGAENGE }, bodenRegeln.kleinteile)
      : { gullys: [], scheiben: [], absenkungen: [], buchten: [], kreide: [], pfuetzen: [], lampen: [] };
    const zier = (zuBild, fahrbahnPfad) => bodenZier({ teile, baeume: baumListe, zuBild, pxJeM: bodenRegeln.px_je_m, fahrbahnPfad });
    const anbieter = bodenKacheln({ Cesium, plan, frame, bilder, pxJeM: bodenRegeln.px_je_m, zier });
    anbieter.zustand = bodenStand; anbieter.teile = teile;
    bodenLayer = new Cesium.ImageryLayer(anbieter, { magnificationFilter: Cesium.TextureMagnificationFilter.NEAREST });
    viewer.imageryLayers.add(bodenLayer);
    // parked cars in the marked bays: only in the style the owner chose (autos.json, stil), or one to look at with ?autostil=1…4
    const autoRegeln = await fetch(new URL('welt/autos.json', ASSETS), { cache: 'reload' }).then((r) => r.json()).catch(() => null);
    const radLinien = wege.features.filter((f) => f.geometry.type === 'LineString' && ['footway', 'path', 'cycleway', 'pedestrian'].includes(f.properties.highway)).map((f) => f.geometry.coordinates);
    const plaetze = autoRegeln ? stellplaetze(teile.buchten, { umkreis: autoRegeln.umkreis, mitte: frame.ursprung_utm32, frei: ausstattung.features.filter((f) => f.properties.amenity === 'bicycle_parking').map((f) => f.geometry.coordinates) }) : [];
    // the side pictures (SpriteCook) the models wear; ?autobilder=0 shows the drawn ones
    const autoBilder = {};
    if (autoRegeln?.bilder && Q.get('autobilder') !== '0') await Promise.all(Object.entries(autoRegeln.bilder).map(async ([k, b]) => { try { autoBilder[k] = await ladeBild(new URL('welt/' + b.datei, ASSETS).href); } catch (e) { console.error(e); } }));
    let stilJetzt = Q.has('autostil') ? Number(Q.get('autostil')) : autoRegeln?.stil;
    // as many as the scene says (fahrzeuge.fuelle); the cars are walls for the roaming figure too
    const stelle = (stil = stilJetzt) => {
      stilJetzt = stil;
      autos?.weg(); autos = null;
      const fuelle = szeneAkt?.fahrzeuge?.fuelle ?? autoRegeln.fuelle;
      const liste = stil ? besetze(plaetze, fuelle, autoRegeln) : [];
      // bicycles at the stands (no obstacle: the figure squeezes past)
      if (stil && autoRegeln.fahrraeder) liste.push(...fahrraeder(ausstattung, [...plan.kanten, ...radLinien], autoRegeln.fahrraeder, fuelle, { umkreis: autoRegeln.umkreis, mitte: frame.ursprung_utm32, stelle: (en) => vomFahrdamm(en, fahrdamm, hausRinge) }));
      if (liste.length) { autos = stelleAutos({ Cesium, scene, autos: liste, stil, pos, bilder: autoBilder }); autos.wetter(bodenStand); }
      ersetzeZusatz(hindernisse, grundrisse(liste, stil, (p) => platzmeter(frame, p)));
      anstossen(800);
      return autos?.anzahl ?? 0;
    };
    if (autoRegeln && Q.get('autos') !== '0') {
      autosNeu = () => { try { stelle(); } catch (e) { console.error(e); status('Autos: ' + e.message); } };
      autosNeu();
    }
    window.weltAutos = { stelle, get autos() { return autos; }, plaetze };
    // at night every street lamp shines: a warm glow round its lantern (the pool of light on the ground is in the ground tiles)
    {
      const lampe = manifest.assets.find((a) => a.id === 'prop.street-lamp'), kopf = (lampe?.worldHeight ?? 3.4) * 0.86;
      const leucht = `rgb(${LEUCHT_FARBE.map((x) => Math.round(x * 255)).join(',')})`;
      const schein = (() => { // 16 × 16 pixels, dithered to its edge, enlarged with hard pixels
        const c = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), g = c.getContext('2d'), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5) / 8; if (d < 1 && (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < (1 - d) * 1.3) { g.fillStyle = leucht; g.fillRect(x, y, 1, 1); } } // one key colour: the colour grade keeps it bright at night
        const gross = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), gg = gross.getContext('2d'); gg.imageSmoothingEnabled = false; gg.drawImage(c, 0, 0, 128, 128);
        return gross.toDataURL();
      })();
      lampenSchein = scene.primitives.add(new Cesium.BillboardCollection({ scene }));
      lampenFuesse.length = 0;
      for (const f of ausstattung.features) if (f.properties.highway === 'street_lamp' && f.geometry.type === 'Point') {
        const en = vomFahrdamm(f.geometry.coordinates, fahrdamm, hausRinge); // where the lamp's sprite stands
        if (en) lampenFuesse.push(pos(en, 0));
        if (en) lampenSchein.add({ position: pos(en, kopf), image: schein, ...tafelmass(1.5, 1.5), disableDepthTestDistance: 0 });
      }
      lampenSchein.show = (LICHT.nacht ?? 0) > 0.3;
    }
    // passers-by on the pavements: as many as the scene says, with plans for the day; drawn only near the view
    const passantenRegeln = await fetch(new URL('welt/passanten.json', ASSETS), { cache: 'reload' }).then((r) => r.json()).catch(() => null);
    if (passantenRegeln && Q.get('passanten') !== '0') {
      const netz = gehwege({ plan, wege, frame }, passantenRegeln), quelle = new Cesium.CustomDataSource('passanten');
      viewer.dataSources.add(quelle);
      const assets = Object.fromEntries(passantenRegeln.figuren.map((f) => [f.id, manifest.assets.find((a) => a.id === f.id && (a.approved || preview))]).filter(([, a]) => a));
      const ansichten = Object.fromEntries(passantenRegeln.figuren.map((f) => [f.id, Object.fromEntries(['hinten', 'vorn'].map((sicht) => [sicht, manifest.assets.find((a) => a.id === f[sicht] && (a.approved || preview))]).filter(([, a]) => a))]));
      const [o, oE, oN] = [pos([E0, N0], 0), pos([E0 + 1, N0], 0), pos([E0, N0 + 1], 0)], ost = Cesium.Cartesian3.subtract(oE, o, new Cesium.Cartesian3()), nord = Cesium.Cartesian3.subtract(oN, o, new Cesium.Cartesian3());
      const kameraRechts = () => [Cesium.Cartesian3.dot(camera.rightWC, ost), Cesium.Cartesian3.dot(camera.rightWC, nord)];
      const figurOrt = () => (spieler?.zustand?.folgt ? platzmeterZuGitter(spieler.zustand.ab) : null);
      let mitteStempel = -1, mitteWert = null;
      const mitte = () => { const t = Math.floor(performance.now() / 100); if (t !== mitteStempel) { mitteStempel = t; mitteWert = mitteJetzt(); } return mitteWert; }; // asked by every walker every frame: once a tenth of a second is enough
      const mitteJetzt = () => { // the bubble: round the roaming figure, or under the camera when it is low enough to see people
        const f = figurOrt(); if (f) return f;
        const c = camera.positionCartographic; if (c.height - ground > 600) return null;
        const r = scene.globe.pick(camera.getPickRay(new Cesium.Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2)), scene) ?? Cesium.Cartesian3.fromRadians(c.longitude, c.latitude);
        const g = Cesium.Cartographic.fromCartesian(r); return toUtm32(Cesium.Math.toDegrees(g.longitude), Cesium.Math.toDegrees(g.latitude));
      };
      let laeuft = null, nr = 0;
      passantenNeu = async () => {
        const meins = ++nr, anzahl = Math.round((szeneAkt?.passanten?.anzahl ?? passantenRegeln.anzahl) * draussenJetzt);
        const plaene = passanten(anzahl, passantenTag ?? 172, netz, passantenRegeln);
        // no figure twice: each walker of a figure in colours of its own
        const kleider = {};
        for (const [id, a] of Object.entries(assets)) { const meine = plaene.map((p, k) => [p, k]).filter(([p]) => p.figur === id); const wahl = varianten(a, meine.length, meine.map(([p]) => p.name)); meine.forEach(([, k], i) => { kleider[k] = wahl[i]; }); }
        const bilder = async (id, k) => {
          const a = assets[id], kleid = (x) => ({ ersatz: kleider[k] ? ersatzfarben(x, kleider[k]) : null, ziel: 128 });
          const saetze = { rechts: await frameImages(a, false, kleid(a)), links: await frameImages(a, true, kleid(a)) };
          // the same walker from behind and in front, in the same colours (the pictures name the same parts)
          for (const sicht of ['hinten', 'vorn']) { const x = ansichten[id]?.[sicht]; if (x) saetze[sicht] = await frameImages(x, false, kleid(x)); }
          return saetze;
        };
        const neu = await zeigePassanten({ Cesium, schatten: Q.get('figurenschatten') === '0' ? null : figSchatten, entities: quelle.entities, plaene, netz, regeln: passantenRegeln, assets, bilder, pos, mitte, figur: figurOrt, kameraRechts, uhr: () => (Date.now() / 1000) % 86400 });
        if (meins !== nr) { neu.weg(); return; }
        laeuft?.weg(); laeuft = neu;
      };
      passantenNeu().catch((e) => { console.error(e); status('Passanten: ' + e.message); });
      hoerer = mitte; // one listens from where the passers-by live: at the figure, or under the camera
      window.weltPassanten = { netz, get laeuft() { return laeuft; }, neu: () => passantenNeu() };
      // a few cars driving slowly: in the bubble of the passers-by, as many as the scene says, fewer at night and in rain
      const verkehrRegeln = await fetch(new URL('welt/verkehr.json', ASSETS), { cache: 'reload' }).then((r) => r.json()).catch(() => null);
      verkehrRegelnJetzt = verkehrRegeln;
      if (Q.get('eiswagen') === '1') eisJetzt = true; // to look at it any time
      if (verkehrRegeln && Q.get('verkehr') !== '0') {
        const strassenNetz = strassen(wege, verkehrRegeln);
        let verkehr = null;
        verkehrNeu = () => {
          verkehr?.weg(); verkehr = null;
          if (!autos) return;
          const anzahl = Math.round((szeneAkt?.fahrzeuge?.fahrend ?? verkehrRegeln.anzahl) * draussenJetzt);
          const plaene = fahrten(anzahl, passantenTag ?? 172, strassenNetz, verkehrRegeln, [E0, N0]);
          if (eisJetzt && verkehrRegeln.eiswagen) { const eis = eiswagenFahrt(strassenNetz, [E0, N0], verkehrRegeln); if (eis) plaene.push(eis); }
          verkehr = fahre({ werkstatt: () => autos, plaene, netz: strassenNetz, regeln: verkehrRegeln, mitte, figur: figurOrt });
        };
        verkehrNeu();
        // the cars move on their own clock, not on the frames: the scene draws on demand, and a car is a reason to draw
        scene.preUpdate.addEventListener(() => verkehr?.takt()); // the cars move on every frame drawn (the world draws every frame: leistung.js)
        autosImBild = () => verkehr?.sichtbar ?? []; bildMitte = mitte;
        window.weltVerkehr = { netz: strassenNetz, get verkehr() { return verkehr; } };
      }
    }
  } catch (e) { console.error(e); bodenLayer = null; }
  build();
  // the sound of the quarter: town, weather, birds, cars, crowd. Silent while a match is on (the game has its own) and with ?ton=0
  if (Q.get('ton') !== '0') ton = starteGeraeusche({
    lautstaerke: () => (imSpiel ? 0 : einstellungen.settings.sound ?? 0.75),
    zustand: () => {
      const h = hoerer(), autos = (window.weltVerkehr?.verkehr?.sichtbar ?? []).map((a) => (h ? Math.hypot(a.p[0] - h[0], a.p[1] - h[1]) : 999)).sort((a, b) => a - b);
      const eis = (window.weltVerkehr?.verkehr?.sichtbar ?? []).find((a) => a.eiswagen);
      return { ...umweltJetzt, menge: figurenZahl, platz: h ? Math.hypot(h[0] - E0, h[1] - N0) : 999, autos, jubel: performance.now() < stimmung.jubelBis, eiswagen: eis && h ? Math.hypot(eis.p[0] - h[0], eis.p[1] - h[1]) : null };
    },
  });
  window.weltTon = ton;
  if (figurBilder) {
    const eigene = new Cesium.CustomDataSource('spieler'); // kept apart from the layers build() replaces
    viewer.dataSources.add(eigene);
    spieler = starte({ Cesium, viewer, entities: eigene.entities, frame, pos, bilder: figurBilder, hoehe: figur.worldHeight ?? 1.4, hain: () => grove, bodenpunkt: groundPoint, welt: hindernisse, zeigeHaeuser, wind,
      aufPlatz: (drin) => { $('spielstart').style.display = drin ? 'block' : 'none'; rahmen?.frisch(); } });
    // the roaming figure's own shadow walks with it, and rests while the match has the court
    const wurf = figSchatten?.bewegt(figur, ((figur.worldHeight ?? 1.4) * figur.frame.w) / figur.frame.h, figur.worldHeight ?? 1.4);
    if (wurf) scene.preUpdate.addEventListener(() => { wurf.zeige(!imSpiel); wurf.ort(platzmeterZuGitter(spieler.zustand.ab)); });
    // the afternoon: encounters in the quarter, the challenge at the court, experiences and jerseys (nachmittag.js)
    // (the kid and the ball as billboards, the bubbles placed after every frame)
    const kartesisch = new Cesium.Cartesian2();
    if (Q.get('nachmittag') !== '0') starteNachmittag({
      ab: () => spieler.zustand.ab, zuGitter: platzmeterZuGitter, zuPlatz: (en) => platzmeter(frame, en), manifest, frameImages,
      zumBild: (en, hoehe) => scene.cartesianToCanvasCoordinates(pos(en, hoehe), kartesisch) ?? null,
      jedesBild: (fn) => scene.postRender.addEventListener(fn),
      stelleKind: ({ bilder, en, asset, tempo }) => eigene.entities.add({ position: pos(en, 0),
        billboard: { image: new Cesium.CallbackProperty(() => bilder[Math.floor((performance.now() / 1000) * tempo()) % bilder.length], false),
          ...tafelmass(asset.worldHeight * (asset.frame.w / asset.frame.h), asset.worldHeight), verticalOrigin: Cesium.VerticalOrigin.BOTTOM } }),
      stelleBall: ({ bild, ort }) => eigene.entities.add({ position: new Cesium.CallbackProperty(() => { const en = ort(); return en ? pos(en, 0.02) : undefined; }, false),
        billboard: { image: bild, ...tafelmass(0.32, 0.25), verticalOrigin: Cesium.VerticalOrigin.BOTTOM }, show: new Cesium.CallbackProperty(() => !!ort(), false) }),
      figuren: () => besetzungJetzt.map((x) => ({ kennung: x.kennung, en: x.en })), stimmung, anstossen, melde, herausfordern, imSpiel: () => imSpiel,
      trikot: async (farbe) => { Object.assign(figurBilder, await ladeFigurBilder(farbe)); scene.requestRender(); },
    }, { load: ladeSpeicher, save: speichere }).then((n) => { nachmittag = n; }).catch((e) => console.error('Nachmittag:', e));
  }
  // ---- a gamepad, at any moment (steuerpult.js): skip the approach, choose on the title, drive, turn and zoom the
  // camera, open the menu and walk its rows, start the match on the court. During a match the game reads the pad itself.
  {
    let gemeldet = null, titelWahl = 0, titelFokus = false, rohText = '';
    // what the pad really reports (name, layout, every axis now and at rest, the buttons held) is in the workshop
    // (?werkstatt or ?pult): for finding out why a pad behaves oddly, without tools. A photo of it tells everything.
    if (Q.has('pult')) document.body.classList.add('werkstatt');
    const anzeige = $('pultRoh'), werkstattAn = () => document.body.classList.contains('werkstatt');
    const ohr = hoere((s, f, roh) => {
      if (werkstattAn()) {
        const a = [...(roh.gp.axes ?? [])], z2 = (v) => (v >= 0 ? ' ' : '') + v.toFixed(2);
        rohText = `${roh.gp.id}\nBelegung: ${roh.gp.mapping || '(keine)'} · gelesen als: ${s.layout} · ${s.name}\n`
          + `Achsen jetzt: ${a.map((v, i) => `${i}:${z2(v)}`).join('  ')}\nAchsen Ruhe:  ${roh.ruhe.map((v, i) => `${i}:${z2(v)}`).join('  ')}\n`
          + `linker Stick: Achsen ${s.achsen.links.join(',')} → ${s.fahren.map(z2).join(' ')}   rechter Stick: ${s.achsen.rechts ? 'Achsen ' + s.achsen.rechts.join(',') : 'keiner gefunden'} → ${s.kamera.map(z2).join(' ')}\n`
          + `Knöpfe gedrückt: ${(roh.gp.buttons ?? []).map((b, i) => (b?.pressed || (b?.value ?? 0) > 0.5 ? i : null)).filter((i) => i !== null).join(' ') || '–'}`;
      }
      const b = document.body.classList;
      // the pad is the device in the hand as soon as it does something: the hints and the help name its buttons
      if (f.irgendein || s.fahren[0] || s.fahren[1] || s.kamera[0] || s.kamera[1]) rahmen.geraet('controller', padNamen(s.stil));
      // say once that the pad is heard, as soon as there is a place to say it (not over the approach or the title)
      if (s.name !== gemeldet && !b.contains('anflug') && !b.contains('gelandet') && !imSpiel) { gemeldet = s.name; status(`${s.name} verbunden`); }
      if (b.contains('anflug')) { if (f.irgendein && flug && !flug.fertig) flug.ueberspringe(); return; }
      if (b.contains('gelandet')) { // the title: left and right choose between its two buttons, the confirm button or START presses the chosen one
        const knoepfe = [$('los'), $('losSpiel')];
        if (f.links) titelWahl = 0;
        if (f.rechts) titelWahl = 1;
        if (f.links || f.rechts || !titelFokus) { knoepfe[titelWahl].focus(); titelFokus = true; }
        if (f.ok || f.start) knoepfe[titelWahl].click();
        return;
      }
      titelFokus = false;
      if (imSpiel) { spieler?.pult([0, 0], [0, 0]); return; }
      // START opens the menu; while it is open the stick walks its rows, the confirm button presses one, the other one closes it
      if (f.start) rahmen.menue.zeige(!rahmen.menue.offen, { fokus: true });
      if (rahmen.menue.offen) {
        spieler?.pult([0, 0], [0, 0]);
        if (f.hoch) rahmen.menue.schritt(-1);
        if (f.runter) rahmen.menue.schritt(1);
        if (f.ok) rahmen.menue.druecke();
        if (f.zurueck) rahmen.menue.zeige(false);
        return;
      }
      if (!spieler) return;
      if (f.wechsel) waehleAnsicht(naechsteAnsicht(current)); // the north button: driving and the isometric view swap
      if ((s.fahren[0] || s.fahren[1]) && current !== 'fahren' && current !== 'iso') view('fahren'); // driving wants the view that follows
      spieler.pult(s.fahren, s.kamera, { sprint: s.r, ueberblick: s.zl, umsehen: s.zr, mitte: f.l });
      if (f.ok && spieler.zustand.aufPlatz) starteSpiel();
    });
    addEventListener('gamepaddisconnected', () => { gemeldet = null; status('Controller getrennt'); });
    // the workshop's own listing: what the browser itself reports, apart from what the world makes of it. A pad the
    // browser does not show cannot be read (it shows one only after a button on it was pressed while this page had the focus).
    setInterval(() => {
      if (!werkstattAn()) return;
      let liste = [], kann = typeof navigator.getGamepads === 'function';
      try { liste = [...(navigator.getGamepads?.() ?? [])].filter(Boolean); } catch (e) { liste = []; kann = false; }
      const alle = liste.length > 1 ? '\n' + liste.map((p) => `  [${p.index}] ${p.id} · ${p.mapping || 'ohne Belegung'} · Achsen ${[...(p.axes ?? [])].map((v) => v.toFixed(2)).join(' ')}`).join('\n') : '';
      const kopf = !kann ? 'Dieser Browser kennt keine Controller (Gamepad API fehlt).'
        : liste.length ? `Browser meldet ${liste.length} Controller${liste.some((p) => p.connected === false) ? ' (einer davon getrennt)' : ''}.${alle}`
          : 'Browser meldet keinen Controller.\nErst in die Seite klicken, dann einen Knopf auf dem Controller drücken.\nHilft das nicht: Controller aus- und einschalten oder neu koppeln.';
      anzeige.textContent = kopf + (ohr.fehler ? `\nFEHLER beim Lesen: ${ohr.fehler.message ?? ohr.fehler}` : '') + (liste.length && rohText ? '\n' + rohText : '');
    }, 300);
  }
  // Enter on the court starts the match, as the hint line says (not while a button or a field has the keys)
  addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || ev.repeat || imSpiel || !spieler?.zustand?.aufPlatz || rahmen.menue.offen) return;
    if (['anflug', 'gelandet', 'laedt'].some((k) => document.body.classList.contains(k)) || ev.target?.closest?.('button, select, input, summary, a, textarea')) return;
    starteSpiel();
  });
  // ---- how the world opens: with the approach from space (the default), or straight in with ?sicht=…
  if (isoGewuenscht) view('iso', { sofort: true }); // graphics option B opens straight in its own view, without the approach
  else if (Q.has('sicht') || Q.has('ohneanflug')) view(Q.get('sicht') in VIEWS ? Q.get('sicht') : 'schraeg');
  else {
    document.body.classList.add('anflug');
    scene.skyAtmosphere.show = true; scene.atmosphere.dynamicLighting = Cesium.DynamicAtmosphereLightingType.NONE;
    scene.skyAtmosphere.saturationShift = 0; scene.skyAtmosphere.brightnessShift = 0; if (scene.skyBox) scene.skyBox.show = true;
    // Coming down, the real satellite picture stays until the quarter is near: only then the drawn ground and the
    // built houses come in (ANKUNFT: from where to where, in metres from the court), and the hour and the weather
    // take over from the plain satellite colours.
    const ANKUNFT = { pixelAb: 1800, pixelDa: 500, lichtAb: 5000, lichtDa: 700 };
    const anteil = (weite, ab, da) => Math.max(0, Math.min(1, (ab - weite) / (ab - da)));
    function ankunft(weite) {
      const pixel = anteil(weite, ANKUNFT.pixelAb, ANKUNFT.pixelDa);
      if (bodenLayer) bodenLayer.alpha = pixel;
      if (pixelLayer) pixelLayer.alpha = pixel;
      viertelHaeuser?.deckung(pixel * (google.on && !rundum ? 0.45 : 1));
      umwelt?.roh?.(1 - anteil(weite, ANKUNFT.lichtAb, ANKUNFT.lichtDa));
    }
    flug = starteAnflug({
      setze: (k) => {
        anstossen(400); // drawing on demand: the flight asks for the next frame itself
        camera.lookAt(pos([E0, N0], 0), new Cesium.HeadingPitchRange(Cesium.Math.toRadians(k.richtung), Cesium.Math.toRadians(k.neigung - 90), k.weite));
        camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
        ankunft(k.weite);
      },
      untertitel: $('untertitel'), stimmen: new URL('voice/', ASSETS), renderEreignis: scene.preUpdate,
      lautstaerke: () => (Q.get('ton') === '0' ? 0 : einstellungen.settings.sound ?? 0.75),
      amEnde: () => { ankunft(0); document.body.classList.remove('anflug'); document.body.classList.add('gelandet'); himmel(); current = 'spiel'; status('bereit');
        try { localStorage.setItem('boni.anflug', 'gesehen'); } catch { /* private window */ }
        $('los').focus({ preventScroll: true }); },
    });
    // "a country … a city": Germany's outline and Hannover light up while the story names them (as in the intro)
    const marken = new Cesium.CustomDataSource('anflug');
    viewer.dataSources.add(marken);
    const hoch = () => camera.positionCartographic.height;
    fetch(new URL('intro/deutschland.json', ASSETS)).then((r) => r.json()).then((de) => {
      for (const ring of de.rings) marken.entities.add({ polyline: { positions: Cesium.Cartesian3.fromDegreesArray(ring.flat()), width: 3, material: css('#ffd23f'), clampToGround: false,
        show: new Cesium.CallbackProperty(() => hoch() > 2.5e5 && hoch() < 1.2e7, false) } });
    }).catch(() => {});
    const stadt = new Cesium.CallbackProperty(() => hoch() > 6000 && hoch() < 3.5e6, false);
    marken.entities.add({ position: Cesium.Cartesian3.fromDegrees(centre[0], centre[1], 0), point: { pixelSize: 9, color: css('#e8243c'), outlineColor: css('#ffffff'), outlineWidth: 2, show: stadt },
      label: { text: 'Hannover', font: "700 20px 'Pixelify Sans', sans-serif", fillColor: css('#ffffff'), outlineColor: css('#000000'), outlineWidth: 4, style: Cesium.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cesium.Cartesian2(0, -22), show: stadt } });
    $('ueberspringen').onclick = () => flug.ueberspringe();
    addEventListener('keydown', () => { if (flug && !flug.fertig) flug.ueberspringe(); });
    const los = (spiel) => {
      document.body.classList.remove('gelandet'); $('los').blur(); $('losSpiel').blur(); view(!spiel && isoGemerkt === 'iso' ? 'iso' : 'fahren'); rahmen.frisch();
      if (spiel) starteSpiel();
      else if (nachmittag && !nachmittag.stand.spiele) setTimeout(() => melde('Fahr los! Am Platz wartet jemand auf dich.'), 1500); // the one word a first afternoon needs
    };
    $('los').onclick = () => los(false);
    $('losSpiel').onclick = () => los(true);
    // seen before: straight to the title ("Anflug noch einmal ansehen" in the menu, or ?anflug=1, shows it again)
    const gesehen = (() => { try { return localStorage.getItem('boni.anflug') === 'gesehen'; } catch { return false; } })();
    if (gesehen && Q.get('anflug') !== '1') flug.ueberspringe();
  }
  document.body.classList.remove('laedt'); // the world stands: its controls may show
  status('bereit');
  rahmen.frisch();
  window.welt = { get flug() { return flug; }, get baumtafeln() { return buendel.baeume?.length ?? 0; }, // sprites of the grove in the scene: trunk and crown per tree
    get umwelt() { return umwelt; }, viewer, Cesium, frame, view, LAYERS, sources, pos, fromUtm32, toUtm32, betrete, verlasse, toCss, get imSpiel() { return imSpiel; }, get rahmen() { return rahmen; }, get spieler() { return spieler; }, get kameraFahrt() { return fahrt; }, get nachmittag() { return nachmittag; }, get leistung() { return { stufe: stufe().name, automatisch, rueckfaelle: regler.rueckfaelle }; }, setzeStufe: (nr) => { automatisch = false; wendeStufeAn(nr); }, get besetzung() { return besetzungJetzt; }, get iso() { return iso; }, get ansicht() { return current; }, get hain() { return grove; }, get haeuser() { return viertelHaeuser; }, get boden() { return bodenLayer; },
    /** The scene: welt.szene.setze('alltag') swaps the people of the quarter; .name, .liste, .figuren, .stimmung for stories and tests. */
    get schatten() { return figSchatten; }, get wolken() { return himmelWolken; }, get spuren() { return kleines; }, // shadows of the sprites, clouds over the horizon
    szene: { get name() { return szeneAkt?.name ?? null; }, get liste() { return Object.keys(szenenDaten.szenen); }, get figuren() { return figurenZahl; }, stimmung, setze: (name) => setzeSzene(name) } }; // for the console and tests
}

main().catch((e) => {
  console.error(e);
  // without the 3D library (offline, CDN unreachable) the world cannot start: the arena game still can
  if (/CesiumJS/.test(e.message)) { status('Keine 3D-Ansicht möglich: Die Hallen-Version startet'); setTimeout(() => location.replace('index.html'), 1800); }
  else status(`Die Welt konnte nicht geladen werden. (${e.message})`);
});
