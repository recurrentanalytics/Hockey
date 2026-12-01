# Erzähl-Rollenspiel: Datenschema (Version 1)

Stand 134 · 30.11.2026. Der Kern liegt in `src/rpg/` (rein, getestet in `tests/rpg.test.mjs`), die Daten unter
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

## Familien (`familien.json`, Version 1; `src/rpg/familie.js`)

Eine Familie ist ein **Profil aus Daten**; jede Familienform ist nur andere Daten, kein Sonderfall im Code.

- `mitglieder`: je Mitglied eine **stabile ID** (`m1` …), `art` (`kind` oder `erwachsen`), `figur` (nur das Bild),
  `name` (leer: der Name der Figur), Kinder mit `alter` (3–14) und zwei `kaertchen` (Wesen: „traut sich was“, „sieht
  alles“ …), Erwachsene mit `anrede` („Mama“, „Papi“, „Oma“, ein Name), `pronomen` (`er`, `sie` oder `name`).
- `beziehungen`: gerichtete Kanten `{ von, zu, art }` mit `elternteil` (auch `adoptiv: true`), `stiefelternteil`,
  `grosselternteil`, `geschwister`, `halbgeschwister`, `stiefgeschwister`, `bezugsperson`. Biologie wird nicht
  gespeichert.
- `haushalt`: wer im Zuhause wohnt; `chronist`: wer die Chronik führt (sonst das erste Elternteil).
- Grenzen nur für Bild und Wohnzimmer: 1–4 Kinder, 1–6 Erwachsene im Haushalt.
- **Fähigkeiten** werden abgeleitet, nie gewählt (`faehigkeiten`): `klein` (≤ 7 Jahre), `stark` (≥ 11), `flink`,
  `spuernase`, `mutig`.
- Im Repository steht nur die **neutrale Standardfamilie** (Kind A, Kind B, Mama, Papa). Eine echte Familie ist ein
  Profil **auf dem Gerät**, nie im Repository.

**Der Familienbaukasten** (`src/rpg/baukasten.js`, in der Eröffnung statt der Kinderwahl): ein Familienfoto mit allen
Mitgliedern; ein Tipp öffnet eines (Bild und Farben, Name, Alter, zwei Wesenskärtchen, „man sagt er/sie/den Namen“, bei
Kindern Geschwister/Halb/Stief, bei Erwachsenen Anrede, was sie für die Kinder sind, adoptiert, wohnt bei uns,
Chronik); „+ Kind“, „+ Erwachsene“, Entfernen; „So, los!“ startet mit der gezeigten Familie. Eine geänderte Familie
bleibt **auf dem Gerät** (`inline-hockey:familien`, höchstens sechs) und öffnet beim nächsten Mal zuerst. Die Kanten
folgen den Wahlen (`baukastenKanten`). Gamepad: Zeilen hoch und runter, links und rechts ändern, A weiter.

**Rollen** in Gesprächen und Texten, vom spielenden Kind aus gesehen (`ladeFamilie().wer`): `elternteil`,
`elternteil.2`, `geschwister` (eines, das niemand spielt), `geschwister.juengstes`, `geschwister.aeltestes`,
`grosseltern`, `bezugsperson`, `chronist`, `erwachsen`, `kind.N`. Als Sprecher ist eine **Liste** eine Ersatzkette
(`["elternteil.2", "elternteil"]`: das zweite Elternteil, sonst das eine). Gibt es niemanden mit der Rolle, **fällt die
Zeile weg** (`starteDialog(…, { da })`). Platzhalter: `{eltern.anrede}` („Mama? Papa“, „Mama? Mami“, „Papa“),
`{<rolle>.name}`, `{<rolle>.anrede}`, `{<rolle>.er|ihn|ihm|sein}` (groß: `.Er` …), `{<rolle>.rolle}` („kleine Schwester“), `{kinder.namen}` („Mika, Ida und Ole“).
Bedingungen dazu: `{ "hat": "elternteil.2" }`, `{ "kinder": [">=", 2] }`, `{ "faehig": ["ich", "klein"] }`.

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
- **Aktionen** (`AKTIONEN`, dieselben für Gespräche und Regie): `figurwahl {platz}`, `kinderwahl` (der Anfang: das
  Kind und sein Geschwisterkind mit Aussehen, Name und Alter), `hauswahl` (der Anfang: welches Haus der Nachbarschaft
  das Zuhause ist, `src/rpg/wohnorte.js`; nur auf dem Gerät), `auftrag_start {id}`,
  `welt {ereignis, …}` (geht als Weltereignis `{ typ: ereignis, … }` auf den Bus, Aufträge hören es),
  `kamera {cue}` (`zuhause`, `iso`, `hinter_figur`, `puck`, `mittelkreis`), `wetter {sturm, sekunden}` (0 … 1; 0
  heißt Stille, kein Schnee mehr), `taue {id, mitte, radius}` (der Schnee schmilzt, im Weltzustand gemerkt),
  `finde {ding}`, `dialog {id, ab}`, `szene {was, …}` (`SZENE`: `leuchten {stufe}`, `spur {sichtbar, richtung?}` (`richtung: "heim"`: von
  Boni zur Tür gelesen), `graben {an}`, `aufheben {an}`, `puls`, `klang {name, mehr?}` (ein Moment für die Musik:
  `schritt`, `graben`, `fund`, `tauen`, `tuer`, `heimkehr`, `puls`), `familie {wo}` (`tuer`, `entgegen`: aus der Tür,
  `drinnen`: ins Haus, weg), `wohnzimmer {an}` (das Wohnzimmer der Familie,
  `src/drei/wohnzimmer3.js`; `an: false`: das Kind geht zur Tür hinaus), `ende`), `animation {figur, name}`,
  `ort_freischalten {ort}`, `erwachen`. Eine neue Art ist eine Zeile in `AKTIONEN` (oder `SZENE`) und ihr Handler im
  Adapter (`src/drei/geschichte3.js`); was sie in der Welt tut, entscheidet nur der Adapter. Animation, Ort und
  Erwachen sind noch nur angekündigt.
- **Neuladen (Stand 158):** ein offenes Gespräch (`stand.dialoge.offen`) wird nach dem Neuladen an seiner Zeile fortgesetzt
  (Aktionen der Zeile, außer `zeit` und `dialog`, laufen noch einmal); fehlt es, startet die Regie die Heimkehr neu
  (`heimkehr_wieder`). Aufträge mit `"still": true` zeigen beim Start keine Meldung. Kapitel 1 beginnt nach dem Prolog erst,
  wenn das Flag `kapitel1.frei` gilt (Adresse `?kapitel1`). `geschichte.musik` liefert `{ daten, sturm, stille, naehe, station }`.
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
| `{ "auftrag": ["id", "offen" \| "aktiv" \| "erledigt" \| "gescheitert"] }` | Stand eines Auftrags |
| `{ "wetter": "snow" }`, `{ "tageszeit": ["nacht", "abend"] }` | Welt |
| `{ "spieler": 2 }`, `{ "figur": [1, "kind_b"] }` | wer spielt |
| `{ "geborgen": "roter_puck" }` (auch `fund`), `{ "entdeckt": "roter_puck" }` | mitgenommen, gesehen |
| `{ "bereich": "boni_platz" }` | ein Bereich ist offen |
| `{ "kapitel": [">=", 1] }`, `{ "mission": "prologue.red_ball" }` | Stand der Geschichte |
| `{ "wahl": ["prolog.x.knoten", 0] }` | die Antwort, die in einem Gespräch gewählt wurde |

Unbekanntes ist falsch und wird von `fehlerBedingung()` gemeldet.

## Aufträge (`auftraege.json`, Version 2)

```jsonc
{ "version": 2, "auftraege": { "prologue.red_ball": {
  "titel": { "de": "Ein seltsames Leuchten" }, "art": "haupt",          // haupt: die laufende Mission; neben: daneben
  "ziele": [
    { "id": "leave_home", "text": { "de": "…" }, "bei": { "typ": "ort_verlassen", "ort": "zuhause" } },   // ein Weltereignis
    { "id": "follow_trail", "bei": { "typ": "spur_gefolgt" }, "optional": true },
    { "id": "find_glow", "wenn": { "entdeckt": "roter_puck" }, "melden": true } ],                     // eine Bedingung
  "scheitert": { "bei": { "typ": "…" } },                              // oder { "wenn": {…} }; wahlweise
  "wiederholbar": false,
  "belohnung": { "flags": {…}, "entdeckt": [], "geborgen": [], "oeffne": ["boni_mittelkreis"], "kapitel": 1, "folgt": "prologue.homecoming" } } } }
```
- `weg` (optional, ein Ortsname aus `orte.json`): wohin der Herzfaden (`src/drei/herzfaden3.js`) führt, solange das Ziel gilt; ohne `weg` führt er zum Ort eines Ziels `ort_erreicht`. Die Regie-Aktion `spur` (sichtbar, Richtung `heim`) schaltet ihn auf die Spur zum Boni bzw. zurück zur Tür.
- Ziele nacheinander; ein optionales darf übersprungen werden, ein späteres Ereignis überspringt nie ein nötiges.
  Erfüllt durch ein Weltereignis auf dem Bus (`sende('welt', { typ, … })`) oder eine Bedingung (geprüft bei jedem
  Ereignis und mit `pruefe()`).
- Der Verwalter (`auftraege()` in `src/rpg/welt.js`) kennt keine Gespräche und keine Anzeige: gestartet wird mit
  `starte(id)` oder dem Ereignis `auftrag_start`; er meldet `auftrag_gestartet`, `ziel_erledigt`, `auftrag_erledigt`,
  `auftrag_gescheitert`. Was davon zu sehen ist, entscheidet der Adapter (Ziele mit `melden`).
- **Verlauf**: jede Änderung mit Tag und Stunde (`verlauf`, im Spielstand `auftragsverlauf`, höchstens 400 Einträge).
- **Prolog**: `prologue.red_ball` (Haus verlassen, roter Spur folgen (optional), Boni erreichen, das Leuchten finden,
  ausgraben, das Erwachen sehen), danach `prologue.homecoming` (mitnehmen, nach Hause, der Familie zeigen). Der Ball
  der ersten Fassung ist ein Puck; die ID bleibt.
- `fehlerAuftraege()` prüft Ziele ohne Ereignis und Bedingung, doppelte IDs, Folgeaufträge, Bedingungen.

## Weltzustand (`weltzustand()` in `src/rpg/welt.js`, im Spielstand `welt`)

```jsonc
{ "kapitel": 0, "mission": "prologue.red_ball", "tag": 1, "stunde": 15, "wetter": "ruhig", "schnee": 1,
  "getaut": [{ "id": "mittelkreis", "mitte": [0, 0], "radius": 9, "ziel": 11, "je_stunde": 0.5 }],   // Platzmeter
  "entdeckt": ["roter_puck", "bank"], "geborgen": ["roter_puck"], "offen": ["boni_mittelkreis"], "veraendert": [],
  "flags": {}, "werte": {}, "beziehungen": {}, "wahlen": { "beispiel.papas_theorie.papa_002": 1 } }
```
- Getaute Stellen werden nie aus Versehen kleiner; mit `ziel` und `je_stunde` tauen sie weiter, wenn Spielstunden
  vergehen (`vergehe(stunden)`; Aktion `zeit { vergehe | stunde }`). Gezeichnet auf dem Pixelboden der Welt, nur dort
  (kein zweites Spielfeld); der Rest des Viertels bleibt gefroren (`schneeBei(ort)`).
- **Schnittstellen für später** (`src/rpg/umwelt.js`): `tageszeit(stunde)`, `jahreszeit(tag)`, `vergehe`,
  `schneeBei`, `schmelze`, `wetterUebergang(von, nach, anteil)`, und die Veränderungen der Geschichte
  (`orte.json`, `veraenderungen`: `{ id, wenn, art: taue | bereich | wetter | vegetation | jahreszeit, … }`; `taue` mit `kreis`: eine schon getaute Stelle taut weiter, fällig
  mit `faellig()`, einmal, gemerkt in `veraendert`). Vegetation und Jahreszeit kennt die Welt noch nicht; sie meldet
  sie in der Konsole. Eine Simulation der Jahreszeiten gibt es nicht.

## Spielstand (nur Gerät, `inline-hockey:spielstand`, Version 5)

Seit Version 5: `familie` (eine Kopie des gewählten Profils, damit spätere Änderungen eine laufende Geschichte nicht
stören) und `plaetze` (Spielerplatz → Mitglieds-ID). Ein Stand der Version 4 bekommt beim Start der Geschichte die
Standardfamilie mit den schon gewählten Kindern (`geschichte3.js`, `familieAusWahl`).

```jsonc
{ "version": 4,
  "spieler": [{ "platz": 1, "figur": "eigenes", "name": "…", "aussehen": { "basis": "kind_b", "haar": "blond" }, "alter": 8 }],   // bis zu 2: wer und wie viele
  "zuhause": null,                                   // das Zuhause (Platzmeter vor der Haustür), nur auf dem Gerät gewählt
  "zuhauseRichtung": null,                           // von der Tür zur Straße (Platzmeter, Einheit): danach steht die Familie
  "geschwister": { "alter": 10 },                    // das Geschwisterkind, wenn es niemand spielt (sein Name: figurennamen)
  "welt": { … },                                     // der Weltzustand (oben), mit Funden, Tauen, Antworten
  "auftraege": { "prologue.red_ball": { "aktiv": true, "ziel": 2, "erledigt": ["leave_home"], "fertig": false, "gescheitert": false, "tag": 1 } },
  "auftragsverlauf": [{ "id": "prologue.red_ball", "was": "gestartet", "tag": 1, "stunde": 15 }],
  "dialoge": { "verlauf": ["prolog.zuhause.kind_001"], "offen": null },   // was gesagt wurde; ein offenes Gespräch
  "geschichte": { "ort": [-20, 1] },                 // wo das Kind unterwegs war
  "einstellungen": { "texttempo": 45, "tasten": ["Space"] } }
```
- **Migrationen** (`MIGRATIONEN` in `spielstand.js`): 1 → 2 (Stand 131: Aussehen, Einstellungen); 2 → 3 (Stand 134:
  der eine Prolog-Auftrag wird zu zweien mit neuen Ziel-IDs, `funde` heißen `geborgen`, der rote Ball ein Puck, dazu
  Entdecktes, Mission, Uhr, Schnee, offene Bereiche, die Antworten aus `dialoge.wahl` in `welt.wahlen`, der Verlauf
  beginnt mit „migriert“); 3 → 4 (Stand 145: der Anfang mit Kinderwahl und Hauswahl; das Alter der Kinder; was ein
  Stand schon hat, gilt als gewählt: `anfang.kinder`, wenn es Spieler gibt, `anfang.haus`, wenn es ein Zuhause gibt,
  beides, wenn der Prolog schon läuft). Getestet für jeden Stand des Prologs.
- **Alter und Größe** (`figuren.js`): Jedes Kind hat in `figuren.json` das Alter, in dem seine Bilder gezeichnet sind
  (Kind A 10, Kind B 7). Wer ein anderes Alter wählt (3 bis 14), wird kleiner oder größer gezeichnet: `groesse(alter)`,
  eine sanfte Linie durch die Wachstumskurven, `massVonAlter(alter, bildAlter)` das Verhältnis. In der Welt, im
  Wohnzimmer und in der Vorschau der Wahl.
- Ein Stand, der nicht lesbar oder neuer ist, wird unter `spielstand.alt` aufgehoben und nie stillschweigend
  überschrieben.
- **Sichern und laden** (Menü, nur in der Geschichte): „Spielstand sichern“ gibt eine Datei (`exportiere`), „Spielstand
  laden“ liest eine (`importiere`: auch ältere Versionen, migriert; eine falsche Datei wird abgelehnt). Der Stand, den
  sie ersetzt, bleibt unter `spielstand.vorher`. Die Datei enthält die auf dem Gerät gegebenen Namen.
