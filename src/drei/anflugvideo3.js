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

/** Welcher Teil eines Videos (Seitenverhältnis `video`) einen Bildschirm (`schirm`) ganz füllt: [x, y, breite, höhe] in uv. */
export function ausschnitt(video, schirm) {
  if (schirm > video) { const h = video / schirm; return [0, (1 - h) / 2, 1, h]; } // the screen is wider: cut top and bottom
  const b = schirm / video; return [(1 - b) / 2, 0, b, 1];
}

/**
 * Das Video abspielen, wenn es rechtzeitig da ist. `flug`: starteAnflug (setze, laufe, fertig); `szene`: wo der
 * Hintergrund hinkommt; `jahreszeitU`: die Uniform der Erde (erde3.js); `jedesBild(fn)`: fn vor jedem Bild.
 * Gibt { bereit (Promise: läuft es?), get verdeckt, get t }.
 */
export function spieleAnflugVideo3({ THREE, url, flug, szene, jahreszeitU, jedesBild, regeln = ANFLUG_VIDEO }) {
  // the element only feeds the picture: kept in the page (else some browsers stop decoding), but out of sight
  const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous', src: url });
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' });
  document.body.appendChild(v);
  const textur = new THREE.VideoTexture(v); textur.colorSpace = THREE.NoColorSpace;
  const u = { u_video: { value: textur }, u_deckung: { value: 1 }, u_ausschnitt: { value: new THREE.Vector4(0, 0, 1, 1) }, u_jahreszeit: jahreszeitU };
  const bild = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false }));
  bild.frustumCulled = false; bild.renderOrder = 1000; bild.layers.set(1); // over the world while it fades, under the snow
  let an = false, vorbei = false, t = 0;
  const weg = () => {
    if (vorbei) return; vorbei = true;
    szene.remove(bild); bild.material.dispose(); textur.dispose();
    v.pause(); v.removeAttribute('src'); v.load(); v.remove(); document.body.classList.remove('video');
  };
  const bereit = new Promise((fertig) => {
    const aufgeben = () => { if (!an && !vorbei) { weg(); fertig(false); } };
    const uhr = setTimeout(aufgeben, regeln.warten * 1000);
    v.addEventListener('error', () => { clearTimeout(uhr); aufgeben(); });
    v.addEventListener('canplaythrough', async () => {
      if (an || vorbei) return;
      clearTimeout(uhr);
      try { await v.play(); } catch { aufgeben(); return; }
      an = true; szene.add(bild); document.body.classList.add('video'); fertig(true);
    }, { once: true });
  });
  jedesBild(() => {
    if (!an || vorbei) return;
    if (flug.fertig) { weg(); return; } // skipped: straight to the title
    t = v.currentTime;
    if (t >= regeln.bis || v.ended) { weg(); flug.laufe(regeln.bis); return; } // the rest of the way live, on the approach's own clock
    flug.setze(t);
    u.u_deckung.value = deckung(t, regeln);
    if (v.videoWidth) u.u_ausschnitt.value.set(...ausschnitt(v.videoWidth / v.videoHeight, innerWidth / Math.max(1, innerHeight)));
  });
  return { bereit, get verdeckt() { return an && !vorbei && !zeichnetMit(t, regeln); }, get t() { return t; }, get laeuft() { return an && !vorbei; } };
}
