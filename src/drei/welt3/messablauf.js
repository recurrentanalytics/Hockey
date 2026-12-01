// Die faire Leistungsmessung Browser gegen Godot (`welt.html?messung`): beide Fassungen fahren denselben zeitgesteuerten Ablauf, messen
// dieselben Kennzahlen und geben sie im selben Format aus (Vertrag: MESSUNG.md in den Notizen der Sitzungen, Stand 01.12.2026).
// Grundlage der Kameras und Weltzustände sind die Blattkameras (blatt.js, docs/godot/BLATTKAMERAS.json). Während der Messung gibt es
// keine Eingaben, die Oberfläche ist aus; am Ende steht eine Tafel in großer Schrift (zum Abfotografieren) und das JSON in der
// Zwischenablage (Knopf „Kopieren“). Nichts wird gesendet.
//
// Ablauf (in Sekunden ab dem ersten Bild):
//   0. Laden: vom Seitenaufruf bis zum ersten gezeichneten Bild mit geladener Stadt und Figur (`ladezeit_s`).
//   1. Aufwärmen: 3 s an der Kamera `boni`, nicht gewertet.
//   2. Sechs Blattkameras (start, boni, strasse, tauen, daemmerung, sturm), je 8 s, jede mit ihrem Weltzustand.
//   3. `kreis`: 20 s, die Kamera kreist um die Platzmitte (Radius 35 m, Höhe 10 m, Blick auf die Mitte in 1 m Höhe), gegen den
//      Uhrzeigersinn, Start im Süden; Look fluch, kein Taukreis, Sonne wie bei `boni`.
//   4. `flug`: 12 s von der Kamera `start` zur Kamera `boni` (Ort, Ziel und Sichtfeld linear, über die Zeit mit smoothstep), Weltzustand wie `boni`.
// Kennzahlen je Abschnitt und gesamt über 2–4: Bilder durch Zeit, 1000 durch das 99. Perzentil der Bildzeiten, p99, Maximum,
// Hänger (Bilder über 100 ms). Ein Bild ist der Abstand zweier Zeitstempel von requestAnimationFrame; es gehört zu dem Abschnitt,
// in dem sein Zeitstempel liegt.
import { BLATT_NAMEN, bauBlatt, bauWelt, kameraVon, AUS } from './blatt.js';

/** Der Ablauf des Vertrags (Sekunden, Meter). */
export const ABLAUF = Object.freeze({
  aufwaermen_s: 3, blatt_s: 8, flug_s: 12, haenger_ms: 100, sturm: 0.85,
  kreis: Object.freeze({ radius_m: 35, hoehe_m: 10, ziel_hoehe_m: 1, dauer_s: 20 }),
});

/** Die gewerteten Abschnitte, in der Reihenfolge des Ablaufs. */
export const ABSCHNITTE = Object.freeze([...BLATT_NAMEN, 'kreis', 'flug']);

/** Der Zeitplan: [{ name, von_s, bis_s, gewertet }], das Aufwärmen zuerst. */
export function zeitplan(a = ABLAUF) {
  const plan = [{ name: 'aufwaermen', von_s: 0, bis_s: a.aufwaermen_s, gewertet: false }];
  let t = a.aufwaermen_s;
  for (const name of ABSCHNITTE) {
    const d = name === 'kreis' ? a.kreis.dauer_s : name === 'flug' ? a.flug_s : a.blatt_s;
    plan.push({ name, von_s: t, bis_s: t + d, gewertet: true }); t += d;
  }
  return plan;
}

/** Der Abschnitt zur Zeit `s` (Sekunden ab dem ersten Bild); nach dem Ende null. */
export const abschnittBei = (plan, s) => plan.find((p) => s >= p.von_s && s < p.bis_s) ?? null;

/** Glättung smoothstep (0 … 1). */
export const glatt = (u) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };

const mische = (a, b, e) => a.map((v, i) => v + (b[i] - v) * e);

/**
 * Die Kamera des Kreises `s` Sekunden nach seinem Beginn (Meter Ost/Nord/Hoch um die Platzmitte): im Süden, dann nach Osten, Norden, Westen
 * (gegen den Uhrzeigersinn von oben gesehen), Blick auf die Mitte in 1 m Höhe. `basis`: Sichtfeld, Nah- und Fernebene (die der Blattkamera `boni`).
 */
export function kreisKamera(s, basis, a = ABLAUF) {
  const w = -Math.PI / 2 + (2 * Math.PI * s) / a.kreis.dauer_s;
  return { auge: [a.kreis.radius_m * Math.cos(w), a.kreis.radius_m * Math.sin(w), a.kreis.hoehe_m], ziel: [0, 0, a.kreis.ziel_hoehe_m], fov: basis.fov, nah: basis.nah, fern: basis.fern };
}

/** Die Kamera des Flugs `s` Sekunden nach seinem Beginn: von `von` (start) nach `nach` (boni), Ort, Ziel, Sichtfeld und Ferne linear, die Zeit mit smoothstep. */
export function flugKamera(s, von, nach, a = ABLAUF) {
  const e = glatt(s / a.flug_s);
  return { auge: mische(von.auge, nach.auge, e), ziel: mische(von.ziel, nach.ziel, e), fov: von.fov + (nach.fov - von.fov) * e, nah: von.nah + (nach.nah - von.nah) * e, fern: von.fern + (nach.fern - von.fern) * e };
}

const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;

/**
 * Die Kennzahlen aus den Bildzeiten (ms): `fps_mittel` Bilder durch Zeit, `fps_1pct` 1000 durch das 99. Perzentil (nächster Rang: das
 * ceil(0,99·n)-te der aufsteigend geordneten Bildzeiten), `p99_ms`, `max_ms`, `haenger` (Bilder über 100 ms). Ohne Bilder: null.
 */
export function kennzahlen(zeiten, haengerMs = ABLAUF.haenger_ms) {
  const n = zeiten.length;
  if (!n) return null;
  const s = Float64Array.from(zeiten).sort();
  let summe = 0, haenger = 0;
  for (const z of zeiten) { summe += z; if (z > haengerMs) haenger++; }
  const p99 = s[Math.ceil(0.99 * n) - 1];
  return { fps_mittel: r1((n * 1000) / summe), fps_1pct: r1(1000 / p99), p99_ms: r2(p99), max_ms: r2(s[n - 1]), haenger };
}

/**
 * Das Ergebnis im Format des Vertrags. `meta`: { fassung, commit, geraet, gpu, browser_oder_os, aufloesung, vsync }; `bildzeiten`:
 * { abschnitt: [ms …] } für alle Abschnitte; `ladezeit_s`.
 */
export function ergebnisBauen({ meta, bildzeiten, ladezeit_s }) {
  const alle = [];
  const abschnitte = ABSCHNITTE.map((name) => { const z = bildzeiten[name] ?? []; alle.push(...z); return { name, ...(kennzahlen(z) ?? { fps_mittel: 0, fps_1pct: 0, p99_ms: 0, max_ms: 0, haenger: 0 }) }; });
  return { ...meta, ladezeit_s: r2(ladezeit_s), abschnitte, gesamt: kennzahlen(alle) ?? { fps_mittel: 0, fps_1pct: 0, p99_ms: 0, max_ms: 0, haenger: 0 } };
}

/** Der Name der Grafikkarte, kurz: aus „ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)“ wird „Apple M4“. */
export const gpuKurz = (g = '') => /Renderer: ([^,)]+)/.exec(g)?.[1] ?? /ANGLE \([^,]+, ([^,)]+)/.exec(g)?.[1] ?? g;

/** Die Zeilen der Tafel (feste Breite, höchstens 62 Zeichen, damit die Schrift groß sein kann): Kopf, je Abschnitt eine Zeile, Gesamt, Ladezeit. */
export function tafelZeilen(e) {
  const z = (name, k) => `${name.padEnd(11)}${k.fps_mittel.toFixed(1).padStart(7)}${k.fps_1pct.toFixed(1).padStart(8)}${k.p99_ms.toFixed(1).padStart(8)}${k.max_ms.toFixed(0).padStart(7)}${String(k.haenger).padStart(8)}`;
  return [
    `MESSUNG ${e.fassung.toUpperCase()} ${e.aufloesung.join('×')} · VSync ${e.vsync ? 'an' : 'aus'}`,
    `${gpuKurz(e.gpu)} · ${e.browser_oder_os}`,
    `${e.commit} · ${e.geraet}`,
    '',
    `${'Abschnitt'.padEnd(11)}${'fps'.padStart(7)}${'fps 1%'.padStart(8)}${'p99 ms'.padStart(8)}${'max ms'.padStart(7)}${'Hänger'.padStart(8)}`,
    ...e.abschnitte.map((k) => z(k.name, k)),
    z('GESAMT', e.gesamt),
    '',
    `Laden ${e.ladezeit_s.toFixed(1)} s`,
  ];
}

// ------------------------------------------------------------------ die Seite (Browser)

/** Kurzform des Browsers aus dem User-Agent: „Chrome 131 · Windows“. */
const browserKurz = (ua = navigator.userAgent) => {
  const m = /(Vivaldi|Edg|OPR|Firefox|Chrome|Safari)\/([\d.]+)/.exec(ua) ?? [], os = /Windows|Mac OS X|Linux|Android|iPhone|iPad/.exec(ua)?.[0] ?? '?';
  return `${m[1] ?? '?'} ${(m[2] ?? '').split('.')[0]} · ${os}`;
};

/**
 * Die Messung auf der Seite: baut die Welt der Blätter, fährt den Zeitplan ab, zeigt die Tafel und legt das Ergebnis nach
 * `window.messung` ({ fertig, ergebnis, json }). `wz`: der geteilte Zustand; Parameter der Adresse: `commit`, `geraet`, `vsync=0`
 * (die Seite kann den Bildschirmtakt nicht erkennen; der Lauf ohne Bremse sagt es hier).
 */
export async function starteMessung(wz, { figurWechseln, haeuser, rahmen }) {
  const { Q, THREE } = wz;
  Q.set('ton', '0'); // (keine Musik: gemessen wird die Darstellung)
  document.head.append(Object.assign(document.createElement('style'), { textContent: AUS }));
  document.body.classList.add('blatt'); document.body.classList.remove('laedt');
  const spez = Object.fromEntries(BLATT_NAMEN.map((n) => [n, bauBlatt(n, rahmen)])), kam = Object.fromEntries(BLATT_NAMEN.map((n) => [n, kameraVon(spez[n])]));
  const plan = zeitplan(), ende = plan.at(-1).bis_s;
  const welt = await bauWelt(wz, { figurWechseln, haeuser, rahmen });
  const jetzt = { kamera: kam.boni }; // die Kamera des Bildes (das Bild liest sie über wz.blatt.kamera)
  wz.blatt = { name: 'messung', spez: null, kamera: (k) => welt.kameraSetzen(k, jetzt.kamera), traeger: welt.traeger };
  const messung = (window.messung = { fertig: false, ergebnis: null, json: null, abschnitt: null });
  // ---- alles, was später sichtbar wird, jetzt schon bauen (Herzen, Pixelboden-Kreis, Fensterlicht, Figur), der Reihe nach; dann `boni`
  for (const n of BLATT_NAMEN) await welt.setze(spez[n]);
  await welt.setze(spez.boni);
  // ---- die Schicht des Sturms, gebaut und versteckt, gezeichnet nur im Abschnitt `sturm`
  const { starteSturm3 } = await import('../sturm3.js'), sturm = starteSturm3({ lautstaerke: () => 0 });
  const sturmLeinwand = document.getElementById('sturm'); sturmLeinwand.style.display = 'none'; sturm.richtung(1, 0.12); sturm.schneit(false);
  const projiziert = new THREE.Vector3();
  const zumBild = ([x, y, h]) => { if (!wz.kameraJetzt) return null; projiziert.copy(wz.inSzene([x, y, h])).project(wz.kameraJetzt); return { x: ((projiziert.x + 1) / 2) * wz.flaeche.w, y: ((1 - projiziert.y) / 2) * wz.flaeche.h }; };
  const figurOrt = [...wz.zuLokal(spez.sturm.figur.ort.platz_a_b_hoch.slice(0, 2))];

  // ---- die Zeit: Bild für Bild, ein eigener Takt (der Zeitstempel von requestAnimationFrame)
  const bildzeiten = Object.fromEntries(ABSCHNITTE.map((n) => [n, []]));
  let ladezeit = null, t0 = null, vorher = null, aktuell = null, sturmAn = false, ferneJetzt = false;
  wz.nachBild.push(() => { if (ladezeit == null) ladezeit = performance.now() / 1000; }); // (das erste gezeichnete Bild: die Stadt und die Figur stehen)
  const wechsel = async (name) => {
    aktuell = name; messung.abschnitt = name;
    const sturmWill = name === 'sturm';
    if (sturmWill !== sturmAn) { sturmAn = sturmWill; sturmLeinwand.style.display = sturmWill ? '' : 'none'; sturm.sturm(sturmWill ? ABLAUF.sturm : 0, 0); }
    const motiv = BLATT_NAMEN.includes(name) ? name : 'boni'; // (Kreis, Flug und das Aufwärmen: der Weltzustand von `boni`)
    if (motiv === name || name === 'aufwaermen') jetzt.kamera = kam[motiv];
    const gesetzt = welt.setze(spez[motiv]); // (stellt auch die ferne Stadt, gleich beim Aufruf: nur bei `start` an)
    ferneJetzt = motiv === 'start';
    await gesetzt;
  };
  const bild = (t) => {
    if (messung.fertig) return;
    requestAnimationFrame(bild);
    if (ladezeit == null) return; // (noch kein Bild gezeichnet)
    if (t0 == null) { t0 = t; vorher = t; wechsel('aufwaermen'); return; }
    const s = (t - t0) / 1000, dt = t - vorher; vorher = t;
    const p = abschnittBei(plan, s);
    if (!p) { fertig(); return; }
    if (p.name !== aktuell) wechsel(p.name);
    if (p.gewertet && aktuell === p.name) bildzeiten[p.name].push(dt);
    const im = s - p.von_s;
    if (p.name === 'kreis') jetzt.kamera = kreisKamera(im, kam.boni);
    else if (p.name === 'flug') {
      jetzt.kamera = flugKamera(im, kam.start, kam.boni);
      const weit = Math.hypot(...jetzt.kamera.auge) > 600; // (hoch über der Stadt: die ferne Stadt, wie im Startmenü)
      if (weit !== ferneJetzt) { welt.ferne(weit, spez.start.kamera.sichtweite_m); ferneJetzt = weit; }
    }
    if (sturmAn) {
      const f = zumBild([...figurOrt, 0.7]), h = zumBild([0, 0, 0.1]);
      sturm.takt(Math.min(0.1, dt / 1000), { figur: f, lichter: h ? [{ x: h.x, y: h.y, r: 120, a: 0.9 }] : [], funken: [], spur: [] });
    }
  };
  const fertig = () => {
    messung.fertig = true; sturmLeinwand.style.display = 'none'; sturm.sturm(0, 0);
    const gl = wz.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), g = wz.renderer.getDrawingBufferSize(new THREE.Vector2());
    const e = ergebnisBauen({
      meta: {
        fassung: 'browser', commit: Q.get('commit') || 'unbekannt',
        geraet: Q.get('geraet') || `${navigator.userAgentData?.platform ?? navigator.platform} · ${navigator.hardwareConcurrency ?? '?'} Kerne`,
        gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unbekannt', browser_oder_os: browserKurz(),
        aufloesung: [Math.round(g.x), Math.round(g.y)], vsync: Q.get('vsync') !== '0',
      },
      bildzeiten, ladezeit_s: ladezeit,
    });
    messung.ergebnis = e; messung.json = JSON.stringify(e, null, 2);
    tafel(e, messung.json);
  };
  requestAnimationFrame(bild);
  return messung;
}

/** Die Tafel am Ende: große Schrift, ein Knopf „Kopieren“ (das JSON in die Zwischenablage). */
function tafel(e, json) {
  const d = document.createElement('div');
  d.id = 'messtafel';
  d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0b0e14;color:#f2f6ff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.2vh;padding:2vh 2vw;box-sizing:border-box;font-family:ui-monospace,Menlo,Consolas,monospace';
  const pre = Object.assign(document.createElement('pre'), { textContent: tafelZeilen(e).join('\n') });
  const zeilen = pre.textContent.split('\n'), breit = Math.max(...zeilen.map((l) => l.length)), px = Math.max(9, Math.min((innerWidth * 0.94) / (breit * 0.62), (innerHeight * 0.8) / (zeilen.length * 1.5))); // (so groß, wie es auf den Schirm passt)
  pre.style.cssText = `margin:0;font:700 ${px.toFixed(1)}px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:pre;color:#f2f6ff`;
  const knopf = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Kopieren' });
  knopf.style.cssText = 'font:700 clamp(14px,3vh,34px) system-ui,sans-serif;padding:1.2vh 3vw;border-radius:10px;border:2px solid #7c7;background:#1d3a24;color:#fff;cursor:pointer';
  const kopieren = async () => { try { await navigator.clipboard.writeText(json); knopf.textContent = 'Kopiert ✓'; } catch { console.log(json); knopf.textContent = 'In der Konsole'; } setTimeout(() => { knopf.textContent = 'Kopieren'; }, 2500); };
  knopf.onclick = kopieren;
  d.append(pre, knopf); document.body.append(d);
  navigator.clipboard?.writeText(json).catch(() => { /* ohne Fingerzeig sperrt der Browser es: dann der Knopf */ });
}
