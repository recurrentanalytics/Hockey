# Grafik B: die Welt in isometrischer Pixel-Optik (Test)

Der Besitzer wollte die Pixelwelt einmal in der typischen isometrischen Pixel-Optik sehen. Option B ist dieselbe Welt, nur anders aufgenommen und gerastert. Häuser, Bäume, Figuren, Autos, Passanten, Wetter und Licht bleiben gleich. Grafik A, die bisherige Ansicht, bleibt der Standard. Code: `src/welt/iso.js` und das Kamera-Rig `src/welt/rig.js`, Tests: `tests/iso.test.mjs`, `tests/rig.test.mjs`.

## Einschalten

- **Tafel:** Knopf „Isometrisch (B)“. Die Wahl bleibt auf dem Gerät gemerkt (`localStorage`, `boni.grafik`). Ein anderer Ansichtsknopf schaltet zurück auf A.
- **Adresse:** `welt.html?grafik=iso` öffnet direkt in B, ohne Anflug. `?grafik=a` geht immer zurück.

## Was B macht

| Was | Wie |
|---|---|
| Kamera | Orthografisch, also ohne Fluchtpunkte. Um 45° zu den Achsen des Platzes gedreht, 30° nach unten geneigt: Eine Linie auf dem Boden läuft zwei Pixel waagerecht auf einen senkrecht (die 2:1-Treppe). |
| Pixel | Gezeichnet wird mit der halben Bildschirmauflösung und mit harten Kanten vergrößert: Ein Pixel der Welt sind 2 × 2 Bildschirmpunkte. |
| Zoom | Nur in ganzen Stufen: 3, 4, 6, 8, 12 oder 16 Bildpunkte je Meter. Start bei 6, das sind in einem breiten Fenster rund 100 m Sicht. Bei 12 stehen die Häuser in ihrem eigenen Pixelmaß. |
| Einrasten | Der Blickpunkt steht immer auf ganzen Bildpunkten, damit beim Verschieben nichts flimmert. |
| Farbe | Sechs Stufen je Farbkanal mit geordneter Rasterung, dazu eine dunkle Kontur von einem Pixel, wo die Tiefe springt. |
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
  - Figuren und Bäume in eigener isometrischer Zeichnung (heute drehen sich die Sprites zur Kamera).
  - Eine Palette nur aus den Farben des Spiels statt der sechs Stufen je Kanal.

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
