# Gedächtnis: art

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Manifest `assets/manifest.json`; Zugang über `tools/assets/library.mjs` (add, set, approve, list); freigegebene Bilder sind gegen Überschreiben geschützt (`enter`, KRA-6).
- Haustiere: `character.tier.hund` (Entwurf „Hund 1“) und `character.tier.kaninchen`, am 30.11. freigegeben (der Besitzer hat die Wahl übertragen). Katze, Meerschweinchen, Hamster, Wellensittich, Fische fehlen.
- SpriteCook: `pixel-engine-image-v1` kostet 6 Credits je Variante; Stand 30.11.: 0 Credits.
- Neue Bilder unter `assets/characters` ändern den Fingerabdruck des Gebackenen: danach `node tools/backen/backen.mjs` (dauert Minuten).
