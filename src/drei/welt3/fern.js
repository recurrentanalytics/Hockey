// The far view of the Three.js world (part of src/drei/welt3.js; shared state in ./zustand.js): what shows at a
// height (the quarter, the weather's colours, the sky of space, Google's tiles, the cloud deck), the overview far out
// (drawn as the approach is, from the earth, erde3.js) and the trips over the white city (the story's way to school,
// buehne.kamerafahrt). The approach itself (start.js) and these share wz.flugJetzt, wz.flugWeite and wz.ankunftJetzt.
import { kamerapfad } from '../../welt/anflug.js';
import { wolkenSchleier, unterWolken, WOLKEN } from '../../welt/anflugvideo.js';
import { starteErde3, ankunft, flugZustand } from '../erde3.js';
import ORT from '../../../locations/boni/ort.js';
import { UEBER, fovRig, ueberNeigungBis } from './kamera.js';

/** The overview's cloud deck lies high (30.11.): the approach's (1.3–3.2 km) came from the old fog rule and stood in the way. */
export const UEBER_WOLKEN = { oben: 16000, mitte: 11000, unten: 8000, dicht: Object.fromEntries(Object.entries(WOLKEN.dicht).map(([k, v]) => [k, v * 0.7])) };

/** Starts the far view; adds the cloud deck to the scene. Returns what the frame, the approach and the story call. */
export function starteFerne(wz) {
  const { THREE, Q, scene, welt, renderer, E0, N0, ASSETS, melde, kamera } = wz;
  const $ = (id) => document.getElementById(id);
  wz.erde = null; wz.flugWeite = 0; wz.viertelAn = true; wz.googleFlug = null; wz.anflugVideo = null; // anflugVideo: the video of the approach while it plays
  /** The quarter (everything drawn round the court) hides while the camera is far up; the earth and Google's tiles stay. */
  const viertelZeigen = (ja) => {
    if (ja === wz.viertelAn) return; wz.viertelAn = ja;
    for (const o of welt.children) {
      if (o === wz.erde?.gruppe || o === wz.kacheln?.tiles?.group) continue;
      if (!ja) { o.userData.vorFlug = o.visible; o.visible = false; } else if ('vorFlug' in o.userData) { o.visible = o.userData.vorFlug; delete o.userData.vorFlug; }
    }
  };
  /** What shows at `weite` metres from the court: the quarter, the weather's colours, the sky of space, Google's tiles. */
  const landen = (weite, wolken = WOLKEN) => {
    const a = ankunft(weite); wz.ankunftJetzt = a;
    viertelZeigen(a.viertel);
    const kacheln = wz.kacheln;
    if (kacheln && wz.googleFlug !== a.viertel) { wz.googleFlug = a.viertel; kacheln.flug(!a.viertel); }
    if (kacheln?.tiles) kacheln.tiles.group.visible = kacheln.istAn && (a.google || a.viertel);
    wz.licht.roh(Q.has('roh') ? 1 : a.roh); wz.himmelSetze(); // (?roh: the satellite's own colours all the way, for the recording of the approach)
    // through the cloud deck on a dull day (anflugvideo.js); rain and snow only below it
    const nebel = Q.has('roh') ? 0 : wolkenSchleier(weite, wz.wetterLook, wolken), nacht = wz.sonneJetzt?.nacht ?? 0;
    schleier.material.opacity = nebel; schleier.visible = nebel > 0.005;
    schleier.material.color.setRGB(...[0.8, 0.82, 0.85].map((c, i) => c + ([0.1, 0.11, 0.14][i] - c) * nacht));
    document.body.classList.toggle('unterwolken', unterWolken(weite, wolken));
  };
  // ---- the overview far out (30.11.): above `UEBER.fern` metres it is drawn as the approach is, from the earth (erde3.js,
  // loaded now if the approach did not); over the city the far city shows round the quarter (fernstadt.py)
  let ueberFern = false, erdeLaedt = null;
  // ---- a trip over the white city (the story's way to school and back, buehne.kamerafahrt): the approach's camera
  // along a path of its own, the far city round it, the cinema bars with the captions; then back to the view as it was
  let fahrtJetzt = null, fahrtLoslassen = null;
  function kamerafahrt(punkte, zeilen, halten = false) {
    fahrtLoslassen?.();
    return new Promise((fertig) => {
      const f = kamerapfad(punkte), ende = Math.max(...punkte.map((p) => p.t)), t0 = performance.now(), u = $('untertitel');
      document.body.classList.add('kino'); wz.stadt?.fernLaden(); if (wz.stadt) { wz.stadt.fern = true; wz.stadt.sichtweite = 5200; } wz.weitSicht = true;
      fahrtJetzt = (jetzt) => {
        const t = (jetzt - t0) / 1000, k = f(Math.min(t, ende));
        wz.flugWeite = Math.min(k.weite, 600); wz.flugJetzt = flugZustand(k, k.ziel, fovRig(kamera.aspekt()), kamera.aspekt()); landen(wz.flugWeite);
        const z = zeilen.find((x) => t >= x.at && t < x.until); u.textContent = z?.text ?? ''; u.classList.toggle('an', !!z);
        if (t < ende) return;
        const aufraeumen = () => {
          fahrtJetzt = null; fahrtLoslassen = null; landen(UEBER.min); wz.flugJetzt = null; wz.ankunftJetzt = null; wz.weitSicht = false;
          if (wz.stadt) { wz.stadt.fern = false; wz.stadt.sichtweite = null; }
          document.body.classList.remove('kino', 'unterwolken'); u.classList.remove('an'); u.textContent = '';
          wz.licht.roh(0); wz.himmelSetze(); schleier.visible = false; kamera.kameraW.layers.mask = 1; wz.rahmen.frisch();
        };
        if (halten) { if (!fahrtLoslassen) { fahrtLoslassen = aufraeumen; u.classList.remove('an'); fertig(); } return; } // (the last picture stays until let go)
        aufraeumen(); fertig();
      };
    });
  }
  const kamerafahrtTakt = (jetzt) => fahrtJetzt?.(jetzt);
  /** After a trip that holds its last picture (halten): back to the view as it was. */
  const kamerafahrtLoslassen = () => { fahrtLoslassen?.(); };
  function holeErde() {
    if (wz.erde || erdeLaedt) return;
    const ecken = Object.values(ORT.geo.ecken_wgs84), mitteGeo = [0, 1].map((i) => ecken.reduce((s, e) => s + e[i], 0) / ecken.length);
    erdeLaedt = starteErde3({ THREE, welt, renderer, ursprung: [E0, N0], ort: mitteGeo, assets: ASSETS }).then((e) => {
      wz.erde = e; e.jahreszeit(wz.jahrestag); e.an(false);
      if (wz.akt === 0) e.schnee?.an(true); e.schnee?.amBoni(wz.schneeAmBoni);
    }).catch((e) => { console.error(e); melde('Erde nicht geladen: ' + e.message); });
  }
  function ueberblickFern() {
    if (fahrtJetzt) return; // (a trip over the city drives the far city itself)
    const imFlug = document.body.classList.contains('anflug') || document.body.classList.contains('gelandet') || wz.spiel.imSpiel;
    if (imFlug) { ueberFern = false; return; } // (the approach and the title drive the earth themselves)
    const ueber = wz.ueber, erde = wz.erde, stadt = wz.stadt;
    const drin = wz.ansicht === 'schraeg' && !kamera.fahrt.laeuft;
    document.body.classList.toggle('weitoben', drin && ueber.abstand > 450); // (speech bubbles only near the ground: rahmen.css)
    if (drin && ueber.abstand > UEBER.fern) holeErde();
    if (drin && ueber.abstand > UEBER.fern && erde) {
      const k = { weite: ueber.abstand, richtung: ueber.kurs, neigung: Math.min(ueber.neigung, ueberNeigungBis(ueber.abstand)) }; // (far up the tilt eases off: the planet stays round Hannover)
      wz.flugWeite = ueber.abstand; wz.flugJetzt = flugZustand(k, ueber.ziel, fovRig(kamera.aspekt()), kamera.aspekt()); landen(wz.flugWeite, UEBER_WOLKEN);
      if (!ueberFern) { ueberFern = true; erde.an(true); document.body.classList.add('fernblick'); $('quellenEox').hidden = false; if (erde.schnee && wz.akt === 0) $('quellenSchnee').hidden = false; }
      if (wz.akt === 0) erde.grau?.(Math.max(0, Math.min(1, (6000 - wz.flugWeite) / 3000)));
    } else if (ueberFern) {
      landen(UEBER.min); wz.flugJetzt = null; wz.ankunftJetzt = null; erde?.an(false); ueberFern = false; document.body.classList.remove('fernblick');
      $('quellenEox').hidden = true; $('quellenSchnee').hidden = true; schleier.visible = false; kamera.kameraW.layers.mask = 1; document.body.classList.remove('unterwolken'); wz.himmelSetze();
    }
    const fernStadt = drin && !ueberFern && ueber.abstand > UEBER.stadt; // (out over the city: the far city round the quarter)
    if (stadt && stadt.fern !== fernStadt) { stadt.fern = fernStadt; wz.weitSicht = fernStadt; if (fernStadt) stadt.fernLaden(); else stadt.sichtweite = null; }
    if (stadt && fernStadt) stadt.sichtweite = Math.max(5200, ueber.abstand * 2.2); // (higher up the haze lies farther: the whole city from above)
  }
  // the cloud deck: a veil over the whole picture (both layers), drawn last
  const schleier = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, opacity: 0 }));
  schleier.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4(transformed, 1.0); gl_Position = vec4(position.xy, 0.0, 1.0);'); };
  schleier.frustumCulled = false; schleier.renderOrder = 2000; schleier.visible = false; schleier.layers.enable(1);
  scene.add(schleier);

  return {
    schleier, landen, viertelZeigen, holeErde, ueberblickFern, kamerafahrt, kamerafahrtTakt, kamerafahrtLoslassen,
    get ueberFern() { return ueberFern; },
  };
}
