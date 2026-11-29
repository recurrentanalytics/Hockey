# Bühne im niedlichen Maß (Kandidatenrunden 2026-11-28)

Nach den Chibi-Figuren (`art/candidates/2026-11-28-figuren/`) hat der Besitzer den 32 Pixel hohen Spieler gewählt, Variante 4, Asset `94403fa4-3412-479a-a5c2-6c92171fa2de`: „so niedlich wie möglich“. Das sind etwa 23 Pixel je Meter. Alles, was auf Augenhöhe neben den Figuren steht, wurde in diesem Maß neu gezeichnet.

Kandidaten: `art/candidates/2026-11-28-niedlich/` (nicht in Git), Zuordnung in `candidates.txt`, Vergleichsbogen `bogen.png`, Szene in Weltgröße `szene.png`.

**Modell:** `pixel-engine-image-v1`, 4 Varianten je Motiv, 6 Credits je Bild. Es zeichnet exakt in der bestellten Größe.

**Aufträge:** dieselben Motivteile wie in `einheitlich.md`, ergänzt um „Cute, rounded, friendly, very readable“. Stil: „cute chibi pixel art, 1px warm dark brown outline, flat colours, one shade step, light from upper left“.

**Bestellte Größen** in Pixeln, bei 23 Pixeln je Meter:

| Motiv | Größe |
|---|---|
| Bank | 24×22 |
| Laterne | 28×104 |
| Fahrradbügel | 20×20 |
| Mülleimer | 16×24 |
| Picknicktisch | 40×20 |
| Klettergerüst | 60×51 |
| Nilpferd | 38×26 |

Der Fahrradbügel wurde zweimal bestellt. In der ersten Runde kamen nur Doppelbügel, die zweite Runde verlangte „exactly one bent steel tube … Only one hoop“.

**Zusätzlich bestellt und nicht verwendet:**

| Was | Warum nicht verwendet |
|---|---|
| Schornstein, Gaube, Dachfenster | Die Dachteile gehören zur Kulisse und bleiben bei 12,5. Die erste Gauben-Runde lieferte außerdem ganze Häuschen. |
| Bäume mit Vorlage | Das Bildmodell behält das 128er-Raster. |
| Drei Fassadentests | Ergebnisraster 160, 96 und 42 statt der nötigen etwa 300 Pixel (siehe `docs/art/HAEUSER.md`, Maßstab). |

## Auswahl

Der Besitzer hat gesagt: „mach, wie du denkst, dass es am einheitlichsten und süßesten ist“. Gewählt hat Claude:

| Motiv | Asset | Bild | Pixel je Meter |
|---|---|---|---|
| Bank | `a897dd63-5aa5-4ffa-91c5-e2aaa557f394` | 24×22 | 24,4 |
| Laterne | `c1b3b967-575d-4f6e-a01f-4f42c6d0dbcc` | 28×104 | 23,1 |
| Fahrradbügel | `e9d42756-b81d-46e9-8635-6b51af8b02ee` | 20×20 | 23,5 |
| Mülleimer | `4f0ff6b8-61df-48b0-8a1a-f393f7948f17` | 16×24 | 24,0 |
| Picknicktisch | `a220abc8-6c81-4089-bc73-4bf36d9d5df0` | 40×20 | 25,0 |
| Klettergerüst | `c0ba40bd-8d47-4445-b54f-5c395393ca3f` | 60×50 | 22,7 |
| Nilpferd | `6a950971-3d39-47a6-b68b-6010cd8ea363` | 38×26 | 23,6 |

Die Assets ersetzen die Fassung aus `einheitlich.md` unter derselben Kennung. Die Bäume aus jener Runde bleiben.

## Spielerfigur in der Welt

**Vorlage:** der 32er-Chibi, Variante 4 (`94403fa4-3412-479a-a5c2-6c92171fa2de`), aus der Runde `art/candidates/2026-11-28-figuren/`.

Der Auftrag für diese Runde war:
> Cute chibi kid inline hockey player, big round head with dark green helmet, small body, dark green jersey with cream trim and orange stripe, dark brown pants, inline skates, holding a hockey stick, standing, three-quarter side view. Readable, a few telling details. No ground, no shadow.

Bestellt wurde mit `pixel-engine-image-v1` in 32×32 Pixeln, mit der Palette des Borstentiere-Trikots.

**Animation:** `animate_game_art`, 8 Bilder, mit beiden Animationsmodellen zum Vergleich. Gewählt ist `pixel-engine-v1.5` (`17823e5b-5101-431d-bc79-c0a0f46dd8f2`), weil der Beinschritt dort deutlicher ist. Die andere Fassung ist `cf3295bb-9d02-43d8-90a9-730117b360b0` (v1.1). Bewegungsauftrag:
> The cute chibi kid inline hockey player in the dark green helmet and green jersey with cream and orange stripes skates forward on inline skates in place: alternating long gliding strides, one skate pushing out to the side and back while the other glides, body leaning slightly forward and bobbing gently, both hands on the hockey stick with its blade low near the ground and swinging slightly with the rhythm. The head, helmet and face stay steady and friendly. Loops seamlessly.

**In der Welt:** Die Figur ersetzt `character.skater.stride`. Das Bild ist 32×34 Pixel groß, das Kind darin 33 Pixel hoch. `worldHeight` beträgt 1,44 m, damit das Kind 1,4 m groß ist; das entspricht 23,6 Pixeln je Meter. Die Figur trägt die Vereinsfarben schon selbst, deshalb gibt es keine `teamColors` mehr. Gegnerfarben brauchen eine eigene Fassung.

## Die Spielfigur von hinten und von vorn (2026-11-28, freigegeben)

Seit Stand 51 dreht die Fahrkamera mit. Fährt die Figur ins Bild hinein, sah man sie weiter von der Seite. Zwei Ansichten kommen dazu, beide aus dem gewählten Standbild (`94403fa4-3412-479a-a5c2-6c92171fa2de`) abgeleitet, damit Figur, Raster und Farben dieselben bleiben.

- **Standbilder:** `generate_game_art` mit `edit_asset_id` auf die Vorlage, Modell `gemini-nano-banana-2.1`, je 2 Varianten (24 Credits je Ansicht). Kern des Auftrags: „The same cute chibi kid inline hockey player, now seen from directly behind (back view) … the stick has a straight shaft and one blade only at the bottom“, entsprechend „from directly in front“.
- **Gewählt** (Vorschlag, vom Besitzer freigegeben): hinten Variante 1 (`43722e11-7d82-46fe-8056-eaf16030af0a`), vorn Variante 1 (`d28624a4-7c88-48cb-98c2-eeb1dface9c3`). Vergleichsbogen lokal: `art/candidates/2026-11-28-figur-ansichten/`.
- **Animation:** `animate_game_art`, `pixel-engine-v1.5`, 8 Bilder, je 26 Credits, derselbe Bewegungsauftrag wie oben mit „seen from behind, skates away from the viewer“ und „seen from the front, skates towards the viewer“.
- **Im Spiel:** `character.skater.stride-hinten` und `character.skater.stride-vorn`, 32 × 34 Pixel wie die Seitenansicht, 1,44 m hoch. Zusammen 100 Credits.


## Die Spielfigur in der Iso-Ansicht (2026-11-29, freigegeben)

In Grafik B (Iso) sieht man die Figur schräg von oben. Die Bilder von vorn, hinten und von der Seite wirkten dort wie Aufsteller. Zwei Iso-Ansichten kommen dazu, die anderen zwei Richtungen sind gespiegelt.

- **Standbilder:** `generate_game_art` mit `edit_asset_id` auf die Vorlage `94403fa4-3412-479a-a5c2-6c92171fa2de`, Modell `gemini-nano-banana-2.1`, je 2 Varianten (24 Credits je Ansicht). Kern des Auftrags: „now seen in classic isometric pixel-art view: camera above and in front, looking down about 30 degrees, the player turned three-quarters towards the viewer, facing down-right“, entsprechend „above and behind … skating away up-right“.
- **Gewählt** (der Besitzer hat die Wahl Claude überlassen): vorn Variante 2 (`013d20b9-6069-4460-99a8-37b6ddd92b08`), hinten Variante 2 (`ca32ccbe-e1c8-4877-8ad1-12779d66b5f9`). Bei beiden sieht man den Helm am deutlichsten von oben. Vergleichsbogen lokal: `art/candidates/2026-11-29-iso-figur/bogen.png`.
- **Animation:** `pixel-engine-v1.5`, 8 Bilder, je 26 Credits, derselbe Bewegungsauftrag wie oben mit „seen from above at a three-quarter angle from the front, skates diagonally towards the viewer and to the right“ bzw. „from above and behind … away from the viewer and to the right“. Assets `8ecd5d6a-51a6-402c-ac54-983ab9719c40` und `5deb5679-4e96-48c5-a8a9-1e713e2bff46`.
- **Im Spiel:** `character.skater.stride-iso-vorn` und `character.skater.stride-iso-hinten`, 32 × 34 Pixel, 1,44 m hoch. Nach links gespiegelt. Fährt die Figur im Bild nach oben, zeigt sie sich von hinten, sonst von vorn (`bildSatz` in `src/welt/spieler.js`). Zusammen 100 Credits.
