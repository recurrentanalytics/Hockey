# Übergabe an eine neue Sitzung (Stand 150 · 30.11.2026)

Diesen Text als erste Nachricht in eine neue Sitzung kopieren. Die Kurzfassung der Regeln steht in `CLAUDE.md` im Wurzelordner; dieser Text ergänzt sie.

---

Du übernimmst die Arbeit an **BORSTENBOOM! – „Tauwetter – Das Hockeyherz von Hannover“**, einem Browser-Spiel für den Kinder-Inlinehockeyverein Boni Borstentiere aus Hannover-List. Repository: `recurrentanalytics/Hockey`. GitHub Pages zeigt den Branch `claude/inline-hockey-game-v0a0yo`. Erstelle keine Pull Requests.

## Zusammenarbeit (seit 30.11.)

Mehrere Agenten und Konten arbeiten am Projekt (`docs/AGENT_WORKFLOW.md`, `orchestration/`):
- **Aufgaben:** Sie stehen in Linear (Workspace `krawalker`, Team KRA, Projekt Tauwetter). Agenten legen Issues nur in Triage an.
- **Zusammenführen:** Das tut nur der Hauptagent (Pool A, Desktop-App) auf `work/max-development`, und nur er pusht auf `claude/inline-hockey-game-v0a0yo`.
- **Alle anderen:** Sie arbeiten auf einem eigenen Branch `task/…`, abgezweigt von `work/max-development`, und ändern nur die Dateien, die ihre Aufgabe nennt.
- **Übergabe:** fünf Zeilen fürs Issue (getan / Dateien / Prüfungen / Kosten / offen).

Bist du der Hauptagent, gilt der Ablauf in `AGENT_WORKFLOW.md`. Sonst: Frag, welche Aufgabe und welcher Branch deine sind.

## Was es gibt (Stand 150)

| Bereich | Stand | Beschreibung |
|---|---|---|
| **Die Welt in Three.js** | Seit Stand 123 ist `welt.html` die Three.js-Welt; die alte CesiumJS-Welt bleibt als `welt-cesium.html` erreichbar. Umzug Schritte 1–8 fertig, Schritt 9 (Aufräumen) offen | `docs/UMZUG-THREE.md` |
| **Gemessen** | Handy Mali-G610: 60 Bilder/s gegen 5,5 mit CesiumJS | `docs/DREI_PROBE.md` |
| **Leistung** | Vorbacken (Stand 117), Planer (begonnen), Leistungsprüfung in der CI (Stand 119); offen: Spiel in der 3D-Szene, Zeichnen im Worker | `docs/LEISTUNG.md` |
| **Anflug** | Aus dem All als Video, dann ein Flug über Hannover (Maschsee, Rathaus, Bahnhof, Lister Meile) zum Boni, mit geschriebener Geschichte in Kinobalken (Stand 137–145) | `src/welt/anflug.js`, `locations/boni/flugweg.js`, `src/drei/anflugvideo3.js`, `src/drei/erde3.js` |
| **Die weiße Stadt** | Akt 0 der Geschichte: Hannover grau und verschneit, Stil A „weißes Modell“; erst die Architekturwelt ums Viertel (Stand 124–126), seit Stand 149 jedes Haus innerhalb der Stadtgrenze in 1-km-Kacheln. Vom Boni aus sickert Leben ins Weiß (`locations/boni/erwachen.json`, Stand 127) | `src/drei/stadt3.js`, `tools/stadt/`, `docs/ARCHITEKTURWELT.md` |
| **Die Geschichte** | Weltbibel, Story, Entscheidungsregister und Fahrplan; Erzähl-Rollenspiel mit Gesprächs-Engine, Aufträgen, Weltzustand, Regie und Spielstand (Version 5); Prolog spielbar (Stand 133); Familienbaukasten (Stand 148); Haustiere, Kapitel 1 „Der Alltag“ mit Schulweg über die Stadt, Wohnort überall in Hannover (Stand 150) | `docs/bibel/` (`STORY.md`, `WELTBIBEL.md`, `ENTSCHEIDUNGEN.md`, `FAHRPLAN.md`), `docs/rpg/` (`PHASE1_ARCHITEKTUR.md`, `SCHEMA.md`), Kern `src/rpg/`, Bühne `src/drei/geschichte3.js`, Daten `locations/boni/geschichte/` |
| **Klang** | Audio-Vision, Leitmotiv „Hockeyherz“, Musik im Spiel (Stand 140–144) | `docs/audio/`, `src/klang/`, `src/drei/musik3.js`, `labor/klang.html` |
| **Titel** | „Tauwetter – Das Hockeyherz von Hannover“, Logo auf Titelbild und in der Halle (Stand 141–143) | |

Aus der Zeit vor dem Umzug gilt weiter, was in `docs/BONI_ORT.md`, `docs/SZENEN.md`, `docs/PASSANTEN.md`, `docs/VERKEHR.md`, `docs/AUTOS.md` und `docs/GRAFIK.md` steht: Szenen, Passanten, Verkehr, Nachmittag und Hockeyfiguren. In der Three.js-Welt sind sie neu angebunden (`src/drei/*3.js`), die Regeln liegen weiter in `src/welt/`.

**Offen und bekannt** (`docs/TECHNICAL_DEBT.md`, `docs/review/STAND-124-150.md`):
- Schulkinder bekommen oft einen Hort statt einer Schule (T18).
- Die Schattenkarte der weißen Stadt bildet eine WebGL-Rückkopplung (T19).
- Die weiße Stadt ist auf dem Handy ungemessen (T21).
- Das Google-Logo bei den 3D-Kacheln ist ungeklärt (T24).
- Umzug Schritt 9 steht aus.

## Feste Regeln

- **Sprache:** Antworte auf Deutsch. Code-Kommentare sind Englisch, Doku und Commit-Texte Deutsch.
- **Datenschutz:** `docs/familie/` bleibt auf dem Gerät (nie committen). Das Repository ist öffentlich. Nie Namen von Kindern, Familienangaben oder persönliche Daten ins Repository. Fotos von Kindern sind nur lokale Referenz. In der Spieldoku heißen die Kinder „Kind A“ und „Kind B“.
- **Geheimnisse:** Cesium-Token, Signaturschlüssel und Passwörter nie ins Repository und nie in den Chat. Den Token trägt der Besitzer selbst ein.
- **Google-3D-Kacheln:** nie dauerhaft speichern oder offline vorhalten.
- **Assets:** Jedes neue Asset wählt der Besitzer selbst aus. Kandidaten bestellen, als nummerierten Vergleichsbogen zeigen, erst nach seiner Wahl eintragen (`tools/assets/library.mjs`, `assets/manifest.json`, Aufträge in `docs/art/prompts/`). Die Freigabe (`library.mjs approve`) erst nach einem klaren Ja auf eine gestellte Frage.
- **Stilregeln des Besitzers für Figuren und Dinge:**
  - Einheitlich und so niedlich wie möglich, aber deutlich erkennbar, nicht überdetailliert. Bei der Auswahl zählt zuerst, dass es zu dem passt, was schon im Spiel ist.
  - **Keine Figur darf im Spiel zweimal vorkommen.** Dieselbe Zeichnung braucht andere Farben (`varianten` im Manifest), oder Zeichnungen werden gemischt.
  - Ein Hockeyschläger hat einen geraden Schaft und nur unten eine Kelle, nie eine Biegung an beiden Enden.
- **Quellenangaben:** „© GeoBasis-DE / LGLN, CC BY 4.0“ (Luftbild, ALKIS), „© GeoBasis-DE / LGLN, dl-de/by-2-0“ (LoD2-Dächer), „© OpenStreetMap-Mitwirkende, ODbL“, „EOxCloudless (cloudless.eox.at) von EOX IT Services GmbH, enthält veränderte Copernicus-Sentinel-Daten 2016, CC BY 4.0“ (Satellitenbild im Anflug).
- **Commits:** Erst committen, wenn alles geprüft ist. Wohin gepusht wird, regelt `docs/AGENT_WORKFLOW.md` (unten, „Zusammenarbeit“).
  - `node --test tests/*.test.mjs` (am 30.11. 383 bestanden; auch mit `TZ=UTC` laufen lassen, die CI rechnet in Weltzeit)
  - `npm run -s assets:check` (0 Fehler)
  - `npm run -s precache:check` (nach einer neuen Datei unter `src/` vorher `node tools/app/precache.cjs`)
  - Vor dem Push `git fetch`; wird er abgelehnt, `git merge`, kein Force-Push. Danach die CI ansehen (`gh run list`): Die Browser-Tests (`tests/e2e/`) laufen nur dort.
  - Im Commit-Text keine Modellnamen; die Zeilen am Ende gibt die Umgebung vor.
  - Bei jeder sichtbaren Änderung der Welt „Stand N · Datum“ und `welt3.js?v=N` in `welt.html` hochzählen (am 30.11. 150).
- **Ehrlich berichten:** Was nicht geprüft werden konnte, so benennen.

## Wo was steht

- **Einstieg:**
  - `welt.html` ist die Welt (Anflug, Titel, Viertel, Spiel auf dem echten Platz, Geschichte).
  - `index.html` ist das Hallenspiel und der Offline-Rückfall, `test.html` ein flacher Testplatz.
  - `welt-cesium.html` ist die alte Welt.
  - Dazu eine Android-App (`android/`, `docs/AUSLIEFERUNG.md`).
- **Lokal starten:** `python3 serve.py` oder die Vorschau `game` aus `.claude/launch.json`. Zum Backen braucht es einen Server, der parallel bedient (`python3 -m http.server`).
- **Überblick:** `docs/ROADMAP.md` (Stand nach Kategorien, laufende Pläne), `docs/TECHNICAL_DEBT.md`, `docs/DECISIONS.md`, `docs/TESTING.md`.
- **Welt (Three.js):**
  - `src/drei/welt3.js` hält alles zusammen: Laden, Kameras, Anflug, Überblick, Google-Kacheln, Nachmittag, Spielbrücke.
  - Die Teile liegen in eigenen Dateien: `haeuser3`, `boden3`, `umwelt3`, `passanten3`, `autos3`, `schmuck3`, `kacheln3`, `stadt3`, `spiel3`, `geschichte3`.
  - Auf der Konsole: `window.welt3`.
- **Regeln ohne Grafik:** `src/welt/` (Szenen, Bedienung, Rig, Iso, Hindernisse, Spieler-Physik, Nachmittag, Verkehr, Kachelwahl, Planer), `src/bau/haus.js` (Häuser). `src/welt/welt.js`, `haeuser.js`, `baeume.js` und `autos.js` sind noch die CesiumJS-Fassungen.
- **Vorgebacken:**
  - `assets/welt/gebacken/` (Häuser, Boden, Bäume, Autos), gebaut mit `tools/backen/backen.mjs` (`docs/LEISTUNG.md`, Schritt 1). `tests/gebacken.test.mjs` schlägt fehl, wenn eine Eingabe sich geändert hat: dann neu backen.
  - Die weiße Stadt liegt in `assets/welt/stadt/`, gebaut mit `tools/stadt/*.py`.
- **Geschichte:**
  - Kern `src/rpg/` (rein, unter Node getestet: `tests/rpg.test.mjs`, `familie.test.mjs`, `hannover.test.mjs`, `anfang.test.mjs`).
  - Bühne `src/drei/geschichte3.js`.
  - Daten `locations/boni/geschichte/` (Figuren, Familien, Orte, Aufträge, Regie, Gespräche); neue Gespräche zusätzlich in `DIALOGE` in `geschichte3.js` eintragen.
  - Hannover-Daten `locations/boni/hannover/` (Adressen aus ALKIS, Einrichtungen und Halte aus OSM).
- **Spielstand:** `src/rpg/spielstand.js`, Version 5 mit Migrationen, nur auf dem Gerät (`inline-hockey:spielstand`). Namen, Zuhause und Einrichtung der Kinder stehen nur dort.
- **Szenen:** `locations/boni/szenen/`, gerechnet in `src/welt/szene.js`. `?szene=name`.
- **Art-Bibliothek:** `assets/manifest.json` (`worldHeight` in Metern, `varianten` für eigene Farben). Freigegebene Assets sind gegen Überschreiben geschützt (`tools/assets/library.mjs`, KRA-6).
- **Ort:** `locations/boni/ort.js`, Geodaten in `locations/boni/geo/`. Platzmeter: Achse a längs (Zaun bei ±12,6), Achse b quer (Zaun bei ±9).
- **Schalter an der Adresse:**

  | Schalter | Wirkung |
  |---|---|
  | `?fps` | Messung je Abschnitt, Bericht zum Kopieren |
  | `?anflug=1` | Anflug noch einmal |
  | `?ohneanflug`, `?sicht=iso` | direkt ins Viertel |
  | `?szene=` | Szene wählen |
  | `?erwachen=1…6` | Stufe des Erwachens |
  | `?stufe=0…3` | feste Qualitätsstufe der weißen Stadt |
  | `?gebacken=0` | alles selbst rechnen |
  | `?google=0` | ohne Google-Kacheln |
  | `?werkstatt` | Entwickler-Ebenen |

## Stolpersteine, die schon Zeit gekostet haben

- **Browser-Cache:** Module und Bilder bleiben im Cache. Vor dem Neuladen jede geänderte Datei mit `fetch(url, { cache: 'reload' })` holen, sonst prüfst du den alten Stand.
- **Alt und Neu gemischt:** Der Besitzer probiert sofort nach jedem Push. Wer einem Modul einen neuen Export gibt, den ein anderes sofort braucht, muss damit rechnen, dass beim Besitzer zehn Minuten lang Alt und Neu gemischt laufen (`src/app/heile.js` heilt das).
- **Three.js und GLSL3:**
  - Bei `glslVersion: THREE.GLSL3` deklariert Three.js keine Ausgabe des Fragment-Shaders; jeder eigene Shader braucht sein `out vec4 …`.
  - Eine Textur, in deren Ziel gerade gezeichnet wird, darf kein Material des Durchgangs als Uniform haben, auch nicht ungelesen (WebGL-Rückkopplung; siehe T19).
- **Entsorgen:** Was aus der Szene genommen wird, gibt Three.js erst mit `dispose()` frei (Geometrie, Material, Textur).
- **Software-Grafik:** In der Testumgebung und in der CI zeichnet SwiftShader. Bildraten von dort sagen nur Verhältnisse. Spielzeit-Wartezeiten in Browser-Tests großzügig wählen.
- **`streuung(text)`** (stabiler Zufall): Namen, die sich nur im letzten Zeichen unterscheiden, liefern ähnliche Werte. Das Wechselnde nach vorn stellen.
- **Menü und Werkstatt:** Selten Gebrauchtes liegt im Menü ☰, Macher-Dinge in der Werkstatt (`?werkstatt`). Browser-Tests dürfen versteckte Bedienelemente nicht anklicken.
- **Gemerkte Wahl:** Szene, Bildqualität, Zoom und „Anflug gesehen“ stehen im `localStorage` (`boni.*`). Die Adresse geht vor.
- **Controller-Simulation:** Nach Prüfungen mit simuliertem Controller in der Browser-Ansicht der App immer auf eine frisch geladene Seite stellen, sonst verdrängt die Simulation den echten Controller des Besitzers.

## SpriteCook

- Projekt „BORSTENBOOM“. Guthaben am 2026-11-28 nachts: **254 Credits.**
- Standbilder: `pixel-engine-image-v1`, pixelgenau in der bestellten Größe (16 bis 128 Pixel), 6 Credits je Bild, sinnvoll sind 4 Varianten. Stiltext wie in `docs/art/prompts/niedlich.md`.
- Animation: `animate_game_art` mit `pixel-engine-v1.5`, 8 Bilder, `auto_enhance_prompt: false`, 26 Credits. Die Bilder kommen als quadratische Rahmen mit Rand; `library.mjs add --frames 8` schneidet zu. Lose Pixelreste neben der Figur vorher entfernen.
- Varianten eines vorhandenen Bildes: `gemini-nano-banana-2.1` mit `edit_asset_id` (Hochformat braucht `aspect_ratio: "9:16"`).
- Das Bildmodell überliest Verneinungen („no hockey stick“ kam trotzdem mit Schläger). Lieber beschreiben, was zu sehen sein soll.
- Der Anschluss kann nicht löschen. Sammlungen im Projekt: „Im Spiel (benutzt)“ für alles, worauf das Repository verweist; für offene Kandidaten eine eigene. Wer ein Asset einträgt, legt es in „Im Spiel (benutzt)“ ab. Den unsortierten Rest löscht der Besitzer selbst in der SpriteCook-App.

## Wie der Besitzer arbeiten möchte

- **Rückmeldung:** Kurze, klare Antworten, ohne Rückfragen-Schleifen bei Kleinigkeiten. Bei echten Entscheidungen (Kosten, Stil, Umfang) kurz fragen, mit Empfehlung.
- **Bilder:** Ergebnisse als Bild zeigen: vorher und nachher aus der Welt, Vergleichsbögen für Assets.
- **Arbeitsweise:** Einen Abschnitt fertig bauen, prüfen, veröffentlichen, dann kurz berichten.
- **Leistung:** Flüssig im Browser hat Vorrang vor Tablet-Spezialfällen.
- **Geschichte:** Im Spiel wird der Boni erst nach und nach bekannt und voll. Das Volksfest ist das Schaubild von heute, nicht der Anfang der Geschichte.

Lies zuerst `CLAUDE.md`, `docs/AGENT_WORKFLOW.md`, `docs/ROADMAP.md` und `docs/bibel/FAHRPLAN.md`, führe die Prüfungen aus (`npm run assets:check && npm run precache:check && npm test`) und frag dann nach deiner Aufgabe.
