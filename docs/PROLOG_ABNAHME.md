# Abnahme des Prologs

Entscheidung des Besitzers (30.11.2026, `docs/DECISIONS.md`): **Keine weiteren Kapitel, bevor der Prolog und seine
Welt „absolut fett“ sind.** Diese Liste sagt, was „fett“ heißt, und was noch fehlt. Abgenommen ist ein Bereich, wenn
der Besitzer ihn abhakt – nicht, wenn die Tests grün sind.

Entstanden aus der Prüfrunde vom 30.11. (Spezialisten story, audio, rendering, ui, gameplay, qa). Bilder der
Prüfrunde liegen nur lokal (Scratchpad), nicht im Repository.

## Die Stationen

Startmenü → Intro (Flug über Hannover) → Familienbaukasten → Hauswahl („Wo wohnt ihr?“) → Wohnzimmer → raus → Sturm →
Boni, rotes Licht → Graben → „Ein Hockey-Puck?“ → Stille → Puck aufheben → Heimweg (nah zu Fuß, fern mit der Bahn) →
Familie an der Tür → Heimkehr-Gespräch → Ende des Prologs. Dazu die Welt: graue Stadt unter Schnee (E1), Klang,
Steuerung mit jedem Gerät, Leistung.

## Abnahmekriterien

### Erzählung und Fluss (story)
- [ ] Ein Kind (6–10) weiß in jedem Abschnitt, was es tun soll und wohin; nie länger als 20 s ohne Ziel, Zeile oder Hinweis.
- [ ] Keine feste Anrede oder feste Rolle: jede Zeile passt in jeder Familienform (ein Elternteil, ein Kind, Geschwister, Haustiere).
- [ ] Bei zwei Spielern sind beide Kinder in den Texten gemeint.
- [ ] Zeilen kurz (etwa 90 Zeichen), im Ton des Intros, im Bild der grauen Stadt (E1).
- [ ] Das Ende macht neugierig und nennt die Verheißung der Legende („die Stadt bekommt ihre Farben wieder“), kein bloßes „Fortsetzung folgt“.

### Bedienung und Oberfläche (ui)
- [x] Jeder Schritt vom Startmenü bis zum Graben ist mit jedem Gerät allein bedienbar (Maus, Tastatur, Touch, Gamepad) – laut Prüfrunde erfüllt.
- [ ] Die Aktion (Graben, Aufheben) nennt ihre Taste auf jedem Gerät.
- [ ] Nichts überdeckt etwas Lesbares (Dialog, Ziel, Hinweiszeile, Steuerkreuz, Zoomleiste), im Hoch- und im Querformat.
- [ ] In der Geschichte steht nur, was zur Szene gehört: kein Kamerapult und keine Fahrhinweise über Dialog, Baukasten, Hauswahl.
- [ ] Text mindestens 12 px, Tipp-Knöpfe mindestens 44 px, auch auf dem Handy.

### Aussehen (rendering)
- [ ] Die Erwachsenenwelt bleibt fahl grau unter Schnee; Farbe nur örtlich am Boni, durch Licht, Spur und Kinder.
- [ ] Kein Bild wird von einem einzelnen Gegenstand gefüllt; Bäume bleiben in jeder Ansicht als Bäume lesbar.
- [ ] Der Sturm hat Dichte und Richtung.
- [ ] Die rote Spur ist in jeder Ansicht von der Figur aus lesbar.
- [ ] Zuhause hat eine erkennbare Haustür, an der die Familie wartet – nah und fern.
- [ ] Startmenü: Stadt scharf, Herz sichtbar pochend, Titel und Knöpfe frei.

### Klang (audio)
- [ ] Ton und Musik starten auch, wenn nur mit dem Gamepad gespielt wird.
- [ ] Jede Station hat ein eigenes, hörbares Klangbild; das Leitmotiv „Hockeyherz“ trägt durch den Prolog.
- [ ] Schritte im Schnee, Graben, Fund, Tür und Familie sind zu hören; nach dem Sturm gibt es eine echte Stille.
- [ ] Ein gemeinsamer Klangweg: „Ton“ und „Musik“ schalten wirklich alles, kein doppelter Puls.
- [ ] Keine Stimmen im Spiel (erfüllt).

### Spielgefühl (gameplay)
- [ ] Gegen den Sturm kommt das Kind voran (netto mindestens etwa 1,5 m/s, in der Wehe 1 m/s); es steht nie still.
- [ ] Stick, Tasten, Touch-Steuerkreuz und Tippen bringen das Kind gleich zuverlässig vom Haus zum Platz.
- [ ] Die rote Spur ist vom Haus bis zum Platz durchgehend zu sehen, auch in Böen und Kurven; abkürzen zählt auch.
- [ ] Jeder der sechs Spatenstiche ist spürbar, hörbar und sichtbar, mit festem Rhythmus (Hämmern überspringt nichts).
- [ ] Der Puck bleibt nach Laden erhalten; Aufheben ist eine kleine Bewegung, kein Sprung.
- [ ] Die Kamera bleibt im Prolog die Folgekamera; kein versehentliches Hockeymatch.

### Stabilität (qa)
- [ ] Neuladen an jeder Stelle führt an dieselbe Spielstelle zurück (Figur, Auftrag, Puck, getauter Kreis, Sturm), ohne Gespräch zu verlieren oder zu wiederholen.
- [ ] Der Durchlauf kommt ohne Handgriffe bis „ENDE DES PROLOGS“.
- [ ] Keine Fehler in der Konsole (nur bekannte Meldungen des Testbrowsers).
- [ ] Startmenü in unter 3 s, Geschichte in unter 10 s.
- [ ] Im Hochformat läuft nichts über den Rand, Knöpfe mindestens 44 px.

### Leistung
- [ ] Flüssig auf den Geräten des Besitzers (Windows/Vivaldi, Handy, Mac am Fernseher) – Messung steht aus.

## Mängel, nach Wirkung sortiert

Schwere: **A** stört den Spieler deutlich oder bricht die Geschichte · **B** sichtbar unschön · **C** Feinschliff.
Aufwand: S (Stunden) · M (etwa ein Tag) · L (mehrere Tage).

| # | Schwere | Station | Mangel | Wer | Aufwand |
|---|---|---|---|---|---|
| 0 | A | Heimkehr | **Neuladen während „Da bist du ja endlich!“: das Gespräch kommt nie wieder, der Prolog endet nicht** (zweimal belegt) | story, qa | S–M |
| 1 | A | alle | Mit dem Gamepad allein startet nie Ton oder Musik (der Browser braucht einen Klick oder Tastendruck) | audio, ui | S–M |
| 2 | A | Sturm | 33 s ohne Ziel und Richtung bis zum roten Licht; das Ziel „Geh ein bisschen raus“ sagt nicht wohin | story | M |
| 3 | A | Puck aufheben | Das ganze Bild färbt sich rosa-rot (E1 verletzt) | rendering, story | S–M |
| 4 | A | Boni in Iso | Baumkronen als riesige graue Kugeln ohne Stamm verdecken den Platz | rendering | M |
| 5 | A | Heimkehr | Die Familie steht auf der Straße, keine erkennbare Haustür; ferne Tür karg | rendering, story | M |
| 6 | A | alle | Keine Geräusche für Schritte, Graben, Fund, Tür, Familie | audio | L |
| 7 | A | alle | Musik unterscheidet die Stationen kaum, kein Höhepunkt; die „Stille nach dem Sturm“ fehlt | audio | M |
| 8 | A | Sturm | „Mama?“ fest verdrahtet (falsch bei anderer Anrede) | story | S |
| 8a | A | Sturm | Gegen den Wind in der Wehe bleibt netto fast 0 m/s: das Kind steht gefühlt still | gameplay | S |
| 8b | A | Graben | Kein Rhythmus: sechs Stiche in unter 2 s durchgehämmert, keine Rückmeldung je Stich | gameplay, audio | S |
| 8c | A | Sturm, Heimweg | Rote Spur als blasse Punkte, bricht am Bildrand ab, verschwindet in Böen | gameplay, rendering | M |
| 9 | B | Geschichte | Kamerapult, Zoom und Fahr-Hinweiszeile über Dialog, Baukasten und Hauswahl; die Taste fürs Graben steht nirgends | ui | S |
| 10 | B | Sturm | Wirkt schwach: Nebelkreis, wenige Schneestriche | rendering | M |
| 11 | B | Heimweg | Rote Spur in der Prüfung nicht zu sehen (zu bestätigen) | rendering | M |
| 12 | B | draußen | Erwachsene draußen farbig, drinnen grau (E1) | rendering, art | M |
| 13 | B | Handy | Ziel-Tafel deckt die Zoomleiste; Dialog liegt auf dem Steuerkreuz; Hauswahl im Querformat verdeckt alles | ui | S–M |
| 14 | B | Startmenü Handy | „Neues Spiel“/„Intro ansehen“ zu klein (36 px, 11 px Schrift), Quellenzeile vierzeilig | ui | S |
| 15 | B | Wohnzimmer | Eltern-Zeilen bei einem Elternteil („Wir“, doppelt), „Kleines“, Sturm vor dem Sturm | story | S |
| 16 | B | Ende | „Fortsetzung folgt“ statt Verheißung; letzte Zeile gehört den Eltern | story | S |
| 17 | B | Graben, Fund, Heimkehr | Kein Klang beim Graben und Fund, kein Akkord zur Heimkehr; zwei Klangwege, doppelter Puls | audio | M |
| 18 | B | Baukasten | Tafel deckt fast alles, Namensbereich beim Öffnen abgeschnitten | ui, story | S |
| 19 | B | Intro | Das Video (bis s 20) zeigt den alten Flugweg vom 29.11. | rendering, geo | M |
| 19a | B | Boni | Spur-Ende löst nicht aus, wer die Kurve abkürzt | gameplay | S |
| 19b | B | draußen | Ansichtswechsel und Zoom im Prolog möglich: Folgekamera geht verloren | gameplay, ui | S |
| 19c | B | Graben | Beim ersten Stich springt die Figur ohne Übergang neben das Licht | gameplay | S |
| 19d | C | Wohnzimmer | Neuladen im Wohnzimmer: das Gespräch beginnt von vorn | story | S |
| 19e | C | Startmenü | Render-Fehler „Feedback loop“ zweimal im Startmenü (unsichtbar, aber zu klären) | rendering | S |
| 20 | C | Heimweg | Fahrtexte nennen nur ein Kind, „weiße Stadt“ statt grau | story | S |
| 21 | C | Hauswahl | Hausmarke als flaches rotes Dach; „Dort wohnen wir“ überlappt das Nummernraster | rendering, story | S |
| 22 | C | Startmenü | Balken, „Intro ansehen“ im Kinobalken; Titel und Intro klingen gleich | ui, audio | S |
| 23 | C | Intro | Lang (125 s) und für Kinder teils abstrakt („Formulare“, „Schnörkel“) | story | S |
| 24 | C | Schulweg | „Ist das die Schule?“ auch für Kita-Kinder | story | S |
| 25 | C | Menü ☰ | Doppelte Einträge (Wetter, Anflug) | ui | M |
| 25a | C | Puck | Springt ohne Hebe-Bewegung in die Hand | gameplay | S |
| 25b | C | draußen | Sprint (Shift/R) offen, aber nirgends erklärt – erlauben oder sperren? | gameplay | S |
| 26 | C | Bildschirmtastatur | Beim Öffnen keine Taste markiert, Hilfezeile unter 12 px | ui, story | S |

## Offene Entscheidung für den Besitzer
- Nach dem Aufheben ein paar Schüsse oder Pässe gegen eine Wand erlauben (ohne Match)? Wäre ein Gewinn, kein Muss.

## Nicht geprüft
- Intro-Video und Live-Flug im echten Browser (der Testbrowser spielt kein Video).
- Echtes Gamepad, echtes Handy (native Tastatur), Safari, echte Bildrate.
- Wie es klingt – das beurteilt nur der Besitzer.

## Stand nach Welle 1 (Stand 158, 30.11.)
Bearbeitet nach `docs/prolog/REGIEKONZEPT.md`; Einzelheiten und Belege in `docs/prolog/BERICHT_WELLE1.md`. Die
Mängelnummern oben gelten weiter; die Regieprüfung (`docs/prolog/REGIEPRUEFUNG.md`) führt sie zusätzlich als P1–P65.
- **Behoben und verifiziert:** #0, #2, #3, #4, #8, #8a, #8b, #8c, #9, #12, #14, #15, #16, #19a, #19c, #19d, #19e, #20, #24,
  #25, #25a, #25b; dazu neu: Kapitel 1 startet nicht mehr von selbst, Heimkehr mit Trost, Widersprüche im Text.
- **Behoben, nicht vollständig verifiziert:** #1 (Ton bei Gamepad), #6, #7, #17 (Klang – noch nicht gehört), #13 (Handy, teilweise), #23.
- **Offen (Welle 2):** #5, #10, #11 (Spur heimwärts jetzt da, Bild prüfen), #18, #19, #21, #22, #26; neu: farbige Porträts.
- **Bewusst nicht:** #19b (Kamera sperren – freie Ansichten gewollt).
Abhaken der Kriterien oben: nur durch den Besitzer.
