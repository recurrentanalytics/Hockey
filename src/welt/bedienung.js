// The controls on the picture: three views (Fahren, Iso, Überblick), the isometric view's own zoom and turn, a help
// card for the view one is in, and on touch screens a pad of direction keys to drive with. Plus the workshop switch,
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

const HILFE = {
  fahren: {
    titel: 'Fahren',
    tastatur: ['Pfeiltasten oder WASD: fahren (hoch fährt ins Bild)', 'Umschalt: sprinten', 'Ziehen: Kamera drehen · Mausrad: näher oder weiter', 'V: zur isometrischen Ansicht'],
    controller: ['Linker Stick oder Steuerkreuz: fahren', 'Rechter Stick: Kamera drehen, näher und weiter', 'R: sprinten · L: Kamera hinter die Figur', 'ZL halten: Überblick · ZR halten: umsehen', 'Y (oben): zur isometrischen Ansicht'],
    touch: ['Steuerkreuz unten links: fahren, je weiter außen, desto schneller', 'Auf den Boden tippen: dorthin fahren', 'Ein Finger ziehen: Kamera drehen · zwei Finger: zoomen'],
  },
  iso: {
    titel: 'Isometrisch',
    tastatur: ['Pfeiltasten oder WASD: fahren, in Bildschirmrichtung', 'Q und E: in Vierteln drehen', '+ und − oder Mausrad: zoomen, bis über das ganze Viertel', 'Ziehen: verschieben', 'V: zurück zum Fahren'],
    controller: ['Linker Stick oder Steuerkreuz: fahren, in Bildschirmrichtung', 'R: sprinten', 'Y (oben): zurück zum Fahren'],
    touch: ['Steuerkreuz unten links: fahren', '＋ und －: zoomen · ⟲ und ⟳: drehen', 'Ziehen: verschieben'],
  },
  ueberblick: {
    titel: 'Überblick',
    tastatur: ['Ziehen: drehen und verschieben', 'Mausrad: zoomen · Strg + Ziehen: kippen', 'Pfeiltasten oder V: losfahren'],
    controller: ['Stick oder Steuerkreuz: losfahren'],
    touch: ['Ein Finger: drehen und verschieben · zwei Finger: zoomen und kippen', 'Steuerkreuz: losfahren'],
  },
};
/** Which help card a view has. */
export const hilfeFuer = (ansicht) => HILFE[ansicht === 'fahren' || ansicht === 'iso' ? ansicht : 'ueberblick'];
/** The help card as HTML: the touch screen's part first on a touch screen. */
export function hilfeHtml(ansicht, touch = false) {
  const h = hilfeFuer(ansicht), liste = (t, z) => `<h4>${t}</h4><ul>${z.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  const teile = [['Tastatur und Maus', h.tastatur], ['Controller', h.controller], ['Touch', h.touch]];
  if (touch) teile.unshift(teile.pop());
  return `<h3>${h.titel}</h3>${teile.map(([t, z]) => liste(t, z)).join('')}<h4>Überall</h4><ul><li>H: diese Hilfe · ⚙ oben links: Szene, Google-3D, Schatten</li></ul>`;
}

// ------------------------------------------------------------------ the page (browser)

/**
 * Wire the controls. `ansicht()` is the view now, `view(name)` changes it, `iso()` and `spieler()` the isometric view
 * and the figure (either may be null), `imSpiel()` whether a match runs. Returns { markiere() }: call it when the view
 * may have changed.
 */
export function starteBedienung({ Q, ansicht, view, iso, spieler, imSpiel }) {
  const $ = (id) => document.getElementById(id), body = document.body;
  const touch = istTouch(Q, (m) => window.matchMedia?.(m) ?? { matches: false });
  body.classList.toggle('touch', touch);
  // the workshop: ?werkstatt, or the switch in the settings (remembered on the device)
  const merke = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* private window */ } return null; };
  const schalter = $('werkstattAn'), werkstatt = (an) => { body.classList.toggle('werkstatt', an); if (schalter) schalter.checked = an; };
  werkstatt(Q.has('werkstatt') ? Q.get('werkstatt') !== '0' : merke('boni.werkstatt') === 'an');
  if (schalter) schalter.onchange = () => { werkstatt(schalter.checked); merke('boni.werkstatt', schalter.checked ? 'an' : 'aus'); };
  // the help card
  const hilfe = $('hilfe'), hilfeKnopf = $('hilfeKnopf');
  const zeigeHilfe = (an) => { hilfe.hidden = !an; hilfeKnopf?.classList.toggle('an', an); hilfeKnopf?.setAttribute('aria-expanded', String(an)); if (an) hilfe.innerHTML = hilfeHtml(ansicht(), touch); };
  if (hilfeKnopf) hilfeKnopf.onclick = () => zeigeHilfe(hilfe.hidden);
  hilfe.onclick = () => zeigeHilfe(false);
  // the isometric view's own buttons
  for (const b of document.querySelectorAll('[data-iso]')) b.onclick = () => { const [was, r] = b.dataset.iso.split(':'); iso()?.[was]?.(Number(r)); };
  // keys: V changes between driving and isometric, H the help
  addEventListener('keydown', (ev) => {
    if (imSpiel() || ev.ctrlKey || ev.metaKey || ev.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target?.tagName ?? '')) return;
    if (ev.key === 'v' || ev.key === 'V') view(naechsteAnsicht(ansicht()));
    else if (ev.key === 'h' || ev.key === 'H' || ev.key === '?') zeigeHilfe(hilfe.hidden);
    else if (ev.key === 'Escape' && !hilfe.hidden) zeigeHilfe(false);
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
      for (const b of document.querySelectorAll('#bedien [data-sicht]')) b.classList.toggle('an', b.dataset.sicht === (jetzt === 'fahren' || jetzt === 'iso' ? jetzt : 'schraeg'));
      if (!hilfe.hidden) hilfe.innerHTML = hilfeHtml(jetzt, touch);
    },
    zeigeHilfe,
    touch,
  };
}
