// Die Anzeige der Geschichte (docs/rpg/PHASE1_ARCHITEKTUR.md): Dialogbox, Figurenwahl, Missionsmeldung. DOM wie die
// Menüs (css/rpg.css), unabhängig von jeder Mission: Was sie zeigt, kommt vom Dialog (dialog.js) und vom Adapter.
// Bedienung: Leertaste, Enter oder Tippen; das erste Drücken zeigt den ganzen Satz, das zweite geht weiter. Wahl mit
// Pfeilen und Enter oder Tippen. Mit dem Gamepad (`pad(flanken)`, steuerpult.js): A weiter, oben und unten wählen.
// Weniger Bewegung (prefers-reduced-motion): der Satz steht sofort da.
import { ALTER, altersZahl, massVonAlter } from './figuren.js';
import { RASTER, anfang, schritt } from './bildtastatur.js';
import { vorschlaege, markiere, zerlege, nummernSchritt } from './vorschlaege.js';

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
    /** A gamepad's buttons just pressed (steuerpult.js, flanken): A goes on or takes the answer in focus, up and down choose. */
    pad(f) {
      if (!offen) return false;
      const b = [...wahl.children];
      if (b.length && !uhr && (f.hoch || f.runter)) { const i = b.indexOf(document.activeElement); b[(i + (f.runter ? 1 : -1) + b.length) % b.length]?.focus(); return true; }
      if (f.ok) { if (b.length && !uhr) (b.includes(document.activeElement) ? document.activeElement : b[0]).click(); else druck(); return true; }
      return false;
    },
    verstecke() { offen = false; clearInterval(uhr); uhr = null; box.classList.add('zu'); setTimeout(() => { if (!offen) box.hidden = true; }, 200); },
    entferne() { removeEventListener('keydown', taste, true); box.remove(); },
  };
}

/** An age chooser: − n Jahre +, within ALTER. Returns { el, get wert, setze(n), schritt(d) }; `beiAenderung(n)`. */
function altersWahl(titel, beiAenderung = () => {}) {
  let wert = ALTER.standard;
  const zahl = el('b', {}), minus = el('button', { type: 'button', textContent: '−', ariaLabel: `${titel}: jünger` }), plus = el('button', { type: 'button', textContent: '+', ariaLabel: `${titel}: älter` });
  const w = {
    el: el('span', { className: 'alter', role: 'group', ariaLabel: titel }, minus, zahl, plus),
    get wert() { return wert; },
    setze(n, { still = false } = {}) { wert = altersZahl(n) ?? ALTER.standard; zahl.textContent = `${wert} Jahre`; minus.disabled = wert <= ALTER.min; plus.disabled = wert >= ALTER.max; if (!still) beiAenderung(wert); },
    schritt(d) { w.setze(wert + d); },
  };
  minus.addEventListener('click', () => w.schritt(-1)); plus.addEventListener('click', () => w.schritt(1));
  w.setze(wert, { still: true });
  return w;
}

/** The next of `liste` after `jetzt` (d = ±1): for a gamepad, which cannot type, a few names to choose from. */
const blaettern = (liste, jetzt, d) => { if (!liste.length) return jetzt; const i = liste.indexOf(jetzt); return liste[i < 0 ? (d > 0 ? 0 : liste.length - 1) : (i + d + liste.length) % liste.length]; };

/**
 * The character choice. `karten`: [{ id, titel, unter, bild (URL of a walk strip or a still), bilder (frames), breite,
 * hoehe (one frame in pixels), name (default name), alter (default age), bildAlter (the age the pictures show), editor,
 * vorschau }]. A card with `editor` ({ basen: [{ id, titel }], gruppen: { haar: [{ name, farbe, titel }] , … }, start: { … } })
 * opens the creator below the cards; `vorschau(aussehen)` gives { bild, bilder, breite, hoehe } for the changed look.
 * `alter`: ask for the age too (the picture grows with it). `vorschlaege`: names a gamepad can step through.
 * Resolves with { figur, name, aussehen, alter, geschwister: { id, name, alter } | null } when confirmed.
 * Keyboard: arrows choose a card, Tab reaches the creator, Enter confirms; touch: tap, then the button; a gamepad
 * (`pad(handler)` hands over the handler for steuerpult.js's flanks): up and down a row, left and right change it, A on.
 */
export function figurenWahl({ eltern = document.body, karten, frage = 'Wer bist du?', spaeter = '', geschwister = null, alter = false, vorschlaege = [], pad = null, knopf = 'Das bin ich ▶' }) {
  const GRUPPEN = { basis: 'Grundfigur', haar: 'Haare', jacke: 'Jacke', muetze: 'Mütze' };
  return new Promise((fertig) => {
    let wahl = 0, aussehen = {};
    const nameFeld = el('input', { type: 'text', maxLength: 24, autocomplete: 'off', placeholder: 'Name' });
    const alterKind = altersWahl('Alter', () => { if (figuren[wahl]) neuZeichnen(); });
    // alone: the sibling who stays at home (geschwister(karte, aussehen) → { id, titel, name, platzhalter, alter } | null)
    const gFeld = el('input', { type: 'text', maxLength: 24, autocomplete: 'off' }), gTitel = el('span'), gAlter = altersWahl('Alter des Geschwisterkinds');
    const gName = el('label', {}, gTitel, gFeld), gZeile = el('div', { className: 'geschwister', hidden: true }, gName, ...(alter ? [gAlter.el] : []));
    let gJetzt = null;
    const geschwisterNeu = () => {
      const g = geschwister?.(karten[wahl], karten[wahl].editor ? aussehen : {}) ?? null;
      if (g?.id !== gJetzt?.id) { gFeld.value = g?.name ?? ''; gAlter.setze(g?.alter); }
      gJetzt = g; gZeile.hidden = !g; if (g) { gTitel.textContent = g.titel; gFeld.placeholder = g.platzhalter ?? ''; }
    };
    const ok = el('button', { type: 'button', className: 'haupt', textContent: knopf });
    const figuren = [];
    const setzeVorschau = (fig, k, mass = 1) => {
      const sk = Math.max(1, Math.floor((alter ? 120 : 150) / k.hoehe)) * mass; // whole pixels, as large as the card allows (grown or shrunk with the age)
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
    const massJetzt = () => (alter ? massVonAlter(alterKind.wert, karten[wahl].bildAlter) : 1);
    const neuZeichnen = async () => { const k = karten[wahl]; setzeVorschau(figuren[wahl], k.vorschau ? { ...k, ...(await k.vorschau(aussehen)) } : k, massJetzt()); };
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
      wahl = i; knoepfe.forEach((b, j) => { b.setAttribute('aria-checked', String(j === i)); if (j !== i) setzeVorschau(figuren[j], karten[j]); });
      nameFeld.value = karten[i].name ?? ''; nameFeld.placeholder = karten[i].titel; alterKind.setze(karten[i].alter); baueEditor(karten[i]); geschwisterNeu(); neuZeichnen();
    };
    const kartenReihe = el('div', { className: 'karten', role: 'radiogroup' }, ...knoepfe), nameZeile = el('label', {}, 'Name', nameFeld);
    const kindZeile = el('div', { className: 'kind' }, nameZeile, ...(alter ? [alterKind.el] : []));
    const tafel = el('div', { className: 'tafel', role: 'dialog', ariaLabel: frage },
      el('h2', { textContent: frage }), kartenReihe, editor,
      el('div', { className: 'unten' }, kindZeile, gZeile, ok), spaeter ? el('div', { className: 'spaeter', textContent: spaeter }) : '');
    const huelle = el('div', { id: 'rpgWahl' }, tafel);
    // ---- the gamepad: one row at a time, marked; left and right change the row, A goes on (on the button: done)
    let reihe = 0;
    const reihen = () => [
      { el: kartenReihe, seite: (d) => waehle((wahl + d + karten.length) % karten.length) },
      ...[...editor.querySelectorAll('.reihe')].map((r) => ({ el: r, seite: (d) => { const b = [...r.querySelectorAll('button')], i = b.findIndex((x) => x.getAttribute('aria-checked') === 'true'); b[(i + d + b.length) % b.length]?.click(); } })),
      { el: nameZeile, seite: (d) => { nameFeld.value = blaettern(vorschlaege, nameFeld.value, d); } },
      ...(alter ? [{ el: alterKind.el, seite: (d) => alterKind.schritt(d) }] : []),
      ...(gZeile.hidden ? [] : [{ el: gName, seite: (d) => { gFeld.value = blaettern(vorschlaege, gFeld.value, d); } }, ...(alter ? [{ el: gAlter.el, seite: (d) => gAlter.schritt(d) }] : [])]),
      { el: ok, ok: () => ok.click() },
    ];
    const markiere = () => { const r = reihen(); reihe = Math.max(0, Math.min(r.length - 1, reihe)); tafel.querySelectorAll('.padFokus').forEach((x) => x.classList.remove('padFokus')); r[reihe].el.classList.add('padFokus'); r[reihe].el.scrollIntoView?.({ block: 'nearest' }); };
    const padHandler = (f) => {
      const r = reihen(); reihe = Math.max(0, Math.min(r.length - 1, reihe));
      if (f.hoch) reihe = Math.max(0, reihe - 1);
      else if (f.runter || (f.ok && !r[reihe].ok)) reihe = Math.min(r.length - 1, reihe + 1);
      else if (f.zurueck) reihe = Math.max(0, reihe - 1);
      else if (f.links || f.rechts) r[reihe].seite?.(f.rechts ? 1 : -1);
      else if (f.ok) { r[reihe].ok(); return true; }
      else return false;
      markiere(); return true;
    };
    pad?.(padHandler);
    const taste = (e) => {
      if (e.target.closest?.('.alter')) return; // (the age's buttons: Enter and Space press them)
      if ((e.target === nameFeld || e.target === gFeld) && e.code !== 'Enter') return;
      if (e.target.closest?.('.editor') && e.code !== 'Enter') return; // (the creator's buttons: Tab and Space as usual)
      if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && e.target.closest?.('.karten, .tafel > h2') !== null) { waehle((wahl + (e.code === 'ArrowRight' ? 1 : -1) + karten.length) % karten.length); knoepfe[wahl].focus(); }
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); ok.click(); }
      else return;
      e.stopPropagation();
    };
    addEventListener('keydown', taste, true);
    ok.addEventListener('click', () => {
      removeEventListener('keydown', taste, true); pad?.(null); huelle.remove();
      fertig({ figur: karten[wahl].id, name: nameFeld.value.trim(), aussehen: karten[wahl].editor ? { ...aussehen } : {}, alter: alter ? alterKind.wert : null,
        geschwister: gJetzt ? { id: gJetzt.id, name: gFeld.value.trim(), alter: alter ? gAlter.wert : null } : null });
    });
    eltern.append(huelle); waehle(0); knoepfe[0].focus({ preventScroll: true });
  });
}

/**
 * Which house is home: `haeuser` [{ adresse }], starting at `start`; `beiWechsel(i)` shows house i in the world.
 * Left and right a house, up and down a street (`blaettere(i, { schritt | strasse })` gives the next index), Enter or A
 * confirms; touch: the buttons. `pad(handler)` hands over the gamepad's handler. Resolves with the chosen index.
 */
export function hausWahl({ eltern = document.body, haeuser, start = 0, blaettere, beiWechsel = () => {}, pad = null, titel = 'Wo wohnt ihr?', suche = null }) {
  return new Promise((fertig) => {
    let i = start;
    const adresse = el('div', { className: 'adresse', role: 'status' }), zahl = el('small', {});
    const knopf = (text, aria, fn) => { const b = el('button', { type: 'button', textContent: text, ariaLabel: aria }); b.addEventListener('click', fn); return b; };
    const gehe = (wie) => { i = blaettere(i, wie); zeige(); };
    const ok = el('button', { type: 'button', className: 'haupt', textContent: 'Hier wohnen wir ▶' });
    const tafel = el('div', { className: 'kasten', role: 'dialog', ariaLabel: titel },
      el('b', { className: 'titel', textContent: titel }),
      el('div', { className: 'reihe' }, knopf('‹', 'Voriges Haus', () => gehe({ schritt: -1 })), adresse, knopf('›', 'Nächstes Haus', () => gehe({ schritt: 1 }))),
      el('div', { className: 'strassen' }, knopf('◂ Straße', 'Vorige Straße', () => gehe({ strasse: -1 })), zahl, knopf('Straße ▸', 'Nächste Straße', () => gehe({ strasse: 1 }))),
      ok, el('small', { className: 'hinweis', textContent: 'Nur auf diesem Gerät gespeichert.' }));
    // anywhere else in Hannover (hannover.js, adressbuch): a street with autocomplete, a house number; the opening then
    // comes by bus or tram. Own suggestion list (no datalist); logic in vorschlaege.js; the pad reaches it with B.
    let anderswo = null;
    if (suche) {
      const feld = el('input', { type: 'text', placeholder: 'Straße suchen, z. B. „Lister Meile 12“', autocomplete: 'off', ariaLabel: 'Straße in Hannover', role: 'combobox' });
      const liste = el('ul', { className: 'vorschlag', role: 'listbox', ariaLabel: 'Straßen', hidden: true });
      const nummern = el('div', { className: 'nummern', role: 'group', ariaLabel: 'Hausnummer', hidden: true });
      const dort = el('button', { type: 'button', className: 'wort', textContent: 'Dort wohnen wir ▶', disabled: true });
      const detail = el('details', { className: 'anderswo' }, el('summary', { textContent: 'Anderswo in Hannover …' }), el('div', { className: 'suchfeld' }, feld, liste), nummern, dort);
      const z = { treffer: [], marke: -1, strasse: null, text: '', nr: null, knoepfe: [], ni: 0, pad: null, tast: null };
      const zeigeListe = () => {
        liste.replaceChildren(...z.treffer.map((s, k) => {
          const li = el('li', { role: 'option', textContent: s, className: k === z.marke ? 'marke' : '', ariaSelected: String(k === z.marke) });
          li.addEventListener('mousedown', (e) => { e.preventDefault(); nimmStrasse(s); });
          return li;
        }));
        liste.hidden = !z.treffer.length; liste.children[z.marke]?.scrollIntoView({ block: 'nearest' });
      };
      const waehleNr = (n) => { z.nr = n; z.knoepfe.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === n))); dort.disabled = n == null; };
      const baueNummern = (strasse) => {
        const nn = suche.nummern(strasse) ?? [];
        z.strasse = strasse; z.text = feld.value; z.ni = 0;
        z.knoepfe = nn.map((n, k) => {
          const b = el('button', { type: 'button', className: 'nr', textContent: n, ariaPressed: 'false' });
          b.addEventListener('click', () => waehleNr(n));
          b.addEventListener('keydown', (e) => {
            const r = { ArrowLeft: 'links', ArrowRight: 'rechts', ArrowUp: 'hoch', ArrowDown: 'runter' }[e.code]; if (!r) return;
            e.preventDefault(); e.stopPropagation();
            if (r === 'hoch' && k < 6) feld.focus(); else z.knoepfe[nummernSchritt(k, r, z.knoepfe.length)]?.focus();
          });
          return b;
        });
        waehleNr(null); nummern.replaceChildren(...z.knoepfe); nummern.hidden = !nn.length;
      };
      const vergiss = () => { z.strasse = null; z.text = ''; z.knoepfe = []; nummern.replaceChildren(); nummern.hidden = true; waehleNr(null); };
      function nimmStrasse(s) {
        feld.value = s; z.treffer = []; z.marke = -1; zeigeListe(); baueNummern(s);
        if (z.pad) { z.pad = 'nummer'; markPad(); } else z.knoepfe[0]?.focus({ preventScroll: true });
      }
      feld.addEventListener('input', () => {
        if (z.strasse && feld.value !== z.text) vergiss();
        const g = zerlege(feld.value, suche);
        if (g.strasse && g.nr) { z.treffer = []; baueNummern(g.strasse); waehleNr(g.nr); z.text = feld.value; }
        else z.treffer = vorschlaege(feld.value, suche.strassen);
        z.marke = -1; zeigeListe();
      });
      feld.addEventListener('keydown', (e) => {
        const r = { ArrowDown: 'runter', ArrowUp: 'hoch' }[e.code];
        if (r && z.treffer.length) { z.marke = markiere(z.marke, r, z.treffer.length); zeigeListe(); }
        else if (r === 'runter' && z.knoepfe.length) z.knoepfe[0].focus();
        else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          if (z.treffer.length) nimmStrasse(z.treffer[Math.max(0, z.marke)]);
          else if (z.strasse && z.nr) dort.click(); else if (z.knoepfe.length) z.knoepfe[0].focus();
        } else if (e.code === 'Escape') { if (z.treffer.length) { z.treffer = []; z.marke = -1; zeigeListe(); } else { detail.open = false; ok.focus({ preventScroll: true }); } }
        else return;
        e.preventDefault(); e.stopPropagation();
      });
      // the summary opens with Enter, Space or a click and puts the focus into the field (never confirms the house)
      const summary = detail.querySelector('summary');
      summary.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); summary.click(); } });
      detail.addEventListener('toggle', () => { if (detail.open) feld.focus({ preventScroll: true }); });
      dort.addEventListener('click', () => { if (z.strasse && z.nr) schliesse({ strasse: z.strasse, nr: z.nr }); });
      // ---- gamepad: B enters, A on the field opens the on-screen keyboard (bildtastatur.js), up/down choose
      const markPad = () => {
        detail.querySelectorAll('.padFokus').forEach((x) => x.classList.remove('padFokus'));
        const ziel = { feld, vorschlag: liste.children[z.marke], nummer: z.knoepfe[z.ni], dort }[z.pad];
        ziel?.classList.add('padFokus'); ziel?.scrollIntoView?.({ block: 'nearest' });
      };
      const schliesseTastatur = () => { z.tast?.wurzel.remove(); z.tast = null; };
      const zeigeTaste = () => z.tast.knoepfe.forEach((zl, i) => [...zl.children].forEach((b, j) => b.classList.toggle('padFokus', i === z.tast.z.zeile && j === z.tast.z.spalte)));
      const tastatur = () => {
        const wurzel = el('div', { className: 'bildtastatur', role: 'group', ariaLabel: 'Tastatur' });
        const knoepfe = RASTER.map((zl) => el('div', { className: 'tastenzeile' }, ...zl.map((t) => el('button', { type: 'button', tabIndex: -1, className: `taste ${t.art}`, textContent: t.text }))));
        wurzel.append(...knoepfe, el('small', { textContent: 'A tippt · B löscht · START fertig' }));
        detail.insertBefore(wurzel, nummern); z.tast = { wurzel, knoepfe, z: anfang(feld.value) }; zeigeTaste();
      };
      const nachTastatur = () => { z.pad = z.treffer.length ? 'vorschlag' : (z.strasse && z.nr ? 'dort' : 'feld'); z.marke = z.pad === 'vorschlag' ? 0 : -1; zeigeListe(); markPad(); };
      const padSchritt = (f) => {
        if (z.tast) {
          const n = schritt(z.tast.z, f, 30); if (!n) return true;
          z.tast.z = n; feld.value = n.text; feld.dispatchEvent(new Event('input'));
          if (n.aktion) { schliesseTastatur(); if (n.aktion === 'fertig') nachTastatur(); else markPad(); } else zeigeTaste();
          return true;
        }
        const r = f.hoch ? 'hoch' : f.runter ? 'runter' : f.links ? 'links' : f.rechts ? 'rechts' : null;
        if (z.pad === 'feld') {
          if (f.ok) tastatur();
          else if (r === 'runter') { if (z.treffer.length) { z.pad = 'vorschlag'; z.marke = 0; zeigeListe(); } else if (z.knoepfe.length) z.pad = 'nummer'; }
          else if (f.zurueck) { z.pad = null; detail.open = false; markPad(); ok.focus({ preventScroll: true }); }
          else if (!r) return false;
        } else if (z.pad === 'vorschlag') {
          if (r === 'runter') z.marke = markiere(z.marke, r, z.treffer.length);
          else if (r === 'hoch') z.marke = z.marke <= 0 ? -1 : z.marke - 1;
          else if (f.ok) { nimmStrasse(z.treffer[z.marke]); return true; }
          else if (f.zurueck) z.marke = -1;
          else if (!r) return false;
          if (z.marke < 0) z.pad = 'feld';
          zeigeListe();
        } else if (z.pad === 'nummer') {
          if (r === 'hoch' && z.ni < 6) z.pad = 'feld';
          else if (r) z.ni = nummernSchritt(z.ni, r, z.knoepfe.length);
          else if (f.ok) { waehleNr(z.knoepfe[z.ni]?.textContent ?? null); if (z.nr) z.pad = 'dort'; }
          else if (f.zurueck) z.pad = 'feld';
          else return false;
        } else if (z.pad === 'dort') {
          if (f.ok) dort.click(); else if (r === 'hoch' || f.zurueck) z.pad = z.knoepfe.length ? 'nummer' : 'feld'; else if (!r) return false;
        }
        markPad(); return true;
      };
      anderswo = {
        betrete: () => { detail.open = true; z.pad = 'feld'; markPad(); },
        pad: (f) => (z.pad ? padSchritt(f) : false),
      };
      tafel.append(detail);
    }
    const huelle = el('div', { id: 'rpgHaus' }, tafel);
    function zeige() { adresse.textContent = haeuser[i]?.adresse ?? `Haus ${i + 1}`; zahl.textContent = `${i + 1} von ${haeuser.length}`; beiWechsel(i); }
    function schliesse(wert) { removeEventListener('keydown', taste, true); pad?.(null); huelle.remove(); fertig(wert); }
    const ende = () => schliesse(i);
    const taste = (e) => {
      if (e.target.closest?.('.anderswo, input, select, textarea')) return; // (the street field and its list have their own keys)
      const wie = { ArrowLeft: { schritt: -1 }, ArrowRight: { schritt: 1 }, ArrowUp: { strasse: -1 }, ArrowDown: { strasse: 1 } }[e.code];
      if (wie) gehe(wie);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || (e.code === 'Space' && !e.target.closest?.('button'))) ende();
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    addEventListener('keydown', taste, true);
    ok.addEventListener('click', ende);
    pad?.((f) => {
      if (anderswo) tafel.classList.add('mitPad'); // (the B hint shows once a pad is used)
      if (anderswo?.pad(f)) return true;
      if (f.links || f.rechts) gehe({ schritt: f.rechts ? 1 : -1 });
      else if (f.hoch || f.runter) gehe({ strasse: f.runter ? 1 : -1 });
      else if (anderswo && f.zurueck) anderswo.betrete();
      else if (f.ok) ende();
      else return false;
      return true;
    });
    eltern.append(huelle); zeige(); ok.focus({ preventScroll: true });
  });
}

/** The mission note: a title and a line, top middle, for `sekunden`. */
export function meldung({ eltern = document.body, titel, zeile, sekunden = 4.5 }) {
  document.getElementById('rpgMeldung')?.remove();
  const m = el('div', { id: 'rpgMeldung', role: 'status' }, el('b', { textContent: titel }), el('span', { textContent: zeile }));
  eltern.append(m);
  setTimeout(() => m.classList.add('weg'), sekunden * 1000); setTimeout(() => m.remove(), sekunden * 1000 + 500);
}
