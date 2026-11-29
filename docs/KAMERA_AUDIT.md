# Kamera-Audit: eine Welt, mehrere Blicke

Stand 73 · 29.11.2026 · reine Untersuchung, keine Codeänderung.

Frage: Kann BORSTENBOOM! zwischen einem voll immersiven 3D-Blick und einem isometrischen 3D-Diorama wechseln, in **derselben** Welt, ohne zweite Darstellung?

Kennzeichnung in diesem Text: **[vorhanden]** steht so im Code. **[teilweise]** ist da, aber unvollständig. **[Vorschlag]** gibt es noch nicht.

**Umsetzung Stand 74:** Die Phasen 0 bis 4 aus Abschnitt 8 sind gebaut:
- Iso-Steuerung in Bildschirmrichtung
- Sichtfreiheit in Iso
- Kamera-Rig `src/welt/rig.js`
- weicher Wechsel 3D ↔ Iso mit Abbruch durch Eingabe

Dazu kommt die Ursache der schwarzen Baumflecken in Ortho (3.7). Die Schattenwerfer erkannten den Schattenpass an einer Projektion ohne Perspektive. Behoben über Cesiums `SHADOW_MAP`-Kennzeichen; die Bäume werfen jetzt auch in Iso Schatten.

Die Kontur (3.3) funktioniert in Iso: Die Tiefentextur liefert dort gültige Werte, nur beim Backen der Pixelwelt nicht. Phase 5 (Messen auf Geräten) und 6 (Cinematic) sind offen. Details in `docs/GRAFIK.md`. Stand 75: Die Pixelwelt ist gelöscht, B zeichnet ohne eigenen Farbpass und zoomt so weit wie die anderen Ansichten. Der Text unten ist der Stand der Untersuchung.

---

## 1. Was vorhanden ist

### Eine Szene, eine Welt
- **[vorhanden]** Es gibt genau einen Cesium-`Viewer` mit `requestRenderMode` (`src/welt/welt.js:225`).
- In dieser einen Szene liegen alle Objekte:
  - Häuser als eine `Primitive` mit eigenem Shader (`src/welt/haeuser.js:363`)
  - Bäume (`src/welt/baeume.js`)
  - Autos (`src/welt/autos.js:463`, fahrende in `src/welt/verkehr.js`)
  - Figuren und Requisiten als Billboards (`src/welt/bibliothek.js:192`, `welt.js:406`)
  - Wetter und Licht (`src/intro/environment.js`)
  - das Spielfeldmodell (`welt.js:528`)
- Jeder Blick zeigt dieselben Objekte. Keine Ansicht baut etwas Eigenes auf.

### Kameramodi in `welt.js`
- **[vorhanden]** Feste Voreinstellungen `VIEWS` (`welt.js:663`): `oben`, `schraeg`, `spiel`, `platz`.
  - `view(name)` (`welt.js:674`) setzt die Kamera einmal mit `lookAt` und gibt sie dann wieder frei (`lookAtTransform(IDENTITY)`, `welt.js:692`).
  - Danach drehen, zoomen und neigen die Cesium-Standardgesten (`screenSpaceCameraController`).
- **[vorhanden]** `fahren`, die Verfolgerkamera (`src/welt/spieler.js`, Kamera bei `spieler.js:252`):
  - **Abstand und Neigung:** `schiene()` (`spieler.js:38`), Stufen in `FAHRT` (`spieler.js:18`).
  - **Nachdrehen:** Die Kamera schwenkt hinter die Fahrt (`DREHEN`, `spieler.js:63, 226`).
  - **Vorausschauen:** `VORAUS` (`spieler.js:53`).
  - **Schultertasten:** `SCHULTER` (`spieler.js:88`).
  - **Sichtfreiheit:** Kronen öffnen ein Fenster um die Figur, Häuser zwischen Kamera und Figur treten zur Seite (`spieler.js:245, 258–262`).
  - **Neu setzen nur bei Änderung:** Die Kamera wird nur gesetzt, wenn sich etwas ändert, damit die Szene auf Anforderung zeichnen kann (`spieler.js:246–255`).
- **[vorhanden]** Spielkamera (`spielkamera()`, `welt.js:788`):
  - perspektivisch, 20° Bildwinkel (`SPIELFOV`, `welt.js:771`), fester Blick auf den Platz
  - Das 2D-Spiel (`src/scenes/rink.js`) zeichnet seine Figuren über `toCss` (`welt.js:784`) auf eine durchsichtige Leinwand über der 3D-Szene. Ein Matrixprodukt pro Bild (`welt.js:773–783`).
  - Ein- und Austritt: `betrete()` / `verlasse()` (`welt.js:798, 832`).
- **[vorhanden]** Anflug vom Weltall auf den Platz (`src/welt/anflug.js`):
  - eine reine Kurvenfunktion `kamera(t)` (`anflug.js:27`) mit weicher Überblendung (`weich`, `anflug.js:23`) von Abstand, Richtung und Neigung
  - Sie ist unter Node getestet.
  - Das ist bisher die einzige **interpolierte** Kamerafahrt im Projekt.

### Isometrisch / orthografisch
- **[vorhanden]** `src/welt/iso.js` (Stand 70), Grafik B. Es ist dieselbe Cesium-Szene, nur mit anderem Frustum:
  - `an()` (`iso.js:123`):
    - tauscht die perspektivische Kamera gegen `OrthographicFrustum`
    - setzt `resolutionScale` auf ½ und das Hochskalieren auf `pixelated`
    - schaltet die Cesium-Gesten ab
    - hängt den Farbpass `FARBPASS` an (Farbstufen, Bayer-Raster, Kontur)
  - `aus()` (`iso.js:137`) stellt alles exakt wieder her.
  - **Blick:** 45° zur Platzachse, 30° Neigung, also die 2:1-Treppe (`richtung`, `treppe`).
  - **Drehen:** in 90°-Schritten (Q/E).
  - **Zoom:** in ganzzahligen Stufen 3…16 px/m.
  - **Einrasten:** Die Kamera rastet auf ganze Bildpunkte ein (`einrasten`).
  - **Ziehen:** Die Hand verschiebt den Boden 1:1 (`ziehen`).
  - Getestet in `tests/iso.test.mjs`.
- **[vorhanden]** In `welt.js` eingebunden:
  - `view('iso')` (`welt.js:675`), Tafelknopf mit Speicherung (`welt.js:742`), Start direkt in Iso (`welt.js:1230`)
  - Iso folgt der fahrenden Figur (`welt.js:746`).
  - Rückkehr nach Iso nach einem Spiel (`welt.js:800, 837`).
  - Baumschatten-Werfer aus in Iso (`welt.js:493`).

### Physik und Koordinaten
- **[vorhanden]** Bewegung und Kollision rechnen in Platzmetern (Achsen a/b), unabhängig von der Kamera:
  - `schritt()` (`spieler.js:112`)
  - `src/welt/hindernisse.js`
  - Passanten (`src/welt/passanten.js`) und Verkehr (`src/welt/verkehr.js`)
- Die Kamera liest nur. Kein Kameramodus verändert Physik, Kollision oder Weltzustand.
- **[vorhanden]** Das Spiel (`rink.js`) hat einen eigenen festen Takt und eigene Spielmeter. Mit der 3D-Welt ist es nur über `toCss` verbunden.

### Zweiter Weg: die Pixelwelt (`?pixel=1`)
- **[vorhanden]** `startePixelwelt()` (`welt.js:1162`), `src/pixel/backen.js`, `src/pixel/buehne.js`:
  - Die 3D-Welt wird einmal orthografisch abfotografiert (gebacken).
  - Danach versteckt sie sich. Eine 2D-Leinwand zeichnet die Sprites mit einer Software-Tiefe darauf.
- **Wichtig:** Das ist genau die „parallele 2D-Darstellung“, die das Konzept ausschließt.
  - Häuser stehen dort nur noch als Bild.
  - Licht, Wetter, Autos und Tageszeit sind eingefroren.
  - Ein Wechsel zurück in 3D ist nur durch Neuladen möglich (Esc).

### Bild und Licht
- **[vorhanden]** Häuser-Shader (`haeuser.js`):
  - Fassadenmuster im Pixelmaß
  - Relief
  - LoD2-Dächer
  - Fenster, die nachts leuchten (`u_nacht`, `haeuser.js:72`)
  - empfängt Schlagschatten (`haeuser.js:32`)
- **[vorhanden]** Farbkorrektur der ganzen Szene als Post-Process (`environment.js:168`): Nässe, Wolkenschatten, Nacht.
- **[vorhanden]** Schatten:
  - Cesium-Schattenkarte; Reichweite folgt der Kamera (`welt.js:285`), Größe 2048/4096 (`welt.js:324`)
  - Figurenschatten als eigene Primitive (`src/welt/figurenschatten.js`)
- **[vorhanden]** Sprites:
  - Cesium-Billboards in Metergröße (`src/welt/bild.js:19`, `tafelmass`)
  - Bewegung als Daumenkino-Bilder (`frameImages`, `bibliothek.js:134`)
  - Varianten und Ersatzfarben (`bibliothek.js:97, 121`)
- **[vorhanden]** Partikel: Laub, Spuren, Atem, Rauch und Vögel als Billboard-Sammlungen (`src/welt/spuren.js:81–84`, Laub in `welt.js:290–293`). Sie laufen nur, wo „gelebt“ wird (`lebt`, `welt.js:292`), und dazu zählt Iso.
- **Nicht vorhanden:** Skelettanimation. Alle Figuren sind Daumenkino-Sprites.

---

## 2. Was das Konzept schon erfüllt

| Anforderung | Stand | Beleg |
|---|---|---|
| eine persistente Welt, kein Duplikat | erfüllt (Iso, fahren, Spiel) | eine Szene, `view()` tauscht nur die Kamera |
| Iso ist orthografisch, die Häuser bleiben 3D | erfüllt | `iso.js:126–127` (`OrthographicFrustum`), die Häuser-`Primitive` bleibt dieselbe |
| Pixel-Identität in Iso | erfüllt | halbe Auflösung, `pixelated`, ganzzahlige Zoomstufen, Einrasten, Farbpass |
| kontrolliertes Drehen in Iso | erfüllt | 90°-Schritte, `iso.test.mjs` |
| freie 3D-Kamera | erfüllt | `schraeg`/`oben` mit Cesium-Gesten |
| Fahren in 3D | erfüllt | `fahren`, Verfolgerkamera |
| Physik unabhängig von der Kamera | erfüllt | Platzmeter, `schritt()` |
| Laufzeitzustand bleibt beim Wechsel | erfüllt | Figurposition, Passanten, Verkehr, Wetter und Uhrzeit laufen in Iso weiter |
| keine Kamerawechsel von selbst | erfüllt | jeder Wechsel kommt vom Spieler (Knopf, Spiel betreten oder verlassen) |

## 3. Was es nur teilweise erfüllt

1. **Steuerung in Iso** (`spieler.js:211`):
   - Ohne Verfolgerkamera (`z.folgt = false`) gelten die Pfeiltasten relativ zu `KAMERA.richtung`, also zur Richtung der Spielkamera, nicht zur Iso-Blickrichtung `achse + 45° + 90°·dreh`.
   - „Hoch“ fährt deshalb nicht bildschirm-hoch, und nach Q/E stimmt es noch weniger.
   - Das ist der deutlichste Fehler im heutigen Iso-Modus. Die Ursache steht im Code; im Browser ist er nicht nachgemessen.
2. **Figur verdeckt in Iso:** Das Fenster in den Kronen und das Ausblenden der Häuser hängen an der Verfolgerkamera (`spieler.js:219` springt vorher heraus). In Iso kann die Figur hinter einem Haus oder einer Krone verschwinden.
3. **Kontur im Farbpass:**
   - Der Farbpass liest die Tiefe über `czm_readDepth`.
   - Beim Backen der Pixelwelt lieferte genau diese Tiefentextur überall 1 (Stand 73, siehe `docs/PIXELWELT.md`). Dann bleibt `d < 0.999` immer falsch, und die Kontur fehlt still.
   - In Iso nicht eigens nachgeprüft.
4. **Übergänge:**
   - Nur der Anflug ist weich überblendet.
   - `view()`, `iso.an()`/`aus()` und `betrete()`/`verlasse()` springen hart. Der Frustum-Tausch geschieht in einem Bild.
5. **Spielmodus:** Das Spiel hat seine eigene Kamera und malt in 2D darüber (`toCss`). Iso und Spiel schließen sich deshalb aus; `betrete()` schaltet Iso ab (`welt.js:800`). Das ist bewusst so und funktioniert, ist aber kein Iso-Spiel.
6. **Sprites in Ortho:**
   - Billboards drehen sich immer zur Kamera.
   - In Ortho mit 30° Neigung sieht man sie deshalb leicht von oben gestaucht wie Pappaufsteller, nicht als echte Iso-Sprites.
   - Seitenwahl (`z.sicht`, `z.rechts`) gibt es nur in der Verfolgerkamera.
7. **Schatten in Ortho:** Die Baumschatten-Werfer erscheinen in Ortho als schwarze Flecken. Sie sind deshalb in Iso abgeschaltet (`welt.js:493`); die Bäume werfen dort keinen Schatten.

## 4. Was fehlt

- **[Vorschlag]** Ein gemeinsamer Kamera-Zustand: Blickpunkt, Richtung, Neigung, Abstand oder Breite, Projektion. Heute hält jeder Modus seinen eigenen Zustand:
  - `spieler.z` für `fahren`
  - Closure-Variablen in `iso.js` (`stufe`, `dreh`, `punkt`)
  - `VIEWS` für die Voreinstellungen
  - Cesiums eigene Kamera für die freien Ansichten
- **[Vorschlag]** Weiche Übergänge Perspektive ↔ Ortho:
  - Cesium kann zwischen den Frustum-Typen nicht überblenden.
  - Ein „Dolly-Zoom“ leistet es trotzdem: Man fährt den Bildwinkel einer perspektivischen Kamera gegen 0 und den Abstand gleichzeitig hoch (Sichtbreite bleibt gleich), bis das Bild praktisch orthografisch ist. Erst dann tauscht man das Frustum.
  - Die Kurve wäre eine reine Funktion wie `anflug.kamera(t)` und unter Node testbar.
- **[Vorschlag]** Eingabe im Bildschirmraum: Die Richtung kommt aus der aktiven Kamera, egal welcher Modus.
- **[Vorschlag]** Eingabe während eines Übergangs: Die Figur fährt weiter. Kameraeingaben werden gesperrt oder brechen den Übergang ab, und der Spieler übernimmt.
- **[Vorschlag]** Cinematic-Ebene: Kamerafahrten aus Stützpunkten. `anflug.js` ist schon das Muster dafür.
- **Fehlt ganz:**
  - Tests für Kamerawechsel (nur die reinen Iso-Funktionen und die Anflugkurve sind getestet)
  - Skelettanimation (nicht nötig für die Pixel-Identität)

## 5. Grenzen

- **CesiumJS:**
  - **Frustum:** Es gibt keinen gemischten Frustum-Typ. `setView` überschreibt die Ortho-Breite (deshalb `iso.js:101–103`).
  - **Gesten:** Die Kamera-Gesten (`screenSpaceCameraController`) sind für Ortho nicht gemacht, deshalb hat Iso eigene.
  - **Tiefe:** Die Tiefentextur im Post-Process ist unzuverlässig (siehe 3.3).
  - **Billboards:** Sie können nicht flach in der Welt liegen oder fest ausgerichtet stehen, außer über `alignedAxis`. Im Projekt nicht genutzt.
- **Spiel:** `rink.js` ist 2D mit eigener Projektion über `toCss`. Eine Iso-Spielansicht hieße, `toCss` mit dem Ortho-Frustum zu füttern.
  - Mathematisch geht das, weil `toCss` die Projektionsmatrix der Kamera nimmt (`welt.js:780`).
  - Die Spiellesbarkeit (Feld füllt die Breite) müsste neu bemessen werden. Nicht geprüft.
- **Pixelwelt:** Sie widerspricht dem Konzept „keine zweite Darstellung“. Ihr Gewinn ist pixelgenaue Ruhe und schnelle Bilder (2 ms pro Bild in der Testumgebung). Der Preis:
  - kein Licht- und Wetterwechsel
  - kein fahrender Verkehr
  - kein Rückweg ohne Neuladen
  - etwa 5 Minuten Backzeit in SwiftShader
- **Messbarkeit hier:**
  - Alle Bildzeiten aus dieser Umgebung stammen aus SwiftShader, also Software-Grafik.
  - Echte Grafikkarten, Handy und Tablet sind von hier nicht messbar.

## 6. Leistung

- **Ortho ist nicht von selbst schneller.** Gezeichnet wird dieselbe Szene mit denselben Draw Calls.
  - Ortho kann sogar mehr kosten: Die Sicht reicht ohne Fluchtpunkt bis an den Rand, und Cesium verfeinert Gelände- und Google-Kacheln nach Bildschirmfehler. Bei weitem Iso-Zoom werden mehr Kacheln scharf geladen.
  - Nicht gemessen.
- **Was Iso tatsächlich spart:**
  - **Halbe Auflösung:** `resolutionScale` ½ (`iso.js:129`) heißt ein Viertel der Fragmente. Das ist der größte Einzelposten.
  - **Ohne Baumschatten-Werfer** (`welt.js:493`) ist die Schattenkarte leichter.
- **Was Iso zusätzlich kostet:**
  - ein Post-Process-Durchgang (`FARBPASS`) mit 5 Tiefenlesungen pro Pixel, auf halber Auflösung billig
  - Neusetzen der Kamera beim Folgen: ein Intervall alle 50 ms (`welt.js:746`), nur wenn die Figur fährt
- **Unverändert in allen Modi:**
  - **Häuser:** eine Primitive, mit Relief zwei (`haeuser.js:363, 372`), also wenige Draw Calls.
  - **Autos:** parkende als eine Primitive; fahrende je eine eigene `modelMatrix` (`verkehr.js`).
  - **Billboards:** gebündelt pro Ebene (`welt.js:406`, `bibliothek.js:176`).
  - **Schattenkarte:** 2048/4096 (`welt.js:324`). Ihre Reichweite folgt der Kamerahöhe (`welt.js:285`); in Ortho steht die Kamera 900 m zurück (`iso.js:96`), und die Reichweite ist dann gedeckelt bei 1500 m.
  - **Zeichnen auf Anforderung:** `anstossen` und `bisWann` (`welt.js:240–245`) gelten in jedem Modus.
- **Ein Übergang** kostet nur Kamerasetzen pro Bild während der Fahrt, also nichts Nennenswertes. Nachladen von Kacheln ist möglich.
- **Gemessen (SwiftShader, Software-Grafik):**
  - Pixelwelt: 60 fps bei etwa 2 ms Bühnenzeit
  - Iso gegen 3D: nicht sauber gegenübergestellt
  - Zum Messen: `?fps` (`src/diag/fps.js`, `docs/PERFORMANCE_TEST.md`) auf einem echten Gerät, in beiden Ansichten.

## 7. Empfohlene Architektur

Der Grundsatz bleibt: **eine Szene, ein Weltzustand, eine Kamera.** Die Modi beschreiben nur, wohin diese eine Kamera schaut.

1. **Kamera-Rig [Vorschlag]**, ein kleines Modul `src/welt/rig.js`, aufgeteilt in einen reinen und einen Browser-Teil:
   - **Rein (unter Node testbar):**
     - der Zustand `{ ziel [E,N,h], richtung, neigung, weite, projektion: 'perspektive'|'ortho', fov }`
     - `mische(a, b, t)` mit Winkeln über den kürzeren Weg
     - die Dolly-Kurve Perspektive → Ortho
   - **Browser:** `setze(rig)`. Es setzt die Cesium-Kamera, tauscht das Frustum erst am Ende der Fahrt und stellt die Ortho-Breite nach `setView` ein.
2. **Modi als Lieferanten**, nicht als Kamerabesitzer:
   - `spieler.js` (`fahren`), `iso.js` und die `VIEWS` liefern jeweils einen Rig-Zustand.
   - Nur das Rig fasst die Kamera an.
   - Der vorhandene Code bleibt erhalten; nur die Stellen, die heute direkt `lookAt`/`setView` rufen (`spieler.js:252`, `iso.js:99`, `welt.js:691, 793`), gehen über das Rig.
3. **Übergang [Vorschlag]:**
   - `wechsle(nach, { dauer })` blendet über die reine Kurve über.
   - Die Figur fährt in Welt-Koordinaten weiter.
   - Kameraeingaben brechen den Übergang ab, und der Spieler übernimmt. Es gibt keine automatischen Wechsel.
   - Bildeffekte kommen am Ende dazu, nicht in der Mitte: halbe Auflösung, Farbpass, Gesten.
4. **Eingabe [Vorschlag]:** `spieler.js` bekommt den Kurs aus dem Rig statt aus `z.kurs` oder `KAMERA.richtung`. Damit stimmt „hoch“ in Iso und nach jeder 90°-Drehung.
5. **Sichtfreiheit:** Das Kronenfenster und das Ausblenden der Häuser (`zeigeHaeuser`, `hain().fenster`) laufen auch in Iso. Die Blickrichtung kommt aus dem Rig.
6. **Pixelwelt:** Sie wird nicht weiter ausgebaut. Sie bleibt als Experiment unter `?pixel=1` oder fliegt raus; das entscheidet der Besitzer. Für das Konzept ist Iso (Grafik B) der richtige Weg.
7. **Cinematic [Vorschlag, später]:** Stützpunktfolgen über dasselbe Rig, nach dem Muster von `anflug.js`.

## 8. Plan in Phasen

Jede Phase ist einzeln lieferbar und testbar, und die bestehenden Tests bleiben grün.

| Phase | Inhalt | Tests |
|---|---|---|
| 0 | Iso-Steuerung im Bildschirmraum: Pfeiltasten und Stick relativ zur Iso-Richtung (`spieler.js:211`). Kleinster Eingriff, größter Nutzen. | neue reine Tests: Eingabe → Weltrichtung bei `dreh` 0…3 |
| 1 | Sichtfreiheit in Iso: Kronenfenster und Häuserausblenden mit Iso-Blickrichtung. Prüfen, ob die Kontur im Farbpass wirkt; sonst reparieren oder ehrlich weglassen. | Browserbild Iso mit Figur hinter einem Haus |
| 2 | `rig.js`, reiner Teil: Zustand, `mische`, Dolly-Kurve. Noch nicht eingebunden. | Node-Tests: Endpunkte, Winkel über den kürzeren Weg, Sichtbreite konstant |
| 3 | Rig einbinden: `iso.js` und `spieler.js` setzen die Kamera nur noch über das Rig. Das Verhalten bleibt gleich. | bestehende Tests, Vergleichsbilder vorher und nachher |
| 4 | Weicher Wechsel fahren ↔ Iso (etwa 0,8 s), Abbruch durch Eingabe, die Figur fährt weiter. | Kurven-Tests, Browserfolge in Bildern |
| 5 | Messen auf echten Geräten: `?fps` in 3D, Iso und während des Übergangs. | Messbogen in `docs/PERFORMANCE_TEST.md` |
| 6 (optional) | Cinematic: Stützpunktfahrten über das Rig. | reine Kurventests |

Was der Plan ausdrücklich nicht macht:
- kein neues Render-System
- keine zweite Welt
- keine neuen Abhängigkeiten
- kein Umbau des Spiels (`rink.js`)
- keine Änderung am Bildstil von Grafik A

---

## Ehrliche Antwort

**Ja, im Kern schon.** Das Wesentliche ist da:
- eine einzige Cesium-Szene
- Weltzustand und Physik unabhängig von der Kamera
- ein funktionierender orthografischer Iso-Modus mit Pixel-Identität, der dieselben 3D-Häuser, Bäume, Autos, Figuren, dasselbe Wetter und Licht zeigt und sich verlustfrei an- und abschalten lässt

Was fehlt, ist **keine Architekturfrage, sondern eine Kamerafrage**:
- ein gemeinsamer Kamerazustand
- weiche Übergänge (Perspektive → Ortho über einen Dolly-Zoom)
- Eingabe relativ zum Bildschirm
- Sichtfreiheit auch in Iso

Das ist überschaubar, etwa ein kleines Modul und wenige Anschlussstellen, und lässt sich ohne Umbau der Welt nachrüsten.

Zwei Einschränkungen, ehrlich gesagt:
1. **Die Pixelwelt (`?pixel=1`) ist der falsche Weg für dieses Konzept.** Sie ist eine zweite, eingefrorene 2D-Darstellung. Für „eine Welt, mehrere Blicke“ ist Iso (Grafik B) die Grundlage.
2. **Sprites bleiben Billboards.** In Ortho wirken sie wie Aufsteller, nicht wie gezeichnete Iso-Figuren. Für die Pixel-Identität reicht das; eine echte Mehrrichtungs-Darstellung bräuchte zusätzliche Sprite-Richtungen. Das wäre eine Asset-Frage, keine Kamerafrage.

Die Leistung von Iso gegen 3D auf echter Hardware ist **nicht gemessen**. Ortho allein macht nichts schneller; die halbe Auflösung schon.
