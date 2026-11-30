# Erzähl-Rollenspiel: Datenschema (Version 1)

Stand 131 · 30.11.2026. Der Kern liegt in `src/rpg/` (rein, getestet in `tests/rpg.test.mjs`), die Daten unter
`locations/boni/geschichte/`. Daten sind **nie Code**: keine Ausdrücke, kein `eval`, keine Funktionsaufrufe.
Datenschutz: keine echten Namen; die Kinder heißen Kind A und Kind B, den Namen gibt man auf dem Gerät.

## Figuren (`figuren.json`, Version 2)

```jsonc
{ "version": 2,
  "paletten": { "haar": { "blond": ["#d9a441"] }, "jacke": { "blau": ["#4f8fd6", "#2f64a8", "#1f3f6e"] }, "muetze": { … } },
  "figuren": {
    "kind_a": { "anzeige": "Kind A", "spielbar": true, "mehrfach": false, "groesse_m": 1.35,
                "bild": { "winter": "character.kind-a.winter", "hockey": "character.kind-a.hockey" },
                "animationen": { "laufen": { "winter": "character.kind-a.winter" }, "stehen": { "hockey": "character.kind-a.hockey" } },
                "portraets": { "neutral": "ui.portrait.kind-a" },          // Ausdruck → Bild; nur, was es als Bild gibt
                "aussehen": { "jacke": { "quelle": ["#e17f36", "#c15e1a", "#8e3c12"], "standard": "orange",
                                         "quelle_bild": { "ui.portrait.kind-a": ["#e18437", "#d67528", "#bf5911"] } } } },
    "eigenes": { "anzeige": "Eigenes Kind", "spielbar": true, "mehrfach": true, "basis": ["kind_a", "kind_b"],
                 "editor": { "name": true, "basis": true, "haar": true, "jacke": true, "muetze": true },
                 "editor_spaeter": ["frisur", "gesicht", "augen", "kleidung_form", "zubehoer"] } } }
```
- **Register** (`figurenRegister`): `get`, `spielbare`, `animation(id, art, kleid)`, `portraet(id, ausdruck)` (sonst
  neutral, sonst null), `ausdruecke(id)`, `paletten`. **Prüfung** (`fehlerFiguren(daten, hatAsset)`): fehlende Bilder,
  Paletten, Standardfarben, Grundfiguren.
- **Aussehen** (`aussehenVon(register, figur, aussehen, bild)`): die Grundfigur und die Farbersetzungen für ein Bild,
  hell zu hell, dunkel zu dunkel. Ein eigenes Kind ist eine Grundfigur mit eigenen Farben; Frisur, Gesicht, Augen,
  Kleidungsform und Zubehör brauchen eigene Bilder und stehen unter `editor_spaeter`.
- **Ausdrücke** sind Einträge in `portraets`, kein Code. Fehlt einer, zeigt die Dialogbox den neutralen; fehlt auch
  der, nur den Namen (kein Ersatzbild in fremdem Stil).
- **Spieler** (`mitspieler(stand, register)`): Plätze 1 und 2 (`MAX_SPIELER`), `setze(platz, { figur, name, aussehen })`
  prüft Figur, Platz und Aussehen; Namen ohne `{ } < >`; gespeicherte Plätze mit unbekannter Figur fallen weg
  (`verworfen`) und das Spiel fragt neu.
- **Platzhalter**: `{player.name}` und `{spieler.name}` (Spieler 1), `{player1.name}`, `{spieler2.name}` …,
  `{figur.mama.name}`.

## Gespräche (`dialoge/<id>.json`)

```jsonc
{ "id": "prolog.zuhause", "version": 1, "start": "kind_001", "nodes": {
  "kind_001": {
    "sprecher": "spieler1",            // spieler1, spieler2 oder eine Figur-ID
    "ausdruck": "gelangweilt",         // Schlüssel in portraets
    "text": { "de": "Mama? …" },       // oder ein einfacher String; Platzhalter {spieler1.name}, {spieler2.name}, {figur.mama.name}
    "wenn": { "flag": "x" },           // sonst wird der Knoten übersprungen (entlang seines weiter)
    "setze": { "flags": { "x": true }, "werte": { "mut": "+1" }, "beziehungen": { "mama": "+1" } },
    "ereignis": { "typ": "figurwahl", "platz": 1 },  // für Welt und Anzeige
    "wartet": true,                    // anhalten, bis die Anzeige fortsetzen() ruft
    "weiter": "mama_001",              // oder [{ "wenn": {…}, "ziel": "a" }, { "ziel": "b" }]
    "wahl": [{ "text": { "de": "Ja" }, "ziel": "ja_001", "wenn": {…}, "setze": {…} }] } } }
```
- Knoten-IDs sind fest; die Reihenfolge in der Datei spielt keine Rolle. Ein Gespräch kann an jedem Knoten beginnen
  (`ab`), so lässt es sich wieder betreten.
- `fehlerDialog()` prüft vor dem Lauf: Start, Ziele, Sprecher, Bedingungen. Zur Laufzeit wirft nichts; ein fehlender
  Knoten beendet das Gespräch mit einer Meldung in der Konsole.
- Ereignisse auf dem Bus: `dialog_knoten`, `dialog_ereignis` (mit den Feldern von `ereignis`), `dialog_wahl`,
  `dialog_ende`.

## Bedingungen

| Form | wahr, wenn |
|---|---|
| `{ "flag": "n" }` | Flag gesetzt |
| `{ "nicht": B }`, `{ "und": [B, …] }`, `{ "oder": [B, …] }` | logisch |
| `{ "wert": ["n", ">=", 3] }`, `{ "beziehung": ["mama", ">", 0] }` | Vergleich `== != < <= > >=` |
| `{ "auftrag": ["id", "offen" \| "aktiv" \| "erledigt"] }` | Stand eines Auftrags |
| `{ "wetter": "snow" }`, `{ "tageszeit": ["nacht", "abend"] }` | Welt |
| `{ "spieler": 2 }`, `{ "figur": [1, "kind_b"] }` | wer spielt |
| `{ "fund": "roter_ball" }` | gefunden |

Unbekanntes ist falsch und wird von `fehlerBedingung()` gemeldet.

## Aufträge (`auftraege.json`)

```jsonc
{ "version": 1, "auftraege": { "prolog.roter_ball": {
  "titel": { "de": "Ein seltsames Leuchten" },
  "ziele": [ { "id": "boni", "text": { "de": "Erreiche den Boni." }, "bei": { "typ": "ort_erreicht", "ort": "boni" }, "optional": false } ],
  "belohnung": { "flags": { … }, "funde": ["roter_ball"], "kapitel": 1 } } } }
```
- Ziele nacheinander; ein optionales darf übersprungen werden. Erfüllt wird ein Ziel durch ein Weltereignis auf dem
  Bus: `sende('welt', { typ: 'ort_erreicht', ort: 'boni' })`. Gestartet durch `auftrag_start` (auch aus einem
  Gespräch). Es meldet `auftrag_gestartet`, `ziel_erledigt`, `auftrag_erledigt`.

## Spielstand (nur Gerät, `inline-hockey:spielstand`)

```jsonc
{ "version": 2,
  "spieler": [{ "platz": 1, "figur": "eigenes", "name": "…", "aussehen": { "basis": "kind_b", "haar": "blond" } }],   // bis zu 2
  "zuhause": null,                                                              // auf dem Gerät gewählt
  "welt": { "kapitel": 0, "tag": 1, "flags": {}, "werte": {}, "beziehungen": {}, "funde": [], "getaut": [{ "id": "mittelkreis", "mitte": [0, 0], "radius": 9 }], "wetter": null },
  "auftraege": { "prolog.roter_ball": { "aktiv": true, "ziel": 2, "erledigt": ["losgehen"], "fertig": false } },
  "dialoge": { "verlauf": [], "wahl": {} } }
```
- Version 2 (Stand 131): jeder Spieler hat `aussehen`, dazu `einstellungen`; Version 1 wird migriert.
- Neue Version: eine Migration in `MIGRATIONEN` (`spielstand.js`). Ein Stand, der nicht lesbar oder neuer ist, wird
  unter `spielstand.alt` aufgehoben und nie stillschweigend überschrieben.
