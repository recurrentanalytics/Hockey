# Gedächtnis: gameplay

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Halle (`index.html`) und Match in der Welt (`spiel3.js` lädt `scenes/*`, `main.js`) teilen Engine, Konfiguration und Eingabe.
- 30.11.: `BONI_3D.onGoal` und `zoomLock` waren tot (Reste der Cesium-Torkamera) und sind entfernt; Tore laufen über `BONI_3D.ereignis` (rink.js → `welt/szene.js`).
- Worktrees von Subagenten haben kein `node_modules`: Unit-Tests gehen, E2E führt die Leitung aus.
- Offen: `scenes/rink.js`, `input/*` ohne Unit-Tests; zwei Module heißen `rink.js` (`scenes/` und `world/`).

## Stand 01.12.2026 (Hockey-Thread, Stufe I)
- Der Hockey-Thread arbeitet im Worktree `~/Hockey-Spiel`, Zweig `hockey/spiel` → nur vorspulend nach `vorschau`. Den Testlink `welt.html?anpfiff` (Match sofort, Stufe Kinder) betreut er.
- Stufe I: Die KI täuscht, lupft, spielt quer und schießt direkt, zieht selten von der Spitze ab (`kniff` je Stufe in `ai.js`). Test: `tests/hockey-ki-zuege.test.mjs`.
- Balance immer mit drei Seeds (`balance.mjs --seed 1000|2000|3000`) vergleichen: Ein Seed schwankt in der Halle um ±0,45, auf dem Boni um ±0,7 Tore.
- Die KI-Spiele sind chaotisch: Eine andere Umgebung (vermutlich Node-Version) ergibt andere Torzahlen bei gleichem Seed. Zahlen nur innerhalb einer Messung vergleichen; `verlauf.json` am 01.12. komplett neu vermessen.
- Update-Mischung: Neue Methoden, die `ai.js` in `match.js` aufruft, mit `?.` absichern. `heile.js` fängt nur Importfehler ab, keine Laufzeitfehler.
- Unit-Tests und Playwright nie gleichzeitig laufen lassen: Unter Last läuft der Welt-Match-Test ab.
