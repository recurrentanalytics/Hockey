# Dateibesitz

Jede Datei hat genau einen **Besitzer**. Andere Agenten lesen sie, ändern sie aber nur mit einem Auftrag der Leitung,
der das ausdrücklich nennt. **Gemeinsam** heißt: mehrere Teilsysteme hängen daran; dort arbeitet je Aufgabe genau ein
Agent, und Verträge ändern sich nur nach `AGENT_COORDINATION.md` (Vertragsänderung). Unit-Tests gehören dem Besitzer
des geprüften Moduls; die Prüfkette und die Browser-Tests gehören qa.

| Pfad | Besitzer | gemeinsam |
|---|---|---|
| `src/drei/welt3.js` (Verdrahtung, Bau der Welt, Bildschleife), `src/drei/welt3/{zustand,kamera,fern,eingabe,start}.js` | **lead** | **ja** (V1, V2, V4, V5, V9, V10, V13): Ansichten-Teile an rendering, Leben an welt, `buehne` an story nur per Auftrag |
| `src/drei/welt3/buehne.js` | **lead** | **ja** (V2): die Bühne der Geschichte; Wünsche von story per Auftrag |
| `welt.html`, `index.html` | ui (Struktur, Texte), lead (Versionsnummer, Skripte) | **ja** (V13, V1) |
| `welt-cesium.html`, `src/welt/welt.js`, `src/welt/{spuren,wolken,figurenschatten,geraeusche,leistung}.js` | lead (Rückbau) | Altlast |
| `css/rahmen.css`, `css/style.css`, `src/welt/{rahmen,bedienung,steuerpult,zoomstufen}.js`, `src/ui/**` | **ui** | ja (`rahmen.js` auch für die Altlast; `steuerpult.js` V6) |
| `css/rpg.css` | story | nein |
| `src/welt/{rig,iso,anflug,anflugvideo,planer,bild}.js`, `src/drei/anflugvideo3.js` | rendering (Kamera), geo (`anflug.js` Kurve, `flugweg.js`) | `anflug.js`: geo und rendering |
| `src/drei/{stadt3,haeuser3,boden3,autos3,fenster3,schatten3,schmuck3,figuren3,kacheln3,umwelt3,schnee3,sturm3,winter3,erde3}.js` | **rendering** | `stadt3.js` V5; `erde3.js` Ortsteil mit geo |
| `src/welt/{haeuser,boden,bodenzier,baeume,autos,bibliothek,gebacken,pixelboden,hindernisse,schmuck}.js`, `src/bau/**` | rendering | `hindernisse.js` auch story, welt |
| `src/welt/{passanten,verkehr,szene,jahreszeit,nachmittag,spieler}.js`, `src/drei/passanten3.js` | **welt** | `spieler.js` (Schritt) auch welt3 |
| `src/intro/environment.js`, `src/game/surface.js` | welt (Zustand) | ja (V12, Halle liest die Oberfläche) |
| `src/rpg/**`, `src/drei/{geschichte3,wohnzimmer3}.js`, `locations/boni/geschichte/**`, `locations/boni/hannover/**`, `docs/rpg/**`, `docs/bibel/**` | **story** | `geschichte3.js` (V2, V4), `rpg/spielstand.js` (V7) |
| `src/drei/{spiel3,puck3}.js`, `src/game/**`, `src/scenes/**`, `src/world/**`, `src/input/**`, `src/main.js`, `src/config.js` | **gameplay** | `scenes/rink.js`, `main.js`, `config.js` (V1, V10, V11) |
| `src/engine/**` (ohne `audio.js`) | rendering | ja (Halle und Welt) |
| `src/settings.js` | lead | **ja** (V16) |
| `src/klang/**`, `src/drei/musik3.js`, `src/engine/audio.js`, `labor/**`, `audio/**`, `assets/voice/**`, `tools/voice/**`, `docs/audio/**` | **audio** | `musik3.js` (V11) |
| `assets/**` (ohne `assets/welt/stadt/**`, `assets/welt/schnee/**`), `tools/assets/**`, `tools/backen/**`, `art/**`, `docs/art/**` | **art** | `assets/manifest.json` (V9): Einträge art, Integration lead |
| `assets/welt/stadt/**`, `assets/welt/schnee/**`, `locations/boni/{ort.js,flugweg.js,geo/**}`, `tools/{ort,stadt,schnee,intro}/**`, `src/welt/{utm,luftbild,kachelwahl}.js` | **geo** | `ort.js`, `geo/rahmen.json` (V14) |
| `sw.js`, `sw-files.js`, `tools/app/**`, `android/**`, `tools/android/**`, `manifest*.webmanifest`, `src/app/**`, `src/native/**`, `serve.py` | lead | `sw-files.js` nur über den Generator (V15) |
| `src/diag/**`, `tools/diag/**`, `tests/e2e/**`, `playwright.config.mjs`, `tools/test/**`, `.github/workflows/**` | **qa** | `tests/e2e/geschichte.spec.mjs` mit story |
| `tests/<modul>.test.mjs` | Besitzer des Moduls | – |
| `CLAUDE.md`, `docs/agenten/**`, `docs/AGENT_WORKFLOW.md`, `docs/DECISIONS.md`, `orchestration/**`, `opencode.json`, `.claude/**`, `package.json` | **lead** | ja |
| `docs/familie/**` | **niemand** | privat: nie lesen, nie committen |
