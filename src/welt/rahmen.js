// The frame of the world view's controls: one place for messages, one menu for what is needed less often, one line
// of help for the device in the hand. The rules are in docs/OBERFLAECHE-BEFUNDE.md ("aufgeräumt"): fixed places,
// one main action, nothing of the world on screen during a match.
// The upper part is pure (tests/rahmen.test.mjs), the lower part works the page.

/** How long a message stays, in milliseconds. An error stays until it is answered. */
export const MELDUNG = { dauer: 4500 };

/**
 * What kind of message a status text is: 'still' (nothing to show: the world is simply ready), 'fehler' (something
 * did not work: it stays, with a way to reload), 'lang' (loading: it stays until the next one), 'hinweis' (goes by itself).
 */
export function meldungArt(text) {
  const t = String(text ?? '').trim();
  if (!t || t === 'bereit' || t === '…' || /^LGLN-Dienst antwortet nicht/.test(t)) return 'still'; // (the aerial service is down: the own copy shows, nothing to do)
  if (/^Fehler|nicht geladen|nicht möglich|nicht verfügbar|nicht erzeugt|antwortet nicht|^Szene: |^Schmuck: |^Autos: |^Passanten: /.test(t)) return 'fehler';
  if (/^Lade |^Wechsel |^Keine 3D-Ansicht/.test(t)) return 'lang'; // (the last one leads on to the hall version by itself)
  return 'hinweis';
}

/** The names of a pad's buttons as they are printed on it: Nintendo letters, Xbox letters or PlayStation signs. */
export function padNamen(stil = 'xbox') {
  if (stil === 'nintendo') return { ok: 'A', nord: 'X', west: 'Y', r: 'R', l: 'L', zr: 'ZR', zl: 'ZL', start: 'START', select: '−' };
  if (stil === 'playstation') return { ok: 'Kreuz', nord: 'Dreieck', west: 'Quadrat', r: 'R1', l: 'L1', zr: 'R2', zl: 'L2', start: 'OPTIONS', select: 'SHARE' };
  return { ok: 'A', nord: 'Y', west: 'X', r: 'RB', l: 'LB', zr: 'RT', zl: 'LT', start: 'MENÜ', select: 'VIEW' };
}

/**
 * The one line of help for the device in the hand. `geraet`: 'tastatur' | 'maus' | 'controller' | 'touch'; `aufPlatz`: the
 * figure stands on the court (then the line says how the match starts). A touch screen gets none: its controls show.
 */
export function hinweisText({ geraet = 'tastatur', ansicht = 'fahren', aufPlatz = false, namen = padNamen(), aktion = '' } = {}) {
  if (geraet === 'touch') return '';
  const pad = geraet === 'controller';
  // the story's action button is on screen (e.g. „Graben“): the line names its key, it is what to do now
  if (aktion) return pad ? `${namen.ok}: ${aktion}` : `Leertaste: ${aktion}`;
  if (aufPlatz && (ansicht === 'fahren' || ansicht === 'iso')) return pad ? `${namen.ok}: Spiel starten` : 'Enter: Spiel starten';
  // The mouse can what the world's handlers do: drag (turn the camera when driving, move otherwise) and the wheel (zoom).
  if (geraet === 'maus') return ansicht === 'fahren' ? 'Ziehen: Kamera drehen · Mausrad: zoomen · V: Ansicht' : ansicht === 'iso' ? 'Ziehen: verschieben · Mausrad: zoomen · V: Ansicht' : 'Ziehen: verschieben · Mausrad: zoomen · Esc: Menü';
  if (ansicht === 'fahren' || ansicht === 'iso') return pad ? `Stick: fahren · ${namen.nord}: Ansicht · ${namen.start}: Menü` : 'Pfeiltasten: fahren · V: Ansicht · Esc: Menü';
  return pad ? `Stick: verschieben · ${namen.nord}: Ansicht · ${namen.start}: Menü` : 'Pfeiltasten, Ziehen: verschieben · V: Ansicht · Esc: Menü';
}

/**
 * The first-time line for a device: a little fuller than hinweisText (2-3 short items), only for the two walking views
 * and not for touch (its controls show). '' when there is none.
 */
export function einstiegText({ geraet = 'tastatur', ansicht = 'fahren', namen = padNamen() } = {}) {
  if (ansicht !== 'fahren' && ansicht !== 'iso') return '';
  if (geraet === 'controller') return `Linker Stick: fahren · ${namen.ok}: weiter · ${namen.nord}: Ansicht`;
  if (geraet === 'maus') return ansicht === 'fahren' ? 'Ziehen: Kamera drehen · Mausrad: zoomen · Pfeiltasten: fahren' : 'Ziehen: verschieben · Mausrad: zoomen · Pfeiltasten: fahren';
  if (geraet === 'tastatur') return 'Pfeiltasten: fahren · V: Ansicht · H: Hilfe';
  return '';
}

/**
 * The device a pointer event points to: 'maus' for a moving or pressing mouse, 'touch' for a finger or pen, null for
 * nothing (a tiny jiggle). Pointer events carry the type, so the mouse events a browser fakes after a touch never count.
 */
export function geraetAusZeiger({ pointerType = '', movementX = 0, movementY = 0, type = '' } = {}) {
  if (pointerType === 'touch' || pointerType === 'pen') return 'touch';
  if (pointerType !== 'mouse') return null;
  if (type === 'pointermove' && Math.hypot(movementX, movementY) < 2) return null;
  return 'maus';
}

/** Which devices have had their first-time line: read from the stored text (a JSON list; anything else is empty). */
export function gezeigteGeraete(roh) {
  try { const l = JSON.parse(roh ?? '[]'); return Array.isArray(l) ? l.filter((g) => typeof g === 'string') : []; } catch { return []; }
}
export const schonGezeigt = (roh, geraet) => gezeigteGeraete(roh).includes(geraet);
/** The stored text with `geraet` added. */
export const merkeGezeigt = (roh, geraet) => JSON.stringify([...new Set([...gezeigteGeraete(roh), geraet])]);
/** The storage key of the first-time lines. */
export const EINSTIEG_SCHLUESSEL = 'tauwetter.einstiegGezeigt';

/** The next row of a list of n, d steps on, round the ends. */
export const naechsteZeile = (i, n, d) => (n > 0 ? (((i + d) % n) + n) % n : 0);

/** The short line of sources that stays on screen; the full texts open behind it. */
export const QUELLEN_KURZ = '© GeoBasis-DE / LGLN · OpenStreetMap · EOX';

// ------------------------------------------------------------------ the page (browser)

/** The one place for messages. Returns melde(text): shows a status text by its kind (meldungArt). */
export function starteMeldung() {
  const feld = document.getElementById('meldung');
  let weg = null;
  return function melde(text) {
    const art = meldungArt(text);
    clearTimeout(weg);
    if (art === 'still') { if (!feld.classList.contains('fehler')) feld.hidden = true; return; }
    feld.classList.toggle('fehler', art === 'fehler');
    feld.textContent = text;
    if (art === 'fehler') {
      const neu = feld.appendChild(Object.assign(document.createElement('button'), { type: 'button', textContent: 'Neu laden' }));
      neu.onclick = () => location.reload();
      const zu = feld.appendChild(Object.assign(document.createElement('button'), { type: 'button', textContent: '✕' }));
      zu.setAttribute('aria-label', 'Meldung schließen');
      zu.onclick = () => { feld.classList.remove('fehler'); feld.hidden = true; };
    }
    feld.hidden = false;
    if (art === 'hinweis') weg = setTimeout(() => { feld.hidden = true; }, MELDUNG.dauer);
  };
}

/**
 * Wire the frame. `ton`: { an(): boolean, setze(an) }; `musik`: the same for the music (or null); `anflug()`: show the approach again; `zeigeHilfe(an)`: the
 * help card (bedienung.js); `zustand()`: { ansicht, aufPlatz, imSpiel }.
 * Returns { menue: { offen, zeige(an), schritt(d), druecke() }, geraet(art, namen?), frisch(), geraetJetzt, namen }.
 */
export function starteRahmen({ ton, musik = null, anflug, zeigeHilfe, zustand }) {
  const $ = (id) => document.getElementById(id), body = document.body;
  // ---- the menu
  const menue = $('menue'), knopf = $('menueKnopf'), wx = $('wx');
  const zeilen = () => [...menue.querySelectorAll('button.zeile, select, summary, #ebenen input, #werkstattAn')].filter((e) => e.offsetParent !== null && !e.disabled);
  function zeigeMenue(an, { fokus = false } = {}) {
    menue.hidden = !an;
    knopf.setAttribute('aria-expanded', String(an));
    knopf.classList.toggle('an', an);
    if (an) { if (wx) wx.hidden = true; zeigeHilfe(false); auffrischen(); if (fokus) zeilen()[0]?.focus(); }
  }
  const vollbildGeht = () => !!(document.documentElement.requestFullscreen && document.fullscreenEnabled !== false);
  function auffrischen() {
    const an = ton.an();
    $('tonWert').textContent = an ? 'an' : 'aus';
    menue.querySelector('[data-menue="ton"]').setAttribute('aria-pressed', String(an));
    const m = menue.querySelector('[data-menue="musik"]'); // (the world's music: welt.html only)
    if (m) { m.hidden = !musik; if (musik) { $('musikWert').textContent = musik.an() ? 'an' : 'aus'; m.setAttribute('aria-pressed', String(musik.an())); } }
    const voll = !!document.fullscreenElement, v = menue.querySelector('[data-menue="vollbild"]');
    v.hidden = !vollbildGeht();
    // (D4, P35) the weather has its button in the top row: the menu row only stands in when that button is not there
    const wetterZeile = $('wetterZeile'), wxKnopf = $('wxBtn');
    if (wetterZeile) wetterZeile.hidden = !!wxKnopf && !wxKnopf.hidden;
    $('vollbildWert').textContent = voll ? 'an' : 'aus';
    v.setAttribute('aria-pressed', String(voll));
  }
  knopf.onclick = () => zeigeMenue(menue.hidden);
  const tun = {
    hilfe: () => { zeigeMenue(false); zeigeHilfe(true); },
    wetter: () => { zeigeMenue(false); if (wx) { wx.hidden = true; $('wxBtn')?.click(); } },
    ton: () => { ton.setze(!ton.an()); auffrischen(); },
    musik: () => { musik?.setze(!musik.an()); auffrischen(); },
    vollbild: () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}); },
    anflug: () => anflug(),
    // the family photo (src/rpg/familienfoto.js, the story's): a missing file or a fault is silent
    familienfoto: () => { zeigeMenue(false); import('../rpg/familienfoto.js').then((m) => m.zeigeFamilienfoto()).catch(() => {}); },
    // the sources and licences: in the menu, not over the picture all the time (the title shows the short line)
    quellen: () => {
      zeigeMenue(false); zeigeHilfe(false);
      const h = $('hilfe'); if (!h) return;
      const zeile = (t) => `<li>${t}</li>`;
      h.innerHTML = `<h3>Quellen und Lizenzen <button class="k zu" type="button" aria-label="Schließen">✕</button></h3><ul>${[
        'Gebäude (3D-Gebäudemodell LoD2), Nutzung (ALKIS), Luftbild: © GeoBasis-DE / LGLN 2026, CC BY 4.0, Daten geändert',
        'Straßen, Wege, Bäume, Landmaske: © OpenStreetMap-Mitwirkende, ODbL',
        'Satellitenbild der Erde: EOX Sentinel-2 cloudless (enthält veränderte Copernicus-Sentinel-2-Daten), CC BY 4.0',
        'Deutschland-Decke im Anflug: Grenze Natural Earth (gemeinfrei); Städte nach den Nachtlichtern, NASA Earth Observatory / NOAA NCEI, Black Marble 2016, über NASA EOSDIS GIBS',
        ...($('quellenGoogle')?.textContent ? [`3D-Kacheln: ${$('quellenGoogle').textContent.replace(/^ · /, '')}`] : []),
      ].map(zeile).join('')}</ul>`;
      h.querySelector('.zu').onclick = () => { h.hidden = true; };
      h.hidden = false;
    },
  };
  for (const b of menue.querySelectorAll('[data-menue]')) b.onclick = () => tun[b.dataset.menue]?.();
  document.addEventListener('fullscreenchange', auffrischen);
  // the weather button and the menu share one place: opening one closes the other and the help
  $('wxBtn')?.addEventListener('click', () => { zeigeMenue(false); zeigeHilfe(false); }, true);
  // a tap beside an open box closes it; so does Escape (which otherwise opens the menu)
  const offene = () => [menue, wx, $('hilfe')].filter((e) => e && !e.hidden);
  document.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest?.('#menue, #wx, #hilfe, #obenRechts')) return;
    if (!menue.hidden) zeigeMenue(false);
    if (wx && !wx.hidden) wx.hidden = true;
    zeigeHilfe(false);
  });
  addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const z = zustand();
    if (z.imSpiel || body.classList.contains('anflug') || body.classList.contains('gelandet') || body.classList.contains('laedt')) return;
    if (offene().length) { zeigeMenue(false); if (wx) wx.hidden = true; zeigeHilfe(false); knopf.blur(); document.activeElement?.blur?.(); }
    else zeigeMenue(true, { fokus: true });
  });
  // ---- the line for the device in the hand
  const zeile = $('hinweis');
  let art = 'tastatur', namen = padNamen(), aus = null, gezeigt = '';
  const speicher = (() => { try { return localStorage; } catch { return null; } })();
  const spielbar = () => !['anflug', 'gelandet', 'laedt', 'imspiel'].some((k) => body.classList.contains(k));
  function frisch(dauer = 9000) {
    const z = zustand();
    const aktion = z.imSpiel ? '' : aktionName();
    let text = z.imSpiel ? '' : hinweisText({ geraet: art, ansicht: z.ansicht, aufPlatz: z.aufPlatz, namen, aktion });
    if (aktion && text) dauer = 0; // the action stays named as long as it can be done
    // the first time a device is used in the playable world: a fuller line, once per device
    if (text && !aktion && spielbar() && !z.aufPlatz) {
      const roh = (() => { try { return speicher?.getItem(EINSTIEG_SCHLUESSEL); } catch { return null; } })();
      const erst = einstiegText({ geraet: art, ansicht: z.ansicht, namen });
      if (erst && !schonGezeigt(roh, art)) {
        text = erst; dauer = 14000;
        try { speicher?.setItem(EINSTIEG_SCHLUESSEL, merkeGezeigt(roh, art)); } catch { /* storage may be blocked */ }
      }
    }
    if (text === gezeigt && zeile.classList.contains('an')) return;
    gezeigt = text; zeile.textContent = text;
    clearTimeout(aus);
    zeile.classList.toggle('an', !!text);
    if (text && dauer) aus = setTimeout(() => zeile.classList.remove('an'), dauer);
  }
  // the story's action button (#spielstart with its own text, e.g. „Graben ▶“); the match button „Spiel starten“ has its own line
  const startKnopf = $('spielstart');
  function aktionName() {
    if (!startKnopf || startKnopf.style.display === 'none' || !startKnopf.style.display) return '';
    const t = startKnopf.textContent.replace(/\s*▶\s*$/, '').trim();
    return t && !/^Spiel starten/.test(t) ? t : '';
  }
  if (startKnopf && typeof MutationObserver !== 'undefined') new MutationObserver(() => frisch()).observe(startKnopf, { attributes: true, attributeFilter: ['style'], childList: true, characterData: true, subtree: true });
  function geraet(neu, neueNamen = null) {
    const anders = neu !== art || (neueNamen && neueNamen.ok + neueNamen.nord !== namen.ok + namen.nord);
    art = neu; if (neueNamen) namen = neueNamen;
    if (anders) { gezeigt = ''; frisch(); }
  }
  addEventListener('keydown', (ev) => { if (!ev.repeat && !['Shift', 'Control', 'Alt', 'Meta'].includes(ev.key)) geraet('tastatur'); });
  addEventListener('touchstart', () => geraet('touch'), { passive: true });
  for (const t of ['pointermove', 'pointerdown']) addEventListener(t, (ev) => { const g = geraetAusZeiger(ev); if (g && g !== art) geraet(g); }, { passive: true });
  addEventListener('wheel', (ev) => { if (art !== 'maus' && !ev.ctrlKey) geraet('maus'); }, { passive: true });
  auffrischen();
  return {
    frisch, geraet,
    get geraetJetzt() { return art; }, get namen() { return namen; },
    menue: {
      get offen() { return !menue.hidden; },
      zeige: zeigeMenue,
      /** the controller walks the rows: d = ±1 */
      schritt(d) { const z = zeilen(); if (!z.length) return; z[naechsteZeile(Math.max(0, z.indexOf(document.activeElement)), z.length, z.includes(document.activeElement) ? d : 0)].focus(); },
      /** the controller presses the row under the cursor; a choice steps to its next entry */
      druecke() {
        const e = document.activeElement;
        if (!e || !menue.contains(e)) return;
        if (e.tagName === 'SELECT') { e.selectedIndex = naechsteZeile(e.selectedIndex, e.options.length, 1); e.dispatchEvent(new Event('change', { bubbles: true })); }
        else e.click();
      },
    },
  };
}
