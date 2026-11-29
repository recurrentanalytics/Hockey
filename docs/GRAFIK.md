# Grafik B: die Welt in isometrischer Pixel-Optik (Test)

Der Besitzer wollte die Pixelwelt einmal in der typischen isometrischen Pixel-Optik sehen. Option B ist dieselbe Welt, nur anders aufgenommen und gerastert. Häuser, Bäume, Figuren, Autos, Passanten, Wetter und Licht bleiben gleich. Grafik A, die bisherige Ansicht, bleibt der Standard. Code: `src/welt/iso.js`, Test: `tests/iso.test.mjs`.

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
| Bedienung | Ziehen verschiebt, das Mausrad zoomt in Stufen, Q und E drehen in Vierteln, + und − zoomen. Die Pfeiltasten fahren die Figur, und die Kamera folgt ihr. |
| Spiel | Für ein Spiel auf dem Platz gilt die gewohnte Spielkamera; danach geht es zurück nach B. |

## Gemessen und nicht geprüft

- **Gemessen** in der Software-Grafik der Testumgebung: Bildzeit von A und B, siehe den Commit-Text von Stand 70. Auf echten Grafikkarten ist das nicht aussagekräftig.
- **Nicht geprüft:**
  - Handy und Tablet, Touch-Gesten in B.
  - Controller in B.
  - Die Pfeiltasten bewegen die Figur entlang der Platzachsen, in B also schräg über den Bildschirm.
- **Offen, falls B weitergeht:**
  - Steuerung in Bildschirmrichtung.
  - Figuren und Bäume in eigener isometrischer Zeichnung (heute drehen sich die Sprites zur Kamera).
  - Eine Palette nur aus den Farben des Spiels statt der sechs Stufen je Kanal.
