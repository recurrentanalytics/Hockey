// Der rote Puck unter dem Schnee (docs/bibel/STORY.md, Prolog): mitten auf dem verschneiten Platz, unter einem kleinen
// Schneehügel, pocht ein roter Puck wie ein kleines Herz. Sein Schein ist schon aus der Höhe des Anflugs zu sehen. Das
// Kind gräbt ihn aus (der Hügel schrumpft Schaufel für Schaufel), er liegt frei, es hebt ihn auf und trägt ihn: dann
// leuchtet er in seiner Hand. Alles in der Gruppe `welt` (Meter Ost, Nord, Hoch). Keine Bilder: Formen und Licht.

/** The beat: two quick pulses, then a rest (like a heart), 0 … 1, at second t. */
export function herzschlag(t, takt = 1.15) {
  const p = (t % takt) / takt;
  const schlag = (m, b) => Math.exp(-(((p - m) / b) ** 2));
  return Math.min(1, schlag(0.08, 0.05) + 0.7 * schlag(0.26, 0.05));
}

/** A white form, shaded by its own normals (no lights in this world: the colour grade is the light). */
export function schneeMaterial(THREE, geometrie, { farbe = [0.94, 0.95, 0.97], schatten = [0.78, 0.82, 0.9] } = {}) {
  const n = geometrie.attributes.normal, farben = new Float32Array(n.count * 3), licht = [0.35, -0.45, 0.82];
  const l = Math.hypot(...licht);
  for (let i = 0; i < n.count; i++) {
    const d = Math.max(0, (n.getX(i) * licht[0] + n.getY(i) * licht[1] + n.getZ(i) * licht[2]) / l), w = 0.35 + 0.65 * d;
    for (let k = 0; k < 3; k++) farben[i * 3 + k] = schatten[k] + (farbe[k] - schatten[k]) * w;
  }
  geometrie.setAttribute('color', new THREE.BufferAttribute(farben, 3));
  return new THREE.MeshBasicMaterial({ vertexColors: true });
}

/** The puck, its snow and its glow, at `ort` (local metres). Returns { gruppe, takt(s, abstand, traeger), stufe(x), frei(), tragen(ja), puls() }. */
export function startePuck3({ THREE, ort = [0, 0] }) {
  const gruppe = new THREE.Group(); gruppe.position.set(ort[0], ort[1], 0);
  // the snow mound: a flattened half sphere; it shrinks as the child digs
  const huegelForm = new THREE.SphereGeometry(0.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); huegelForm.rotateX(Math.PI / 2);
  const huegel = new THREE.Mesh(huegelForm, schneeMaterial(THREE, huegelForm)); huegel.scale.set(1, 1, 0.42); gruppe.add(huegel);
  // the puck: a dark red disc with a bright rim, lying flat (seen from above in the iso view)
  const puck = new THREE.Group();
  // (both in the transparent pass, drawn after the glow: the glow lies round and under the puck, never over it)
  const kern = new THREE.MeshBasicMaterial({ color: 0x8e1418, transparent: true }), rand = new THREE.MeshBasicMaterial({ color: 0xff3b36, transparent: true });
  const kante = new THREE.MeshBasicMaterial({ color: 0x4a0a0e, transparent: true });
  const rahmen = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), kante); rahmen.position.z = 0.0; puck.add(rahmen); // a dark rim: the red disc stands out of the red glow
  const scheibe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 20), rand); scheibe.rotation.x = Math.PI / 2; puck.add(scheibe);
  const deckel = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), kern); deckel.position.z = 0.026; puck.add(deckel);
  puck.position.set(0.04, -0.03, 0.03); puck.traverse((m) => { if (m.isMesh) m.renderOrder = 10; }); gruppe.add(puck);
  // the glow: a soft red disc on the snow, and a halo that stands up towards the camera
  const leinwand = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = leinwand.getContext('2d');
  const verlauf = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  verlauf.addColorStop(0, 'rgba(255,110,100,0.7)'); verlauf.addColorStop(0.25, 'rgba(240,50,55,0.5)'); verlauf.addColorStop(1, 'rgba(220,20,30,0)');
  g.fillStyle = verlauf; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(leinwand);
  const scheinMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }); // (not additive: on white snow that would add nothing)
  const schein = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), scheinMat); schein.position.z = 0.02; schein.renderOrder = 6; gruppe.add(schein);
  const hof = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  hof.position.z = 0.1; hof.renderOrder = 7; gruppe.add(hof);
  // the ring of the strong beat: it runs out over the snow
  // the pillar of light: seen from far away (the flight over the city), a thin red column over the snow that beats
  const saeulenBild = Object.assign(document.createElement('canvas'), { width: 32, height: 256 }), sg = saeulenBild.getContext('2d');
  const sv = sg.createLinearGradient(0, 256, 0, 0); sv.addColorStop(0, 'rgba(255,70,60,0.95)'); sv.addColorStop(0.35, 'rgba(255,60,55,0.45)'); sv.addColorStop(1, 'rgba(255,60,55,0)');
  sg.fillStyle = sv; for (let x = 0; x < 32; x++) { sg.globalAlpha = Math.max(0, 1 - Math.abs(x - 15.5) / 16) ** 1.5; sg.fillRect(x, 0, 1, 256); }
  const saeule = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(saeulenBild), transparent: true, depthWrite: false }));
  saeule.center.set(0.5, 0); saeule.renderOrder = 8; gruppe.add(saeule);
  const ringForm = new THREE.RingGeometry(0.92, 1, 48), ringMat = new THREE.MeshBasicMaterial({ color: 0xff4a40, transparent: true, depthWrite: false, opacity: 0 });
  const ring = new THREE.Mesh(ringForm, ringMat); ring.position.z = 0.04; ring.renderOrder = 6; gruppe.add(ring);
  // the light the child carries: a warm pool on the ground round the child's feet, soft; it shows most at dusk (`nacht`), a little by day
  const poolBild = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), pg = poolBild.getContext('2d');
  const pv = pg.createRadialGradient(64, 64, 0, 64, 64, 64);
  pv.addColorStop(0, 'rgba(255,170,60,0.95)'); pv.addColorStop(0.35, 'rgba(255,150,45,0.55)'); pv.addColorStop(0.7, 'rgba(240,125,30,0.18)'); pv.addColorStop(1, 'rgba(230,110,20,0)');
  pg.fillStyle = pv; pg.fillRect(0, 0, 128, 128);
  const poolMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(poolBild), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, toneMapped: false });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poolMat); pool.renderOrder = 5; pool.visible = false; gruppe.add(pool);
  let traegerLichtAn = false, nachtWert = 0, poolSeit = 0;
  let gegraben = 0, liegtFrei = false, getragen = false, pulsSeit = 99, weitGlatt = 0;
  const basis = new THREE.Vector3(ort[0], ort[1], 0);
  return {
    gruppe,
    /** How far it is dug out: 0 buried … 1 free. */
    stufe(x) { gegraben = Math.min(1, Math.max(0, x)); huegel.scale.set(1 - 0.55 * gegraben, 1 - 0.55 * gegraben, 0.42 * (1 - gegraben * 0.92)); huegel.visible = gegraben < 1; },
    get gegraben() { return gegraben; },
    frei() { this.stufe(1); liegtFrei = true; },
    get liegtFrei() { return liegtFrei; },
    /** Carried by the child (or put down again where it lay). */
    tragen(ja) { getragen = ja; if (ja) { liegtFrei = true; huegel.visible = false; } else gruppe.position.copy(basis); },
    get getragen() { return getragen; },
    /** The child's light while it carries the puck: on/off (the story switches it with the carrying; default off). A warm pool at the child's feet, radius `radius` m. */
    traegerLicht(ja, radius = 3.4) { traegerLichtAn = !!ja; pool.scale.set(radius * 2, radius * 2, 1); },
    get traegerLichtAn() { return traegerLichtAn; },
    /** How dark it is (0 day … 1 dusk; the story passes `stadt.daemmerung`'s value): the pool grows from faint to clear. */
    nacht(w) { nachtWert = Math.min(1, Math.max(0, Number.isFinite(w) ? w : 0)); },
    puls() { pulsSeit = 0; },
    /**
     * Each frame: the beat (s: seconds), how far the camera is (the glow grows with it, so it is seen from high up),
     * and where the child holds it while carried ({ ort: [x, y], rechts }).
     */
    takt(s, abstand = 20, traeger = null, dt = 1 / 60) {
      pulsSeit += dt;
      // (the glow grows with the camera's distance so the heart is seen from the flight, but gently (a 20th of it) and eased:
      // one frame with a wild distance, as in the change of view, used to flood the whole picture pink)
      const ziel = Math.max(1, Math.min(60, abstand / 20));
      weitGlatt = weitGlatt ? weitGlatt + (ziel - weitGlatt) * Math.min(1, dt * 4) : ziel;
      const schlag = herzschlag(s), weit = weitGlatt, stark = Math.max(0, 1 - pulsSeit / 1.2);
      const nah = 1 - Math.min(1, Math.max(0, (abstand - 30) / 90)); // 1 near (the child's views), 0 from afar: near, the glow is a soft halo, not a patch
      if (getragen && traeger) { gruppe.position.set(traeger.ort[0] + (traeger.rechts ? 0.32 : -0.32), traeger.ort[1] - 0.05, 0.62); puck.rotation.x = -0.9; }
      else puck.rotation.x = 0;
      const klein = getragen ? 0.45 : liegtFrei ? 0.8 : 1;
      schein.visible = !getragen; schein.scale.setScalar(((1.6 + 1.4 * schlag) * weit + 4 * stark) * klein); scheinMat.opacity = (0.55 + 0.45 * schlag) * (1 - 0.45 * nah);
      hof.scale.setScalar(((0.6 + 0.9 * schlag) * weit * klein) + 1.5 * stark); hof.material.opacity = (0.35 + 0.5 * schlag + 0.3 * stark) * (1 - 0.5 * nah);
      puck.scale.setScalar(getragen ? 1.2 : liegtFrei ? 1.6 : 1); // (a little larger than life while it lies free: the child's camera sits 4 to 7 m away)
      kern.color.setRGB(0.55 + 0.45 * schlag, 0.08 + 0.1 * schlag, 0.1);
      const r = pulsSeit < 2.2 ? pulsSeit / 2.2 : 1;
      ring.visible = r < 1; ring.scale.setScalar(0.5 + r * 11); ringMat.opacity = (1 - r) * 0.85;
      puck.visible = gegraben > 0.35 || getragen;
      poolSeit += dt;
      pool.visible = getragen && traegerLichtAn && !!traeger;
      if (pool.visible) { // (under the child, not under the puck: the puck hangs at the child's side, 0.62 m up)
        pool.position.set(traeger.rechts ? -0.32 : 0.32, 0.05, 0.03 - 0.62);
        poolMat.opacity = (0.18 + 0.75 * nachtWert) * (0.92 + 0.08 * Math.sin(poolSeit * 2.1 + 0.5 * schlag));
      }
      // the pillar: only while it lies buried and the eye is far (it would hide the court up close)
      const fern = Math.max(0, Math.min(1, (abstand - 40) / 120));
      saeule.visible = !getragen && !liegtFrei && fern > 0.01;
      if (saeule.visible) { saeule.scale.set(Math.max(1.5, abstand * 0.012), Math.min(260, abstand * 0.28), 1); saeule.material.opacity = fern * (0.45 + 0.5 * schlag); }
    },
  };
}
