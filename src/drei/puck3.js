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
  const kern = new THREE.MeshBasicMaterial({ color: 0x8e1418 }), rand = new THREE.MeshBasicMaterial({ color: 0xff3b36 });
  const scheibe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 20), rand); scheibe.rotation.x = Math.PI / 2; puck.add(scheibe);
  const deckel = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), kern); deckel.position.z = 0.026; puck.add(deckel);
  puck.position.set(0.04, -0.03, 0.03); gruppe.add(puck);
  // the glow: a soft red disc on the snow, and a halo that stands up towards the camera
  const leinwand = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = leinwand.getContext('2d');
  const verlauf = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  verlauf.addColorStop(0, 'rgba(255,80,70,1)'); verlauf.addColorStop(0.25, 'rgba(240,40,45,0.55)'); verlauf.addColorStop(1, 'rgba(220,20,30,0)');
  g.fillStyle = verlauf; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(leinwand);
  const scheinMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }); // (not additive: on white snow that would add nothing)
  const schein = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), scheinMat); schein.position.z = 0.2; schein.renderOrder = 6; gruppe.add(schein);
  const hof = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  hof.position.z = 0.3; hof.renderOrder = 7; gruppe.add(hof);
  // the ring of the strong beat: it runs out over the snow
  // the pillar of light: seen from far away (the flight over the city), a thin red column over the snow that beats
  const saeulenBild = Object.assign(document.createElement('canvas'), { width: 32, height: 256 }), sg = saeulenBild.getContext('2d');
  const sv = sg.createLinearGradient(0, 256, 0, 0); sv.addColorStop(0, 'rgba(255,70,60,0.95)'); sv.addColorStop(0.35, 'rgba(255,60,55,0.45)'); sv.addColorStop(1, 'rgba(255,60,55,0)');
  sg.fillStyle = sv; for (let x = 0; x < 32; x++) { sg.globalAlpha = Math.max(0, 1 - Math.abs(x - 15.5) / 16) ** 1.5; sg.fillRect(x, 0, 1, 256); }
  const saeule = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(saeulenBild), transparent: true, depthWrite: false }));
  saeule.center.set(0.5, 0); saeule.renderOrder = 8; gruppe.add(saeule);
  const ringForm = new THREE.RingGeometry(0.92, 1, 48), ringMat = new THREE.MeshBasicMaterial({ color: 0xff4a40, transparent: true, depthWrite: false, opacity: 0 });
  const ring = new THREE.Mesh(ringForm, ringMat); ring.position.z = 0.04; ring.renderOrder = 6; gruppe.add(ring);
  let gegraben = 0, liegtFrei = false, getragen = false, pulsSeit = 99;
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
    puls() { pulsSeit = 0; },
    /**
     * Each frame: the beat (s: seconds), how far the camera is (the glow grows with it, so it is seen from high up),
     * and where the child holds it while carried ({ ort: [x, y], rechts }).
     */
    takt(s, abstand = 20, traeger = null, dt = 1 / 60) {
      // (`weit` grows with the distance up to 240: far up, at the menu and in the intro, the heart stays a beating red point)
      pulsSeit += dt;
      const schlag = herzschlag(s), weit = Math.max(1, Math.min(240, abstand / 8)), stark = Math.max(0, 1 - pulsSeit / 1.2);
      if (getragen && traeger) { gruppe.position.set(traeger.ort[0] + (traeger.rechts ? 0.32 : -0.32), traeger.ort[1] - 0.05, 0.62); puck.rotation.x = -0.9; }
      else puck.rotation.x = 0;
      const klein = getragen ? 0.45 : liegtFrei ? 0.8 : 1;
      schein.visible = !getragen; schein.scale.setScalar(((1.6 + 1.4 * schlag) * weit + 6 * stark) * klein); scheinMat.opacity = 0.55 + 0.45 * schlag;
      hof.scale.setScalar(((0.6 + 0.9 * schlag) * weit * klein) + 2.5 * stark); hof.material.opacity = 0.35 + 0.5 * schlag + 0.3 * stark;
      kern.color.setRGB(0.55 + 0.45 * schlag, 0.08 + 0.1 * schlag, 0.1);
      const r = pulsSeit < 2.2 ? pulsSeit / 2.2 : 1;
      ring.visible = r < 1; ring.scale.setScalar(0.5 + r * 11); ringMat.opacity = (1 - r) * 0.85;
      puck.visible = gegraben > 0.35 || getragen;
      // the pillar: only while it lies buried and the eye is far (it would hide the court up close)
      const fern = Math.max(0, Math.min(1, (abstand - 40) / 120));
      saeule.visible = !getragen && !liegtFrei && fern > 0.01;
      if (saeule.visible) { saeule.scale.set(Math.max(1.5, abstand * 0.012), Math.min(260, abstand * 0.28), 1); saeule.material.opacity = fern * (0.45 + 0.5 * schlag); }
    },
  };
}
