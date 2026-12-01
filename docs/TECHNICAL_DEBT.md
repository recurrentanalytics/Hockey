# BORSTENBOOM! – Technische Schulden und Risiken

Stand: 30. November 2026, Stand 150 (`6bbb395`). Erstfassung vom 27. November (`3938495`), Grundlage [PROJECT_AUDIT.md](PROJECT_AUDIT.md). Am 30.11. ist jede Position T1–T17 am heutigen Code nachgeprüft. Neu sind T18–T24 aus dem Review von Stand 124–150 ([review/STAND-124-150.md](review/STAND-124-150.md)).

**Priorität:** 🔴 hoch (Fehler oder Risiko für den Betrieb, oder blockiert die nächsten Phasen) · 🟠 mittel (kostet bei jeder Erweiterung Zeit) · 🟢 niedrig (Aufräumen)
**Aufwand:** S (unter einer Stunde) · M (ein halber bis ganzer Tag) · L (mehrere Tage)
**Zustand:** ✅ erledigt · ⏸ durch den Umzug auf Three.js überholt (betrifft nur noch `welt-cesium.html`) · offen

**Wichtig seit Stand 123:** `welt.html` ist die Three.js-Welt (`src/drei/`). Viele Positionen nannten Dateien der CesiumJS-Welt. Sie gelten nur noch, soweit die Three.js-Welt dieselben Teile nutzt.

---

## Übersicht

| # | Thema | Prio | Aufwand | Zustand am 30.11. |
|---|---|---|---|---|
| T1 | Android-Ersatzkopie unvollständig (App 0.8) | – | S | ✅ |
| T2 | Kein Test für den Boni-Pfad | 🟠 | M | größtenteils ✅: Browser-Tests für Testplatz, Welt (Cesium), Geschichte, Überblick, Leistung (`tests/e2e/`); offen bleiben Standbilder an festen Kameras (Roadmap 0.4) |
| T3 | Ortsdaten nicht reproduzierbar | – | M | ✅ (`tools/ort/abrufen.py`) |
| T4 | Keine Messung auf echten Geräten | – | S–M | ✅ Handy (Mali-G610) gemessen, `docs/DREI_PROBE.md`; offen: Tablet; die weiße Stadt (Stand 125–150) ist auf dem Handy ungemessen (T21) |
| T5 | Boni-Konstanten an mehreren Stellen | 🟠 | M | teilweise: `locations/boni/ort.js`; offen `tools/intro/court_glb.py`, `shadow_casters.py` |
| T6 | `photoreal.js` und `environment.js` zu breit | 🟠 | M | `photoreal.js` ist weg (Intro entfernt). `environment.js` mischt Reines (von `src/drei/umwelt3.js` genutzt) und CesiumJS: das Reine abtrennen (mit T22) |
| T7 | Ort wird beim Import festgelegt (`BONI_3D`) | 🟠 | M | offen (`src/config.js`, `projection.js`, `scenes/rink.js` lesen `BONI_3D` beim Laden) |
| T8 | Untergrund wirkt nicht auf Torhüter und KI | 🟢 | M | Torhüter ✅ (`goalie.js` liest `SURF`); `ai.js` importiert den Untergrund nicht, ob die KI ihn mittelbar kennt, ist nicht geprüft |
| T9 | Sonnenstrahl zweimal implementiert | – | S | ⏸ (`photoreal.js` weg; Three.js-Welt hat eigene Schatten) |
| T10 | Zufall ohne Seed | 🟠 | M | offen (38 × `Math.random` in `src/game`, `src/world`) |
| T11 | Hymne (4 MB) im Precache | 🟠 | S | offen |
| T12 | Jahreszeit-Shader auf allen Kacheln | – | S | ⏸ (CesiumJS-Kacheln) |
| T13 | Spiel-Canvas zeichnet immer in voller Auflösung | 🟢–🟠 | M | offen; wird mit `LEISTUNG.md` Schritt 4 (Spiel in der 3D-Szene) gelöst |
| T14 | Veraltete Dokumente | 🟢 | S | teilweise: `ROADMAP`, `TECHNICAL_DEBT`, `UEBERGABE-SESSION` am 30.11. nachgezogen; `README.md` (englisch, Halle), `HANDOVER.md`, `SPEC.md`, `VISUELLE_NEUAUSRICHTUNG.md` offen |
| T15 | Reste und doppelte Kleinigkeiten | 🟢 | S | teilweise: `id="gl"` und `__pycache__` erledigt; `window.app` ohne `?debug`, alte Boni-Variante der Halle offen |
| T16 | Speicherschemata | 🟢 | S | offen, gewachsen: `inline-hockey:*` (Spielstand, Familien, Namen, Nachmittag) und `boni.*` direkt (Anflug, Bild, Szene, Zoom), dazu der Token |
| T17 | Signaturschlüssel nicht übergeben | – | S | ✅ (2026-11-28 direkt an den Besitzer) |
| T18 | Schulkinder bekommen Hort oder Kita (R1) | 🔴 | S | ✅ behoben in `task/t18-t19` (Einrichtung nach `alltagsArt`, falsche im Spielstand neu gewählt; Test in `tests/hannover.test.mjs`) |
| T19 | Schattenkarte der weißen Stadt: WebGL-Rückkopplung (R2) | 🟠 | S | ✅ behoben in `task/t18-t19` (ferne Stadt im Schattendurchgang aus; vorher 137 Meldungen im Überblick, Browser-Test in `tests/e2e/ueberblick.spec.mjs`) |
| T20 | Sprites der Geschichte ohne `dispose` (R3) | 🟢 | S | offen |
| T21 | Ganz Hannover: kein Entladen, 15 MB, ungemessen (R4) | 🟠 | M | offen; zuerst messen |
| T22 | Offline-Speicher und App mit Teilen der alten Welt (R7) | 🟢 | S–M | offen; mit Umzug Schritt 9 |
| T23 | `welt3.js` zu breit (R8) | 🟠 | L (stückweise) | offen |
| T24 | Google-Logo bei den 3D-Kacheln ungeklärt (R6) | 🟠 | S | offen; Bedingungen lesen |

Kleinere Befunde (Spielstand alle 2 s, Exportdatei mit Wohnort, Quellenzeile ohne Lizenz) stehen nur im Review (R5, R9).

---

## Details

Die Beschreibungen sind die vom 27.11. Was heute gilt, steht in der Übersicht oben (Spalte „Zustand am 30.11.“).

### T1 ✅ Android-Ersatzkopie unvollständig (S) – erledigt in App 0.8
`tools/android/build.sh` kopiert nur `assets/intro` und `assets/app` in die App. Es fehlen `assets/pixel`, `assets/fonts`, `assets/voice`, außerdem `test.html` und `src/test/`. Ohne Netz zeigt die App deshalb vermutlich keine Pixel-Grafiken (Logo, Bonny, „TOOOR!“), keine Pixelify-Schrift und keinen Kommentar.
**Erledigt:** `build.sh` kopiert jetzt alle Asset-Ordner und alle drei Seiten und bricht ab, wenn eine referenzierte Datei in der App fehlt. Die mitgelieferte Kopie lief im Test (nur dieser Ordner serviert) ohne fehlende Dateien. Offen: einmal im Flugmodus auf dem Gerät prüfen.

### T2 🔴 Kein Test für den Boni-Pfad (M)
`tools/test/playthrough.cjs` prüft nur die Halle. Für `test.html` und `intro.html` gibt es keinen eingecheckten Test. Die Prüfskripte der letzten Wochen lagen nur in der Arbeitsumgebung.
**Vorschlag:**
- `tools/test/boni.cjs`: Testplatz starten, Spiel beginnen, Untergrund auf Sonne, Regen und Schnee setzen, Seitenfehler zählen, Kennzahlen ausgeben (Tempo, Ballweg, Stürze).
- `tools/test/stills.cjs`: Standbilder des 3D-Platzes für feste Zeitpunkte und Wetterlagen. Braucht Cesium-Zugang, läuft also nur lokal oder mit Token.
- Beide vor jedem Umbau und danach laufen lassen, Bilder vergleichen.

### T3 ✅ Ortsdaten nicht reproduzierbar (M) – erledigt
`tools/intro/shadow_casters.py` und `court_glb.py` brauchen Eingangsdaten, die nicht im Repo liegen: LGLN-Raster für Oberflächen- und Geländemodell, Gebäudemaske, Luftbild und das Asphaltfoto (Poly Haven, CC0). Der Abruf über den LGLN-WMS war Handarbeit (Farbskala dekodieren: 1,2 m je Graustufe). Die Pixelkoordinaten der Ecken im Referenzraster stehen fest im Skript.
**Erledigt:** `tools/ort/abrufen.py tools/ort/boni.json daten/boni` lädt DOM1, DGM1, ALKIS, DOP20 und das Asphaltfoto, dekodiert Höhen und Gebäude. Platzmodell und Boden entstehen daraus bitgleich, die Kronenkarte gleichwertig (Mittel 0,32 m, siehe `docs/BONI_ORT.md`). Rohdaten liegen in `daten/` (nicht eingecheckt). Offen: Ausschnitt auf das 1-m-Raster des LGLN ausrichten, dann wird auch die Kronenkarte bitgleich reproduzierbar.

### T4 🔴 Keine Messung auf echten Geräten (S–M)
Alle Tests liefen mit Software-Rendering. Ob das Spiel auf dem Android-Tablet flüssig läuft, ist unbekannt. Kritisch sind Boden-Shader (`TREE_LIGHT`, bis 48 Texturzugriffe pro Pixel), Jahreszeit-Shader auf allen Kacheln, Schattenkarte und der Spiel-Canvas in voller Auflösung.
**Vorschlag:** eine Anzeige mit `?fps` (Bildrate des Spiels und der letzten Cesium-Bilder, Gerätepixelverhältnis, Auflösungsfaktor). Einmal auf Tablet und Handy ansehen: Intro, Spiel bei Sonne, Spiel im Herbst, Torkamera. Danach entscheiden, ob T12 und T13 nötig sind. Ein Qualitätsschalter (niedrig, mittel, hoch) in den Einstellungen wäre die übliche Antwort.

### T5 🟡 Boni-Konstanten an acht Stellen (M) – teilweise erledigt (2026-11-28)
**Stand:** `locations/boni/ort.js` ist die Ortsbeschreibung. Spielfeld und Tor (`src/config.js`), Spielkamera (`src/welt/welt.js`, `baeume.js`, `anflug.js`) und Zaunlänge lesen daraus; die Ecken in `tools/ort/boni.json` werden per Test abgeglichen. Offen: `tools/intro/court_glb.py` und `shadow_casters.py` auf `tools/ort/ort.py` umstellen; die Kronenkarten-Maße im Boden-Shader.

Ecken, Zaunmaß, Spielfeld, Kronenkarte, Blick und Laternen stehen verteilt in `photoreal.js`, `environment.js` (Shader), `config.js`, `flat.js`, `court_glb.py`, `shadow_casters.py` (Liste in PROJECT_AUDIT 5.1).
**Vorschlag:** `locations/boni/ort.js` (und `ort.json` für Python) nach [WORLD_ARCHITECTURE.md](WORLD_ARCHITECTURE.md). Alle Stellen lesen daraus. Die Shader bekommen die Kartenmaße als Uniform. Keine Verhaltensänderung; mit T2 prüfen.

### T6 🟠 `photoreal.js` und `environment.js` zu breit (L)
`photoreal.js` (646 Zeilen) vereint Cesium-Start, Flug, Karte, Erzählung, Modelle, fünf Shader, Wetter-Anbindung und Spielbrücke. `environment.js` mischt reines Modell, Darstellung und Menü. Der geplante Prolog und jeder neue Ort würden die Dateien weiter wachsen lassen.
**Vorschlag:** Aufteilung nach WORLD_ARCHITECTURE Abschnitt 5, in kleinen Schritten, zuerst die reinen Funktionen (`sunPosition`, `season`, `visuals`, `fetchWeather`, Rahmen). Erst nach T2.

### T7 🟠 Ort wird beim Import festgelegt (M)
`config.js` (`RINK`, `GOAL`, `SKATE`, `SHOT`), `projection.js` (`FIXED`), `ai.js` (`K`, `KY`) und `scenes/rink.js` (`N`) werten `globalThis.BONI_3D` beim Laden aus. `BONI_3D` ist zudem ein Sammelobjekt ohne festgelegte Schnittstelle.
**Vorschlag:** Weg A aus WORLD_ARCHITECTURE: `?ort=<id>` lädt die Ortsbeschreibung vor dem Spiel. `BONI_3D` in `ORT` umbenennen und die Felder in einem Kommentarblock festschreiben. Der Umbau zu Laufzeitobjekten (Weg B) erst, wenn er wirklich gebraucht wird.

### T8 🟠 Untergrund wirkt nicht auf Torhüter und KI (M)
`goalie.js` importiert `SURF` nicht. `ai.js` plant Pässe und Wege wie auf trockenem Platz. Schüsse sind unabhängig vom Untergrund.
**Vorschlag:** siehe [ENVIRONMENT_SYSTEM.md](ENVIRONMENT_SYSTEM.md) Abschnitt 3. Spürbar, klein, gut testbar mit T2.

### T9 🟠 Sonnenstrahl zweimal implementiert (S)
`treeLight()` (GLSL, `environment.js`) und `lit()` (JS, `photoreal.js`) verfolgen denselben Strahl, aber mit verschiedenen Regeln: `lit()` kennt keinen Kronenansatz (35 % der Höhe) und keine Dächer (Grünkanal). Eine Figur kann deshalb anders beleuchtet wirken als der Boden unter ihr.
**Vorschlag:** gleiche Regeln in beiden, die Konstanten aus T5 teilen.

### T10 🟠 Zufall ohne Seed (M)
`Math.random` steht 38-mal in `src/game` und `src/world`. Physikänderungen lassen sich nicht mit demselben Spielverlauf vergleichen.
**Vorschlag:** eine kleine Zufallsquelle mit Seed (`src/engine/rng.js`) und `?seed=` für Tests. Optik-Zufall (Partikel) darf frei bleiben.

### T11 🟠 Hymne (4 MB) im Precache (S)
`audio/hymne.mp3` steht in `sw-files.js`. Jede PWA-Installation lädt 4 MB, bevor das Spiel offline geht.
**Vorschlag:** aus dem Precache nehmen (beim ersten Abspielen speichert der Service Worker sie ohnehin) oder auf die gespielten 10 bis 20 Sekunden kürzen und neu kodieren (etwa 0,3 MB).

### T12 🟠 Jahreszeit-Shader auf allen Kacheln (S)
`seasonal()` läuft im Kachel-Shader überall, wo Vegetation erkannt wird, auch Kilometer entfernt. Die Wirkung endet erst bei 900 m (`tree`-Faktor), die Rechenarbeit nicht.
**Vorschlag:** früher Ausstieg über die Entfernung vor den Texturzugriffen. Während des Flugs aus dem All (`u_holes` aus) die Jahreszeit erst ab etwa 2 km Höhe einschalten.

### T13 🟢–🟠 Spiel-Canvas in voller Auflösung (M)
`#screen` wird jedes Bild in Gerätepixeln neu gezeichnet, auch wenn sich wenig bewegt. Auf hochauflösenden Tablets (DPR 2 bis 3) kostet das Akku.
**Vorschlag:** nur bei Bedarf (nach T4). Etwa die Textebene seltener neu zeichnen oder die Spielebene auf DPR 2 begrenzen.

### T14 🟢 Veraltete Dokumente (S)
`README.md` (englisch, nur Halle, „Inline Hockey“), `HANDOVER.md` („Version 24“), `SPEC.md` (Phasenplan der Halle), `docs/VISUELLE_NEUAUSRICHTUNG.md` (Comic-Stil, verworfen).
**Vorschlag:** README neu und kurz auf Deutsch mit Verweisen auf `docs/`. HANDOVER durch ARCHITECTURE und PROJECT_AUDIT ersetzen. VISUELLE_NEUAUSRICHTUNG mit einem Hinweis „verworfen“ versehen oder in `docs/archiv/` verschieben. Löschen nur nach Absprache.

### T15 🟢 Reste und doppelte Kleinigkeiten (S)
- `<canvas id="gl">` in `intro.html` (Luftbild-Intro, entfernt).
- `tools/intro/__pycache__/court_glb.cpython-313.pyc` ist eingecheckt; `__pycache__/` in `.gitignore`.
- `court_glb.py` schreibt noch `flecken.png`, das nicht mehr gebraucht wird.
- `window.app` ist immer gesetzt, obwohl der Kommentar `?debug` verlangt (`src/main.js`).
- Alte Pixel-Variante des Boni in `src/world/rink.js` (`venue: 'boni'`) und Einstellung „Spielort“ der Halle: begrifflich mit dem echten Ort verwechselbar. Behalten, aber als „Halle: Draußen-Optik“ benennen, oder entfernen (nach Absprache).
- Rauschfunktionen in mehreren Shadern.

### T16 🟢 Drei Speicherschemata (S)
`inline-hockey:*` über `engine/storage.js`, dazu `boniWeather` und `boniCesiumToken` direkt. Für Spielstand und Album (Phase 2) braucht es einen Ort.
**Vorschlag:** alles über `engine/storage.js`, Präfix `borstenboom:` mit Übernahme der alten Schlüssel. Token bleibt getrennt (Geheimnis, in der App in SharedPreferences).

### T17 🔴 Signaturschlüssel nicht übergeben (S)
Der Release-Schlüssel der Android-App liegt nur in der Arbeitsumgebung. Ohne ihn muss die App vor jedem späteren Update deinstalliert werden. Steht schon in der Roadmap.

---

## T18–T24 (neu am 30.11.)

Beschreibung, Fundstellen und Vorschläge: [review/STAND-124-150.md](review/STAND-124-150.md), Befunde R1–R8.

---

## Risiken außerhalb des Codes

| Risiko | Wirkung | Umgang |
|---|---|---|
| Cesium ion Community: 1 000 Sitzungen im Monat, nur nicht-kommerziell (seit Stand 87 nur noch für den Zugang zu den Google-Kacheln) | Bei mehr Spielern fallen die Google-Kacheln weg; die Welt selbst läuft ohne sie | Nutzung im Cesium-Konto beobachten; Testplatz als vollwertiger Rückfall |
| Google-3D-Kacheln: Bedingungen, Verfügbarkeit, Aufnahmestand | Kulisse kann sich ändern oder wegfallen | Ortsdaten (LGLN) unabhängig halten; Testplatz und Luftbild-Boden als Rückfall |
| Öffentliches Repository | Namen von Kindern weltweit lesbar | siehe [GAME_DESIGN.md](GAME_DESIGN.md) Abschnitt 11 |
| Open-Meteo ohne Schlüssel | Ratenbegrenzung, Ausfall | Rückfall „Sonne“ ist vorhanden; letzte Werte merken |
