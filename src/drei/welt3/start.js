// Start menu, approach and title of the Three.js world (part of src/drei/welt3.js; shared state in ./zustand.js).
// The approach (src/welt/anflug.js, erde3.js), as in the world: from the whole planet down onto the Boni, told in the
// words of the intro, ending over the court; then the title with „Losfahren“ and „Gleich ein Spiel“. Seen before:
// straight to the title (the menu or ?anflug=1 shows it again); ?sicht=…, ?anpfiff or ?ohneanflug open without it. The story
// starts at its own menu (30.11.), with the grey city from far above behind it (TITELBILD).
import { starteAnflug } from '../../welt/anflug.js';
import { ANFLUG_VIDEO, videoFuer, sparsam } from '../../welt/anflugvideo.js';
import { spieleAnflugVideo3, ladeAnflugVideo, videoFov } from '../anflugvideo3.js';
import { starteErde3, flugZustand } from '../erde3.js';
import { settings } from '../../settings.js';
import ORT from '../../../locations/boni/ort.js';
import { fovRig } from './kamera.js';
import { rad } from './zustand.js';

/**
 * The start menu's picture (30.11.): the grey city from far above, the heart beating small and red at the Boni in the
 * middle, the camera going round it slowly; it gives nothing away of the story. Only while the menu stands.
 * (sicht: how far the city is drawn there, m: the menu stays light, and so the pad quick) (versatz: m right of and
 * beyond the Boni the eye aims at)
 */
export const TITELBILD = { weite: 1700, neigung: 52, richtung: 200, grad_je_s: 1.2, versatz: [380, 380], sicht: 2400 };

/** The menu camera's state `s` seconds after it began going round (TITELBILD), for the approach's camera (flug setze). */
export function titelKamera(s) {
  const r = (TITELBILD.richtung + s * TITELBILD.grad_je_s) % 360, b = rad(r);
  // the eye looks at a point beside the Boni, so the heart beats below and right of the logo, not behind it
  const vor = [Math.sin(b), Math.cos(b)], rechts = [Math.cos(b), -Math.sin(b)], [ra, va] = TITELBILD.versatz;
  return { ziel: [-rechts[0] * ra + vor[0] * va, -rechts[1] * ra + vor[1] * va, 0], weite: TITELBILD.weite, neigung: TITELBILD.neigung, richtung: r, stadt: true, t: 999 };
}

/** The title's buttons that show, in order; moves the focus `d` steps among them (round), gives the focused one. */
export const titelSchritt = (d = 0) => {
  const knoepfe = [...document.querySelectorAll('#landung button')].filter((b) => !b.hidden && b.getClientRects().length);
  if (!knoepfe.length) return null;
  const i = knoepfe.indexOf(document.activeElement), j = i < 0 ? 0 : (i + d + knoepfe.length) % knoepfe.length;
  if (knoepfe[j] !== document.activeElement) knoepfe[j].focus({ preventScroll: true });
  return knoepfe[j];
};

/**
 * The video of the approach starts loading at once, while the world builds itself (anflugvideo3.js, ladeAnflugVideo).
 * Returns { anflugGesehen, art, vorab (the loading video or null), stand (for the report) }.
 */
export function anflugVideoVorab({ Q, ASSETS }) {
  const anflugGesehen = (() => { try { return localStorage.getItem('boni.anflug') === 'gesehen'; } catch { return false; } })();
  const videoGewollt = !Q.has('sicht') && !Q.has('blatt') && !Q.has('messung') && !Q.has('anpfiff') && !Q.has('ohneanflug') && Q.get('anflug') !== '0' && (!anflugGesehen || Q.get('anflug') === '1') && Q.get('video') !== '0' && !Q.has('roh');
  const videoSparen = sparsam(navigator.connection), art = videoGewollt ? videoFuer({ breite: innerWidth, hoehe: innerHeight, dpr: devicePixelRatio || 1, sparen: videoSparen }) : null;
  const vorab = art ? ladeAnflugVideo(new URL(ANFLUG_VIDEO.dateien[art], ASSETS).href) : null;
  const stand = !videoGewollt ? 'nicht gewollt' : videoSparen ? 'Daten sparen' : art ? `lädt (${art})` : 'keine Fassung';
  return { anflugGesehen, art, vorab, stand };
}

/**
 * Sets up the approach, the title and the start menu (wz.flug, wz.mitFlug, wz.vomTitel; the earth in wz.erde) and waits
 * for what must be ready under the loading screen. Returns { menueWorte() }: the start menu's words once the story
 * is there.
 */
export async function starteStart(wz) {
  const { THREE, Q, scene, welt, renderer, E0, N0, ASSETS, melde, kamera, fern, video } = wz;
  const $ = (id) => document.getElementById(id);
  /**
   * The approach's field of view (rig degrees): while the video plays, the video's own on this screen (videoFov: else the
   * snow drawn over it lies beside its earth on screens wider than the video); after it, back to the usual over 3 s.
   */
  let videoSeiten = null;
  const fovFlug = (t = 99) => {
    const a = kamera.aspekt(), normal = fovRig(a);
    if (wz.anflugVideo?.seiten) videoSeiten = wz.anflugVideo.seiten;
    if (!videoSeiten) return normal;
    const v = rad(videoFov(videoSeiten, a)), k = Math.max(0, Math.min(1, (t - ANFLUG_VIDEO.bis) / 3)), m = k * k * (3 - 2 * k);
    return v + (normal - v) * m;
  };
  const mitFlug = (wz.mitFlug = !Q.has('sicht') && !Q.has('blatt') && !Q.has('messung') && !Q.has('anpfiff') && !Q.has('ohneanflug') && Q.get('anflug') !== '0');
  let menueZuerst = false, nachIntro = null, startNeu = null, losWeiter = null, stummGelandet = false;
  let flugSetze = null, titelKreis = null; // (titelKreis: since when the menu's camera goes round, or null)
  wz.vorBild.push(() => {
    if (titelKreis == null || !flugSetze || !document.body.classList.contains('gelandet')) return;
    flugSetze(titelKamera((performance.now() - titelKreis) / 1000));
    if (wz.stadt) wz.stadt.sichtweite = TITELBILD.sicht;
  }); // (the story's start menu, below)
  let losGegangen = null; wz.vomTitel = mitFlug ? new Promise((ok) => { losGegangen = ok; }) : Promise.resolve(); // (the story waits for „Losfahren“)
  if (mitFlug) {
    document.body.classList.add('anflug');
    const ecken = Object.values(ORT.geo.ecken_wgs84), mitteGeo = [0, 1].map((i) => ecken.reduce((s, e) => s + e[i], 0) / ecken.length);
    $('quellenEox').hidden = false; // the satellite picture is on screen: its source too
    wz.ladeSchritt('erde'); wz.erde = await starteErde3({ THREE, welt, renderer, ursprung: [E0, N0], ort: mitteGeo, assets: ASSETS, fehler: Number(Q.get('erdefehler')) || undefined }).catch((e) => { console.error(e); melde('Erde nicht geladen: ' + e.message); return null; });
    const erde = wz.erde;
    if (!Q.has('roh')) erde?.jahreszeit(wz.jahrestag); // (the recording keeps the summer picture: the season comes when it plays)
    if (wz.akt === 0 && !Q.has('roh')) erde?.schnee?.an(true); // the story's Germany: grey and snowed in, the rest of the world as it is (ENTSCHEIDUNGEN E1)
    wz.stadt?.fernLaden(); // the far city for the flight over Hannover (fernstadt.py): it loads while the approach comes down from space
    if (erde?.schnee) { $('quellenSchnee').hidden = false; erde.schnee.amBoni(wz.schneeAmBoni); }
    // the quarter's shaders and pictures made ready now, while it still shows: hidden for the flight, it came all at once
    // on landing, in one frame (measured with tools/diag/profil.mjs, CPU slowed 4×: 210–220 ms, texSubImage2D, image
    // decoding and shader compiling)
    {
      // (the pictures one at a time with the planner, in slices: one task of 170 ms at the start before. Not
      // compileAsync: in Three.js 0.170 it threw in its own polling, the promise never came, and the flight stayed black)
      wz.ladeSchritt('shader'); const kam = kamera.stelleKamera(); renderer.compile(scene, kam);
      const texturen = new Set(), sammle = (t) => { if (t?.isTexture) texturen.add(t); };
      scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) { for (const k of ['map', 'alphaMap', 'normalMap']) sammle(m[k]); for (const u of Object.values(m.uniforms ?? {})) sammle(u?.value); } });
      wz.ladeSchritt('hochladen'); const hoch = wz.nebenher.auftrag('hochladen', (function* () { for (const t of texturen) { renderer.initTexture(t); yield; } })());
      await wz.nebenher.leeren({ budget: 12 }); await hoch;
      // and drawn once, still under the loading screen, with nothing left out for being off the picture: so every
      // mesh's geometry goes up to the graphics card now (on the phone the quarter's first frame at landing took 134 ms)
      wz.ladeSchritt('erstesBild');
      const ausgelassen = []; scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; ausgelassen.push(o); } });
      wz.licht.zeichne(scene, kam);
      for (const o of ausgelassen) o.frustumCulled = true;
      // and wiped again: that picture is the court from the drive camera, and it stayed on the canvas until the
      // approach drew its first frame; on a slow device the Boni flashed up between loading screen and video (30.11.)
      { const farbe = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
        renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.setClearColor(farbe, alpha); }
    }
    const flug = (wz.flug = starteAnflug({
      // (over the city, flugweg.js: the camera's target moves; the quarter and the far city show, the letterbox comes)
      setze: flugSetze = (k) => {
        wz.flugWeite = k.stadt ? Math.min(k.weite, 600) : k.weite; wz.flugJetzt = flugZustand(k, k.ziel ?? [0, 0, 0], fovFlug(k.t), kamera.aspekt()); fern.landen(wz.flugWeite);
        const stadt = wz.stadt;
        if (stadt && stadt.fern !== k.stadt) { stadt.fern = k.stadt; wz.weitSicht = k.stadt; stadt.sichtweite = k.stadt ? 5200 : null; wz.erde?.an(!k.stadt); } // (over the city the white ground lies on its own: the satellite earth would draw over it)
        if (wz.akt === 0) wz.erde?.grau(Math.max(0, Math.min(1, (6000 - wz.flugWeite) / 3000))); // (low over Hannover, where the grey cover fades: the picture itself grey)
        document.body.classList.toggle('kino', !!k.stadt);
      },
      untertitel: $('untertitel'), stimmen: new URL('voice/', ASSETS), renderEreignis: { addEventListener: (fn) => wz.vorBild.push(fn) },
      lautstaerke: () => (Q.get('ton') === '0' ? 0 : settings.sound ?? 0.75),
      beiZeile: (g) => { if (g.puls) wz.musik.ereignis('puls'); }, // (the heart under the snow beats in the music)
      amEnde: () => {
        document.body.classList.remove('anflug'); document.body.classList.add('gelandet'); wz.rahmen.frisch();
        if (!stummGelandet) try { localStorage.setItem('boni.anflug', 'gesehen'); } catch { /* private window */ } // (not when the menu only stands at the last picture)
        if (nachIntro) { const n = nachIntro; nachIntro = null; n(); return; } // („Neues Spiel“: after the intro straight into the story)
        if (menueZuerst) titelKreis = performance.now(); // (back at the menu after „Intro ansehen“: its picture from far above again)
        $('los').focus({ preventScroll: true });
      },
    }));
    $('ueberspringen').onclick = () => flug.ueberspringe();
    // off the title: into the remembered view (smoothly, out of the approach's last picture), or straight into a match
    const los = (mitSpiel) => {
      titelKreis = null;
      document.body.classList.remove('gelandet'); $('los').blur(); $('losSpiel').blur();
      const fertig = () => { wz.flugJetzt = null; wz.ankunftJetzt = null; wz.erde?.an(false); wz.weitSicht = false; if (wz.stadt) { wz.stadt.fern = false; wz.stadt.sichtweite = null; } document.body.classList.remove('kino'); $('quellenEox').hidden = true; $('quellenSchnee').hidden = true; wz.licht.roh(0); wz.himmelSetze(); kamera.kameraW.layers.mask = 1; fern.schleier.visible = false; document.body.classList.remove('unterwolken'); wz.rahmen.frisch(); };
      if (mitSpiel && !wz.geschichte) { fertig(); wz.starteSpiel(); return; }
      if (wz.geschichte) { wz.geschichte.vorLos?.(); wz.ansicht = 'iso'; wz.stufe = 8; wz.isoVersatz = [0, 0]; } // the story: the red light leads home (geschichte3.js)
      losGegangen?.();
      const nach = wz.ansicht;
      wz.nachFlug = fertig;
      kamera.fahrt.wechsle({ nach: () => kamera.zustand(nach), amEnde: () => { wz.nachFlug = null; fertig(); }, wohin: nach });
      wz.flugJetzt = null; // (the rig has read it: the change starts from the approach's picture)
      if (wz.nachmittag && !wz.nachmittag.stand.spiele) setTimeout(() => melde('Fahr los! Am Platz wartet jemand auf dich.'), 1500);
    };
    $('los').onclick = () => los(false);
    $('losSpiel').onclick = () => los(true);
    // the intro: from space to above the city as a video (anflugvideo.js), when it is there in time; else all of it
    // live. ?video=0 flies live; the recording (?roh) never plays it; the video plays once (a second intro flies live)
    let videoFrei = !!video.vorab;
    const introStarten = () => {
      titelKreis = null; if (wz.stadt?.fern) wz.stadt.sichtweite = 5200; // (the intro's own distance again: TITELBILD.sicht was the menu's)
      document.body.classList.remove('gelandet'); document.body.classList.add('anflug'); wz.rahmen.frisch();
      if (videoFrei && wz.erde) {
        videoFrei = false;
        flug.setze(0); // held at the start until the video plays or is given up
        wz.ladeSchritt('video'); wz.anflugVideo = spieleAnflugVideo3({ THREE, renderer, video: video.vorab, flug, szene: scene, jahreszeitU: wz.erde.jahreszeitU, grauU: wz.erde.grauU, jedesBild: (fn) => wz.vorBild.push(fn), beiErgebnis: (t) => { wz.videoStand = `${t}, ${video.art}`; } });
        wz.anflugVideo.bereit.then((laeuft) => { if (!laeuft && !flug.fertig) flug.laufe(0); });
      } else flug.laufe(0);
    };
    // the story starts at its menu (30.11.): „Neues Spiel“ shows the intro the first time and then goes straight into the
    // story, „Weiterspielen“ goes on where the save stands, „Intro ansehen“ shows it again and comes back here. The
    // first press there also lets the browser play sound and go full screen. ?anflug=1 plays the intro first, as before.
    menueZuerst = wz.mitGeschichte && Q.get('anflug') !== '1';
    if (menueZuerst) {
      stummGelandet = true; flug.ueberspringe(); stummGelandet = false; // (the intro is not seen yet)
      titelKreis = performance.now(); // (the menu's own picture from far above, TITELBILD)
      $('introKnopf').onclick = () => { nachIntro = null; introStarten(); };
      losWeiter = () => los(false);
      const introGesehen = () => { try { return localStorage.getItem('boni.anflug') === 'gesehen'; } catch { return true; } };
      startNeu = () => { if (introGesehen()) los(false); else { nachIntro = () => los(false); introStarten(); } };
    } else if (video.anflugGesehen && Q.get('anflug') !== '1') flug.ueberspringe();
    else if (video.vorab && wz.erde) introStarten();
  }
  if (wz.anflugVideo?.warm) { wz.ladeSchritt('videowarm'); await wz.anflugVideo.warm; } // (the video warmed up under the loading screen)

  return {
    /** The start menu's words: „Weiterspielen“ once a family is chosen (a story under way), else „Neues Spiel“. */
    menueWorte() {
      if (!(menueZuerst && wz.geschichte)) return;
      const weiter = wz.geschichte.begonnen;
      $('los').textContent = weiter ? 'Weiterspielen ▶' : 'Neues Spiel ▶';
      $('los').onclick = weiter ? losWeiter : startNeu;
      $('neuKnopf').hidden = !weiter; $('neuKnopf').onclick = () => wz.geschichte.vonVorn();
      $('introKnopf').hidden = false; $('losSpiel').hidden = true;
    },
  };
}
