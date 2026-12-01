# Hockey: priorisierter Entwicklungsplan (Phase 2)

**Stand:** 30.11.2026. **Grundlage:** [BESTANDSAUFNAHME.md](BESTANDSAUFNAHME.md).

**Leitidee:** Kinder sollen selbst Hockey spielen, ihre Fähigkeiten entdecken und Herausforderungen meistern. Das Hockey muss für sich Spaß machen und zugleich Teil von Tauwetter sein.

**Rahmen:**
- Vanilla JavaScript und Three.js ohne Build-Schritt.
- Keine Engine-Migration.
- Alles, was funktioniert, bleibt.

## Nachtrag: Kamera und 3D-Skaten (30.11.)

Frage des Besitzers: Braucht es eine ganz andere Kamera, mehr 3D-Skaten? **Antwort: ja, aber je nach Lage eine andere.**

**Befund:**
- **Zwei Fahrmodelle.** In der Welt fährt die Figur mit konstanten 5,5 m/s ohne Trägheit (`src/welt/spieler.js:129-147`). Im Spiel gilt das Modell mit Schwung aus `src/world/skater.js`.
- **Zwei Kameras.**
  - Die Fahrkamera der Welt ist schon eine 3D-Kamera hinter der Figur, mit Nachschwenken (`DREHEN`, `spieler.js:63`) und Zoom.
  - Das Spiel auf dem Boni-Platz zeigt eine feste Fernsehkamera (`src/drei/spiel3.js`), mit 2D-Figuren auf einer Leinwand darüber.
- **Bilder.** Die Welt-Figur hat Ansichten von hinten (`character.skater.stride-hinten`). Die Hockeyfiguren (`src/world/pixelfiguren.js`) gibt es nur von der Seite.

**Empfehlung:**
1. **Ein Skating-Modell für Welt und Spiel.** Das Modell wird aus `world/skater.js` in ein reines Modul gelöst (`src/game/skaten.js`, ohne Bilder). `schritt` in der Welt nutzt es, die Kollisionen der Welt (`ausweichen`, `loese`) bleiben. So wird jede Fahrt durch Hannover zum Skaten, und Kinder üben beim Herumfahren.
2. **3D-Skatekamera** fürs freie Fahren, für Training und Übungen. Die vorhandene Fahrkamera bekommt:
   - tiefer und näher bei Tempo
   - Bildwinkel leicht weiter beim Sprint
   - leichtes Neigen in Kurven
   - Nachfedern beim Stopp

   Der Puck ist dort ein 3D-Objekt (`src/drei/puck3.js` gibt es schon).
3. **Partien behalten eine Übersichtskamera, aber eine lebendige.** Sie schwenkt mit dem Spiel, zoomt leicht und rückt bei Toren heran. Das setzt voraus, dass das Spiel in die 3D-Szene zeichnet (`docs/LEISTUNG.md`, Schritt 4). Eine Spielerkamera hinter dem eigenen Spieler kann später als Wahl für Ältere dazukommen.
4. **Bilder:** Hockeyfiguren von hinten und von vorn für die Kamera hinter der Figur, über SpriteCook; der Besitzer wählt. Für Training und Übungen reicht zuerst die Welt-Figur.

**Neue Reihenfolge** (ersetzt die Reihenfolge weiter unten):

| # | Schritt |
|---|---|
| 1 | Messbarkeit (Seed, Kennzahlen, Labor) |
| 2 | ein Skating-Modell für Welt und Spiel, mit Kanten, Stopp, Übersetzen |
| 3 | 3D-Skatekamera für freies Fahren und Übungen |
| 4 | Puckkontrolle und Schuss |
| 5 | Übungen in der 3D-Kamera auf dem Boni-Platz |
| 6 | Spiel in der 3D-Szene mit lebendiger Übersichtskamera |
| 7 | KI über Entscheidungen |

## Die fünf wichtigsten Verbesserungen

| # | Verbesserung | Spielerlebnis | Machbarkeit | Aufwand | Bedeutung fürs Ganze |
|---|---|---|---|---|---|
| 1 | Skating mit Kanten | sehr hoch | hoch | M | Grundlage von allem |
| 2 | Puckkontrolle und Schussgefühl | sehr hoch | mittel (Balance) | M–L | Herz des Hockeys |
| 3 | Übungen und Skill-Challenges | hoch | hoch (neue Dateien) | M | gibt dem Training Ziel; Basis für Fortschritt |
| 4 | Gefühl messbar machen | mittelbar sehr hoch | hoch | S–M | ohne sie wird 1 und 2 blind abgestimmt |
| 5 | KI und Schwierigkeit über Entscheidungen | mittel–hoch | mittel | M | Partien wirken wie Hockey |

Die Aufwände sind Schätzungen: S ist etwa ein Stand, M zwei bis drei, L mehr.

### 1 · Skating mit Kanten
**Heute:** Die Beschleunigung zielt genau auf den Stick, die Seitenhaftung wirkt wie Reifen. Der Kurvenradius hängt nicht vom Tempo ab, es gibt keine aktive Bremse, und Übersetzen bringt keinen Schwung.

**Ziel:** Skaten fühlt sich wie Rollen an, nicht wie eine Figur, die läuft.
- **Kurven:**
  - Die Drehgeschwindigkeit der Fahrtrichtung sinkt mit dem Tempo, langsam geht es eng, schnell weit.
  - Kurz Gas wegnehmen und neu ansetzen erlaubt engere Kurven.
- **Hockey-Stopp:**
  - Stick gegen die Fahrtrichtung, oder eine Bremstaste auf der freien Taste.
  - Wirkt deutlich stärker als Ausrollen, mit Spritzer, Ton und kurzem Wackeln am Controller.
  - Danach schneller Antritt in die neue Richtung.
- **Übersetzen:** In gehaltenen Kurven gibt jeder Schritt einen kleinen Schub, sichtbar über die vorhandene Animation `cross`.
- **Gleiten:** Ohne Eingabe rollt man weiter; das Ausrollen wird länger als heute, weil jetzt die Bremse bremst.
- **Eingabe:**
  - runde Totzone statt der quadratischen
  - auf Touch ein größerer Stick-Radius

**Dateien:** `src/world/skater.js` (Bewegung), `src/config.js` (Werte je Ort), `src/input/manager.js` (Totzone), `src/input/actions.js` (Bremstaste). Torwart und KI nutzen dieselbe `update`; die KI muss die Bremse kennen.

**Abnahme:**
- Kennzahlen aus Schritt 4 liegen in den Zielbereichen:
  - Wenderadius bei 3, 5 und 7 m/s
  - Bremsweg
  - Zeit von 0 auf Höchsttempo
- Der Balance-Korridor ist gehalten.
- Halle und Boni-Platz sind im Browser gespielt.
- Dein Urteil mit Gamepad und auf dem Handy.

### 2 · Puckkontrolle und Schussgefühl
**Ziel:** Mit dem Puck umgehen ist eine Fertigkeit, Schießen ist ein Moment.
- **Weiche Puckführung:** Der Puck folgt der Kelle mit Verzögerung. Bei sehr harten Wenden, bei hohem Tempo oder an der Bande kann er wegspringen; mit Abstand zum Tempo wird das fehlertolerant (kinderfreundlich).
- **Täuschung (Deke):** kurzes Ziehen zur Seite auf Knopfdruck, schlägt einen Stockcheck aus.
- **Zwei Schüsse:**
  - Tippen gibt einen schnellen Handgelenkschuss mit wenig Ausholen.
  - Halten gibt einen Schlagschuss mit Ausholen und mehr Wucht.
  - Gezielt wird mit dem Stick im Moment des Abschusses (Ecken).
- **Zielhilfe je Schwierigkeit:** bei „Kinder“ stark, bei „schwer“ schwach. Dazu Schüsse aus der Ferne, die wieder etwas bewirken.
- **Lupfpass:** Pass gehalten wird zum Lupfer über Schläger hinweg.

**Dateien:** `src/game/match.js` (Schuss, Pass, Annahme), `src/world/skater.js` (Kelle, Posen), `src/config.js`.

**Abnahme:**
- Puckverlust-Quote und Trefferquote nach Entfernung im Zielbereich.
- Der Simulationstest ist grün.
- Spieltest.

### 3 · Übungen und Skill-Challenges
**Ziel:** Training bekommt Ziele. Daraus wird später die Motivation.
- **Übungs-Engine** (`src/game/uebung.js`, neu): Eine Übung ist Daten.
  - Was steht auf dem Platz: Hütchen, Zielscheiben, Passtore, sich bewegende Ziele.
  - Was zählt: Zeit, Treffer, Puckverluste.
  - Wann ist sie geschafft.
  - Sterne für Bronze, Silber, Gold.
- **Ablauf:** Läuft auf dem vorhandenen `Match` ohne Gegner, wie das heutige Training. Bestwerte im Spielstand (`src/rpg/spielstand.js` oder eigener Schlüssel; mit `story` abstimmen).
- **Erste drei Übungen:**
  - Slalom mit Puck auf Zeit
  - Zielschießen auf vier Ecken
  - Pass durch zwei Tore
- Danach Kombinationen (Pass, Lauf, Direktschuss), Puckkontrolle bei Tempo und Reaktion.
- **Am echten Ort:** Auf dem Boni-Platz in der Welt; das Kind am Platz bietet neben „wer zuerst 3 Tore“ auch Übungen an.

**Abnahme:**
- Jede Übung hat einen Kopflos-Test: Eine Musterlösung erreicht Gold, Nichtstun erreicht nichts.
- Im Browser gespielt.

### 4 · Gefühl messbar machen (zuerst)
- **Zufall mit Seed:** `src/engine/rng.js`, eine Zufallsquelle mit Seed. `src/game` nutzt sie statt `Math.random`.
- **Kennzahlen-Tests** (`tests/hockey-gefuehl.test.mjs`):
  - Wenderadius je Tempo
  - Bremsweg
  - Antritt
  - Puckverlust je Wende
  - Schusstempo und Streuung
  - Treffer nach Entfernung
- **Labor:** `test.html?hockeylabor` mit Schiebereglern für die Werte von `SKATE` und `SHOT`, live, mit „Kopieren“ der Werte. Du oder ein Kind stellen ein, ich übernehme die Werte.
- **Balance auch auf dem Boni-Platz** (`tools/test/balance.mjs --boni`). Simulationstest mit aktuellem Korridor und Kommentar.

### 5 · KI und Schwierigkeit über Entscheidungen
- **Schwierigkeit:** wirkt auf Schusswahl (wartet auf bessere Lage), Passwahl (sieht den freien Mitspieler), Stellungsspiel (Abstand zum eigenen Tor) und Zielhilfe, nicht nur auf Tempo und Reaktion.
- **Mitspieler:** laufen sich für den Menschen frei und rufen nach dem Pass (Markierung).
- **Torwart:** Der eigene Torwart richtet sich nicht nach der Gegner-Schwierigkeit.
- **Fehler der Welt-Herausforderung beheben:**
  - eigene Verlängerung und Strafzeiten
  - ein Sieg im Penaltyschießen ist kein Tor
  - Abbrechen wird gespeichert

**Abnahme:** Simulation je Stufe mit Kennzahlen (Torschüsse, Passquote, Tore), Unterschiede zwischen den Stufen nachweisbar.

## Stufe H: der Körper (01.12., Wunsch des Besitzers)
Bisher war eine Spielerin ein Kreis mit Tempo und einer Richtung, in die Blick und Schläger zeigen. Die Richtung lief der Fahrt hinterher. Stufe H gibt ihr einen einfachen Körper, ohne neue Bilder:

| Teil | Was es im Spiel bewirkt | Wo |
|---|---|---|
| **Front halten:** Bremse halten nach dem Stopp (oder langsam) | Rückwärts und seitlich fahren mit Blick nach vorn (rückwärts 60 % des Tempos, seitlich 80 %). Schuss und Pass gehen weiter in Blickrichtung. | `skater.js` `front`, `skaten.js` `front`, `skatewerte.js` `rueckTempo`, `rueckAntritt` |
| **KI hält den Abstand** | Kommt ein Puckführender von weit aufs Tor, dreht der Verteidiger torseitig ein (auch aus dem Tempo) und fährt drei Meter vor ihm rückwärts mit, ohne zu stochern. Nah am Tor greift er an. | `ai.js` Verteidigung, `steer` mit `bremse` und `blick` |
| **Schräglage** | Der Körper legt sich nach dem Seitenzug der Kurve hinein (bis 0,6 rad, gedämpft). Im Bild ist das eine Scherung um die Rollen, zum Kurveninneren. | `skater.js` `lage`, `draw` |
| **Stockseite und Rückhand** | Jede Spielerin hat eine Stockseite (`look.schuss`, sonst meist links). Der Puck liegt auf der Vorhandseite. Ein Schuss quer über den Körper zur Rückhandseite ist schwächer (78 %) und streut mehr, ein Rückhandpass ist weicher. | `skater.js` `seite`, `match.js` `RUECKHAND`, `rueckhandWinkel` |
| **Standfestigkeit** | Wer steht, Front hält oder bremst, wird beim Körperkontakt weniger geschoben und seltener umgeworfen, der Checkende prallt ab. Wer zum Schuss ausholt, steht am schlechtesten. | `match.js` `standfestigkeit`, `contact` |

**Gemessen** (`tools/test/gefuehl.mjs`, `hockeygefuehl.js`): `rueckwaerts.tempo` und `rueckwaerts.blickGehalten`, dazu `seitenzug_g` je Kurve. Vor Stufe H drehte sich die Figur bei Bremse und Stick zurück um.

**Nicht in Stufe H:** eigene Bilder für Rückwärtsfahren, Rückhand, Übersetzen (eine Bestellung, wenn der Spieltest sie verlangt); die Welt-Figur (`spieler.js`) bleibt ohne Front.

## Danach (Phase 4–6, Umriss)
- **Fortschritt mit Sinn:**
  - Übungen schalten weitere Übungen und Orte frei.
  - Gold lässt das Hockeyherz pulsieren (Geschichte: Tauwetter, die Stadt taut).
  - Erlebnisse und Trikots des Nachmittags bleiben.
  - Keine Sammelliste ohne Bedeutung.
- **Rückmeldung:**
  - Schlägerschwung als eigene Animation.
  - Ton nach Schusswucht.
  - Toreffekte auf dem Boni-Platz in die 3D-Szene, zusammen mit `LEISTUNG.md`, Schritt 4.
- **Formate:** 5 gegen 5 in der Halle, 2 gegen 2 auf dem Platz, Torwarttraining.
- **Qualität:**
  - Browser-Test für eine Übung und das Spiel auf dem Boni-Platz.
  - Spieltest mit Kindern nach `SPIELTEST.md` nach jeder Phase.

## Reihenfolge und Arbeitsweise
1. **4 zuerst (S–M):** Messbarkeit, ohne das Spielgefühl zu ändern.
2. **Dann 1 (Skating):** ein Branch, Werte im Labor mit dir abgestimmt.
3. **Dann 2 (Puck und Schuss).**
4. **Dann 3 (Übungen):** Darin werden 1 und 2 spielbar geprüft.
5. **Dann 5 (KI).**

**Jede Stufe:**
- eigener `task/hockey-…`-Branch
- Tests grün, Balance gemessen
- im Browser gespielt (Halle und Boni-Platz)
- kurzer Spieltest durch dich
- erst dann zusammenführen

Eine Funktion ist erst fertig, wenn sie sich gut spielt.

**Dateibesitz:** `src/game/`, `src/world/`, `src/input/`, `src/scenes/`, `src/config.js` gehören dem Teilsystem Gameplay (`docs/agenten/FILE_OWNERSHIP.md`); `scenes/rink.js`, `main.js` und `config.js` sind gemeinsam genutzt (Verträge V1, V10, V11), Änderungen daran nur mit Ansage an die Leitung. Andere Teile (Welt, Geschichte, Oberfläche) nur mit Ansage.

## OpenCode und weitere Modelle
**Gut abgegrenzt für Pool C**, Sonnet oder ein kostenloses Modell, jeweils mit Tests als Abnahme und Kostendeckel:
- `Math.random` in `src/game` auf `rng.js` umstellen
- weitere Übungen nach dem ersten Muster
- Kennzahlen-Tests
- Torwart-Feinheiten
- Effekte

**Bei Claude bleiben:**
- Skating- und Puckmodell
- Architektur der Übungs-Engine
- Abstimmung der Werte
- Integration
- abschließende Prüfung

Was ein günstiges Modell abliefert, wird an Tests und am Spielen gemessen, nicht am Text. OpenCode ist noch nicht eingerichtet (`docs/AGENT_WORKFLOW.md`, Pool C).

## Offene Entscheidungen für dich
1. **Ziel für Tore je Spiel:** heute 4,6. Soll es wieder etwa 7,5 werden, oder ist ein ruhigeres Spiel gewollt?
2. **Bremse:** eine eigene Taste oder nur Stick gegen die Fahrtrichtung? Mein Vorschlag ist beides.
3. **Weiche Puckführung:** Darf der Puck bei Kindern auf der Stufe „Kinder“ überhaupt verloren gehen? Mein Vorschlag: kaum, auf „schwer“ deutlich.
4. **Bilder der Hockeyfiguren von hinten und von vorn** für die Kamera hinter der Figur: bestellen (SpriteCook, Vergleichsbogen), wenn Schritt 3 steht?

### Stufe H: der Schläger (01.12., Wunsch des Besitzers)
- **Biegen:** Nach einem Schlagschuss (über 30 % Ausholen) biegt sich der Schaft und federt gedämpft zurück (`Skater.biegung()`, gezeichnet mit `schaft()` in `skater.js`).
- **Brechen:** Ein Schlagschuss über 60 % Ausholen bricht ihn selten (`BRUCH.schuss` 3 % bei vollem Ausholen), ein Stockschlag-Foul in 10 % der Fälle; nicht auf Stufe Kinder. Der Schuss verpufft, zwei Stücke fliegen und bleiben 8 s liegen.
- **Neuen holen:** Ohne Schläger kein Puck, kein Stochern. Neuer Schläger an der Schlägerstelle der eigenen Seite (nahe Bande, eigene Hälfte, `schlaegerStelle`), 0,5 s dort. Die KI fährt selbst hin; für Menschen blinkt die Stelle, dazu eine Meldung. **Ob einer da ist:** `match.ersatz[side]` (null = immer; der Vorrat ist eine spätere Mechanik). Bei jeder Unterbrechung hat jeder wieder einen.
- Keine Regel aus `RULES.md` (die Regelwerke dort nennen den gebrochenen Schläger nicht); Spielmechanik nach Wunsch des Besitzers.
- **Balance nach dem Schläger (gegengeprüft 01.12.):** mit drei Seeds (1000, 2000, 3000) gegen Stand `994b7a9` Halle 6,83 → 6,50 Tore je Spiel, Boni 3,67 → 3,39. Der Unterschied liegt im Rauschen (Spanne je Seed 6,1–7,1 bzw. 2,6–4,1): Die Brüche verschieben die Zufallsfolge, an der Spielstärke ändern sie kaum etwas (`MESSUNGEN.md`).

## Stufe I: die KI nutzt die Züge (01.12., Wunsch des Besitzers)
Seit Stufe D können Menschen täuschen, lupfen, direkt schießen und den Schlagschuss aufziehen; die KI konnte nur Handgelenk- und Schlagschuss. Jetzt nutzt sie alle Züge, wie oft entscheidet die Stufe (`kniff` in `ai.js`: Kinder 0,15, leicht 0,4, normal 0,7, schwer 1).

| Zug | Wann | Wo |
|---|---|---|
| **Täuschen** | Ein Gegner vor dem Puckführer greift mit dem Schläger nach dem Puck (Kelle näher als 1,2 m): einmal je Gegner, mit 35 % × `kniff` | `ai.js` `carrierThink`, `match.js` `deke()` (dieselbe Täuschung wie mit I) |
| **Lupfpass** | Die Passbahn ist zu, aber nur in der Mitte (der Gegner steht mehr als 2,2 m vom Passgeber und 1,8 m vom Empfänger weg), 5–18 m, Empfänger frei. Bei jeder zweiten Entscheidung × `kniff` erlaubt. | `ai.js` `passTarget(…, lupfen)` |
| **Querpass und Direktschuss** | Steht der eigene Schuss schlecht (weit oder Gegner in der Bahn) und ein Mitspieler frei vor dem Tor, kommt der Pass quer. Der Empfänger schießt ihn direkt, wenn das Tor nicht hinter ihm liegt und die Bahn frei ist (nah 80 % × `kniff`, weiter 50 %). Auch auf Pässe des Menschen an KI-Mitspieler. | `ai.js` `direkt`, `match.js` `oneTimer(s, reich)`, `puck.passNr` |
| **Schlagschuss von der Spitze** | Aus 16–21 m (Halle; auf dem Boni im Maß des Platzes), niemand näher als 3,5 m, Bahn frei: weit ausgeholt (75–100 %), selten (10 % × `kniff` je Entscheidung). Kann den Schläger brechen wie bei Menschen. | `ai.js` `carrierThink` |

**Gemessen** (drei Seeds, `MESSUNGEN.md`): Halle 6,50 → 6,56 Tore je Spiel (gleich), Boni 3,39 → 4,39 (der Platz war torarm). Je 40 min KI-Spiel in der Halle auf schwer etwa 230 Täuschungen, 55 Lupfer, 30 Direktschüsse (8 Tore daraus), 17 Schüsse von weiter als 16 m (vorher 12); auf Kinder kaum welche. Test: `tests/hockey-ki-zuege.test.mjs`.

**Nicht in Stufe I:** Rückhand vermeiden (die KI zielt wie bisher, ein Rückhandschuss ergibt sich zufällig), Rückwärtsfahren im Angriff, Abschirmen des Pucks.
