// Der Familienbaukasten (docs/rpg/SCHEMA.md, Familien): Wer gehört zu eurer Familie? Kein Formular, ein Foto. Zwei
// Entwürfe, umschaltbar mit ?baukasten=a|b (Standard a):
//  a) „Wer kommt mit aufs Foto?“: eine Szene im Schnee vor der Haustür; unten die Bank mit allen Figuren (ein Tipp holt
//     eine ins Bild oder nimmt sie wieder heraus), im Bild antippen = auswählen und gleich darunter Aussehen, Farbe, Alter
//     oder Anrede ändern.
//  b) Großes Karussell: eine Figur nach der anderen groß in der Mitte, blättern, „Dazu“ mit einem Druck; die Familie
//     wächst als Reihe darunter.
// Beide: Namen erst am Ende und freiwillig, „Los!“ jederzeit; Maus, Tastatur (Pfeile, Enter = Los), Finger und Gamepad
// (hoch/runter: Zeile, links/rechts: ändern, A: tun, B: zurück, START: Los). Nach „Los“: Blitz und das Familienfoto
// (familienfoto.js), das auf dem Gerät bleibt. Das Familienmodell (familie.js) ist unverändert.
import { normalisiere, baukastenKanten, entferne, TIERARTEN } from './familie.js';
import { RASTER, MAX_ZEICHEN, anfang, schritt } from './bildtastatur.js';
import { machFoto } from './familienfoto.js';
import { kandidaten, kandidatKey, imFotoListe, zaehle, probe, dazuKandidat, wegKandidat, wechsleBild, setzeFarbe, setzeAnrede, setzeAlter, nocheins, voll, fotoOrdnung } from './baukasten-kern.js';

const el = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder.filter((k) => k != null && k !== '')); return e; };
const GRUPPEN = { haar: 'Haare', jacke: 'Jacke', muetze: 'Mütze' };

/**
 * The builder. `profile`: [{ id, titel, profil, geraet }] (the first is the standard); `start`: which one opens;
 * `bild(mitglied)` → Promise<{ bild, bilder, breite, hoehe, mass }>; `kinderBilder`: [{ id, titel }], `erwachseneBilder`:
 * [{ id, titel }], `farben`: { haar: [{ name, farbe }], jacke: […], muetze: […] }; `ich`: the member playing;
 * `vorschlaege`: names a gamepad steps through; `pad(handler)`. Resolves with { profil, ich, profilId, geaendert }.
 */
export function familienBaukasten({ eltern = document.body, profile, start = 0, bild, kinderBilder, farben = {}, erwachseneBilder, ich = null, vorschlaege = [], pad = null }) {
  return new Promise((fertig) => {
    const ansicht = new URLSearchParams(globalThis.location?.search ?? '').get('baukasten') === 'b' ? 'b' : 'a';
    const kands = kandidaten({ kinderBilder, erwachseneBilder });
    let welches = Math.max(0, Math.min(profile.length - 1, start)), p = normalisiere(profile[welches].profil), geaendert = false;
    const ersteKind = () => p.mitglieder.find((m) => m.art === 'kind')?.id;
    let ichId = p.mitglieder.find((m) => m.id === ich && m.art === 'kind')?.id ?? ersteKind(), auswahl = ichId;
    let namenOffen = false, farbGruppe = 'jacke', kand = 0, bankNr = 0, blitz = false;
    const farbProbe = {}; // (B: the colours a new child comes with)
    const aendere = (neu, waehle = auswahl) => {
      p = baukastenKanten(neu); geaendert = true;
      if (!p.mitglieder.some((m) => m.id === ichId && m.art === 'kind')) ichId = ersteKind();
      auswahl = p.mitglieder.some((m) => m.id === waehle && p.haushalt.includes(m.id)) ? waehle : (fotoOrdnung(p, ichId)[0]?.id ?? ichId);
      zeichne();
    };
    const huelle = el('div', { id: 'rpgFamilie', className: ansicht });
    const nameVon = (m) => (m.art === 'tier' ? m.name || TIERARTEN[m.tierart]?.titel || 'Tier' : m.art === 'erwachsen' ? m.anrede || m.name || 'Erwachsene' : m.name || kinderBilder.find((k) => k.id === (m.aussehen?.basis ?? m.figur))?.titel || 'Kind');

    // ---- the pictures: a little figure of a member (or a candidate) as big as its age makes it, still unless `lauf`
    const bilder = new Map();
    const bildVon = (m) => {
      const k = JSON.stringify([m.art, m.figur, m.aussehen, m.tierart, m.art === 'kind' ? m.alter : 0]); let e = bilder.get(k);
      if (!e) { e = { v: undefined }; e.p = Promise.resolve(bild(m)).catch(() => null).then((v) => { e.v = v; return v; }); bilder.set(k, e); }
      return e;
    };
    const figur = (m, ziel, lauf = false) => {
      const f = el('div', { className: 'rpg-pixel figur' });
      if (m.art === 'tier' && !TIERARTEN[m.tierart]?.bild) return el('div', { className: 'tierzeichen', textContent: (TIERARTEN[m.tierart]?.titel ?? 'Tier').slice(0, 1) });
      const setze = (b) => {
        if (!b?.bild) return;
        const roh = ziel / b.hoehe, sk = (roh < 2 ? Math.max(0.5, roh) : Math.floor(roh)) * (b.mass ?? 1), w = b.breite * sk, h = b.hoehe * sk;
        Object.assign(f.style, { width: `${w}px`, height: `${h}px`, backgroundImage: `url("${b.bild}")`, backgroundSize: `${w * b.bilder}px ${h}px` });
        f.style.setProperty('--ende', `-${w * b.bilder}px`); f.style.animationTimingFunction = `steps(${b.bilder})`;
        if (lauf && b.bilder > 1) f.classList.add('lauf');
      };
      const e = bildVon(m); if (e.v !== undefined) setze(e.v); else e.p.then(setze);
      return f;
    };
    const zielGroesse = (n, anteil) => Math.max(48, Math.min(innerHeight * anteil, (Math.min(innerWidth, 980) - 70) / (0.95 * Math.max(3, n))));

    // ---- rows for the gamepad and the keyboard's arrows: { name, el, seite(d), ok() }
    let reihen = [], fokus = 'bearbeiten', padDa = false;
    const zeile = (name, e, seite, ok) => { reihen.push({ name, el: e, seite, ok }); return e; };
    const knopf = (text, tu, { klasse = '', titel = '', aus = false } = {}) => { const b = el('button', { type: 'button', className: klasse, textContent: text, disabled: aus }); if (titel) { b.title = titel; b.ariaLabel = titel; } b.addEventListener('click', tu); return b; };
    const klicken = (knoepfe) => { let i = 0; return { seite: (d) => { const l = knoepfe.filter((b) => !b.disabled); if (!l.length) return; i = (i + d + l.length) % l.length; l[i].focus({ preventScroll: true }); }, ok: () => { const l = knoepfe.filter((b) => !b.disabled); (document.activeElement && l.includes(document.activeElement) ? document.activeElement : l[0])?.click(); } }; };
    const pfeile = (links, rechts) => [knopf('◀', links, { klasse: 'pfeil', titel: 'zurück' }), knopf('▶', rechts, { klasse: 'pfeil', titel: 'weiter' })];

    // ---- the controls of the selected member (shared by both designs)
    const ausehenZeile = (m) => {
      const [l, r] = pfeile(() => aendere(wechsleBild(p, m.id, -1, kands), m.id), () => aendere(wechsleBild(p, m.id, 1, kands), m.id));
      return zeile('aussehen', el('div', { className: 'zeile', role: 'group', ariaLabel: 'Aussehen' }, l, el('span', { textContent: 'Aussehen' }), r), (d) => aendere(wechsleBild(p, m.id, d, kands), m.id));
    };
    const werZeile = (m) => {
      if (m.art === 'kind') {
        const [mi, pl] = [knopf('−', () => aendere(setzeAlter(p, m.id, -1), m.id), { klasse: 'pfeil', titel: 'jünger' }), knopf('+', () => aendere(setzeAlter(p, m.id, 1), m.id), { klasse: 'pfeil', titel: 'älter' })];
        return zeile('wer', el('div', { className: 'zeile', role: 'group', ariaLabel: 'Alter' }, mi, el('span', { textContent: `${m.alter} Jahre` }), pl), (d) => aendere(setzeAlter(p, m.id, d), m.id));
      }
      if (m.art === 'erwachsen') {
        const [l, r] = pfeile(() => aendere(setzeAnrede(p, m.id, -1), m.id), () => aendere(setzeAnrede(p, m.id, 1), m.id));
        return zeile('wer', el('div', { className: 'zeile', role: 'group', ariaLabel: 'Anrede' }, l, el('span', { className: 'anrede', textContent: m.anrede || 'Wer ist das?' }), r), (d) => aendere(setzeAnrede(p, m.id, d), m.id));
      }
      return null;
    };
    /** colours: `jetzt` the chosen names, `setze(gruppe, name)`; a tab per group, the swatches of the open one. */
    const farbZeile = (jetzt, setze) => {
      const gruppen = Object.keys(farben).filter((g) => farben[g]?.length); if (!gruppen.length) return null;
      if (!gruppen.includes(farbGruppe)) farbGruppe = gruppen[0];
      const tabs = gruppen.map((g) => { const b = knopf(GRUPPEN[g] ?? g, () => { farbGruppe = g; zeichne(); }, { klasse: 'tab' }); b.setAttribute('aria-pressed', String(g === farbGruppe)); return b; });
      const liste = farben[farbGruppe], punkte = liste.map((f) => { const b = knopf('', () => setze(farbGruppe, f.name), { klasse: 'farbe', titel: f.name }); b.style.background = f.farbe; b.setAttribute('aria-pressed', String(jetzt?.[farbGruppe] === f.name)); return b; });
      const weiter = (d) => { const i = liste.findIndex((f) => f.name === jetzt?.[farbGruppe]); setze(farbGruppe, liste[(i < 0 ? (d > 0 ? 0 : liste.length - 1) : i + d + liste.length) % liste.length].name); };
      return zeile('farbe', el('div', { className: 'zeile farben', role: 'group', ariaLabel: 'Farben' }, ...tabs, ...punkte), weiter, () => { farbGruppe = gruppen[(gruppen.indexOf(farbGruppe) + 1) % gruppen.length]; zeichne(); });
    };
    const kinderZahl = () => p.mitglieder.filter((m) => m.art === 'kind').length, erwZahl = () => p.mitglieder.filter((m) => m.art === 'erwachsen' && p.haushalt.includes(m.id)).length;
    const aktionZeile = (m) => {
      const kannWeg = m.art === 'kind' ? kinderZahl() > 1 : m.art === 'erwachsen' ? erwZahl() > 1 : true;
      const teile = [];
      if (m.art === 'kind') { const b = knopf(m.id === ichId ? '★ spielt' : '☆ spielen', () => { ichId = m.id; zeichne(); }, { klasse: m.id === ichId ? 'an' : '', titel: m.id === ichId ? 'Dieses Kind spielst du' : 'Dieses Kind spielen' }); teile.push(b); }
      teile.push(knopf('+ noch eins', () => { const r = nocheins(p, m.id); if (r.id) aendere(r.profil, r.id); }, { aus: voll(p, m.art), titel: 'Noch eins davon' }));
      teile.push(knopf('✕ raus', () => aendere(entferne(p, m.id), auswahlDanach(m.id)), { klasse: 'raus', aus: !kannWeg, titel: 'Aus dem Foto nehmen' }));
      const k = klicken(teile);
      return zeile('aktion', el('div', { className: 'zeile aktion', role: 'group', ariaLabel: 'Aktionen' }, ...teile), k.seite, k.ok);
    };
    const auswahlDanach = (id) => { const l = fotoOrdnung(p, ichId), i = l.findIndex((m) => m.id === id); return (l[i + 1] ?? l[i - 1])?.id; };
    const regler = (m, { mitAussehen = true, mitFarbe = true } = {}) => {
      const w = el('div', { className: 'regler' });
      if (mitAussehen && kands.filter((k) => k.art === m.art).length > 1) w.append(ausehenZeile(m));
      const wer = werZeile(m); if (wer) w.append(wer);
      if (mitFarbe && m.art === 'kind') { const f = farbZeile(m.aussehen, (g, name) => aendere(setzeFarbe(p, m.id, g, name), m.id)); if (f) w.append(f); }
      w.append(aktionZeile(m));
      return w;
    };

    // ---- the bank (a): everyone one can put in the photo; a tap in, a tap out
    const bank = () => {
      const kacheln = kands.map((k, i) => {
        const n = zaehle(p, k), b = el('button', { type: 'button', className: `kachel ${n ? 'dabei' : ''}`, title: k.titel, ariaLabel: `${k.titel}: ${n ? 'dabei, tippen nimmt heraus' : 'tippen holt ins Foto'}` }, figur(probe(k), 92), n ? el('i', { textContent: n > 1 ? `×${n}` : '✓' }) : el('i', { className: 'plus', textContent: '+' }));
        b.setAttribute('aria-pressed', String(n > 0)); b.disabled = !n && voll(p, k.art);
        b.addEventListener('click', () => umschalten(k));
        if (i === bankNr && padDa && fokus === 'bank') b.classList.add('padFokus');
        return b;
      });
      return zeile('bank', el('div', { className: 'bank', role: 'group', ariaLabel: 'Wer kommt mit aufs Foto?' }, ...kacheln),
        (d) => { bankNr = (bankNr + d + kands.length) % kands.length; kacheln.forEach((b, i) => b.classList.toggle('padFokus', i === bankNr)); },
        () => umschalten(kands[bankNr]));
    };
    const umschalten = (k) => {
      if (zaehle(p, k) === 0) { const r = dazuKandidat(p, k, { aussehen: ansicht === 'b' ? { ...farbProbe } : null }); if (r.id) aendere(r.profil, r.id); }
      else { const r = wegKandidat(p, k); if (r.id) aendere(r.profil, auswahlDanach(r.id)); }
    };

    // ---- design a: the scene
    const szene = () => {
      const liste = fotoOrdnung(p, ichId), ziel = zielGroesse(liste.length, 0.4);
      const figuren = liste.map((m) => {
        const b = el('button', { type: 'button', className: `figurknopf ${m.art}`, title: nameVon(m), ariaLabel: nameVon(m) }, m.id === ichId ? el('i', { className: 'stern', textContent: '★' }) : null, figur(m, ziel, m.id === auswahl), m.name ? el('b', { textContent: m.name }) : null);
        b.setAttribute('aria-pressed', String(m.id === auswahl)); b.addEventListener('click', () => { auswahl = m.id; fokus = 'bearbeiten'; zeichne(); });
        return b;
      });
      const wahl = (d) => { const i = liste.findIndex((m) => m.id === auswahl); auswahl = liste[(i + d + liste.length) % liste.length].id; zeichne(); };
      const bu = zeile('buehne', el('div', { className: 'buehne', role: 'group', ariaLabel: 'Eure Familie' }, ...figuren), wahl, () => { const m = p.mitglieder.find((x) => x.id === auswahl); if (m?.art === 'kind') { ichId = m.id; zeichne(); } });
      const m = p.mitglieder.find((x) => x.id === auswahl), r = m ? regler(m) : el('div');
      return [bu, r, bank()];
    };

    // ---- design b: the carousel
    const karussell = () => {
      kand = (kand + kands.length) % kands.length;
      const k = kands[kand], n = zaehle(p, k), pm = probe(k, k.art === 'kind' ? farbProbe : {});
      const [l, r] = pfeile(() => { kand--; zeichne(); }, () => { kand++; zeichne(); });
      l.classList.add('gross'); r.classList.add('gross');
      const dazu = knopf(n ? `Noch eins ${n > 1 ? `(×${n})` : '✓'}` : 'Dazu +', () => { const x = dazuKandidat(p, k, { aussehen: k.art === 'kind' ? { ...farbProbe } : null }); if (x.id) aendere(x.profil, x.id); }, { klasse: 'haupt dazu', aus: voll(p, k.art) });
      const mitte = el('div', { className: 'mitte' }, el('div', { className: 'bild' }, figur(pm, zielGroesse(1, 0.27), true)), el('b', { className: 'titel', textContent: k.titel }), dazu);
      const kar = zeile('karussell', el('div', { className: 'karussell', role: 'group', ariaLabel: 'Figuren zum Auswählen' }, l, mitte, r), (d) => { kand += d; zeichne(); }, () => dazu.click());
      const teile = [kar];
      if (k.art === 'kind') { const f = farbZeile(farbProbe, (g, name) => { farbProbe[g] = name; zeichne(); }); if (f) teile.push(el('div', { className: 'regler' }, f)); }
      const liste = fotoOrdnung(p, ichId), ziel = zielGroesse(liste.length, 0.13);
      const kn = liste.map((m) => { const b = el('button', { type: 'button', className: `figurknopf ${m.art}`, title: nameVon(m), ariaLabel: nameVon(m) }, m.id === ichId ? el('i', { className: 'stern', textContent: '★' }) : null, figur(m, ziel)); b.setAttribute('aria-pressed', String(m.id === auswahl)); b.addEventListener('click', () => { auswahl = m.id; zeichne(); }); return b; });
      teile.push(zeile('familie', el('div', { className: 'buehne reihe', role: 'group', ariaLabel: 'Eure Familie' }, ...kn), (d) => { const i = liste.findIndex((m) => m.id === auswahl); auswahl = liste[(i + d + liste.length) % liste.length].id; zeichne(); }));
      const m = p.mitglieder.find((x) => x.id === auswahl); if (m) teile.push(regler(m, { mitAussehen: false, mitFarbe: false }));
      return teile;
    };

    // ---- the names: at the end and only if wanted (a pad's A opens the picture keyboard)
    const namen = () => {
      const liste = fotoOrdnung(p, ichId).filter((m) => m.art !== 'erwachsen');
      const felder = liste.map((m) => {
        const feld = el('input', { type: 'text', maxLength: 24, autocomplete: 'off', value: m.name ?? '', placeholder: m.art === 'tier' ? (TIERARTEN[m.tierart]?.titel ?? 'Tier') : 'Name (freiwillig)', ariaLabel: `Name: ${nameVon(m)}` });
        const setze = (t) => { p = normalisiere({ ...p, mitglieder: p.mitglieder.map((x) => (x.id === m.id ? { ...x, name: t } : x)) }); geaendert = true; };
        feld.addEventListener('change', () => setze(feld.value.trim()));
        feld.addEventListener('keydown', (e) => { if (e.code === 'Enter') { e.preventDefault(); feld.blur(); } });
        const z = el('label', { className: 'namenzeile' }, figur(m, 64), feld);
        return zeile(`name:${m.id}`, z, (d) => { const i = vorschlaege.indexOf(feld.value); if (vorschlaege.length) { feld.value = vorschlaege[(i + d + vorschlaege.length) % vorschlaege.length]; setze(feld.value); } }, () => oeffneTastatur(z, feld, (t) => { feld.value = t; setze(t); }));
      });
      const ok = knopf('Weiter ▶', () => { namenOffen = false; fokus = 'los'; zeichne(); }, { klasse: 'haupt' });
      zeile('namenok', ok, null, () => ok.click());
      return [el('p', { className: 'frage', textContent: 'Wie heißt ihr? Das ist freiwillig.' }), el('div', { className: 'namen' }, ...felder), ok];
    };

    // ---- the whole board
    const los = knopf('Los! ▶', () => abschluss(), { klasse: 'haupt los' });
    function zeichne() {
      tastatur = null; reihen = [];
      const kopf = el('div', { className: 'kopf' }, el('h2', { textContent: ansicht === 'b' ? 'Wer gehört zu euch?' : 'Wer kommt mit aufs Foto?' }));
      if (profile.length > 1) {
        const chips = profile.map((x, i) => { const b = knopf((i === 0 ? '★ ' : '') + x.titel, () => { welches = i; p = normalisiere(profile[i].profil); geaendert = false; ichId = ersteKind(); auswahl = ichId; zeichne(); }, { klasse: 'chip' }); b.setAttribute('aria-pressed', String(i === welches)); return b; });
        kopf.append(zeile('profil', el('div', { className: 'profile', role: 'group', ariaLabel: 'Familien' }, ...chips), (d) => chips[(welches + d + profile.length) % profile.length].click()));
      }
      const inhalt = namenOffen ? namen() : ansicht === 'b' ? karussell() : szene();
      const fuss = el('div', { className: 'fuss' });
      if (!namenOffen) { const n = knopf('✎ Namen', () => { namenOffen = true; fokus = 'name'; zeichne(); }, { klasse: 'namenknopf', titel: 'Namen geben (freiwillig)' }); zeile('namen', n, null, () => n.click()); fuss.append(n); }
      fuss.append(el('small', { textContent: 'Bleibt nur auf diesem Gerät.' }));
      zeile('los', los, null, () => los.click()); fuss.append(los);
      huelle.replaceChildren(el('div', { className: 'szene' }, kopf, el('div', { className: 'inhalt' }, ...inhalt), fuss));
      markiere();
    }
    const markiere = () => {
      huelle.querySelectorAll('.padFokus').forEach((x) => x.classList.remove('padFokus'));
      if (!padDa) return;
      const r = reihen.find((x) => x.name === fokus || (fokus === 'name' && x.name.startsWith('name:'))) ?? reihen[Math.min(reihen.length - 1, Math.max(0, fokusNr))];
      if (!r) return; fokus = r.name; fokusNr = reihen.indexOf(r);
      r.el.classList.add('padFokus'); r.el.scrollIntoView?.({ block: 'nearest' });
      if (fokus === 'bank') r.el.querySelectorAll('.kachel')[bankNr]?.classList.add('padFokus');
    };
    let fokusNr = 0;

    // ---- the on-screen keyboard (bildtastatur.js): one at most, inside the row of the name field
    let tastatur = null;
    const schliesseTastatur = () => { tastatur?.wurzel.remove(); tastatur = null; };
    function oeffneTastatur(zl, feld, setze) {
      if (tastatur) return;
      const max = feld.maxLength > 0 ? feld.maxLength : MAX_ZEICHEN, wurzel = el('div', { className: 'bildtastatur', role: 'group', ariaLabel: 'Tastatur' });
      const knoepfe = RASTER.map((z, i) => el('div', { className: 'tastenzeile' }, ...z.map((t, j) => {
        const b = el('button', { type: 'button', tabIndex: -1, className: `taste ${t.art}`, textContent: t.text });
        b.addEventListener('click', (e) => { e.preventDefault(); if (tastatur) wende(schritt({ ...tastatur.z, zeile: i, spalte: j }, { ok: true }, max)); });
        return b;
      })));
      wurzel.append(...knoepfe, el('small', { textContent: 'A tippt · B löscht · START fertig' }));
      zl.append(wurzel); tastatur = { wurzel, z: anfang(feld.value), knoepfe, feld, setze, max }; zeigeTaste();
    }
    const zeigeTaste = () => {
      const t = tastatur; if (!t) return; t.feld.value = t.z.text;
      t.knoepfe.forEach((zl, i) => [...zl.children].forEach((b, j) => b.classList.toggle('padFokus', i === t.z.zeile && j === t.z.spalte)));
      t.knoepfe[t.z.zeile]?.children[t.z.spalte]?.scrollIntoView({ block: 'nearest' });
    };
    const wende = (n) => { const t = tastatur; t.z = n; zeigeTaste(); if (n.aktion) { const text = n.text.trim(); schliesseTastatur(); t.setze(text); } };

    // ---- the pad (and the arrows): one row at a time, marked; left and right change, A does, B steps back, START is „Los“
    const padHandler = (f) => {
      padDa = true;
      if (blitz) { ueberspringe?.(); return true; }
      if (tastatur) { const n = schritt(tastatur.z, f, tastatur.max); if (n) wende(n); return true; }
      if (f.start) { if (!namenOffen) los.click(); else { namenOffen = false; fokus = 'los'; zeichne(); } return true; }
      let i = Math.max(0, reihen.findIndex((x) => x.name === fokus || (fokus === 'name' && x.name.startsWith('name:'))));
      if (i < 0 || !reihen.length) return false;
      if (f.hoch || f.zurueck) i = Math.max(0, i - 1);
      else if (f.runter) i = Math.min(reihen.length - 1, i + 1);
      else if (f.links || f.rechts) reihen[i].seite?.(f.rechts ? 1 : -1);
      else if (f.ok) { if (reihen[i].ok) reihen[i].ok(); else i = Math.min(reihen.length - 1, i + 1); }
      else return false;
      if (reihen[i]) { fokus = reihen[i].name; fokusNr = i; }
      markiere(); return true;
    };
    pad?.(padHandler);
    const taste = (e) => {
      if (/^(INPUT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return;
      if (blitz) { if (/^(Enter|Space|Escape)$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); ueberspringe?.(); } return; }
      const pfeil = { ArrowLeft: 'links', ArrowRight: 'rechts', ArrowUp: 'hoch', ArrowDown: 'runter' }[e.code];
      if (pfeil && !tastatur && !e.target.closest?.('.bildtastatur')) { e.preventDefault(); e.stopPropagation(); padHandler({ [pfeil]: true }); return; }
      if (e.code === 'Space' && padDa && e.target === document.body) { e.preventDefault(); padHandler({ ok: true }); return; }
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && e.target === document.body) { e.preventDefault(); e.stopPropagation(); los.click(); }
    };
    addEventListener('keydown', taste, true);

    // ---- „Los!“: the flash, the photo for a moment, then on
    let ueberspringe = null;
    async function abschluss() {
      if (blitz) return; blitz = true; los.disabled = true;
      const mitglieder = [];
      for (const m of fotoOrdnung(p, ichId)) { const b = await bildVon(m).p; if (b?.bild) mitglieder.push({ art: m.art, bild: b.bild, bilder: b.bilder, breite: b.breite, hoehe: b.hoehe, mass: b.mass }); }
      const foto = await machFoto(mitglieder).catch(() => null);
      if (foto) {
        const karte = el('div', { className: 'abzug' }, foto), blende = el('div', { className: 'blitz' });
        huelle.append(blende, karte); huelle.classList.add('knipst');
        await new Promise((ok) => { const t = setTimeout(ok, 2200); ueberspringe = () => { clearTimeout(t); ok(); }; karte.addEventListener('click', () => ueberspringe()); });
      }
      removeEventListener('keydown', taste, true); pad?.(null); huelle.remove();
      fertig({ profil: baukastenKanten(p), ich: ichId, profilId: profile[welches].id, geaendert });
    }
    eltern.append(huelle); zeichne(); los.focus({ preventScroll: true });
  });
}
