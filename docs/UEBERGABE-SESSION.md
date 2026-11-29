# Übergabe an eine neue Sitzung (Stand 2026-11-29, „Stand 72“)

Diesen Text als erste Nachricht in eine neue Sitzung kopieren.

---

Du übernimmst die Arbeit an **BORSTENBOOM!**, einem Browser-Spiel für den Kinder-Inlinehockeyverein Boni Borstentiere aus Hannover-List. Repository: `recurrentanalytics/Hockey`, öffentlicher Branch `claude/inline-hockey-game-v0a0yo` (GitHub Pages zeigt ihn). Arbeite und pushe nur auf diesem Branch, erstelle keine Pull Requests.

## Dein Auftrag

Der Plan „Belebtes Viertel“ (`docs/ROADMAP.md`) ist mit Stand 44 in allen sieben Schritten gebaut. Was es gibt und wo es beschrieben ist:

| Schritt | Beschreibung |
|---|---|
| Szenen-Baukasten mit Schlüsseln `besetzung`, `reaktionen`, `schmuck`, `fahrzeuge`, `passanten` | `docs/SZENEN.md` |
| Boden mit Kleinteilen, Wetter und Nachtlicht, freigegeben | `docs/BODEN.md` |
| Festschmuck und Buden fürs Volksfest | `docs/SZENEN.md` |
| Parkende Autos und Fahrräder als Modelle mit SpriteCook-Seiten | `docs/AUTOS.md` |
| Passanten mit Tagesplänen, Tauben fliegen auf | `docs/PASSANTEN.md` |
| Fahrende Autos; nachts und bei Regen weniger draußen | `docs/VERKEHR.md` |
| Fenster und Laternen abends | `docs/BODEN.md` |
| Geräusche | `docs/GERAEUSCHE.md` |

Mit Stand 48 und 49 kam die Inszenierung dazu: Fahrkamera tiefer und näher mit Zoom, runde Fenster in Bäumen vor der Figur, Schatten für alle Sprites, Abendrot und Lichtkegel unter Laternen, Wolken, Autodächer mit Details, Schnee als Decke, Auswärtstrikot bei ähnlichen Farben, Rasenstreifen als Vorgärten. Beschrieben in `docs/BONI_ORT.md`, Abschnitt „Inszenierung“.

Mit Stand 61 gibt es die **Hockeyfiguren aus der Bibliothek**: Feldspieler und Torhüter als bestellte Zeichnung, eine für alle Teams, die Teamfarben tauscht das Spiel (`src/world/pixelfiguren.js`, Werkzeug `tools/assets/hockeyfiguren.mjs`, Beschreibung `docs/art/prompts/hockey.md`). Vom Besitzer am 2026-11-29 freigegeben; seit Stand 66 spielen sie überall.

Mit Stand 62 haben die **Passanten Ansichten von hinten und vorn** (`docs/art/prompts/passanten.md`, `ansicht()` in `src/welt/passanten.js`). Freigegeben mit Stand 66.

Mit Stand 63 kam die zweite Lichtrunde: Wolkenschatten, Scheinwerfer der fahrenden Autos, Spiegelstreifen bei Regen, Fernsehlicht hinter Fenstern (`docs/BONI_ORT.md`, letzter Abschnitt).

**Zum Prüfen des Wetters von Hand:** `welt.umwelt.set({ mode: 'pick', look: 'rain', season: 'sommer', hour: 23 })`. Die Jahreszeiten heißen deutsch (`SEASONS` in `environment.js`), die Wetterlagen `sun, partly, clouds, rain, snow, fog`. Ein falscher Schlüssel fällt still auf „Sonne, 15 Uhr“ zurück.

Mit Stand 64 gibt es den **Kalender** (`locations/boni/szenen/kalender.json`, `docs/SZENEN.md`): Lichterketten im Advent, Kürbislaternen Ende Oktober (`prop.kuerbis`).

Mit Stand 65 halten die neuen Torhüter eine Kelle (im Spiel gezeichnet, `docs/art/prompts/hockey.md`).

**Freigaben:** Mit Stand 66 hat der Besitzer Hockeyfiguren, Passanten-Ansichten und Kürbis freigegeben. Offen sind nur noch `character.skater.skate` und die Fassaden-Bausätze.

Mit Stand 67 liest das Spiel Controller so vorsichtig wie die Welt (`docs/BONI_ORT.md`, „Controller im Spiel“): Achsen mit schiefer Ruhelage, unberührte Meldungen und eine gehaltene Taste steuern nicht mehr mit. **Am echten Controller des Besitzers noch nicht bestätigt.**

Mit Stand 68 heilt sich eine Seite selbst, wenn nach einem Update alte und neue Skripte nicht zusammenpassen (`src/app/heile.js`, `docs/BONI_ORT.md`, letzter Abschnitt). **Lehre:** Der Besitzer probiert sofort nach jedem Push. Wer einem Modul einen neuen Export gibt, den ein anderes sofort braucht, muss damit rechnen, dass beim Besitzer zehn Minuten lang Alt und Neu gemischt laufen.

Mit Stand 69 zeigt der Anflug echte Satellitenbilder bis kurz vor der Ankunft, die Figuren laden vor dem Spielstart, und unten links steht eine Controller-Marke (`docs/BONI_ORT.md`, letzter Abschnitt). **Nach Prüfungen mit simuliertem Controller in der Browser-Ansicht der App immer auf eine frisch geladene Seite stellen**, sonst verdrängt die Simulation den echten Controller des Besitzers.

Mit Stand 70 gibt es **Grafik B zum Testen**: die Welt in isometrischer Pixel-Optik (orthografische Kamera mit 2:1-Treppe, grobe Pixel, Farbpass mit Kontur; `docs/GRAFIK.md`, `src/welt/iso.js`, Knopf „Isometrisch (B)“ oder `welt.html?grafik=iso`). Die Entwurfsdatei einer früheren Sitzung dazu kam nie im Repository an; B ist neu aufgesetzt. Der Besitzer hat sich für die **echte 2D-Pixel-Engine mit einer festen Blickrichtung** entschieden. Vorgabe des Besitzers: **nichts neu erzeugen, alles Vorhandene nutzen.** Seit Stand 72 backt die vorhandene 3D-Welt die Kulisse, und eine 2D-Bühne zeichnet darauf Figur, Menge und Passanten mit den vorhandenen Sprites und Regeln (`welt.html?pixel=1`, `src/pixel/`, `docs/PIXELWELT.md`, dort auch, was noch fehlt).

Mit Stand 74/75 laufen die Wechsel zwischen der 3D-Welt und Grafik B weich über das Kamera-Rig (`src/welt/rig.js`). B zeichnet seit Stand 75 ohne eigenen Farbpass und zoomt bis etwa 2,4 km. Die Pixelwelt (`?pixel=1`) ist gelöscht (`docs/GRAFIK.md`). Seit Stand 76 stehen die Ansichten (Fahren, Iso, Überblick) und eine Hilfe als Knöpfe im Bild. Auf Touch-Geräten gibt es ein Steuerkreuz; Entwickler-Ebenen liegen in der „Werkstatt“ (`?werkstatt`).

**Stand 80–83 (Sprint „echte Geräte und erster Nachmittag“):**
- **Messen:** `welt.html?fps` misst je Abschnitt (3D steht oder fährt, weit, Iso, Wechsel, Spiel); „Kopieren“ liefert einen Bericht; `&messfahrt` fährt die Runde von selbst (`docs/PERFORMANCE_TEST.md`, G).
- **Steuerkreuz:** sanftes Anfahren und Auslaufen, leuchtende Pfeile; Stellschrauben in `PAD` (`src/welt/bedienung.js`).
- **Auslieferung:** `docs/AUSLIEFERUNG.md`; `tools/android/build.sh` warnt bei Debug-Signatur und prüft den Vereinsschlüssel gegen `android/signatur.txt` (noch anzulegen).
- **Der Nachmittag:** `src/welt/nachmittag.js`. Herausforderung über `RinkScene({ regeln, schwierigkeit })` und `torGrenze` im Schiedsrichter. Spielstand im localStorage (`inline-hockey:nachmittag`).
- **Spieltest:** `docs/SPIELTEST.md`; `welt.html?spieltest` schreibt lokal eine Zeitleiste mit (📝).

**Stand 84, Leistung:** Außerhalb eines Spiels zeichnet die Welt jetzt jedes Bild; die alten Takte von 50/80/100 ms waren eingebautes Ruckeln. Die Bildstufen `voll`, `mittel` und `sparsam` stehen in `src/welt/leistung.js` und werden automatisch nach der Bildzeit gewählt; Handys beginnen bei `mittel`. Fest wählen kann man im Menü unter „Bildqualität“ oder mit `?stufe=`. Die Engpass-Suche läuft mit `?fps&messfahrt=engpass` (`docs/PERFORMANCE_TEST.md`, H). Gerätewerte stehen aus.

Frag den Besitzer, was als Nächstes kommt. Naheliegend:

- Hecken mit Höhe an den Vorgärten (heute ein flacher dunkler Saum).
- Im Spiel eine Kamera, die dem Geschehen leicht folgt; größere Figuren.
- Seit Stand 51 dreht die Fahrkamera mit der Figur (`DREHEN` in `src/welt/spieler.js`). Die Figur zeigt sich dabei von hinten, vorn oder der Seite (freigegeben mit Stand 52). Offen: ein weicher Übergang von der gedrehten Fahrsicht in die Spielkamera.
- Roadmap 0.4: Bildvergleich an festen Kameras.
- Leben im Erdgeschoss (Läden mit Schildern und Markisen, wo die Karte sie kennt, Türen, Blumenkästen): vom Besitzer gewünscht, noch nicht gebaut. Braucht neue Assets und einen Blick in die Kartendaten (`shop`, `amenity` in OpenStreetMap).

- Müllabfuhr als Ereignis. Der Eiswagen (Stand 45) ist noch der rosa Lieferwagen; er ist nicht im Bild geprüft und seine Melodie nicht angehört.
- Autos biegen ab, statt an Straßenenden auf- und abzutauchen.
- Passanten weichen einander und den Rädern aus.
- Front, Heck und Dach der Autos als Sprites.
- Die Geräusche anhören lassen.
- Die Fassaden-Bausätze freigeben lassen (mit Bild).

## Feste Regeln

- **Sprache:** Antworte auf Deutsch. Code-Kommentare sind Englisch, Doku und Commit-Texte Deutsch.
- **Datenschutz:** Das Repository ist öffentlich. Nie Namen von Kindern, Familienangaben oder persönliche Daten ins Repository. Fotos von Kindern sind nur lokale Referenz. In der Spieldoku heißen die Kinder „Kind A“ und „Kind B“.
- **Geheimnisse:** Cesium-Token, Signaturschlüssel und Passwörter nie ins Repository und nie in den Chat. Den Token trägt der Besitzer selbst ein.
- **Google-3D-Kacheln:** nie dauerhaft speichern oder offline vorhalten.
- **Assets:** Jedes neue Asset wählt der Besitzer selbst aus. Kandidaten bestellen, als nummerierten Vergleichsbogen zeigen, erst nach seiner Wahl eintragen (`tools/assets/library.mjs`, `assets/manifest.json`, Aufträge in `docs/art/prompts/`). Die Freigabe (`library.mjs approve`) erst nach einem klaren Ja auf eine gestellte Frage.
- **Stilregeln des Besitzers für Figuren und Dinge:**
  - Einheitlich und so niedlich wie möglich, aber deutlich erkennbar, nicht überdetailliert. Bei der Auswahl zählt zuerst, dass es zu dem passt, was schon im Spiel ist.
  - **Keine Figur darf im Spiel zweimal vorkommen.** Dieselbe Zeichnung braucht andere Farben (`varianten` im Manifest), oder Zeichnungen werden gemischt.
  - Ein Hockeyschläger hat einen geraden Schaft und nur unten eine Kelle, nie eine Biegung an beiden Enden.
- **Quellenangaben:** „© GeoBasis-DE / LGLN, CC BY 4.0“ (Luftbild, ALKIS), „© GeoBasis-DE / LGLN, dl-de/by-2-0“ (LoD2-Dächer), „© OpenStreetMap-Mitwirkende, ODbL“, „EOxCloudless (cloudless.eox.at) von EOX IT Services GmbH, enthält veränderte Copernicus-Sentinel-Daten 2016, CC BY 4.0“ (Satellitenbild im Anflug).
- **Commits:** Erst committen und pushen, wenn alles geprüft ist. Geprüftes ohne Rückfrage pushen.
  - `node --test tests/*.test.mjs` (heute 192 bestanden; auch mit `TZ=UTC` laufen lassen, die CI rechnet in Weltzeit)
  - `npm run -s assets:check` (0 Fehler)
  - `npm run -s precache:check` (nach einer neuen Datei unter `src/` vorher `node tools/app/precache.cjs`)
  - Vor dem Push `git fetch`; wird er abgelehnt, `git merge`, kein Force-Push. Danach die CI ansehen (`gh run list`): Die Browser-Tests (`tests/e2e/`) laufen nur dort.
  - Im Commit-Text keine Modellnamen; die Zeilen am Ende gibt die Umgebung vor.
  - Bei jeder sichtbaren Änderung der Welt „Stand N · Datum“ und `welt.js?v=N` in `welt.html` hochzählen (heute 60).
- **Ehrlich berichten:** Was nicht geprüft werden konnte, so benennen.

## Wo was steht

- **Einstieg:** Die nackte Adresse führt in die Welt (`welt.html`: Anflug, 3D-Viertel mit CesiumJS, Spiel auf dem echten Platz). `index.html` ist das Hallenspiel und der Offline-Rückfall, `test.html` ein flacher Testplatz. Dazu eine Android-App (`android/`).
- **Überblick:** `docs/ROADMAP.md`, `docs/BONI_ORT.md` (datierte Abschnitte zu allem, was in der Welt gebaut wurde), `docs/SZENEN.md`, `docs/art/README.md`, `docs/art/HAEUSER.md`, `docs/TESTING.md`.
- **Weltansicht:** `src/welt/welt.js`. Ebenen, Schatten, Himmel, Takt, Spielstart. Auf der Konsole: `window.welt`.
- **Szenen:** `locations/boni/szenen/` (`index.json`, `orte.json`, je Szene eine Datei), gerechnet in `src/welt/szene.js`, gezeichnet in `src/welt/bibliothek.js` (`placeLibrary`). Umschalten: Tafel, `?szene=name`, `window.welt.szene.setze(name)`. Das Spiel meldet Ereignisse über `globalThis.BONI_3D.ereignis` (`src/scenes/rink.js`); die Szene entscheidet, ob die Menge jubelt.
- **Art-Bibliothek:** `assets/manifest.json`. Dinge mit festem Ort (Bänke, Laternen, Bäume) tragen `place`; Figuren haben keinen Ort, sie stellt die Szene auf. `worldHeight` in Metern, `varianten` für eigene Farben, `huepft` für den Jubel.
- **Ort:** `locations/boni/ort.js`, Geodaten in `locations/boni/geo/`. Platzmeter: Achse a längs (Zaun bei ±12,6), Achse b quer (Zaun bei ±9).
- **Häuser:** Regeln in `src/bau/haus.js`, Adapter `src/welt/haeuser.js`, Bausätze `assets/welt/haeuser/bausaetze.json`. `tests/referenz/viertel.json` hält das Ergebnis fest; gewollte Änderungen schreibt `UPDATE_REFERENZ=1 node --test tests/viertel-referenz.test.mjs` neu.
- **Bäume:** `src/welt/baeume.js` (Jahreszeiten, Wiegen, fallendes Laub, Schattenwurf).
- **Maßstab** (`assets/welt/massstab.json`): Kulisse (Häuser, Boden) 12,5 Pixel je Meter; Bühne (Figuren, Möbel) 23; Bäume 9.
- **Schalter an der Adresse:** `?spuren=0`, `?pult` (zeigt die Rohdaten des Controllers), `?figurenschatten=0`, `?wolken=0`, `?preview=art` (auch wartende Assets), `?szene=`, `?sicht=schraeg|oben|spiel|platz|fahren`, `?ohneanflug`, `?fps`, `?schlagschatten=0`, `?baumschatten=0`, `?relief=0`, `?anbauten=0`.

## Stolpersteine, die schon Zeit gekostet haben

- **Browser-Cache:** Module und Bilder bleiben im Cache. Vor dem Neuladen jede geänderte Datei mit `fetch(url, { cache: 'reload' })` holen, sonst prüfst du den alten Stand.
- **Die Welt zeichnet nur auf Bedarf** (`requestRenderMode`). Bewegung gibt es nur, wenn ein Takt läuft: im Spiel 20 Bilder je Sekunde, beim Fahren 10, in den Übersichten keiner. Für kurze Bewegung `anstossen(ms)` in `welt.js`.
- **Sprites in Metern:** CesiumJS schneidet bei `sizeInMeters` die Höhe auf ganze Zahlen ab. Immer `tafelmass()` aus `src/welt/bild.js` nehmen.
- **Eigene Shader:** CesiumJS erkennt Normalen-Variablen am Namensteil `v_normal`. Für Schattenempfang braucht ein Shader `v_normalEC` und `v_positionEC`.
- **`streuung(text)`** (stabiler Zufall): Namen, die sich nur im letzten Zeichen unterscheiden, liefern ähnliche Werte. Das Wechselnde nach vorn stellen.
- **Menü und Werkstatt (seit Stand 78):** Die alte Tafel gibt es nicht mehr. Selten Gebrauchtes liegt im Menü ☰ oben rechts, Macher-Dinge in der Werkstatt (`?werkstatt`). Browser-Tests dürfen versteckte Bedienelemente nicht anklicken.
- **Gemerkte Szene:** Die Wahl im Menü steht im `localStorage` (`boni.szene`). `?szene=` geht vor.

## SpriteCook

- Projekt „BORSTENBOOM“. Guthaben am 2026-11-28 nachts: **254 Credits.**
- Standbilder: `pixel-engine-image-v1`, pixelgenau in der bestellten Größe (16 bis 128 Pixel), 6 Credits je Bild, sinnvoll sind 4 Varianten. Stiltext wie in `docs/art/prompts/niedlich.md`.
- Animation: `animate_game_art` mit `pixel-engine-v1.5`, 8 Bilder, `auto_enhance_prompt: false`, 26 Credits. Die Bilder kommen als quadratische Rahmen mit Rand; `library.mjs add --frames 8` schneidet zu. Lose Pixelreste neben der Figur vorher entfernen.
- Varianten eines vorhandenen Bildes: `gemini-nano-banana-2.1` mit `edit_asset_id` (Hochformat braucht `aspect_ratio: "9:16"`).
- Das Bildmodell überliest Verneinungen („no hockey stick“ kam trotzdem mit Schläger). Lieber beschreiben, was zu sehen sein soll.
- Der Anschluss kann nicht löschen. Sammlungen im Projekt: „Im Spiel (benutzt)“ für alles, worauf das Repository verweist; für offene Kandidaten eine eigene. Wer ein Asset einträgt, legt es in „Im Spiel (benutzt)“ ab. Den unsortierten Rest löscht der Besitzer selbst in der SpriteCook-App.

## Stand

**Heute erledigt (alles veröffentlicht, CI grün):**

- Schlagschatten der Häuser und Bäume, Himmel mit Atmosphäre, Dachüberstände, Balkone und Erker nach Regel.
- Bäume durchs Jahr mit weichen Übergängen, fallendes Laub, Zaun- und Netzschatten auf dem Platz.
- Elf animierte Figuren (Zuschauer und Tiere), alle freigegeben, jede in eigenen Farben.
- Szenen-Baukasten mit drei Szenen (leer, Alltag, Volksfest als Standard), Jubel der Menge bei Toren.

- Stand 74: Kamera-Rig (`src/welt/rig.js`), weicher Wechsel zwischen der 3D-Welt und Grafik B (Dolly-Zoom), Steuerung in Bildschirmrichtung und Sichtfreiheit in B, Baumschatten in B (`docs/GRAFIK.md`, `docs/KAMERA_AUDIT.md`).

**Nicht geprüft:**

- Jubel bei einem echten Tor im Spiel (das Ereignis wurde von Hand ausgelöst) und die Spielkamera mit voller Menge als Bild.
- Handy und Tablet, insgesamt und mit den gut 400 Figurenbildern des Volksfests.
- Echte Google-3D-Kacheln mit dem neuen Himmel und den Schatten.
- Die Android-App ist nicht neu gebaut.

**Offen neben deinem Auftrag:**

1. Der Besitzer hat den echten 8BitDo SN30 Pro per Bluetooth mit Stand 58 geprüft: „ALLES geht, auch die Steuerung.“ Die Schultertasten (Stand 59) sind nur mit einem nachgestellten Controller geprüft.
1. Nicht geprüft seit Stand 46: die neue Fahrkamera und der Zwei-Finger-Zoom auf Handy und Tablet; Wolken im Bild; Google-3D-Kacheln mit der neuen Kamera.
1. Nicht geprüft seit Stand 34: Handy und Tablet mit Autos, Passanten und Ton. Das Stehenbleiben der Passanten und Autos vor der Figur und das Auffliegen der Tauben sind nur im Code geprüft, nicht im Browser mit laufender Figur. In der Software-Grafik der Testumgebung dauert das Aufstellen der vielen umgefärbten Figuren über eine Minute.
2. Roadmap 0.4: automatischer Boni-Test mit Standbildern an festen Kameras (Wetter und Zeit dafür fest setzen).
3. Technische Schuld T5, Rest: `tools/intro/court_glb.py` und `shadow_casters.py` auf `tools/ort/ort.py` umstellen; die Türen des Platzes stehen doppelt in `court_glb.py` und `src/welt/hindernisse.js`.
4. Messung auf echten Geräten (macht der Besitzer mit `welt.html?fps`).
5. `character.skater.skate` wartet auf Freigabe.

## Wie der Besitzer arbeiten möchte

- **Rückmeldung:** Kurze, klare Antworten, ohne Rückfragen-Schleifen bei Kleinigkeiten. Bei echten Entscheidungen (Kosten, Stil, Umfang) kurz fragen, mit Empfehlung.
- **Bilder:** Ergebnisse als Bild zeigen: vorher und nachher aus der Welt, Vergleichsbögen für Assets.
- **Arbeitsweise:** Einen Abschnitt fertig bauen, prüfen, veröffentlichen, dann kurz berichten.
- **Leistung:** Flüssig im Browser hat Vorrang vor Tablet-Spezialfällen.
- **Geschichte:** Im Spiel wird der Boni erst nach und nach bekannt und voll. Das Volksfest ist das Schaubild von heute, nicht der Anfang der Geschichte.

Lies zuerst `docs/ROADMAP.md` (Abschnitt „Belebtes Viertel“), `docs/SZENEN.md` und `docs/art/README.md`, führe die Tests aus und fang dann mit Boden und Festschmuck an.
