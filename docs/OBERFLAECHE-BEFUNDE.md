# Oberfläche: alle Schwächen (Stand 76 · 29.11.)

Durchsicht der gesamten Bedienoberfläche: Welt (`welt.html`) und Hockeyspiel (`index.html`, `test.html`).
Diese Liste ist ein Befund, noch kein Auftrag. Der Plan steht am Ende.

**Woher ein Befund stammt**

- **Bild**: im Browser gesehen (1280×720, Handy hoch 375×812, Handy quer 812×375).
- **Code**: aus dem Code abgeleitet, nicht am Gerät nachgestellt.
- **geprüft**: aus dem Code abgeleitet und von mir an der Stelle nachgelesen.
- **Vermutung**: braucht eine Messung am echten Gerät.

Nicht geprüft wurden echte Handys und Tablets, der echte Controller und die Android-App.

**Gewicht:** ▲ schwer (hält vom Spielen ab) · ● mittel · ○ klein

---

## A · Kaputt oder Sackgasse

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 1 | ▲ | Welt: Alle Meldungen (Laden, Fehler, „Spiel nicht geladen“, Controller verbunden) landen im zugeklappten Einstellungsfeld. Bei einem Ladefehler bleibt das Bild dunkel, die Knöpfe sehen aber bedienbar aus. | `src/welt/welt.js:59`, `:110`, `:204`, `:1265` | Bild, Code |
| 2 | ▲ | Welt: Aus der Iso-Ansicht kommt man in kein Spiel. Eine gemerkte Iso-Wahl überspringt Titel und Startknopf. | `src/welt/spieler.js:226`, `welt.js:698` | Code |
| 3 | ▲ | Spiel: START in der Pause schließt die Pause und danach das Spiel selbst. Im Turnier geht so ein Ergebnis verloren. | `src/scenes/pause.js:40` | Code |
| 4 | ▲ | Spiel: Im Menü „GEGEN KI“ steht der Zeiger auf DEIN TEAM. A wechselt nur das Team; LOS GEHTS liegt sechs Zeilen tiefer. | `src/scenes/matchSetup.js:16` | geprüft |
| 5 | ▲ | Spiel: Das Standardspiel dauert 2 × 20 Minuten auf Stufe NORMAL. „SPIELZEIT: REGELBUCH“ nennt keine Minuten. | `src/settings.js:8` | geprüft |
| 6 | ▲ | Spiel: Die Stufe KIDS hat keinen eigenen Torwart und kein eigenes Bully. Beides fällt auf NORMAL zurück und ist damit schwerer als LEICHT. | `src/game/goalie.js:11`, `src/game/match.js:112` | geprüft |
| 7 | ● | Welt: „Spiel starten“ weckt das schlafende Spiel wieder auf und übergeht einen neu gewählten Gegner. | `welt.js:876` | Code |
| 8 | ● | Welt: Pfeiltasten und WASD werden in Formularfeldern verschluckt. V und H wirken schon im Anflug und auf dem Titel; die Pfeile fahren die Figur hinter dem Logo. | `spieler.js:167`, `src/welt/bedienung.js:78` | Code |
| 9 | ● | Spiel: Verliert das Fenster den Fokus oder fällt das Pad aus, läuft das Spiel ohne Pause weiter. | `src/main.js:94`, `src/scenes/rink.js:130` | Code |

## B · Controller und Tasten

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 10 | ▲ | Anzeige und Wirkung passen beim 8BitDo je nach Modus nicht zusammen. Im X-Input-Modus (üblich unter Windows) nennt das Spiel Xbox-Buchstaben nach Lage der Taste. Wer dem Aufdruck folgt, drückt daneben: A checkt, B passt, X oben tut nichts, im Menü geht A zurück. | `src/input/pads.js:15` | Code |
| 11 | ▲ | D-Input-Modus: In der Tabelle sind A/B und X/Y wahrscheinlich vertauscht. | `pads.js:34` | Vermutung |
| 12 | ● | Android-App: dieselbe Vertauschung, weil Tastencodes nach Aufdruck kommen und als Lage eingetragen werden. | `android/…/MainActivity.java:241` | Vermutung |
| 13 | ▲ | Ein früher gespeichertes Pad-Profil gewinnt für immer gegen jede neue Standardbelegung. Ein altes gemeinsames Profil lässt sich im Spiel nicht zurücksetzen. | `src/input/manager.js:135` | Code |
| 14 | ● | Ein neues Pad meldet nur „… CONNECTED“. Die Einrichtung liegt vier Ebenen tief, hat 16 Schritte, kein „einen zurück“ und lässt sich mit dem Pad nicht abbrechen. | `src/scenes/padSetup.js:14` | Code |
| 15 | ● | „TASTEN-BESCHRIFTUNG“ ändert auch, welche Taste schießt, und gilt für alle Pads zugleich. | `manager.js:140` | Code |
| 16 | ○ | Neu belegen löscht stumm die Zweitbelegung, prüft keine Doppelbelegung und zeigt rohe Namen („AXIS 7-“). | `manager.js:153`, `src/scenes/bindings.js:24` | Code |
| 17 | ● | Welt-Hilfe sagt „Y (oben)“; auf 8BitDo und Switch ist oben X. R, L, ZL, ZR stehen fest für alle Pads. | `bedienung.js:28` | Code |
| 18 | ● | Welt: Der Controller erreicht Hilfe, Gegnerwahl, Wetter und Einstellungen nicht. In Iso kann er weder zoomen noch drehen. | `welt.js:1183`, `spieler.js:192` | Code |
| 19 | ● | Welt: Die Marke zeigt „kein Controller“, bis eine Taste gedrückt wird. Tippen öffnet Rohwerte. | `welt.js:1154` | Bild, Code |
| 20 | ● | Welt-Titel: Die Auswahl ist kaum zu sehen, nichts ist vorgewählt, START bestätigt nicht. | `welt.js:1174` | Bild, Code |
| 21 | ● | 2-Spieler-Lobby: „B ZURÜCK“ steht da, B geht mit dem Pad aber nie zurück. | `src/scenes/twoPlayer.js:42` | Code |
| 22 | ● | 2 Spieler: Im Spiel gibt es keine Tastenhinweise. Tastatur 2 nennt nur NUM-Tasten, die Laptops nicht haben. | `rink.js:492`, `src/input/actions.js:28` | Code |
| 23 | ○ | Die Hinweisleiste springt bei jedem Tastendruck zwischen „PFEILE … NUM1“ und „WASD … J“. | `manager.js:224` | Code |
| 24 | ● | ESC im Vollbild verlässt zuerst das Vollbild, statt zu pausieren. Das Vollbild schaltet sich beim ersten Tastendruck selbst ein. | `main.js:50` | Vermutung |
| 25 | ○ | Tastennamen folgen der US-Tastatur (Y/Z vertauscht, „Ö“ heißt „;“). | `src/input/labels.js:3` | Code |

## C · Einstieg und Wege

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 26 | ▲ | Der Anflug dauert bei jedem Besuch 30,6 Sekunden und ist meist stumm. „Überspringen“ ist klein und liegt auf den Quellenangaben. | `src/welt/anflug.js:16` | Bild, Code |
| 27 | ● | Titel: Das Logo verdeckt den Platz. „Losfahren“ und „Spiel starten“ sehen gleich aus. Nach „Losfahren“ sagt nichts, wie man fährt. | `welt.js:708` | Bild |
| 28 | ● | Beim Laden sind ⚙ und die vier Ansichtsknöpfe sichtbar, tun aber nichts. | `welt.html:83`, `:112` | Code |
| 29 | ○ | Spiel: Vor dem Titel bleibt der Bildschirm bis zu 2,5 Sekunden dunkel, ohne Ladeanzeige. | `main.js:18` | Code |
| 30 | ● | Im Überblick findet man die eigene Figur nicht, und kein Knopf führt zurück zum Platz. | `spieler.js:159` | Code |
| 31 | ○ | Die Iso-Wahl wird nur beim Klick gemerkt, nicht mit V oder Controller. | `welt.js:794` | Code |
| 32 | ● | Die Gegnerwahl ist ein 22 Pixel hohes Auswahlfeld im Startknopf, der selbst ein Link ist. | `welt.html:176` | Code |
| 33 | ● | Pause: kein „Neu starten“, „ZUM MENÜ“ ohne Rückfrage, keine Tastenübersicht. Dort geänderte Regeln wirken erst im nächsten Spiel. | `pause.js:17` | Code |
| 34 | ● | Endstand: kein „NOCHMAL“, und die Tafel sagt nicht, ob ich gewonnen habe. | `rink.js:139`, `:412` | Code |
| 35 | ○ | Turnier: englische Unterzeile, Spalten nur als Abkürzung, „TURNIER ABBRECHEN“ bleibt nach dem ersten Druck scharf. | `src/scenes/tournamentScene.js:32` | Code |
| 76 | ▲ | Welt: Vor dem Spiel gibt es kein Spielmenü. Die Welt springt direkt zum Bully (Borstentiere, ein Spieler, gegen KI); wählbar ist nur der Gegner. Team, Spielzeit, Stufe, Regeln, 2 Spieler, Turnier und Training sind von dort nicht erreichbar, obwohl das Spiel die Menüs dafür hat. Vom Besitzer am 29.11. vermisst. | `src/welt/welt.js:872`, `:884` | geprüft |

## D · Anzeige im Spiel

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 36 | ▲ | Im Spiel bleibt die Welt-Oberfläche stehen: Wetterzeile und ⛅ liegen über der Anzeigetafel, „Platz verlassen“ über Vollbild- und Pauseknopf. | `welt.html:76`, `src/input/touch.js:23` | Bild |
| 37 | ▲ | Die Quellenzeile (2 Zeilen am PC, 3 im Querformat, 6 im Hochformat) liegt über Hinweisleiste, Touch-Tasten, Controller-Marke, Steuerkreuz und Titel. | `welt.html:42` | Bild |
| 38 | ● | Spielstand und Uhr stehen in der kleinsten Schrift in einer Zeile mit den Teamnamen. Das eigene Team ist nicht markiert. | `rink.js:539` | Bild, Code |
| 39 | ● | Nichts zeigt, auf welches Tor ich spiele. Nach der Halbzeit tauschen die Teams stumm die Seiten. | `src/game/referee.js:269` | Code |
| 40 | ● | Strafmeldungen stehen ohne Tafel über den Wimpeln und sind schwer zu lesen. „PAUSE“ überlappt die Strafmeldung. | `rink.js:567` | Bild |
| 41 | ● | Nach einem Pfiff steht nirgends, warum unterbrochen wurde. | `rink.js:178`, `referee.js:138` | Code |
| 42 | ● | Ausdauer und Schussstärke sind 12 × 1 Pixel große Balken, unterschieden nur durch die Farbe. | `src/world/skater.js:514` | Code |
| 43 | ○ | „KRAFT BORSTENTIERE 100 %“ in der Pause erklärt sich nicht. | `pause.js:53` | Bild |
| 44 | ○ | Ein Gegentor wird gefeiert wie ein eigenes Tor. Wackeln und Blinken lassen sich nicht abschalten. | `rink.js:177`, `:465` | Code |
| 45 | ○ | Lange Zeilen laufen auf schmalen Bildschirmen über Tafel und Rand; in „DREI STERNE“ überlappen Name und Statistik. | `rink.js:208`, `:344` | Vermutung |
| 46 | ○ | Nach einem einzigen Fehler steht für den Rest der Sitzung eine rote englische Zeile über der Hinweisleiste. | `main.js:90` | Code |

## E · Handy und Tablet

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 47 | ▲ | Welt im Hochformat: Die Karte „Spiel starten“ sitzt mitten im Bild auf der Figur und verdeckt „Fahren“ und „Iso“. Die Wetterzeile ist rechts abgeschnitten. Hilfe und Einstellungen liegen übereinander. Kein Hinweis zum Drehen. | `welt.html:68`, `:105` | Bild |
| 48 | ● | Welt im Querformat: Die Knopfspalte ragt oben aus dem Bild, die Startkarte rutscht, das Steuerkreuz liegt im offenen Einstellungsfeld, die Marke über der Werkstatt. | `welt.html:105` | Bild, Code |
| 49 | ● | Viele Tippflächen sind kleiner als 44 Pixel: ⛅ 36, ⚙ 31 × 24, Wetterknöpfe 28–30, Überspringen 28, Platz verlassen 38, Marke 22, Kästchen 20–26. | `welt.html` | Code |
| 50 | ● | Das Wetterfeld passt nicht aufs Handy, schließt weder mit Esc noch durch Tippen daneben und bleibt im Spiel offen. | `welt.html:55` | Code |
| 51 | ○ | Welt: Auf Touch gibt es keinen Sprint. Ob das Steuerkreuz erscheint, wird einmal beim Laden entschieden. | `bedienung.js:18` | Code |
| 52 | ● | Welt und Spiel lassen keinen Rand für Notch und Home-Balken, obwohl beide Seiten bis in die Ränder reichen. | `welt.html:5`, `index.html:5` | Code |
| 53 | ▲ | Spiel: Mit einem Gamepad am Tablet bleiben die Touch-Tasten über dem Spiel, und die Hinweisleiste erscheint nie. | `rink.js:85`, `:490` | Code |
| 54 | ● | TURBO muss gehalten werden; mit dem Daumen darauf kann man weder schießen noch passen. | `touch.js:25` | Code |
| 55 | ● | Pause- und Vollbildknopf sind je 18 Pixel groß; die Trefferzonen überlappen, und Vollbild gewinnt. | `touch.js:23`, `src/ui/corner.js:5` | Code |
| 56 | ● | Im Hochformat liegt „GERÄT DREHEN“ über der Bildmitte, während das Spiel darunter weiterläuft. | `main.js:80` | Code |
| 57 | ● | Auf 4:3-Tablets verdecken Menü-Steuerkreuz und OK-Knopf die unteren Zeilen. Menüzeilen sind auf dem Handy etwa 17 Pixel hoch. Auf dem Titel steht ein „ZURÜCK“ ohne Wirkung. | `src/input/menuPad.js:21` | Code |
| 58 | ● | Auf dem Handy ist der Spielstand winzig. | `rink.js:539` | Bild |

## F · Einstellungen, Ton, Eltern

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 59 | ▲ | Welt: Es gibt weder Ton aus noch Lautstärke, Vollbild oder einen Weg zurück. Der Erzähler übergeht die Lautstärke und `?ton=0`. | `welt.js:1124`, `anflug.js:54` | Code |
| 60 | ● | „Einstellungen“ der Welt zeigt Entwicklerdinge: Stand, Status, Ebenen, Google-Kacheln, Token-Feld, Werkstatt. | `welt.html:119` | Bild, Code |
| 61 | ● | Spiel-Einstellungen sind eine flache Liste mit 14 Zeilen, die Spielregeln und Geräteoptionen mischt. Es fehlen getrennte Lautstärken, Stumm, „alles zurücksetzen“, Größe und Seite der Touch-Tasten. | `src/scenes/settingsScene.js:14` | Code |
| 62 | ○ | Ein gewähltes Wetter bleibt für immer. ⛅ zeigt nicht, dass es nicht mehr das echte Wetter ist. | `src/intro/environment.js:297` | Code |
| 63 | ○ | Langsame Geräte messen bei jedem Besuch neu; die Meldung „Schatten aus“ ist unsichtbar. | `welt.js:973` | Code |

## G · Text, Schrift, Sprache

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 64 | ● | Dieselbe Sache hat mehrere Namen: Iso / Isometrisch / Grafik B, SPIELER WECHSELN / WECHSEL / TAUSCH, SPRINT / TURBO; dazu „Touch“ und „Live“. | `welt.html:145`, `actions.js:13`, `touch.js:28` | Code |
| 65 | ● | Deutsch und Englisch sind gemischt: CONNECTED, KIDS, 2P VERSUS, MODES, DEAD PUCK, ROUND ROBIN; dazu Abkürzungen wie VERL., VORL., SCH. | mehrere | Code |
| 66 | ● | Welt: Schriften sind klein (11–13 Pixel) und aus zwei Familien gemischt. Spiel: Die kleine Schrift trägt Stand, Hinweise und Meldungen und ist auf dem Handy rund 1,6 mm hoch. | `welt.html:18`, `src/engine/font.js:159` | Bild, Code |
| 67 | ○ | In der Pixelschrift sind Großbuchstaben bei kleiner Darstellung schwer zu unterscheiden (B wie G, C wie O). Gesehen an verkleinerten Bildern, am Gerät zu prüfen. | `font.js` | Bild |
| 68 | ○ | Die Spielseite meldet sich als Englisch. | `index.html:2` | Code |
| 69 | ● | Die Hilfe hat keinen Schließen-Knopf, verdeckt Bedienelemente, zeigt alle drei Geräte zugleich und sagt nicht, wie man ein Spiel startet. | `bedienung.js:47` | Bild, Code |

## H · Barrierefreiheit

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 70 | ● | Es fehlen Beschriftungen für Vorleseprogramme, der Zustand gedrückter Knöpfe, Ansagen für Meldungen und Rücksicht auf „weniger Bewegung“. | `welt.html`, `bedienung.js` | Code |
| 71 | ○ | Ob Grün (Borstentiere) gegen Rosa (Blazers) bei Rot-Grün-Schwäche zu unterscheiden ist, ist ungeprüft. | `src/config.js` | Vermutung |

## I · Unter der Haube (macht alles Obige teuer)

| Nr. | | Schwäche | Wo | Quelle |
|---|---|---|---|---|
| 72 | ● | Die Welt-Oberfläche besteht aus fest gesetzten Pixelpositionen, die voneinander abhängen. Ihr Zustand wird über Klassen am `body` an etwa zehn Stellen abgefragt. | `welt.html:63`, `:83`, `:105`, `welt.js:1159` | Code |
| 73 | ○ | Die Ebenen-Kästchen werden über ihre Reihenfolge gefunden statt über einen Namen. | `welt.js:178`, `:774` | Code |
| 74 | ○ | Die Reihenfolge der Schichten folgt keinem System: Steuerkreuz über dem Einstellungsfeld, Marke über der Werkstatt. | `welt.html` | Code |
| 75 | ○ | Kleine Brüche: `hidden` wird bei der Szenenwahl vom CSS überschrieben, Hilfe und Wetter bleiben über ein Spiel hinweg offen, „Stand“ wird an zwei Stellen von Hand gepflegt. | `welt.html`, `welt.js` | Code |

---

## Leitlinie: übersichtlich und aufgeräumt

Vorgabe des Besitzers vom 29.11.: „Es soll alles vor allem auch übersichtlicher und aufgeräumter sein.“
Das Zielbild als Schema: [oberflaeche-zielbild.png](oberflaeche-zielbild.png).

Acht Aufräumregeln für alle Bildschirme:

1. **Feste Orte.** Jede Ecke hat eine Aufgabe; nichts liegt übereinander.
2. **Ein gelber Knopf.** Je Bildschirm genau eine Haupthandlung.
3. **Ein Menü.** Was man selten braucht, liegt hinter ☰ (Hilfe, Gegner, Ton, Vollbild, Wetter, Einstellungen).
4. **Im Spiel nur das Spiel.** Die Welt-Bedienung verschwindet.
5. **Ein Gerät.** Hinweise nur für das, was man in der Hand hat.
6. **Ein Ort für Meldungen.** Oben Mitte, lesbar, geht von selbst.
7. **Kurze Menüs.** Höchstens sechs Zeilen, die wichtigste vorgewählt.
8. **Eine Schrift, ein Knopfstil.** Drei Größen, eine Sprache.

Heute liegen in der Welt 11 Dinge an 6 Orten im Bild, dazu je nach Lage bis zu fünf weitere. Ziel sind 4 Dinge an 4 festen Orten.

## Planvorschlag

Jede Etappe ist ein geprüfter, veröffentlichter Stand. Aufräumen kommt zuerst; die kleinen Reparaturen fahren in der Etappe mit, die ihre Dateien ohnehin anfasst.

| Etappe | Inhalt | Befunde | Braucht vom Besitzer |
|---|---|---|---|
| 0 · Spielmenü vor dem Spiel | „Spiel starten“ öffnet über der Welt ein kurzes Spielmenü: LOS GEHTS (vorgewählt), Gegner, Spieler (1, 2 gegeneinander, 2 zusammen), Spielzeit, Stufe, „Mehr“ (Team, Regeln, Ball, Turnier, Training, Steuerung). Die Gegnerwahl im Startknopf entfällt. | 4–6, 32, 76 | nichts |
| A · Welt aufräumen | Vier feste Orte, ein Menü ☰, eine Meldezeile, Ladezustand, Quellen einzeilig, Entwicklerdinge in die Werkstatt, Weg ins Spiel aus jeder Ansicht, Ton und Vollbild im Menü | 1, 2, 7, 8, 18–20, 26–28, 30–32, 36, 37, 47–52, 59, 60, 62, 63, 69, 72–75 | Zielbild absegnen |
| B · Spiel aufräumen | Großer Spielstand mit „DU ▶“, Meldungen auf einer Tafel, Grund nach dem Pfiff, Pause mit „Neu starten“, Endstand mit „Nochmal“, kurze Menüs mit vorgewähltem „LOS GEHTS“, kürzeres Standardspiel, Stufe KIDS richtig | 3–6, 9, 21, 29, 33–35, 38–46, 58, 61, 68 | nichts |
| C · Controller | Einmal fragen „Drück die Taste A“ und daraus Belegung und Beschriftung ableiten; alte Profile verwerfen | 10–17, 22–25 | eine Messung am eigenen Pad |
| D · Handy und Tablet | Touch-Tasten weichen dem Gamepad, Sprint als Umschalter, größere Tippflächen | 53–57 | Prüfung am echten Gerät |
| E · Sprache | Eine Wortliste, durchgehend Deutsch, Schriftgrößen, Barrierefreiheit | 64–67, 70, 71 | Wortliste absegnen |

**Offene Entscheidungen**

1. **Quellenangaben:** Die Zeile muss sichtbar bleiben (Lizenzen der Kartendaten). Vorschlag: eine Zeile mit den Kurznamen und ein Knopf „Quellen“, der den vollen Text zeigt.
2. **Zwei Sitzungen:** Die Cloud-Sitzung hat mit Stand 76 an der Welt-Oberfläche gebaut. Etappe A berührt dieselben Dateien und sollte nur von einer Sitzung gebaut werden.
3. **Controller-Messung:** Im Spiel unter Einstellungen → Steuerung → PAD 1 die aufgedruckte Taste A drücken und die Zeile „ROH:“ sowie den angezeigten Pad-Namen ablesen.

## Erledigt

| Stand | Etappe | Befunde | Was |
|---|---|---|---|
| 77 | 0 · Spielmenü vor dem Spiel | 4, 5, 6, 32, 76; teils 33, 61 | „Spiel starten“ öffnet über dem Platz das Spielmenü (`src/scenes/mainMenu.js`): LOS GEHTS unter dem Zeiger, Gegner, Spieler, Spielzeit, Stufe, „Mehr“ (eigenes Team, Regeln, Ball, Turnier, Training, Einstellungen). Dasselbe Menü ersetzt in der Hallen-Version Hauptmenü und „Spiel einrichten“. Nach dem Abpfiff und nach „ZUM MENÜ“ steht man wieder dort; „Zurück“ führt ins Viertel. Erstes Spiel: 2 × 5 Minuten, Stufe Leicht. KIDS hat einen eigenen Torwart und ein eigenes Bully. Die Einstellungen enthalten nur noch Ton, Bild und Gerät. Die Gegnerwahl im Startknopf entfällt. |
| 78 | A · Welt aufräumen | 1, 2, 7, 8, 17–20, 26–28, 31, 36, 37, 47–50, 52, 59, 60, 69, 74, 76; teils 13, 30, 62, 72 | Feste Orte in `welt.html`, Menü ☰ und Meldezeile (`src/welt/rahmen.js`), Hilfe für das Gerät in der Hand, kurze Quellenzeile, Anflug nur beim ersten Besuch, Titel mit einem gelben Knopf, Werkstatt für Macher-Dinge, „Spiel starten“ in der Iso-Ansicht, Controller bedient das Menü, im Spiel ist die Welt-Bedienung aus. Dazu die seit Stand 76 roten Browser-Tests der Welt neu geschrieben. |
| 86 | B · Spiel aufräumen | 3, 9 (teils), 21, 33, 34, 35 (teils), 38–46, 58, 68 | Große Spielanzeige mit Trikotfarbe, „DU“ und Pfeil zum eigenen Angriffstor; Meldungen auf dunklen Streifen; Grund nach dem Pfiff; ein Gegentor wird gemeldet, nicht gefeiert; Endstand sagt GEWONNEN oder VERLOREN und bietet „Nochmal“; Pause mit „Neu starten“, „Steuerung“ und Rückfrage vor „Zum Menü“; START in der Pause geht nur einen Schritt zurück; eine verdeckte Seite pausiert das Spiel; breitere Balken für Ausdauer und Schuss; Fehlerzeile auf Deutsch, die wieder verschwindet; in der Welt lässt die Tastenleiste die Quellenzeile frei. |

**Offen aus Etappe A:** 30 (eigene Figur im Überblick finden), 51 (Sprint auf Touch), 62 (gewähltes Wetter bleibt für immer; der Wetterknopf zeigt jetzt aber an, wenn es nicht das echte ist), 63, 72/73/75 (Ebenen per Index, Reste fester Kopplung). Im Spiel liegt die Tastenleiste noch über der Quellenzeile; das gehört zu Etappe B.

**Offen aus Etappe B:** 9 (Pause, wenn der Controller im Einzelspiel ausfällt), 22 und 23 (Tastenhinweise für 2 Spieler, springende Leiste), 29 (Ladeanzeige vor dem Titel), 35 (Turnier-Spalten), 61 (Einstellungen in Gruppen: nur gekürzt). Die Seitenwahl nach der Halbzeit zeigt jetzt der Pfeil, eine eigene Meldung „Seitenwechsel“ gibt es noch nicht.
