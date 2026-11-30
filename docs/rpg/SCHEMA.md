# Erzähl-Rollenspiel: Datenschema (Version 1)

Stand 133 · 30.11.2026. Der Kern liegt in `src/rpg/` (rein, getestet in `tests/rpg.test.mjs`), die Daten unter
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
  `{figur.mama.name}`; das Geschwisterkind `{geschwister.name}`; Pronomen und Rolle eines Spielers oder des
  Geschwisterkinds: `{spieler1.er}`, `.ihn`, `.ihm`, `.sein` (groß: `{geschwister.Er}`), `{spieler1.rolle}`.
- **Familie** (`familie: { kinder: [kind_a, kind_b], eltern: [mama, papa] }`, je Kind `rolle` und `pronomen`): Kind A
  und Kind B sind Geschwister. Allein gespielt bleibt das andere Kind als Figur in der Geschichte (Sprecher
  `geschwister`), zu zweit ist es Spieler 2 (`geschwister()` in `figuren.js`). Ein eigenes Kind nimmt den Platz seiner
  Grundfigur ein (großer Bruder oder kleine Schwester); das andere Kind bleibt. Den Namen des Geschwisterkinds gibt man
  bei der Figurenwahl auf dem Gerät.

## Gespräche (`dialoge/<id>.json`, Version 1)

Ein kleines, vollständiges Beispiel: `dialoge/beispiel.json` (nicht Teil der Geschichte). Die Engine
(`src/rpg/dialog.js`) kennt keine Mission und keine Welt; sie liest Daten, prüft Bedingungen, setzt Folgen und
reicht Aktionen als Ereignisse weiter.

```jsonc
{ "id": "prolog.zuhause", "version": 1, "start": "kind_001",
  "unterbrechbar": false,              // darf man das Gespräch mit Escape verlassen? (auch je Knoten)
  "nodes": {
  "kind_001": {
    "sprecher": "spieler1",            // spieler1, spieler2, geschwister, eine Figur-ID; ohne: Erzähler
    "ausdruck": "gelangweilt",         // Schlüssel in portraets; fehlt das Bild, der neutrale
    "text": { "de": "Mama? …", "en": "…" }, // oder ein String; fehlt die Sprache: Deutsch
    "wenn": { "flag": "x" },           // sonst wird der Knoten übersprungen (entlang seines weiter)
    "setze": { "flags": { "x": true }, "werte": { "mut": "+1" }, "beziehungen": { "mama": "+1" } },
    "aktionen": [{ "typ": "kamera", "cue": "nah_mama" }], // aus der festen Liste unten; "ereignis": {…} ist die alte Form für eine
    "wartet": true,                    // anhalten, bis die Anzeige fortsetzen() ruft (Figurenwahl, Kamerafahrt)
    "weiter": "mama_001",              // oder [{ "wenn": {…}, "ziel": "a" }, { "ziel": "b" }]
    "wahl": [{ "text": { "de": "Ja" }, "ziel": "ja_001", "wenn": {…}, "setze": {…} }] } } }
```

- **Knoten:** IDs sind fest, die Reihenfolge in der Datei egal. Ein Knoten ohne Text und ohne Wahl ist eine Weiche
  (oder trägt nur Aktionen) und wird durchlaufen, außer er `wartet`. Antworten mit `wenn` erscheinen nur, wenn es gilt
  (etwa `{ "spieler": 2 }`).
- **Platzhalter** (`geschichtenText`): die der Figuren (oben), dazu `{wert.schneemaenner}` und `{beziehung.papa}`.
  Alles andere wird „…“; nichts wird ausgewertet.
- **Art** des Gesprächs: ohne Angabe ein Gespräch in der Dialogbox (hält das Spiel an); `"art": "beilaeufig"`: was das
  Kind unterwegs sagt, als Sprechblase über ihm, das Spiel läuft weiter, die Zeile verblasst (nur für Unwichtiges).
- **Aktionen** (`AKTIONEN`, dieselben für Gespräche und Regie): `figurwahl {platz}`, `auftrag_start {id}`,
  `welt {ereignis, …}` (geht als Weltereignis `{ typ: ereignis, … }` auf den Bus, Aufträge hören es),
  `kamera {cue}` (`zuhause`, `iso`, `hinter_figur`, `puck`, `mittelkreis`), `wetter {sturm, sekunden}` (0 … 1; 0
  heißt Stille, kein Schnee mehr), `taue {id, mitte, radius}` (der Schnee schmilzt, im Weltzustand gemerkt),
  `finde {ding}`, `dialog {id, ab}`, `szene {was, …}` (`SZENE`: `leuchten {stufe}`, `spur {sichtbar}`,
  `graben {an}`, `aufheben {an}`, `puls`, `familie {wo}`, `ende`), `animation {figur, name}`,
  `ort_freischalten {ort}`, `erwachen`. Eine neue Art ist eine Zeile in `AKTIONEN` (oder `SZENE`) und ihr Handler im
  Adapter (`src/drei/geschichte3.js`); was sie in der Welt tut, entscheidet nur der Adapter. Animation, Ort und
  Erwachen sind noch nur angekündigt.
- **Bus:** `dialog_knoten`, `dialog_aktion` (je Aktion, mit ihren Feldern), `dialog_ereignis` (dasselbe, alter Name),
  `welt`, `dialog_wahl`, `dialog_ende`, `dialog_abbruch` (mit `zustand`).
- **Wieder betreten, speichern:** `starteDialog(d, { ab: knotenId })` beginnt an einem Knoten;
  `zustand()` gibt `{ dialog, knoten, wartet, verlauf }`, `starteDialog(d, { zustand })` setzt dort fort, ohne Folgen
  und Aktionen des Knotens noch einmal auszuführen. Der Adapter hält ein offenes Gespräch unter `dialoge.offen`.
- **Prüfung vor dem Lauf** (`fehlerDialog(d, { sprecher, ausdruck })`): Version, Start, Ziele von `weiter` und
  `wahl`, unbekannte Sprecher, Ausdrücke ohne Bild (nur ein Hinweis), Bedingungen, unbekannte Aktionen und fehlende
  Felder, leere Knoten. Zur Laufzeit wirft nichts; ein fehlender Knoten beendet das Gespräch mit einer Meldung in der
  Konsole, eine unbekannte Aktion wird nicht weitergereicht.

### Die Dialogbox (`dialogBox` in `src/rpg/anzeige.js`)

- Großes Porträt, Name, Text mit Schreibmaschine; Sprecherart als `data-art` (`figur`, `spieler`, `erzaehler`).
- Erster Druck zeigt die ganze Zeile, der zweite geht weiter; Leertaste, Enter oder die Tasten aus
  `einstellungen.tasten` (Codes wie `"KeyE"`); Tippen oder Klicken auf den Kasten. Antworten: Pfeile und Enter, Tippen.
- Tempo `einstellungen.texttempo` (Zeichen je Sekunde, 0: sofort); bei „Bewegung reduzieren“ steht der Text sofort.
- Nichts verschwindet von selbst; Escape verlässt nur, wo `unterbrechbar` gilt.
- Fehlt jedes Porträt, nur der Name (`ohneBild`). Neue Ausdrücke sind neue Einträge in `portraets`, kein Code.

## Orte (`orte.json`, Version 1)

```jsonc
{ "version": 1,
  "orte": { "zuhause": { "ort": [-150, 3.4], "radius": 7, "geraet": true }, "boni": { "ort": [0, 0], "radius": 26 } },
  "familie": { "tuer": { "mama": [-1.4, 2.3], "kind_a": [-0.5, 1.1] }, "entgegen": { "geschwister": [4.4, -0.9] } },
  "spur": [[-147, 2], …, [0, 0]],
  "entdeckungen": [{ "id": "wehe", "ort": [-139, -1.5], "radius": 2.4, "form": "wehe", "groesse": 2.6,
                     "aktion": "springen", "dialog": "prolog.unterwegs", "ab": "wehe_001" }] }
```
- Platzmeter `[a, b]` (`rahmen.json`), der Mittelpunkt des Platzes ist `[0, 0]`.
- **Zuhause:** im Repository ein neutraler Platz, nie eine Adresse. Das echte Zuhause legt man auf dem Gerät fest
  (Menü, „Zuhause hierher legen“; `spielstand.zuhause`); die Familie steht relativ dazu, die rote Spur beginnt dort.
- **Entdeckungen:** `form` (`wehe`, `schrank`, `bank`, `wall`), `aktion` (`springen`, `ansehen`, `werfen`): mit der
  Aktionstaste (Leertaste, Enter, A am Pad) oder dem Knopf unten in der Mitte. Nur an echten Dingen, nie an Gedenksteinen
  (geprüft in `tests/rpg.test.mjs`, ebenso, dass Zuhause, Familie und Spur nicht in Häusern liegen und die Spur
  begehbar ist).

## Regie (`regie/<id>.json`, Version 1)

Wann etwas geschieht (`src/rpg/regie.js`). Ein Takt hat einen Auslöser, eine Bedingung und Aktionen (oben):

```jsonc
{ "id": "prolog", "version": 1, "takte": [
  { "id": "wind", "bei": { "art": "ort", "ort": "sturm" }, "wenn": { "nicht": { "fund": "roter_puck" } }, "merken": false,
    "aktionen": [{ "typ": "wetter", "sturm": 0.45, "sekunden": 6 }, { "typ": "dialog", "id": "prolog.unterwegs", "ab": "wind_001" }] } ] }
```
- **Auslöser** (`bei.art`): `start`, `ort` (betreten), `verlassen` (nach dem Betreten), `ereignis`
  (`{ typ }`: ein Weltereignis; `{ name, … }`: ein anderes, etwa `dialog_ende` mit `dialog`), `sturm` (Sekunden
  im starken Sturm), `nach` (Sekunden nach einem anderen Takt).
- Jeder Takt feuert einmal. `merken` (Vorgabe): im Weltzustand als Flag `regie.<id>`, auch nach dem Neuladen erledigt;
  `merken: false`: nach dem Neuladen wieder (Sprechblasen, das Wetter des Wegs).
- `fehlerRegie()` prüft Auslöser, Orte, Aktionen, Szenen, Gespräche und Knoten, doppelte IDs.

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
- Version 2 (Stand 131): jeder Spieler hat `aussehen`, dazu `einstellungen` (`texttempo`, `tasten`); Version 1 wird
  migriert. `dialoge.offen` (Stand 132): ein offenes Gespräch, das beim nächsten Start dort weitergeht.
  `geschichte.ort` (Stand 133): wo das Kind unterwegs war; `zuhause`: das echte Zuhause, nur auf dem Gerät.
- Neue Version: eine Migration in `MIGRATIONEN` (`spielstand.js`). Ein Stand, der nicht lesbar oder neuer ist, wird
  unter `spielstand.alt` aufgehoben und nie stillschweigend überschrieben.
