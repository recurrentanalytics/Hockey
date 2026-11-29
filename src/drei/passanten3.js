// Die Passanten auf den Gehwegen in der Three.js-Probe (welt-three.html), Schritt 5b von docs/UMZUG-THREE.md. Wer wo
// geht, ist die Welt selbst (src/welt/passanten.js: Gehwegnetz, Tagespläne, wo, ansicht; Regeln in
// assets/welt/passanten.json): dieselben Leute am selben Tag zur selben Uhrzeit. Hier nur das Zeichnen: jeder Passant
// ein kleines Sprite-Bündel mit drei Streifen in seinen eigenen Farben (von der Seite, von hinten, von vorn); gezeigt
// wird er nur in der Blase um die Figur (oder um die Stelle, auf die die Kamera schaut). Kommt ihm die Figur nah,
// bleibt er stehen und schaut sie an. Alle Passanten sind ein einziges Bündel in einem Bild: je Passant ein Block aus
// drei Streifen, die Blöcke nebeneinander und untereinander (ein Zeichenaufruf, ein Hochladen je Bild; gemessen:
// 30 eigene Bündel kosteten auf dem Telefon die Hälfte der Bilder).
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
export function startePassanten3({ THREE, welt, regeln, netz, manifest, lokal, fenster = null, breiteMax = 4096 }) {
  const assets = Object.fromEntries(regeln.figuren.map((f) => [f.id, manifest.assets.find((a) => a.id === f.id && a.approved)]).filter(([, a]) => a));
  const ansichten = Object.fromEntries(regeln.figuren.map((f) => [f.id, Object.fromEntries(['hinten', 'vorn'].map((s) => [s, manifest.assets.find((a) => a.id === f[s] && a.approved)]).filter(([, a]) => a))]));
  let leute = [], buendel = null, runde = 0, aktiv = 0, takte = 0;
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
      // the same walker from the side, from behind and in front, in the same colours (the side one where a view is missing)
      const seite = { a, b: await bilder(a, kleid(a)) }, streifen = [seite];
      for (const s of ['hinten', 'vorn']) { const x = ansichten[pl.figur]?.[s]; streifen.push(x ? { a: x, b: await bilder(x, kleid(x)) } : seite); }
      neue.push({ pl, a, streifen, fps: 1000 / (a.frameMs ?? 125), stand: { halt: 0, seit: null, zuletzt: null }, da: false, p: null });
    }
    if (meine !== runde) return; // a newer day came meanwhile
    // one picture for all: cells as big as the biggest frame, as many columns as every flipbook fits in, a block of three strips per walker
    const CW = Math.max(1, ...neue.flatMap((x) => x.streifen.map((s) => s.a.frame.w))), CH = Math.max(1, ...neue.flatMap((x) => x.streifen.map((s) => s.a.frame.h)));
    const laengen = [...new Set(neue.flatMap((x) => x.streifen.map((s) => s.b.length)))], ggt = (a, b) => (b ? ggt(b, a % b) : a);
    const kgv = laengen.reduce((m, l) => (m * l) / ggt(m, l), 1), N = kgv <= 32 ? kgv : Math.max(1, ...laengen);
    const K = Math.max(1, Math.min(neue.length, Math.floor(breiteMax / (N * CW)))), zeilen = Math.max(1, Math.ceil(neue.length / K));
    const c = Object.assign(document.createElement('canvas'), { width: K * N * CW, height: zeilen * 3 * CH }), g = c.getContext('2d');
    neue.forEach((x, k) => {
      x.spalte = k % K; x.reihe0 = 3 * Math.floor(k / K);
      x.streifen.forEach((s, r) => { const { w, h } = s.a.frame; for (let f = 0; f < N; f++) g.drawImage(s.b[f % s.b.length], (x.spalte * N + f) * CW + (CW - w) / 2, (x.reihe0 + r) * CH + CH - h, w, h); });
      const m = x.a.worldHeight / x.a.frame.h; x.w = CW * m; x.h = CH * m; // the cell in metres: the figure stands at its foot, bottom centre
    });
    if (buendel) { welt.remove(buendel.mesh); buendel.mesh.geometry.dispose(); buendel.mesh.material.uniforms.u_streifen.value.dispose(); buendel.mesh.material.dispose(); }
    buendel = neue.length ? spriteBatch(THREE, c, { bilder: N, anzahl: neue.length, reihen: zeilen * 3, spalten: K, fenster }) : null;
    neue.forEach((x, i) => { x.i = i; buendel.setze(i, { ort: [0, 0, -100], w: 0, h: 0 }); });
    leute = neue; takte = 0;
    if (buendel) welt.add(buendel.mesh);
  }
  return {
    neu,
    get aktiv() { return aktiv; },
    get anzahl() { return leute.length; },
    /** Where the walkers in the bubble stand (UTM), for checks. */
    get orte() { return leute.filter((x) => x.da).map((x) => x.p); },
    /** Each frame: where everyone is at clock `uhr` (seconds of the day), who is in the bubble, which picture faces the camera. */
    takt(uhr, mitte, figur, rechts, sekunden) {
      if (!buendel) return;
      aktiv = 0; takte++;
      for (const x of leute) {
        const st = x.stand;
        // a walker out of the bubble is looked at only every eighth frame (each on its own turn): it is not drawn
        if (!x.da && (takte + x.i) % 8) { st.zuletzt = uhr; continue; }
        const lage = wo(x.pl, netz, uhr - st.halt);
        // a walker the figure comes near stops and looks at it, a little longer than it stays (the world's rule)
        const nah = figur && Math.hypot(figur[0] - lage.p[0], figur[1] - lage.p[1]) < regeln.schauen;
        if (st.zuletzt !== null && (nah || (st.seit !== null && uhr - st.seit < regeln.schauSekunden))) { st.halt += uhr - st.zuletzt; if (nah) st.seit = uhr; }
        st.zuletzt = uhr; x.p = lage.p;
        const da = !!mitte && Math.hypot(mitte[0] - lage.p[0], mitte[1] - lage.p[1]) < regeln.blase;
        if (!da) { if (x.da) buendel.setze(x.i, { ort: [0, 0, -100], w: 0, h: 0 }); x.da = false; continue; }
        x.da = true; aktiv++;
        const blick = nah ? [figur[0] - lage.p[0], figur[1] - lage.p[1]] : lage.richtung, sicht = ansicht(blick, rechts);
        const r = sicht === 'hinten' ? REIHE.hinten : sicht === 'vorn' ? REIHE.vorn : REIHE.seite;
        buendel.setze(x.i, { ort: [...lokal(lage.p), 0], w: x.w, h: x.h, spiegel: sicht === 'links', reihe: x.reihe0 + r, spalte: x.spalte, fps: x.fps, fest: lage.geht && !nah ? -1 : 0 });
      }
      buendel.zeit(sekunden);
    },
  };
}
