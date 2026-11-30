// Die Anzeige der Geschichte (docs/rpg/PHASE1_ARCHITEKTUR.md): Dialogbox, Figurenwahl, Missionsmeldung. DOM wie die
// Menüs (css/rpg.css), unabhängig von jeder Mission: Was sie zeigt, kommt vom Dialog (dialog.js) und vom Adapter.
// Bedienung: Leertaste, Enter oder Tippen; das erste Drücken zeigt den ganzen Satz, das zweite geht weiter. Wahl mit
// Pfeilen und Enter oder Tippen. Weniger Bewegung (prefers-reduced-motion): der Satz steht sofort da.

const ruhig = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const el = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder); return e; };

/** The keys that move a conversation on, unless the player chose another (einstellen({ tasten })). */
export const STANDARD_TASTEN = ['Space', 'Enter', 'NumpadEnter'];

/**
 * The dialogue box. zeige({ name, bild (URL or null), text, wahl: [{ text, i }], art }) shows a node, typing the text;
 * `beiWeiter()` and `beiWahl(i)` say what the player did, `beiAbbruch()` that they want to leave (Escape; only used
 * where the conversation allows it). `tempo`: letters per second (0: at once); `tasten`: the keys that move on.
 * einstellen({ tempo, tasten }) changes both later (the player's settings).
 */
export function dialogBox({ eltern = document.body, beiWeiter = () => {}, beiWahl = () => {}, beiAbbruch = null, tempo = 45, tasten = STANDARD_TASTEN } = {}) {
  const bild = el('img', { className: 'rpg-pixel', alt: '' }), name = el('div', { className: 'name' }), text = el('div', { className: 'text', role: 'status' });
  const wahl = el('div', { className: 'wahl' }), weiter = el('div', { className: 'weiter', textContent: '▼' });
  const kasten = el('div', { className: 'kasten' }, el('div', { className: 'bild' }, bild), name, text, wahl, weiter);
  const box = el('div', { id: 'rpgDialog', hidden: true }, kasten);
  eltern.append(box);
  let voll = '', zeichen = 0, uhr = null, offen = false, letztesBild = '';
  const fertigTippen = () => { clearInterval(uhr); uhr = null; text.textContent = voll; box.classList.remove('tippt'); wahl.hidden = false; wahl.querySelector('button')?.focus({ preventScroll: true }); };
  const druck = () => { if (!offen) return; if (uhr) fertigTippen(); else if (!wahl.children.length) beiWeiter(); };
  kasten.addEventListener('click', (e) => { if (!e.target.closest('.wahl')) druck(); });
  const taste = (e) => {
    if (!offen) return;
    if (e.code === 'Escape' && beiAbbruch) { e.preventDefault(); e.stopPropagation(); beiAbbruch(); return; }
    if (tasten.includes(e.code)) {
      if (e.target.closest?.('#rpgDialog .wahl') && !uhr) return; // (a choice button: its own click)
      e.preventDefault(); e.stopPropagation(); druck();
    } else if (wahl.children.length && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
      const b = [...wahl.children], i = b.indexOf(document.activeElement);
      b[(i + (e.code === 'ArrowDown' ? 1 : -1) + b.length) % b.length]?.focus(); e.preventDefault(); e.stopPropagation();
    }
  };
  addEventListener('keydown', taste, true);
  return {
    get offen() { return offen; },
    /** The player's settings: letters per second (0: at once) and the keys that move on. */
    einstellen({ tempo: t, tasten: k } = {}) { if (Number.isFinite(t) && t >= 0) tempo = t; if (Array.isArray(k) && k.length) tasten = k; },
    get tippt() { return !!uhr; },
    zeige({ name: n, bild: b, text: t, wahl: w = [], art = null }) {
      box.dataset.art = art ?? '';
      offen = true; box.hidden = false; requestAnimationFrame(() => box.classList.remove('zu'));
      name.textContent = n ?? ''; name.hidden = !n;
      box.classList.toggle('ohneBild', !b);
      if (b && b !== letztesBild) { bild.src = b; bild.classList.remove('neu'); void bild.offsetWidth; bild.classList.add('neu'); }
      bild.hidden = !b; letztesBild = b ?? '';
      // (an answer's click must not reach the box as well: the button is gone by then, and the box would move on)
      wahl.replaceChildren(...w.map((x) => el('button', { type: 'button', textContent: x.text, onclick: (e) => { e.stopPropagation(); beiWahl(x.i); } })));
      wahl.hidden = true; voll = t ?? ''; zeichen = 0; clearInterval(uhr);
      if (!tempo || ruhig()) { fertigTippen(); return; }
      box.classList.add('tippt'); text.textContent = '';
      uhr = setInterval(() => { zeichen += 1; text.textContent = voll.slice(0, zeichen); if (zeichen >= voll.length) fertigTippen(); }, 1000 / tempo);
    },
    verstecke() { offen = false; clearInterval(uhr); uhr = null; box.classList.add('zu'); setTimeout(() => { if (!offen) box.hidden = true; }, 200); },
    entferne() { removeEventListener('keydown', taste, true); box.remove(); },
  };
}

/**
 * The character choice. `karten`: [{ id, titel, unter, bild (URL of a walk strip or a still), bilder (frames), breite,
 * hoehe (one frame in pixels), name (default name), editor, vorschau }]. A card with `editor` ({ basen: [{ id, titel }],
 * gruppen: { haar: [{ name, farbe, titel }] , … }, start: { … } }) opens the creator below the cards; `vorschau(aussehen)`
 * gives { bild, bilder, breite, hoehe } for the changed look. Resolves with { figur, name, aussehen } when confirmed.
 * Keyboard: arrows choose a card, Tab reaches the creator, Enter confirms; touch: tap, then the button.
 */
export function figurenWahl({ eltern = document.body, karten, frage = 'Wer bist du?', spaeter = '', geschwister = null }) {
  const GRUPPEN = { basis: 'Grundfigur', haar: 'Haare', jacke: 'Jacke', muetze: 'Mütze' };
  return new Promise((fertig) => {
    let wahl = 0, aussehen = {};
    const nameFeld = el('input', { type: 'text', maxLength: 24, autocomplete: 'off', placeholder: 'Name' });
    // alone: the sibling who stays at home (geschwister(karte, aussehen) → { id, titel, name, platzhalter } | null)
    const gFeld = el('input', { type: 'text', maxLength: 24, autocomplete: 'off' }), gTitel = el('span'), gZeile = el('label', { className: 'geschwister', hidden: true }, gTitel, gFeld);
    let gJetzt = null;
    const geschwisterNeu = () => {
      const g = geschwister?.(karten[wahl], karten[wahl].editor ? aussehen : {}) ?? null;
      if (g?.id !== gJetzt?.id) { gFeld.value = g?.name ?? ''; }
      gJetzt = g; gZeile.hidden = !g; if (g) { gTitel.textContent = g.titel; gFeld.placeholder = g.platzhalter ?? ''; }
    };
    const ok = el('button', { type: 'button', className: 'haupt', textContent: 'Das bin ich ▶' });
    const figuren = [];
    const setzeVorschau = (fig, k) => {
      const sk = Math.max(1, Math.floor(150 / k.hoehe)); // whole pixels, as large as the card allows
      Object.assign(fig.style, { width: `${k.breite * sk}px`, height: `${k.hoehe * sk}px`, backgroundImage: `url("${k.bild}")`, backgroundSize: `${k.breite * k.bilder * sk}px ${k.hoehe * sk}px` });
      fig.style.setProperty('--ende', `-${k.breite * k.bilder * sk}px`); fig.style.animationTimingFunction = `steps(${k.bilder})`;
      fig.className = `rpg-pixel ${k.bilder > 1 ? 'lauf' : ''}`;
    };
    const knoepfe = karten.map((k, i) => {
      const fig = el('div'); figuren.push(fig); setzeVorschau(fig, k);
      const b = el('button', { type: 'button', className: 'karte', role: 'radio' }, el('div', { className: 'vorschau' }, fig), el('b', { textContent: k.titel }), el('small', { textContent: k.unter ?? '' }));
      b.addEventListener('click', () => waehle(i));
      return b;
    });
    const editor = el('div', { className: 'editor', hidden: true });
    const neuZeichnen = async () => { const k = karten[wahl]; if (k.vorschau) setzeVorschau(figuren[wahl], { ...k, ...(await k.vorschau(aussehen)) }); };
    const baueEditor = (k) => {
      if (!k.editor) { editor.hidden = true; editor.replaceChildren(); return; }
      aussehen = { ...(k.editor.start ?? {}) };
      const reihe = (gruppe, optionen, alsFarbe) => el('div', { className: 'reihe', role: 'radiogroup', ariaLabel: GRUPPEN[gruppe] ?? gruppe },
        el('span', { textContent: GRUPPEN[gruppe] ?? gruppe }),
        ...optionen.map((o) => {
          const b = el('button', { type: 'button', role: 'radio', title: o.titel ?? o.name, ariaLabel: o.titel ?? o.name, className: alsFarbe ? 'farbe' : 'wort', textContent: alsFarbe ? '' : o.titel });
          if (alsFarbe) b.style.background = o.farbe;
          b.setAttribute('aria-checked', String(aussehen[gruppe] === (o.id ?? o.name)));
          b.addEventListener('click', () => { aussehen[gruppe] = o.id ?? o.name; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); neuZeichnen(); geschwisterNeu(); });
          return b;
        }));
      editor.replaceChildren(
        ...(k.editor.basen?.length > 1 ? [reihe('basis', k.editor.basen, false)] : []),
        ...Object.entries(k.editor.gruppen ?? {}).map(([g, o]) => reihe(g, o, true)),
        k.editor.spaeter ? el('small', { className: 'spaeter', textContent: k.editor.spaeter }) : '');
      editor.hidden = false; neuZeichnen();
    };
    const waehle = (i) => {
      wahl = i; knoepfe.forEach((b, j) => b.setAttribute('aria-checked', String(j === i)));
      nameFeld.value = karten[i].name ?? ''; nameFeld.placeholder = karten[i].titel; baueEditor(karten[i]); geschwisterNeu();
    };
    const tafel = el('div', { className: 'tafel', role: 'dialog', ariaLabel: frage },
      el('h2', { textContent: frage }), el('div', { className: 'karten', role: 'radiogroup' }, ...knoepfe), editor,
      el('div', { className: 'unten' }, el('label', {}, 'Name', nameFeld), gZeile, ok), spaeter ? el('div', { className: 'spaeter', textContent: spaeter }) : '');
    const huelle = el('div', { id: 'rpgWahl' }, tafel);
    const taste = (e) => {
      if ((e.target === nameFeld || e.target === gFeld) && e.code !== 'Enter') return;
      if (e.target.closest?.('.editor') && e.code !== 'Enter') return; // (the creator's buttons: Tab and Space as usual)
      if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && e.target.closest?.('.karten, .tafel > h2') !== null) { waehle((wahl + (e.code === 'ArrowRight' ? 1 : -1) + karten.length) % karten.length); knoepfe[wahl].focus(); }
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); ok.click(); }
      else return;
      e.stopPropagation();
    };
    addEventListener('keydown', taste, true);
    ok.addEventListener('click', () => { removeEventListener('keydown', taste, true); huelle.remove(); fertig({ figur: karten[wahl].id, name: nameFeld.value.trim(), aussehen: karten[wahl].editor ? { ...aussehen } : {}, geschwister: gJetzt ? { id: gJetzt.id, name: gFeld.value.trim() } : null }); });
    eltern.append(huelle); waehle(0); knoepfe[0].focus({ preventScroll: true });
  });
}

/** The mission note: a title and a line, top middle, for `sekunden`. */
export function meldung({ eltern = document.body, titel, zeile, sekunden = 4.5 }) {
  document.getElementById('rpgMeldung')?.remove();
  const m = el('div', { id: 'rpgMeldung', role: 'status' }, el('b', { textContent: titel }), el('span', { textContent: zeile }));
  eltern.append(m);
  setTimeout(() => m.classList.add('weg'), sekunden * 1000); setTimeout(() => m.remove(), sekunden * 1000 + 500);
}
