// The controls on the picture: three views (Fahren, Iso, Überblick), the isometric view's own zoom and turn, a help
// card for the view one is in and the device in the hand, and on touch screens a pad of direction keys. Plus the workshop switch,
// which shows what only the makers need (all layers, coordinates, the test views).
// The upper part is pure (tests/bedienung.test.mjs), the lower part works the page.

/** The pad: how far from its middle the finger is, as [right, up] of length ≤ 1. `tot`: the dead middle, as a share of the radius. */
export function padRichtung(dx, dy, radius, tot = 0.18) {
  const l = Math.hypot(dx, dy) / radius;
  if (!(l > tot)) return [0, 0];
  const k = Math.min(1, (l - tot) / (1 - tot)) / l;
  return [(dx / radius) * k, (-dy / radius) * k];
}

/** The view the V key (and the pad's north button) changes to: driving and isometric swap, from anywhere else to driving. */
export const naechsteAnsicht = (jetzt) => (jetzt === 'fahren' ? 'iso' : 'fahren');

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
    tastatur: () => ['Pfeiltasten oder WASD: fahren (hoch fährt ins Bild)', 'Umschalt: sprinten', 'Ziehen: Kamera drehen · Mausrad: näher oder weiter', 'V: zur Iso-Ansicht'],
    controller: (n) => ['Linker Stick oder Steuerkreuz: fahren', 'Rechter Stick: Kamera drehen, näher und weiter', `${n.r}: sprinten · ${n.l}: Kamera hinter die Figur`, `${n.zl} halten: Überblick · ${n.zr} halten: umsehen`, `${n.nord}: zur Iso-Ansicht`],
    touch: () => ['Steuerkreuz unten links: fahren, je weiter außen, desto schneller', 'Auf den Boden tippen: dorthin fahren', 'Ein Finger ziehen: Kamera drehen · zwei Finger: zoomen'],
  },
  iso: {
    titel: 'Iso',
    tastatur: () => ['Pfeiltasten oder WASD: fahren, in Bildschirmrichtung', 'Q und E: in Vierteln drehen', '+ und − oder Mausrad: zoomen, bis über das ganze Viertel', 'Ziehen: verschieben', 'V: zurück zum Fahren'],
    controller: (n) => ['Linker Stick oder Steuerkreuz: fahren, in Bildschirmrichtung', `${n.r}: sprinten`, `${n.nord}: zurück zum Fahren`],
    touch: () => ['Steuerkreuz unten links: fahren', '＋ und －: zoomen · ⟲ und ⟳: drehen', 'Ziehen: verschieben'],
  },
  ueberblick: {
    titel: 'Überblick',
    tastatur: () => ['Ziehen: drehen und verschieben', 'Mausrad: zoomen · Strg + Ziehen: kippen', 'Pfeiltasten oder V: losfahren'],
    controller: () => ['Stick oder Steuerkreuz: losfahren'],
    touch: () => ['Ein Finger: drehen und verschieben · zwei Finger: zoomen und kippen', 'Steuerkreuz: losfahren'],
  },
};
/** How a match starts and where the menu is, per device. */
const UEBERALL = {
  tastatur: () => ['Spiel starten: auf den Platz fahren, dann Enter', 'Esc: Menü (Wetter, Ton, Vollbild) · H: diese Hilfe'],
  controller: (n) => [`Spiel starten: auf den Platz fahren, dann ${n.ok}`, `${n.start}: Menü (Wetter, Ton, Vollbild)`],
  touch: () => ['Spiel starten: auf den Platz fahren, dann den gelben Knopf antippen', '☰ oben rechts: Menü (Wetter, Ton, Vollbild)'],
};
const STANDARD_NAMEN = { ok: 'A', nord: 'Y', r: 'RB', l: 'LB', zr: 'RT', zl: 'LT', start: 'MENÜ' };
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
  // keys: V changes between driving and isometric, H the help. Not while typing in a field, not over the approach or the title.
  addEventListener('keydown', (ev) => {
    if (imSpiel() || ev.ctrlKey || ev.metaKey || ev.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target?.tagName ?? '')) return;
    if (['anflug', 'gelandet', 'laedt'].some((k) => body.classList.contains(k))) return;
    if (ev.key === 'v' || ev.key === 'V') view(naechsteAnsicht(ansicht()));
    else if (ev.key === 'h' || ev.key === 'H' || ev.key === '?') zeigeHilfe(hilfe.hidden);
  });
  // the pad: one finger on it drives; from the overview it starts driving
  const pad = $('fahrpad'), knauf = pad?.querySelector('.knauf');
  let finger = null;
  const setze = (ev) => {
    const r = pad.getBoundingClientRect(), radius = r.width / 2, dx = ev.clientX - (r.left + radius), dy = ev.clientY - (r.top + radius);
    const v = padRichtung(dx, dy, radius * 0.8);
    if ((v[0] || v[1]) && ansicht() !== 'fahren' && ansicht() !== 'iso') view('fahren');
    spieler()?.beruehre(v);
    if (knauf) knauf.style.transform = `translate(${v[0] * radius * 0.55}px, ${-v[1] * radius * 0.55}px)`;
  };
  const los = () => { finger = null; spieler()?.beruehre([0, 0]); if (knauf) knauf.style.transform = ''; };
  pad?.addEventListener('pointerdown', (ev) => { finger = ev.pointerId; pad.setPointerCapture?.(ev.pointerId); setze(ev); ev.preventDefault(); });
  pad?.addEventListener('pointermove', (ev) => { if (ev.pointerId === finger) setze(ev); });
  for (const art of ['pointerup', 'pointercancel', 'lostpointercapture']) pad?.addEventListener(art, (ev) => { if (ev.pointerId === finger) los(); });
  // which view is on: its button lit, the help card follows it
  let war = null;
  return {
    markiere() {
      const jetzt = ansicht();
      if (jetzt === war) return;
      war = jetzt; body.dataset.ansicht = jetzt;
      for (const b of document.querySelectorAll('#ansicht [data-sicht]')) { const an = b.dataset.sicht === (jetzt === 'fahren' || jetzt === 'iso' ? jetzt : 'schraeg'); b.classList.toggle('an', an); b.setAttribute('aria-pressed', String(an)); }
      if (!hilfe.hidden) fuelle();
    },
    zeigeHilfe,
    touch,
  };
}
