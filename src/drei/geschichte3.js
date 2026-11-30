// Die Geschichte in der Welt (docs/rpg/PHASE1_ARCHITEKTUR.md): verbindet den Kern (src/rpg/), die Anzeige
// (src/rpg/anzeige.js) und die Three.js-Welt. Die Welt gibt nur zwei Dinge her: figurWechseln(assetId) und den
// Ereignisbus für das, was sie bemerkt (Orte, Funde). Alles Erzählte steht in locations/<ort>/geschichte/.
// Datenschutz: Namen, die man eingibt, stehen nur im Spielstand auf dem Gerät (storage.js).
import { ereignisse, sprache } from '../rpg/kern.js';
import { starteDialog, fehlerDialog } from '../rpg/dialog.js';
import { weltzustand, auftraege } from '../rpg/welt.js';
import { figurenRegister, mitspieler, platzhalter } from '../rpg/figuren.js';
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
  const fehler = fehlerDialog(zuhause, { sprecher: (s) => /^spieler\d$/.test(s) || register.hat(s) });
  if (fehler.length) console.error('Gespräch fehlerhaft:', fehler);
  const { stand, unlesbar } = ladeSpielstand(speicher);
  if (unlesbar) console.warn('Ein Spielstand ließ sich nicht lesen und liegt unter spielstand.alt.');
  const spieler = mitspieler(stand.spieler, register);
  let q = null;
  const welt = weltzustand(stand.welt, { spieler, auftraege: { zustand: (id) => q?.zustand(id) ?? 'offen' } });
  q = auftraege(aufDaten.auftraege, { stand: stand.auftraege, bus, welt });
  const sichern = () => { stand.spieler = spieler.liste; stand.welt = welt.daten; stand.auftraege = q.stand; speichereSpielstand(speicher, stand); };
  const url = (id) => { const a = id && manifest.assets.find((x) => x.id === id); return a ? new URL(a.file, assets).href : null; };
  const asset = (id) => manifest.assets.find((x) => x.id === id) ?? null;
  // the names given on this device, per character (so the cards show them next time); only on the device
  const geraeteNamen = speicher.load('figurennamen', {});

  /** The figure of a place in the world: its winter look (the story's start is winter), else what it has. */
  const zeigeFigur = async (platz) => {
    const f = register.get(spieler.figur(platz)); if (!f || platz !== 1) return;
    await figurWechseln(f.bild?.winter ?? f.bild?.hockey ?? Object.values(f.bild ?? {})[0]);
  };
  if (spieler.figur(1)) await zeigeFigur(1); // (a saved game: the same child as before)

  let d = null, wahlOffen = null, waehlt = false;
  const box = dialogBox({
    beiWeiter: async () => {
      if (wahlOffen) { await waehleFigur(wahlOffen); return; }
      d.weiter(); zeige();
    },
    beiWahl: (i) => { d.waehle(i); zeige(); },
  });
  const sprecherInfo = (s, ausdruck) => {
    const platz = /^spieler(\d)$/.exec(s);
    const id = platz ? spieler.figur(Number(platz[1])) : s;
    const name = platz ? spieler.name(Number(platz[1])) ?? 'Ich' : register.get(s)?.anzeige ?? s;
    return { name, bild: id ? url(register.portraet(id, ausdruck)) : null };
  };
  function zeige() {
    const a = d?.aktuell;
    if (!a) { box.verstecke(); sichern(); return; }
    const s = sprecherInfo(a.sprecher, a.ausdruck);
    box.zeige({ name: s.name, bild: s.bild, text: a.text, wahl: a.wahl });
  }
  async function waehleFigur(platz) {
    waehlt = true; box.verstecke();
    const karten = register.spielbare().filter((id) => spieler.waehlbar(platz).includes(id)).map((id) => {
      const f = register.get(id), a = asset(f.bild?.winter ?? f.bild?.hockey);
      return { id, titel: geraeteNamen[id] || f.anzeige, unter: KARTEN[id] ?? '', bild: url(a?.id), bilder: a?.frames ?? 1, breite: a?.frame.w ?? 32, hoehe: a?.frame.h ?? 32, name: geraeteNamen[id] ?? '' };
    });
    const r = await figurenWahl({ karten, frage: platz === 1 ? 'Wer bist du?' : 'Und wer spielt mit?', spaeter: 'Eigenes Kind: Haare, Kleidung und Mütze kommen später.' });
    spieler.setze(platz, { figur: r.figur, name: r.name });
    if (r.name) { geraeteNamen[r.figur] = r.name; speicher.save('figurennamen', geraeteNamen); }
    await zeigeFigur(platz);
    wahlOffen = null; waehlt = false; sichern();
    d.fortsetzen(); zeige();
  }
  bus.an('dialog_ereignis', (e) => { if (e.typ === 'figurwahl') wahlOffen = e.platz; });
  bus.an('auftrag_gestartet', (e) => { meldung({ titel: `MISSION: ${sprache(e.titel).toUpperCase()}`, zeile: sprache(e.ziel?.text) }); sichern(); });
  bus.an('ziel_erledigt', (e) => { if (e.naechstes) meldung({ titel: 'ZIEL', zeile: sprache(e.naechstes.text), sekunden: 3.5 }); sichern(); });
  bus.an('auftrag_erledigt', () => sichern());

  // the prologue at home, unless it was played already
  if (q.zustand('prolog.roter_ball') === 'offen') { d = starteDialog(zuhause, { welt, text: platzhalter(spieler, register), bus }); zeige(); }
  return {
    bus,
    get sperrt() { return box.offen || waehlt; },
    get spielstand() { return stand; },
  };
}
