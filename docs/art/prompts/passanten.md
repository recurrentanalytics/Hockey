# Passanten, gehend (2026-11-28)

Aus den Zuschauern abgeleitet, damit sie dieselben Leute sind:

1. **Seitenansicht:** `gemini-nano-banana-2.1` mit dem Standbild der Zuschauerfigur als Vorlage (edit), je 2 Varianten:
   > The same character, now seen exactly from the side, facing right, in a relaxed mid-step walking pose, one leg forward. Keep the same clothes, colours, hair, proportions and the cute chibi pixel style. Full body, feet on the bottom edge. No shadow, no ground.
2. **Gehbewegung:** `animate_game_art`, 8 Bilder, Spritesheet; je eine Beschreibung in Prosa:
   - Eltern mit Kaffeebecher: ruhige Schritte, der freie Arm schwingt.
   - Oma: kurze vorsichtige Schritte, die Handtasche schwingt mit.
   - Jugend mit Kopfhörern: lockere Schritte, nickt zur Musik.

**Gewählt** (`art/candidates/2026-11-28-passanten/`): Eltern 2, Oma 1, Jugend 1. Jugend 2 hielt ein Skateboard seltsam. Die Auswahl hat der Besitzer übertragen („Passanten ja … Entscheide selbst“).

## Von hinten und von vorn (2026-11-29, Freigabe offen)

Seit die Fahrkamera mitdreht, glitten die Passanten seitwärts durchs Bild, wenn sie auf die Kamera zu oder von ihr weg gingen. Jede der drei Figuren hat jetzt zwei weitere Ansichten.

1. **Standbilder:** `gemini-nano-banana-2.1` mit dem Seitenbild der Figur als Vorlage (edit), je 2 Varianten, 24 Credits:
   > The same character, now seen from directly behind (back view), walking away from the viewer … Keep exactly the same pixel size as the source image (the figure is about 40 pixels tall), the same big pixels, clothes, colours, hair, proportions …
   
   entsprechend „from directly in front (front view), walking towards the viewer“.
2. **Gehbewegung:** `animate_game_art`, `pixel-engine-v1.5`, 8 Bilder, Spritesheet, je 26 Credits: „seen from directly behind, walks away from the viewer in place … We keep seeing the back; the figure does not turn.“

**Lehre zur Größe:** Mit dem Seitenverhältnis 9:16 kamen die Standbilder in fremden Rastern zurück (Oma 54 und 60 Pixel hoch statt 31, Jugend 49 und 59 statt 40). Mit 1:1, der Zielgröße als Breite und Höhe und dem Satz „Keep exactly the same pixel size as the source image (the figure is about N pixels tall), the same big pixels“ stimmte das Raster auf den Pixel. Drei Aufträge mussten deshalb zweimal bestellt werden.

**Gewählt** (`art/candidates/2026-11-29-passanten-ansichten/`, die Auswahl hat der Besitzer übertragen): Eltern hinten 2 und vorn 2 (die geraden Ansichten, Variante 1 war jeweils halb gedreht), Oma hinten 1 und vorn 3, Jugend hinten 3 und vorn 4.

**Im Spiel:** `character.passant.<figur>-hinten` und `-vorn`, im selben Rahmen und derselben Höhe wie das Seitenbild. Die Bilder nennen dieselben Farbteile (`varianten`) wie das Seitenbild, damit ein Passant von jeder Seite dieselben Kleider trägt. Die Zuordnung der Farben kam aus dem Seitenbild: Jede Farbe gehört zu dem Teil, dessen Farbe im Seitenbild ihr am nächsten liegt; zwei Zuordnungen sind von Hand berichtigt (Omas Haar von hinten, ein Schuhton der Jugend). `assets/welt/passanten.json` nennt je Figur `hinten` und `vorn`; `ansicht()` in `src/welt/passanten.js` wählt nach der Gehrichtung zur Kamera (wie bei der Spielfigur ab etwa 50° ins Bild hinein oder heraus).

**Kosten:** 9 Standbild-Runden (216) + 6 Animationen (156) = 372 Credits. Bis zur Freigabe zeigen sich die Passanten weiter nur von der Seite; mit `?preview=art` von allen Seiten.
