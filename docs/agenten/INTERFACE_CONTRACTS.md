# Verträge zwischen Teilsystemen

Wie sie heute im Code stehen (Bestandsaufnahme 30.11.2026). Wer einen Vertrag ändert, meldet es vorher der Leitung
und allen Nutzern (`AGENT_COORDINATION.md`, Vertragsänderung) und passt Doku und Tests im selben Schritt an.

| # | Vertrag | Ort | Besitzer | Nutzer | Inhalt und Fallen |
|---|---|---|---|---|---|
| V1 | `globalThis.BONI_3D` | gesetzt in `welt.html` (`pausiert`), `src/drei/welt3.js`, `src/drei/spiel3.js`; gelesen in `src/config.js:21`, `src/main.js`, `src/scenes/rink.js` | lead | gameplay, audio | Brücke Welt ↔ Halle: `pausiert`, `display`, `start`, `zurWelt`, `toCss`, `ereignis`, `klang`, `gemessen`, `shadow`. `config.js` liest beim Laden: Skript-Reihenfolge zählt. Formtest `tests/vertraege.test.mjs`: jedes benutzte Mitglied muss irgendwo gesetzt sein. Tore gehen über `ereignis` (`src/welt/szene.js`). |
| V2 | **`buehne`** (Welt → Geschichte) | `src/drei/welt3/buehne.js` (seit Stand 157; Formtest `tests/welt3-teile.test.mjs`) | lead | story | `THREE`, `z`, `zusatz`, `gruppe`, `puck`, `pixelBoden`, `fenster`, `bereit`, `ohneFlug`, `achsenWinkel`, `zuLokal`, `zuPlatz`, `setzeFigur`, `frei`, `figurWechseln(Mass)`, `figurZeigen`, `figurHoehe`, `isoBlick`, `zumBild`, `kamera`, `rechts`, `abstand`, `aktionKnopf`, `jedesBild`, `lautstaerke`, `klang`, `tauen`, `daemmerung`, `fensterLicht` (nur Look `fluch`, sonst nichts), `schneefall`, `zuhauseMenue`, `menueZeile`, `kamerafahrt`, `kamerafahrtLoslassen`, `gleite`. Neue Felder nur additiv. |
| V3 | Ereignisbus der Geschichte | `src/rpg/kern.js` (`ereignisse()`) | story | story, welt3 | `welt`, `dialog_*`, `regie_*`, `auftrag_*`, `ziel_erledigt`; Fehler im Hörer werden nur geloggt. |
| V4 | Testhaken | `window.welt3` (`welt3.js`, Werte aus dem Zustand `wz`, `welt3/zustand.js`), `geschichte.pruefung` (`geschichte3.js`) | lead, story | qa (E2E), `src/diag` | Feldnamen sind Teil des Vertrags: eine Umbenennung bricht die E2E-Tests still. |
| V5 | Stadt-API | `starteStadt3(...)` → `{ gruppe, geladen, viertelWeiss, fern, sichtweite, fernLaden, takt, info }` in `src/drei/stadt3.js` | rendering | lead (welt3) | `fern`, `sichtweite` setzt welt3 direkt; ganz Hannover lädt nach Entfernung (`src/welt/kachelwahl.js`). |
| V6 | Steuerpult | `hoere(bei)` in `src/welt/steuerpult.js`; Flanken `ok, zurueck, start, select, irgendein, l, r, wechsel, west, links, rechts, hoch, runter` | ui | lead (welt3), story (geschichte3) | Y = nächste Ansicht, X = Kind wechseln (Geschichte); LB/RB in Iso drehen, im Überblick kippen. |
| V7 | Spielstand | `src/rpg/spielstand.js` (Version 5, Migrationen je Version, `exportiere`/`importiere`) | story | – | nur auf dem Gerät; ein neuerer Stand wird nie angefasst. `familie`, `plaetze`, `zuhauseFern` seit Version 5. |
| V8 | Daten der Geschichte | `src/rpg/{regie,dialog,kern}.js` (Versionen, `AKTIONEN`, `SZENE`, `ROLLEN`, Bedingungen) | story | – | Inhalte sind Daten (`locations/boni/geschichte/*.json`), nie Code; Sprecher sind Rollen der Familie. |
| V9 | Asset-IDs | `assets/manifest.json`; Freigabe über `tools/assets/library.mjs approve`, Schutz freigegebener Bilder (`enter`) | art | rendering, story, welt3 | nur freigegebene Einträge sind spielbar; jedes Bild wählt der Besitzer. |
| V10 | Match in der Welt | `src/drei/spiel3.js` (lädt `scenes/*`, `main.js`; `BONI_3D.start`, `zurWelt`) | gameplay | lead | Seiteneffekte beim dynamischen Import. |
| V11 | Spiel → Klang | `src/scenes/rink.js` ruft `BONI_3D.klang(typ, { staerke })`; welt3 → `spielKlang` → `musik.ereignis` | audio | gameplay | Typen `shot, pass, boards, post, save, goal`. |
| V12 | Wetter-Oberfläche | `src/game/surface.js` (`setSurface`, `surfaceFor`) | welt | gameplay | Physik und Torwart lesen dasselbe Feld. |
| V13 | Rahmen-DOM | IDs in `welt.html` (`menueKnopf`, `menue`, `zuhauseZeile`, `neuZeile`, `sichernZeile`, `ladenZeile`, `zoomStufen`, `kompass`, `obenLinks`, …) | ui | lead, story | `if (b)`-Schutz verschluckt fehlende IDs still. |
| V14 | Ortsdaten | `locations/boni/ort.js`, `locations/boni/geo/rahmen.json` (Ursprung UTM, lokale Meter [Ost, Nord]) | geo | alle | Platzmaße stehen an mehreren Stellen. |
| V15 | Offline-Liste | `sw-files.js` aus `tools/app/precache.cjs`, geprüft in CI | lead | alle | nach jeder neuen Datei den Generator laufen lassen. |
| V16 | Einstellungen, Speicher | `src/settings.js`, `src/engine/storage.js` | lead | alle | Schlüssel nicht zentral dokumentiert. |

## Bekannte Lücken

- Geschlossen am 30.11. (Phase 5): `BONI_3D.onGoal` und `BONI_3D.zoomLock` waren Reste der alten Cesium-Torkamera,
  benutzt, aber nirgends gesetzt; beide entfernt, der Formtest für V1 fängt solche Lücken künftig.
- Kein Formtest für V2, V4: eine Änderung fällt erst in den E2E-Tests auf.
