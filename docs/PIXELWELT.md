# Pixelwelt: echte 2D-Pixel-Engine (Test, Stufe 1)

**Worum es geht:** Die 3D-Welt läuft in einer Globus-Engine (CesiumJS) mit Pixelbildern darauf. Dort gibt es kein festes Pixelraster: Pixel sind je nach Abstand und Winkel verschieden groß und flimmern in Bewegung. Der Besitzer hat entschieden (2026-11-29):
- Das Ziel ist eine echte 2D-Pixel-Engine mit **einer festen Blickrichtung**: pixelgenaues Bild vor mitdrehender Kamera.
- Weg A, die 3D-Welt mit erzwungenen Pixeln, gibt es als Zwischenschritt in der Welt (`docs/GRAFIK.md`).

**Öffnen:** `pixelwelt.html`, auch über „Pixelwelt (Test)“ in der Tafel der Welt. Code: `src/pixel/`, Test: `tests/pixelwelt.test.mjs`.

## Wie sie funktioniert

| Was | Wie |
|---|---|
| Blick | Eine feste 2:1-Schrägsicht auf die Platzmeter: Achse a nach rechts unten, Achse b nach rechts oben, je zwei Pixel waagerecht auf einen senkrecht (`projektion.js`). 8 Pixel je Meter, ein Meter Höhe sind 9,6 Pixel. |
| Bild | Ein kleines inneres Bild von 640 × 360 Pixeln, von der Seite ganzzahlig vergrößert. Die Kamera steht auf ganzen Pixeln, es flimmert nichts. |
| Boden | Der Bodenplan der Welt (`bodenplan` in `src/welt/boden.js`) mit den freigegebenen Texturen. Er wird beim Laden einmal durch die Projektion gemalt, als eine affine Abbildung von UTM über Platzmeter auf den Schirm. |
| Platz | Asphalt und die echten Linien (`markierung` aus `pixelboden.js`), Zaun mit Pfosten, Holmen und Netz. |
| Häuser | Jedes Haus als Block aus Grundriss und Höhe, einmal in ein eigenes Bild gebacken. Die sichtbaren Wände sind von links beleuchtet und haben Fensterreihen je Geschoss, darüber ein Ziegeldach. Steht ein Haus zwischen Kamera und Figur, wird es durchsichtig. |
| Bäume | Die kartierten Bäume als Sprites der Art-Bibliothek in ihrer eigenen Pixelgröße. |
| Figur | Die laufende Figur, mit Pfeiltasten oder WASD **in Bildschirmrichtung**. Wände, Zäune und Häuser halten sie auf (`hindernisse.js`). |
| Zeichnen | Jedes Bild von hinten nach vorn nach Tiefe auf dem Schirm, mit `requestAnimationFrame`. |

## Gemessen

Im Browser der Testumgebung (Chromium ohne Grafikkarte, 1280 × 720): 60 Bilder je Sekunde bei rund 1 ms Rechenzeit je Bild, 177 Dinge, Laden etwa 1 s.

**Nicht gemessen:** Tablet, Handy, der Rechner des Besitzers.

## Noch nicht drin (die nächsten Etappen)

1. **Backen als Werkzeug:** Heute wird beim Laden gebacken. Später soll ein Werkzeug Kacheln und Sprite-Atlanten vorab schreiben und mehr als 150 m um den Platz abdecken.
2. **Häuser schöner:** Fassaden-Bausätze, LoD2-Dächer, Erker und Balkone, wie in der 3D-Welt. Heute sind es schlichte Blöcke mit Flachdach.
3. **Leben:** Szenen, Menge, Passanten, Autos und Fahrräder, Tauben.
4. **Licht und Wetter im Pixelstil:** Paletten je Tageszeit, Lichtkegel als Sprites, Regen und Schnee als Schichten, Kleinteile des Bodens.
5. **Das Hockeyspiel** auf dem Platz der Pixelwelt; es läuft schon in 2D mit festem Takt.
6. **Anflug:** CesiumJS nur noch vom Weltall bis zum Viertel, dann Überblendung in die Pixelwelt.
7. **Steuerung:** Controller und Touch.
