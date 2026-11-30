# Teilsysteme von TAUWETTER

Aus dem Code abgeleitet (Bestandsaufnahme 30.11.2026, `forscher`), nicht aus Wunschgrenzen. `src/` hat rund 25 000
Zeilen JavaScript; vom Einstieg `welt.html` sind 130 von 137 Dateien erreichbar. Besitzer: `FILE_OWNERSHIP.md`.

| # | Teilsystem | Kern (Dateien) | ~Zeilen | Besitzer |
|---|---|---|---|---|
| S1 | **Welt-Shell 3D**: Ansichten, Kamera, Zoom, Anflug, Titel, Frame-Schleife | `welt.html`, `src/drei/welt3.js`, `src/drei/welt3/*`, `src/drei/anflugvideo3.js`, `src/welt/{rig,iso,anflug,anflugvideo,planer,bild}.js` | 2 900 | **lead** (`welt3.js`), rendering (Kamera-Mathematik) |
| S1b | **Oberfläche und Bedienung**: Rahmen, Menü, Hilfe, Kameraleiste, Gamepad, Touch, HUD | `css/**`, `src/welt/{rahmen,bedienung,steuerpult,zoomstufen}.js`, `src/ui/**` | 900 | **ui** |
| S2 | **Stadt und Geometrie**: weiße Stadt, Häuser, Boden, Bäume, Autos, Schatten, Kacheln | `src/drei/{stadt3,haeuser3,boden3,autos3,fenster3,schatten3,schmuck3,figuren3,kacheln3}.js`, `src/welt/{haeuser,boden,bodenzier,baeume,autos,bibliothek,gebacken,pixelboden,hindernisse,schmuck}.js`, `src/bau/haus.js` | 5 300 | **rendering** (Darstellung), welt (Bestand des Viertels) |
| S3 | **Viertel-Leben**: Passanten, Verkehr, Szenen, Nachmittag, Jahreszeit | `src/welt/{passanten,verkehr,szene,jahreszeit,nachmittag,spieler}.js`, `src/drei/passanten3.js` | 1 250 | **welt** |
| S4 | **Wetter, Licht, Schnee**: Schneedecke, Sturm, Tauen, Umgebung, Oberfläche | `src/drei/{schnee3,sturm3,winter3,umwelt3,erde3}.js`, `src/intro/environment.js`, `src/game/surface.js` | 1 100 | **rendering** (Bild), welt (Zustand, Jahreszeit) |
| S5 | **Geschichte und Familie**: Familienmodell, Baukasten, Dialoge, Regie, Aufträge, Spielstand, Kapitel, Hannover-Orte | `src/rpg/**`, `src/drei/{geschichte3,wohnzimmer3}.js`, `locations/boni/geschichte/**`, `locations/boni/hannover/**` | 3 500 | **story** |
| S6 | **Match in der Welt** | `src/drei/{spiel3,puck3}.js` | 300 | **gameplay** |
| S7 | **Hockey-Halle**: Spiel, KI, Schiedsrichter, Turnier, Menüs, Eingabe | `src/game/**`, `src/scenes/**`, `src/world/**`, `src/input/**`, `src/main.js`, `src/config.js`, `index.html` | 7 900 | **gameplay** |
| S8 | **Engine** (gemeinsam): Canvas, Schrift, Zeichnen, Palette, Speicher, Vollbild | `src/engine/**` (ohne `audio.js`), `src/settings.js` | 900 | rendering; `settings.js`: lead |
| S9 | **Klang**: Musik, Muster, Spielereignisse, Halle-Geräusche | `src/klang/**`, `src/drei/musik3.js`, `src/engine/audio.js`, `labor/**`, `audio/**` | 750 | **audio** |
| S10 | **Assets und Pixelkunst** (SpriteCook): Manifest, Freigabe, Bausätze | `assets/**`, `tools/assets/**`, `tools/backen/**`, `art/**`, `docs/art/**` | – | **art** (Pipeline; die Bildwahl trifft der Besitzer) |
| S11 | **Geodaten und Ort-Pipeline** | `locations/boni/{ort.js,flugweg.js,geo/**}`, `tools/{ort,stadt,schnee,intro}/**`, `src/welt/{utm,luftbild,kachelwahl}.js` | – | **geo** |
| S12 | **Shell, Offline, Android** | `sw.js`, `sw-files.js` (erzeugt), `tools/app/**`, `android/**`, `manifest*.webmanifest`, `src/app/**`, `src/native/**` | 200 | lead |
| S13 | **Diagnose** | `src/diag/**`, `tools/diag/**` | 450 | qa |
| S14 | **Altlast CesiumJS** | `welt-cesium.html`, `src/welt/welt.js`, `src/welt/{spuren,wolken,figurenschatten,geraeusche,leistung}.js`, `tests/e2e/welt.spec.mjs` | 2 000 | Rückbau als eigene Aufgabe (lead) |
| S15 | **Tests und CI** | `tests/**`, `playwright.config.mjs`, `tools/test/**`, `.github/workflows/**` | – | **qa** (Unit-Tests eines Moduls: dessen Besitzer) |

## Abhängigkeiten

```mermaid
graph LR
  S1[S1 Welt-Shell<br/>welt3.js] --> S2[S2 Stadt]
  S1 --> S3[S3 Viertel-Leben]
  S1 --> S4[S4 Wetter]
  S1 -. buehne V2 .-> S5[S5 Geschichte]
  S1 --> S6[S6 Match in der Welt]
  S1 --> S1b[S1b Oberfläche]
  S6 -->|lädt dynamisch| S7[S7 Halle]
  S7 -. BONI_3D V1 V11 .-> S1
  S7 -. BONI_3D.klang .-> S9[S9 Klang]
  S5 --> S4
  S2 --> S10[S10 Assets]
  S1 --> S10
  S1 --> S11[S11 Geodaten]
  S2 --> S8[S8 Engine]
  S7 --> S8
  S12[S12 Shell] --> S1
  S14[S14 Altlast] -. nutzt .-> S2
  S14 -. nutzt .-> S3
```

Die stärkste Kopplung: `welt3.js` importiert rund 50 Module (43 Kanten nach `src/welt/`, 16 nach `src/rpg/` über
`geschichte3.js`). Die Halle ist mit der Welt **zur Laufzeit** über `globalThis.BONI_3D` verbunden, nicht über
Importe (`src/scenes/rink.js`, `src/main.js`, `src/config.js`).

## Heiße gemeinsame Dateien

Diese Dateien berühren mehrere Teilsysteme. Je Aufgabe arbeitet genau **ein** Agent darin, Änderungen an ihren
Verträgen gehen über die Leitung (`AGENT_COORDINATION.md`).

| Datei | warum heiß |
|---|---|
| `src/drei/welt3.js` | seit Stand 157 763 Zeilen (Bau der Welt, Bildschleife); Teile in `src/drei/welt3/` (Zustand, Kamera, Ferne, Eingabe, Start, Bühne); Verträge V1, V2, V4, V5, V9, V10, V13 |
| `welt.html` | DOM-IDs des Rahmens (V13), Versionsnummer `Stand N`, Skript-Reihenfolge (V1) |
| `src/drei/geschichte3.js` | Gegenstück zu `buehne` (V2), Testhaken (V4) |
| `assets/manifest.json` | alle Asset-IDs (V9), Freigaben |
| `sw-files.js` | erzeugt; jede neue Datei ändert sie (V15) |
| `src/settings.js`, `src/engine/storage.js` | Einstellungen und Speicher aller drei Welten (V16) |
| `src/scenes/rink.js`, `src/main.js`, `src/config.js` | Halle und Welt teilen sie (V1, V10, V11) |
| `css/rahmen.css`, `src/welt/rahmen.js` | der Rahmen beider Welten |
| `locations/boni/ort.js`, `geo/rahmen.json` | Platzmaße und Ursprung (V14) |
| `tests/e2e/geschichte.spec.mjs` | greift über den Testhaken V4 in welt3 und geschichte3 |
