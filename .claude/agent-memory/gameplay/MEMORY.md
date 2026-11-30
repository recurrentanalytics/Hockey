# Gedächtnis: gameplay

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Halle (`index.html`) und Match in der Welt (`spiel3.js` lädt `scenes/*`, `main.js`) teilen Engine, Konfiguration und Eingabe.
- 30.11.: `BONI_3D.onGoal` und `zoomLock` waren tot (Reste der Cesium-Torkamera) und sind entfernt; Tore laufen über `BONI_3D.ereignis` (rink.js → `welt/szene.js`).
- Worktrees von Subagenten haben kein `node_modules`: Unit-Tests gehen, E2E führt die Leitung aus.
- Offen: `scenes/rink.js`, `input/*` ohne Unit-Tests; zwei Module heißen `rink.js` (`scenes/` und `world/`).
