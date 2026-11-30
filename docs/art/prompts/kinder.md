# Die spielbaren Kinder: Kind A und Kind B (2026-11-30)

Für das Erzähl-Rollenspiel (`docs/rpg/PHASE1_ARCHITEKTUR.md`). Beide Figuren sind aus der gewählten Spielfigur
(`94403fa4-3412-479a-a5c2-6c92171fa2de`) abgeleitet: `generate_game_art` mit `edit_asset_id`, Modell
`gemini-nano-banana-2.1`, 32 × 32 Pixel, je 2 Varianten, 24 Credits je Auftrag. Größe, Raster, Umriss und Farben
bleiben so die der heutigen Figur. Die Aufträge beschreiben nur das Aussehen; sie stehen hier bewusst nicht im
Wortlaut (Datenschutz: Die Figuren beruhen auf echten Kindern, deren Namen nur auf dem Gerät stehen).

Kandidaten lokal: `art/candidates/2026-11-30-kinder/` (nicht in Git), Vergleichsbogen `bogen.png`, Zuordnung in
`candidates.txt`. In SpriteCook in der Sammlung „Kandidaten Figuren (Freigabe offen)“.

## Gewählt (Vorschlag, vom Besitzer am 30.11. freigegeben: „Mach“)

| Figur | Fassung | Asset | Anmerkung |
|---|---|---|---|
| Kind A | Hockey | `b90c5694-c719-4ba1-9590-36c2e7987b9f` | Variante 1, breites Grinsen |
| Kind A | Winter | `3586ed5d-99d1-47b0-ba35-6b6311baf175` | Variante 1, orange Jacke, grüne Mütze |
| Kind B | Hockey | `386b69ce-c1bb-4272-ae84-8eda3f37ac3a` | Variante 1, Lächeln, rote Wangen |
| Kind B | Winter | `aaee7108-4865-45d3-820e-5fde96f21c3f` | Variante 1, lila Jacke, Mütze mit Ohrenklappen |

Nicht gewählt: die zweiten Varianten; Kind B Winter 2 kam im gröberen 60er-Raster.
Kind B ist im Bild nicht kleiner als Kind A; den Unterschied macht die Figurenhöhe im Spiel (etwa 1,35 m und 1,20 m).

## Animationen

- **Laufen im Schnee gegen den Wind**, Winterfassung, Seitenansicht: `animate_game_art`, `pixel-engine-v1.5`,
  8 Bilder zu 36 × 36 Pixeln, 26 Credits je Figur. Kind A `124eb69a-16cf-4d0d-a3f1-5bc747a48cee`, Kind B
  `b8135962-0951-4030-955d-c8d2fab20ba1`. Vorschau lokal: `lauf.png`. Nachbearbeitung beim Einbau: In drei Bildern von
  Kind A liegen einzelne graue Pixel neben der Figur.

Noch offen: Laufen in weiteren Richtungen, Knien und Graben, Hockeyfassung in Bewegung, Porträts mit Ausdrücken.

# Mama und Papa (2026-11-30)

Aussehen nach den Angaben des Besitzers; die Aufträge beschreiben nur das Aussehen und stehen hier nicht im Wortlaut.

**Porträt-Vorlage** (feines Raster, etwa 96 Pixel; abgeleitet aus `character.zuschauer.eltern`, Standbild
`ca3b4c27-8504-4a5f-bd3e-314eaddc468b`, `gemini-nano-banana-2.1`, 24 Credits je Figur), vom Besitzer gewählt:
Mama Variante 1 `3e8948d8-b4a0-4824-9845-49ab510dcecb`, Papa Variante 1 `2b9a5d46-c681-40b2-8424-108b2f723e7c`.
Dienen als Grundlage der Dialog-Porträts; für die Welt zu fein.

**Weltfassung** (grobes Raster wie alle Figuren, `pixel-engine-image-v1`, exakt 24 × 38 bzw. 30 × 44 Pixel, je
4 Varianten, 24 Credits): Mama `5db39421-…`, `c097aedd-…`, `777fdcfb-…`, `694546e0-…`; Papa `c55215e9-…`,
`1d9667a9-…`, `2465a509-…`, `c30d23c0-…` (volle Kennungen in `art/candidates/2026-11-30-kinder/candidates.txt`).
Vergleich lokal: `eltern-welt.png`. **Gewählt (Vorschlag, vom Besitzer am 30.11. freigegeben):** Mama Variante 2
`c097aedd-29ff-4096-a279-914f90d78d91`, Papa Variante 2 `1d9667a9-2784-4186-a760-1053f6832258`.

Bei etwa 23,5 Pixeln je Meter (wie die Spielfigur): Kinder 32 Pixel, Mama 38, Papa 44.
