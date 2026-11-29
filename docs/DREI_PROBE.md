# Probe: der Boni mit Three.js (Stand 85)

**Frage:** Läuft die Welt flüssig, wenn statt CesiumJS eine schlanke Spiele-Grafik zeichnet? CesiumJS ist ein Geo-Viewer für den ganzen Planeten:
- Globus mit Kacheln
- Mischung mehrerer Luftbild-Schichten
- Doppelpräzision
- Entity-System
- Schatten in mehreren Durchgängen

Wir brauchen ein Viertel von etwa 1 km.

**Öffnen:** `welt-three.html` (mit `?fps` die Leistungsanzeige). Weitere Schalter:

| Schalter | Wirkung |
|---|---|
| `?sicht=iso` | Start in der Iso-Ansicht |
| `?szene=volksfest` | volle Szene |
| `?aufl=0.5` | halbe Auflösung mit harten Pixeln |
| `?google=0` | ohne Google-3D-Kacheln (sonst an, wenn ein Cesium-Token auf dem Gerät liegt) |
| `?kachelfehler=30` | gröbere Google-Kacheln (Fehler in Bildpunkten, Standard 20) |
| `?kachelboden=98.5` | Höhe des Google-Bodens am Platz über dem Ellipsoid (Standard 97,9 m) |

**Steuerung:**
- **Tastatur:** Pfeiltasten oder WASD fahren, V wechselt Fahren und Iso, in Iso drehen Q und E, + und − zoomen.
- **Touch:** Steuerkreuz links unten.

## Was drin ist, aus denselben Daten wie die Welt
- **Boden:** das eigene Luftbild (`assets/welt/boni_umgebung.jpg`), als eine Fläche im UTM-Gitter.
- **Häuser:** dieselben Netze und Bausätze (`src/bau/haus.js`), derselbe Fassaden-Shader (`HAUS_FS`) und Fassaden-Atlas (`maleBlatt`) aus `src/welt/haeuser.js`. Ein Zeichenaufruf für alle Häuser, einer für das Relief (`src/drei/haeuser3.js`).
- **Platz:** das Modell `assets/intro/boni_platz.glb`, so ausgerichtet wie in der Welt.
- **Bäume und Leute:** gebündelte Sprites, ein Zeichenaufruf je Bildart. Das Daumenkino läuft im Shader, der Prozessor rechnet je Bild nichts dafür (`src/drei/figuren3.js`).
- **Spielfigur:** mit der Physik der Welt (`schritt`, `src/welt/hindernisse.js`), Steuerung in Bildschirmrichtung (`amBoden`), Steuerkreuz mit Glättung (`glaette`).
- **Kameras:** Fahren hinter der Figur, Iso orthografisch (`src/welt/iso.js`).

## Gemessen (Entwicklungsumgebung, Software-Grafik ohne Grafikkarte)

| | Laden bis zum Bild | Bildzeit (Median) | Zeichenaufrufe je Bild |
|---|---|---|---|
| Three.js-Probe | etwa 0,8 s | etwa 170–200 ms | 25 |
| CesiumJS-Welt (Messfahrt Stand 83/84) | etwa 10 s | etwa 800–1500 ms | viele hundert |

**Einordnung:** In derselben Umgebung zeichnet die Probe also vier- bis siebenmal schneller und ist zehnmal schneller da. Echte Gerätewerte fehlen noch; die Software-Grafik sagt nur das Verhältnis.

## Was fehlt (bewusst, für die Probe)
Es fehlen:
- Wolkenschatten, Schatten der Leute, Scheinwerfer
- Passanten und Verkehr
- Nachmittag
- Anflug
- weicher Wechsel der Ansichten

Kommt die Probe auf dem Gerät deutlich besser an, zieht die Welt Schritt für Schritt um. Die Daten, die Regeln, das Spiel und die Bilder bleiben dabei, wie sie sind.

## Bitte messen
Auf dem Handy messen:
1. `welt.html?fps` und `welt-three.html?fps`, jeweils 30 s herumfahren.
2. Danach dasselbe in Iso.

Die FPS-Zeile und „Ruckler“ ablesen oder „Kopieren“ tippen.

## Google-3D-Kacheln mit 3DTilesRendererJS (Stand 87)

Rund um das gezeichnete Viertel zeigt die Probe jetzt die Google-Stadt, wie die Cesium-Welt (`src/drei/kacheln3.js`).

- **Bibliothek:** [3DTilesRendererJS](https://github.com/NASA-AMMOS/3DTilesRendererJS) 0.5.4 von NASA-AMMOS, fest über die Import-Map. Sie wird erst geladen, wenn ein Token da ist.
- **Zugang:** derselbe Cesium-ion-Token des Vereins wie in der Welt (`boniCesiumToken` auf dem Gerät, `?token=` oder die Android-App). Asset 2275207, Plugin `CesiumIonAuthPlugin`. Der Knopf „Google“ oben links erscheint nur mit Token und schaltet die Kacheln.
- **Lage:** Die Abbildung vom Meter-Gitter um den Platz auf die Erde wird an Ort und Stelle aus der UTM-Umrechnung gemessen (`gitterZuEcef`). Damit sind die Meridiankonvergenz (am Boni etwa 0,6°) und der Maßstab des Gitters schon darin. Getestet: auf 2 cm genau in 500 m Abstand (`tests/kacheln3.test.mjs`).
- **Höhe:** Die Kacheln werden um 97,9 m gesenkt. Das ist die Höhe des Google-Bodens am Platz, wie die Cesium-Welt sie in der feinsten Stufe gemessen hat. Eine eigene Messung mit einem Strahl traf bei weiter Sicht grobe Kacheln (einmal 80 km, einmal 21 m daneben) und ist deshalb nicht drin.
- **Ausschnitt:** Über dem gezeichneten Viertel (Datenausschnitt und jedes gezeichnete Haus, etwa 450 × 450 m) schneidet ein Shader die Kacheln weg; dort liegt nur das eigene Luftbild. Mit Kacheln zeigt das Luftbild nur diesen Ausschnitt.
- **Dunst:** Nach außen werden die Kacheln mit dem Abstand vom Ausschnitt (nicht von der Kamera) in Dunst getaucht, bis 80 % ab 1,5 km. Der Himmel nimmt die Dunstfarbe an.
- **Aussehen:** Die Kacheln werden ohne Licht gezeichnet (sie tragen ihr eigenes), in ihren eigenen Farben, wie alles in der Probe.
- **Quellen:** Unten links stehen LGLN und OpenStreetMap, mit Kacheln dazu die Angaben aus den Kacheln (zum Beispiel „Google, Airbus“), als reiner Text.
- **Speichern:** Die Kacheln werden nur gestreamt. Der Service Worker speichert nur eigene Dateien und feste Bibliotheken, keine Kacheln.

### Geprüft

Im Browser-Fenster der Claude-App (Mac mit M4-Grafik, die Seite läuft dort mit etwa 30 Bildern/s), mit dem auf diesem Gerät gespeicherten Token:
- Die Kacheln laden ohne Fehler. Das Viertel sitzt passgenau in der Stadt, die Eilenriede liegt am richtigen Ort.
- Nah und weit ist keine Stufe am Rand zu sehen. Der Knopf schaltet die Kacheln aus und wieder an.
- Mit Kacheln 76 Zeichenaufrufe statt 25.

### Nicht geprüft

- Leistung auf Handy und Tablet.
- Ob Googles Nutzungsregeln zusätzlich das Google-Logo im Bild verlangen. Die Quellenzeile zeigt nur den Text, den die Kacheln liefern.
- Weiche Übergänge zwischen den Detailstufen (`TilesFadePlugin`): bewusst weggelassen, weil es die Materialien selbst umbaut.

## Erste Messung auf einem Handy (2026-11-29, Stand 87)

Android 10, Mali-G610 MC4, 120-Hz-Bildschirm, `welt-three.html?fps`, 74 s:

| Bildzeit Median | 95 % unter | 99 % unter | Ruckler | Hänger über 100 ms |
|---|---|---|---|---|
| 16,6 ms | 16,8 ms | 25,1 ms | 1,3 % | 5 (längster 0,9 s) |

Zweite Messung, mit Google-Kacheln (laut Bildschirmfoto des Besitzers: Knopf „Google“ an, Quelle „Google“ im Bild), 34 s:

| Bildzeit Median | 99 % unter | Schnitt | Ruckler | Hänger über 100 ms |
|---|---|---|---|---|
| 16,6 ms | 25,0 ms | 76 Bilder/s | 1,7 % | 1 |

Die Probe hält dort also stabil 60 Bilder/s, auch mit der Google-Stadt rund um das Viertel. Aus der Nähe ist der Boden auf den Straßen unscharf: Dort liegt nur das Luftbild, der gezeichnete Pixelboden fehlt der Probe noch. Dritte Messung, zum Vergleich die CesiumJS-Welt auf demselben Gerät (`welt.html?fps`, Querformat 919 × 413, Szene Volksfest, Bildstufe automatisch „mittel“, ohne Google-Kacheln, 39 s, davon 34 s im Spiel):

| | CesiumJS-Welt | Three.js-Probe |
|---|---|---|
| Bilder/s | 5,5 (im Stand 6,6) | 60 (Schnitt 72–79) |
| Bildzeit Median | 167 ms | 16,6 ms |
| 99 % unter | 976 ms | 25 ms |
| Hänger über 100 ms | 187 | 0–5 |
| Laden | 8,7 s | etwa 1 s (Mac) |

**Ergebnis:** Auf diesem Handy ist die Probe etwa zehnmal schneller, und das mit Google-Kacheln gegen die CesiumJS-Welt ohne sie. Ganz gleich waren die Bedingungen nicht (Quer- gegen Hochformat, viel Spiel gegen Fahren), der Abstand ist aber viel größer als jeder solche Unterschied. Die Messung spricht dafür, die Welt Schritt für Schritt auf Three.js umzuziehen.

## Das Hockeyspiel in der Probe (Stand 89)

Auf dem Platz öffnet „Spiel starten“ oder Enter das Spielmenü. Die Partie läuft durch dieselbe feste Spielkamera wie in der CesiumJS-Welt: 20° Bildwinkel quer, 60° von der Senkrechten, der Zaun füllt die Breite (`src/drei/spiel3.js`, getestet in `tests/spiel3.test.mjs`). Das Spiel zeichnet auf seine eigene durchsichtige Leinwand und fragt die Probe nur, wo ein Punkt auf dem Bildschirm liegt (`BONI_3D.toCss`). Bitte auch im Spiel messen: `welt-three.html?fps`, dann eine Partie spielen.

Gemessen auf demselben Handy (Mali-G610, Querformat 919 × 413, mit Google-Kacheln), 34 s im Spiel:

| | CesiumJS-Welt im Spiel | Three.js-Probe im Spiel |
|---|---|---|
| Bilder/s | 5,5 | 110 |
| Bildzeit Median | 175 ms | 8,3 ms |
| 99 % unter | 976 ms | 16,7 ms |
| Ruckler | 5,3 % | 3,2 % |
| Hänger über 100 ms | 173 | 4 (längster 0,6 s, vermutlich beim Laden des Spiels) |

Das Messwerkzeug ordnete diese Zeit noch als „3d-steht“ ein, weil die Probe nicht meldete, dass gespielt wird; seit Stand 90 heißt der Abschnitt „spiel“.

## Messung mit dem gezeichneten Boden (Stand 92)

Dasselbe Handy (Mali-G610, Querformat, mit Google-Kacheln), 40 s durch Fahren, Iso und Wechsel:

| Abschnitt | Bilder/s | Median | 95 % unter | 99 % unter | Ruckler |
|---|---|---|---|---|---|
| gesamt | 112 | 8,3 ms | 8,5 ms | 25 ms | 4,6 % |
| Iso | 119 | 8,3 ms | 8,4 ms | 8,5 ms | 0,8 % |
| Fahren | 112 | 8,4 ms | 16,6 ms | 16,8 ms | 5,8 % |
| Wechsel der Ansicht | 89 | 8,4 ms | 25,1 ms | 41,7 ms | 17,8 % |

Kein Hänger über 100 ms. Beim Wechsel der Ansicht wollten alle Bodenkacheln zugleich eine andere Feinheit; seit Stand 93 wird während des Wechsels nicht gemalt.

## Messung mit Licht und Wetter (Stand 94)

Dasselbe Handy (Mali-G610, Querformat, mit Google-Kacheln, gezeichnetem Boden und dem Farbfilter als eigenem Durchgang), 50 s:

| Abschnitt | Bilder/s | Median | 95 % unter | 99 % unter | Ruckler |
|---|---|---|---|---|---|
| gesamt | 104 | 8,4 ms | 16,7 ms | 25,1 ms | 12,5 % |
| Spiel | 100 | 8,4 ms | 16,7 ms | 25 ms | 16,8 % |
| Iso | 117 | 8,3 ms | 8,4 ms | 16,7 ms | 1,8 % |
| Wechsel der Ansicht | 100 | 8,4 ms | 16,7 ms | 25,1 ms | 15,1 % |
| Fahren | 95–98 | 8,4 ms | 16,8 ms | 25,1 ms | 18–22 % |

Kein Hänger über 100 ms. Der Farbfilter kostet etwas: Die „Ruckler“ (Bilder, die die 120 Hz des Bildschirms verpassen) stiegen von 5 auf 12 %. Die 60 Bilder/s, das Ziel des Umzugs, hält die Probe überall mindestens in 95 von 100 Bildern. Der Wechsel der Ansicht ist ruhiger als vorher (längstes Bild 42 statt 92 ms).

## Messung mit Schatten und Bäumen der Jahreszeit (Stand 95)

Dasselbe Handy, 36 s: im Schnitt 105 Bilder/s, Median 8,4 ms, 95 % unter 16,7 ms, 99 % unter 25,1 ms, Ruckler 9,9 %, ein Hänger von 100 ms (in Iso, vermutlich beim Neumalen der Bodenkacheln oder der Schattenkarte). Ob die Sonne schien (dann gibt es Schatten), steht nicht im Bericht.

## Messung mit Passanten, Autos und Schmuck (Stand 101 und 102)

Dasselbe Handy, Querformat, mit Google-Kacheln. Mit allem aus Schritt 5 (Stand 101, Hochformat) fiel die Probe auf 50 Bilder/s: Fahren 54, Iso 70, Median 16,7 ms, 102 Hänger über 100 ms. Zum Eingrenzen einzelne Teile abgeschaltet (je 30–60 s):

| Adresse | Fahren | Iso | Hänger im Fahren | Hänger im Stehen / Spiel |
|---|---|---|---|---|
| alles (Stand 101) | 54 | 70 | 22 | 24 / – |
| `autos=0&passanten=0&kalender=0` | 114 | 117 | 0 | 2 / 0 |
| `autos=0` (Passanten und Schmuck an) | 96 | 114 | 0 | 38 / 22 |
| `verkehr=0&passanten=0&kalender=0` (nur geparkte Autos) | 110 | 114 | 0 | 1 / 5 |

Die geparkten Autos kosten wenig. Teuer waren die fahrenden Autos (je Auto ein eigenes Netz) und die Passanten (je Passant ein eigenes Bündel: 30 Zeichenaufrufe und 120 kleine Uploads je Bild); zusammen drückten sie das Handy unter die 8,3 ms, die ein Bild bei 120 Hz haben darf, dann zeigt es nur noch jedes zweite. Seit Stand 102 sind alle Passanten ein Bündel und die fahrenden Autos Plätze in einem Netz je Typ (im Prüf-Browser 62 statt 92 Zeichenaufrufe je Bild). Woher die Hänger im Stehen und im Spiel kommen, ist noch offen; der Bericht zählt dafür seit Stand 102 mit (`zaehler`: wie oft das Wetter kam und was es erneuerte, lange Bilder, lange Aufgaben des Browsers, gebaute Shader).

Stand 102 auf dem Handy (90 s mit Spiel): Fahren 85 Bilder/s (vorher 54), Iso 95 (vorher 70), beim Fahren kein Hänger mehr. Im Spiel aber 56 Hänger in 36 s und 40 lange Aufgaben von 50 bis 154 ms; Wetter, Passanten und Schatten wurden dabei nicht neu geladen. Seit Stand 103 schreibt der Bericht auch die Zeit jedes Teils eines Bildes mit (`zaehler.teile`: Mittel und längstes in ms; Kacheln, Boden, Zeichnen, Passanten, Verkehr, im Spiel auch der Spielzug selbst).

Stand 103 auf dem Handy (ohne Google-Kacheln, mit Spiel): Die Teile der Probe bleiben kurz (Passanten 0,09 ms, Verkehr 0,02 ms im Mittel). Die Spitzen liegen im Spiel selbst: Spielzug bis 239 ms, Zeichnen bis 410 ms, dazu viele lange Aufgaben um 50–60 ms. Im Prüf-Browser zeigte sich: Der erste Anpfiff baut die Figurenbilder aller elf Trikots (auf dem Mac 90 ms, ein zweiter Anpfiff 0,5 ms), und danach backt das Spiel etwa 480 seltenere Figurenbilder nach, eines je Spielschritt, bei einem verspäteten Bild mehrere auf einmal. Seit Stand 104 höchstens eines je gezeichnetem Bild, und die Bilder der Kunstbibliothek werden schon beim Laden im Hintergrund entpackt statt beim ersten Zeichnen.

Stand 104 auf dem Handy (ohne Google-Kacheln, im Zug, 74 s mit Spiel): Fahren 100 Bilder/s, Iso 111, Wechsel 115, Spiel 87 mit 5 Hängern in 38 s (Stand 103: 13 in 27 s). Der erste Anpfiff kostet weiter einmal etwa 240 ms. Es bleiben etwa 30 lange Aufgaben von 50–60 ms, gleichmäßig verteilt, während die Teile der Probe und der Spielzug kurz bleiben; vermutlich räumt der Browser dabei Speicher auf (nicht nachgewiesen).

Stand 106 auf dem Handy (Hochformat, ohne Google-Kacheln, mit dem ganzen Anflug, 75 s): Nach der Landung Fahren 88 Bilder/s, Wechsel 64 ohne Ruckler, Iso 64 (im Hochformat; frühere Iso-Werte waren quer). Die meisten der 84 Hänger fielen in den Anflug und den Titel, der Bericht zählte sie noch als „steht“. Seit Stand 107 haben Anflug und Titel eigene Abschnitte (`anflug`, `titel`), und die Erde baut ihre Kacheln in einer eigenen Warteschlange, eine zur Zeit und gröber (`ERDE3` in `src/drei/erde3.js`).

## Hänger gesucht und behoben (Stand 109)

Weil sich auf dem Mac keine Telefonmessung machen lässt, gibt es `tools/diag/profil.mjs`: Google Chrome ohne Fenster im Format des Telefons (919 × 413 quer oder 413 × 792 hochkant, Bildpunktdichte 2,625), die CPU vierfach gedrosselt, dazu ein Chrome-Leistungsprotokoll und ein CPU-Profil. Für jede Aufgabe über 50 ms nennt es, woraus sie bestand (Skript, Zeichnen, Bilder entpacken, Speicherbereinigung) und welche Funktionen die Zeit brauchten. Es zeigt, *was* lange dauert; wie lange genau auf dem Telefon, zeigt nur das Telefon (die Grafikkarte ist die des Macs). Szenarien: fahren, iso, menue, anpfiff, spiel, tor, flug, flugvideo, start, startvideo.

Nachgewiesen und behoben (lange Aufgaben, CPU vierfach gedrosselt, vorher → nachher):

| Moment | vorher | Ursache im Profil | Änderung | nachher |
|---|---|---|---|---|
| Platz betreten (Spielmenü) | 214 ms | `bakeRink`, `floorColor`, `bakeCrowd`: das Hallenfeld gebacken | am echten Platz (`FIXED`) nicht mehr gebacken, dort wird es nie gezeichnet (`src/world/view.js`) | keine |
| erster Anpfiff | 306 ms | dasselbe Feld erneut (`configure`), dazu alle Trikots auf einmal eingefärbt | wie oben; das Spielmenü färbt die Figuren der Partie im Leerlauf vor (`vorbacken` in `src/scenes/rink.js`) | keine |
| erster Tastendruck | 86–155 ms | `new AudioContext()` (10 ms ungedrosselt) | im Leerlauf stumm angelegt, die erste Taste schaltet nur ein (`vorbereiten` in `src/engine/audio.js`) | keine |
| Anflug (live und Video) | 20 über 50 ms, 8 über 100 ms, längste 306 ms | Schneemasken auf dem Hauptthread (250–310 ms); bei der Landung alle Shader, Texturen und Geometrien des Viertels auf einmal (222 ms) | Schneemasken in einem Hintergrund-Thread (`src/drei/schneewerk.js`), Welthülle gröber; das Viertel wird vor dem Abflug vorbereitet und einmal gezeichnet | 1 mit 56 ms (Bodenkacheln malen) |
| Fahren, Iso quer und hochkant, Torjubel mit Konfetti, laufendes Spiel | – | – | – | keine Aufgabe über 50 ms |

**Speicherbereinigung ist als Ursache nicht belegt:** in keinem Profil länger als 36 ms, im Spiel höchstens 13 ms. Die wiederkehrenden Aufgaben von 50–60 ms, die das Telefon im Spiel meldet, gibt es im Profil des Macs nicht; sie kommen also nicht aus dem Skript der Seite. Offen, ob sie vom Warten auf die Grafikkarte kommen (das lässt sich hier nicht nachstellen).

Nebenbei gefunden: Der Testserver `serve.py` arbeitet Anfragen nacheinander ab und ließ unter Last Seiten hängen; für Profile ein Server mit Threads (`python3 -m http.server`). Im fensterlosen Chrome begann die Probe etwa jedes dritte Mal gar nicht (vor dem ersten Ladeschritt, keine Anfrage offen); auf dem Telefon kam das in keiner Messung vor. Seither markiert die Probe ihre Ladeschritte (`globalThis.BONI_LADEN`).

Stand 109 auf dem Handy, Anflug (`?fps&anflug=1`, hochkant, 60 Hz, ohne Google): 52 Bilder/s, 99 % unter 92 ms, 1%-Low 7, 15 Hänger. Das Video lief dabei vermutlich nicht (die live gezeichnete Erde rechnete die ganze Zeit). Zwei Gründe gefunden: Das Video begann erst mit dem Anflug zu laden und war in 2,5 s nicht abspielbereit, und die Seite verzichtete schon bei der Netz-Schätzung „3g“ des Browsers darauf (im Prüf-Browser nachgestellt). Seit Stand 110 lädt es ab der ersten Sekunde, parallel zum Aufbau der Welt, verzichtet nur im Datensparmodus oder bei „2g“, und der Messbericht sagt, was aus ihm wurde (`zaehler.video`).

Stand 110 auf dem Handy, Anflug mit Video (`zaehler.video`: „lief, hoch“): 51 Bilder/s, 99 % unter 92 ms, 1%-Low 6, 16 Hänger, 38 lange Aufgaben von meist 60–120 ms; der Titel danach 60 Bilder/s ohne Hänger. Im Profil des Macs ist derselbe Anflug ohne lange Aufgabe. Verdacht (nicht belegt): Das Kopieren jedes Videobilds in die 3D-Szene (für Jahreszeit und Schnee) ist auf dem Telefon teuer. Zum Vergleich seit Stand 111 `?videodom`: das Video als Seitenelement, ohne diese Kopie (und ohne Jahreszeit und Schnee).

Stand 112 auf dem Handy, Anflug mit Video, einmal als Textur in der 3D-Szene, einmal als Seitenelement (`?videodom`): in beiden Fällen dasselbe Bild. Die langen Aufgaben liegen beim Aufbau der Welt (7–8, 60–145 ms) und in den ersten fünf Sekunden des Videos (20, 51–141 ms, von 17 000 bis 14 000 km Höhe), danach keine bis 18 km, dann je eine bei der Landung. **Das Video und seine Kopie in die Szene sind damit als Ursache ausgeschlossen.** Auf dem Mac (CPU sechsfach gedrosselt) gibt es in diesen Sekunden keine Aufgabe über 20 ms. Seit Stand 113 schreibt der Bericht dazu, wann das Wetter ankam und wann seine Folgearbeiten liefen (`zaehler.arbeiten`), und jede lange Aufgabe mit ihrer Sekunde.

Stand 113 auf dem Handy, Anflug mit Video: Das Wetter kam bei 17,5 s an; die langen Aufgaben (29, 56–128 ms) liegen zwischen 17,7 und 21,8 s, genau solange die Passanten des Tages geladen wurden (17,5–21,9 s; die Bäume 17,5–18,7 s). **Ursache belegt:** `frameImages` machte aus jedem Bild jeder Figur eine PNG-Datei im Speicher (`toDataURL`), und die Probe las jede wieder als Bild (`ladeBild`): für 30 Passanten mit drei Ansichten und acht Bildern über 700-mal Kodieren und Entpacken, auf dem Telefon je Figur 60–130 ms. Seit Stand 114 bekommt die Probe die Zeichenflächen direkt (`frameImages(…, { leinwand: true })`), für die Passanten, die Figuren der Kunstbibliothek beim Aufbau und das Trikot; die CesiumJS-Welt bekommt weiter ihre Adressen.

