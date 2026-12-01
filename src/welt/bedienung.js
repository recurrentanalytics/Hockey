// The controls on the picture: three views (Fahren, Iso, Überblick), the isometric view's own zoom and turn, a help
// card for the view one is in and the device in the hand, and on touch screens a pad of direction keys. Plus the workshop switch,
// which shows what only the makers need (all layers, coordinates, the test views).
// The upper part is pure (tests/bedienung.test.mjs), the lower part works the page.

/**
 * The pad's settings, in one place for tuning on a real device (docs/PERFORMANCE_TEST.md, G):
 *   tot       the dead middle, as a share of the reach (a resting thumb does not drive)
 *   reichweite how far out (share of the pad's radius) the finger is at full speed
 *   anlauf    seconds the figure takes to come up to the finger's speed (time constant)
 *   auslauf   the same for letting go: it rolls out instead of stopping dead
 *   knaufweg  how far the knob follows the finger, as a share of the radius
 *   vibration milliseconds of a short buzz when the thumb lands (0: none; only where the device can)
 */
export const PAD = { tot: 0.18, reichweite: 0.8, anlauf: 0.08, auslauf: 0.14, knaufweg: 0.55, vibration: 8 };

/** The pad: how far from its middle the finger is, as [right, up] of length ≤ 1. `tot`: the dead middle, as a share of the radius. */
export function padRichtung(dx, dy, radius, tot = PAD.tot) {
  const l = Math.hypot(dx, dy) / radius;
  if (!(l > tot)) return [0, 0];
  const k = Math.min(1, (l - tot) / (1 - tot)) / l;
  return [(dx / radius) * k, (-dy / radius) * k];
}

/**
 * One step of the pad's smoothing: the value moves towards the finger's `ziel` over `dt` seconds, quicker when
 * speeding up (`anlauf`) than when the finger lets go (`auslauf`). A tiny rest is rounded to standing still.
 */
export function glaette(jetzt, ziel, dt, { anlauf = PAD.anlauf, auslauf = PAD.auslauf } = {}) {
  const loslassen = Math.hypot(ziel[0], ziel[1]) < Math.hypot(jetzt[0], jetzt[1]) - 1e-9;
  const k = 1 - Math.exp(-Math.max(0, dt) / Math.max(1e-3, loslassen ? auslauf : anlauf));
  const v = [jetzt[0] + (ziel[0] - jetzt[0]) * k, jetzt[1] + (ziel[1] - jetzt[1]) * k];
  return Math.hypot(v[0] - ziel[0], v[1] - ziel[1]) < 0.01 ? [...ziel] : v;
}

/** Which arrows of the pad light up for a direction [right, up]: the ones it leans towards. */
export const pfeileFuer = ([x, y], schwelle = 0.38) => ({ hoch: y > schwelle, runter: y < -schwelle, rechts: x > schwelle, links: x < -schwelle });

/** The view the V key (and the pad's north button) changes to: driving and isometric swap, from anywhere else to driving. */
/** The next view on the one key (V, the pad's north button): driving, isometric, overview, and round again. */
export const naechsteAnsicht = (jetzt) => (jetzt === 'fahren' ? 'iso' : jetzt === 'iso' ? 'schraeg' : 'fahren');

/**
 * The overview on its own key (O, and the pad's VIEW button; 30.11.): from any other view into the overview, from the
 * overview back to the view one came from (driving when there is none). `davor`: the view before the overview.
 */
export const ueberblickZiel = (jetzt, davor) => (jetzt === 'schraeg' ? (davor === 'iso' || davor === 'fahren' ? davor : 'fahren') : 'schraeg');

/**
 * One finger on free ground in the driving view looks round (30.11.): left and right turn the camera round the figure,
 * up and down tilt it a little (`neig`, degrees on top of the rail's own tilt). A touch must travel `schwelle` pixels
 * before it is a drag, so a short tap stays a tap; a mouse drags at once. After letting go the tilt stays `halten`
 * seconds, then eases back (time constant `abklingen`); the bearing stays, because the pad's directions mean the screen.
 */
export const BLICK = { schwelle: 8, kursProPx: 0.3, neigProPx: 0.2, neigMin: -12, neigMax: 40, halten: 1.6, abklingen: 0.55 };
/** Has a touch that started where it is now gone far enough to count as a drag? */
export const istZug = (dx, dy, schwelle = BLICK.schwelle) => Math.hypot(dx, dy) > schwelle;
/** A drag of (dx, dy) pixels: the bearing's change in degrees and the new tilt (finger down: looks up). */
export const blickZug = (dx, dy, neig = 0) => ({ kurs: -dx * BLICK.kursProPx, neig: Math.min(BLICK.neigMax, Math.max(BLICK.neigMin, neig - dy * BLICK.neigProPx)) });
/** The tilt after `dt` seconds with the finger up for `ruhe` seconds so far: held, then eased to 0. Returns { neig, ruhe }. */
export function blickRueckkehr(neig, ruhe, dt) {
  if (ruhe < BLICK.halten) return { neig, ruhe: ruhe + dt };
  const n = neig * Math.exp(-Math.max(0, dt) / BLICK.abklingen);
  return { neig: Math.abs(n) < 0.15 ? 0 : n, ruhe };
}
/** The pinch of two fingers: the distance now against before, as the factor for the camera's distance (spread: nearer). */
export const kneifFaktor = (vorher, jetzt) => (vorher > 1 && jetzt > 1 ? Math.min(1.5, Math.max(0.67, vorher / jetzt)) : 1);

/** Is this a touch screen? A coarse pointer, or ?touch=1 to try it on a desktop (?touch=0: never). */
export function istTouch(q, matchMedia = () => ({ matches: false })) {
  if (q.get('touch') === '1') return true;
  if (q.get('touch') === '0') return false;
  return matchMedia('(pointer: coarse)').matches;
}

// The help card: what the device in the hand does in the view one is in. `n`: the names printed on the pad's buttons.
const HILFE = {
  fahren: {
    titel: 'Fahren',
    tastatur: () => ['Pfeiltasten oder WASD: fahren (hoch fährt ins Bild)', 'Umschalt: sprinten', 'Ziehen: Kamera drehen · + und −, Mausrad: Zoomstufen', 'V: nächste Ansicht (Fahren, Iso, Überblick) · O: Überblick an oder aus'],
    controller: (n) => ['Linker Stick oder Steuerkreuz: fahren', 'Rechter Stick: Kamera drehen, näher und weiter', `${n.r}: sprinten`, `${n.nord}: nächste Ansicht · ${n.select}: Überblick an oder aus`],
    touch: () => ['Steuerkreuz unten links: fahren, je weiter außen, desto schneller', 'Rechts auf freie Fläche ziehen: Kamera drehen und neigen · zwei Finger: zoomen', 'Oben links: Überblick'],
  },
  iso: {
    titel: 'Iso',
    tastatur: () => ['Pfeiltasten oder WASD: fahren, in Bildschirmrichtung', 'Q und E: in Vierteln drehen', '+ und − oder Mausrad: Zoomstufen, bis über das ganze Viertel', 'Ziehen: verschieben', 'V: nächste Ansicht (Überblick) · O: Überblick an oder aus'],
    controller: (n) => ['Linker Stick oder Steuerkreuz: fahren, in Bildschirmrichtung', `${n.l} und ${n.r}: in Vierteln drehen · ${n.zr}: sprinten`, `${n.nord}: nächste Ansicht (Überblick) · ${n.select}: Überblick an oder aus`],
    touch: () => ['Steuerkreuz unten links: fahren', '＋ und －: zoomen · ⟲ und ⟳: drehen', 'Ziehen: verschieben'],
  },
  ueberblick: {
    titel: 'Überblick',
    tastatur: () => ['Pfeiltasten oder WASD, Ziehen: verschieben', '+ und −, Mausrad: Zoomstufen, bis die ganze Erde zu sehen ist', 'Q und E: drehen · R und F, Strg + Ziehen: kippen', 'V: nächste Ansicht (Fahren) · O: zurück in die vorige Ansicht'],
    controller: (n) => ['Linker Stick: verschieben', 'Rechter Stick: drehen und zoomen, bis die ganze Erde zu sehen ist', `${n.l} und ${n.r} halten: kippen`, `${n.nord}: nächste Ansicht (Fahren) · ${n.select}: zurück in die vorige Ansicht`],
    touch: () => ['Ein Finger: verschieben · zwei Finger: zoomen und kippen', 'Fahren oder Iso: zurück'],
  },
};
/** How a match starts and where the menu is, per device. */
const UEBERALL = {
  tastatur: () => ['Spiel starten: auf den Platz fahren, dann Enter', 'Esc: Menü (Wetter, Ton, Vollbild) · H: diese Hilfe'],
  controller: (n) => [`Spiel starten: auf den Platz fahren, dann ${n.ok}`, `${n.start}: Menü (Wetter, Ton, Vollbild)`],
  touch: () => ['Spiel starten: auf den Platz fahren, dann den gelben Knopf antippen', '☰ oben rechts: Menü (Wetter, Ton, Vollbild)'],
};
const STANDARD_NAMEN = { ok: 'A', nord: 'Y', west: 'X', r: 'RB', l: 'LB', zr: 'RT', zl: 'LT', start: 'MENÜ', select: 'VIEW' };
/** Which help card a view has. */
export const hilfeFuer = (ansicht) => HILFE[ansicht === 'fahren' || ansicht === 'iso' ? ansicht : 'ueberblick'];
/** The help card as HTML, for one device only ('tastatur' | 'controller' | 'touch'): the one in the hand. */
export function hilfeHtml(ansicht, geraet = 'tastatur', namen = STANDARD_NAMEN) {
  const h = hilfeFuer(ansicht), art = HILFE.fahren[geraet] ? geraet : 'tastatur';
  const liste = (z) => `<ul>${z.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  return `<h3>${h.titel}<button class="k zu" type="button" aria-label="Hilfe schließen">✕</button></h3>${liste(h[art](namen))}${liste(UEBERALL[art](namen))}`;
}

// ------------------------------------------------------------------ the page (browser)

/**
 * Wire the controls. `ansicht()` is the view now, `view(name)` changes it, `iso()` and `spieler()` the isometric view
 * and the figure (either may be null), `imSpiel()` whether a match runs, `geraet()` the device in the hand and the
 * names on its buttons ({ art, namen }). Returns { markiere() }: call it when the view may have changed.
 */
export function starteBedienung({ Q, ansicht, view, iso, spieler, imSpiel, geraet = () => ({ art: 'tastatur', namen: STANDARD_NAMEN }) }) {
  const $ = (id) => document.getElementById(id), body = document.body;
  const touch = istTouch(Q, (m) => window.matchMedia?.(m) ?? { matches: false });
  body.classList.toggle('touch', touch);
  // the workshop: ?werkstatt, or the switch in the menu (remembered on the device)
  const merke = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* private window */ } return null; };
  const schalter = $('werkstattAn'), werkstatt = (an) => { body.classList.toggle('werkstatt', an); if (schalter) schalter.checked = an; };
  werkstatt(Q.has('werkstatt') ? Q.get('werkstatt') !== '0' : merke('boni.werkstatt') === 'an');
  if (schalter) schalter.onchange = () => { werkstatt(schalter.checked); merke('boni.werkstatt', schalter.checked ? 'an' : 'aus'); };
  // the help card: for the device in the hand, closed with its own button (or Escape, or a tap beside it: rahmen.js)
  const hilfe = $('hilfe');
  const fuelle = () => { const g = geraet(); hilfe.innerHTML = hilfeHtml(ansicht(), touch && g.art === 'tastatur' ? 'touch' : g.art, g.namen); };
  const zeigeHilfe = (an) => { if (an) fuelle(); hilfe.hidden = !an; };
  hilfe.onclick = (ev) => { if (ev.target.closest('.zu')) zeigeHilfe(false); };
  // the isometric view's own buttons
  for (const b of document.querySelectorAll('[data-iso]')) b.onclick = () => { const [was, r] = b.dataset.iso.split(':'); iso()?.[was]?.(Number(r)); };
  // the overview on its own key: in, and back to the view before (davor: noted by markiere)
  let davor = 'fahren';
  const ueberblick = () => { if (!imSpiel()) view(ueberblickZiel(ansicht(), davor)); };
  // keys: V changes between driving and isometric, H the help. Not while typing in a field, not over the approach or the title.
  addEventListener('keydown', (ev) => {
    if (imSpiel() || ev.ctrlKey || ev.metaKey || ev.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target?.tagName ?? '')) return;
    if (['anflug', 'gelandet', 'laedt'].some((k) => body.classList.contains(k))) return;
    if (ev.key === 'v' || ev.key === 'V') view(naechsteAnsicht(ansicht()));
    else if ((ev.key === 'o' || ev.key === 'O') && !ev.repeat) ueberblick();
    else if (ev.key === 'h' || ev.key === 'H' || ev.key === '?') zeigeHilfe(hilfe.hidden);
  });
  // the pad: one finger on it drives; from the overview it starts driving. The knob follows the finger at once; the
  // figure comes up to speed and rolls out smoothly (glaette, PAD), so a quick thumb does not jerk it about
  const pad = $('fahrpad'), knauf = pad?.querySelector('.knauf'), pfeile = Object.fromEntries(['hoch', 'runter', 'links', 'rechts'].map((k) => [k, pad?.querySelector(`.${k}`)]));
  let finger = null, ziel = [0, 0], wert = [0, 0], laeuft = false, zuletzt = 0;
  const schritt = (jetzt) => {
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
    wert = glaette(wert, ziel, dt);
    spieler()?.beruehre(wert);
    if (wert[0] || wert[1] || ziel[0] || ziel[1]) requestAnimationFrame(schritt); else laeuft = false;
  };
  const treibe = () => { if (!laeuft) { laeuft = true; zuletzt = performance.now(); requestAnimationFrame(schritt); } };
  const setze = (ev) => {
    const r = pad.getBoundingClientRect(), radius = r.width / 2, dx = ev.clientX - (r.left + radius), dy = ev.clientY - (r.top + radius);
    const v = padRichtung(dx, dy, radius * PAD.reichweite);
    if ((v[0] || v[1]) && ansicht() !== 'fahren' && ansicht() !== 'iso') view('fahren');
    ziel = v; treibe();
    if (knauf) knauf.style.transform = `translate(${v[0] * radius * PAD.knaufweg}px, ${-v[1] * radius * PAD.knaufweg}px)`;
    const p = pfeileFuer(v); for (const [k, el] of Object.entries(pfeile)) el?.classList.toggle('leuchtet', p[k]);
  };
  const los = () => { finger = null; ziel = [0, 0]; treibe(); pad.classList.remove('an'); if (knauf) knauf.style.transform = ''; for (const el of Object.values(pfeile)) el?.classList.remove('leuchtet'); };
  pad?.addEventListener('pointerdown', (ev) => { finger = ev.pointerId; pad.setPointerCapture?.(ev.pointerId); pad.classList.add('an'); if (PAD.vibration) navigator.vibrate?.(PAD.vibration); setze(ev); ev.preventDefault(); });
  pad?.addEventListener('pointermove', (ev) => { if (ev.pointerId === finger) setze(ev); });
  for (const art of ['pointerup', 'pointercancel', 'lostpointercapture']) pad?.addEventListener(art, (ev) => { if (ev.pointerId === finger) los(); });
  // which view is on: its button lit, the help card follows it
  let war = null;
  return {
    markiere() {
      const jetzt = ansicht();
      if (jetzt === war) return;
      war = jetzt; if (jetzt === 'fahren' || jetzt === 'iso') davor = jetzt; body.dataset.ansicht = jetzt;
      for (const b of document.querySelectorAll('#ansicht [data-sicht]')) { const an = b.dataset.sicht === (jetzt === 'fahren' || jetzt === 'iso' ? jetzt : 'schraeg'); b.classList.toggle('an', an); b.setAttribute('aria-pressed', String(an)); }
      if (!hilfe.hidden) fuelle();
    },
    zeigeHilfe,
    ueberblick,
    touch,
  };
}
