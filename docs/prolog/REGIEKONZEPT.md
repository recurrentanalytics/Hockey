# Regie- und Verbesserungskonzept Prolog (Phase C)

Grundlage: `BESTANDSAUFNAHME.md` (Phase A), `REGIEPRUEFUNG.md` (Phase B, P1–P65, V1–V11), `../PROLOG_ABNAHME.md`.
Leitsatz: **Vorhandenes verbessern statt Neues erfinden.** Keine neuen Kapitel, keine Mechanik, die der Geschichte widerspricht
(kein Schläger, kein Schuss im Prolog), keine Stimmen, keine neuen Bilder ohne Vergleichsblatt für den Besitzer.

## Der Bogen, den der Prolog erzählen soll

| Akt | Szenen | Gefühl | Was das Kind sieht | hört | tut |
|---|---|---|---|---|---|
| 1 Die graue Stadt | Menü, Intro, Familie, Zuhause, Wohnzimmer | still, ein bisschen traurig, geborgen drinnen | graue Stadt von weit oben, das kleine rote Herz | Wind fern, Spieluhr, Herzschlag bei „pocht“ | wählt Familie und Zuhause |
| 2 Der Ruf | raus, Lockruf, Sturm | Neugier, dann Kälte und Mut | ein rotes Glimmen in Richtung Boni, dann Schneefahnen | Schritte im Schnee, Böen, nur noch das Herz, lauter zum Boni | läuft zum Boni, gegen den Wind |
| 3 Das Herz | Graben, Fund, Stille, Tauen | Mühe, Staunen, Magie | der Puck **vor** dem Kind, dann Linien eines Spielfelds im getauten Kreis | Stiche, Herzschlag je Stich, **2,5 s Stille**, Puls, Glitzer, erstes Zupfen | gräbt im Takt, hebt auf |
| 4 Heimkehr | Heimweg, Tür, Gespräch, Ende | Erleichterung, Wärme, Verheißung | die rote Spur zurück, Dämmerung, Laternen, Licht im eigenen Fenster | Schritte, Leitmotiv gestimmt, Tür, Akkord | bringt den Puck heim |

## Wellen

**Welle 0 – Vorbedingungen** (brechen jede Inszenierung): P1 Neuladen bei der Heimkehr, P2 Ton bei reinem Gamepad,
P5 rosa Gesamtbild.

**Welle 1 – Dramaturgie und Klang, parallel** (diese Runde):

| Paket | Wer | Dateien (nur diese) | Inhalt |
|---|---|---|---|
| D1 Geschichte | story | `locations/boni/geschichte/**`, `src/drei/geschichte3.js`, `src/rpg/**`, `src/drei/wohnzimmer3.js`, Text in `src/welt/anflug.js` (nur GESCHICHTE) | P1, P28; V1 (Boni als Ziel im Wohnzimmer); V2 Daten (Takte 6/11/15/18 s, Anrede, Schule-Takt weg, Sturm-Blasen nur vor der Stille), Wehe netto ≥ 1 m/s, Sprint im Prolog aus; V3 (Takt ≥ 0,45 s je Stich, Puck 0,9 m **vor** dem Kind, Leuchten unter dem Puck, Cue `puck` näher, kein Sprung, Bücken); V4 Zeitplan der Stille (Regie), „Da sind ja Linien …“, Aufheben erst nach 10 s, nur eine Meldung; V5 Spur auf dem Heimweg sichtbar (P16) und Spur kräftiger, nicht in Böen gelöscht, Ende auch beim Abkürzen (P13, P25); V6 Familie ins Haus, kommt zur Heimkehr aus der Tür, Erwachsene draußen grau (P17), neues Gespräch; V7 Ende mit Verheißung, **Kapitel 1 startet nicht mehr von selbst** (P55); V8 Intro-Texte umsortieren, Kinderhand-Zeile; P10, P20, P30, P34, P41–P47, P65 |
| D2 Klang | audio | `src/klang/**`, `src/drei/musik3.js`, `src/drei/sturm3.js` (nur Klang), `labor/**`, `docs/audio/**` | P2 (Ton beim ersten Pad-Druck versuchen; wo der Browser es nicht erlaubt, die feste Hinweiszeile „Für Ton einmal klicken oder tippen“ über die vorhandene Meldung); ein Klangweg, kein doppelter Puls (P22); neue Ereignisse und Lagen (Vertrag unten); V9 Hörbild je Station; Sturm: Melodie schweigt, Herz lauter zum Boni |
| D3 Bild | rendering | `src/drei/{puck3,figuren3,umwelt3,stadt3,haeuser3,schatten3}.js`, `src/welt/{baeume,iso}.js`, `src/drei/welt3.js` nur nach Absprache | P5 (Ursache finden; liegt sie in `geschichte3.js`, an die Leitung melden statt ändern), P6 Baumkronen am Boni lesbar, P57 heller Kreis um die Figur, P29 Feedback-Loop, P60; Puck-Leuchten so, dass der Puck sichtbar bleibt (mit D1 abgestimmt über die Leitung) |
| D4 Bedienung | ui | `src/welt/{rahmen,bedienung,steuerpult}.js`, `css/rahmen.css`, `css/style.css`, `welt.html` (Struktur) | P14 Kamerapult und Fahrhinweise im Dialog, Baukasten und in der Hauswahl ausblenden, Aktionstaste nennen; P18 Handy-Überlappungen; P19 Startmenü-Knöpfe auf dem Handy; P32 Intro-Knopf; P35 doppelte Menüeinträge |

Die Leitung macht selbst: P26 (Ansicht und Zoom im Prolog an die Folgekamera binden, `src/drei/welt3/{eingabe,kamera}.js`).

**Welle 2 – nach dem Zusammenführen und einer Sichtprüfung:** V5 Dämmerung und Laternen nacheinander (P54), Sturm als Bild
mit Schneefahnen (P15), Boni als besonderer Ort (V10, P51 – Aussehen wählt der Besitzer), getaute Farbe (P49, Besitzer),
Haustür und Fensterlicht (P7), Intro-Video neu aufnehmen (P24, braucht echte Grafikkarte), Leistung messen (P62).

## Vertrag zwischen Geschichte und Klang (neu, V11 in INTERFACE_CONTRACTS)

Die Geschichte ruft `buehne.klang(name, mehr)` (heute `globalThis.BONI_3D.klang` → `musik.ereignis`), der Klang setzt um:
- Ereignisse: `schritt` (je Schritt im Schnee, `mehr.staerke` 0–1), `graben` (`mehr.stich` 1–6), `fund`, `tauen` (`mehr.ring` 0–n),
  `tuer`, `heimkehr` (Akkord), `puls` (bleibt, **nur ein Weg**).
- Lagen über `geschichte.musik` (wird je Bild gelesen): `{ daten, sturm, stille: bool, naehe: 0–1 (zum Boni-Mittelpunkt),
  station: 'menue'|'intro'|'baukasten'|'wohnzimmer'|'draussen'|'sturm'|'graben'|'stille'|'heimweg'|'heimkehr'|'ende' }`.
Was der Klang nicht kennt, ignoriert er still; was die Geschichte nicht schickt, hat einen ruhigen Standard.

## Entscheidungen des Besitzers (offen)
- Aussehen von Boni (Zaun, Tore) und getautem Boden (Vergleichsblatt folgt in Welle 2).
- Kapitel 1 nach dem Prolog: bis zur Abnahme **aus** (aus der Entscheidung vom 30.11. abgeleitet, rückgängig machbar).
- Fernes Zuhause: Kind fährt allein Bahn (P42) – Zeile „Ich fahr nur kurz zum Boni“ oder Begleitung?
- Schüsse nach dem Aufheben: **nein** (kein Schläger im Prolog).
