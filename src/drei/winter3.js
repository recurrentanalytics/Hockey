// Der Winter der Geschichte in der Welt (docs/rpg/SCHEMA.md, Orte und Entdeckungen): Schneewehen, in die man springen
// kann, zugeschneite Dinge (Bücherschrank, Bank), ein Schneewall für Schneebälle, die Fußspuren des Kindes, die der
// frische Schnee wieder zudeckt, und das Tauen: wo der Puck den Schnee schmelzen lässt, kommt der Platz darunter
// hervor, in Pixeln, mit seinen Linien (der Pixelboden der Welt, nur dort gezeigt). Formen und Licht, keine neuen Bilder.
import { schneeMaterial } from './puck3.js';

/** A snowy shape for a discovery: { form: wehe | schrank | bank | wall, groesse }, at local metres `ort`, turned `drehung` rad. */
export function schneeForm(THREE, { form, groesse = 2 }, ort, drehung = 0) {
  const gruppe = new THREE.Group(); gruppe.position.set(ort[0], ort[1], 0); gruppe.rotation.z = drehung;
  const huegel = (r, hoch, sx = 1, sy = 1) => {
    const g = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI / 2); g.scale(sx, sy, hoch / r);
    return new THREE.Mesh(g, schneeMaterial(THREE, g));
  };
  const kiste = (w, t, h, farbe) => { const g = new THREE.BoxGeometry(w, t, h); g.translate(0, 0, h / 2); return new THREE.Mesh(g, farbe ? new THREE.MeshBasicMaterial({ color: farbe }) : schneeMaterial(THREE, g)); };
  if (form === 'wehe') gruppe.add(huegel(groesse / 2, groesse * 0.26, 1, 0.7));
  else if (form === 'wall') gruppe.add(huegel(groesse / 2, 0.75, 1, 0.28));
  else if (form === 'schrank') {
    const k = kiste(0.95, 0.42, 1.75, 0x5a4a3c); gruppe.add(k);
    const tuer = kiste(0.8, 0.02, 1.4, 0x9cb8c8); tuer.position.set(0, -0.22, 0.18); gruppe.add(tuer);
    const kappe = huegel(0.6, 0.28, 1, 0.55); kappe.position.z = 1.75; gruppe.add(kappe);
    const fuss = huegel(0.8, 0.35, 1, 0.8); gruppe.add(fuss);
  } else if (form === 'bank') {
    const lehne = kiste(groesse, 0.06, 0.85, 0x6b4f37); lehne.position.y = 0.2; gruppe.add(lehne);
    const schnee = huegel(groesse / 2 + 0.1, 0.55, 1, 0.32); gruppe.add(schnee);
  }
  return gruppe;
}

/** The child's footprints: a ring of `anzahl` prints that fade (`zudecken`: seconds until fresh snow has covered one). */
export function fussSpuren(THREE, { anzahl = 90 } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.06, -0.1, 0, 0.06, -0.1, 0, 0.06, 0.1, 0, -0.06, 0.1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const ort = new THREE.InstancedBufferAttribute(new Float32Array(anzahl * 4), 4); ort.setUsage(THREE.DynamicDrawUsage); // x, y, angle, age
  g.setAttribute('ort', ort); g.instanceCount = anzahl;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { u_zeit: { value: 0 }, u_dauer: { value: 40 } },
    vertexShader: `attribute vec4 ort; uniform float u_zeit; uniform float u_dauer; varying float v_a;
      void main() { float c = cos(ort.z), s = sin(ort.z); vec2 p = vec2(c * position.x - s * position.y, s * position.x + c * position.y) + ort.xy;
        v_a = ort.w < 0.0 ? 0.0 : clamp(1.0 - (u_zeit - ort.w) / u_dauer, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.03, 1.0); }`,
    fragmentShader: `varying float v_a; void main() { if (v_a <= 0.0) discard; gl_FragColor = vec4(0.62, 0.68, 0.78, 0.55 * v_a); }`,
  });
  for (let i = 0; i < anzahl; i++) ort.array[i * 4 + 3] = -1;
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 2;
  let n = 0, zuletzt = null, links = false, zeit = 0;
  return {
    mesh,
    /** Each frame: where the child is (local metres), whether it walks; how fast fresh snow covers the prints (s). */
    takt(dt, wo, geht, zudecken = 40) {
      zeit += dt; material.uniforms.u_zeit.value = zeit; material.uniforms.u_dauer.value = zudecken;
      if (!geht || !wo) return;
      if (!zuletzt) { zuletzt = wo; return; }
      const dx = wo[0] - zuletzt[0], dy = wo[1] - zuletzt[1], d = Math.hypot(dx, dy);
      if (d < 0.42) return;
      const w = Math.atan2(dy, dx), seite = (links ? 1 : -1) * 0.1; links = !links;
      ort.array.set([wo[0] - Math.sin(w) * seite, wo[1] + Math.cos(w) * seite, w - Math.PI / 2, zeit], (n % anzahl) * 4); n++;
      ort.needsUpdate = true; zuletzt = wo;
    },
  };
}

/**
 * Where the snow has melted: the world's pixel ground (pixelboden3: the court with its lines) shown only in these
 * circles, with a pixel edge. `boden`: that mesh. Returns { mesh, setze([{ mitte, radius }]) }; a circle may grow.
 */
export function tauKreise(THREE, boden, { max = 4 } = {}) {
  const u = { u_kreise: { value: Array.from({ length: max }, () => new THREE.Vector3(0, 0, 0)) } };
  const material = new THREE.MeshBasicMaterial({ map: boden.material.map, depthWrite: false, transparent: false });
  material.onBeforeCompile = (sh) => {
    sh.uniforms.u_kreise = u.u_kreise;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 v_lokal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nv_lokal = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 v_lokal; uniform vec3 u_kreise[${max}];`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec2 q = floor(v_lokal * 4.0) / 4.0; // the edge in quarter metres: pixel steps, not a soft circle
        float rand = fract(sin(dot(floor(v_lokal * 4.0), vec2(12.9898, 78.233))) * 43758.5453) * 0.6;
        bool drin = false;
        for (int i = 0; i < ${max}; i++) { vec3 k = u_kreise[i]; if (k.z > 0.0 && length(q - k.xy) < k.z - rand) drin = true; }
        if (!drin) discard;`);
  };
  const mesh = new THREE.Mesh(boden.geometry, material);
  mesh.position.copy(boden.position); mesh.position.z += 0.02; mesh.renderOrder = 1;
  return {
    mesh,
    setze(kreise) { u.u_kreise.value.forEach((v, i) => { const k = kreise[i]; v.set(k?.mitte[0] ?? 0, k?.mitte[1] ?? 0, k?.radius ?? 0); }); },
  };
}
