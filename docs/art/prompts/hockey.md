# Hockeyfiguren fürs Spiel (2026-11-29, freigegeben)

Bisher zeichnete das Programm die Spieler und Torhüter selbst (`src/world/figures.js`). Neben den bestellten Zuschauern und der Spielfigur in der Welt sahen sie anders aus. Der Besitzer wollte sie „wegen der Einheitlichkeit“ ebenfalls bestellen. Jetzt kommt **eine** gezeichnete Figur für alle Teams aus der Bibliothek; die Teamfarben tauscht das Spiel.

Kandidaten und Bögen lokal: `art/candidates/2026-11-29-hockeyfiguren/` (nicht in Git). Rohbögen in `roh/`, Vergleich `vergleich.png`.

## Grundfiguren

- **Feldspieler:** aus der gewählten Spielfigur (`94403fa4-3412-479a-a5c2-6c92171fa2de`) abgeleitet, Seitenansicht nach rechts, **ohne Schläger** (den zeichnet das Spiel, damit er zum Ball passt). Modell `gemini-nano-banana-2.1` mit `edit_asset_id`. Gewählt: `7e62f7ea-d52d-43ae-ad81-35aae1033c81`.
- **Torhüter:** aus dem Feldspieler abgeleitet, gleiche Ansicht: weiße Schienen mit Streifen, Stockhand, Fanghand, Maske mit Gitter, ohne Schläger. Gewählt: Variante 1, `a537ddc9-1888-49e3-b16d-24c480c55692` (das Gesicht ist hinter dem Gitter zu sehen).

## Bewegungen

`animate_game_art`, Modell `pixel-engine-v1.5`, 8 Bilder, `output_format: spritesheet`, `auto_enhance_prompt: false`, je 26 Credits. Jede Beschreibung in Prosa, immer mit „seen from the side facing right“, „stays the same size“, „skates stay on the ground line“.

| Bogen | Inhalt | benutzt für |
|---|---|---|
| `lauf` | lange Schritte auf der Stelle | Laufen, Sprint, Übersetzen |
| `steh` | Grundstellung, atmet | Stehen, Gleiten, Bereitstellung |
| `gebeugt` | weit vorgebeugt, Hände auf den Knien | außer Atem, Bully, Aufstehen |
| `stopp` | lehnt zurück, Skates quer nach vorn | Bremsen |
| `schuss2` | holt mit leeren Fäusten aus und schwingt durch | Ausholen, Pass, Schuss |
| `ausfall` | Ausfallschritt, eine Faust tief nach vorn | Stockcheck |
| `sturz` | stolpert, fällt auf den Bauch, kommt auf alle viere | Stolpern, Liegen, Knien |
| `jubel` | beide Arme hoch, hüpft | Torjubel |
| `traurig` | Kopf und Schultern sinken | Gegentor |
| `tw-steh`, `tw-seit` | Grundstellung, Seitschritte | Torhüter steht und verschiebt |
| `tw-butterfly`, `tw-fang`, `tw-stock`, `tw-decken` | auf die Knie, Fanghand hoch, Stockhand hoch, Ball begraben | Paraden |

**Lehren:**

- „hockey slap shot“ im Auftrag zeichnet einen Schläger dazu, auch bei einer Figur ohne. Der zweite Auftrag nennt keinen Sport und sagt „completely empty hands … no stick, no bat, no club“.
- „out of breath … hands on the knees“ blieb fast aufrecht. Erst „bends its upper body far forward until the back is almost horizontal … never stands upright again“ wirkte.
- Für Sturz, Jubel und Paraden `edge_margin` 14 bis 22, sonst fehlt der Platz über und neben der Figur.
- Jeder Bogen hat eine leicht andere Palette. Das Werkzeug bringt alle auf die des Laufbogens.

Nicht verwendet: `muede` (kaum von `steh` zu unterscheiden), `schuss` (mit Schläger).

## Vom Bogen ins Spiel

`node tools/assets/hockeyfiguren.mjs art/candidates/2026-11-29-hockeyfiguren/roh --eintragen`

- wählt je Pose ein Bild (Tabelle `FELD.posen` und `TORWART.posen` im Werkzeug), setzt alle auf dieselbe Bodenlinie in Zellen von 48 × 48 Pixeln;
- trennt Helm und Trikot (beide im selben Grün gezeichnet) nach ihrem Ort: Der Helm ist das grüne Stück mit den hellen Tönen, dazu alles am Kopf. Seine Pixel bekommen einen um 1 höheren Blauwert. Das sieht niemand, und das Spiel kann die Teile an der Farbe unterscheiden. Genauso Haar und Hose;
- misst je Bild Hand (Mitte des Handschuhs, von dort zeichnet das Spiel den Schläger), Kopf, Gesicht und Augen;
- schreibt `assets/characters/hockey/feld.png` (24 Bilder) und `torwart.png` (8 Bilder) und trägt `teile`, `posen`, `liegt`, `bilder` ins Manifest ein. Ein geändertes Bild verliert seine Freigabe.

Im Spiel (`src/world/pixelfiguren.js`):

- **Teamfarben:** Der Hauptton jedes Teils wird zur Teamfarbe (`main`, `helmet`, `stripe`, `trim`, `pants`, `shade`), die übrigen Töne behalten ihren Abstand in Helligkeit und Sättigung. Haut und Haar kommen vom Spieler.
- **Bonny (#61)** bekommt Fell, eine Schnauze mit Hauer und ein Ohr am Helm; die **Borstis** tragen graues Haar und Brille. Beides setzt das Spiel als einzelne Pixel, es gibt dafür keine eigenen Bilder.
- **Schläger:** eine gerade Linie vom Stockende über die Hand zur Kelle, in der Pixelgröße der Figur. Kein Knick an der Hand.
- **Torwartkelle** (Stand 65, Wunsch des Besitzers: „die goalies brauchen unbedingt auch schläger“): Auch sie zeichnet das Spiel, nicht das Bild. Das Werkzeug misst in jedem Torwartbild die Stockhand (der höchste weiße Fleck, der nicht die Maske ist). `kelle()` in `src/world/pixelfiguren.js` legt eine gerade Linie vom Stockende durch die Hand bis zur Ferse, 17 Pixel lang; das untere Stück ist die breite, weiße Kelle mit einem Band in der Teamfarbe, das Blatt liegt nur unten. In der Grundstellung und auf den Knien steht das Blatt vor den Schienen auf dem Boden, bei der Stockhand-Parade kommt die Kelle mit nach oben, beim Begraben des Balls liegt sie flach.
- **Blinzeln:** die gemessenen Augenpixel in der Hautfarbe.
- Ein Spritepixel ist ein Pixel der Platzzeichnung (2 Pixel der Spielebene). Die Figuren sind damit etwa ein Viertel größer als die bisherigen und so groß wie die Zuschauer am Zaun.

**Freigabe:** Der Besitzer hat beide Einträge am 2026-11-29 freigegeben („Ja, freigeben“, nach den Bildern `vergleich.png` und `torwartkelle.png`). Seit Stand 66 spielen überall die neuen Figuren. Die bisherigen, im Programm gezeichneten (`src/world/figures.js`) bleiben als Rückfall, bis die Bilder geladen sind und falls sie fehlen.

**Kosten:** 2 Standbild-Runden (48) + 11 Feldspieler-Animationen (286) + 6 Torhüter-Animationen (156) = 490 Credits.

**Offen:** Die Trikotnummern fehlen bei den neuen Figuren (die Schrift wäre feiner als die Figurenpixel). Die Kopfbilder im Menü und der Jubel im Abspann zeigen weiter die bisherigen Zeichnungen.

## Stufe H: Bewegungen für den Körper (2026-12-01, Kandidaten, Wahl beim Besitzer)

Seit Stufe H (docs/hockey/PLAN.md) fährt die Figur rückwärts und seitlich mit Blick nach vorn, übersetzt, schießt Schlagschuss und Rückhand und täuscht. Bisher standen dafür vorhandene Bögen ein. Bestellt aus dem Feldspieler `7e62f7ea-…`, wie oben (`pixel-engine-v1.5`, 8 Bilder, `spritesheet`, `auto_enhance_prompt: false`, „Completely empty hands, no stick, no bat, no club“), je 26 Credits, zusammen 156:

| Bogen | Asset | `edge_margin` | soll ersetzen |
|---|---|---|---|
| `rueckwaerts` | `bb8af643-2ca5-4dff-83df-917861babd12` | 10 | Laufbogen rückwärts abgespielt (Front halten) |
| `seitlich` | `ded39e6f-945f-4d85-9fdc-706d36eaad1a` | 10 | Laufbogen beim Seitwärtsfahren |
| `uebersetzen` | `9f6088e3-02fc-4bf0-8ee8-c94e6fb92b05` | 10 | `cross` aus dem Laufbogen |
| `schlagschuss` | `9b6e99ee-2e30-4847-a290-150a028db2f3` | 16 | `windup`/`release` beim Schlagschuss |
| `rueckhand` | `24738638-6b0c-4f52-8493-ea31994f2c6f` | 14 | `release` bei einem Rückhandschuss |
| `taeuschen` | `4973fce5-8aa9-4897-ad75-556df1b6912f` | 12 | `lunge` bei der Täuschung |

Vergleichsbogen lokal: `art/candidates/2026-12-01-hockey-koerper/bogen.png`, Rohbögen in `roh/`.

**Eingebaut (2026-12-01):** `seitlich` war zu schwach (die Beine kaum auseinander) und ist neu bestellt mit tiefer, breiter Grätsche: `88a7146c-4404-47b5-9ec7-9c23ebadb25e` (26 Credits). Die alten Rohbögen lagen nur lokal; sie sind über ihre Asset-IDs (`QUELLE` im Werkzeug) neu geladen, und das Werkzeug baut aus ihnen das bisherige Bild pixelgleich nach. `feld.png` hat jetzt 54 Bilder: die 24 bisherigen unverändert, dazu `back` (rückwärts, 8), `side` (seitlich, 8), `cross` (übersetzen, 4, statt Laufbildern), `slapA`/`slapB`/`slapHit`/`slapOut` (Schlagschuss), `backhandIn`/`backhand` (Rückhand), `deke` (täuschen, 4). Welche Pose wann: `pose()` in `src/world/skater.js`. Der Torwart bleibt, wie er war.
