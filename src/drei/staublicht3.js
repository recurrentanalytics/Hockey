// Das Staublicht des Fluchs (Look fluch, Prolog Welle 2a/3): eine fahle Sonne tief hinter dem Dunst, schräge weiche Lichtstrahlen
// durch die Staubschleier und Staubschwaden, die langsam wie Rauch auf Bodenhöhe durch die Straßen ziehen. Billig gebaut:
// wenige Bildtafeln (THREE.Sprite) mit selbst gemalten weichen Verläufen, keine Volumen, kein Nachbearbeiten. Keine Flammen,
// kein Orange, nichts Glühendes am Horizont: das rote Herz bleibt das einzige Warme. Dämmerung: der Staub schluckt das Licht,
// Sonne, Strahlen und Schwaden werden schwächer und dunkler (`daemmerung(0 … 1)`).
// Oben rein rechnend (tests/look3.test.mjs): Lage der Sonne und der Schwaden; unten die Seite.

/** Wo die fahle Sonne steht: Himmelsrichtung wie der Blick (Gierwinkel `gier`, Bogenmaß) um `seit` zur Seite, Höhe `hoehe` (Bogenmaß). Einheitsvektor Ost/Nord/hoch. */
export function sonnenRichtung(gier, seit = 0.06, hoehe = 0.07) {
  const a = gier + seit, c = Math.cos(hoehe);
  return [c * Math.cos(a), c * Math.sin(a), Math.sin(hoehe)];
}

/** Eine Schwade zieht mit dem Wind und bleibt in einem Kasten der Kantenlänge 2 × `halb` um `mitte` (läuft hinten wieder herein): ihre neue Lage. */
export function schwadeWeiter(p, wind, dt, mitte, halb = 100) {
  const x = p[0] + wind[0] * dt, y = p[1] + wind[1] * dt, um = (v, m) => m + ((((v - m + halb) % (2 * halb)) + 2 * halb) % (2 * halb)) - halb;
  return [um(x, mitte[0]), um(y, mitte[1])];
}

/** Wie sichtbar eine Schwade am Rand des Kastens ist (0 am Rand, 1 in der Mitte, weich) und nahe der Kamera (0 direkt davor). */
export function schwadeSicht(p, mitte, halb, abstandKamera) {
  const r = Math.max(Math.abs(p[0] - mitte[0]), Math.abs(p[1] - mitte[1])) / halb, rand = Math.min(1, Math.max(0, (1 - r) / 0.35)), nah = Math.min(1, Math.max(0, (abstandKamera - 5) / 12));
  return rand * rand * (3 - 2 * rand) * nah * nah * (3 - 2 * nah);
}

// ------------------------------------------------------------------ the page (browser)

/** Ein Stück Zufall, überall gleich (die Schwaden sehen immer gleich aus). */
const z = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function leinwand(w, h, maler) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  maler(g, w, h); return c;
}

/**
 * Das Staublicht in die Gruppe `gruppe` (Meter Ost/Nord/hoch). Gibt { takt(kamera, inLokal, an, dt), daemmerung(w), info() }.
 * `kamera`: die Kamera des Bildes; `inLokal`: Welt → Meter des Viertels (Matrix4).
 */
export function baueStaublicht3({ THREE, gruppe }) {
  const wurzel = new THREE.Group(); wurzel.visible = false; gruppe.add(wurzel);
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; };
  const sonneT = tex(leinwand(128, 128, (g, w, h) => {
    const v = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    v.addColorStop(0, 'rgba(255,250,232,0.95)'); v.addColorStop(0.18, 'rgba(250,242,220,0.8)'); v.addColorStop(0.4, 'rgba(225,216,195,0.28)'); v.addColorStop(1, 'rgba(210,200,180,0)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  }));
  const strahlT = tex(leinwand(32, 256, (g, w, h) => {
    const wv = g.createLinearGradient(0, 0, w, 0); wv.addColorStop(0, 'rgba(255,255,255,0)'); wv.addColorStop(0.5, 'rgba(255,255,255,1)'); wv.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = wv; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const hv = g.createLinearGradient(0, 0, 0, h); hv.addColorStop(0, 'rgba(0,0,0,0)'); hv.addColorStop(0.25, 'rgba(0,0,0,1)'); hv.addColorStop(0.7, 'rgba(0,0,0,0.8)'); hv.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hv; g.fillRect(0, 0, w, h);
  }));
  const schwadeT = tex(leinwand(128, 48, (g, w, h) => {
    for (let i = 0; i < 9; i++) {
      const x = w * (0.12 + 0.76 * z(i)), y = h * (0.3 + 0.4 * z(i + 40)), r = h * (0.45 + 0.5 * z(i + 80));
      const v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, 'rgba(255,255,255,0.55)'); v.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = v; g.fillRect(0, 0, w, h);
    }
  }));
  const sprite = (map, { farbe, blending = THREE.NormalBlending, rotation = 0 } = {}) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: farbe, transparent: true, depthWrite: false, blending, rotation, fog: false, toneMapped: false }));
    m.frustumCulled = false; wurzel.add(m); return m;
  };
  // the pale sun far out in the haze
  const sonne = sprite(sonneT, { farbe: 0xfff4dc }); sonne.scale.set(560, 560, 1);
  // the beams: long, soft and slanted on the screen (a sprite's own turn), added up: a few, side by side, at different depths
  const strahlen = Array.from({ length: 7 }, (_, i) => {
    const s = sprite(strahlT, { farbe: 0xfff0d0, blending: THREE.AdditiveBlending, rotation: -0.42 - 0.12 * z(i + 7) });
    s.material.depthTest = false; s.renderOrder = 10; // (dust hangs in the air in front of the houses too)
    s.userData = { seit: -70 + 28 * i + 14 * z(i), tiefe: 70 + 130 * z(i + 3), breite: 8 + 14 * z(i + 11), alpha: 0.2 + 0.16 * z(i + 19) };
    return s;
  });
  // the drifts of dust: a few big, half-see-through blobs near the ground, drifting like smoke
  const HALB = 100, wind = [0.9, 0.35];
  const schwaden = Array.from({ length: 12 }, (_, i) => {
    const s = sprite(schwadeT, { farbe: 0xb3a995 });
    s.userData = { p: [(z(i) * 2 - 1) * HALB, (z(i + 50) * 2 - 1) * HALB], v: 0.5 + z(i + 9), gr: 30 + 36 * z(i + 21), alpha: 0.38 + 0.22 * z(i + 31), hoehe: 2.5 + 3 * z(i + 41) };
    s.scale.set(s.userData.gr, s.userData.gr * 0.34, 1);
    return s;
  });
  let daemm = 0, ersterTakt = true, wolkeGlatt = 0;
  const richt = new THREE.Vector3(), pos = new THREE.Vector3(), mitte = [0, 0], gedunkelt = new THREE.Color();
  return {
    /** The dusk (0 day … 1 dusk): the dust swallows the light, sun, beams and drifts grow dim and dark. */
    daemmerung(w) { daemm = Math.min(1, Math.max(0, Number.isFinite(w) ? w : 0)); },
    /** `wolke(x, y)`: how dark the cloud shadow is at a spot (0 … 1): a cloud over the view dims the beams for a moment. */
    takt(kamera, inLokal, an, dt = 0.016, wolke = null) {
      wurzel.visible = an;
      if (!an) return;
      kamera.getWorldDirection(richt); kamera.getWorldPosition(pos);
      pos.applyMatrix4(inLokal); richt.transformDirection(inLokal);
      const ortho = !!kamera.isOrthographicCamera, gier = Math.atan2(richt.y, richt.x), t = richt.z < -0.05 ? -pos.z / richt.z : 0;
      mitte[0] = pos.x + richt.x * Math.min(Math.max(t, 0), 300); mitte[1] = pos.y + richt.y * Math.min(Math.max(t, 0), 300);
      wolkeGlatt += ((wolke ? wolke(mitte[0], mitte[1]) : 0) - wolkeGlatt) * Math.min(1, dt * 1.5); // (eased: a cloud draws over, the beams fade, they come back)
      const hell = (1 - 0.65 * daemm) * (1 - 0.85 * wolkeGlatt);
      // sun and beams only where the sky is in the picture (not from straight above)
      sonne.visible = !ortho;
      if (!ortho) {
        const d = sonnenRichtung(gier);
        sonne.position.set(pos.x + d[0] * 1500, pos.y + d[1] * 1500, pos.z + d[2] * 1500); sonne.material.opacity = 0.9 * (1 - 0.7 * daemm);
      }
      for (const s of strahlen) {
        s.visible = !ortho;
        if (ortho) continue;
        const u = s.userData, l = [-Math.sin(gier), Math.cos(gier)]; // (left of the view's direction)
        s.position.set(pos.x + richt.x * u.tiefe - l[0] * u.seit * 0.6, pos.y + richt.y * u.tiefe - l[1] * u.seit * 0.6, 26);
        s.scale.set(u.breite, 120, 1); s.material.opacity = u.alpha * hell * (0.8 + 0.2 * Math.sin(performance.now() / 4000 + u.tiefe));
      }
      gedunkelt.setRGB(0.70, 0.664, 0.585).multiplyScalar(1 - 0.6 * daemm);
      for (const s of schwaden) {
        const u = s.userData; u.p = schwadeWeiter(u.p, [wind[0] * u.v, wind[1] * u.v], Math.min(dt, 0.1), mitte, HALB);
        s.position.set(u.p[0], u.p[1], u.hoehe + s.scale.y * 0.3);
        s.material.opacity = u.alpha * schwadeSicht(u.p, mitte, HALB, Math.hypot(u.p[0] - pos.x, u.p[1] - pos.y)) * (1 - 0.3 * daemm);
        s.material.color.copy(gedunkelt);
      }
      ersterTakt = false;
    },
    info: () => ({ strahlen: strahlen.length, schwaden: schwaden.length, daemmerung: daemm }),
  };
}
