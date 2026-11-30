// Der Familienbaukasten (docs/rpg/SCHEMA.md, Familien): Wer gehört zu eurer Familie? Kein Formular, ein Band: Links (am
// Handy oben) beginnt das Herzband (derselbe rote Faden mit denselben Pixel-Herzen wie auf der
// Straße, herzband.js) an jeder Figur der Familie vorbei. Die Familie steht nebeneinander, die gewählte Person tritt vor
// (groß), die anderen sind kleiner. Der Puck ist der Zeiger: er fliegt am Band entlang zur gewählten Person und kreist um sie; wo er ankommt, färbt sie sich (Erwachsene sonst grau). Blättern mit Pfeilen, Stick, Wischen oder Antippen einer Figur; „dazu“ knüpft
// das Band weiter, „raus“ schließt den Faden. Darunter gelten die Einstellungen der Person vorn (Aussehen, Haut, Größe,
// Alter oder Anrede, Farben, ★ spielt, noch eins, raus); unten die Bank mit allen Figuren (ein Tipp holt eine ins Foto
// oder nimmt sie wieder heraus). Namen erst am Ende und freiwillig, „Los!“ jederzeit. Maus, Tastatur (Pfeile, Enter =
// Los), Finger und Gamepad (hoch/runter: Zeile, links/rechts: ändern, A: tun, B: zurück, START: Los). Nach „Los“: Blitz
// und das Familienfoto (familienfoto.js), das auf dem Gerät bleibt. Das Familienmodell (familie.js) ist unverändert; die
// Logik ohne Seite steht in baukasten-kern.js. Der Bildlauf läuft nur, solange der Baukasten offen ist.
import { normalisiere, baukastenKanten, entferne, TIERARTEN, GROESSEN, groesseFaktor } from './familie.js';
import { RASTER, MAX_ZEICHEN, anfang, schritt } from './bildtastatur.js';
import { machFoto } from './familienfoto.js';
import { reihe, bandPfad, punktBei, zeichneBand, herzBild } from './herzband.js';
import { kandidaten, kandidatKey, imFotoListe, zaehle, probe, dazuKandidat, wegKandidat, wechsleBild, setzeFarbe, setzeAnrede, setzeAlter, setzeGroesse, HAUT_STANDARD, nocheins, voll, fotoOrdnung } from './baukasten-kern.js';

const el = (tag, attr = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), attr); e.append(...kinder.filter((k) => k != null && k !== '')); return e; };
const GRUPPEN = { haut: 'Haut', haar: 'Haare', jacke: 'Jacke', muetze: 'Mütze' };
const GROESSE_TEXT = { klein: 'klein', mittel: 'mittel', gross: 'groß' };

/**
 * The builder. `profile`: [{ id, titel, profil, geraet }] (the first is the standard); `start`: which one opens;
 * `bild(mitglied)` → Promise<{ bild, bilder, breite, hoehe, mass }>; `kinderBilder`: [{ id, titel }], `erwachseneBilder`:
 * [{ id, titel }], `farben`: { haar: [{ name, farbe }], jacke: […], muetze: […] }; `ich`: the member playing;
 * `vorschlaege`: names a gamepad steps through; `pad(handler)`. Resolves with { profil, ich, profilId, geaendert }.
 */
export function familienBaukasten({ eltern = document.body, profile, start = 0, bild, kinderBilder, farben = {}, erwachseneBilder, ich = null, vorschlaege = [], pad = null }) {
  return new Promise((fertig) => {
    const kands = kandidaten({ kinderBilder, erwachseneBilder });
    farben = { haut: farben.haut ?? HAUT_STANDARD, ...farben };
    let welches = Math.max(0, Math.min(profile.length - 1, start)), p = normalisiere(profile[welches].profil), geaendert = false;
    const ersteKind = () => p.mitglieder.find((m) => m.art === 'kind')?.id;
    let ichId = p.mitglieder.find((m) => m.id === ich && m.art === 'kind')?.id ?? ersteKind(), auswahl = ichId;
    let namenOffen = false, farbGruppe = 'jacke', bankNr = 0, blitz = false, swipt = false;
    const aendere = (neu, waehle = auswahl) => {
      p = baukastenKanten(neu); geaendert = true;
      if (!p.mitglieder.some((m) => m.id === ichId && m.art === 'kind')) ichId = ersteKind();
      auswahl = p.mitglieder.some((m) => m.id === waehle && p.haushalt.includes(m.id)) ? waehle : (kreisListe()[0]?.id ?? ichId);
      zeichne();
    };
    const huelle = el('div', { id: 'rpgFamilie' });
    const nameVon = (m) => (m.art === 'tier' ? m.name || TIERARTEN[m.tierart]?.titel || 'Tier' : m.art === 'erwachsen' ? m.anrede || m.name || 'Erwachsene' : m.name || kinderBilder.find((k) => k.id === (m.aussehen?.basis ?? m.figur))?.titel || 'Kind');

    // ---- the pictures: a little figure of a member (or a candidate) as big as its age makes it, still unless `lauf`
    const bilder = new Map();
    const bildVon = (m) => {
      const k = JSON.stringify([m.art, m.figur, m.aussehen, m.tierart, m.art === 'kind' ? m.alter : 0, m.groesse]); let e = bilder.get(k);
      if (!e) { e = { v: undefined }; e.p = Promise.resolve(bild(m)).catch(() => null).then((v) => { if (v && m.art === 'erwachsen') v = { ...v, mass: groesseFaktor(m) }; e.v = v; return v; }); bilder.set(k, e); }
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

    // ---- rows for the gamepad and the keyboard's arrows: { name, el, seite(d), ok() }
    let reihen = [], fokus = 'buehne', padDa = false;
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
    const farbZeile = (jetzt, setze, nur = null) => {
      const gruppen = Object.keys(farben).filter((g) => farben[g]?.length && (!nur || nur.includes(g))); if (!gruppen.length) return null;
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
    const kreisListe = () => fotoOrdnung(p, null); // (a stable order: the circle turns, the places do not change)
    const auswahlDanach = (id) => { const l = kreisListe(), i = l.findIndex((m) => m.id === id); return (l[i + 1] ?? l[i - 1])?.id; };
    const groesseZeile = (m) => {
      const jetzt = m.groesse ?? 'mittel', teile = Object.keys(GROESSEN).map((g) => { const b = knopf(GROESSE_TEXT[g], () => aendere(setzeGroesse(p, m.id, Object.keys(GROESSEN).indexOf(g) - Object.keys(GROESSEN).indexOf(jetzt)), m.id), { klasse: 'tab', titel: `Größe: ${GROESSE_TEXT[g]}` }); b.setAttribute('aria-pressed', String(g === jetzt)); return b; });
      return zeile('groesse', el('div', { className: 'zeile', role: 'group', ariaLabel: 'Größe' }, ...teile), (d) => aendere(setzeGroesse(p, m.id, d), m.id));
    };
    const regler = (m, { mitAussehen = true, mitFarbe = true } = {}) => {
      const w = el('div', { className: 'regler' });
      if (mitAussehen && kands.filter((k) => k.art === m.art).length > 1) w.append(ausehenZeile(m));
      const wer = werZeile(m); if (wer) w.append(wer);
      if (mitFarbe && m.art !== 'tier') { const f = farbZeile(m.aussehen, (g, name) => aendere(setzeFarbe(p, m.id, g, name), m.id), m.art === 'kind' ? null : ['haut']); if (f) w.append(f); }
      if (m.art === 'erwachsen') w.append(groesseZeile(m));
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
      if (zaehle(p, k) === 0) { const r = dazuKandidat(p, k); if (r.id) aendere(r.profil, r.id); }
      else { const r = wegKandidat(p, k); if (r.id) aendere(r.profil, auswahlDanach(r.id)); }
    };

    // ---- the heart band: the family side by side, the chosen one steps forward (big, in colour), the others smaller; the
    // band of the street (herzband.js) runs from the puck past everyone. The buttons stay in the page and glide (a frame
    // loop while the builder is open), a change pulls them: no rebuilding
    const kreisEl = el('div', { className: 'buehne band', role: 'group', ariaLabel: 'Eure Familie: die gewählte Person steht vorn, das Herzband verbindet alle' });
    const flaechen = [0, 1].map((i) => el('canvas', { className: `bandflaeche ${i ? 'vorn' : 'hinten'}`, ariaHidden: 'true' }));
    kreisEl.append(...flaechen);
    for (const [d, text, titel] of [[-1, '◀', 'Eine Person zurück'], [1, '▶', 'Eine Person weiter']]) kreisEl.append(knopf(text, () => dreh(d), { klasse: `kreispfeil ${d < 0 ? 'links' : 'rechts'}`, titel }));
    const kreisKnoepfe = new Map(), reduziert = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, herzBilder = {};
    let bandZeit = 0, bis = 0, pS = 0, theta = 0.6, spur = [], blitze = [], raf = 0, letzte = 0, ersteMal = true, flaeche = { w: 0, h: 0 };
    const kreisSync = () => {
      const liste = kreisListe(), hoehe = Math.max(230, Math.min(innerHeight * (innerWidth < 600 ? 0.33 : 0.38), 400)), ziel = hoehe * 0.68;
      kreisEl.style.setProperty('--kh', `${hoehe}px`);
      const da = new Set(liste.map((m) => m.id));
      for (const [id, k] of kreisKnoepfe) if (!da.has(id)) { k.b.remove(); kreisKnoepfe.delete(id); }
      for (const m of liste) {
        let k = kreisKnoepfe.get(m.id);
        if (!k) {
          const b = el('button', { type: 'button' }); b.addEventListener('click', () => { if (swipt) return; auswahl = m.id; fokus = 'buehne'; zeichne(); });
          kreisEl.append(b); k = { b, sig: null, x: null, sk: 1, y: 0, alpha: reduziert ? 1 : 0, blitz: !ersteMal, farbig: false }; kreisKnoepfe.set(m.id, k);
        }
        const sig = JSON.stringify([m.art, m.figur, m.aussehen, m.tierart, m.alter, m.groesse, ziel]);
        if (k.sig !== sig) { k.sig = sig; k.b.replaceChildren(el('i', { className: 'stern', textContent: '★' }), figur(m, ziel, true)); }
        k.b.className = `figurknopf ${m.art}${m.id === auswahl ? ' vorn' : ''}${k.farbig ? ' farbig' : ''}`; k.b.title = nameVon(m); k.b.ariaLabel = nameVon(m); k.b.setAttribute('aria-pressed', String(m.id === auswahl));
        k.b.firstChild.hidden = m.id !== ichId;
        if (reduziert) bildVon(m).p.then(() => setTimeout(() => bandTakt(0), 0)); // (no frame loop: lay it out again when the picture has its size)
      }
      ersteMal = false;
      if (reduziert) bandTakt(0);
    };
    /** One frame: the places (they glide to their targets), the band's path, the drawing. */
    function bandTakt(dt) {
      if (kreisEl.hidden) return;
      const W = kreisEl.clientWidth, H = kreisEl.clientHeight; if (!W || !H) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (flaeche.w !== W || flaeche.h !== H) { flaeche = { w: W, h: H }; for (const f of flaechen) { f.width = Math.round(W * dpr); f.height = Math.round(H * dpr); f.style.width = `${W}px`; f.style.height = `${H}px`; f.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); } }
      const liste = kreisListe(), vorn = Math.max(0, liste.findIndex((m) => m.id === auswahl)), hoch = W < 560;
      const start = hoch ? { x: W * 0.5, y: H * 0.1 } : { x: W * 0.05, y: H * 0.62 };
      const lay = reihe(liste.map((m) => kreisKnoepfe.get(m.id)?.b.offsetWidth || 50), { x0: hoch ? 8 : W * 0.05 + 50, x1: W - (hoch ? 8 : 56), luecke: hoch ? 4 : Math.max(12, W * 0.025), vorn, sAndere: 0.66 });
      const a = reduziert ? 1 : 1 - Math.exp(-dt * 16), boden = H * 0.92, anker = [];
      liste.forEach((m, i) => {
        const k = kreisKnoepfe.get(m.id), t = lay[i], b = k.b, zielY = boden + (i === vorn ? 0.02 : -0.03) * H + 0.025 * H * Math.sin(i * 1.5);
        if (k.x == null) { k.x = t.x; k.sk = t.s; k.y = zielY; }
        k.x += (t.x - k.x) * a; k.sk += (t.s - k.sk) * a; k.y += (zielY - k.y) * a;
        Object.assign(b.style, { left: `${k.x}px`, bottom: `${H - k.y}px`, zIndex: i === vorn ? '5' : '3', transform: `translateX(-50%) scale(${k.sk})`, opacity: String(k.alpha) });
        anker.push({ x: k.x, y: k.y - 0.5 * (b.offsetHeight || 80) * k.sk, schicht: i === vorn || i % 2 ? 1 : 0 }); // (the chosen one always in front of the band: it stays in sight)
      });
      const pfad = bandPfad(start, anker, { sag: H * 0.05 });
      bis = reduziert ? pfad.laenge : Math.min(pfad.laenge, bis + dt * 1200);
      // the puck: flies along the band to the chosen one (never beyond what is tied) and circles it at hip height
      const ziel = Math.min(pfad.ankerS[vorn] ?? 0, bis);
      pS = reduziert ? ziel : Math.min(pfad.laenge, pS + (ziel - pS) * (1 - Math.exp(-dt * 5)));
      const bp = punktBei(pfad, pS) ?? start, nah = reduziert ? (ziel >= (pfad.ankerS[vorn] ?? 0) ? 1 : 0) : Math.max(0, Math.min(1, 1 - Math.abs((pfad.ankerS[vorn] ?? 0) - pS) / 90)), w = nah * nah * (3 - 2 * nah);
      if (!reduziert) theta += dt * 2.6;
      const kv = kreisKnoepfe.get(liste[vorn]?.id), rx = 0.5 * (kv?.b.offsetWidth || 50) * (kv?.sk ?? 1) + 20, av = anker[vorn] ?? start;
      const kreis = { x: av.x + rx * Math.cos(theta), y: av.y + rx * 0.34 * Math.sin(theta) }, sinT = Math.sin(theta);
      const puck = { x: bp.x + (kreis.x - bp.x) * w, y: bp.y + (kreis.y - bp.y) * w, schicht: w > 0.5 && sinT < 0 ? 0 : 1 };
      if (!reduziert) { spur.push({ x: puck.x, y: puck.y, alter: 0, schicht: puck.schicht }); for (const q of spur) q.alter += dt; spur = spur.filter((q) => q.alter < 0.55); }
      puck.spur = spur;
      liste.forEach((m, i) => {
        const k = kreisKnoepfe.get(m.id), da = bis >= pfad.ankerS[i] - 12, farbig = i === vorn && w > 0.7;
        if (da && k.alpha < 0.05 && k.blitz && !reduziert) { blitze.push({ x: anker[i].x, y: anker[i].y, alter: 0 }); k.blitz = false; }
        k.alpha += ((da ? 1 : 0) - k.alpha) * Math.min(1, a * 0.7);
        if (farbig !== k.farbig) { k.farbig = farbig; k.b.classList.toggle('farbig', farbig); if (farbig && !reduziert) blitze.push({ x: anker[i].x, y: anker[i].y, alter: 0 }); } // (where the puck arrives the figure takes its colour: a spark)
      });
      for (const f of blitze) f.alter += dt; blitze = blitze.filter((f) => f.alter < 0.45);
      const px = 2;
      zeichneBand(flaechen.map((f) => f.getContext('2d')), pfad, { bis, t: bandZeit, puck, blitze, herz: (herzBilder[px] ??= herzBild(px)), u: hoch ? 0.9 : 1.2, still: reduziert });
    }
    const bandLauf = (t) => { const dt = Math.min(0.05, (t - letzte) / 1000 || 0); letzte = t; bandZeit += dt; bandTakt(dt); raf = requestAnimationFrame(bandLauf); };
    const bandStart = () => { if (!reduziert && !raf) raf = requestAnimationFrame(bandLauf); addEventListener('resize', bandNeu); };
    const bandStopp = () => { cancelAnimationFrame(raf); raf = 0; removeEventListener('resize', bandNeu); };
    const bandNeu = () => { kreisSync(); };
    const dreh = (d) => { const l = kreisListe(), i = Math.max(0, l.findIndex((m) => m.id === auswahl)); auswahl = l[(i + d + l.length) % l.length].id; zeichne(); };
    let wischX = null;
    kreisEl.addEventListener('pointerdown', (e) => { wischX = e.clientX; });
    kreisEl.addEventListener('pointerup', (e) => { if (wischX != null && Math.abs(e.clientX - wischX) > 40) { swipt = true; setTimeout(() => { swipt = false; }, 80); dreh(e.clientX < wischX ? 1 : -1); } wischX = null; });
    kreisEl.addEventListener('pointercancel', () => { wischX = null; });

    // ---- the names: at the end and only if wanted (a pad's A opens the picture keyboard)
    const namen = () => {
      const liste = [...kreisListe().filter((m) => m.art === 'kind'), ...kreisListe().filter((m) => m.art === 'erwachsen'), ...kreisListe().filter((m) => m.art === 'tier')];
      const PRON = [{ id: 'er', text: 'er' }, { id: 'sie', text: 'sie' }, { id: 'name', text: 'nur den Namen' }];
      const felder = liste.map((m) => {
        const erw = m.art === 'erwachsen', wert = erw ? m.anrede ?? '' : m.name ?? '';
        const feld = el('input', { type: 'text', maxLength: 24, autocomplete: 'off', value: wert, placeholder: m.art === 'tier' ? (TIERARTEN[m.tierart]?.titel ?? 'Tier') : erw ? 'Mama, Papa, Oma, ein Name …' : 'Name (freiwillig)', ariaLabel: `${erw ? 'Anrede' : 'Name'}: ${nameVon(m)}` });
        const aendern = (f) => { p = normalisiere({ ...p, mitglieder: p.mitglieder.map((x) => (x.id === m.id ? { ...x, ...f } : x)) }); geaendert = true; };
        const setze = (t) => aendern(erw ? { anrede: t } : { name: t });
        feld.addEventListener('change', () => setze(feld.value.trim()));
        feld.addEventListener('keydown', (e) => { if (e.code === 'Enter') { e.preventDefault(); feld.blur(); } });
        const kopf = el('div', { className: 'namenkopf' }, figur(m, 64), feld), z = el('div', { className: 'namenzeile' }, kopf);
        let pron = m.pronomen ?? 'name', knoepfe = [];
        if (m.art !== 'tier') {
          const zeigePron = () => knoepfe.forEach((b, i) => b.setAttribute('aria-pressed', String(PRON[i].id === pron)));
          knoepfe = PRON.map((x) => knopf(x.text, () => { pron = x.id; aendern({ pronomen: pron }); zeigePron(); }, { klasse: 'tab' }));
          zeigePron(); z.append(el('div', { className: 'pron', role: 'group', ariaLabel: 'Wie sagt man?' }, el('span', { textContent: 'Wie sagt man?' }), ...knoepfe));
        }
        const links = (d) => { if (m.art === 'tier') return; const i = PRON.findIndex((x) => x.id === pron); knoepfe[(i + d + PRON.length) % PRON.length].click(); };
        return zeile(`name:${m.id}`, z, links, () => oeffneTastatur(z, feld, (t) => { feld.value = t; setze(t); }));
      });
      const ok = knopf('Weiter ▶', () => { namenOffen = false; fokus = 'los'; zeichne(); }, { klasse: 'haupt' });
      zeile('namenok', ok, null, () => ok.click());
      return [el('p', { className: 'frage', textContent: 'Wie heißt ihr? Das ist freiwillig.' }), el('div', { className: 'namen' }, ...felder), ok];
    };

    // ---- the whole board
    const los = knopf('Los! ▶', () => abschluss(), { klasse: 'haupt los' });
    const profilSlot = el('div'), steuer = el('div', { className: 'steuer' });
    const namenKnopf = knopf('✎ Namen', () => { namenOffen = true; fokus = 'name'; zeichne(); }, { klasse: 'namenknopf', titel: 'Namen geben (freiwillig)' });
    huelle.append(el('div', { className: 'szene' }, el('div', { className: 'kopf' }, el('h2', { textContent: 'Wer kommt mit aufs Foto?' }), profilSlot), el('div', { className: 'inhalt' }, kreisEl, steuer),
      el('div', { className: 'fuss' }, namenKnopf, el('small', { textContent: 'Bleibt nur auf diesem Gerät.' }), los)));
    function zeichne() {
      tastatur = null; reihen = [];
      profilSlot.replaceChildren();
      if (profile.length > 1) {
        const chips = profile.map((x, i) => { const b = knopf((i === 0 ? '★ ' : '') + x.titel, () => { welches = i; p = normalisiere(profile[i].profil); geaendert = false; ichId = ersteKind(); auswahl = ichId; zeichne(); }, { klasse: 'chip' }); b.setAttribute('aria-pressed', String(i === welches)); return b; });
        profilSlot.append(zeile('profil', el('div', { className: 'profile', role: 'group', ariaLabel: 'Familien' }, ...chips), (d) => chips[(welches + d + profile.length) % profile.length].click()));
      }
      kreisEl.hidden = namenOffen; namenKnopf.hidden = namenOffen;
      if (namenOffen) steuer.replaceChildren(...namen());
      else {
        kreisSync(); zeile('buehne', kreisEl, dreh, () => { const m = p.mitglieder.find((x) => x.id === auswahl); if (m?.art === 'kind') { ichId = m.id; zeichne(); } });
        const m = p.mitglieder.find((x) => x.id === auswahl);
        steuer.replaceChildren(...[m ? regler(m) : null, bank()].filter(Boolean));
        zeile('namen', namenKnopf, null, () => namenKnopf.click());
      }
      zeile('los', los, null, () => los.click());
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
      removeEventListener('keydown', taste, true); bandStopp(); pad?.(null); huelle.remove();
      fertig({ profil: baukastenKanten(p), ich: ichId, profilId: profile[welches].id, geaendert });
    }
    eltern.append(huelle); zeichne(); bandStart(); los.focus({ preventScroll: true });
  });
}
