// Der rote Ball unter dem Schnee (docs/bibel/STORY.md, Akt 0): mitten auf dem weißen, verschneiten Platz, halb
// begraben in einem kleinen Schneehügel, pocht ein roter Ball wie ein kleines Herz. Sein Leuchten ist auch aus der Höhe
// des Anflugs zu sehen: ein Schein im Schnee, der im Doppelschlag pulsiert. Alles in der Gruppe `welt` (Meter Ost,
// Nord, Hoch), mitten auf dem Platz (0, 0).

/** The beat: two quick pulses, then a rest (like a heart), 0 … 1, at second t. */
export function herzschlag(t, takt = 1.15) {
  const p = (t % takt) / takt;
  const schlag = (m, b) => Math.exp(-(((p - m) / b) ** 2));
  return Math.min(1, schlag(0.08, 0.05) + 0.7 * schlag(0.26, 0.05));
}

/** The ball, its snow and its glow. Returns { gruppe, takt(sekunden) }. */
export function starteBall3({ THREE, ort = [0, 0] }) {
  const gruppe = new THREE.Group(); gruppe.position.set(ort[0], ort[1], 0);
  // the snow mound: a flattened half sphere, white, softly lit
  const huegel = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf4f6f8 }));
  huegel.rotation.x = Math.PI / 2; huegel.scale.set(1, 0.28, 1); gruppe.add(huegel);
  // the ball, a little of it showing through the snow
  const rot = new THREE.MeshBasicMaterial({ color: 0xd8262b });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), rot); ball.position.set(0.05, -0.04, 0.12); gruppe.add(ball);
  // the glow: a soft red disc on the snow, and a halo that stands up towards the camera
  const leinwand = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = leinwand.getContext('2d');
  const verlauf = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  verlauf.addColorStop(0, 'rgba(255,80,70,1)'); verlauf.addColorStop(0.25, 'rgba(240,40,45,0.55)'); verlauf.addColorStop(1, 'rgba(220,20,30,0)');
  g.fillStyle = verlauf; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(leinwand);
  const scheinMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }); // (not additive: on white snow that would add nothing)
  const schein = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), scheinMat); schein.position.z = 0.17; schein.renderOrder = 6; gruppe.add(schein);
  const hof = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  hof.position.z = 0.3; hof.renderOrder = 7; gruppe.add(hof);
  return {
    gruppe,
    /** Each frame: the beat. The glow grows with the distance, so it is seen from high up too. */
    takt(sekunden, abstand = 20) {
      const s = herzschlag(sekunden), weit = Math.max(1, Math.min(60, abstand / 8));
      schein.scale.setScalar((1.6 + 1.4 * s) * weit); scheinMat.opacity = 0.55 + 0.45 * s;
      hof.scale.setScalar((0.6 + 0.9 * s) * weit); hof.material.opacity = 0.35 + 0.5 * s;
      rot.color.setRGB(0.75 + 0.25 * s, 0.12 + 0.1 * s, 0.14);
    },
  };
}
