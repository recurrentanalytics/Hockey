# Hockey: Messungen

Wie man misst (Stufe A von [PLAN.md](PLAN.md)):

| Was | Befehl |
|---|---|
| Fahrgefühl in Zahlen | `node tools/test/gefuehl.mjs` (Halle) und `node tools/test/gefuehl.mjs --boni`; festgehalten in `tests/referenz/hockey-gefuehl.json`, geprüft von `tests/hockey-gefuehl.test.mjs` |
| Balance | `node tools/test/balance.mjs --games 36` (Halle) und `--boni` (echter Platz, 3 gegen 3, 2 Reihen) |
| Im Browser einstellen | `test.html?hockeylabor`: Schieberegler live, „Messen“, „Kopieren“ |
| Zufall festlegen | `src/engine/rng.js`, `setzeSeed(n)`: der Spielablauf nutzt `zufall()`; ohne Seed ist es `Math.random` |

## Stand vor der Überarbeitung (30.11., Stufe A)

**Fahrgefühl:**

| | Halle | Boni-Platz |
|---|---|---|
| Höchsttempo | 7,5 m/s | 5,7 m/s |
| Antritt bis 90 % | 0,50 s | 0,45 s |
| Ausrollen (Stick los) | 2,19 m | 1,19 m |
| Stick zurück | 1,55 m | 1,00 m |
| Kurve bei 3 m/s: Radius, Tempoverlust | 0,19 m, 67 % | 0,14 m, 82 % |
| Kurve bei 5 m/s | 0,47 m, 71 % | 0,25 m, 86 % |
| Kurve bei 7 m/s | 0,89 m, 72 % | – |

**Lesart:**
- **Kurven:** Wer den Stick quer hält, dreht fast auf der Stelle (Radius unter 1 m auch bei vollem Tempo) und verliert dabei 70–86 % des Tempos.
- **Stick zurück:** Er bremst kaum stärker als Loslassen.
- So fährt eine Spielfigur, keine Skaterin. Ziel von Stufe B: Kurven mit Radius nach Tempo und wenig Tempoverlust, ein echter Stopp.

**Balance auf dem Boni-Platz** (`balance.mjs --boni --games 12`, KI gegen KI, 3 gegen 3, 5-Minuten-Drittel):

| Kennzahl | Wert |
|---|---|
| Tore je Spiel | 2,25 |
| Torschüsse je Spiel | 188 |
| Trefferquote | 1,2 % |
| Paraden | 98,8 % |
| unbeendete Spiele | 5 von 12 (Verlängerung ohne Tor bis zur Grenze von 40 min) |

**Ursache, am Code:** Das Tor auf dem Platz ist 1,37 m breit (`locations/boni/ort.js`, Straßenhockeytor). Der Torwart deckt aber mit Hallenmaßen ab: Blockradius 0,38 m plus 0,1 am Boden (`src/game/goalie.js:51-55`). Das sind rund 0,96 m des Tors. Gegen die KI ist der echte Platz damit fast torlos.

**Folge:** In Stufe D (Schuss) und G (KI) wird der Torwart auf die Torgröße eingestellt. Für die Herausforderung „wer zuerst 3 Tore“ gilt das schon heute: Kinder treffen dort vermutlich nur dank der Zielhilfe.

**Halle zum Vergleich** (`docs/BALANCE_ANALYSE.md`): 4,6 Tore je Spiel, 44 Torschüsse, 10,4 % Trefferquote, 89,6 % Paraden.

## Nach Stufe B: Skaten mit Kanten (30.11.)

Das Modell steckt in `src/game/skaten.js`; die Werte je Ort stehen in `src/config.js`.

**Fahrgefühl:**

| | Halle vorher | Halle jetzt | Boni vorher | Boni jetzt |
|---|---|---|---|---|
| Antritt bis 90 % | 0,50 s | 0,48 s | 0,45 s | 0,45 s |
| Ausrollen (Stick los) | 2,19 m | 5,94 m | 1,19 m | 3,33 m |
| Hockey-Stopp | – | **1,22 m** | – | **0,77 m** |
| Kurve 3 m/s: Radius, Tempoverlust | 0,19 m, 67 % | 0,49 m, 42 % | 0,14 m, 82 % | 0,78 m, 14 % |
| Kurve 5 m/s | 0,47 m, 71 % | 1,96 m, 1 % | 0,25 m, 86 % | 1,73 m, 8 % |
| Kurve 7 m/s | 0,89 m, 72 % | 3,61 m, 3 % | – | – |

**Lesart:**
- Langsam dreht man eng, schnell fährt man weite Bögen ohne Tempoverlust.
- Bremsen geht aktiv: Stick gegen die Fahrt oder die Bremstaste. Dazu kommen Stopp-Pose, Spritzer und ein neuer Ton.
- Ohne Stick rollt man weit.
- Die Zielwerte prüft `tests/hockey-gefuehl.test.mjs`.

**Balance:**

| Ort | Spiele | Tore je Spiel vorher | Tore je Spiel jetzt | Torschüsse | Trefferquote | Paraden |
|---|---|---|---|---|---|---|
| Halle | 36 | 4,6 | **5,92 ± 0,45** | 42 | 14,0 % | 86,0 % |
| Boni | 12 | 2,25 | 2,75 ± 0,43 | – | – | 96,8 % |

- Die Halle liegt damit beim Ziel von etwa 6.
- Auf dem Boni-Platz bleibt der Torwart zu groß für das kleine Tor. Das wird in Stufe D behoben.

**Wetter** (`tests/wetter.test.mjs`):
- Bremsen und Wenden dauern auf nassem und glattem Platz länger.
- Bei starkem Regen stürzt man beim Stopp etwa so oft wie bei leichter Glätte. Vorher kam Glätte vorne; die Prüfung verlangt jetzt Stürze bei beidem.

**Eingabe:**
- Der Stick hat eine runde Totzone statt einer quadratischen.
- Neue Taste BREMSEN:

  | Gerät | Taste |
  |---|---|
  | Tastatur 1 | U |
  | Tastatur 2 | Num 6 oder # |
  | Gamepad | LT / ZL (vorher zweiter Sprint) |

  Sie ist umbelegbar und steht in der Hinweiszeile, wenn Platz ist.

## Nach Stufe D: Puck und Schuss (30.11.)

**Neu für Spielerinnen und Spieler:**

| Bedienung | Wirkung |
|---|---|
| Schuss tippen (unter 0,18 s) | schneller, flacher, genauer Handgelenkschuss mit halber Wucht; der Torwart liest ihn später |
| Schuss halten | Schlagschuss mit Ausholen, Wucht wie bisher |
| Pass tippen | Pass am Boden |
| Pass halten (ab 0,25 s) | Lupfer über die Schläger |
| Check-Taste mit Puck | Täuschung: der Puck geht zur Seite, 0,4 s sicher vor dem Stockcheck |

- **Puckverlust in harten Wenden nahe Höchsttempo,** je Sekunde: Kinder 0,03, leicht 0,25, normal 0,6, schwer 1,0.
- **Zielhilfe nach Stufe:** Kinder 0,7 rad, leicht 0,55, normal 0,42, schwer 0,28. Die KI zielt selbst (0,55).
- **Torwart im Maß des Tores:** Der Blockradius schrumpft mit der Torbreite (Boni 1,37 m gegen 1,83 m in der Halle).

Tests: `tests/hockey-puck.test.mjs`.

**Balance:**

| Ort | Tore je Spiel | Paraden | Bemerkung |
|---|---|---|---|
| Halle | 5,92 | – | unverändert; die neuen Möglichkeiten gelten nur für Menschen |
| Boni (12 Spiele) | 3,17 | 96,3 % | vorher 2,75 |

**Boni-Platz:** Der kleinere Torwart allein bringt wenig. Die KI schießt dort sehr viele kurze Schüsse aus 0–6 m (über 700 in 12 Spielen), fast alle gehalten. Das liegt an der Schusswahl der KI, nicht am Torwart: Arbeit für Stufe G. Ein Versuch, auch den Abstand des Torwarts vom Tor zu verkleinern, brachte nichts (2,58) und ist nicht drin.

**Im Browser geprüft (Software-Grafik, Halle):** Tippen auf J gab einen Handgelenkschuss mit 22 m/s. Der Schlagschuss per Taste halten kam in der Browserprobe nicht zustande, vermutlich durch das langsame Bild in der Software-Grafik (Bully dazwischen). Kopflos ist er geprüft (`tests/hockey-puck.test.mjs`). Am echten Gerät bitte gegenprüfen.

## Nach Stufe G: KI über Entscheidungen (01.12.)

**Änderungen:**
- **Schussart:** Die KI schießt aus der Nähe Handgelenkschüsse statt langsamer, kaum geladener Schüsse.
- **Zielen:** Sie zielt im Verhältnis zum Tor; Ecke und Zielfehler schrumpfen auf dem kleinen Boni-Tor mit.
- **Schussauswahl nach Stufe:**

  | Stufe | Nahschüsse | Fernschüsse |
  |---|---|---|
  | Kinder | 0,8 | 1,5 |
  | leicht | 0,9 | 1,25 |
  | normal | 1 | 1 |
  | schwer | 1,25 | 0,6 |

  Leichte Gegner probieren es von weit, schwere warten auf die nahe Chance.
- **Eigener Torwart:** Auf den Stufen Kinder und leicht spielt er mindestens „normal“.
- **Herausforderung in der Welt:**
  - Verlängerung und Strafzeiten richten sich nach ihrer eigenen Länge (180 s), nicht nach der Drittellänge im Menü.
  - Ein Sieg im Penaltyschießen zählt dort nicht als Tor.

**Balance:**

| Ort | Tore je Spiel vorher (Stufe D) | jetzt | Trefferquote | Paraden |
|---|---|---|---|---|
| Halle | 5,92 | 7,72 ± 0,45 | 17,4 % | 82,6 % |
| Boni-Platz | 3,17 | 3,92 ± 0,65 | 6,1 % | 93,9 % |

- **Halle:** 7,7 Tore entspricht dem ursprünglichen Ziel von etwa 7,5 (HANDOVER, BALANCE_ANALYSE). Es ist lebhafter als die 6 nach Stufe B.
- **Unterschied der Stufen:** In der Halle zeigt er sich vor allem in den Torschüssen (leicht 35, schwer 57 je Spiel), kaum in den Toren. Die Torhüter-Stufe wirkt dort mit.
- **Boni-Platz:** spürbar besser, aber noch torarm. Der Rest liegt vermutlich an der Enge (3 gegen 3 auf 23 × 17 m, viele geblockte Schüsse) und ist nicht weiter untersucht.

**Noch offen aus G:**
- Abbrechen der Herausforderung wird nicht gespeichert (`nachmittag.js` und die Pause; Teilsystem welt).
- Eine Markierung für den besten Passempfänger.

## Befund: Spiel in der Cesium-Welt auf Hallenmaßen (Stufe C bis G, behoben 01.12.)
Der Browsertest `welt.spec.mjs` (Spiel startet in der Welt) war seit Stufe C rot: Das Match in `welt-cesium.html` lief auf dem 60-m-Feld der Halle statt auf dem 22,8-m-Platz. Ursache: `src/welt/spieler.js` holte die Skatewerte aus `src/config.js`. So wurde `config.js` geladen, bevor die Welt `BONI_3D` setzt, und legte Feld, Tor und Werte auf die Halle fest. Die Werte stehen jetzt in `src/game/skatewerte.js`, ohne Importe; `config.js` wählt daraus. `tests/config-reihenfolge.test.mjs` prüft den Importgraphen der Welt ohne Browser. Die 3D-Welt `welt.html` war nicht betroffen, sie setzt `BONI_3D` inline vor allen Modulen. Die Zahlen in `verlauf.json` bleiben gültig, die Messwerkzeuge setzen `BONI_3D` selbst.

## Nach Stufe H: der Körper (01.12.)
Gemessen mit `tools/test/hockey-verlauf.mjs` (Halle 36 Spiele, Boni 12, feste Seeds), Stand `48fef49`:

| | G | H |
|---|---|---|
| Tore je Spiel, Halle | 7,72 | 7,53 (± 0,41) |
| Tore je Spiel, Boni | 3,92 | 4,00 (± 0,59) |
| Paraden Boni | 93,9 % | 93,8 % |
| Strafen je Spiel, Halle | 5,8 | 3,3 |
| Rückwärts (Bremse halten, Stick zurück) | dreht um, 0,5 m/s | 4,5 m/s, Blick vorn |

Die Tore bleiben im Rauschen. Weniger Strafen, weil die KI beim Abstandhalten nicht stochert (ein erster Stand mit Stochern hatte 9,4 Strafen je Spiel). Fahrgefühl vorwärts unverändert (Referenz `tests/referenz/hockey-gefuehl.json`, neue Felder `rueckwaerts`, `seitenzug_g`).

## Gegenprobe Schläger und Stufe I: die KI nutzt die Züge (01.12.)
Gemessen mit `tools/test/balance.mjs` (Halle 36 Spiele, Boni 12) je Seed 1000, 2000, 3000; Tore je Spiel:

| Stand | Halle (Seeds 1000 / 2000 / 3000) | Mittel | Boni (1000 / 2000 / 3000) | Mittel |
|---|---|---|---|---|
| vor dem Schläger `994b7a9` | 7,03 / 6,56 / 6,92 | 6,83 | 3,17 / 4,08 / 3,75 | 3,67 |
| Schläger `8ecc856` | 7,11 / 6,25 / 6,14 | 6,50 | 3,83 / 3,75 / 2,58 | 3,39 |
| Stufe I | 6,83 / 6,44 / 6,42 | 6,56 | 5,08 / 3,50 / 4,58 | 4,39 |

- **Schläger:** Der Rückgang nach Stufe H (Übergabe: 7,53 → 6,53) war eine verschobene Zufallsfolge. Mit drei Seeds liegt er bei 0,3 Toren, innerhalb des Rauschens.
- **Stufe I, Halle:** Tore gleich. Mehr Pässe (47 → 62 je Spiel), Passquote 80 → 75 % (Lupfer und Querpässe sind gewagter), Paraden 83,5 → 84,9 % (mehr Schüsse von weit).
- **Stufe I, Boni:** etwa ein Tor mehr je Spiel, Paraden 95,5 → 93,5 %. Der Querpass mit Direktschuss öffnet den engen Platz.
- **Ein erster Stand** spielte den Querpass auch, wenn der eigene Schuss gut stand: Die Halle fiel auf 5,80 Tore. Jetzt nur bei schlechtem eigenem Schuss.
