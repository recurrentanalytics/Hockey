# Grafik B: die Welt isometrisch

Option B ist dieselbe Welt in der typischen isometrischen Ansicht, nur anders aufgenommen. Seit Stand 75 wird sie genauso gezeichnet wie die anderen Ansichten, damit es beim Wechsel keinen Bruch gibt. Häuser, Bäume, Figuren, Autos, Passanten, Wetter und Licht bleiben gleich. Grafik A, die bisherige Ansicht, bleibt der Standard. Code: `src/welt/iso.js` und das Kamera-Rig `src/welt/rig.js`, Tests: `tests/iso.test.mjs`, `tests/rig.test.mjs`.

## Einschalten

- **Knopf im Bild:** „Iso“ unten rechts, oder die Taste V, oder am Controller die obere Taste (Y). Die Wahl bleibt auf dem Gerät gemerkt (`localStorage`, `boni.grafik`). „Fahren“ oder „Überblick“ schalten zurück.
- **Adresse:** `welt.html?grafik=iso` öffnet direkt in B, ohne Anflug. `?grafik=a` geht immer zurück.

## Was B macht

| Was | Wie |
|---|---|
| Kamera | Orthografisch, also ohne Fluchtpunkte. Um 45° zu den Achsen des Platzes gedreht, 30° nach unten geneigt: Eine Linie auf dem Boden läuft zwei Pixel waagerecht auf einen senkrecht (die 2:1-Treppe). |
| Zoom | In festen Stufen von ½ bis 32 Bildpunkten je Meter: in einem breiten Fenster von etwa 2,4 km (das ganze Viertel, so weit wie die anderen Ansichten) bis 40 m. Start bei 12, das sind rund 100 m. Bei weitem Zoom steht die Kamera entsprechend weiter zurück, damit unten nichts abgeschnitten wird. |
| Einrasten | Der Blickpunkt steht immer auf ganzen Bildpunkten, damit beim Verschieben nichts flimmert. |
| Farbe | Wie in den anderen Ansichten. Bis Stand 74 gab es einen eigenen Farbpass (sechs Stufen je Kanal mit Punktraster) bei halber Auflösung; das wirkte kriselig und sprang am Ende eines Wechsels sichtbar um. |
| Bedienung | Ziehen verschiebt, das Mausrad zoomt in Stufen, Q und E drehen in Vierteln, + und − zoomen. Die Pfeiltasten und der linke Stick fahren die Figur in Bildschirmrichtung: hoch ist im Bild oben, bei jeder der vier Drehungen. Die Kamera folgt ihr. |
| Sichtfreiheit | Häuser vor der Figur treten zur Seite, Baumkronen öffnen ein rundes Fenster um sie, wie bei der Verfolgerkamera. |
| Wechsel | A ↔ B läuft weich in knapp einer Sekunde: Der Bildwinkel schließt sich, während die Kamera zurückfährt (Dolly-Zoom), bis das Bild flach ist; erst dann wird auf orthografisch umgeschaltet. Die Figur fährt dabei weiter. Ziehen, Mausrad, Q/E oder +/− beenden den Wechsel sofort am Ziel. |
| Spiel | Für ein Spiel auf dem Platz gilt die gewohnte Spielkamera; danach geht es zurück nach B. |

## Gemessen und nicht geprüft

- **Gemessen** in der Software-Grafik der Testumgebung: Bildzeit von A und B, siehe den Commit-Text von Stand 70. Auf echten Grafikkarten ist das nicht aussagekräftig.
- **Nicht geprüft:**
  - Handy und Tablet, Touch-Gesten in B.
  - Controller in B.
- **Offen, falls B weitergeht:**
  - Passanten, Zuschauer und Bäume in eigener isometrischer Zeichnung (die Spielfigur hat sie seit Stand 79).

## Kamera-Rig und Wechsel (Stand 74)

Das Rig (`src/welt/rig.js`) beschreibt jede Ansicht als einen Zustand: Blickpunkt, Richtung, Neigung, Bildbreite am Blickpunkt, Bildwinkel, orthografisch ja/nein. Die Ansichten (Verfolgerkamera, Iso, Voreinstellungen) liefern nur ihren Zielzustand; während eines Wechsels setzt allein das Rig die Kamera.

- **Weich gewechselt** wird, wenn Iso beteiligt ist, und nach einem Spiel zurück nach Iso. Andere Wechsel (etwa Schräg → Oben) bleiben sofort, wie bisher.
- **Während des Wechsels** sind die Cesium-Gesten gesperrt; danach gelten die Bedienungen der Zielansicht. Ein neuer Wechsel mitten im alten startet dort, wo die Kamera gerade ist.
- **Schatten im orthografischen Bild:** Die unsichtbaren Schattenwerfer der Bäume und Figuren erkannten den Schattenpass bisher an einer Projektion ohne Perspektive. Im orthografischen Bild B traf das auch auf das sichtbare Bild zu: schwarze Flecken. Sie prüfen jetzt Cesiums eigenes Kennzeichen `SHADOW_MAP`. Damit werfen die Bäume auch in B ihren Schatten, und die Kontaktschatten unter den Figuren und die Kronenfenster erscheinen dort.

**Im Browser geprüft (Stand 74, Software-Grafik der Testumgebung):**
- **Wechsel 3D → Iso:** Am Ende orthografisch, halbe Auflösung, Farbpass an, Iso-Gesten.
- **Wechsel Iso → 3D:** Bildwinkel 60°, volle Auflösung, Farbpass aus, Cesium-Gesten wieder an.
- **Wechsel Schräg ↔ Iso:** ebenso.
- **Abbruch:** Ein Mausrad-Ereignis bei etwa 30 % des Wechsels beendet ihn sofort am Ziel.
- **Steuerung:** Bei allen vier Drehungen fährt die Figur mit „hoch“ höchstens 0,5° neben der Bildschirmsenkrechten.
- **Bild:** Baumschatten in Iso ohne schwarze Flecken; die Tiefe für die Kontur ist in Iso vorhanden.
- **Fehler:** keine Seitenfehler.

**Nicht geprüft:** wie der Wechsel auf einer echten Grafikkarte aussieht. In der Software-Grafik kommen nur wenige Bilder pro Sekunde, ein echtes Zwischenbild war so nicht festzuhalten.

**Stand 75:** Farbpass und halbe Auflösung entfernt, Zoom bis etwa 2,4 km. Die Pixelwelt (`?pixel=1`, gebackene 2D-Bühne) ist gelöscht: Sie war eine zweite Darstellung neben der einen Welt und widersprach dem Konzept „eine Welt, mehrere Blicke“. Sie steht in der Git-Geschichte (bis Stand 74).

## Bedienung im Bild (Stand 76)

Code: `src/welt/bedienung.js`, Test: `tests/bedienung.test.mjs`.

- **Drei Ansichten** unten rechts: Fahren, Iso, Überblick (frei drehen). Dazu „Hilfe“ mit der Steuerung der aktuellen Ansicht für Tastatur, Controller und Touch.
  - **Tasten:** V wechselt Fahren ↔ Iso, H öffnet die Hilfe.
  - **Controller:** Die obere Taste (Y) wechselt ebenfalls.
- **Iso-Knöpfe** ＋ － ⟲ ⟳ erscheinen nur in Iso, damit man auch ohne Mausrad und Tastatur zoomen und drehen kann.
- **Steuerkreuz** unten links auf Touch-Geräten (`pointer: coarse`; zum Ausprobieren am Rechner `?touch=1`):
  - Je weiter außen der Finger, desto schneller; jede Richtung, nicht nur vier.
  - Aus dem Überblick heraus startet es das Fahren.
  - Die Kamera drehen und zoomen weiterhin mit den Fingern im Bild.
- **☰ Menü oben rechts (seit Stand 78):** Hilfe, Wetter, Ton, Vollbild, Szene, Bild (Google-3D-Kacheln, Schlagschatten), Anflug noch einmal, Stand. Die Ansichten stehen oben links. Was nur die Macher brauchen, zeigt die Werkstatt (`?werkstatt` oder der Schalter im Menü).
- **Werkstatt:** alle Ebenen, Koordinaten, Objekt-Info und die Prüfansichten (Von oben, Platz, Spielkamera). Nur mit `?werkstatt` oder dem Schalter in den Einstellungen.

**Seit Stand 78:** „Spiel starten“ erscheint auch in Iso, sobald die Figur auf dem Platz steht (auch mit dem Steuerkreuz). Nach dem Spiel geht es weich zurück nach Iso.

**Stand 79:** Die Spielfigur hat in Iso eigene Bilder, schräg von oben gezeichnet: von vorn, wenn sie im Bild nach unten fährt, von hinten, wenn nach oben, nach links gespiegelt (`docs/art/prompts/niedlich.md`). Passanten und Zuschauer haben noch die bisherigen Bilder.
