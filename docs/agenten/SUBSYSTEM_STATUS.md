# Stand der Teilsysteme

Pflegt die Leitung nach jeder Integration. Stand: 30.11.2026, Spiel-Stand 150. Tests gezählt: rund 386 Unit- und 30
Browser-Tests.

| Teilsystem | Besitzer | Reife | Tests | Bekannte Probleme, nächste Schritte |
|---|---|---|---|---|
| S1 Welt-Shell | lead | solid, in Teilen (Stand 157) | rig, iso, anflug, erde3, zoomstufen; E2E ueberblick, geschichte, leistung | `welt3.js` 763 Zeilen, Teile in `src/drei/welt3/` mit Unit-Tests; nächste Schnitte: Bildschleife, Wetter, Leute und Verkehr |
| S1b Oberfläche | ui | solid | bedienung, rahmen, steuerpult, zoomstufen; E2E ueberblick | Rahmen-IDs ohne Formtest (V13) |
| S2 Stadt | rendering | solid | stadt, haeuser, boden, baeume, … (21 Dateien) | `stadt3.js` nur Formprüfung; `bau/haus.js` 1 030 Zeilen; ganz Hannover lädt in Software-Rendering langsam |
| S3 Viertel-Leben | welt | solid, deterministisch | passanten, verkehr, szenen, jahreszeit, nachmittag | Viertel-Geräusche (`geraeusche.js`) nur in der Altlast eingebunden: gewollt? |
| S4 Wetter | rendering / welt | solid bis Prototyp | umwelt3, schnee3, wetter | `winter3.js` ohne Test |
| S5 Geschichte | story | Module solid, Adapter wächst | rpg (40), familie, hannover, anfang, musik3; E2E geschichte (Prolog bis Kapitel 1), dialog | `geschichte3.js` (rund 1 000 Zeilen) nur über E2E; offen: eigene Schulwahl, spielbarer Schulweg, zwei Spieler, Familienalbum |
| S6 Match in der Welt | gameplay | Prototyp bis solid | spiel3 | `puck3.js` ohne Test |
| S7 Halle | gameplay | solid (ältester Teil) | simulation, lineup, board-pickup, spielmenue; E2E index | `scenes/rink.js`, `input/*` ohne Unit-Tests; Brücke `BONI_3D` hat einen Formtest (vertraege) |
| S8 Engine | rendering | solid | messung (Teil) | `font.js`, `draw.js` ohne Test |
| S9 Klang | audio | Prototyp | klang, musik3, geraeusche | `engine/audio.js` ohne Test; wie es klingt, ist nicht abgenommen |
| S10 Assets | art | solid (Prüfung), Pipeline manuell | assets-validate, library, pixelfiguren, gebacken | Haustiere: nur Hund und Kaninchen haben Bilder (Credits leer) |
| S11 Geodaten | geo | solid, reproduzierbar | ort, geodaten, hannover, kacheln3, kachelwahl | 13 Kacheln am Stadtrand liefert LGLN nicht; `adressen.py`, `einrichtungen.py` ohne eigenen Test |
| S12 Shell | lead | solid | precache, heile, startseite | `sw.js` hält Cesium-Caches; Welt-Daten nicht in der Offline-Liste |
| S13 Diagnose | qa | Werkzeug | messung | – |
| S14 Altlast | lead (Rückbau) | legacy | E2E welt.spec (12 Tests gegen die alte Welt) | kostet CI-Zeit und verwirrt; Rückbau als eigene Aufgabe |
| S15 Tests und CI | qa | solid | – | E2E in Software-Rendering: lange Läufe, gelegentliches Wackeln (Halle unter Last) |

## Offene Klärungen für den Besitzer

- Gilt `docs/ARCHITEKTURWELT.md` (Ist-Stand) und ist `docs/WORLD_ARCHITECTURE.md` (Konzept vom 27.11.) überholt?
- `docs/familie/` ist nur lokal vom Git ausgeschlossen; ein Leseverbot für Agenten in den Projekteinstellungen
  fehlt (Änderung an Berechtigungen: nur mit Zustimmung).
- Sollen die Viertel-Geräusche in die 3D-Welt?
