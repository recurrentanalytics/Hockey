// Die Passanten auf den Gehwegen in der Three.js-Probe (welt-three.html), Schritt 5b von docs/UMZUG-THREE.md. Wer wo
// geht, ist die Welt selbst (src/welt/passanten.js: Gehwegnetz, Tagespläne, wo, ansicht; Regeln in
// assets/welt/passanten.json): dieselben Leute am selben Tag zur selben Uhrzeit. Hier nur das Zeichnen: jeder Passant
// ein kleines Sprite-Bündel mit drei Streifen in seinen eigenen Farben (von der Seite, von hinten, von vorn); gezeigt
// wird er nur in der Blase um die Figur (oder um die Stelle, auf die die Kamera schaut). Kommt ihm die Figur nah,
// bleibt er stehen und schaut sie an.
import { passanten, wo, ansicht } from '../welt/passanten.js';
import { frameImages, varianten, ersatzfarben } from '../welt/bibliothek.js';
import { ladeBild } from '../welt/bild.js';
import { spriteBatch } from './figuren3.js';

const REIHE = { seite: 0, hinten: 1, vorn: 2 };

/**
 * Die Passanten an die Probe hängen. `regeln`: passanten.json; `netz`: gehwege(); `manifest`; `lokal([e, n])`: UTM →
 * Meter um den Platz; `fenster`: das Fenster um die Figur (fenster3.js). Gibt { neu(anzahl, tag), takt(uhr, mitte,
 * figur, rechts), aktiv }: `mitte`, `figur` in UTM (oder null), `rechts` die Rechte der Kamera [Ost, Nord].
 */
export function startePassanten3({ THREE, welt, regeln, netz, manifest, lokal, fenster = null }) {
  const assets = Object.fromEntries(regeln.figuren.map((f) => [f.id, manifest.assets.find((a) => a.id === f.id && a.approved)]).filter(([, a]) => a));
  const ansichten = Object.fromEntries(regeln.figuren.map((f) => [f.id, Object.fromEntries(['hinten', 'vorn'].map((s) => [s, manifest.assets.find((a) => a.id === f[s] && a.approved)]).filter(([, a]) => a))]));
  let leute = [], runde = 0, aktiv = 0;
  const bilder = async (a, ersatz) => Promise.all((await frameImages(a, false, { ersatz, ziel: a.frame.h })).map((u) => ladeBild(u)));
  async function neu(anzahl, tag) {
    const meine = ++runde, plaene = passanten(anzahl, tag, netz, regeln);
    // no figure twice: each walker of a figure in colours of its own (as in the world)
    const kleider = {};
    for (const [id, a] of Object.entries(assets)) { const m = plaene.map((p, k) => [p, k]).filter(([p]) => p.figur === id); const wahl = varianten(a, m.length, m.map(([p]) => p.name)); m.forEach(([, k], i) => { kleider[k] = wahl[i]; }); }
    const neue = [];
    for (let k = 0; k < plaene.length; k++) {
      const pl = plaene[k], a = assets[pl.figur]; if (!a) continue;
      const kleid = (x) => (kleider[k] ? ersatzfarben(x, kleider[k]) : null);
      // the same walker from the side, from behind and in front, in the same colours, one strip each (the side one where a view is missing)
      const seite = await bilder(a, kleid(a)), streifen = [seite];
      for (const s of ['hinten', 'vorn']) { const x = ansichten[pl.figur]?.[s]; streifen.push(x ? await bilder(x, kleid(x)) : seite); }
      const n = Math.max(...streifen.map((s) => s.length)), { w: fw, h: fh } = a.frame;
      const c = Object.assign(document.createElement('canvas'), { width: fw * n, height: fh * 3 }), g = c.getContext('2d');
      streifen.forEach((s, r) => s.forEach((b, f) => g.drawImage(b, f * fw, r * fh, fw, fh)));
      const b = spriteBatch(THREE, c, { bilder: n, anzahl: 1, reihen: 3, fenster });
      neue.push({ pl, a, b, h: a.worldHeight, w: (a.worldHeight * fw) / fh, fps: 1000 / (a.frameMs ?? 125), stand: { halt: 0, seit: null, zuletzt: null } });
    }
    if (meine !== runde) { for (const x of neue) { x.b.mesh.geometry.dispose(); x.b.mesh.material.dispose(); } return; } // a newer day came meanwhile
    for (const x of leute) { welt.remove(x.b.mesh); x.b.mesh.geometry.dispose(); x.b.mesh.material.dispose(); }
    leute = neue;
    for (const x of leute) welt.add(x.b.mesh);
  }
  return {
    neu,
    get aktiv() { return aktiv; },
    get anzahl() { return leute.length; },
    /** Where the walkers in the bubble stand (UTM), for checks. */
    get orte() { return leute.filter((x) => x.da).map((x) => x.p); },
    /** Each frame: where everyone is at clock `uhr` (seconds of the day), who is in the bubble, which picture faces the camera. */
    takt(uhr, mitte, figur, rechts, sekunden) {
      aktiv = 0;
      for (const x of leute) {
        const st = x.stand, lage = wo(x.pl, netz, uhr - st.halt);
        // a walker the figure comes near stops and looks at it, a little longer than it stays (the world's rule)
        const nah = figur && Math.hypot(figur[0] - lage.p[0], figur[1] - lage.p[1]) < regeln.schauen;
        if (st.zuletzt !== null && (nah || (st.seit !== null && uhr - st.seit < regeln.schauSekunden))) { st.halt += uhr - st.zuletzt; if (nah) st.seit = uhr; }
        st.zuletzt = uhr;
        const da = mitte && Math.hypot(mitte[0] - lage.p[0], mitte[1] - lage.p[1]) < regeln.blase;
        x.da = da; x.p = lage.p;
        if (!da) { x.b.setze(0, { ort: [0, 0, -100], w: 0, h: 0 }); continue; }
        aktiv++;
        const blick = nah ? [figur[0] - lage.p[0], figur[1] - lage.p[1]] : lage.richtung, sicht = ansicht(blick, rechts);
        const reihe = sicht === 'hinten' ? REIHE.hinten : sicht === 'vorn' ? REIHE.vorn : REIHE.seite;
        x.b.setze(0, { ort: [...lokal(lage.p), 0], w: x.w, h: x.h, spiegel: sicht === 'links', reihe, fps: x.fps, fest: lage.geht && !nah ? -1 : 0 });
        x.b.zeit(sekunden);
      }
    },
  };
}
