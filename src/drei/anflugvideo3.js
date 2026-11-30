// Das Video des Anflugs in der Three.js-Probe (welt-three.html): gezeichnet als Hintergrund der Szene, durch dieselbe
// Jahreszeit wie die Erde gefärbt (jahreszeit.js), und darüber der Schnee von heute (schnee3.js, Schicht 1). Solange das
// Video alles deckt, zeichnet die Kamera nur diese Schicht; kurz vor dem Übergang die ganze Welt, und das Video blendet
// über ihr aus. Was gespielt wird und wann, rechnet src/welt/anflugvideo.js.
import { ANFLUG_VIDEO, deckung, zeichnetMit } from '../welt/anflugvideo.js';
import { JAHRESZEIT_GLSL } from '../welt/jahreszeit.js';

const VS = `
uniform vec4 u_ausschnitt; // which part of the video fills the screen (object-fit: cover): offset, size in uv
varying vec2 v_uv;
void main() { v_uv = u_ausschnitt.xy + uv * u_ausschnitt.zw; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FS = `${JAHRESZEIT_GLSL}
uniform sampler2D u_video;
uniform float u_deckung;
varying vec2 v_uv;
void main() { gl_FragColor = vec4(jahreszeit(texture2D(u_video, v_uv).rgb), u_deckung); }`;

/**
 * Der Bildwinkel der Live-Kamera (Grad, über die längere Seite wie das Rig zählt), damit sie genau das zeigt, was das
 * Video (Seitenverhältnis `video`, aufgenommen mit `fov` Grad senkrecht) auf einem Bildschirm (`schirm`) zeigt.
 */
export function videoFov(video, schirm, fov = 50) {
  const t = Math.tan(((fov / 2) * Math.PI) / 180);
  const senkrecht = schirm > video ? 2 * Math.atan((t * video) / schirm) : 2 * Math.atan(t); // (radians)
  const quer = 2 * Math.atan(Math.tan(senkrecht / 2) * schirm);
  return ((schirm >= 1 ? quer : senkrecht) * 180) / Math.PI;
}

/** Welcher Teil eines Videos (Seitenverhältnis `video`) einen Bildschirm (`schirm`) ganz füllt: [x, y, breite, höhe] in uv. */
export function ausschnitt(video, schirm) {
  // (a screen wider than the video shows its full width and cuts top and bottom: the live camera then takes the
  // video's horizontal field of view, videoFov, so what is drawn over the video lies right on it)
  if (schirm > video) { const h = video / schirm; return [0, (1 - h) / 2, 1, h]; } // the screen is wider: cut top and bottom
  const b = schirm / video; return [(1 - b) / 2, 0, b, 1];
}

/**
 * Das Video schon beim Start der Seite laden, während die Welt sich aufbaut (auf dem Telefon über 10 s): erst mit dem
 * Anflug begonnen, war es in den 2,5 s Wartezeit nicht abspielbereit, und alles flog live (Messung am 29.11.2026).
 * Das Element nährt nur das Bild: in der Seite (sonst hören manche Browser auf zu entpacken), aber unsichtbar.
 */
export function ladeAnflugVideo(url) {
  const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous', src: url });
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' });
  document.body.appendChild(v);
  v.load();
  return v;
}

/**
 * Das Video abspielen, wenn es rechtzeitig da ist. `flug`: starteAnflug (setze, laufe, fertig); `szene`: wo der
 * Hintergrund hinkommt; `jahreszeitU`: die Uniform der Erde (erde3.js); `jedesBild(fn)`: fn vor jedem Bild.
 * Gibt { bereit (Promise: läuft es?), get verdeckt, get t }.
 */
export function spieleAnflugVideo3({ THREE, renderer = null, url, video = null, flug, szene, jahreszeitU, grauU = { value: 0 }, jedesBild, beiErgebnis = () => {}, regeln = ANFLUG_VIDEO }) {
  const v = video ?? ladeAnflugVideo(url); // (loaded since the page started, ladeAnflugVideo)
  // ?videodom (for measuring): the video as a page element over the world, without copying every frame into the 3D
  // scene, and so without season and snow; to find out whether that copy is what stutters on a phone
  const dom = new URLSearchParams(globalThis.location?.search ?? '').has('videodom');
  const textur = new THREE.VideoTexture(v); textur.colorSpace = THREE.NoColorSpace;
  const u = { u_video: { value: textur }, u_deckung: { value: 1 }, u_ausschnitt: { value: new THREE.Vector4(0, 0, 1, 1) }, u_jahreszeit: jahreszeitU, u_grau: grauU };
  const bild = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false }));
  bild.frustumCulled = false; bild.renderOrder = 1000; bild.layers.set(1); // over the world while it fades, under the snow
  let an = false, vorbei = false, t = 0;
  // its shader and its first frame made ready now, under the loading screen: on the phone the video's first frame in
  // the scene took 261 ms (compiling, and the first upload of a whole frame)
  const vorbereiten = () => { try { renderer.compile(bild, new THREE.Camera()); if (v.readyState >= 2) { textur.needsUpdate = true; renderer.initTexture(textur); } } catch (e) { console.error(e); } };
  // and warmed up: played a moment, paused, back to the start, still under the loading screen. On the phone the
  // video's start was a task of 439 ms outside our own code (Stand 120): the guess is the decoder starting up.
  // ?videokalt leaves it out, to compare. `warm` resolves when done, or after 2 s.
  const kalt = new URLSearchParams(globalThis.location?.search ?? '').has('videokalt');
  const aufwaermen = async () => {
    if (kalt || v.error) return;
    if (v.readyState < 2) await new Promise((r) => { v.addEventListener('loadeddata', r, { once: true }); v.addEventListener('error', r, { once: true }); });
    await v.play();
    await new Promise((r) => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => r()) : setTimeout(r, 100)));
    v.pause();
    if (v.currentTime > 0) { const gesprungen = new Promise((r) => v.addEventListener('seeked', r, { once: true })); v.currentTime = 0; await gesprungen; }
  };
  const warm = Promise.race([aufwaermen().catch(() => {}), new Promise((r) => setTimeout(r, 2000))]).then(() => { if (renderer && !dom) vorbereiten(); });
  const weg = () => {
    if (vorbei) return; vorbei = true;
    szene.remove(bild); bild.material.dispose(); textur.dispose();
    v.pause(); v.removeAttribute('src'); v.load(); v.remove(); document.body.classList.remove('video');
  };
  const bereit = new Promise((fertig) => {
    // what became of it goes into the measurement report (welt3.zaehler.video)
    const aufgeben = (warum) => { if (!an && !vorbei) { beiErgebnis(`${warum} (geladen ${v.buffered.length ? v.buffered.end(0).toFixed(1) : 0} s)`); weg(); fertig(false); } };
    const uhr = setTimeout(() => aufgeben('nicht rechtzeitig'), regeln.warten * 1000);
    if (v.error) { clearTimeout(uhr); aufgeben('Fehler'); }
    v.addEventListener('error', () => { clearTimeout(uhr); aufgeben('Fehler'); });
    const los = async () => {
      if (an || vorbei) return;
      clearTimeout(uhr);
      await warm;
      try { await v.play(); } catch { aufgeben('Abspielen verweigert'); return; }
      an = true; document.body.classList.add('video'); beiErgebnis(dom ? 'lief (als Seitenelement)' : 'lief'); fertig(true);
      if (dom) Object.assign(v.style, { left: '0', top: '0', width: '100%', height: '100%', objectFit: 'cover', opacity: '1', zIndex: '2', background: '#000' });
      else szene.add(bild);
    };
    if (v.readyState >= 4) los(); else v.addEventListener('canplaythrough', los, { once: true }); // (it may be ready already: loaded since the page started)
  });
  // the time of the frame the picture shows (requestVideoFrameCallback), not the player's clock, which runs ahead of it:
  // the camera of the live world (the snow over the video, then the city) must stand where that frame was taken, or
  // the two lie beside each other while the flight falls fast (30.11.: „die Globusse verschoben“)
  let bildZeit = null;
  const naechstesBild = (_, meta) => { bildZeit = meta.mediaTime; if (!vorbei) v.requestVideoFrameCallback(naechstesBild); };
  if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(naechstesBild);
  jedesBild(() => {
    if (!an || vorbei) return;
    if (flug.fertig) { weg(); return; } // skipped: straight to the title
    t = bildZeit ?? v.currentTime;
    if (t >= regeln.bis || v.ended) { weg(); flug.laufe(regeln.bis); return; } // the rest of the way live, on the approach's own clock
    flug.setze(t);
    if (dom) { v.style.opacity = String(deckung(t, regeln)); return; }
    u.u_deckung.value = deckung(t, regeln);
    if (v.videoWidth) u.u_ausschnitt.value.set(...ausschnitt(v.videoWidth / v.videoHeight, innerWidth / Math.max(1, innerHeight)));
  });
  return { bereit, warm, get verdeckt() { return an && !vorbei && !zeichnetMit(t, regeln); }, get t() { return t; }, get laeuft() { return an && !vorbei; }, dom,
    /** The video's width by height (once known): the live camera takes its field of view while it plays (welt3.js). */
    get seiten() { return v.videoWidth ? v.videoWidth / v.videoHeight : null; } };
}
