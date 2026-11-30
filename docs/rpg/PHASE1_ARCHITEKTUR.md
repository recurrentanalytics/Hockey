# Erzähl-Rollenspiel, Phase 1: Bestandsaufnahme und Plan

Stand 30.11.2026 · Nur geprüft und geplant, nichts gebaut. Datenschutz: Die Namen der beiden Kinder und die Wohnadresse
stehen **nur auf dem Gerät** (Entscheidung des Besitzers vom 30.11.). Hier heißen sie Kind A, Kind B und „Zuhause“.

---

## 1. Architektur heute

| Seite | Einstieg | Rolle |
|---|---|---|
| `welt.html` | `src/drei/welt3.js` (930 Zeilen) | **die Welt** (Three.js, seit Stand 123): Viertel, weiße Stadt, Anflug, Nachmittag, Spiel auf dem Platz |
| `index.html` | `src/main.js` | die Halle: das Hockeyspiel mit Menüs, Turnier, Training |
| `welt-cesium.html` | `src/welt/welt.js` (1377 Zeilen) | alte CesiumJS-Welt, Rückfall, bekommt **kein** Rollenspiel |

`welt3.js` ist der Knoten: lädt Daten, baut die Szene, steuert Kamera, Figur, Wetter, Anflug und Nachmittag in einer
Funktion `main()`. Alles andere sind kleine Module, meist rein und unter Node getestet.

**Bausteine, an die das Rollenspiel andockt:**

| Bereich | Heute | Datei |
|---|---|---|
| Kamera | Ansichten Fahren, Iso, Überblick; **weicher Wechsel zwischen ihnen** (`fuehrung`, `fahrt`), Rig-Zustände `{ziel, kurs, neigung, breite, fov, ortho}` | `welt3.js` 368–410, `src/welt/rig.js` |
| Figur und Bewegung | eine Spielfigur, Physik `schritt(z, dt, baeume, welt)`, Hindernisse (Häuser, Zaun) | `src/welt/spieler.js`, `src/welt/hindernisse.js` |
| Figurenbild | Bildstreifen `character.skater.stride` (8 Bilder, Seite; hinten, vorn, iso nur in der Cesium-Welt), umgefärbt über Trikotfarben | `src/drei/figuren3.js`, `welt3.js` 299–302, 804–808 |
| Sprechen heute | Sprechblasen über Figuren im Nachmittag; Meldezeile `melde()`; Untertitel des Anflugs | `src/welt/nachmittag.js`, `src/welt/rahmen.js`, `src/welt/anflug.js` |
| Menü und Eingabe | Menü, Hilfe, Pad, Tasten, zwei Spieler im Match (P1/P2, Tastenbelegung) | `rahmen.js`, `bedienung.js`, `steuerpult.js`, `src/input/*` |
| Wetter | live, gewählt, „Damals“; Schnee und Regen als Teilchen, Wind, Farbstimmung, Schnee auf dem Boden | `src/intro/environment.js`, `src/drei/umwelt3.js`, `src/welt/bodenzier.js` |
| Story-Anfang | weiße Stadt (Stand 125), Akt 0 mit `?akt=0` (alles weiß, Winter), roter Ball mit Herzschlag (Stand 128), Anflugtext (10 Sätze) | `src/drei/stadt3.js`, `src/drei/ball3.js`, `anflug.js` |
| Erwachen | gemeinsamer Stand `erwachen.json`, Saum, Efeu, Pixel-Energie | `stadt3.js`, `locations/boni/erwachen.json` |
| Speichern | `src/engine/storage.js` (localStorage mit Präfix, wirft nie); Schlüssel `settings`, `bindings`, `nachmittag`, `tournament`; dazu eigene: `boniWeather`, `boni.anflug`, `boni.szene`, `boni.grafik`, `boniCesiumToken` | – |
| Planer | festes Zeitbudget je Bild für Hintergrundarbeit | `src/welt/planer.js` |
| Tests | 306 Unit-Tests (Node), 18 Browser-Tests (Playwright) inkl. Leistungsprüfung, CI auf jedem Push | `tests/`, `.github/workflows/ci.yml` |

## 2. Bestand an Figuren und Bildern

| Was | Stand |
|---|---|
| Spielfigur in der Welt | **eine** Figur: Chibi-Kind, grüner Helm, Borstentiere-Trikot, 8 Bilder Seite (+ hinten, vorn, iso) |
| Hockeyspieler, Torwart (Match) | 24 und 8 Posen, umgefärbt je Team |
| Zuschauerkinder | Bommelmütze, Zöpfe, Helm (der Herausforderer); je 8 Bilder in einer Pose |
| Erwachsene | Eltern mit Kaffee, Bart mit Kinderwagen, Oma, Opa, Jugend; Passanten mit drei Ansichten |
| **Porträts, Gesichtsausdrücke** | **keine.** Es gibt nirgends Porträts oder Ausdrucksbilder |
| Mama, Papa | **keine Bilder** |
| SpriteCook | Projekt „BORSTENBOOM“, Sammlungen „Im Spiel“, „Kandidaten Figuren“, „Kandidaten Jahreszeiten“ |

## 3. Die beiden Kinderfiguren (Kind A, Kind B)

**Gefunden: nichts.** Nicht im Spiel-Repository (alle Zweige), nicht in `boni-borstentiere-website`, nicht in
`game-experiments`, nicht unter den SpriteCook-Projekten, -Sammlungen und den 60 jüngsten Assets. Im Konzept stehen
nur „Kind A (Hockeyherz)“ und „Kind B (eigener Weg)“ (`docs/GAME_DESIGN.md` §5), ohne Bilder.

Möglich, dass gemeint ist:
- die **Spielfigur** mit grünem Helm (einziges Kind mit Laufbildern in mehreren Richtungen), oder
- zwei der **Zuschauerkinder** (Zöpfe, Helm), die aber nur eine Pose haben, oder
- Bilder, die außerhalb dieses Rechners liegen.

**Ohne eigene Bilder für Kind A und Kind B** (Laufen in vier Richtungen, Knien und Graben, Porträt mit Ausdrücken)
kann die Figurenwahl nur zwischen Farben derselben Figur wählen. Das ist die größte Lücke des Vorhabens.

## 4. Vorgeschlagene Architektur

Grundsatz: **eine reine Kernschicht ohne Browser** (unter Node testbar), **eine dünne Anzeige-Schicht** (DOM wie die
Menüs heute) und **ein Adapter** zur Welt. Alles redet über Ereignisse, nichts über Interna.

```
           Daten (JSON, versioniert)                  Gerät (nur lokal)
  locations/boni/geschichte/*.json             Namen, Zuhause, Aussehen, Spielstand
                 │                                         │
   ┌─────────────▼─────────────── src/rpg/ (rein, Node-Tests) ──────────────────┐
   │ ereignisse.js   kleiner Bus: an(name, fn), sende(name, daten)               │
   │ figuren.js      Register: Figuren aus Daten + Identitäten vom Gerät        │
   │ mitspieler.js   Spieler 1 und 2: Figur, Name, Eingabe, Lage, Zustand       │
   │ bedingung.js    sichere Bedingungen als JSON (kein eval)                    │
   │ dialog.js       Knoten mit festen IDs, Wahl, Bedingungen, Platzhalter       │
   │ auftraege.js    Aufträge, Ziele, Fortschritt, ereignisgesteuert             │
   │ weltzustand.js  Kapitel, Tag, Wetter, Schnee, getaute Stellen, Funde, Flags │
   │ spielstand.js   ein versionierter Spielstand, Migration, Speichern/Laden   │
   └───────────┬─────────────────────────────────────────────┬────────────────┘
               │ Ereignisse                                   │ Ereignisse
   ┌───────────▼────── src/rpg/ui/ (DOM) ──────┐   ┌──────────▼──── src/drei/geschichte3.js ─────┐
   │ dialogbox.js   Porträt, Name, Text, Wahl  │   │ Regie: Kamera-Hinweise → fahrt/Rig          │
   │ figurwahl.js   Figurenwahl, Editor        │   │ Welt: Wetter, Schnee, Tauen, Ball, Spur     │
   │ meldung.js     Mission, Ziel, Kapitel     │   │ Figur: Bild und Farben der gewählten Figur  │
   └───────────────────────────────────────────┘   │ Eingabe sperren während eines Gesprächs     │
                                                    └──────────────────────────────────────────────┘
```

- **Kein Spiel-Manager**: `welt3.js` startet nur `geschichte3.js`, so wie heute den Nachmittag.
- **Abhängigkeiten nur nach unten**: UI und Adapter kennen den Kern, der Kern kennt keinen von beiden.
- **Zwei Spieler**: `mitspieler.js` hat von Anfang an Plätze 1 und 2; die Welt zeigt vorerst nur Platz 1. Das Match
  kennt zwei Spieler schon (Tastenbelegung P1/P2) und wird wiederverwendet.
- **Zuhause**: im Repository ein neutraler Startpunkt irgendwo im Viertel, ohne Bezug zu einer echten Wohnung. Auf dem
  Gerät kann man ein Haus als Zuhause wählen; nur der Spielstand kennt es.
- **Stimme**: keine. Der Anflug wird reiner Text (heute sind zwei Sätze gesprochen); der Spielkommentar im Match ist
  **offen** (Frage an den Besitzer).

## 5. Datenmodell (Skizze)

```jsonc
// locations/boni/geschichte/figuren.json  (im Repository: Rollen, Bilder; keine echten Namen)
{ "version": 1, "figuren": {
  "mama":  { "anzeige": "Mama", "bild": "character.mama", "portraets": { "neutral": "…", "laechelnd": "…" } },
  "papa":  { "anzeige": "Papa", … },
  "kind_a": { "spielbar": true, "anzeige": "Kind A", "bild": "character.kind_a", "editor": ["haarfarbe", "muetze"] },
  "kind_b": { "spielbar": true, "anzeige": "Kind B", … } } }

// locations/boni/geschichte/prolog.rotball.json
{ "id": "prolog.zuhause", "version": 1, "start": "kind_001", "nodes": {
  "kind_001":  { "sprecher": "spieler1", "ausdruck": "gelangweilt", "text": { "de": "Mama? Papa? Mir ist langweilig." }, "weiter": "mama_001" },
  "mama_004":  { "sprecher": "mama", "text": { "de": "Wie sollen wir dich eigentlich nennen?" }, "ereignis": { "typ": "figurwahl", "platz": 1 }, "weiter": "kind_004" },
  "kind_004":  { "sprecher": "spieler1", "text": { "de": "Na gut. Dann gehe ich eben ein bisschen raus." },
                 "wenn": { "flag": "figur_gewaehlt" }, "ereignis": { "typ": "auftrag_start", "id": "prolog.roter_ball" } } } }

// Platzhalter: {spieler1.name}, {spieler2.name}; Bedingungen nur als JSON: {"flag": "x"}, {"var": ["schnee", ">", 0.5]},
// {"auftrag": ["prolog.roter_ball", "aktiv"]}, {"wetter": "snow"}, {"spieler": 2}, {"und": […]}, {"oder": […]}, {"nicht": …}

// Spielstand (nur Gerät): inline-hockey:spielstand
{ "version": 1, "spieler": [{ "platz": 1, "figur": "kind_a", "name": "…", "aussehen": { … } }],
  "zuhause": { "haus": "…", "lage": [e, n] },
  "welt": { "kapitel": 1, "tag": 1, "wetter": { … }, "getaut": [{ "mitte": [0, 0], "radius": 9 }], "funde": ["roter_ball"], "flags": { … } },
  "auftraege": { "prolog.roter_ball": { "ziel": 3, "erledigt": [1, 2] } },
  "dialoge": { "verlauf": [ … ], "wahl": { … } } }
```

## 6. Technische Risiken

1. **Bilder fehlen**: Kind A, Kind B, Mama, Papa; Porträts und Ausdrücke; Knien und Graben. Ohne sie kein
   glaubwürdiges Rollenspiel. Jedes neue Bild wählt der Besitzer (SpriteCook, Vergleichsblatt).
2. **`welt3.js` ist groß**: Das Rollenspiel muss als eigener Adapter daneben liegen, sonst wächst der Knoten weiter.
3. **Der Weg kann kurz sein**: Innerhalb des Viertels sind es nur wenige Straßen bis zum Platz. Der Schneesturm braucht
   eine Route mit Biegungen (die rote Spur), sonst ist die Mission in Sekunden vorbei.
4. **Schneesturm auf dem Telefon**: dichte Teilchen, Sicht, Verwehungen kosten Leistung; auf dem Telefon ist noch
   nichts davon gemessen.
5. **Akt 0 und das bunte Viertel**: Die Mission spielt im weißen Akt 0; das bisherige bunte Viertel muss für neue
   Spieler hinter dem Spielstand verschwinden, für die Prüfung erreichbar bleiben.
6. **Gemischte Stände auf GitHub Pages** (10 min Zwischenspeicher): Spielstand-Version und Migration müssen alte
   Module vertragen.
7. **Stimme**: Der Anflug spricht heute zwei Sätze; das Match kommentiert. Was davon bleibt, ist offen.

## 7. Plan in Phasen

| Phase | Inhalt | Ergebnis |
|---|---|---|
| 2 | **Kern** `src/rpg/`: Ereignisse, Figuren, Mitspieler, Bedingungen, Dialog, Aufträge, Weltzustand, Spielstand mit Migration; Schema-Prüfung der Daten | Node-Tests, nichts sichtbar |
| 3 | **Anzeige**: Dialogbox (Tippen, erst zeigen dann weiter, Wahl, Touch, Tastatur, weniger Bewegung), Figurenwahl, Meldungen | im Browser prüfbar mit Testdialog |
| 4 | **Bilder**: Vergleichsblätter für Kind A, Kind B, Mama, Papa, Porträts und Ausdrücke; der Besitzer wählt | Assets im Manifest |
| 5 | **Mission „Der rote Ball“**: Szenen A–F, Zuhause, Wechsel Iso → hinter der Figur, Schneesturm, rote Spur, Ankunft, Ausgraben, erstes Tauen am Mittelkreis, „Kapitel 1“ | spielbar, gespeichert |
| 6 | **Feinschliff und Messung**: Telefon, Tablet, Leistung in CI, Spielstand-Migration | gemessen |
| 7 | später: lokales Zusammenspiel zu zweit | – |

## 8. Was nicht kaputtgehen darf

- Das Hockeyspiel in Halle und Welt (Regeln, KI, Turnier, zwei Spieler, Tastenbelegung).
- Der Anflug (Video, Zeitleiste, überspringen) und der Titel mit „Losfahren“ und „Spiel starten“.
- Die Welt: weiße Stadt, Viertel, Schatten, Wetter, Passanten, Verkehr, Nachmittag mit Trikots.
- Die Geodaten und das Vorbacken (`gebacken.test.mjs`, `stadt.test.mjs`).
- Die Bedienung: Menü, Pad, Touch, Hilfe; die aufgeräumte Oberfläche (nichts ohne festen Platz).
- Leistung: Grenzen in CI (`tests/e2e/leistung.spec.mjs`), der Planer, die Qualitätsstufen.
- Offline-Liste (`sw-files.js`), Heilung gemischter Stände (`heile.js`), die Android-App.
- Datenschutz: keine Namen, Adressen, Fotos von Kindern im Repository.

## Stand der Phasen

- **Phase 2, Kern (Stand 129):** `src/rpg/kern.js`, `dialog.js`, `welt.js`, `figuren.js`, `spielstand.js`; Daten in
  `locations/boni/geschichte/`; Schema in `docs/rpg/SCHEMA.md`; Tests `tests/rpg.test.mjs`.
- **Phase 3, Anzeige (Stand 130):** `src/rpg/anzeige.js` und `css/rpg.css` (Dialogbox mit großem Porträt, Tippen und
  Weiter, Wahl mit Pfeilen; Figurenwahl mit drei Karten, laufender Vorschau, Name nur auf dem Gerät; Missionsmeldung),
  Adapter `src/drei/geschichte3.js`, in der Welt mit `?geschichte=1` (weißer Akt 0). Die gewählte Figur steht sofort in
  der Welt; ein gespeicherter Spielstand bringt dieselbe Figur zurück und spielt das Gespräch nicht noch einmal.
  Bilder: Kind A, Kind B (Winter laufend, Hockey), Mama, Papa (Welt), vier Porträts (je nur neutral).
- **Figurenidentität (Stand 131):** Register mit Animationen, Porträts und Aussehen; Editor für das eigene Kind;
  `{player.name}`; Spielstand Version 2.
- **Gesprächs-Engine (Stand 132):** `dialog.js` mit fester Aktionsliste (`AKTIONEN`, geprüft, nur weitergereicht),
  Sprecherarten (Figur, Spieler 1, Spieler 2, Erzähler), Unterbrechen und Fortsetzen aus dem Spielstand
  (`dialoge.offen`), Knoten ohne Text als Weiche, `{wert.x}` und `{beziehung.x}`. Die Dialogbox nimmt Tempo und
  Tasten aus `spielstand.einstellungen`, Escape verlässt ein Gespräch nur, wo es `unterbrechbar` ist. Beispiel:
  `dialoge/beispiel.json`, Testbühne `tests/e2e/dialog-buehne.html`, Browser-Tests `tests/e2e/dialog.spec.mjs`.
- **Das erste Abenteuer (Stand 133):** der ganze Prolog spielbar (`welt.html?geschichte=1`): vom Anflug über das
  rote Licht nach Hause, die Familie vor dem Haus (beide Kinder; das gewählte wird die Spielfigur, das andere bleibt
  Geschwisterkind), der Winterspaziergang, der Sturm (`src/drei/sturm3.js`: Flocken, Böen, Sicht, Wind als Geräusch),
  das Verirren, das rote Licht und die Spur, das Graben mit der Aktionstaste, die Stille, der getaute Mittelkreis
  (`src/drei/winter3.js`), der Puck in der Hand (`src/drei/puck3.js`), das Wiedersehen. Gesteuert von der Regie
  (`src/rpg/regie.js`, `regie/prolog.json`) und den Orten (`orte.json`). Die weiße Stadt hat nun das Durchsichtfenster
  um die Figur. Browser-Test: `tests/e2e/geschichte.spec.mjs`.
- **Aufträge, Weltzustand, Spielstand (Stand 134):** Aufträge mit Bedingungen, Scheitern, Wiederholen, Verlauf,
  Belohnungen und Folgeauftrag; der Prolog als `prologue.red_ball` und `prologue.homecoming`. Der Weltzustand kennt
  Mission, Uhr, Schnee, Entdecktes, Geborgenes, offene Bereiche, Antworten; `src/rpg/umwelt.js` hält die Schnittstellen
  für Tageszeit, Jahreszeit, allmähliches Tauen, Wetterübergänge und Veränderungen der Geschichte. Spielstand
  Version 3 mit Migration von 2, Sichern und Laden als Datei.
- **Noch nicht:** weitere Ausdrücke (Porträts) und Bilder fürs Knien, Graben und Tragen; Innenräume; eine eigene
  Steuerung für Spieler 2 (er läuft bisher mit); Kapitel 1 (das Erwachen des Boni durch Spielen).
