# Hockey: Bestandsaufnahme (Phase 1)

**Stand:** 30.11.2026, `work/max-development` `d66595a`. Nur gelesen und gemessen, am Spiel nichts geändert.

**Grundlage:** der Code mit Fundstellen (`Datei:Zeile`), dazu `docs/BALANCE_ANALYSE.md`. Erfunden ist nichts; was nicht im Code steht, steht unter „fehlt“.

**Zeichen:**

| Zeichen | Bedeutung |
|---|---|
| ✅ | funktioniert |
| 🟡 | teilweise |
| ⬜ | Platzhalter |
| ❌ | fehlt |
| ⚠️ | technisches Problem |

**Spielorte:**
- **Halle** (`index.html`): 60 × 30 m.
- **Boni-Platz** (`welt.html`, `test.html`): 25,2 × 18 m, `BONI_3D`. Werte je Ort in `src/config.js`.

---

## 1. Kern: Schleife, Skating, Puck, Schuss

### Schleife
- ✅ **Fester Schritt:** 1/60 s mit Akkumulator, höchstens 10 Schritte je Bild (`src/main.js:122-140`, `config.js:72`).
- **Reihenfolge je Schritt** (`src/game/match.js:159-237`):
  1. Schiedsrichter
  2. Bully
  3. Menschen (bewegen, handeln)
  4. KI
  5. Körperkontakt
  6. Torhüter
  7. Stockchecks
  8. Puck
- ⚠️ **Lange Bilder:** Bei Bildern über etwa 166 ms geht Spielzeit verloren (`main.js:138`). Das ist selten und auf schwachen Geräten spürbar.
- ✅ **Zeitlupe nach Toren:** `dt × 0,35` (`src/scenes/rink.js:168`).

### Skating (`src/world/skater.js:112-210`, Werte `src/config.js:55-65`)

**Modell:** Die Beschleunigung wirkt in Stickrichtung (`vel += move·accel·dt`). Der Anteil der Geschwindigkeit quer zur Stickrichtung klingt mit `exp(−grip·dt)` ab (`:153-155`). Die Blickrichtung (Kelle) dreht mit 9 rad/s, mit Puck mit 7 rad/s (`:15-16, :156`).

| Wert | Halle | Boni |
|---|---|---|
| Beschleunigung (m/s²) | 15 | 13 |
| Höchsttempo (m/s) | 7,5 | 5,7 |
| Sprint (m/s) | 9,5 | 7,2 |
| Gleiten mit Eingabe (1/s) | 0,5 | 0,7 |
| Ausrollen ohne Eingabe (1/s) | 3,2 | 4,4 |
| Seitenhaftung `grip` (1/s) | 4,5 | 7,5 |

- ✅ **Schwung:** Trägheit und leichtes Driften sind vorhanden. Über dem Höchsttempo wird mit 12 m/s² abgebremst statt hart gekappt (`:168-172`).
- ✅ **Tempo wird gesenkt** durch Puck (× 0,92), Schuss aufladen (× 0,8) und Ermüdung (bis −15 %) (`:129-135`).
- ✅ **Ausdauer:** reicht für etwa 3,5 s Sprint (`:136`). Ermüdung baut sich auf und erholt sich auf der Bank und in Pausen (`:187`, `match.js:197-198`).
- ✅ **Ausrutschen:** Auf glattem Belag kann eine harte Wende bei Tempo zu Fall bringen (`:147-151`). Der Untergrund wirkt auf Haftung, Antritt, Tempo, Gleiten und Bremsen (`src/game/surface.js`), aber nur in der 3D-Welt.
- 🟡 **Bremsen:** nur durch Loslassen des Sticks (`brakeDrag`). Es gibt keine Bremstaste und keinen Hockey-Stopp als Mechanik. „Stopp“ ist nur eine Pose mit Spritzer, wenn der Stick gegen die Fahrtrichtung zeigt (`:194-199, :451`).
- 🟡 **Übersetzen:** nur als Animation (`crossT`). Es bringt keinen Schwung in der Kurve.
- ❌ **Kurvenradius nach Tempo:** Der Wenderadius hängt nicht vom Tempo ab. Es gibt keine Kantenlage und kein Carving.
- ❌ **Rückwärtsfahren:** keine eigene Mechanik. Die Figur dreht sich zur Stickrichtung.
- ⚠️ **Zweites Fahrmodell in der Welt:** Durch das Viertel und die Stadt fährt die Figur mit `schritt` (`src/welt/spieler.js:129-147`, genutzt von `src/drei/welt3.js:30`): `ab += Richtung · TEMPO · gas · dt` mit festen 5,5 m/s. Das ist konstantes Tempo ohne Trägheit, Gleiten oder Bremsen, eher Gehen mit Rollschuh-Bildern. Wer durch Hannover fährt, übt nicht das Skaten des Spiels.

### Eingabe (`src/input/`)
- ✅ **Geräte:**
  - zwei Tastaturbelegungen
  - Gamepads (Standard, roh, 8BitDo-Profil)
  - Touch mit schwebendem Stick (`actions.js:20-37`, `pads.js:57-74`, `touch.js`)
  - frei belegbar
- ⚠️ **Totzone:** 0,22 je Achse, also quadratisch statt rund (`manager.js:18, 61-64`). Diagonalen werden zur Achse gezogen.
- ❌ **Glättung und Puffer:** Es gibt keine Glättung und keinen Eingabepuffer. Kurze Tastendrücke zählen für einen Schritt (`keyboard.js:22`).
- ✅ **Richtung bildschirmbezogen:** Auf dem Boni-Platz passt das, weil die Kamera fest ist.
- ⚠️ **Leertaste:** zugleich Sprint und „Bestätigen“ im Menü.

### Puck (`src/game/puck.js:6-29`, `match.js:573-786`)

**Werte:**

| Wert | Puck | Ball |
|---|---|---|
| Luftwiderstand (1/s) | 0,22 | 0,14 |
| Reibung (m/s²) | 0,55 | 0,32 |
| Bande | 0,6 | 0,68 |

- ✅ **Höhe und Flug:** Höhe mit Schwerkraft, Aufsetzen, Landen auf dem Tornetz. Wind wirkt nur in der Welt.
- ✅ **Unterschritte:** gegen Durchtunneln (`match.js:621`).
- ✅ **Abprallen** an Körpern (bewegtes Hindernis), Pfosten, Netz und Bande.
- 🟡 **Puckführung:** Der getragene Puck wird jedes Bild an die Kelle gesetzt (0,72 m vor der Figur, kleines Dribbel-Wackeln; `match.js:609-613`, `skater.js:234-245`).
  - Er geht nur verloren durch Stockcheck, Körperkontakt, Ausrutschen oder Tor.
  - Harte Wenden, hohes Tempo oder die Bande lösen ihn nie.
  - Puckkontrolle ist damit keine Fertigkeit.
- ❌ **Täuschung, Puck abschirmen, Ablenkung am Schläger:** keine davon.
- ✅ **Toter Puck:** nach 5 s Stillstand ein Pfiff (`referee.js:125-135`).

### Schuss und Pass (`match.js:402-528`)
- 🟡 **Schuss:** Es gibt eine einzige Schussart: Taste halten lädt bis 0,9 s, Loslassen schießt (`:402-406`).
  - Tempo 13 bis 32 m/s (auf dem Boni-Platz × 0,8), Höhe nach Ladung mit Zufall, dazu 0,3 × eigenes Tempo.
  - **Zielhilfe:** Liegt die Blickrichtung bis 0,55 rad neben dem Tor, wird auf den Punkt in der Torlinie gezielt (`:434-440`). Dazu zufällige Streuung.
  - ❌ Kein Unterschied zwischen Handgelenk- und Schlagschuss, kein Zielen auf Ecken.
- ✅ **Direktschuss:** loser Puck an der Kelle, schießen, sofort mit Ladung 0,65 (`:458-467`).
- 🟡 **Pass:** Der Mitspieler in Blickrichtung wird automatisch gewählt und in den Lauf angespielt (`:469-500`).
  - ❌ Nur am Boden, kein Lupfer. Ohne Ziel geht er in Blickrichtung.
- ✅ **Stockcheck:** Reichweite, Abkühlung, Schutz nach Annahme 0,45 s, Fouls mit Zufall (`:502-528`).
- ✅ **Körperkontakt:** Stoß, Puckverlust, Hinfallen nach Wucht; Fouls nur für Menschen (`:242-284`).
- ✅ **Spielerwechsel:** automatisch beim Pass und zum Puck, auch von Hand (`:389-400, 530-539`).

### Torerkennung (`match.js:735-786`)
- ✅ **Prüfung:** ein Kastentest je Unterschritt hinter der Torlinie, mit dem Merker „kam von vorn“. Er läuft auch für den getragenen Puck: Hineinfahren zählt als Tor.
- ⚠️ **Kein Linientest:** Es ist kein Linien-Kreuzungstest. Bei den Unterschritten ist das unkritisch.
- ⚠️ **Zufall ohne Seed:** Streuung, Abpraller, Fouls, Ausrutschen und Torwart nutzen `Math.random` ohne Seed. Die Tests ersetzen ihn global (`tests/helpers/headless.mjs`).

---

## 2. Spiel: KI, Torwart, Regeln, Modi, Fortschritt

### KI (`src/game/ai.js`)
- ✅ **Drei Lagen je Team:** loser Puck, Angriff, Abwehr (`:130-242`).
  - Wer dem Puck am nächsten ist, jagt ihn.
  - Feste Plätze im Angriff (Rückkehr, hoher Slot, zwei Verteidiger) und im Aufbau.
  - In der Abwehr: Druck auf den Puckführer, Slot sichern, Gegner decken.
- ✅ **Puckführer** (`:305-384`):
  - Schuss nur innerhalb von etwa 16 m vor dem Tor, nach Zufall (30 / 18 / 8 % je Entfernung, geviertelt bei verstellter Bahn); zielt auf die torwartferne Ecke.
  - Pass bei Druck oder besserer Lage, mit Bewertung freier Bahnen.
  - Umfährt Gegner. Steckt er 2 s fest, spielt er den Puck an die Bande.
- ✅ **Steuerung:** Abstand zu Mitspielern, Sprint auf langen Wegen (`:258-293`).
- 🟡 **Schwierigkeit** (`:18-23`): Vier Stufen ändern Tempoanteil, Reaktionszeit, Stockcheck-Chance, Schussfehler, Pass unter Druck und Vorausschau.
  - Die Schusswahl und die Spielidee ändern sich nicht.
  - Mit einem Menschen im Team spielt die KI immer „normal“ (`:70-74`). Im Zweierspiel wirkt die Stufe deshalb gar nicht.
- ❌ **Nicht vorhanden:** Direktschüsse der KI, gezielte Checks, gezieltes Freilaufen für den Menschen, Torwart vom Eis.

### Torwart (`src/game/goalie.js`)
- ✅ **Stellung:** Bogen 0,85 m vor dem Tor nach dem Puckwinkel (`:58-61`).
- ✅ **Paraden:** Reaktionspause, dann Hechten zum Kreuzungspunkt mit Zufallsfehler (`:67-91`). Posen nach Höhe und Seite.
- ✅ **Festhalten und Abprallen:** Langsame Pucks werden festgehalten, danach Abspiel; sonst Abpraller (`match.js:585-605, 692-697`).
- ⚠️ **Schwierigkeit für beide Torhüter:** Sie gilt auch für den eigenen Torwart (`match.js:59`). Auf „leicht“ hält der eigene Torwart also schlechter.

### Regeln und Zustände
- ✅ **Regelwerke:** World Skate, USARS, ISHD, ohne Icing und Abseits (`src/game/rules.js:5`).
- ✅ **Spielzustände:** Bully mit Reaktionswettstreit, Drittel mit Seitenwechsel, Verlängerung (World Skate 3 gegen 3), Penaltyschießen.
- ✅ **Strafen:** verzögerte Strafe, Penalty, Überzahl, Auszeiten, toter Puck (`src/game/referee.js`).
- ✅ **Teams:** 4 gegen 4 in der Halle, 3 gegen 3 auf dem Boni-Platz, je 2 Reihen. Linienwechsel nur beim Bully nach Ermüdung (`match.js:346-376`, `scenes/rink.js:28-35`).

### Modi

| Modus | Einstieg | Zustand |
|---|---|---|
| 1 Spieler gegen KI | `LOS GEHTS` (`scenes/mainMenu.js:55`) | ✅ |
| 2 Spieler (gegeneinander oder zusammen, geteilter Bildschirm) | `scenes/twoPlayer.js` | ✅ |
| Turnier: 4 Teams, Runde und Finale; andere Spiele simuliert | MEHR → TURNIER | ✅ |
| Training | MEHR → TRAINING | ⬜ Sandkasten: du, ein Mitspieler, zwei Torhüter, keine Gegner, keine Uhr, kein Ziel, kein Ende (`rink.js:30`) |
| Herausforderung in der Welt: „Wer zuerst 3 Tore schießt“ (Kind am Platz) | `src/welt/nachmittag.js:240`, `src/drei/spiel3.js` | 🟡, siehe unten |
| Übungen, Skill-Challenges, Parcours, Zielschießen, Zeitnahme | – | ❌ |

**Herausforderung in der Welt:**
- ⚠️ **Teilweise überschriebene Regeln:** Die Regeln (180 s, 3 Tore) werden nach dem Menü-Regelwerk eingesetzt. Verlängerung und Strafzeiten kommen deshalb aus dem Menü (`rink.js:41`, `rules.js:93-94`).
- ⚠️ **Penaltyschießen:** Ein Sieg dort zählt als drittes Tor (`referee.js:389`).
- ⚠️ **Abbrechen:** Über „Spiel beenden“ wird nichts gespeichert (`scenes/pause.js:45`).

### Fortschritt und Motivation
- ✅ **Nachmittag** (`nachmittag.js:34-83`): 8 Erlebnisse und 7 Trikots, gespeichert (`inline-hockey:nachmittag`).
- 🟡 **Statistik nur je Spiel:** drei Sterne, Statistik und Wiederholung gibt es, gespeichert wird nichts. Das Turnier speichert nur das laufende.
- ❌ **Nicht vorhanden:** Bestwerte, Medaillen, freischaltbare Übungen, Fähigkeiten, Ausrüstung.
- ❌ **Geschichte und Hockey:** In `src/drei/geschichte3.js` und den Aufträgen gibt es keine Verbindung zwischen der Geschichte und den Hockeyspielen.

---

## 3. Darstellung, Rückmeldung, Ton

- ✅ **Kamera:**
  - **Halle:** 2,5D, folgt der eigenen Figur mit Vorschau und Zug zum Puck, Zoom 1,35, Pfeil zum Puck am Rand (`scenes/rink.js:128-134, 420-438`).
  - **Boni-Platz:** feste Kamera aus 20° Bildwinkel, der Zaun füllt die Breite (`src/drei/spiel3.js:8-25, 71-80`).
- 🟡 **Animation:** gebackene Posen.
  - Code-Figuren: 22 Posen plus 8 Schritt- und 8 Sprintbilder, Torhüter 8 (`world/figures.js:503-531, 698-707`).
  - Bibliotheksfiguren: 24 und 8 Bilder (`world/pixelfiguren.js`).
  - ❌ Kein Schlägerschwung: Ausholen und Abschluss sind je ein Bild.
- ✅ **Rückmeldung** (`scenes/rink.js:214-320`):
  - Schuss-Ton nach Ladung, Pfosten mit „Ooh“ und Wackeln.
  - Parade mit „GEHALTEN!“.
  - Tor: Horn, Jubel, Zeitlupe, Konfetti, Torlampe, La-Ola, Bonny, Hymne.
  - Wiederholung mit Fernsehlook (`game/replay.js`), Vibration am Controller.
  - Ladebalken und Ausdauer über der Figur (`skater.js:510-525`).
  - Funken, Spritzer, Puck-Schweif.
- ⚠️ **Boni-Platz:**
  - Das Wackeln bewegt nur die 2D-Ebene, der 3D-Platz bleibt stehen (`scenes/rink.js:515-516`).
  - Das Konfetti über den Rängen liegt in Hallen-Pixeln (`:296-300`).
- ✅ **Ton:** alles synthetisch (`engine/audio.js`). In der Welt antworten Musik und Menge auf Schuss, Pass, Pfosten, Parade und Tor (`drei/musik3.js:32-35`). Der Kommentar „Thorsten“ ist aus (nur `?kommentar=1`).
- ✅ **Anzeige:** Spielstand, Zeit, Drittel, Strafen, Hinweiszeile, Endbanner mit Statistik und drei Sternen (`scenes/rink.js:586-645, 376-460`).

---

## 4. Technik und Prüfung

- 🟡 **Logik und Bild:** nicht sauber getrennt.
  - `Match` importiert `world/Skater`, der Bilder backt, und `projection.js`. Kopflos geht es nur mit Attrappen (`tests/helpers/headless.mjs`, `tools/test/balance.mjs:23-33`).
  - Die Szene mit den Effekten (`scenes/rink.js`) läuft nie kopflos.
- ✅ **Leistung:** Figuren werden vorab gebacken, eine je Bild fertig (`scenes/rink.js:61-75, 194-202`). Das Spiel als Teil der 3D-Szene ist offen (`docs/LEISTUNG.md`, Schritt 4).
- **Tests:**
  - ✅ Simulation: 36 KI-Spiele mit Seed, Korridor 4–12 Tore und 25–60 Schüsse, alles endlich, kein ewig ruhender Puck (`tests/simulation.test.mjs`).
  - ✅ Toter Puck, Spielkamera in 3D, Spielmenü, Wetter für Pass und Torwart.
  - ✅ Browser-Test der Halle bis zum Abpfiff (`tests/e2e/index.spec.mjs`).
  - ❌ Nicht geprüft: Gefühl, Eingabe-Verzögerung, Effekte, Ton, Wiederholung, kleine Bildschirme im Spiel.
- ⚠️ **Balance** (`docs/BALANCE_ANALYSE.md`):
  - Gemessen sind 4,6 statt der angestrebten 7,5 Tore je Spiel, Ursache ist `grip`.
  - Schüsse aus über 10 m sind fast nutzlos.
  - Der Boni-Platz wurde nie vermessen.
  - Kommentar und Korridor des Simulationstests sind veraltet.
- ⚠️ **Kleinigkeiten:**
  - `void boar;` ohne Wirkung (`scenes/rink.js:248`).
  - Doppelter Kommentar in `rules.js:70-71`.

---

## 5. Das Hockeygefühl: Einschätzung

**Ehrlich vorweg:** Ich kann nicht selbst mit einem Gamepad spielen. Die folgenden Punkte sind aus dem Bewegungsmodell abgeleitete **Hypothesen**. Bestätigen oder verwerfen muss sie ein Spieltest (`docs/SPIELTEST.md`) und, nach Schritt 4 des Plans, die Messung im Labor.

| Was | Einschätzung | Warum (Modell) |
|---|---|---|
| Reaktion | gut | fester Takt, keine Glättung, kurzer Antritt (0 auf 7,5 m/s in gut 0,6 s) |
| Präzision | mittel | quadratische Totzone zieht Diagonalen; Touch-Stick nur 24 px |
| Trägheit, Schwung | vorhanden, aber „figurenhaft“ | die Beschleunigung zeigt immer genau dorthin, wohin der Stick zeigt; Seitenhaftung wie Reifen, nicht wie Kanten |
| Kurven | gleich eng bei jedem Tempo | kein Radius nach Tempo, kein Übersetzen mit Schwung, keine Kurvenlage |
| Bremsen | träge | nur Ausrollen (Tempo halbiert in etwa 0,2 s in der Halle), keine aktive Bremse mit Spritzer |
| Puckkontrolle, Dribbeln | keine Fertigkeit | der Puck klebt; Wackeln ist nur Optik |
| Schussgefühl | mittel | gute Rückmeldung (Ladebalken, Ton, Effekte), aber nur eine Schussart, Zielhilfe immer an, aus der Ferne wirkungslos |
| Passen | einfach, aber eintönig | automatisches Ziel, immer am Boden |
| Tor-Rückmeldung | sehr gut | Zeitlupe, Horn, Konfetti, Wiederholung, Menge, Musik |
| Lesbarkeit | gut in der Halle; auf dem Boni-Platz offen | feste Kamera, kleine Figuren auf dem Handy: nicht gemessen |

**Fazit:** Das Spiel ist als Partie vollständig und als Fest gut inszeniert. Die Grundlage, das Fahren und der Umgang mit dem Puck, ist noch eine Spielfigur-Steuerung und kein Skaten. Dazu gibt es außerhalb echter Spiele nichts zu üben oder zu meistern.
