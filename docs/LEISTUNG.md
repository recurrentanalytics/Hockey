# Leistung: der Plan für feste 60 fps

Statt vieler kleiner Korrekturen ein Umbau in fünf Schritten. Ziel: auf dem Telefon (Mali-G610) feste 60 fps,
1%-Low ≥ 40, 99 % der Bilder ≤ 25 ms, keine Hänger über 100 ms. Alles in der Three.js-Probe (`welt-three.html`),
bevor `welt.html` umgestellt wird (Schritt 8 in `UMZUG-THREE.md`).

| Schritt | Was | Stand |
|---|---|---|
| 1 | **Vorbacken:** Teures, das nur an Dateien im Repository hängt, einmal vorab rechnen und als Datei liefern | erledigt (Stand 117) |
| 2 | **Ein Planer** für alle Hintergrundarbeit: festes Budget je Bild (etwa 2 ms), Schweres in Workern | begonnen (Stand 118) |
| 3 | **Leistungsprüfung in CI:** eigene JavaScript-Zeit mit Grenzen, ein Rückschritt lässt CI scheitern | erledigt (Stand 119) |
| 4 | **Spiel in der 3D-Szene** statt als 2D-Leinwand darüber | offen |
| 5 | **Zeichnen in eigenem Thread** (OffscreenCanvas im Worker) | offen |

## Schritt 1: Vorbacken

- `src/welt/gebacken.js`: was gebacken wird (`EINGABEN`: die Dateien, von denen es abhängt), Packen und Laden.
- `node tools/backen/backen.mjs --seite http://localhost:8160/welt-three.html` öffnet die Probe mit `?backen` in Chrome
  ohne Fenster. Die Probe rechnet wie immer und gibt die Ergebnisse heraus. Gebacken wird also mit genau dem Code der
  Seite. Der Server muss Anfragen nebeneinander bedienen (`python3 -m http.server`), nicht `serve.py`.
- `assets/welt/gebacken/gebacken.json` zählt die Dateien auf, jede mit dem Fingerabdruck ihrer Eingaben.
  `tests/gebacken.test.mjs` schlägt fehl, wenn eine Eingabe sich geändert hat: dann neu backen.
- Fehlt eine Datei (oder kann der Browser kein gzip auspacken), rechnet die Seite wie bisher selbst.

| Gebacken | Datei | vorher beim Start (Mac, CPU ÷3) |
|---|---|---|
| Pixelboden um den Platz | `pixelboden.png`, 82 KB | eine Aufgabe von 759 ms |
| Häuser: Netze und Fassaden-Atlas | `haeuser.bin.gz`, 3,0 MB (39 MB entpackt) | 419 ms Netze, 2 × 82 ms Atlas |
| Umrisse der Häuser | `hausliste.json` | 110 ms (`viertel`) |
| Bäume | `baeume.json` | Teil der Bodenaufgaben |
| Kleinteile des Bodens | `kleinteile.json` | 2 × 150 ms |
| Netz der Passanten | `gehwege.json` | 142 ms |
| Autos: Formen und Atlas | `autos.json`, `autos.png` | 93 ms |

Die Daten-Dateien (`.json`) liefert GitHub Pages gepackt aus. In `welt3.js` holt `ofen(name, rechne)` eines oder
rechnet es selbst. `?gebacken=0` rechnet zum Vergleich alles selbst.

Außerdem (Stand 117): die Fenstergröße wird gemerkt statt in jedem Bild gelesen (`aspekt` lag bei 77 ms eigener Zeit),
und Punkte prüfen Fahrbahnen erst gegen deren Kasten (`imRing`, 57 ms).

**Startprofil** (`profil.mjs --szenario start --drossel 3`, Mac):

| | Stand 114 | Stand 117 |
|---|---|---|
| lange Aufgaben (> 50 ms) | 11 | 3 |
| davon über 100 ms | 6 | 1 |
| längste | 759 ms | 170 ms (Texturen hochladen) |

Was bleibt, ist das Hochladen der Texturen vor dem Flug: das verteilt Schritt 2 auf mehrere Bilder.

## Schritt 2: ein Planer

`src/welt/planer.js` (Tests: `tests/planer.test.mjs`). Jedes Bild hat ein Budget, Standard 2 ms (`?planbudget=ms` zum
Ausprobieren). Ein Takt fragt `darf()` und misst mit `miss(name, fn)`; ein Auftrag über viele Bilder ist ein Generator
(`auftrag(name, it)`), jedes `yield` eine Pause. Ein Schritt läuft immer zu Ende, mindestens einer je Bild.
Im Messbericht steht unter `nebenher` je Name: Schritte, Millisekunden gesamt, längster Schritt.

Schon über den Planer (Stand 118):
- **Bodenkacheln malen** (`boden3.js`): höchstens zwei je Bild wie bisher, aber nur, solange das Budget reicht.
- **Vor dem Flug:** Texturen einzeln hochladen, in Scheiben von 12 ms unter dem Ladebild. (Stand 118 übersetzte
  die Shader mit `compileAsync`; das warf in Three.js 0.170 in der eigenen Warteschleife, der Anflug blieb schwarz.
  Seit Stand 119 wieder `compile`.)
- Die Kachelgröße liest `boden3.js` aus dem Zeichenpuffer statt aus `innerWidth`.

Noch nicht über den Planer: was das Wetter nach sich zieht (Schatten, Verkehr, Passanten, Bäume neu einkleiden).
Diese laufen noch in einem Stück; der Messbericht zeigt sie unter `arbeiten`.

**Profile** (`profil.mjs --drossel 3`, Mac; ohne den Eintrag bei 0,0 s, der vom Start der Aufzeichnung kommt):

| Szene | lange Aufgaben vorher | Stand 118 |
|---|---|---|
| start | 11, längste 759 ms | 2, längste 82 ms (eine große Textur, nicht teilbar) |
| flug | 2 (bis 56 ms, Kachel malen) | 0 |
| fahren, iso | 0 | 0 |

Auf dem Telefon noch nicht gemessen.

## Schritt 3: Leistungsprüfung in CI

`tests/e2e/leistung.spec.mjs` läuft mit den Browser-Tests in CI (Playwright, Chromium mit Software-Grafik).
Bildraten sagen dort nichts; geprüft wird unser eigenes JavaScript:

| Prüfung | Stand 119 (Mac) | Grenze |
|---|---|---|
| Start: eigene Zeit aller Funktionen aus `src/` (CPU-Profil) | ~240 ms | 41 × Probeaufgabe (~450 ms auf dem Mac) |
| Fahren: je Bild alle Teile außer Zeichnen, Mittel | 0,4 ms | 0,5 × Probeaufgabe (seit Stand 120; CI 4,6 ms) |
| Fahren: längster Teil eines Bildes | 3 ms | 120 ms |
| Anflug läuft an, Texturen über den Planer | 113 Schritte | mehr als 10 |

Die Grenze des Starts wird geeicht: Die Seite rechnet vorher eine feste Probeaufgabe (auf dem Mac 11 ms), die
Grenze gilt in deren Vielfachen. Gegenprobe: Ohne Gebackenes (`?gebacken=0`) braucht der Start 676 ms und fällt durch.
Den schwarzen Anflug von Stand 118 (`compileAsync`) hätte die Prüfung nicht gefunden: In der Software-Grafik trat er nicht auf.

## Bibliotheken aus dem eigenen Repository (Stand 119)

Three.js 0.170.0 und 3DTilesRendererJS 0.5.4 kamen von einem CDN (jsDelivr). Ohne Netz zum CDN startete die Probe gar
nicht (`main` lief nie an; so auch der gelegentliche Ladehänger in `profil.mjs`), und im Zug lud sie lange. Jetzt liegen
genau die gebrauchten Dateien unter `vendor/` (byte-gleich mit dem CDN, Lizenzen daneben: MIT, Apache-2.0, Draco
Apache-2.0). Die Import-Map in `welt-three.html` zeigt dorthin, der Draco-Decoder auch.

## Telefon, Stand 119 (Anflug mit Video, 60 Hz)

55 fps, p99 50 ms, 1%-Low 8,8, 7 Hänger: kaum anders als Stand 114 (54,6 fps, p99 58, 1%-Low 8,4, 6 Hänger).
Die Gewinne beim Start kommen auf dem Telefon im Anflug nicht an. Die Hänger:
- 430 und 235 ms beim Laden, noch unter dem Ladebild (8,2 und 9,0 s). Woran genau, sagt die Messung nicht:
  seit Stand 120 trägt jede lange Aufgabe beim Laden den Ladeschritt (`laden:shader`, `laden:hochladen` …).
  Das längste einzelne Hochladen einer Textur war 178 ms.
- 261 ms beim Start des Videos (17 000 km): Shader des Videobilds und das erste ganze Bild kamen erst da.
  Seit Stand 120 werden beide unter dem Ladebild vorbereitet.
- 146 ms bei der Landung (726 m), Zeichnen bis 134 ms: das erste Bild des Viertels. Seit Stand 120 wird vor dem
  Flug einmal alles gezeichnet, auch was außerhalb des Bildes liegt (so ist jede Geometrie schon auf der Grafikkarte),
  und jede Bodenkachel geht gleich nach dem Malen hoch, im Schritt des Planers.
Stand 120 auf dem Telefon: noch nicht gemessen.

## Telefon, Stand 120

Anflug: 3 Hänger (vorher 5), 1%-Low 10,8 (vorher 8,8). Die Landung ist ohne Hänger (64 ms bei 896 m), beim Laden
bleibt eine Textur mit 187 ms (`laden:hochladen`, unter dem Ladebild). Der Start des Videos wurde größer: 439 ms.
Unser eigener Code war es nicht (Teile des Bildes höchstens 42 ms, `jsMax` 60): Die Zeit steckt im Browser.
Vermutung: der Videodecoder fährt erst beim ersten `play()` hoch. Stand 121 wärmt das Video darum unter dem Ladebild
an (kurz abspielen, anhalten, zurück an den Anfang; höchstens 2 s). `?videokalt` lässt das weg, zum Vergleich.
Stand 121 auf dem Telefon: noch nicht gemessen.

## Telefon, Stand 121: Anwärmen des Videos, Vergleich

| | angewärmt | `?videokalt` |
|---|---|---|
| Start des Videos | 131 ms | 387 ms |
| Anwärmen selbst | 206 ms, unter dem Ladebild | – |
| Hänger im Flug selbst (ab Videostart) | 1 (der Videostart) | 2 (Videostart, Landung 162 ms) |

Die Vermutung trägt: Der Decoder fährt beim ersten Abspielen hoch. Angewärmt bleibt das. Viele Hänger im Abschnitt
„anflug" lagen noch unter dem Ladebild (`laden:haeuser`, bis 1185 ms). Seit Stand 122 hat das Laden einen eigenen
Abschnitt „laden" im Messbericht, und weitere Ladeschritte (`schatten`, `nachmittag`, `erde`) zeigen, wo es hängt.
