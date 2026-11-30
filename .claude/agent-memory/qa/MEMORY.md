# Gedächtnis: qa

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Prüfkette siehe Definition. CI: `.github/workflows/ci.yml`; GitHub Pages braucht bis zu 10 Minuten.
- Wackler unter Last: `index.spec` (Halle, „the skater moved“) und `geschichte.spec` (Warten auf Spielzeit) – allein wiederholen, ehrlich melden.
- Gamepad-Tests: Druck halten, bis die Wirkung da ist (`tests/e2e/ueberblick.spec.mjs`, `tipp`).
- Blockierte Außenverbindungen erzeugen erwartete Ladefehler (Erde, Kacheln): gezielt herausfiltern, nie pauschal.
- 30.11.: `tests/vertraege.test.mjs` prüft V1 (`BONI_3D`): benutzt ⇒ irgendwo gesetzt; reine Funktion `scanne`, Ausnahmen-Liste muss leer bleiben. Muster für weitere Formtests (V2, V4).
