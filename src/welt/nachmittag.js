// Ein Nachmittag am Boni: kleine Begegnungen im Viertel, eine Herausforderung am Platz, Erlebnisse und Trikots.
// Alles freiwillig: Man kann jede Begegnung übergehen und einfach weiterfahren (docs/GAME_DESIGN.md, 3 und 10:
// Fortschritt als Netz, freigeschaltet durch Erleben, nicht nur durch Siegen). Gespeichert wird nur auf dem Gerät.
//
// Der obere Teil ist rein (tests/nachmittag.test.mjs), der untere Teil bespielt die Seite; das Kind und den Ball
// zeichnet die Welt, in der er läuft (CesiumJS: welt.js, Three.js: src/drei/welt3.js).
// Orte in Platzmetern (Achse a entlang des Platzes, Achse b quer; der Platz ist |a| < 12,3, |b| < 8,7).

import { aufDemPlatz } from './hindernisse.js';

/** Wo die Begegnungen sind. Alle Punkte liegen frei (geprüft gegen Häuser und Zäune: tests/nachmittag.test.mjs). */
export const ORTE = {
  herausforderer: [13.2, -11.2],                              // am Eingang des Platzes, auf der Seite der Kamera
  baelle: [[-4, -28], [6, 32], [-18, 6], [14, 48]],           // am Sandkasten, beim Picknicktisch, neben dem Platz, am Klettergerüst
  klettergeruest: [550714.66, 5804536.53],                    // UTM (OSM playground=climbingframe): um das herum gibt es einen Trick
};

/** Was man erleben kann, mit dem Satz, der im Album steht. Die Reihenfolge ist die der Seite, keine Rangfolge. */
export const ERLEBNISSE = {
  gewunken: 'Jemand im Viertel hat zurückgewunken',
  ball: 'Einen Ball gefunden und zum Platz gebracht',
  trick: 'Einmal ganz ums Klettergerüst: Pirouette!',
  spiel: 'Gegen das Kind mit dem Helm gespielt',
  tor: 'Ein Tor in der Herausforderung geschossen',
  sieg: 'Die Herausforderung gewonnen',
  gekaempft: 'Knapp verloren – gut gekämpft',
  revanche: 'Eine Revanche gespielt',
};

/**
 * Die Trikots. Jedes kommt auf einem anderen Weg: Entdecken, Begegnen, Tricks, Spielen, und Siegen wie Verlieren
 * zählen gleich. Farbe: die Hauptfarbe des Trikots (null: das Vereinsgrün, wie gezeichnet).
 */
export const TRIKOTS = [
  { id: 'verein', name: 'Vereinsgrün', farbe: null, durch: null },
  { id: 'himmel', name: 'Himmelblau', farbe: '#3a6fb0', durch: 'gewunken' },
  { id: 'sonne', name: 'Sonnengelb', farbe: '#d6a436', durch: 'ball' },
  { id: 'flieder', name: 'Flieder', farbe: '#8a4f8f', durch: 'trick' },
  { id: 'kirsche', name: 'Kirschrot', farbe: '#c2453c', durch: 'spiel' },
  { id: 'orange', name: 'Bonny-Orange', farbe: '#d87536', durch: 'sieg' },
  { id: 'meer', name: 'Meeresgrün', farbe: '#3c8c8c', durch: 'gekaempft' },
];

/** Ein neuer Spielstand. */
export const neuerStand = () => ({ version: 1, erlebt: {}, trikot: 'verein', spiele: 0, siege: 0, tore: 0 });

/** Ein gelesener Spielstand, abgesichert: was fehlt oder nicht passt, kommt vom neuen Stand. */
export function ladeStand(roh) {
  const s = neuerStand();
  if (!roh || typeof roh !== 'object') return s;
  for (const [k, v] of Object.entries(roh.erlebt ?? {})) if (k in ERLEBNISSE && typeof v === 'string') s.erlebt[k] = v;
  for (const k of ['spiele', 'siege', 'tore']) if (Number.isFinite(roh[k]) && roh[k] >= 0) s[k] = Math.floor(roh[k]);
  if (freieTrikots(s).some((t) => t.id === roh.trikot)) s.trikot = roh.trikot;
  return s;
}

/** Die Trikots, die man schon tragen kann. */
export const freieTrikots = (stand) => TRIKOTS.filter((t) => !t.durch || stand.erlebt[t.durch]);

/** Ein Erlebnis eintragen: { stand (neu), neu (zum ersten Mal?), trikots (die es jetzt dazu gibt) }. */
export function erlebe(stand, name, datum = new Date().toISOString().slice(0, 10)) {
  if (!(name in ERLEBNISSE)) throw new Error(`unbekanntes Erlebnis: ${name}`);
  if (stand.erlebt[name]) return { stand, neu: false, trikots: [] };
  const vorher = new Set(freieTrikots(stand).map((t) => t.id));
  const neu = { ...stand, erlebt: { ...stand.erlebt, [name]: datum } };
  return { stand: neu, neu: true, trikots: freieTrikots(neu).filter((t) => !vorher.has(t.id)) };
}

/** Ein Trikot anziehen (nur eines, das schon frei ist). */
export const waehleTrikot = (stand, id) => (freieTrikots(stand).some((t) => t.id === id) ? { ...stand, trikot: id } : stand);

/** Was ein Spiel der Herausforderung bedeutet: die Zähler und die Erlebnisse, die es bringt (`ergebnis` wie RinkScene.onFinish). */
export function spielEnde(stand, { score = { home: 0, away: 0 }, winner = null } = {}) {
  const namen = ['spiel'];
  if (stand.spiele >= 1) namen.push('revanche');
  if ((score.home ?? 0) > 0) namen.push('tor');
  if (winner === 'home') namen.push('sieg');
  else namen.push('gekaempft'); // verloren oder unentschieden: auch das ist ein Erlebnis
  let s = { ...stand, spiele: stand.spiele + 1, siege: stand.siege + (winner === 'home' ? 1 : 0), tore: stand.tore + (score.home ?? 0) };
  const neu = [], trikots = [];
  for (const n of namen) { const r = erlebe(s, n); s = r.stand; if (r.neu) neu.push(n); trikots.push(...r.trikots); }
  return { stand: s, neu, trikots, gewonnen: winner === 'home', score }; // (the score: for what the kid says, nachDemSpiel)
}

/** Was das Kind mit dem Helm nach dem Spiel sagt. */
export const nachDemSpiel = ({ gewonnen, score = { home: 0, away: 0 } }) => (gewonnen
  ? (score.away === 0 ? 'Wow, zu null! Noch eine Runde?' : 'Du bist echt schnell! Nochmal?')
  : (score.home > 0 ? 'Knapp! Revanche?' : 'Nächstes Mal triffst du! Revanche?'));

/** Die Regeln der Herausforderung: ein kurzes Spiel, wer zuerst drei Tore schießt, höchstens drei Minuten, leicht. */
export const HERAUSFORDERUNG = { regeln: { periods: 1, periodSeconds: 180, torGrenze: 3 }, schwierigkeit: 'easy', titel: 'WER ZUERST 3 TORE SCHIESST' };

// ------------------------------------------------------------------ die Begegnungen (rein)

const abstand = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

/** Wo der Ball heute liegt: einer der Orte, für den Tag fest (so findet man ihn wieder, wenn man ihn sucht). */
export const ballOrtFuer = (tag) => ORTE.baelle[((Math.floor(tag) % ORTE.baelle.length) + ORTE.baelle.length) % ORTE.baelle.length];

/**
 * Ein Schritt des Balls: liegt er da und kommt die Figur nah, nimmt sie ihn mit; erreicht sie mit ihm den Platz, ist
 * er abgegeben. `ball`: { ort, getragen, abgegeben }. Gibt { ball, ereignis ('aufgenommen' | 'abgegeben' | null) }.
 */
export function ballSchritt(ball, ab, { greifen = 1.4 } = {}) {
  if (ball.abgegeben) return { ball, ereignis: null };
  if (!ball.getragen) return abstand(ab, ball.ort) < greifen ? { ball: { ...ball, getragen: true, ort: [...ab] }, ereignis: 'aufgenommen' } : { ball, ereignis: null };
  if (aufDemPlatz(ab)) return { ball: { ...ball, getragen: false, abgegeben: true, ort: [...ab] }, ereignis: 'abgegeben' };
  return { ball: { ...ball, ort: [...ab] }, ereignis: null };
}

/**
 * Winken: kommt die Figur einer anderen nah, winkt die zurück. Selten (`pause` zwischen zwei Winkern), und jede
 * höchstens alle `jeFigur` ms. `w`: { zuletzt, je: { kennung: zeit } }; `figuren`: [{ kennung, ab }].
 * Gibt { w, wer (die Figur, die winkt, oder null) }.
 */
export function winkSchritt(w, ab, figuren, jetzt, { nah = 4, pause = 20000, jeFigur = 90000 } = {}) {
  if (jetzt - w.zuletzt < pause) return { w, wer: null };
  let wer = null, best = nah;
  for (const f of figuren) { const d = abstand(ab, f.ab); if (d < best && !(jetzt - (w.je[f.kennung] ?? -Infinity) < jeFigur)) { best = d; wer = f; } }
  if (!wer) return { w, wer: null };
  return { w: { zuletzt: jetzt, je: { ...w.je, [wer.kennung]: jetzt } }, wer };
}

/**
 * Der Trick: einmal ganz um einen Punkt herumfahren, in einem Ring von `innen` bis `aussen` Metern, in höchstens `zeit`
 * Sekunden. `t`: { winkel (bisher gefahren, Bogenmaß), letzter, uhr }. Gibt { t, geschafft }.
 */
export function trickSchritt(t, ab, mitte, dt, { innen = 1.5, aussen = 9, zeit = 25 } = {}) {
  const d = abstand(ab, mitte), leer = { winkel: 0, letzter: null, uhr: 0 };
  if (d < innen || d > aussen) return { t: leer, geschafft: false };
  const a = Math.atan2(ab[1] - mitte[1], ab[0] - mitte[0]);
  if (t.letzter === null) return { t: { winkel: 0, letzter: a, uhr: 0 }, geschafft: false };
  let s = a - t.letzter; while (s > Math.PI) s -= 2 * Math.PI; while (s < -Math.PI) s += 2 * Math.PI;
  const winkel = t.winkel + s, uhr = t.uhr + dt;
  if (uhr > zeit) return { t: { winkel: 0, letzter: a, uhr: 0 }, geschafft: false };
  if (Math.abs(winkel) >= 2 * Math.PI * 0.97) return { t: leer, geschafft: true }; // (a hair short of a full round counts)
  return { t: { winkel, letzter: a, uhr }, geschafft: false };
}

// ------------------------------------------------------------------ Trikotfarben (rein)

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function rgb([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
}
/** Ist das eine Farbe des Vereinsgrüns (Trikot, Helm) in den Bildern der Spielfigur? */
export const istTrikotgruen = (h) => { const [t, s, l] = hsl(hex(h)); return t >= 100 && t <= 165 && s >= 0.14 && l > 0.1 && l < 0.6; };

/**
 * Die Farben eines Bildes für ein Trikot: jedes Vereinsgrün wird zur Trikotfarbe, mit demselben Abstand in Helligkeit
 * wie zum Hauptgrün (#2d5034), damit Schatten und Lichter bleiben. Gibt eine Karte 'r,g,b' → [r, g, b] für frameImages.
 */
export function trikotFarben(farben, ziel, haupt = '#2d5034') {
  const karte = new Map();
  if (!ziel) return karte;
  const z = hsl(hex(ziel)), hh = hsl(hex(haupt));
  for (const f of farben) {
    if (!istTrikotgruen(f)) continue;
    const q = hsl(hex(f)), l = Math.min(0.92, Math.max(0.06, z[2] * (q[2] / hh[2]))), s = Math.min(1, z[1] * Math.min(1.4, q[1] / hh[1]));
    karte.set(hex(f).join(), rgb([z[0], s, l]));
  }
  return karte;
}

// ------------------------------------------------------------------ die Seite und die Welt (Browser)

/** Alle Farben eines Bildes (der Spielfigur), als '#rrggbb': die Vorlage für trikotFarben. */
export function bildFarben(bild) {
  const c = Object.assign(document.createElement('canvas'), { width: bild.width, height: bild.height }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bild, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, aus = new Set();
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) aus.add('#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''));
  return [...aus];
}

/**
 * Den Nachmittag starten, in jeder der beiden Welten (CesiumJS: welt.js, Three.js: src/drei/welt3.js). `welt`: was er
 * aus der Welt braucht:
 *   { ab () → Platzmeter der Figur, zuGitter (Platzmeter → UTM), zuPlatz (UTM → Platzmeter), manifest, frameImages,
 *     zumBild (en, hoehe) → { x, y } in CSS-Pixeln oder null, jedesBild (fn) (fn nach jedem gezeichneten Bild),
 *     stelleKind ({ bilder, en, asset, tempo () → Bilder je Sekunde }), stelleBall ({ bild, ort () → UTM oder null }),
 *     figuren () → [{ kennung, en }], stimmung, anstossen, melde, herausfordern (), imSpiel (), trikot (farbe) }
 * Das Zeichnen von Kind und Ball macht die Welt; Sprechblasen, Regeln, Album und Speicher sind hier.
 * `speicher`: { load, save } (src/engine/storage.js). Gibt { spielEnde(ergebnis), stand, zeigeAlbum() }.
 */
export async function starteNachmittag(welt, speicher) {
  const { zuGitter, zuPlatz, manifest, frameImages } = welt, $ = (id) => document.getElementById(id);
  let stand = ladeStand(speicher.load('nachmittag', null));
  const merke = () => speicher.save('nachmittag', stand);
  const ab = () => welt.ab();
  const asset = (id) => manifest.assets.find((a) => a.id === id && a.approved);

  // ---- die Figuren der Begegnungen: das Kind mit dem Helm, der Ball
  const kind = asset('character.zuschauer.kind-helm'), puck = asset('equipment.puck');
  const kindBilder = kind ? await frameImages(kind, true) : null; // gespiegelt: es schaut zum Platz
  const kindEn = zuGitter(ORTE.herausforderer);
  if (kindBilder) welt.stelleKind({ bilder: kindBilder, en: kindEn, asset: kind, tempo: () => (performance.now() < welt.stimmung.jubelBis ? 8 : 2) }); // cheers with the crowd
  let ball = { ort: ballOrtFuer(Math.floor(Date.now() / 864e5)), getragen: false, abgegeben: false }; // a ball lies there every visit: bringing it again is fun too
  const ballBild = puck ? (await frameImages(puck))[0] : null;
  if (ballBild) welt.stelleBall({ bild: ballBild, ort: () => (welt.imSpiel() || ball.abgegeben ? null : zuGitter(ball.getragen ? [ab()[0] + 0.5, ab()[1] + 0.3] : ball.ort)) });

  // ---- Sprechblasen über Figuren: in Pixelschrift, folgen der Figur auf dem Bildschirm
  const ebene = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'blasen' }));
  const blasen = new Map(); // name → { el, en, hoehe, bis }
  const blase = (name, en, text, { hoehe = 2, dauer = 3500, tippen = null } = {}) => {
    let b = blasen.get(name);
    if (!b) { b = { el: ebene.appendChild(document.createElement('button')) }; b.el.type = 'button'; b.el.className = 'blase'; blasen.set(name, b); }
    Object.assign(b, { en, hoehe, bis: dauer ? performance.now() + dauer : Infinity });
    b.el.textContent = text; b.el.classList.toggle('tippbar', !!tippen);
    b.el.tabIndex = tippen ? 0 : -1;
    b.el.onclick = tippen ? (ev) => { ev.stopPropagation(); tippen(); } : null;
    welt.anstossen(400);
  };
  const weg = (name) => { const b = blasen.get(name); if (b) { b.el.remove(); blasen.delete(name); } };
  welt.jedesBild(() => {
    const jetzt = performance.now(), versteckt = welt.imSpiel() || document.body.classList.contains('anflug') || document.body.classList.contains('gelandet');
    for (const [name, b] of blasen) {
      if (jetzt > b.bis) { weg(name); continue; }
      const p = versteckt ? null : welt.zumBild(typeof b.en === 'function' ? b.en() : b.en, b.hoehe);
      b.el.hidden = !p;
      if (!p) continue;
      // kept inside the picture: a bubble of someone off screen stands at the edge, on the side where they are
      const halb = b.el.offsetWidth / 2, hoch = b.el.offsetHeight, rand = 8;
      const x = Math.min(innerWidth - halb - rand, Math.max(halb + rand, p.x)), y = Math.min(innerHeight - rand, Math.max(hoch + 70, p.y));
      b.el.classList.toggle('rand', x !== p.x || y !== p.y);
      b.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    }
  });

  // ---- die Herausforderung: von weitem ein Zuruf, aus der Nähe die Einladung zum Antippen
  let nachSpiel = null;
  const einladung = () => {
    const d = abstand(ab(), ORTE.herausforderer);
    if (welt.imSpiel()) return;
    if (d < 7) blase('kind', kindEn, nachSpiel ?? 'Wer zuerst 3 Tore schießt? ▶ Los!', { hoehe: 1.9, dauer: 0, tippen: () => { weg('kind'); welt.herausfordern(); } });
    else if (d < 45) blase('kind', kindEn, nachSpiel ? 'Revanche? Komm her!' : 'Hey! Spielst du mit?', { hoehe: 1.9, dauer: 0 });
    else weg('kind');
  };

  // ---- Erlebnisse: eintragen, melden, ein neues Trikot ansagen
  const erlebnis = (name) => {
    const r = erlebe(stand, name);
    if (!r.neu) return;
    stand = r.stand; merke(); zeichneAlbum();
    for (const t of r.trikots) setTimeout(() => welt.melde(`Neues Trikot: ${t.name}! Im Menü unter „Erlebnisse“.`), 1800);
  };

  // ---- jede Zehntelsekunde: Ball, Winken, Trick, Einladung
  let w = { zuletzt: -Infinity, je: {} }, t = { winkel: 0, letzter: null, uhr: 0 };
  const geruest = zuPlatz(ORTE.klettergeruest);
  let zuletzt = performance.now();
  setInterval(() => {
    const jetzt = performance.now(), dt = Math.min(0.5, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
    if (welt.imSpiel() || document.body.classList.contains('anflug') || document.body.classList.contains('gelandet') || document.body.classList.contains('laedt')) return;
    const hier = ab();
    // der Ball
    const b = ballSchritt(ball, hier); ball = b.ball;
    if (b.ereignis === 'aufgenommen') { blase('ball', () => zuGitter(ab()), 'Ein Ball! Bring ihn zum Platz', { hoehe: 2.1, dauer: 3000 }); welt.anstossen(3000); }
    if (b.ereignis === 'abgegeben') { blase('kind', kindEn, 'Danke für den Ball!', { hoehe: 1.9, dauer: 3000 }); welt.stimmung.jubelBis = jetzt + 2500; welt.anstossen(3000); erlebnis('ball'); }
    if (ball.getragen) welt.anstossen(200);
    // Winken
    const figuren = welt.figuren().map((f) => ({ kennung: f.kennung, en: f.en, ab: zuPlatz(f.en) }));
    const wk = winkSchritt(w, hier, figuren, jetzt); w = wk.w;
    if (wk.wer) { blase(`wink${wk.wer.kennung}`, wk.wer.en, ['Hallo! 👋', 'Hi! 👋', 'Na, fährst du? 👋', 'Schick! 👋'][Math.floor(jetzt / 1000) % 4], { hoehe: 1.8, dauer: 2500 }); erlebnis('gewunken'); }
    // der Trick
    const tr = trickSchritt(t, hier, geruest, dt); t = tr.t;
    if (tr.geschafft) { blase('trick', () => zuGitter(ab()), '✨ Pirouette! ✨', { hoehe: 2.1, dauer: 2500 }); welt.stimmung.jubelBis = jetzt + 2500; welt.anstossen(3000); erlebnis('trick'); }
    einladung();
  }, 100);

  // ---- das Album: Erlebnisse und Trikots (eine Seite im Menü)
  const album = $('erlebnisse');
  function zeichneAlbum() {
    if (!album) return;
    const frei = new Set(freieTrikots(stand).map((x) => x.id));
    album.querySelector('.liste').innerHTML = Object.entries(ERLEBNISSE).map(([k, text]) => `<li class="${stand.erlebt[k] ? 'ja' : ''}">${stand.erlebt[k] ? '✓' : '·'} ${stand.erlebt[k] ? text : '…'}</li>`).join('');
    const tr = album.querySelector('.trikots'); tr.innerHTML = '';
    for (const x of TRIKOTS) {
      const k = tr.appendChild(document.createElement('button'));
      k.type = 'button'; k.className = `trikot${x.id === stand.trikot ? ' an' : ''}`; k.disabled = !frei.has(x.id);
      k.style.setProperty('--farbe', x.farbe ?? '#2d5034');
      k.textContent = frei.has(x.id) ? x.name : '?';
      k.title = frei.has(x.id) ? x.name : 'Noch nicht gefunden';
      k.onclick = () => { stand = waehleTrikot(stand, x.id); merke(); zeichneAlbum(); welt.trikot(TRIKOTS.find((y) => y.id === stand.trikot).farbe); };
    }
  }
  album?.querySelector('.zu')?.addEventListener('click', () => { album.hidden = true; });
  zeichneAlbum();
  if (stand.trikot !== 'verein') welt.trikot(TRIKOTS.find((y) => y.id === stand.trikot).farbe);

  return {
    get stand() { return stand; },
    /** Das Spiel der Herausforderung ist vorbei (RinkScene.onFinish): eintragen, die Welt antworten lassen. */
    spielEnde(ergebnis) {
      const r = spielEnde(stand, ergebnis);
      stand = r.stand; merke(); zeichneAlbum();
      nachSpiel = nachDemSpiel(r);
      if (r.gewonnen) welt.stimmung.jubelBis = performance.now() + 4000;
      welt.anstossen(4500);
      setTimeout(() => blase('kind', kindEn, nachSpiel, { hoehe: 1.9, dauer: 0, tippen: () => { weg('kind'); welt.herausfordern(); } }), 1200);
      for (const t2 of r.trikots) setTimeout(() => welt.melde(`Neues Trikot: ${t2.name}! Im Menü unter „Erlebnisse“.`), 2500);
      return r;
    },
    zeigeAlbum() { zeichneAlbum(); if (album) album.hidden = false; },
    /** Für Tests und die Werkstatt: der Ball, der Trick. */
    get ball() { return ball; },
    get trick() { return t; },
  };
}
