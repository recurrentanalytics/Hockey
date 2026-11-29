# Pixelwelt: die vorhandene Welt, pixelgenau (Test)

**Worum es geht:** Die 3D-Welt läuft in einer Globus-Engine (CesiumJS) mit Pixelbildern darauf. Dort gibt es kein festes Pixelraster: Pixel sind je nach Abstand und Winkel verschieden groß und flimmern in Bewegung.

**Entscheidungen des Besitzers (2026-11-29):**
- Eine feste Blickrichtung; pixelgenaues Bild geht vor mitdrehender Kamera.
- Nichts neu erzeugen: alles nutzen, was es gibt, also Häuser, Boden, Sprites, Szenen, Physik.
- Die vorhandene 3D-Welt backt die Kulisse.

**Öffnen:** `welt.html?pixel=1` oder `pixelwelt.html`, das dorthin weiterleitet. Esc führt zurück zur Welt.

## Wie sie entsteht

1. **Aufbauen:** Die Welt wird wie immer aufgebaut:
   - Häuser mit Fassaden, Relief und LoD2-Dächern
   - der Boden mit Kleinteilen
   - Bäume, Möbel, geparkte Autos und Fahrräder
   - Schmuck, Licht und Wetter der Stunde

   Was sich bewegt, bleibt dabei außen vor: Figur, Menge, Passanten, Verkehr, Wolken, Spuren, Schatten der Figuren.
2. **Backen** (`src/pixel/backen.js`):
   - **Kamera:** Die Welt fotografiert sich selbst, Kachel für Kachel, mit einer orthografischen Kamera in der festen Sicht von Grafik B. Diese Sicht ist um 45° zum Platz gedreht und 30° geneigt, mit 12 Pixeln je Meter, dem eigenen Pixelmaß der Häuser.
   - **Kacheln:** Die Kacheln stoßen pixelgenau aneinander.
   - **Bildstil:** Der Farbpass von Grafik B (Stufen und Kontur) wird mit eingebacken.
   - **Tiefe:** Zu jeder Kachel wird auch die Tiefe jedes Pixels aufgenommen.
3. **Bühne** (`src/pixel/buehne.js`):
   - **Bild:** Ein kleines inneres Bild, ganzzahlig vergrößert (2 × 2 Bildschirmpunkte je Pixel). Die Kamera steht auf ganzen Pixeln.
   - **Bewegtes:** Darauf kommt alles, was sich bewegt, als die vorhandenen Sprites in ihrer eigenen Pixelgröße und ihren eigenen Farben (`varianten`, `ersatzfarben`):
     - die Figur nach den Fahrregeln der Welt (`schritt` in `spieler.js`, Hindernisse, Bäume), Pfeiltasten in Bildschirmrichtung, Umschalt sprintet
     - die Menge der Szene, dort, wo die Welt sie aufstellt (`besetzung`)
     - die Passanten nach ihren Tagesplänen (`wo` in `passanten.js`)
   - **Verdecken:** Jedes Pixel eines Sprites wird mit der gebackenen Tiefe verglichen. So verdecken Häuser und Bäume die Figuren dahinter.

## Noch nicht drin

- Fahrende Autos: Sie sind Modelle, keine Sprites. Sie müssten je Richtung einmal gebacken werden.
- Das Hockeyspiel auf dem Platz der Pixelwelt.
- Wechsel von Licht und Wetter während des Besuchs: Die Kulisse wird zur Stunde des Ladens gebacken.
- Controller und Touch.
- Backen als Werkzeug vorab statt bei jedem Laden.
- Der Anflug als Überblendung in die Pixelwelt.

## Gemessen und nicht geprüft

Gemessen in der Testumgebung (Software-Grafik), Werte im Commit-Text. Nicht gemessen: Rechner, Tablet und Handy des Besitzers.
