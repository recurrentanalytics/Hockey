// Die Geschichte in der Welt (docs/rpg/PHASE1_ARCHITEKTUR.md, docs/rpg/SCHEMA.md): verbindet den Kern (src/rpg/),
// die Anzeige (src/rpg/anzeige.js) und die Three.js-Welt. Die Welt gibt eine Bühne her (welt3.js, `buehne`): die
// Figur und ihre Bewegung, die Kamera, eine Gruppe für die Dinge der Geschichte, den Puck, den Pixelboden, den Knopf
// am festen Platz. Alles Erzählte steht in locations/<ort>/geschichte/: Figuren, Orte, Gespräche, Aufträge, Regie.
// Hier steht nur, was die Bühne mit einer Aktion macht. Datenschutz: Namen und das echte Zuhause stehen nur im
// Spielstand auf dem Gerät (storage.js).
import { ereignisse, sprache } from '../rpg/kern.js';
import { starteDialog, fehlerDialog, geschichtenText } from '../rpg/dialog.js';
import { starteRegie, fehlerRegie } from '../rpg/regie.js';
import { weltzustand, auftraege, fehlerAuftraege } from '../rpg/welt.js';
import { faellig, fehlerVeraenderungen, schneeGang } from '../rpg/umwelt.js';
import { pruefe, fehlerBedingung } from '../rpg/kern.js';
import { figurenRegister, mitspieler, platzhalter, fehlerFiguren, aussehenVon, basisVon, massVonAlter, altersZahl } from '../rpg/figuren.js';
import { ladeFamilie, normalisiere, profilAus, namenListe, TIERARTEN, groesseFaktor } from '../rpg/familie.js';
import { familienBaukasten } from '../rpg/baukasten.js';
import { ladeEinrichtungen, ladeAdressen, wegArt, fahrtKamera, alltagsArt } from '../rpg/hannover.js';
import { segmente, ringe, heimArt, haltestelle, tuerVor, spurZurTuer, spurProben, fadenWeg, laengsAb, abweichung, weglaenge } from '../rpg/heim.js';
import { herzfaden, vorAus } from './herzfaden3.js';
import { ROLLE, ROLLEN } from '../rpg/dialog.js';
import { gefaerbtUrl, gefaerbt } from '../rpg/faerben.js';
import { ladeSpielstand, speichereSpielstand, exportiere, importiere } from '../rpg/spielstand.js';
import { dialogBox, figurenWahl, hausWahl, meldung } from '../rpg/anzeige.js';
import { wohnorte, naechsterWohnort, blaettere } from '../rpg/wohnorte.js';
import { hoere } from '../welt/steuerpult.js';
import { starteWohnzimmer, grau } from './wohnzimmer3.js';
import { starteSturm3 } from './sturm3.js';
import { schneeForm, fussSpuren, tauKreise } from './winter3.js';
import { spriteBatch } from './figuren3.js';
import * as speicher from '../engine/storage.js';

/** The cards of the character choice: what each playable character is called on the card, and its line. */
const KARTEN = { kind_a: 'Hockeyherz', kind_b: 'Geht eigene Wege', eigenes: 'Name selbst wählen' };
/** The dialogues of the prologue (dialoge/<id>.json). */
const DIALOGE = ['prolog.anfang', 'prolog.zuhause', 'prolog.unterwegs', 'prolog.boni', 'prolog.heimkehr', 'kapitel1.alltag', 'kapitel1.boni'];
/** The verbs on the button for what the child can do. */
const VERB = { springen: 'Springen', ansehen: 'Ansehen', werfen: 'Schneeball', graben: 'Graben', aufheben: 'Aufheben' };
const GRABEN = 6; // spadefuls until the puck is free
const TAU_RING = 1.5; // metres of the melting circle between two bells (the music's `tauen`)
const SPRINT = 1.6; // the world's sprint factor (welt/spieler.js, SCHULTER.sprint), cancelled in the prologue

/**
 * Start the story. `manifest`, `assets` (URL of assets/), `ort` (URL of locations/<ort>/geschichte/), `buehne` (the
 * world's stage, welt3.js). Returns { bus, sperrt (input belongs to the story now), aktion() (the action key: true when
 * the story used it), vorLos() (before the camera leaves the title: the child at home), spielstand }.
 */
export async function starteGeschichte3({ manifest, assets, ort, buehne }) {
  const { THREE } = buehne;
  const json = (p) => fetch(new URL(p, ort)).then((r) => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });
  const [figDaten, famDaten, aufDaten, orteDaten, regieDaten, ...dialogListe] = await Promise.all([json('figuren.json'), json('familien.json'), json('auftraege.json'), json('orte.json'), json('regie/prolog.json'), ...DIALOGE.map((id) => json(`dialoge/${id}.json`))]);
  const dialoge = Object.fromEntries(dialogListe.map((d) => [d.id, d]));
  const register = figurenRegister(figDaten), bus = ereignisse();
  const hatAsset = (id) => manifest.assets.some((a) => a.id === id);
  const melden = (was, f) => { const echte = f.filter((x) => !x.includes('hat kein Bild')); if (echte.length) console.error(`${was} fehlerhaft:`, echte); };
  melden('Figuren', fehlerFiguren(figDaten, hatAsset));
  for (const d of dialogListe) melden(`Gespräch ${d.id}`, fehlerDialog(d, { sprecher: (s) => /^spieler\d$/.test(s) || register.hat(s), ausdruck: (s, a) => !register.hat(s) || register.ausdruecke(s).includes(a) }));

  const { stand, unlesbar } = ladeSpielstand(speicher);
  if (unlesbar) console.warn('Ein Spielstand ließ sich nicht lesen und liegt unter spielstand.alt.');
  stand.geschichte ??= {}; stand.geschwister ??= { alter: null };
  const spieler = mitspieler(stand.spieler, register);
  if (spieler.verworfen.length) console.warn('Gespeicherte Figur gibt es nicht mehr; das Spiel fragt neu.', spieler.verworfen.map((p) => p.figur));
  let q = null;
  // a prologue begun before the walk existed (a save of Stand 130–132: the quest started at home, nothing done since,
  // no place on the way): it begins again with the opening, so it never stands still without a word
  const roterBall = stand.auftraege?.['prologue.red_ball'];
  if (roterBall?.aktiv && !roterBall.erledigt?.length && !Array.isArray(stand.geschichte?.ort)) { delete stand.auftraege['prologue.red_ball']; if (stand.welt) stand.welt.mission = null; }
  const welt = weltzustand(stand.welt, { spieler, auftraege: { zustand: (id) => q?.zustand(id) ?? 'offen' } });
  q = auftraege(aufDaten.auftraege, { stand: stand.auftraege, verlauf: stand.auftragsverlauf, bus, welt });
  melden('Aufträge', fehlerAuftraege(aufDaten.auftraege, fehlerBedingung));
  melden('Veränderungen', fehlerVeraenderungen(orteDaten.veraenderungen, fehlerBedingung));
  const PROLOG = ['prologue.red_ball', 'prologue.homecoming'];
  const imProlog = () => PROLOG.some((id) => q.zustand(id) === 'aktiv');
  // the places: the home is the data's neutral one unless this device has its own (only here, never in the repository)
  const orte = structuredClone(orteDaten.orte);
  if (Array.isArray(stand.zuhause) && stand.zuhause.length === 2 && stand.zuhause.every(Number.isFinite)) orte.zuhause.ort = stand.zuhause;
  melden('Regie', fehlerRegie(regieDaten, { orte, dialoge }));
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('kapitel1')) welt.setze({ flags: { 'kapitel1.frei': true } }); // (chapter 1 does not begin by itself after the prologue: the owner frees it)
  welt.setze({ flags: { 'heim.fern': Array.isArray(stand.zuhauseFern) } }); // (a far home has its own line in the living room: prolog.zuhause)
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const heim = () => orte.zuhause.ort;
  /** An offset from the home (orte.json, familie: made for the neutral home), turned to face the chosen house's street. */
  const drehe = (off) => {
    const z = stand.zuhauseRichtung, ref = orteDaten.orte.zuhause.zur_strasse;
    if (!Array.isArray(z) || !Array.isArray(ref)) return off;
    const w = Math.atan2(z[1], z[0]) - Math.atan2(ref[1], ref[0]), c = Math.cos(w), s = Math.sin(w);
    return [off[0] * c - off[1] * s, off[0] * s + off[1] * c];
  };
  const geraeteNamen = speicher.load('figurennamen', {}); // the names given on this device, per character

  // ---- the family (src/rpg/familie.js): the save's copy of a profile (a later change to a profile never disturbs a
  // running story); a save without one (before Stand 147) gets the standard family with what was chosen in it
  let fam = null;
  /** The standard family with the children as chosen (the character choice of the opening): the player's child is the
   * member whose picture it is (an own child: its base's), the other child keeps its name and age from this device. */
  function familieAusWahl() {
    const p = profilAus(famDaten), plaetze = {};
    for (const platz of [1, 2]) {
      const sp = spieler.get(platz); if (!sp) continue;
      const basis = basisVon(register, sp.figur, sp.aussehen) ?? sp.figur, m = p.mitglieder.find((x) => x.art === 'kind' && x.figur === basis && !Object.values(plaetze).includes(x.id));
      if (!m) continue;
      Object.assign(m, { figur: sp.figur, name: sp.name ?? '', alter: spieler.alter(platz), aussehen: { ...(sp.aussehen ?? {}) } }); plaetze[platz] = m.id;
    }
    let erstes = true;
    for (const m of p.mitglieder) {
      if (m.art !== 'kind' || Object.values(plaetze).includes(m.id)) continue;
      m.name = geraeteNamen[m.figur] ?? m.name;
      if (erstes && Object.keys(plaetze).length && altersZahl(stand.geschwister?.alter) != null) m.alter = altersZahl(stand.geschwister.alter); // (the sibling's age as given)
      erstes = false;
    }
    stand.plaetze = plaetze;
    return normalisiere(p);
  }
  const familieNeuLaden = () => { fam = ladeFamilie(stand.familie, register); welt.familie = fam; };
  if (!stand.familie) stand.familie = familieAusWahl(); else stand.familie = normalisiere(stand.familie);
  stand.plaetze ??= {};
  familieNeuLaden();
  /** The child playing (place 1), as a member id. */
  const ich = () => stand.plaetze?.[1] ?? fam.kinder()[0]?.id ?? null;
  const gespielt = () => new Set(Object.values(stand.plaetze ?? {}));
  const platzVonMitglied = (id) => Number(Object.entries(stand.plaetze ?? {}).find(([, x]) => x === id)?.[0]) || null;
  /** Who has a role now (a chain: the first); the plain sibling is preferably one nobody plays. */
  const wer = (rolle) => {
    if (Array.isArray(rolle)) { for (const r of rolle) { const m = wer(r); if (m) return m; } return null; }
    if (rolle === 'geschwister') { const g = fam.geschwisterVon(ich()); return g.find((m) => !gespielt().has(m.id)) ?? g[0] ?? null; }
    return fam.wer(rolle, ich());
  };
  // the conditions of the data ask the family too (kern.js: hat, kinder, faehig)
  Object.assign(welt, { hat: (r) => !!wer(r), kinder: () => fam.kinder().length, faehig: (r, f) => fam.faehig(wer(r), f) });
  /** A speaker exists in this family (a line whose speaker is nobody here is left out: dialog.js, da). */
  const da = (s) => ([].concat(s).some((x) => !ROLLE.test(x)) ? true : !!wer(s));
  const nameVon = (m) => { const platz = platzVonMitglied(m?.id); return platz ? spieler.name(platz) : m?.art === 'erwachsen' ? fam.anrede(m) : fam.name(m); };
  const alteNamen = platzhalter(spieler, register, geraeteNamen);
  const PLATZHALTER = new RegExp(`^((?:${ROLLEN.join('|')})(?:\\.[a-z0-9]+)?)\\.(name|anrede|er|ihn|ihm|sein|Er|Ihn|Ihm|Sein|rolle)$`);
  /** The placeholders: {eltern.anrede}, and {<role>.name|anrede|er|ihn|ihm|sein|Er …|rolle} of any role; else as before. */
  const namen = (n) => {
    if (n === 'eltern.anrede') return fam.elternAnrede(ich());
    if (n === 'kinder.namen') return namenListe({ ...fam, name: nameVon, kinder: fam.kinder }, ich());
    if (n === 'spielende.namen') { const l = [1, 2].map((p) => spieler.name(p)).filter(Boolean); return l.length ? l.join(' und ') : nameVon(fam.get(ich())); } // (the children who play, not the whole family)
    if (n === 'alltag.alle') return alltagSatz();
    if (n === 'alltag.ort') return alltagVon(fam.get(ich()))?.artTitel ?? 'Schule';
    const r = PLATZHALTER.exec(n);
    if (!r) return alteNamen(n);
    const m = wer(r[1]); if (!m) return null;
    if (r[2] === 'name') return nameVon(m);
    if (r[2] === 'anrede') return fam.anrede(m);
    if (r[2] === 'rolle') return fam.rolle(m, ich());
    const w = fam.pronomen(m)[r[2].toLowerCase()];
    return /^[A-Z]/.test(r[2]) ? w[0].toUpperCase() + w.slice(1) : w;
  };
  const text = geschichtenText({ namen, welt });
  let d = null, wahlOffen = null, waehlt = false, verlassen = null;
  const sichern = () => {
    stand.spieler = spieler.liste; stand.welt = welt.daten; stand.auftraege = q.stand; stand.auftragsverlauf = q.verlauf; // (spieler, geschwister: kept for a save read by Stand 146)
    stand.dialoge.offen = d && !d.fertig ? (d.aktuell ? d.zustand() : verlassen) : null;
    stand.geschichte.ort = [...buehne.z.ab];
    speichereSpielstand(speicher, stand);
  };
  const url = (id) => { const a = id && manifest.assets.find((x) => x.id === id); return a ? new URL(a.file, assets).href : null; };
  const asset = (id) => manifest.assets.find((x) => x.id === id) ?? null;

  // ---- the things of the story in the world: in one group the world keeps in act 0 (buehne.gruppe)
  const lokal = (ab) => buehne.zuLokal(ab);
  const sturm = starteSturm3({ lautstaerke: buehne.lautstaerke });
  const puck = buehne.puck;
  const spuren = fussSpuren(THREE); buehne.gruppe.add(spuren.mesh);
  const faden = herzfaden(THREE); buehne.gruppe.add(faden.mesh); // (the heart thread: herzfaden3.js)
  const entdeckungen = orteDaten.entdeckungen.map((e) => {
    const form = schneeForm(THREE, e, lokal(e.ort), ((e.drehung ?? 0) * Math.PI) / 180 + buehne.achsenWinkel);
    buehne.gruppe.add(form);
    return { ...e, form, gemacht: welt.entdeckt(e.id) }; // (seen before, on this save: no spark, no remark again)
  });
  // the melted places (welt.getaut), on the world's pixel ground once it is there
  let tau = null; const tauJetzt = new Map(); // id → radius now (grows to the saved one)
  // (the world state keeps them in court metres; the ground is drawn in local metres)
  buehne.pixelBoden.then((b) => { if (!b) return; tau = tauKreise(THREE, b); buehne.gruppe.add(tau.mesh); for (const k of welt.daten.getaut ?? []) if (!tauJetzt.has(k.id)) tauJetzt.set(k.id, k.radius); }).catch((e) => console.error('Tauen:', e));

  // ---- the family in front of the house: sprites of the world's kind, standing; a child walks when it moves
  const familie = new Map(); // member id (or 'spieler2') → { b (batch), asset, ort (local metres now), ziel, h, w, phase }
  const ladeBild = (src) => new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = src; });
  /** How big a member is drawn: a child by its age (familie.js), against the age its pictures show; a grown-up as drawn. */
  const massVon = (m) => (m?.art === 'kind' ? massVonAlter(m.alter, register.get(basisVon(register, m.figur, m.aussehen) ?? m.figur)?.alter) : groesseFaktor(m));
  /** A member in the world, walking in winter in its colours, at `ab` (court metres), kept under `schluessel`. */
  const stelle = async (schluessel, m, ab) => {
    const look = m.art === 'tier' ? null : aussehenVon(register, m.figur, m.aussehen ?? {}), id = look?.figur ?? m.figur, ersatz = look?.ersatz ?? {};
    const x = m.art === 'tier' ? {} : register.get(id); if (!x) return null;
    const a = m.art === 'tier' ? asset(TIERARTEN[m.tierart]?.bild) : asset(register.animation(id, 'laufen', 'winter') ?? register.animation(id, 'stehen', 'winter') ?? x.bild?.winter); if (!a) return null;
    const quelle = new URL(a.file, assets).href, farbig = Object.keys(ersatz).length ? await gefaerbt(quelle, ersatz) : await ladeBild(quelle);
    const bild = m.art === 'erwachsen' ? grau(farbig) : farbig; // (the grown-ups of the city are grey outside as they are in the living room: ENTSCHEIDUNGEN E1)
    const b = spriteBatch(THREE, bild, { bilder: a.frames ?? 1, anzahl: 1, fenster: buehne.fenster });
    buehne.gruppe.add(b.mesh);
    const h = (a.worldHeight ?? 1.5) * massVon(m), f = { b, asset: a, h, w: (h * a.frame.w) / a.frame.h, ort: lokal(buehne.frei(ab, heim())), ziel: null, phase: Math.random() * 8 };
    familie.get(schluessel)?.b.mesh.removeFromParent();
    familie.set(schluessel, f);
    return f;
  };
  /** The places of a kind ('erwachsen', 'kind') at 'tuer' or 'entgegen' (orte.json, familie): the n-th, or beside the last. */
  const platzAn = (wo, art, n) => { const l = orteDaten.familie[wo]?.[art] ?? [[0, 1]], last = l[l.length - 1]; return l[n] ?? [last[0] + 0.9 * (n - l.length + 1), last[1] - 0.4]; };
  /** Who stands where: 'tuer' (the household before the house; before the choice all children) or 'entgegen' (to meet
   * the child coming home). The grown-ups of the household in turn on their places, the children nobody plays on theirs. */
  // a far home: the way home ends at the real address (the flag heim.da, from the trip's end to the end of the homecoming);
  // there the family stands, in the city's far picture; otherwise at the stop (the walk's anchor, `heim()`)
  const daheimFern = () => Array.isArray(stand.zuhauseFern) && !!welt.flag('heim.da');
  const anker = () => (daheimFern() ? ferneTuer() : heim());
  const ferneTuer = () => { const p = buehne.zuPlatz(stand.zuhauseFern); return buehne.frei(p, p); };
  async function familieNach(wo) {
    if (wo === 'drinnen') { // the family goes into the house (to the door, then gone): nobody stands out in the storm
      for (const [id, f] of familie) if (id !== 'spieler2') { f.ziel = lokal(anker()); f.hinein = true; }
      return;
    }
    if (wo === 'tuer' && stand.zuhauseFern && !daheimFern()) { for (const [id, f] of familie) if (id !== 'spieler2') { f.b.mesh.removeFromParent(); familie.delete(id); } return; } // (home is far: they are there, not at the stop)
    const soll = new Map(), frei = gespielt(), vorWahl = !frei.size;
    let e = 0, k = 0;
    for (const m of fam.haushalt()) {
      if (m.art === 'tier') continue; // (pets have no pictures yet: they are in the text)
      if (m.art === 'erwachsen') soll.set(m.id, [m, platzAn(wo, 'erwachsen', e++)]);
      else { const n = fam.kinder().indexOf(m); if (vorWahl || !frei.has(m.id)) soll.set(m.id, [m, platzAn(wo, 'kind', wo === 'tuer' ? n : k)]); k++; }
    }
    for (const [id, f] of familie) if (id !== 'spieler2' && !soll.has(id)) { f.b.mesh.removeFromParent(); familie.delete(id); }
    let tuerGeklungen = false;
    for (const [id, [m, off]] of soll) {
      const ziel = lokal(buehne.frei(plus(anker(), drehe(off)), anker()));
      const start = wo === 'entgegen' ? [0, 0] : m.art === 'kind' ? platzAn('tuer', 'kind', fam.kinder().indexOf(m)) : off; // (coming out of the door to meet the child)
      const neu = !familie.get(id), f = familie.get(id) ?? (await stelle(id, m, plus(anker(), drehe(start))));
      if (neu && wo === 'entgegen' && !tuerGeklungen) { tuerGeklungen = true; buehne.klang?.('tuer', { staerke: 0.7 }); }
      if (f) { f.ziel = ziel; f.hinein = false; }
    }
  }
  // two players: the second walks along with the first (its own controls come with the player places: FAMILIENSYSTEM.md, step 6)
  let folger = null;
  async function folgerStellen() {
    folger?.b.mesh.removeFromParent(); folger = null; familie.delete('spieler2');
    const m = fam.get(stand.plaetze?.[2]); if (!m) return;
    const f = await stelle('spieler2', m, plus(buehne.z.ab, [-1.2, 0.8])); if (!f) return;
    familie.delete('spieler2'); folger = f;
  }

  /** The child of a place in the world: its base child walking in winter, in its colours. */
  const zeigeFigur = async (platz) => {
    const p = spieler.get(platz); if (!p) return;
    if (platz === 2) { await folgerStellen(); return; }
    const a = aussehenVon(register, p.figur, p.aussehen); if (!a) return;
    const bild = register.animation(a.figur, 'laufen', 'winter') ?? register.animation(a.figur, 'stehen'), mass = massVon(fam.get(stand.plaetze?.[platz])) || massVonAlter(spieler.alter(platz), register.get(a.figur)?.alter);
    if (buehne.figurWechselnMass) await buehne.figurWechselnMass(bild, a.ersatz, mass); else await buehne.figurWechseln(bild, a.ersatz);
    buehne.figurZeigen(!imZimmer());
  };
  /** Whether the child is still indoors: the opening, before it walks out of the door. */
  const imZimmer = () => q.zustand('prologue.red_ball') === 'offen' || zimmer.offen;

  // ---- the dialogue box (conversations) and the bubble over the child (what it says on the way)
  const einst = stand.einstellungen ?? {};
  const box = dialogBox({
    ...(Number.isFinite(einst.texttempo) ? { tempo: einst.texttempo } : {}), ...(Array.isArray(einst.tasten) && einst.tasten.length ? { tasten: einst.tasten } : {}),
    beiWeiter: async () => {
      if (wahlOffen === 'kinder') { await waehleFamilie(); return; }
      if (wahlOffen === 'haus') { await waehleHaus(); return; }
      if (wahlOffen) { await waehleFigur(wahlOffen); return; }
      d.weiter(); zeige();
    },
    beiWahl: (i) => { d.waehle(i); zeige(); },
    beiAbbruch: () => { if (d?.abbrechen()) { box.verstecke(); sichern(); } },
  });
  /** Who speaks: a player (their child's portrait in their colours, their name), a role of the family (whoever has it
   * here, as the profile names and colours them), or a character. */
  const sprecherInfo = async (a) => {
    if (a.art === 'erzaehler') return { name: null, bild: null };
    const m = a.art === 'rolle' ? wer(a.rolle) : null;
    const platz = a.art === 'spieler' ? a.platz : m ? platzVonMitglied(m.id) : null;
    if (platz) {
      const p = spieler.get(platz), basis = p && aussehenVon(register, p.figur, p.aussehen)?.figur;
      const portraet = basis ? register.portraet(basis, a.ausdruck) : null, x = portraet && aussehenVon(register, p.figur, p.aussehen, portraet);
      return { name: spieler.name(platz) ?? 'Ich', bild: portraet ? await gefaerbtUrl(url(portraet), x.ersatz) : null };
    }
    if (m?.art === 'tier') return { name: nameVon(m), bild: null }; // (a pet speaks without a portrait until it has pictures)
    if (m) {
      const basis = basisVon(register, m.figur, m.aussehen ?? {}) ?? m.figur, portraet = register.portraet(basis, a.ausdruck), x = portraet && aussehenVon(register, m.figur, m.aussehen ?? {}, portraet);
      return { name: nameVon(m), bild: portraet ? (x && Object.keys(x.ersatz ?? {}).length ? await gefaerbtUrl(url(portraet), x.ersatz) : url(portraet)) : null };
    }
    return { name: register.get(a.figur)?.anzeige ?? a.figur, bild: url(register.portraet(a.figur, a.ausdruck)) };
  };
  async function zeige() {
    const a = d?.aktuell;
    if (!a) { box.verstecke(); sichern(); return; }
    const s = await sprecherInfo(a);
    if (d.aktuell?.id !== a.id) return; // (moved on meanwhile)
    box.zeige({ name: s.name, bild: s.bild, text: a.text, wahl: a.wahl, art: a.art === 'rolle' ? (wer(a.rolle) && platzVonMitglied(wer(a.rolle).id) ? 'spieler' : 'figur') : a.art });
  }
  // the gamepad in the story's screens: the open choice has it (figurenWahl, hausWahl), else the dialogue box
  let padZiel = null;
  let padSchnell = false; // (a shoulder button held: the world would sprint with it)
  hoere((s, f) => { padSchnell = !!(s?.zr || s?.r); if (padZiel) padZiel(f); else if (f.west && !box.offen && !waehlt) wechsle(); else box.pad(f); });
  addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && zusammen && !box.offen && !waehlt && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) { e.preventDefault(); wechsle(); } });
  const blase = Object.assign(document.createElement('div'), { id: 'rpgBlase', hidden: true }); blase.setAttribute('role', 'status'); document.body.append(blase);
  const blasen = []; let blaseBis = 0, blaseLauf = null;
  function naechsteBlase() {
    if (!blaseLauf?.aktuell) blaseLauf = blasen.shift() ?? null;
    const a = blaseLauf?.aktuell;
    if (!a) { blaseLauf = null; blase.hidden = true; if (blasen.length) naechsteBlase(); return; }
    blase.textContent = a.text; blase.hidden = false;
    blaseBis = performance.now() + 1500 + 60 * a.text.length;
  }
  /** Start a dialogue: a conversation in the box, or what the child says on the way in the bubble. */
  function gespraech(id, ab = null, zustand = null) {
    const daten = dialoge[id]; if (!daten) { console.error('Gespräch fehlt:', id); return; }
    if (daten.art === 'beilaeufig') {
      if (box.offen) return; // (nothing is said aside while a conversation runs)
      const lauf = starteDialog(daten, { welt, text, bus, ab, da });
      if (blasen.length > 1) blasen.shift(); // (the oldest unsaid remark gives way)
      blasen.push(lauf); if (blase.hidden) naechsteBlase();
      return;
    }
    if (wiederaufnahme || (d && !d.fertig && d.aktuell)) { console.debug('Ein Gespräch läuft noch:', d?.aktuell?.dialog); return; }
    blase.hidden = true; blasen.length = 0; blaseLauf = null;
    d = starteDialog(daten, { welt, text, bus, ab, da, zustand }); zeige();
    sichern(); // (a reload from the very first line on finds the conversation open: see fortsetzeOffenes)
  }
  /** After a reload: the conversation that was open goes on at its line (never from the beginning, never lost). Its stage
   * (the living room, the family at the door) is put back and the actions of the line happen again (all that are safe to
   * repeat: a time step is not). */
  let wiederaufnahme = false; // (true while a conversation is being put back: no other conversation may begin meanwhile)
  async function fortsetzeOffenes() {
    const z = stand.dialoge.offen, daten = z && dialoge[z.dialog];
    if (!daten || daten.art === 'beilaeufig' || !daten.nodes?.[z.knoten]) { stand.dialoge.offen = null; return false; }
    wiederaufnahme = true;
    try { await fortsetzeOffenes2(z, daten); } finally { wiederaufnahme = false; }
    return true;
  }
  async function fortsetzeOffenes2(z, daten) {
    if (z.dialog === 'prolog.zuhause' || (z.dialog === 'prolog.anfang' && z.knoten === 'zimmer_002')) await wohnzimmer(true);
    if (z.dialog === 'prolog.heimkehr') { buehne.kamera('zuhause'); familieNach('entgegen').catch((e) => console.error('Familie:', e)); }
    blase.hidden = true; blasen.length = 0; blaseLauf = null;
    d = starteDialog(daten, { welt, text, bus, da, zustand: z });
    const k = daten.nodes[z.knoten];
    for (const a of [...(k.ereignis ? [k.ereignis] : []), ...(k.aktionen ?? [])]) if (a.typ !== 'zeit' && a.typ !== 'dialog') tu(a, 'dialog');
    zeige();
  }

  async function waehleFigur(platz, { anfang = false } = {}) {
    waehlt = true; box.verstecke();
    const bildVon = async (figur, aussehen = {}) => {
      const a = aussehenVon(register, figur, aussehen), x = asset(register.animation(a.figur, 'laufen', 'winter') ?? register.animation(a.figur, 'stehen'));
      return { bild: x ? await gefaerbtUrl(url(x.id), a.ersatz) : null, bilder: x?.frames ?? 1, breite: x?.frame.w ?? 32, hoehe: x?.frame.h ?? 32 };
    };
    const rolle = (id) => sprache(register.get(id)?.rolle) ?? '';
    const karten = await Promise.all(register.spielbare().filter((id) => spieler.waehlbar(platz).includes(id)).map(async (id) => {
      const f = register.get(id);
      const editor = f.editor ? {
        basen: (f.basis ?? []).map((b) => ({ id: b, titel: `wie ${geraeteNamen[b] || register.get(b).anzeige}${rolle(b) ? ` (${rolle(b)})` : ''}` })),
        gruppen: Object.fromEntries(['haar', 'jacke', 'muetze'].filter((g) => f.editor[g]).map((g) => [g, Object.entries(register.paletten[g] ?? {}).map(([name, farben]) => ({ name, farbe: farben[0], titel: name }))])),
        start: { basis: f.basis?.[0] }, spaeter: `${sprache(f.hinweis_familie) ?? ''} Frisur, Gesicht, Augen und Zubehör kommen später: dafür braucht es eigene Bilder.`.trim(),
      } : null;
      const bildAlter = register.get(f.basis?.[0] ?? id)?.alter ?? null, bisher = spieler.figur(platz) === id ? spieler.alter(platz) : null;
      return { id, titel: geraeteNamen[id] || f.anzeige, unter: [KARTEN[id], rolle(id)].filter(Boolean).join(' · '), name: geraeteNamen[id] ?? '', alter: bisher ?? bildAlter, bildAlter, editor, vorschau: editor ? (a) => bildVon(id, a) : null, ...(await bildVon(id)) };
    }));
    // alone: the sibling stays in the story; its name (on this device) can be given here too
    const geschwisterFeld = platz === 1 && !spieler.get(2) ? (karte, aussehen) => {
      const basis = aussehenVon(register, karte.id, aussehen ?? {})?.figur, anderes = (register.familie?.kinder ?? []).find((k) => k !== basis);
      return anderes ? { id: anderes, titel: `Geschwisterkind${rolle(anderes) ? ` (${rolle(anderes)})` : ''}`, name: geraeteNamen[anderes] ?? '', platzhalter: register.get(anderes).anzeige, alter: altersZahl(stand.geschwister?.alter) ?? register.get(anderes)?.alter } : null;
    } : null;
    const r = await figurenWahl({ karten, frage: anfang ? 'Wer seid ihr?' : platz === 1 ? 'Wer bist du?' : 'Und wer spielt mit?', geschwister: geschwisterFeld, alter: anfang,
      vorschlaege: figDaten.vorschlaege?.namen ?? [], pad: (fn) => { padZiel = fn; }, ...(anfang ? { knopf: 'So sind wir ▶' } : {}) });
    spieler.setze(platz, { figur: r.figur, name: r.name, aussehen: r.aussehen, alter: r.alter ?? spieler.get(platz)?.alter ?? null });
    if (r.name) geraeteNamen[r.figur] = r.name;
    if (r.geschwister?.name) geraeteNamen[r.geschwister.id] = r.geschwister.name;
    if (r.geschwister && r.geschwister.alter != null) stand.geschwister = { alter: r.geschwister.alter };
    if (anfang) welt.setze({ flags: { 'anfang.kinder': true } });
    speicher.save('figurennamen', geraeteNamen);
    const vorher = new Map(familie); // (where each child stood before the choice: member ids)
    stand.familie = familieAusWahl(); familieNeuLaden(); // (the family as chosen: familie.js)
    // the chosen child steps out of the family: it is the figure now, where it stood
    const da = vorher.get(stand.plaetze?.[platz]);
    if (da && platz === 1 && !imZimmer()) buehne.setzeFigur(buehne.zuPlatz(da.ort));
    await zeigeFigur(platz);
    await familieNeu();
    wahlOffen = null; waehlt = false; sichern();
    d.fortsetzen(); zeige();
  }

  // ---- the opening's family: the family builder (baukasten.js) with the standard family and this device's own ones
  async function waehleFamilie() {
    waehlt = true; box.verstecke();
    const geraet = speicher.load('familien', { liste: [] }), liste = Array.isArray(geraet?.liste) ? geraet.liste : [];
    const standard = profilAus(famDaten);
    const profile = [{ id: 'standard', titel: standard.name || 'Familie am Boni', profil: standard }, ...liste.map((x) => ({ id: x.id, titel: x.titel, profil: x.profil, geraet: true }))];
    const start = Math.max(0, profile.findIndex((x) => x.id === geraet?.zuletzt));
    const eigenes = register.get('eigenes');
    const farben = Object.fromEntries(['haar', 'jacke', 'muetze', 'haut'].filter((g) => eigenes?.editor?.[g] || (g === 'haut' && register.paletten.haut)).map((g) => [g, Object.entries(register.paletten[g] ?? {}).map(([name, f]) => ({ name, farbe: f[0] }))]));
    const kinderBilder = (register.familie?.kinder ?? ['kind_a', 'kind_b']).map((id) => ({ id, titel: register.get(id)?.anzeige ?? id }));
    const erwachseneBilder = (register.familie?.eltern ?? ['mama', 'papa']).map((id) => ({ id, titel: `wie ${register.get(id)?.anzeige ?? id}` }));
    const bild = async (m) => {
      if (m.art === 'tier') { const t = asset(TIERARTEN[m.tierart]?.bild); return t ? { bild: url(t.id), bilder: t.frames ?? 1, breite: t.frame.w, hoehe: t.frame.h, mass: Math.min(1, (t.worldHeight ?? 0.6) / 1.2) } : null; }
      const a = aussehenVon(register, m.figur, m.aussehen ?? {}), x = a && asset(register.animation(a.figur, 'laufen', 'winter') ?? register.animation(a.figur, 'stehen'));
      return x ? { bild: await gefaerbtUrl(url(x.id), a.ersatz), bilder: x.frames ?? 1, breite: x.frame.w, hoehe: x.frame.h, mass: massVon(m) } : null;
    };
    const r = await familienBaukasten({ profile, start, bild, kinderBilder, farben, erwachseneBilder, ich: stand.plaetze?.[1], vorschlaege: figDaten.vorschlaege?.namen ?? [], pad: (fn) => { padZiel = fn; } });
    // a changed family is kept on this device (never in the repository), the last one used opens next time
    let profilId = r.profilId;
    if (r.geaendert) {
      if (profilId === 'standard') profilId = `eigene-${Date.now().toString(36)}`;
      const titel = profile.find((x) => x.id === r.profilId && x.geraet)?.titel ?? 'Unsere Familie';
      speicher.save('familien', { liste: [{ id: profilId, titel, profil: r.profil }, ...liste.filter((x) => x.id !== profilId)].slice(0, 6), zuletzt: profilId });
    } else speicher.save('familien', { liste, zuletzt: profilId });
    stand.familie = r.profil; stand.plaetze = { 1: r.ich }; familieNeuLaden();
    // the player's place as before (figuren.js, mitspieler): the child's picture, name, age and look
    const m = fam.get(r.ich);
    spieler.entferne(2); spieler.entferne(1);
    spieler.setze(1, { figur: m.figur, name: m.name, aussehen: m.aussehen ?? {}, alter: m.alter });
    stand.geschwister = { alter: fam.geschwisterVon(r.ich)[0]?.alter ?? null }; // (for a save read by Stand 146)
    welt.setze({ flags: { 'anfang.kinder': true } });
    await zeigeFigur(1); await familieNeu();
    wahlOffen = null; waehlt = false; sichern();
    d.fortsetzen(); zeige();
  }

  // ---- the opening's home: a house of the neighbourhood (wohnorte.js), shown in the world while one chooses
  let haeuser = null, hausMarke = null, hausLicht = null, geoDaten = null, geoFertig = null;
  /** The quarter's data (the houses, all footprints, the street segments; local metres), loaded once. */
  const geoLaden = () => (geoDaten ??= (async () => {
    const geo = (f) => fetch(new URL(`../geo/${f}`, ort)).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });
    const [rahmen, gebaeude, wege] = await Promise.all([geo('rahmen.json'), geo('gebaeude.geojson'), geo('wege.geojson')]);
    haeuser = wohnorte(gebaeude, wege, rahmen.ursprung_utm32);
    const segs = segmente(wege, rahmen.ursprung_utm32);
    geoFertig = { haeuser, ringe: ringe(gebaeude, rahmen.ursprung_utm32), segs, platzSegs: segs.map(([a, b]) => [buehne.zuPlatz(a), buehne.zuPlatz(b)]) }; // (platzSegs: court metres, as the trail)
    return geoFertig;
  })().catch((e) => { geoDaten = null; throw e; }));
  async function waehleHaus() {
    waehlt = true; box.verstecke();
    const geoJetzt = await geoLaden();
    const platzVon = (h) => buehne.frei(buehne.zuPlatz(h.tuer), buehne.zuPlatz(h.strassenPunkt)); // (in front of the door, out of walls and fences)
    const start = naechsterWohnort(haeuser, lokal(heim()));
    for (const f of familie.values()) f.b.mesh.removeFromParent(); familie.clear(); // (the family is indoors now)
    buehne.figurZeigen(false); buehne.kamera('zuhause');
    const material = new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.5, depthTest: false, depthWrite: false });
    const zeigeHaus = (i) => {
      const h = haeuser[i]; buehne.setzeFigur(platzVon(h)); buehne.isoBlick?.({ stufe: 7, ziel: h.mitte }); // (the whole house and its street in the picture)
      hausMarke?.removeFromParent(); hausMarke?.geometry.dispose();
      const form = new THREE.Shape(h.ring.map(([x, y]) => new THREE.Vector2(x, y)));
      hausMarke = new THREE.Mesh(new THREE.ShapeGeometry(form), material); hausMarke.position.z = h.hoehe + 0.3; hausMarke.renderOrder = 999; hausMarke.frustumCulled = false;
      buehne.gruppe.add(hausMarke); hausLicht = [...h.tuer, 1.2];
    };
    // anywhere else in Hannover: the address book loads with the picker (hannover.js; ALKIS, LGLN CC BY 4.0)
    const buch = adressen ?? (await ladeAdressen(hannover('adressen.json.gz')).then((b) => (adressen = b)) /* (ladeAdressen gives the book itself: wrapped twice, every street was a number, 30.11.) */.catch((e) => { console.warn('Adressen nicht geladen:', e); return null; }));
    const suche = buch ? { strassen: (t) => buch.suche(t, 12), nummern: (t) => buch.hausnummern(t) } : null;
    const i = await hausWahl({ haeuser, start, blaettere: (j, wie) => blaettere(haeuser, j, wie), beiWechsel: zeigeHaus, pad: (fn) => { padZiel = fn; }, suche });
    hausMarke?.removeFromParent(); hausMarke?.geometry.dispose(); material.dispose(); hausMarke = null; hausLicht = null; buehne.isoBlick?.({ stufe: 10 });
    const fern = typeof i === 'object' ? buch?.adresse(i.strasse, i.nr) : null;
    // home is always the address entered (or the house chosen); where it can be walked to, the door is a free point in
    // front of that house; else the story begins at the stop on the quarter's edge and the way home ends at the address
    let art = fern ? heimArt(fern.ort, { haeuser, segs: geoJetzt.segs }) : { art: 'haus', haus: haeuser[typeof i === 'number' ? i : start] ?? haeuser[0] };
    welt.setze({ flags: { 'heim.fern': art.art === 'fern' } });
    if (art.art === 'fern') {
      stand.zuhauseFern = fern.ort.map((v) => Math.round(v)); stand.zuhauseRichtung = null;
      stand.zuhause = buehne.frei(buehne.zuPlatz(haltestelle(fern.ort, geoJetzt.segs)), [0, 0]).map((v) => Math.round(v * 10) / 10);
    } else {
      stand.zuhauseFern = null;
      let tuer, strasse;
      if (art.art === 'haus') { tuer = art.haus.tuer; strasse = art.haus.strassenPunkt; stand.zuhause = platzVon(art.haus).map((v) => Math.round(v * 10) / 10); }
      else { tuer = tuerVor(fern.ort, art.strassenPunkt, geoJetzt.ringe); strasse = art.strassenPunkt; stand.zuhause = buehne.frei(buehne.zuPlatz(tuer), buehne.zuPlatz(strasse)).map((v) => Math.round(v * 10) / 10); }
      const zur = buehne.zuPlatz([strasse[0] - tuer[0], strasse[1] - tuer[1]]), n = Math.hypot(...zur) || 1;
      stand.zuhauseRichtung = [Math.round((zur[0] / n) * 1000) / 1000, Math.round((zur[1] / n) * 1000) / 1000]; // (the family stands facing this street)
    }
    orte.zuhause.ort = stand.zuhause; spurPunkte = spurVonHeim();
    for (const m of stand.familie.mitglieder) delete m.einrichtung; einrichtungenZuweisen(); // (the nearest Krippe, Kita or school from the new home)
    buehne.setzeFigur(startOrt());
    welt.setze({ flags: { 'anfang.haus': true } });
    await familieNeu();
    wahlOffen = null; waehlt = false; sichern();
    d.fortsetzen(); zeige();
  }
  /** The family put anew before the (perhaps new) home, the children as chosen. */
  async function familieNeu() { for (const f of familie.values()) f.b.mesh.removeFromParent(); familie.clear(); await familieNach('tuer'); }

  // ---- kapitel 1, the everyday: each child to Krippe, Kita or school by its age (the facility from hannover.js when
  // the data is there and chosen on this device: member.einrichtung), the way there by distance as a trip over the city
  // the kind by age is hannover.js's (alltagsArt): the words and the facility chosen come from the same rule
  const ALLTAGSTITEL = { krippe: 'Krippe', kita: 'Kita', grundschule: 'Grundschule', weiterfuehrend: 'Schule' };
  const artVon = (m) => alltagsArt(m.alter ?? 8) ?? 'weiterfuehrend';
  const alltagVon = (m) => {
    if (!m || m.art !== 'kind') return null;
    const art = artVon(m), titel = ALLTAGSTITEL[art];
    return { art, titel: m.einrichtung?.name ? m.einrichtung.name : titel, ort: Array.isArray(m.einrichtung?.ort) ? m.einrichtung.ort : null, artTitel: titel };
  };
  // the facilities and the addresses of the whole city (hannover.js; ODbL and LGLN CC BY 4.0), loaded in the background
  const hannover = (f) => new URL(`../hannover/${f}`, ort).href;
  /** Where home is, in local metres: far away (anywhere in Hannover) or at the door in the quarter. */
  const heimLokal = () => (Array.isArray(stand.zuhauseFern) ? stand.zuhauseFern : lokal(heim()));
  let einrichtungen = null, adressen = null;
  /** Each child without one gets the nearest Krippe, Kita or school of the kind for its age (kept in the save: the device
   * only). One kept from before that is of another kind (a Hort for a schoolchild: Stand 150 chose by age alone, review
   * R1) is chosen anew. */
  function einrichtungenZuweisen() {
    if (!einrichtungen) return;
    let neu = false;
    for (const m of stand.familie.mitglieder) {
      if (m.art !== 'kind') continue;
      const art = artVon(m);
      if (m.einrichtung) {
        const war = einrichtungen.liste.find((e) => e.id === m.einrichtung.id);
        if (!war || war.arten.includes(art)) continue; // (unknown to today's data: kept as it is)
        delete m.einrichtung; neu = true;
      }
      const e = einrichtungen.fuer(m.alter ?? 8, heimLokal(), { n: 1, art })[0];
      if (e) { m.einrichtung = { id: e.id, name: e.name, ort: e.ort }; neu = true; }
    }
    if (neu) { stand.familie = normalisiere(stand.familie); familieNeuLaden(); }
  }
  ladeEinrichtungen(hannover('einrichtungen.json')).then((b) => { einrichtungen = b; einrichtungenZuweisen(); }) /* (ladeEinrichtungen gives the book itself) */.catch((e) => console.warn('Einrichtungen nicht geladen:', e));
  /** A trip over the city from `von` to `nach` (local metres), as one gets there (hannover.js): `zeilen` say it. */
  async function reise(von, nach, { zeilen = [], halten = false, alter = fam.get(ich())?.alter ?? 8 } = {}) {
    const pfad = fahrtKamera(von, nach, wegArt(Math.hypot(nach[0] - von[0], nach[1] - von[1]), alter));
    const z = pfad.zeilen.slice(0, zeilen.length).map((x, i) => ({ ...x, text: zeilen[i].replace(/\{([a-z0-9_.]+)\}/gi, (_, n) => namen(n) ?? '…') }));
    buehne.figurZeigen(false);
    await buehne.kamerafahrt({ punkte: pfad.kamera, zeilen: z, halten });
  }
  /** The way home when home is far (the prologue's end of the red trail at the stop): on to the real address, then the family
   * waits at its door. `danach`: the dialogue that follows (the homecoming); a near home has nothing to add. The flag
   * heim.fahrt keeps a reload from losing the trip (the regie begins it again), heim.da holds until the homecoming is told. */
  const HEIMTEXT = {
    laufen: ['Der Rest des Weges war nicht mehr weit.', 'Dann tauchte das Haus auf, und im Fenster brannte Licht.'],
    roller: ['Auf dem Roller ging es den leeren Gehweg entlang.', 'Dann tauchte das Haus auf, und im Fenster brannte Licht.'],
    rad: ['Mit dem Fahrrad durch die graue Stadt, den Puck fest in der Jackentasche.', 'Dann tauchte das Haus auf, und im Fenster brannte Licht.'],
    bus: ['Im Bus nach Hause. Draußen zog die graue Stadt vorbei.', 'Dann tauchte das Haus auf, und im Fenster brannte Licht.'],
    bahn: ['In der Stadtbahn nach Hause. Draußen zog die graue Stadt vorbei.', 'Dann tauchte das Haus auf, und im Fenster brannte Licht.'],
  };
  let heimwegLaeuft = false;
  async function heimweg(danach = null) {
    const fern = stand.zuhauseFern;
    if (!Array.isArray(fern) || welt.flag('heim.da')) { if (danach) gespraech(danach); return; }
    if (heimwegLaeuft) return;
    heimwegLaeuft = true; waehlt = true; box.verstecke();
    try {
      welt.setze({ flags: { 'heim.fahrt': true } }); sichern();
      const von = lokal(heim()), alter = fam.get(ich())?.alter ?? 8;
      await reise(von, fern, { zeilen: HEIMTEXT[wegArt(Math.hypot(fern[0] - von[0], fern[1] - von[1]), alter)] ?? HEIMTEXT.bahn });
      welt.setze({ flags: { 'heim.fahrt': false, 'heim.da': true } });
      buehne.setzeFigur(ferneTuer()); buehne.figurZeigen(!!spieler.figur(1)); if (spieler.get(2)) await zeigeFigur(2);
      await familieNeu(); buehne.kamera('zuhause');
    } finally { heimwegLaeuft = false; waehlt = false; sichern(); }
    if (danach) gespraech(danach);
  }
  /** „Kind A ging in die Grundschule, Kind B in die Kita. Und die Großen zu ihren Terminen.“ */
  function alltagSatz() {
    const k = fam.kinder(), erst = k.find((m) => m.id === ich()) ?? k[0], reihe = [erst, ...k.filter((m) => m !== erst)];
    const teile = reihe.map((m, i) => `${i === 0 ? `${nameVon(m)} ging in die` : `${nameVon(m)} in die`} ${alltagVon(m).titel}`);
    const kinder = teile.length < 2 ? teile[0] : `${teile.slice(0, -1).join(', ')} und ${teile.at(-1)}`;
    return `${kinder}. Und die Großen zu ihren Terminen.`;
  }
  /** How one gets there (until hannover.js decides by stops and lines): by distance and age. */
  const WEGTEXT = {
    laufen: ['Zu Fuß durch Reif und Papier, an grauen Häusern vorbei.', 'Niemand auf dem Gehweg sah sich um.'],
    roller: ['Mit dem Roller über den leeren Gehweg.', 'Die Großen hasteten vorbei, das Telefon am Ohr.'],
    rad: ['Mit dem Fahrrad durch die graue Stadt.', 'An jeder Ampel standen die Großen und warteten, ohne aufzusehen.'],
    bus: ['Im Bus. Alle Großen starrten auf ihre Telefone.', 'Draußen zog die graue Stadt vorbei, Haltestelle um Haltestelle.'],
    bahn: ['In der Stadtbahn. Alle Großen starrten auf ihre Telefone.', 'Draußen zog die graue Stadt vorbei.'],
  };
  let schulPunkt = null;
  async function schulweg(richtung) {
    waehlt = true; box.verstecke();
    einrichtungenZuweisen();
    const m = fam.get(ich()), heimL = heimLokal(), e = alltagVon(m);
    if (!schulPunkt) schulPunkt = e?.ort ?? [heimL[0] + 650, heimL[1] - 780]; // (no facility known: one a little way off)
    const [von, nach] = richtung === 'zurueck' ? [schulPunkt, heimL] : [heimL, schulPunkt];
    const art = wegArt(Math.hypot(nach[0] - von[0], nach[1] - von[1]), m.alter);
    const [z1, z2] = WEGTEXT[art] ?? WEGTEXT.bahn;
    await reise(von, nach, { zeilen: richtung === 'zurueck' ? ['Endlich: zurück nach Hause.', '{spielende.namen}: nur noch ein Gedanke. Der Boni.'] : [z1, z2], halten: richtung !== 'zurueck' });
    if (richtung === 'zurueck') { buehne.figurZeigen(true); await familieNeu(); }
    waehlt = false; sichern();
    d?.fortsetzen(); zeige();
  }
  // ---- kapitel 1, together: all the children of the household go out; one plays, the others follow; X or Tab switches
  let zusammen = false; const begleiter = new Map(); // member id → sprite
  const kinderLeiste = Object.assign(document.createElement('div'), { id: 'kinderLeiste', hidden: true });
  kinderLeiste.setAttribute('role', 'group'); kinderLeiste.setAttribute('aria-label', 'Kinder (Tab oder X: wechseln)');
  document.getElementById('obenLinks')?.append(kinderLeiste);
  function leisteNeu() {
    const kinder = fam.kinder().filter((m) => (platzVonMitglied(m.id) ?? 1) === 1 || m.id === ich());
    kinderLeiste.hidden = !zusammen || kinder.length < 2;
    kinderLeiste.replaceChildren(...kinder.map((m) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: `k${m.id === ich() ? ' an' : ''}`, textContent: nameVon(m), title: m.id === ich() ? 'Dieses Kind spielst du' : 'Wechseln (Tab oder X)' });
      b.onclick = () => { if (m.id !== ich()) wechsle(m.id); };
      return b;
    }));
  }
  async function zusammenLos(an) {
    zusammen = an; stand.geschichte.zusammen = an;
    for (const [, f] of begleiter) f.b.mesh.removeFromParent(); begleiter.clear();
    if (an) {
      buehne.figurZeigen(true); zimmer.weg();
      let i = 0;
      for (const m of [...fam.kinder(), ...fam.tiere().filter((t) => TIERARTEN[t.tierart]?.draussen)]) { // (the dog comes along too)
        if (m.id === ich() || platzVonMitglied(m.id) > 1) continue;
        const f = await stelle(`begleiter:${m.id}`, m, plus(buehne.z.ab, [-1.4 * ++i, 0.6])); familie.delete(`begleiter:${m.id}`);
        if (f) begleiter.set(m.id, f);
      }
      for (const m of fam.kinder()) familie.get(m.id)?.b.mesh.removeFromParent(), familie.delete(m.id); // (they are out, not at the door)
      if (q.zustand('kapitel1.boni') === 'offen') q.starte('kapitel1.boni');
    }
    leisteNeu(); sichern();
  }
  /** The next child (or `zuId`) plays now: it is where it walked, the one before follows from where it stood. */
  async function wechsle(zuId = null) {
    if (!zusammen || waehlt || box.offen) return;
    const kinder = fam.kinder().filter((m) => !(platzVonMitglied(m.id) > 1));
    if (kinder.length < 2) return;
    const i = kinder.findIndex((m) => m.id === ich()), neu = zuId ? fam.get(zuId) : kinder[(i + 1) % kinder.length], alt = fam.get(ich());
    if (!neu || neu.id === alt.id) return;
    const f = begleiter.get(neu.id), altAb = [...buehne.z.ab], neuAb = f ? buehne.zuPlatz(f.ort) : altAb;
    f?.b.mesh.removeFromParent(); begleiter.delete(neu.id);
    stand.plaetze = { ...stand.plaetze, 1: neu.id };
    spieler.entferne(1); spieler.setze(1, { figur: neu.figur, name: neu.name, aussehen: neu.aussehen ?? {}, alter: neu.alter });
    buehne.setzeFigur(neuAb); buehne.gleite(altAb); await zeigeFigur(1);
    const g = await stelle(`begleiter:${alt.id}`, alt, altAb); familie.delete(`begleiter:${alt.id}`);
    if (g) begleiter.set(alt.id, g);
    buehne.klang?.('pass', 0.6); leisteNeu(); sichern();
  }

  // ---- the living room (wohnzimmer3.js): the family in it, the grown-ups grey, the children as big as their age
  const zimmer = starteWohnzimmer();
  async function zimmerFiguren() {
    const liste = [];
    const bildVon = async (id, ersatz = {}) => {
      const a = asset(register.animation(id, 'laufen', 'winter') ?? register.animation(id, 'stehen', 'winter') ?? register.get(id)?.bild?.winter); if (!a) return null;
      const quelle = new URL(a.file, assets).href;
      return { bild: Object.keys(ersatz).length ? await gefaerbt(quelle, ersatz) : await ladeBild(quelle), bilder: a.frames ?? 1, fw: a.frame.w, fh: a.frame.h, meter: a.worldHeight ?? 1.5 };
    };
    // the household as the profile has it (familie.js): the grown-ups grey, the children in their colours and sizes
    for (const m of fam.haushalt()) {
      if (m.art === 'tier') { // (the pets: never grey; only those whose picture is chosen)
        const t = asset(TIERARTEN[m.tierart]?.bild); if (!t) continue;
        liste.push({ id: m.id, rolle: 'tier', bild: await ladeBild(new URL(t.file, assets).href), bilder: t.frames ?? 1, fw: t.frame.w, fh: t.frame.h, meter: t.worldHeight ?? 0.6 });
        continue;
      }
      const a = aussehenVon(register, m.figur, m.aussehen ?? {}), b = a && (await bildVon(a.figur, a.ersatz)); if (!b) continue;
      const platz = platzVonMitglied(m.id);
      if (m.art === 'erwachsen') liste.push({ id: m.id, rolle: 'eltern', grau: true, ...b });
      else liste.push({ id: platz ? `spieler${platz}` : m.id, rolle: platz === 1 ? 'spieler' : 'geschwister', ...b, meter: b.meter * massVon(m) });
    }
    zimmer.setze(liste);
  }
  async function wohnzimmer(an) {
    if (an) { await zimmerFiguren(); zimmer.zeige(); buehne.figurZeigen(false); return; }
    await zimmer.raus('spieler1'); buehne.klang?.('tuer', { staerke: 0.8 });
    if (stand.zuhauseFern) await reise(stand.zuhauseFern, lokal(heim()), { zeilen: ['Mit der Bahn quer durch die graue Stadt.', 'Die Haltestelle am Boni. Der Wind wurde stärker.'] }); // (home is far: by tram into the quarter)
    buehne.setzeFigur(startOrt()); buehne.figurZeigen(!!spieler.figur(1)); if (spieler.get(2)) await zeigeFigur(2);
    buehne.kamera('zuhause'); sichern();
  }

  // ---- the stage's actions (dialogue and direction): what each does here
  let lichtZiel = 0, licht = 0, spurAn = false, spurHeim = false, grabenAn = false, aufhebenAn = false, gegraben = Math.round((puck?.gegraben ?? 0) * GRABEN);
  function tu(a, quelle) {
    switch (a.typ) {
      case 'figurwahl': if (quelle === 'dialog') wahlOffen = a.platz; break;
      case 'kinderwahl': if (quelle === 'dialog') wahlOffen = 'kinder'; break;
      case 'hauswahl': if (quelle === 'dialog') wahlOffen = 'haus'; break;
      case 'auftrag_start': q.starte(a.id); break; // (the quests know no dialogues: the stage starts them)
      case 'welt': if (quelle === 'regie') { const { typ, ereignis, regie, takt, ...rest } = a; bus.sende('welt', { ...rest, typ: ereignis }); } break;
      case 'kamera': buehne.kamera(a.cue); break;
      case 'wetter': sturm.sturm(a.sturm, a.sekunden ?? 0); welt.storyWetter(a.sturm > 0.3 ? 'sturm' : a.sturm > 0 ? 'schnee' : 'ruhig'); schneefall(a.sturm > 0); break;
      case 'taue': welt.taue(a.mitte, a.radius, a.id, { ziel: a.ziel, je_stunde: a.je_stunde }); if (!tauJetzt.has(a.id)) tauJetzt.set(a.id, 0.2); sichern(); break;
      case 'finde': case 'berge': welt.berge(a.ding); q.pruefe(); sichern(); break;
      case 'entdecke': welt.entdecke(a.ding); q.pruefe(); sichern(); break;
      case 'ort_freischalten': welt.oeffne(a.ort); sichern(); break;
      case 'zeit': if (Number.isFinite(a.stunde)) welt.uhr(a.stunde); if (a.vergehe > 0) welt.vergehe(a.vergehe); sichern(); break;
      case 'dialog': gespraech(a.id, a.ab ?? null); break;
      case 'szene': szene(a); break;
      default: console.debug('Geschichte: Aktion ohne Bühne', a);
    }
  }
  function szene(a) {
    switch (a.was) {
      case 'leuchten': lichtZiel = a.stufe; break;
      case 'spur': spurAn = !!a.sichtbar; spurHeim = a.richtung === 'heim'; break; // (richtung 'heim': read backwards, from the Boni to the door)
      case 'graben': grabenAn = !!a.an; break;
      case 'aufheben': aufhebenAn = !!a.an; if (aufhebenAn && puck && !puck.liegtFrei) puck.frei(); break;
      case 'farbhauch': { const an = a.an !== false; document.getElementById('rpgDialog')?.classList.toggle('farbhauch', an); for (const [id, fg] of familie) if (fam.get(id)?.art === 'erwachsen') fg.b.wangen?.(an); break; } // (a hint of colour on the cheeks of the one who speaks: css/rpg.css)
      case 'puls': puck?.puls(); sturm.puls(); buehne.klang?.('puls'); break;
      case 'familie': familieNach(a.wo).catch((e) => console.error('Familie:', e)); break;
      case 'wohnzimmer': wohnzimmer(!!a.an).catch((e) => { console.error('Wohnzimmer:', e); zimmer.weg(); buehne.figurZeigen(true); }); break;
      case 'klang': buehne.klang?.(a.name, a.mehr); break;
      case 'ende': setTimeout(() => meldung(welt.flag('k1.boni') ? { titel: 'KAPITEL 1', zeile: 'Was kann der Puck? Fortsetzung folgt …', sekunden: 7 } : { titel: 'ENDE DES PROLOGS', zeile: 'Die Stadt wartet auf ihre Farben.', sekunden: 7 }), 600); break;
      case 'heimweg': heimweg(a.danach ?? null).catch((e) => { console.error('Heimweg:', e); d?.fortsetzen(); zeige(); }); break;
      case 'schulweg': schulweg(a.richtung).catch((e) => { console.error('Schulweg:', e); waehlt = false; d?.fortsetzen(); zeige(); }); break;
      case 'zusammen': zusammenLos(a.an !== false).catch((e) => console.error('Zusammen:', e)); break;
      default: console.debug('Geschichte: Szene ohne Bühne', a);
    }
  }
  bus.an('regie_takt', (e) => { if (e.takt === 'stille') stilleBis = zeit + 2.5; }); // (the music holds its breath for 2.5 s)
  bus.an('dialog_aktion', (a) => tu(a, 'dialog'));
  bus.an('regie_aktion', (a) => tu(a, 'regie'));
  bus.an('dialog_ende', (e) => { document.getElementById('rpgDialog')?.classList.remove('farbhauch'); for (const fg of familie.values()) fg.b.wangen?.(false); if (e.dialog === 'prolog.heimkehr' && welt.flag('heim.da')) welt.setze({ flags: { 'heim.da': false } }); sichern(); }); // (the far home: the story goes on from the stop again)
  bus.an('dialog_knoten', (e) => {
    if (dialoge[e.dialog]?.art === 'beilaeufig') return;
    const v = stand.dialoge.verlauf; v.push(`${e.dialog}.${e.knoten}`); if (v.length > 300) v.splice(0, v.length - 300); // (what was said, for later chapters)
    if (d && d.aktuell) sichern();
  });
  bus.an('dialog_wahl', (e) => { welt.waehle(`${e.dialog}.${e.knoten}`, e.wahl); sichern(); }); // (the answers stay: conditions can ask for them)
  bus.an('dialog_abbruch', (e) => { verlassen = e.zustand; });
  // the quests' notes (the quests only send events; what shows is decided here): a quest's start, the objectives marked „melden“
  bus.an('auftrag_gestartet', (e) => { if (aufDaten.auftraege[e.id]?.still) { sichern(); return; } meldung({ titel: sprache(e.titel).toUpperCase(), zeile: sprache(e.ziel?.text) }); sichern(); });
  bus.an('ziel_erledigt', (e) => { if (e.naechstes?.melden) meldung({ titel: 'ZIEL', zeile: sprache(e.naechstes.text), sekunden: 3.5 }); sichern(); });
  bus.an('auftrag_erledigt', () => sichern());
  bus.an('auftrag_gescheitert', (e) => { meldung({ titel: sprache(e.titel).toUpperCase(), zeile: e.wiederholbar ? 'Nicht geschafft. Versuch es noch einmal.' : 'Nicht geschafft.', sekunden: 4 }); sichern(); });

  // ---- what the child can do here (the action key, the button at the fixed place)
  let schrittAb = null, schrittWeg = 0, stilleBis = 0;
  let hoch = 0, hopp = null, knien = 0, inWehe = null, anlauf = null, letzterStich = 0, aufhebenIn = 0;
  const STICH_ABSTAND = 450; // ms: a spadeful takes its time (the keys in between are lost), digging is work
  const nah = (ab, r) => Math.hypot(buehne.z.ab[0] - ab[0], buehne.z.ab[1] - ab[1]) <= r;
  function moeglich() {
    if (box.offen || waehlt || !laeuft) return null;
    if (grabenAn && puck && !puck.liegtFrei && nah(orte.mitte.ort, orte.mitte.radius + 0.6)) return { art: 'graben' };
    if (aufhebenAn && puck && !puck.getragen && nah(orte.mitte.ort, orte.mitte.radius + 0.6)) return { art: 'aufheben' };
    let best = null, bd = 1e9;
    for (const e of entdeckungen) {
      if (e.gemacht && e.aktion !== 'springen') continue;
      const dd = Math.hypot(buehne.z.ab[0] - e.ort[0], buehne.z.ab[1] - e.ort[1]);
      if (dd <= e.radius + 1.6 && dd < bd) { bd = dd; best = e; }
    }
    return best ? { art: best.aktion, e: best } : null;
  }
  const entdeckt = (e) => { if (e.gemacht) return; e.gemacht = true; welt.entdecke(e.id); bus.sende('welt', { typ: 'entdeckt', ding: e.id }); if (e.dialog) gespraech(e.dialog, e.ab); sichern(); };
  const figurAmBild = () => buehne.zumBild([...lokal(buehne.z.ab), 0.1]);
  function aktion() {
    const m = moeglich(); if (!m) return false;
    const fuss = figurAmBild();
    if (m.art === 'springen') { if (!hopp) hopp = { t: 0, e: m.e }; }
    else if (m.art === 'ansehen') entdeckt(m.e);
    else if (m.art === 'werfen') { const ziel = buehne.zumBild([...lokal(m.e.ort), 0.5]); if (fuss && ziel) sturm.wurf({ x: fuss.x, y: fuss.y - 30 }, ziel, () => { sturm.puff(ziel.x, ziel.y, 22); entdeckt(m.e); }); else entdeckt(m.e); }
    else if (m.art === 'graben') {
      const jetzt = performance.now(); if (jetzt - letzterStich < STICH_ABSTAND || anlauf) return true; letzterStich = jetzt; // (used, but nothing happens: the next spadeful is not yet)
      if (gegraben === 0) { // the first spadeful: the child steps (no jump) to 0.9 m beside the light, facing it: both are seen
        const r = buehne.rechts(), seite = buehne.zuPlatz([-r[0] * 0.9, -r[1] * 0.9]), nach = buehne.frei(plus(orte.mitte.ort, seite), orte.mitte.ort), weg = Math.hypot(nach[0] - buehne.z.ab[0], nach[1] - buehne.z.ab[1]);
        if (weg > 0.2) anlauf = { von: [...buehne.z.ab], nach, t: 0, dauer: Math.min(0.9, Math.max(0.25, weg / 3.5)) };
        buehne.z.rechts = true;
      }
      gegraben = Math.min(GRABEN, gegraben + 1); knien = 0.35; puck.stufe(gegraben / GRABEN);
      const p = buehne.zumBild([0, 0, 0.2]); if (p) sturm.puff(p.x, p.y, 26);
      buehne.klang?.('graben', { stich: gegraben, staerke: 0.4 + 0.6 * (gegraben / GRABEN) });
      if (gegraben === GRABEN - 2) bus.sende('welt', { typ: 'graben_fast' });
      if (gegraben === GRABEN) { puck.frei(); grabenAn = false; buehne.klang?.('fund'); bus.sende('welt', { typ: 'puck_ausgegraben' }); }
    } else if (m.art === 'aufheben') { aufhebenAn = false; aufhebenIn = 0.3; knien = 0.4; } // (bending down first; the puck is in the hand after it: the frame loop)
    return true;
  }

  /** Whether snow falls at all (the world's own light snow too): after the storm, the air is still. */
  function schneefall(ja) { sturm.schneit(ja); buehne.schneefall?.(ja); }
  if (welt.wetter() === 'ruhig') schneefall(false);
  // ---- the state brought back: the puck carried, lying free, or still buried; the melted circle
  if (puck) {
    if (welt.geborgen('roter_puck')) puck.tragen(true);
    else if (welt.flag('regie.stille')) puck.frei();
  }
  // where the child starts: at home (a new story), where it was (a story under way)
  const unterwegs = imProlog() && Array.isArray(stand.geschichte.ort);
  /** Where the child starts at home: its own place among the children before the door. */
  const startOrt = () => (unterwegs ? stand.geschichte.ort : buehne.frei(plus(heim(), drehe(platzAn('tuer', 'kind', Math.max(0, fam.kinder().findIndex((m) => m.id === ich()))))), heim()));
  buehne.setzeFigur(startOrt());
  if (spieler.figur(1)) await zeigeFigur(1); else buehne.figurZeigen(false); // (before the choice the children stand with the family; indoors: hidden)
  if (spieler.get(2)) await zeigeFigur(2);
  // the device's own home: the menu row puts it where the child stands now (kept only on this device)
  buehne.zuhauseMenue?.(() => {
    stand.zuhause = [...buehne.z.ab].map((v) => Math.round(v * 10) / 10); stand.zuhauseRichtung = null; orte.zuhause.ort = stand.zuhause; sichern();
    familieNach('tuer'); meldung({ titel: 'ZUHAUSE', zeile: 'Hier wohnt ihr jetzt (nur auf diesem Gerät).', sekunden: 3 });
  });

  // the save as a file (a backup, another device) and back: the file holds the names given here, so it stays with the family
  // from the beginning: the story starts anew (the save it replaces is kept aside under spielstand.vorher)
  const vonVorn = () => {
    if (!confirm('Die Geschichte von vorn beginnen? Der bisherige Spielstand wird aufgehoben, nicht gelöscht.')) return;
    speicher.save('spielstand.vorher', stand);
    const neu = { ...ladeSpielstand({ load: () => null, save() {} }).stand, einstellungen: stand.einstellungen ?? {} };
    speichereSpielstand(speicher, neu); location.reload();
  };
  buehne.menueZeile?.('neuZeile', vonVorn);
  buehne.menueZeile?.('sichernZeile', () => {
    sichern();
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([exportiere(stand)], { type: 'application/json' })), download: `borstenboom-spielstand-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  buehne.menueZeile?.('ladenZeile', () => {
    const wahl = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/json,.json' });
    wahl.onchange = async () => {
      const datei = wahl.files?.[0]; if (!datei) return;
      const r = importiere(await datei.text());
      if (r.fehler) { meldung({ titel: 'SPIELSTAND', zeile: `Nicht geladen: ${r.fehler}.`, sekunden: 5 }); return; }
      speicher.save('spielstand.vorher', ladeSpielstand(speicher).stand); // (the one it replaces is kept aside, never lost)
      speichereSpielstand(speicher, r.stand); location.reload();
    };
    wahl.click();
  });

  // ---- the direction starts once the world is shown (after the title); then every frame
  const regie = starteRegie(regieDaten, { orte, welt, bus });
  let laeuft = false, speicherUhr = 0, fuehren = null, zeit = 0, spurGefolgt = false;
  let fadenRoute = null, fadenSchl = '', fadenUhr = 0, fadenNeuUhr = 0, fadenZiel = null;
  // ---- the evening of the way home (look `fluch`; elsewhere the stage does nothing): dusk comes slowly over the way, here and
  // there a light goes on in a house near the trail, people look out curiously and shimmer faintly with colour as the child
  // with the puck passes; the own home glows warmest. No text, no mechanics: only the stage's `daemmerung` and `fensterLicht`.
  const abend = { wert: 0, letzt: 0, fenster: null, schl: '', letzte: -9, uhr: 0, haus: 0 };
  const WEGHEIM = 80, ABSTAND = 45;
  function abendFenster() { // the houses near the trail, one every 30 … 60 m, (court metres along the trail from the door)
    const sp = spurPunkte, h = geoFertig?.haeuser;
    if (!h?.length || sp.length < 2) return [];
    const gesamt = weglaenge(sp), heimL = lokal(heim()), aus = [], genommen = new Set();
    for (let k = 0, s = gesamt - 25; s > 20; k++, s -= ABSTAND * (0.7 + 0.6 * ((k * 7919) % 10) / 10)) {
      const p = spurProben(sp, sp[0], { schritt: 1, lang: s + 1 }).at(-1)?.p; if (!p) continue;
      const pl = lokal(p); let best = null;
      for (const x of h) { const d = Math.hypot(x.mitte[0] - pl[0], x.mitte[1] - pl[1]); if (d >= 9 && d <= 30 && !genommen.has(x) && Math.hypot(x.mitte[0] - heimL[0], x.mitte[1] - heimL[1]) > 16 && (!best || d < best.d)) best = { d, x }; }
      if (best) { genommen.add(best.x); aus.push({ ort: [best.x.mitte[0], best.x.mitte[1]], s, stufe: 0 }); }
    }
    return aus;
  }
  function abendTakt(dt) {
    abend.uhr += dt;
    const heimweg = q.zustand('prologue.homecoming') === 'aktiv' && !!puck?.getragen, ende = q.zustand('prologue.homecoming') === 'erledigt' && !welt.flag('kapitel1.frei');
    const spurL = spurPunkte.length > 1 ? weglaenge(spurPunkte) : 0;
    const sKind = spurL ? laengsAb(spurPunkte, buehne.z.ab).s : 0, fortschritt = spurL ? Math.max(0, Math.min(1, 1 - sKind / spurL)) : 0;
    const ziel = laeuft && (ende ? 0.8 : heimweg ? 0.8 * fortschritt : 0);
    abend.wert += (ziel - abend.wert) * Math.min(1, dt * 0.8);
    puck?.nacht?.(abend.wert);
    if (Math.abs(abend.wert - abend.letzt) > 0.004 || (ziel === 0 && abend.wert < 0.004 && abend.letzt !== 0)) { abend.letzt = abend.wert < 0.004 ? 0 : abend.wert; buehne.daemmerung?.(abend.letzt); }
    const an = laeuft && (heimweg || ende);
    puck?.traegerLicht?.(laeuft && heimweg); // (the warm circle round the child's feet while the puck is carried home)
    if (!an) { // the evening is over (or not begun): the lights go out again
      if (abend.fenster) { for (const f of abend.fenster) if (f.stufe) buehne.fensterLicht?.(f.ort, false); abend.fenster = null; if (abend.haus) buehne.fensterLicht?.(lokal(heim()), false); abend.haus = 0; }
      return;
    }
    const schl = `${spurPunkte.length}|${geoFertig ? 1 : 0}`;
    if (!abend.fenster || abend.schl !== schl) { abend.fenster = abendFenster(); abend.schl = schl; } // (the places are local metres already)
    for (const f of abend.fenster) {
      const nah = Math.abs(sKind - f.s) < 40, voraus = ende ? true : sKind < f.s + WEGHEIM;
      let stufe = !voraus ? 0 : nah ? 2 : 1;
      if (ende) stufe = 1; // (at the end the lights stay as they are)
      if (stufe > f.stufe && f.stufe === 0 && abend.uhr - abend.letzte < 3.5) continue; // (one after the other, a few seconds apart)
      if (stufe !== f.stufe && !(stufe < f.stufe && f.stufe === 2)) {
        if (f.stufe === 0) abend.letzte = abend.uhr;
        f.stufe = stufe; buehne.fensterLicht?.(f.ort, stufe > 0, { radius: 12, leute: true, schimmer: stufe === 2 ? 0.4 : 0.2 });
      }
    }
    const heimL = lokal(heim()), stufeHaus = ende || fortschritt > 0.85 ? 1 : 0;
    if (stufeHaus !== abend.haus) { abend.haus = stufeHaus; buehne.fensterLicht?.(heimL, !!stufeHaus, { radius: 18, leute: true, schimmer: 0.5 }); } // (the family at the door: the warmest)
  }
  /** Where the thread leads now: the trail to the Boni or back home (the regie's `spur`), else the place of the active quest's goal ('ort_erreicht'). */
  function fadenZielWahl() {
    if (spurAn && spurPunkte.length > 1) return spurHeim ? { art: 'heim', ort: spurPunkte[0], basis: [...spurPunkte].reverse() } : { art: 'boni', ort: spurPunkte.at(-1), basis: spurPunkte };
    for (const id of Object.keys(aufDaten.auftraege)) {
      if (q.zustand(id) !== 'aktiv') continue;
      const z = q.ziel(id), name = z?.weg ?? (z?.bei?.typ === 'ort_erreicht' ? z.bei.ort : null), ort = name ? orte[name]?.ort : null;
      if (!ort || (name === 'zuhause' && Array.isArray(stand.zuhauseFern))) continue;
      if (name === 'boni' && spurPunkte.length > 1) return { art: `${id}.${z.id}`, ort: spurPunkte.at(-1), basis: spurPunkte }; // (to the Boni: along the data's trail)
      return { art: `${id}.${z.id}`, ort, basis: null };
    }
    return null;
  }
  /** A change the story makes to the world (umwelt.js, VERAENDERUNGEN): what this stage can show of it. */
  function veraendere(v) {
    if (v.art === 'taue') { const k = v.kreis ?? v.id; welt.taue(v.mitte, v.radius, k, { ziel: v.ziel, je_stunde: v.je_stunde }); if (!tauJetzt.has(k)) tauJetzt.set(k, 0.2); } // (kreis: a circle melted before goes on)
    else if (v.art === 'bereich') welt.oeffne(v.bereich);
    else if (v.art === 'wetter') { sturm.sturm(v.sturm ?? 0, v.sekunden ?? 0); welt.storyWetter(v.wetter ?? null); }
    else console.debug('Geschichte: Veränderung, die die Welt noch nicht zeigt', v); // (vegetation, season: interfaces for later)
  }
  buehne.bereit.then(() => setTimeout(() => {
    laeuft = true;
    // a conversation open at the reload goes on first (the direction's start beats then find one running)
    fortsetzeOffenes().catch((e) => console.error('Gespräch fortsetzen:', e));
    // a story under way: say where it stands (never a silent start)
    const id = PROLOG.find((x) => q.zustand(x) === 'aktiv');
    if (id && !stand.dialoge.offen && !d?.aktuell) meldung({ titel: `WEITER: ${sprache(aufDaten.auftraege[id].titel).toUpperCase()}`, zeile: sprache(q.ziel(id)?.text), sekunden: 5 });
  }, buehne.ohneFlug ? 300 : 4000));
  if (!unterwegs) familieNach('tuer').catch((e) => console.error('Familie:', e)); // (they stand there before the camera arrives)
  // the trail: from this device's home (if it has its own) to the nearest point of the data's trail, then on to the Boni
  // (along the streets of the quarter once their data is there: heim.js, spurZurTuer; before that straight)
  const spurVonHeim = () => spurZurTuer(heim(), orteDaten.spur, geoFertig?.platzSegs ?? null);
  let spurPunkte = spurVonHeim(); // (a new home, chosen at the opening: the trail from there)
  geoLaden().then(() => { spurPunkte = spurVonHeim(); }).catch((e) => console.warn('Wege nicht geladen:', e));
  buehne.jedesBild((dt) => {
    zeit += dt;
    if (laeuft) regie.takt({ ort: buehne.z.ab, dt, sturm: sturm.staerke });
    // before the story starts (the flight over the city, the title): the light grows as the camera comes near the court
    const ziel = laeuft ? lichtZiel : 0.9 * (1 - Math.max(0, Math.min(1, (buehne.abstand() - 60) / 500)));
    licht += (ziel - licht) * Math.min(1, dt * 1.5);
    // ---- moving: snow is heavy, the storm heavier, a drift heaviest; the wind pushes (not while a conversation runs)
    const s = sturm.staerke, frei = !box.offen && !waehlt;
    inWehe = entdeckungen.find((e) => e.aktion === 'springen' && nah(e.ort, e.radius * 0.8)) ?? null;
    const gang = schneeGang(s, !!inWehe && !hopp);
    // no sprint in the prologue (the storm is to slow the child; the world's sprint, R or Shift, is cancelled here)
    if (imProlog() && buehne.z.sprint) buehne.z.sprint = false; // (the key)
    buehne.zusatz.gas = gang.gas / (imProlog() && padSchnell ? SPRINT : 1); // (the pad: the world adds it after this, so it is divided out)
    const w = sturm.wind(orteDaten.wind ?? [0.35, -0.94]);
    const kraft = buehne.z.faehrt ? gang.kraft : 0; // (walking, the wind pulls the child aside; standing, it holds its ground)
    buehne.zusatz.schub = frei && s > 0.05 ? [w[0] * kraft, w[1] * kraft] : [0, 0];
    // ---- a jump, kneeling, sinking into the drift
    if (hopp) {
      hopp.t += dt / 0.6; hoch = Math.sin(Math.min(1, hopp.t) * Math.PI) * 0.6;
      if (hopp.t >= 1) { const p = figurAmBild(); if (p) sturm.puff(p.x, p.y, 30); entdeckt(hopp.e); hopp = null; hoch = 0; }
    } else hoch = inWehe ? -0.28 : 0;
    if (knien > 0) { knien -= dt; hoch = -0.16; }
    if (aufhebenIn > 0) { aufhebenIn -= dt; if (aufhebenIn <= 0) { puck.tragen(true); bus.sende('welt', { typ: 'puck_aufgehoben' }); sichern(); } }
    if (anlauf) { // (the step to the light: a quick glide, not a jump)
      anlauf.t += dt / anlauf.dauer; const k = Math.min(1, anlauf.t), e = k * k * (3 - 2 * k);
      buehne.setzeFigur([anlauf.von[0] + (anlauf.nach[0] - anlauf.von[0]) * e, anlauf.von[1] + (anlauf.nach[1] - anlauf.von[1]) * e]); if (k >= 1) anlauf = null;
    }
    buehne.zusatz.hoch = hoch;
    // ---- the family walks to where it should stand, facing the child; player 2 walks along
    const kind = lokal(buehne.z.ab), r = buehne.rechts();
    for (const [id, f] of [...familie]) {
      let geht = false;
      if (f.hinein && f.ziel && Math.hypot(f.ziel[0] - f.ort[0], f.ziel[1] - f.ort[1]) <= 0.15) { f.b.mesh.removeFromParent(); familie.delete(id); if (!familie.size) buehne.klang?.('tuer', { staerke: 0.6 }); continue; } // (inside)
      if (f.ziel) { const dx = f.ziel[0] - f.ort[0], dy = f.ziel[1] - f.ort[1], dd = Math.hypot(dx, dy); if (dd > 0.05) { const v = Math.min(dd, dt * 2.2); f.ort = [f.ort[0] + (dx / dd) * v, f.ort[1] + (dy / dd) * v]; geht = true; } }
      const seite = (kind[0] - f.ort[0]) * r[0] + (kind[1] - f.ort[1]) * r[1];
      f.phase += dt * 9;
      const n = f.asset.frames ?? 1;
      f.b.setze(0, { ort: [f.ort[0], f.ort[1], n === 1 && geht ? Math.abs(Math.sin(f.phase)) * 0.06 : 0], w: f.w, h: f.h, spiegel: seite < 0, fest: n > 1 && geht ? Math.floor(f.phase) % n : 0 });
    }
    // ---- the children out together (kapitel 1): each follows the one before, the first the child playing
    let vorne = kind;
    for (const [, f] of begleiter) {
      const dx = vorne[0] - f.ort[0], dy = vorne[1] - f.ort[1], dd = Math.hypot(dx, dy), abstandSoll = 1.5, geht = dd > abstandSoll + 0.1;
      if (dd > 28) f.ort = [vorne[0] - (dx / dd) * abstandSoll, vorne[1] - (dy / dd) * abstandSoll]; // (left far behind: it catches up out of sight)
      else if (geht) { const v = Math.min(dd - abstandSoll, dt * Math.max(3.2, dd * 1.4)); f.ort = [f.ort[0] + (dx / dd) * v, f.ort[1] + (dy / dd) * v]; }
      f.phase += dt * 9;
      f.b.setze(0, { ort: [...f.ort, 0], w: f.w, h: f.h, spiegel: dx * r[0] + dy * r[1] < 0, fest: geht ? Math.floor(f.phase) % (f.asset.frames ?? 1) : 0 });
      vorne = f.ort;
    }
    if (folger) {
      const dx = kind[0] - folger.ort[0], dy = kind[1] - folger.ort[1], dd = Math.hypot(dx, dy), geht = dd > 1.4;
      if (geht) { const v = Math.min(dd - 1.4, dt * 4); folger.ort = [folger.ort[0] + (dx / dd) * v, folger.ort[1] + (dy / dd) * v]; }
      folger.phase += dt * 9;
      folger.b.setze(0, { ort: [...folger.ort, 0], w: folger.w, h: folger.h, spiegel: dx * r[0] + dy * r[1] < 0, fest: geht ? Math.floor(folger.phase) % (folger.asset.frames ?? 1) : 0 });
    }
    // ---- footprints: fresh snow covers them, at once in the storm
    spuren.takt(dt, kind, buehne.z.faehrt && hoch > -0.2, 40 - 37 * s);
    // ---- the sound of the steps (the contract with the music: schritt, every 0.7 m the figure walks outdoors)
    const aussen = laeuft && !imZimmer() && !waehlt && !anlauf;
    if (aussen && schrittAb && buehne.z.faehrt) {
      const weg = Math.hypot(buehne.z.ab[0] - schrittAb[0], buehne.z.ab[1] - schrittAb[1]);
      if (weg < 3) schrittWeg += weg; // (a jump to another place is no walking)
      if (schrittWeg >= 0.7) { schrittWeg %= 0.7; buehne.klang?.('schritt', { staerke: Math.min(1, 0.45 + 0.25 * s + (inWehe ? 0.3 : 0)) }); }
    }
    schrittAb = aussen ? [...buehne.z.ab] : null;
    // ---- the puck: its beat; in the child's hand when carried
    puck?.takt(zeit, buehne.abstand(), { ort: kind, rechts: buehne.z.rechts }, dt);
    // ---- the melted circle grows to its size
    if (tau) {
      const kreise = welt.daten.getaut ?? [];
      for (const k of kreise) {
        const vorher = tauJetzt.get(k.id) ?? k.radius; tauJetzt.set(k.id, Math.min(k.radius, vorher + dt * 1.6));
        const ring = Math.floor((tauJetzt.get(k.id) ?? 0) / TAU_RING), davor = Math.floor(vorher / TAU_RING);
        if (ring > davor && tauJetzt.get(k.id) > 0.5) buehne.klang?.('tauen', { ring, staerke: Math.min(1, 0.5 + 0.1 * ring) }); // (a bell for each ring of lines the melting reaches)
      }
      tau.setze(kreise.map((k) => ({ mitte: lokal(k.mitte), radius: tauJetzt.get(k.id) ?? k.radius })));
    }
    // ---- the layer over the picture: the storm, the light, the trail, the sparks
    const figur = buehne.zumBild([...kind, 0.7]), lichter = [];
    if (puck && !puck.getragen && licht > 0.01) {
      const p = buehne.zumBild([0, 0, 0.1]);
      // (the Boni's glow is far off the picture at first: it stays at the edge, towards the Boni, a little smaller)
      if (p) { const w = innerWidth, h = innerHeight, rand = 36, x = Math.min(w - rand, Math.max(rand, p.x)), y = Math.min(h - rand, Math.max(rand, p.y)), aussen = x !== p.x || y !== p.y; lichter.push({ x, y, r: (10 + 44 * licht) * (aussen ? 0.7 : 1), a: Math.min(1, 0.25 + licht) }); }
    }
    if (fuehren) { // the red light runs from the Boni home along the trail, and the camera with it (it follows the figure's place)
      fuehren.t += dt / 3.6; const k0 = Math.min(1, fuehren.t), k = k0 * k0 * (3 - 2 * k0), i = (1 - k) * (spurPunkte.length - 1), j = Math.floor(i), f = i - j;
      const a0 = spurPunkte[j], a1 = spurPunkte[Math.min(spurPunkte.length - 1, j + 1)], wo = [a0[0] + (a1[0] - a0[0]) * f, a0[1] + (a1[1] - a0[1]) * f];
      if (k0 < 1) buehne.setzeFigur(wo); else { buehne.setzeFigur(startOrt()); fuehren = null; }
      const p = buehne.zumBild([...lokal(wo), 0.8]);
      if (p) lichter.push({ x: p.x, y: p.y, r: 18, a: 1 - Math.max(0, k0 - 0.85) / 0.15 });
    }
    if (hausLicht) { const p = buehne.zumBild(hausLicht); if (p) lichter.push({ x: p.x, y: p.y, r: 14 + 4 * Math.sin(zeit * 4), a: 0.95 }); } // (the house being chosen)
    abendTakt(dt);
    // the heart thread (herzfaden3.js): along the streets from the child to the goal, recalculated (throttled) when the child leaves it
    fadenUhr -= dt;
    if (fadenUhr <= 0) { fadenUhr = 0.4; fadenZiel = laeuft ? fadenZielWahl() : null; }
    const fz = fadenZiel, ab0 = buehne.z.ab;
    if (!fz) { if (fadenRoute) { fadenRoute = null; fadenSchl = ''; faden.setzeWeg(null); } }
    else {
      const schl = `${fz.art}|${fz.ort.join(',')}|${geoFertig ? 1 : 0}|${spurPunkte.length}|${spurPunkte[1]?.join(',')}`;
      if (schl !== fadenSchl || (fadenNeuUhr <= 0 && abweichung(fadenRoute, ab0) > 7)) {
        fadenSchl = schl; fadenNeuUhr = 1.5;
        fadenRoute = fadenWeg({ von: [...ab0], basis: fz.basis, ziel: fz.ort, segs: geoFertig?.platzSegs ?? null });
        faden.setzeWeg(fadenRoute.map((p) => lokal(p)));
      }
    }
    fadenNeuUhr -= dt;
    const fadenSichtbar = !!fz && aussen && fadenRoute?.length > 1;
    {
      const r = buehne.rechts(), zl = fz ? lokal(fz.ort) : null, vl = lokal(ab0), dv = zl ? [zl[0] - vl[0], zl[1] - vl[1]] : [0, 0], vv = vorAus(r);
      // how the camera sees the ground: the share of a metre forward against a metre up on the screen (the hearts lie or stand)
      const a = buehne.zumBild([vl[0], vl[1], 0]), bb = buehne.zumBild([vl[0], vl[1], 1]), cc = buehne.zumBild([vl[0] + vv[0], vl[1] + vv[1], 0]);
      const dx5 = buehne.zumBild([vl[0] + r[0] * 5, vl[1] + r[1] * 5, 0]), pxm = a && dx5 ? Math.hypot(dx5.x - a.x, dx5.y - a.y) / 5 : 40;
      const hochPx = a && bb ? Math.abs(a.y - bb.y) : 1, vorPx = a && cc ? Math.abs(a.y - cc.y) : 1;
      faden.takt(dt, {
        kipp: 0.4 + 0.6 * vorPx / (vorPx + hochPx + 1e-6), s: fadenSichtbar ? laengsAb(fadenRoute, ab0).s : 0, rechts: r, pxm, sichtbar: fadenSichtbar, zeigerDarf: !box.offen && !waehlt && !stand.dialoge.offen,
        zielBild: zl ? buehne.zumBild([zl[0], zl[1], 0.1]) : null, zielRichtung: [dv[0] * r[0] + dv[1] * r[1], -(dv[0] * vv[0] + dv[1] * vv[1])],
      });
    }
    if (fadenSichtbar && sturm.staerke > 0.25) {
      // in the storm the veil lies over the picture: the thread glows through it as light (it does not go out in a gust)
      const sw = Math.min(1, (sturm.staerke - 0.25) * 4), w = innerWidth, h = innerHeight, rand = 14;
      for (const [i, q] of spurProben(fadenRoute, ab0, { schritt: 3, lang: 90 }).entries()) {
        const p = buehne.zumBild([...lokal(q.p), 0.15]); if (!p || p.x < rand || p.x > w - rand || p.y < rand || p.y > h - rand) break;
        lichter.push({ x: p.x, y: p.y, r: 13, a: Math.max(0.7, 1 - i * 0.02) * sw });
      }
    }
    if (spurAn && spurPunkte.length > 1) {
      const ende = spurPunkte.at(-1);
      // followed: at the end of the trail, or near the court by a short cut (the optional goal is done by either)
      if (!spurHeim && !spurGefolgt && Math.hypot(buehne.z.ab[0] - ende[0], buehne.z.ab[1] - ende[1]) < 22) { spurGefolgt = true; bus.sende('welt', { typ: 'spur_gefolgt' }); }
    }
    const spur = [];
    const funken = [], m = moeglich();
    if (m?.e) { const p = buehne.zumBild([...lokal(m.e.ort), 1.2]); if (p) funken.push(p); }
    else if (m) { const p = buehne.zumBild([0, 0, 0.6]); if (p) funken.push(p); }
    buehne.aktionKnopf(m ? VERB[m.art] : null);
    sturm.takt(dt, { figur, lichter, funken, spur });
    // ---- the bubble over the child
    if (!blase.hidden) {
      const kopf = buehne.zumBild([...kind, (buehne.figurHoehe() ?? 1.3) + 0.35]);
      if (kopf) { blase.style.left = `${Math.round(kopf.x)}px`; blase.style.top = `${Math.round(kopf.y)}px`; }
      if (performance.now() > blaseBis) { blaseLauf?.weiter(); naechsteBlase(); }
    }
    speicherUhr += dt;
    if (speicherUhr > 2) {
      speicherUhr = 0;
      // the story's changes to the world that are due (orte.json, veraenderungen: umwelt.js, faellig)
      for (const v of faellig(orteDaten.veraenderungen, { pruefe: (b) => pruefe(b, welt), gemacht: welt.daten.veraendert })) { veraendere(v); welt.veraendert(v.id); sichern(); }
      if (imProlog()) { stand.geschichte.ort = [...buehne.z.ab]; speichereSpielstand(speicher, stand); }
    }
  });
  /** Where the story is, for the music (the contract with the sound): menue, baukasten, wohnzimmer, draussen, sturm, graben,
   * stille, heimweg, heimkehr, ende (`intro` is the world's: its own flight). */
  function station() {
    if (!laeuft) return 'menue';
    if (zimmer.offen) return 'wohnzimmer';
    if (waehlt && wahlOffen) return 'baukasten'; // (the family builder, the house, the character choice)
    if (d && !d.fertig && d.aktuell?.dialog === 'prolog.heimkehr') return 'heimkehr';
    if (q.zustand('prologue.homecoming') === 'erledigt' && !welt.flag('kapitel1.frei')) return 'ende'; // (the prologue is over, chapter 1 not yet freed)
    if (puck?.getragen && q.zustand('prologue.homecoming') === 'aktiv') return 'heimweg';
    if (puck?.liegtFrei && !puck.getragen) return 'stille';
    if (grabenAn && gegraben > 0) return 'graben';
    if (sturm.staerke > 0.3) return 'sturm';
    return 'draussen';
  }
  return {
    bus,
    get sperrt() { return box.offen || waehlt || zimmer.offen; },
    get spielstand() { return stand; },
    /** Whether a story is under way on this device (a family chosen): the start menu offers „Weiterspielen“ then. */
    get begonnen() { return !!stand.welt?.flags?.['anfang.kinder']; },
    /** From the beginning (the start menu's „Neues Spiel“ beside „Weiterspielen“; the save is kept aside). */
    vonVorn,
    aktion,
    /** Before the camera leaves the title: the child at home, the red light running there from the Boni. */
    vorLos() { if (!unterwegs) { buehne.setzeFigur(spurPunkte.at(-1)); fuehren = { t: 0 }; } },
    /** For the browser tests: the running parts. */
    /** For the music (musik3.js): the world's state and the storm now. */
    get musik() {
      const mitte = orte.mitte.ort, abstandBoni = Math.hypot(buehne.z.ab[0] - mitte[0], buehne.z.ab[1] - mitte[1]);
      return { daten: welt.daten, sturm: sturm.staerke, stille: zeit < stilleBis, naehe: Math.max(0, Math.min(1, 1 - abstandBoni / 150)), station: station() };
    },
    get pruefung() { return { faden, regie, welt, q, sturm, puck, orte, sichern, entdeckungen, get familie() { return Object.fromEntries([...familie].map(([id, f]) => [id, buehne.zuPlatz(f.ort)])); }, zimmer, get dialog() { return d; }, get blase() { return blase.hidden ? null : blase.textContent; }, aktion, moeglich, gespraech, get laeuft() { return laeuft; } }; },
  };
}
