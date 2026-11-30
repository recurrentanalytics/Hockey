// Die Geschichte in der Welt (docs/rpg/PHASE1_ARCHITEKTUR.md): verbindet den Kern (src/rpg/), die Anzeige
// (src/rpg/anzeige.js) und die Three.js-Welt. Die Welt gibt nur zwei Dinge her: figurWechseln(assetId) und den
// Ereignisbus für das, was sie bemerkt (Orte, Funde). Alles Erzählte steht in locations/<ort>/geschichte/.
// Datenschutz: Namen, die man eingibt, stehen nur im Spielstand auf dem Gerät (storage.js).
import { ereignisse, sprache } from '../rpg/kern.js';
import { starteDialog, fehlerDialog, geschichtenText } from '../rpg/dialog.js';
import { weltzustand, auftraege } from '../rpg/welt.js';
import { figurenRegister, mitspieler, platzhalter, fehlerFiguren, aussehenVon } from '../rpg/figuren.js';
import { gefaerbtUrl } from '../rpg/faerben.js';
import { ladeSpielstand, speichereSpielstand } from '../rpg/spielstand.js';
import { dialogBox, figurenWahl, meldung } from '../rpg/anzeige.js';
import * as speicher from '../engine/storage.js';

/** The cards of the character choice: what each playable character is called on the card, and its line. */
const KARTEN = { kind_a: 'Hockeyherz', kind_b: 'Geht eigene Wege', eigenes: 'Name selbst wählen' };

/**
 * Start the story. `manifest`, `assets` (URL of assets/), `figurWechseln(id)` (the world puts that figure up),
 * `ort` (URL of locations/<ort>/geschichte/). Returns { bus, sperrt (input belongs to the story now), spielstand }.
 */
export async function starteGeschichte3({ manifest, assets, figurWechseln, ort }) {
  const json = (p) => fetch(new URL(p, ort)).then((r) => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });
  const [figDaten, aufDaten, zuhause] = await Promise.all([json('figuren.json'), json('auftraege.json'), json('dialoge/prolog.zuhause.json')]);
  const register = figurenRegister(figDaten), bus = ereignisse();
  const figFehler = fehlerFiguren(figDaten, (id) => manifest.assets.some((a) => a.id === id));
  if (figFehler.length) console.error('Figuren fehlerhaft:', figFehler);
  const fehler = fehlerDialog(zuhause, { sprecher: (s) => /^spieler\d$/.test(s) || register.hat(s), ausdruck: (s, a) => !register.hat(s) || register.ausdruecke(s).includes(a) });
  // (an expression without a picture is a note, not a fault: the neutral portrait stands in until it is drawn)
  const hinweise = fehler.filter((f) => f.includes('hat kein Bild')), echte = fehler.filter((f) => !hinweise.includes(f));
  if (echte.length) console.error('Gespräch fehlerhaft:', echte);
  if (hinweise.length) console.info('Ausdrücke ohne eigenes Bild:', hinweise.length);
  const { stand, unlesbar } = ladeSpielstand(speicher);
  if (unlesbar) console.warn('Ein Spielstand ließ sich nicht lesen und liegt unter spielstand.alt.');
  const spieler = mitspieler(stand.spieler, register);
  if (spieler.verworfen.length) console.warn('Gespeicherte Figur gibt es nicht mehr; das Spiel fragt neu.', spieler.verworfen.map((p) => p.figur));
  let q = null;
  const welt = weltzustand(stand.welt, { spieler, auftraege: { zustand: (id) => q?.zustand(id) ?? 'offen' } });
  q = auftraege(aufDaten.auftraege, { stand: stand.auftraege, bus, welt });
  let d = null, wahlOffen = null, waehlt = false, verlassen = null; // (the conversation, the choice it waits for, a left one)
  const sichern = () => {
    stand.spieler = spieler.liste; stand.welt = welt.daten; stand.auftraege = q.stand;
    stand.dialoge.offen = d && !d.fertig ? (d.aktuell ? d.zustand() : verlassen) : null; // (an open or left conversation goes on from here next time)
    speichereSpielstand(speicher, stand);
  };
  const url = (id) => { const a = id && manifest.assets.find((x) => x.id === id); return a ? new URL(a.file, assets).href : null; };
  const asset = (id) => manifest.assets.find((x) => x.id === id) ?? null;
  // the names given on this device, per character (so the cards show them next time); only on the device
  const geraeteNamen = speicher.load('figurennamen', {});

  /** The figure of a place in the world: its base child walking in winter (the story's start), in its colours. */
  const zeigeFigur = async (platz) => {
    const p = spieler.get(platz); if (!p || platz !== 1) return;
    const a = aussehenVon(register, p.figur, p.aussehen); if (!a) return;
    await figurWechseln(register.animation(a.figur, 'laufen', 'winter') ?? register.animation(a.figur, 'stehen'), a.ersatz);
  };
  if (spieler.figur(1)) await zeigeFigur(1); // (a saved game: the same child as before)

  // the player's settings (spielstand.einstellungen): letters per second, the keys that move on
  const e = stand.einstellungen ?? {};
  const box = dialogBox({
    ...(Number.isFinite(e.texttempo) ? { tempo: e.texttempo } : {}), ...(Array.isArray(e.tasten) && e.tasten.length ? { tasten: e.tasten } : {}),
    beiAbbruch: () => { if (d?.abbrechen()) { box.verstecke(); sichern(); } },
    beiWeiter: async () => {
      if (wahlOffen) { await waehleFigur(wahlOffen); return; }
      d.weiter(); zeige();
    },
    beiWahl: (i) => { d.waehle(i); zeige(); },
  });
  /** Who speaks: a player (their child's portrait in their colours, their name) or a character of the story. */
  const sprecherInfo = async (s, ausdruck) => {
    const platz = /^spieler(\d)$/.exec(s);
    if (!platz) return { name: register.get(s)?.anzeige ?? s, bild: url(register.portraet(s, ausdruck)) };
    const p = spieler.get(Number(platz[1])), basis = p && aussehenVon(register, p.figur, p.aussehen)?.figur;
    const portraet = basis ? register.portraet(basis, ausdruck) : null, a = portraet && aussehenVon(register, p.figur, p.aussehen, portraet);
    return { name: spieler.name(Number(platz[1])) ?? 'Ich', bild: portraet ? await gefaerbtUrl(url(portraet), a.ersatz) : null };
  };
  async function zeige() {
    const a = d?.aktuell;
    if (!a) { box.verstecke(); sichern(); return; }
    const s = await sprecherInfo(a.sprecher, a.ausdruck);
    if (d.aktuell?.id !== a.id) return; // (moved on meanwhile)
    box.zeige({ name: s.name, bild: s.bild, text: a.text, wahl: a.wahl, art: a.art });
  }
  async function waehleFigur(platz) {
    waehlt = true; box.verstecke();
    const bildVon = async (figur, aussehen = {}) => {
      const a = aussehenVon(register, figur, aussehen), x = asset(register.animation(a.figur, 'laufen', 'winter') ?? register.animation(a.figur, 'stehen'));
      return { bild: x ? await gefaerbtUrl(url(x.id), a.ersatz) : null, bilder: x?.frames ?? 1, breite: x?.frame.w ?? 32, hoehe: x?.frame.h ?? 32 };
    };
    const karten = await Promise.all(register.spielbare().filter((id) => spieler.waehlbar(platz).includes(id)).map(async (id) => {
      const f = register.get(id);
      const editor = f.editor ? {
        basen: (f.basis ?? []).map((b) => ({ id: b, titel: geraeteNamen[b] || register.get(b).anzeige })),
        gruppen: Object.fromEntries(['haar', 'jacke', 'muetze'].filter((g) => f.editor[g]).map((g) => [g, Object.entries(register.paletten[g] ?? {}).map(([name, farben]) => ({ name, farbe: farben[0], titel: name }))])),
        start: { basis: f.basis?.[0] }, spaeter: 'Frisur, Gesicht, Augen und Zubehör kommen später: dafür braucht es eigene Bilder.',
      } : null;
      return { id, titel: geraeteNamen[id] || f.anzeige, unter: KARTEN[id] ?? '', name: geraeteNamen[id] ?? '', editor, vorschau: editor ? (a) => bildVon(id, a) : null, ...(await bildVon(id)) };
    }));
    const r = await figurenWahl({ karten, frage: platz === 1 ? 'Wer bist du?' : 'Und wer spielt mit?' });
    spieler.setze(platz, { figur: r.figur, name: r.name, aussehen: r.aussehen });
    if (r.name) { geraeteNamen[r.figur] = r.name; speicher.save('figurennamen', geraeteNamen); }
    await zeigeFigur(platz);
    wahlOffen = null; waehlt = false; sichern();
    d.fortsetzen(); zeige();
  }
  bus.an('dialog_ereignis', (e) => { if (e.typ === 'figurwahl') wahlOffen = e.platz; });
  bus.an('dialog_ende', () => sichern());
  bus.an('dialog_knoten', () => { if (d) sichern(); }); // (each line: leaving the page keeps the place)
  bus.an('dialog_abbruch', (e) => { verlassen = e.zustand; });
  bus.an('auftrag_gestartet', (e) => { meldung({ titel: `MISSION: ${sprache(e.titel).toUpperCase()}`, zeile: sprache(e.ziel?.text) }); sichern(); });
  bus.an('ziel_erledigt', (e) => { if (e.naechstes) meldung({ titel: 'ZIEL', zeile: sprache(e.naechstes.text), sekunden: 3.5 }); sichern(); });
  bus.an('auftrag_erledigt', () => sichern());

  // camera cues, animations and places are the world's to carry out; it has none of them yet (Phase 3: only handed on)
  bus.an('dialog_aktion', (a) => { if (!['figurwahl', 'auftrag_start'].includes(a.typ)) console.debug('Gespräch: Aktion für die Welt', a); });

  // the prologue at home, unless it was played already; a conversation left open goes on where it stopped
  const text = geschichtenText({ namen: platzhalter(spieler, register), welt }), offen = stand.dialoge?.offen;
  if (offen?.dialog === zuhause.id) { d = starteDialog(zuhause, { welt, text, bus, zustand: offen }); if (d.wartet) { const k = zuhause.nodes[offen.knoten]; wahlOffen = [k?.ereignis, ...(k?.aktionen ?? [])].find((x) => x?.typ === 'figurwahl')?.platz ?? null; } zeige(); }
  else if (q.zustand('prolog.roter_ball') === 'offen') { d = starteDialog(zuhause, { welt, text, bus }); zeige(); }
  return {
    bus,
    get sperrt() { return box.offen || waehlt; },
    get spielstand() { return stand; },
  };
}
