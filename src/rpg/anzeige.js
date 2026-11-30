// Die Anzeige der Geschichte (docs/rpg/PHASE1_ARCHITEKTUR.md): Dialogbox, Figurenwahl, Missionsmeldung. DOM wie die
// Menüs (css/rpg.css), unabhängig von jeder Mission: Was sie zeigt, kommt vom Dialog (dialog.js) und vom Adapter.
// Bedienung: Leertaste, Enter oder Tippen; das erste Drücken zeigt den ganzen Satz, das zweite geht weiter. Wahl mit
// Pfeilen und Enter oder Tippen. Weniger Bewegung (prefers-reduced-motion): der Satz steht sofort da.

const ruhig = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const el = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder); return e; };

/**
 * The dialogue box. zeige({ name, bild (URL or null), text, wahl: [{ text, i }] }) shows a node, typing the text;
 * `beiWeiter()` and `beiWahl(i)` say what the player did. `tempo`: letters per second (0: at once).
 */
export function dialogBox({ eltern = document.body, beiWeiter = () => {}, beiWahl = () => {}, tempo = 45 } = {}) {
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
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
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
    zeige({ name: n, bild: b, text: t, wahl: w = [] }) {
      offen = true; box.hidden = false; requestAnimationFrame(() => box.classList.remove('zu'));
      name.textContent = n ?? ''; name.hidden = !n;
      box.classList.toggle('ohneBild', !b);
      if (b && b !== letztesBild) { bild.src = b; bild.classList.remove('neu'); void bild.offsetWidth; bild.classList.add('neu'); }
      bild.hidden = !b; letztesBild = b ?? '';
      wahl.replaceChildren(...w.map((x) => el('button', { type: 'button', textContent: x.text, onclick: () => beiWahl(x.i) })));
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
 * hoehe (one frame in pixels), name (default name) }], `frage` the heading, `spaeter` a line about what comes later.
 * Resolves with { figur, name } when confirmed. Keyboard: arrows choose, Enter confirms; touch: tap, then the button.
 */
export function figurenWahl({ eltern = document.body, karten, frage = 'Wer bist du?', spaeter = '' }) {
  return new Promise((fertig) => {
    let wahl = 0;
    const nameFeld = el('input', { type: 'text', maxLength: 24, autocomplete: 'off', placeholder: 'Name' });
    const ok = el('button', { type: 'button', className: 'haupt', textContent: 'Das bin ich ▶' });
    const knoepfe = karten.map((k, i) => {
      const s = Math.max(1, Math.floor(150 / k.hoehe)); // whole pixels, as large as the card allows
      const vorschau = el('div', { className: 'vorschau' });
      const fig = el('div', { className: `rpg-pixel ${k.bilder > 1 ? 'lauf' : ''}` });
      Object.assign(fig.style, { width: `${k.breite * s}px`, height: `${k.hoehe * s}px`, backgroundImage: `url("${k.bild}")`, backgroundSize: `${k.breite * k.bilder * s}px ${k.hoehe * s}px` });
      fig.style.setProperty('--ende', `-${k.breite * k.bilder * s}px`);
      fig.style.animationTimingFunction = `steps(${k.bilder})`;
      vorschau.append(fig);
      const b = el('button', { type: 'button', className: 'karte', role: 'radio' }, vorschau, el('b', { textContent: k.titel }), el('small', { textContent: k.unter ?? '' }));
      b.addEventListener('click', () => waehle(i));
      return b;
    });
    const waehle = (i) => { wahl = i; knoepfe.forEach((b, j) => b.setAttribute('aria-checked', String(j === i))); nameFeld.value = karten[i].name ?? ''; nameFeld.placeholder = karten[i].titel; };
    const tafel = el('div', { className: 'tafel', role: 'dialog', ariaLabel: frage },
      el('h2', { textContent: frage }), el('div', { className: 'karten', role: 'radiogroup' }, ...knoepfe),
      el('div', { className: 'unten' }, el('label', {}, 'Name', nameFeld), ok), spaeter ? el('div', { className: 'spaeter', textContent: spaeter }) : '');
    const huelle = el('div', { id: 'rpgWahl' }, tafel);
    const taste = (e) => {
      if (e.target === nameFeld && e.code !== 'Enter') return;
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { waehle((wahl + (e.code === 'ArrowRight' ? 1 : -1) + karten.length) % karten.length); knoepfe[wahl].focus(); }
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); ok.click(); }
      else return;
      e.stopPropagation();
    };
    addEventListener('keydown', taste, true);
    ok.addEventListener('click', () => { removeEventListener('keydown', taste, true); huelle.remove(); fertig({ figur: karten[wahl].id, name: nameFeld.value.trim() }); });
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
