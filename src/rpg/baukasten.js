// Der Familienbaukasten (docs/rpg/SCHEMA.md, Familien): Wer gehört zu eurer Familie? Ein Familienfoto statt eines
// Formulars: oben die Profile (die neutrale Standardfamilie und eigene auf dem Gerät), darunter alle Mitglieder als
// kleine Figuren, ein Tipp auf eine öffnet sie zum Bearbeiten (Bild und Farben, Name, Alter, zwei Wesenskärtchen, wie man
// über sie spricht, was sie füreinander sind), „+ Kind“ und „+ Erwachsene“ holen neue dazu. „So, los!“ startet mit einem
// Druck. Tastatur, Maus, Finger und Gamepad (Zeilen hoch und runter, links und rechts ändern, A weiter, B zurück).
import { normalisiere, baukastenKanten, kindDazu, erwachseneDazu, tierDazu, entferne, KAERTCHEN, BEZUG, GESCHWISTERART, ANREDEN, TIERARTEN, wesenAus, GRENZEN } from './familie.js';
import { ALTER, altersZahl } from './figuren.js';
import { RASTER, MAX_ZEICHEN, anfang, schritt } from './bildtastatur.js';

const el = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder.filter((k) => k != null && k !== '')); return e; };
const blaettern = (liste, jetzt, d) => { if (!liste.length) return jetzt; const i = liste.indexOf(jetzt); return liste[i < 0 ? (d > 0 ? 0 : liste.length - 1) : (i + d + liste.length) % liste.length]; };

/**
 * The builder. `profile`: [{ id, titel, profil, geraet }] (the first is the standard); `start`: which one opens;
 * `bild(mitglied)` → Promise<{ bild, bilder, breite, hoehe, mass }> for the little figure; `kinderBilder`: [{ id, titel }]
 * (the children's base pictures), `farben`: { haar: [{ name, farbe }], jacke: […], muetze: […] } (an own child's colours),
 * `erwachseneBilder`: [{ id, titel }]; `ich`: the member playing; `vorschlaege`: names a gamepad steps through;
 * `pad(handler)`. Resolves with { profil, ich, profilId, geaendert }.
 */
export function familienBaukasten({ eltern = document.body, profile, start = 0, bild, kinderBilder, farben = {}, erwachseneBilder, ich = null, vorschlaege = [], pad = null }) {
  return new Promise((fertig) => {
    let welches = Math.max(0, Math.min(profile.length - 1, start)), p = normalisiere(profile[welches].profil), geaendert = false;
    let ichId = p.mitglieder.find((m) => m.id === ich && m.art === 'kind')?.id ?? p.mitglieder.find((m) => m.art === 'kind')?.id;
    let auswahl = ichId;
    const aendere = (neu) => { p = baukastenKanten(neu); geaendert = true; if (!p.mitglieder.some((m) => m.id === ichId)) ichId = p.mitglieder.find((m) => m.art === 'kind')?.id; if (!p.mitglieder.some((m) => m.id === auswahl)) auswahl = ichId; zeichne(); };
    const setzeM = (id, felder) => aendere({ ...p, mitglieder: p.mitglieder.map((m) => (m.id === id ? { ...m, ...felder } : m)) });
    // ---- the parts of the board
    const chips = el('div', { className: 'profile', role: 'radiogroup', ariaLabel: 'Familien' });
    const foto = el('div', { className: 'foto', role: 'listbox', ariaLabel: 'Eure Familie' });
    const panel = el('div', { className: 'bearbeiten' });
    const los = el('button', { type: 'button', className: 'haupt', textContent: 'So, los! ▶' });
    const tafel = el('div', { className: 'tafel', role: 'dialog', ariaLabel: 'Wer gehört zu eurer Familie?' },
      el('h2', { textContent: 'Wer gehört zu eurer Familie?' }), chips, foto, panel,
      el('div', { className: 'unten' }, el('small', { textContent: 'Namen, Alter und Familie bleiben nur auf diesem Gerät.' }), los));
    const huelle = el('div', { id: 'rpgFamilie' }, tafel);
    // ---- a little walking figure of a member, as big as its age makes it
    const figur = (m) => {
      const f = el('div', { className: 'rpg-pixel' });
      if (m.art === 'tier' && !TIERARTEN[m.tierart]?.bild) return el('div', { className: 'tierzeichen', textContent: (TIERARTEN[m.tierart]?.titel ?? 'Tier').slice(0, 1) }); // (no picture chosen for this kind yet)
      bild(m).then((b) => {
        if (!b?.bild) return;
        const sk = Math.max(1, Math.floor(84 / b.hoehe)) * (b.mass ?? 1);
        Object.assign(f.style, { width: `${b.breite * sk}px`, height: `${b.hoehe * sk}px`, backgroundImage: `url("${b.bild}")`, backgroundSize: `${b.breite * b.bilder * sk}px ${b.hoehe * sk}px` });
        f.style.setProperty('--ende', `-${b.breite * b.bilder * sk}px`); f.style.animationTimingFunction = `steps(${b.bilder})`;
        if (b.bilder > 1) f.classList.add('lauf');
      }).catch(() => {});
      return f;
    };
    /** What a grown-up is to the children: as chosen here, else as its edges in the data say. */
    const bezugVon = (m) => m.bezug ?? p.beziehungen.find((b) => b.von === m.id && b.art in BEZUG)?.art ?? null;
    const nameVon = (m) => (m.art === 'tier' ? m.name || TIERARTEN[m.tierart]?.titel || 'Tier' : m.art === 'erwachsen' ? m.anrede || m.name || 'Erwachsene' : m.name || kinderBilder.find((k) => k.id === (m.aussehen?.basis ?? m.figur))?.titel || 'Kind');
    // ---- rows of the panel: { el, seite(d), ok() } for the gamepad
    let reihen = [];
    const wahlReihe = (titel, optionen, jetzt, waehle, { farbe = false } = {}) => {
      const r = el('div', { className: 'reihe', role: 'radiogroup', ariaLabel: titel }, el('span', { textContent: titel }),
        ...optionen.map((o) => {
          const b = el('button', { type: 'button', role: 'radio', className: farbe ? 'farbe' : 'wort', title: o.titel ?? o.name, ariaLabel: o.titel ?? o.name, textContent: farbe ? '' : o.titel });
          if (farbe) b.style.background = o.farbe;
          b.setAttribute('aria-checked', String(jetzt === o.id));
          b.addEventListener('click', () => waehle(o.id));
          return b;
        }));
      reihen.push({ el: r, seite: (d) => { const i = optionen.findIndex((o) => o.id === jetzt); waehle(optionen[(i + d + optionen.length) % optionen.length].id); } });
      return r;
    };
    const textReihe = (titel, wert, setze, { liste = vorschlaege, platzhalter = '' } = {}) => {
      const feld = el('input', { type: 'text', maxLength: 24, autocomplete: 'off', value: wert ?? '', placeholder: platzhalter });
      feld.addEventListener('change', () => setze(feld.value.trim()));
      feld.addEventListener('keydown', (e) => { if (e.code === 'Enter') { e.preventDefault(); feld.blur(); } });
      const r = el('label', { className: 'reihe' }, el('span', { textContent: titel }), feld);
      // gamepad A opens the on-screen keyboard in this row; keyboard, mouse and touch type into the field as before
      reihen.push({ el: r, seite: (d) => setze(blaettern(liste, feld.value, d)), ok: () => oeffneTastatur(r, feld, setze) });
      return r;
    };
    const alterReihe = (m) => {
      const minus = el('button', { type: 'button', textContent: '−', ariaLabel: 'jünger', disabled: m.alter <= ALTER.min }), plus = el('button', { type: 'button', textContent: '+', ariaLabel: 'älter', disabled: m.alter >= ALTER.max });
      const setze = (n) => setzeM(m.id, { alter: altersZahl(n) ?? m.alter });
      minus.addEventListener('click', () => setze(m.alter - 1)); plus.addEventListener('click', () => setze(m.alter + 1));
      const r = el('div', { className: 'reihe alter' }, el('span', { textContent: 'Alter' }), minus, el('b', { textContent: `${m.alter} Jahre` }), plus);
      reihen.push({ el: r, seite: (d) => setze(m.alter + d) });
      return r;
    };
    const kaertchenReihe = (m) => {
      const an = new Set(m.kaertchen ?? []);
      const knoepfe = KAERTCHEN.map((k) => {
        const b = el('button', { type: 'button', className: 'kaertchen', textContent: k.text, ariaPressed: String(an.has(k.id)) });
        b.addEventListener('click', () => { const neu = an.has(k.id) ? [...an].filter((x) => x !== k.id) : [...an, k.id].slice(-2); setzeM(m.id, { kaertchen: neu, wesen: wesenAus(neu) }); });
        return b;
      });
      let fokus = 0;
      const r = el('div', { className: 'reihe wesen' }, el('span', { textContent: 'So ist es' }), el('div', { className: 'kaertchen-liste' }, ...knoepfe));
      reihen.push({ el: r, seite: (d) => { fokus = (fokus + d + knoepfe.length) % knoepfe.length; knoepfe[fokus].focus({ preventScroll: true }); }, ok: () => knoepfe[fokus].click() });
      return r;
    };
    const knopf = (text, tu, { klasse = 'wort' } = {}) => { const b = el('button', { type: 'button', className: klasse, textContent: text }); b.addEventListener('click', tu); reihen.push({ el: b, ok: () => b.click() }); return b; };
    // ---- the panel of the chosen member
    function zeichnePanel() {
      reihen = reihen.slice(0, 2); // (the profiles and the photo stay first)
      const m = p.mitglieder.find((x) => x.id === auswahl); if (!m) { panel.replaceChildren(); return; }
      const teile = [el('h3', { textContent: nameVon(m) })];
      if (m.art === 'kind') {
        const basis = m.aussehen?.basis ?? m.figur;
        teile.push(wahlReihe('Bild', kinderBilder, basis, (id) => setzeM(m.id, Object.keys(m.aussehen ?? {}).some((k) => k !== 'basis') ? { figur: 'eigenes', aussehen: { ...m.aussehen, basis: id } } : { figur: id, aussehen: {} })));
        for (const [gruppe, liste] of Object.entries(farben)) {
          teile.push(wahlReihe({ haar: 'Haare', jacke: 'Jacke', muetze: 'Mütze' }[gruppe] ?? gruppe, liste.map((f) => ({ id: f.name, titel: f.name, farbe: f.farbe })), m.aussehen?.[gruppe],
            (name) => setzeM(m.id, { figur: 'eigenes', aussehen: { basis, ...(m.aussehen ?? {}), [gruppe]: name } }), { farbe: true }));
        }
        teile.push(textReihe('Name', m.name, (name) => setzeM(m.id, { name }), { platzhalter: nameVon(m) }));
        teile.push(alterReihe(m), kaertchenReihe(m));
        teile.push(wahlReihe('Man sagt', [{ id: 'er', titel: 'er' }, { id: 'sie', titel: 'sie' }, { id: 'name', titel: 'den Namen' }], m.pronomen, (pr) => setzeM(m.id, { pronomen: pr })));
        if (p.mitglieder.filter((x) => x.art === 'kind').length > 1) teile.push(wahlReihe('Für die anderen', Object.entries(GESCHWISTERART).map(([id, titel]) => ({ id, titel })), m.geschwisterArt ?? 'geschwister', (g) => setzeM(m.id, { geschwisterArt: g })));
        teile.push(el('div', { className: 'reihe knoepfe' },
          knopf(m.id === ichId ? '★ Dieses Kind spielst du' : '☆ Dieses Kind spielen', () => { ichId = m.id; zeichne(); }, { klasse: `wort ${m.id === ichId ? 'an' : ''}` }),
          p.mitglieder.filter((x) => x.art === 'kind').length > 1 ? knopf('Entfernen', () => aendere(entferne(p, m.id))) : null));
      } else if (m.art === 'tier') {
        teile.push(wahlReihe('Tier', Object.entries(TIERARTEN).map(([id, t]) => ({ id, titel: t.titel })), m.tierart, (tierart) => setzeM(m.id, { tierart })));
        teile.push(textReihe('Name', m.name, (name) => setzeM(m.id, { name }), { liste: ['Bello', 'Luna', 'Momo', 'Krümel', 'Pünktchen', 'Flocke'], platzhalter: TIERARTEN[m.tierart]?.titel }));
        teile.push(el('small', { className: 'hinweis', textContent: TIERARTEN[m.tierart]?.draussen ? 'Kommt mit nach draußen und hat eine feine Nase.' : 'Bleibt zu Hause und wartet auf euch.' }));
        teile.push(el('div', { className: 'reihe knoepfe' }, knopf('Entfernen', () => aendere(entferne(p, m.id)))));
      } else {
        teile.push(wahlReihe('Bild', erwachseneBilder, m.figur, (id) => setzeM(m.id, { figur: id })));
        teile.push(textReihe('Anrede', m.anrede, (anrede) => setzeM(m.id, { anrede }), { liste: ANREDEN, platzhalter: 'Mama, Papa, Oma, ein Name …' }));
        teile.push(el('div', { className: 'reihe schnell' }, el('span'), ...ANREDEN.map((a) => { const b = el('button', { type: 'button', className: 'wort klein', textContent: a }); b.addEventListener('click', () => setzeM(m.id, { anrede: a })); return b; })));
        teile.push(wahlReihe('Für die Kinder', Object.entries(BEZUG).map(([id, titel]) => ({ id, titel })), bezugVon(m) ?? 'elternteil', (bezug) => setzeM(m.id, { bezug })));
        if ((bezugVon(m) ?? 'elternteil') === 'elternteil') teile.push(wahlReihe('Adoptiert', [{ id: false, titel: 'nein' }, { id: true, titel: 'ja' }], !!m.adoptiv, (a) => setzeM(m.id, { adoptiv: a, bezug: m.bezug ?? 'elternteil' })));
        teile.push(wahlReihe('Man sagt', [{ id: 'er', titel: 'er' }, { id: 'sie', titel: 'sie' }, { id: 'name', titel: 'den Namen' }], m.pronomen, (pr) => setzeM(m.id, { pronomen: pr })));
        teile.push(wahlReihe('Wohnt', [{ id: true, titel: 'bei uns' }, { id: false, titel: 'woanders' }], p.haushalt.includes(m.id), (ja) => aendere({ ...p, haushalt: ja ? [...new Set([...p.haushalt, m.id])] : p.haushalt.filter((x) => x !== m.id) })));
        teile.push(el('div', { className: 'reihe knoepfe' },
          knopf(p.chronist === m.id ? '✎ Führt die Chronik' : '✎ Chronik führen', () => aendere({ ...p, chronist: m.id }), { klasse: `wort ${p.chronist === m.id ? 'an' : ''}` }),
          p.mitglieder.filter((x) => x.art === 'erwachsen' && p.haushalt.includes(x.id)).length > 1 ? knopf('Entfernen', () => aendere(entferne(p, m.id))) : null));
      }
      panel.replaceChildren(...teile);
    }
    // ---- the whole board
    function zeichne() {
      reihen = [];
      chips.replaceChildren(...profile.map((x, i) => {
        const b = el('button', { type: 'button', role: 'radio', className: 'wort', textContent: (i === 0 ? '★ ' : '') + x.titel });
        b.setAttribute('aria-checked', String(i === welches));
        b.addEventListener('click', () => { welches = i; p = normalisiere(profile[i].profil); geaendert = false; ichId = p.mitglieder.find((m) => m.art === 'kind')?.id; auswahl = ichId; zeichne(); });
        return b;
      }));
      chips.hidden = profile.length < 2;
      reihen.push({ el: chips, seite: (d) => chips.querySelectorAll('button')[(welches + d + profile.length) % profile.length]?.click() });
      const ordnung = [...p.mitglieder.filter((m) => m.art === 'kind'), ...p.mitglieder.filter((m) => m.art === 'erwachsen'), ...p.mitglieder.filter((m) => m.art === 'tier')];
      const kacheln = ordnung.map((m) => {
        const b = el('button', { type: 'button', role: 'option', className: `mitglied ${m.art} ${p.haushalt.includes(m.id) ? '' : 'weg'}` },
          figur(m), el('b', { textContent: nameVon(m) }),
          el('small', { textContent: m.art === 'tier' ? TIERARTEN[m.tierart]?.titel : m.art === 'kind' ? `${m.alter} Jahre${m.id === ichId ? ' · ★' : ''}` : BEZUG[bezugVon(m)] ?? (p.haushalt.includes(m.id) ? 'zu Hause' : 'woanders') }));
        b.setAttribute('aria-selected', String(m.id === auswahl));
        b.addEventListener('click', () => { auswahl = m.id; zeichne(); });
        return b;
      });
      const kinder = p.mitglieder.filter((m) => m.art === 'kind').length, erwachsene = p.mitglieder.filter((m) => m.art === 'erwachsen' && p.haushalt.includes(m.id)).length;
      const dazuKind = el('button', { type: 'button', className: 'mitglied dazu', textContent: '+ Kind', disabled: kinder >= GRENZEN.kinder[1] });
      const dazuErw = el('button', { type: 'button', className: 'mitglied dazu', textContent: '+ Erwachsene', disabled: erwachsene >= GRENZEN.erwachsene[1] });
      dazuKind.addEventListener('click', () => { const vorher = new Set(p.mitglieder.map((m) => m.id)); aendere(kindDazu(p, { figur: kinderBilder[kinder % kinderBilder.length]?.id ?? 'kind_a', alter: 6 })); auswahl = p.mitglieder.find((m) => !vorher.has(m.id))?.id ?? auswahl; zeichne(); });
      dazuErw.addEventListener('click', () => { const vorher = new Set(p.mitglieder.map((m) => m.id)); aendere(erwachseneDazu(p, { figur: erwachseneBilder[erwachsene % erwachseneBilder.length]?.id ?? 'mama' })); auswahl = p.mitglieder.find((m) => !vorher.has(m.id))?.id ?? auswahl; zeichne(); });
      const dazuTier = el('button', { type: 'button', className: 'mitglied dazu', textContent: '+ Tier', disabled: p.mitglieder.filter((m) => m.art === 'tier').length >= GRENZEN.tiere[1] });
      dazuTier.addEventListener('click', () => { const vorher = new Set(p.mitglieder.map((m) => m.id)); aendere(tierDazu(p, { tierart: 'hund' })); auswahl = p.mitglieder.find((m) => !vorher.has(m.id))?.id ?? auswahl; zeichne(); });
      foto.replaceChildren(...kacheln, dazuKind, dazuErw, dazuTier);
      const fotoKnoepfe = [...kacheln, dazuKind, dazuErw, dazuTier];
      reihen.push({ el: foto, seite: (d) => { const i = Math.max(0, ordnung.findIndex((m) => m.id === auswahl)); const n = Math.min(ordnung.length - 1, Math.max(0, i + d)); if (i + d >= ordnung.length) { (d > 0 ? dazuKind : null)?.focus(); return; } auswahl = ordnung[n].id; zeichne(); }, ok: () => { const f = document.activeElement; if (fotoKnoepfe.includes(f)) f.click(); } });
      zeichnePanel();
      reihen.push({ el: los, ok: () => los.click() });
      markiere();
    }
    // ---- the gamepad: one row at a time, marked
    let reihe = 1;
    const markiere = () => { tafel.querySelectorAll('.padFokus').forEach((x) => x.classList.remove('padFokus')); const r = reihen[Math.max(0, Math.min(reihen.length - 1, reihe))]; if (padDa) { r?.el.classList.add('padFokus'); r?.el.scrollIntoView?.({ block: 'nearest' }); } };
    let padDa = false;
    // ---- the on-screen keyboard (logic in bildtastatur.js): one at most, inside the row of the name field
    let tastatur = null;
    const schliesseTastatur = () => { tastatur?.wurzel.remove(); tastatur = null; };
    function oeffneTastatur(zeile, feld, setze) {
      if (tastatur) return;
      const max = feld.maxLength > 0 ? feld.maxLength : MAX_ZEICHEN;
      const wurzel = el('div', { className: 'bildtastatur', role: 'group', ariaLabel: 'Tastatur' });
      const knoepfe = RASTER.map((z, i) => el('div', { className: 'tastenzeile' }, ...z.map((t, j) => {
        const b = el('button', { type: 'button', tabIndex: -1, className: `taste ${t.art}`, textContent: t.text });
        b.addEventListener('click', (e) => { e.preventDefault(); if (tastatur) wende(schritt({ ...tastatur.z, zeile: i, spalte: j }, { ok: true }, max)); });
        return b;
      })));
      wurzel.append(...knoepfe, el('small', { textContent: 'A tippt · B löscht · START fertig' }));
      zeile.append(wurzel);
      tastatur = { wurzel, z: anfang(feld.value), knoepfe, feld, setze, max };
      zeigeTaste();
    }
    const zeigeTaste = () => {
      const t = tastatur; if (!t) return;
      t.feld.value = t.z.text;
      t.knoepfe.forEach((zl, i) => [...zl.children].forEach((b, j) => b.classList.toggle('padFokus', i === t.z.zeile && j === t.z.spalte)));
      t.knoepfe[t.z.zeile]?.children[t.z.spalte]?.scrollIntoView({ block: 'nearest' }); // (the marked key in sight, above the panel's foot: css scroll-margin)
    };
    const wende = (n) => {
      const t = tastatur; t.z = n; zeigeTaste();
      if (n.aktion) { const text = n.text.trim(); schliesseTastatur(); t.setze(text); }
    };
    const padHandler = (f) => {
      padDa = true;
      if (tastatur) { const n = schritt(tastatur.z, f, tastatur.max); if (n) wende(n); return true; }
      reihe = Math.max(0, Math.min(reihen.length - 1, reihe));
      const ab = chips.hidden ? 1 : 0;
      if (f.hoch || f.zurueck) reihe = Math.max(ab, reihe - 1);
      else if (f.runter) reihe = Math.min(reihen.length - 1, reihe + 1);
      else if (f.links || f.rechts) reihen[reihe]?.seite?.(f.rechts ? 1 : -1);
      else if (f.ok) { if (reihen[reihe]?.ok) reihen[reihe].ok(); else reihe = Math.min(reihen.length - 1, reihe + 1); }
      else return false;
      markiere(); return true;
    };
    pad?.(padHandler);
    const taste = (e) => {
      if (/^(INPUT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return;
      if (e.target.closest?.('.foto') && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) { const k = [...foto.querySelectorAll('.mitglied')], i = k.indexOf(e.target); k[(i + (e.code === 'ArrowRight' ? 1 : -1) + k.length) % k.length]?.focus(); e.preventDefault(); e.stopPropagation(); return; }
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && e.target === document.body) { e.preventDefault(); los.click(); e.stopPropagation(); }
    };
    addEventListener('keydown', taste, true);
    los.addEventListener('click', () => {
      removeEventListener('keydown', taste, true); pad?.(null); huelle.remove();
      fertig({ profil: baukastenKanten(p), ich: ichId, profilId: profile[welches].id, geaendert });
    });
    eltern.append(huelle); zeichne(); los.focus({ preventScroll: true });
  });
}
