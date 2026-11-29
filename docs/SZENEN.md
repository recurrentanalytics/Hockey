# Szenen: wer im Viertel ist und wie es auf das Spiel antwortet

Stand 2026-11-28. Eine **Szene** ist eine kleine Datendatei. Sie sagt, welche Figuren wo stehen, wie voll es ist und wie die Menge auf das Spiel antwortet. Eine andere Geschichte zu erzählen heißt: eine andere Datei schreiben. Am Code ändert sich nichts.

In der Spielgeschichte wird der Boni erst nach und nach bekannt und voll. Dafür gibt es drei Stufen, die aufeinander aufbauen:

| Szene | Datei | Was man sieht |
|---|---|---|
| Leerer Platz | `leer.json` | niemand am Zaun, nur Tauben im Sand |
| Alltag | `alltag.json` | ein paar Kinder und Eltern, auf mancher Bank sitzt jemand; ein Tor wird bejubelt |
| Volksfest | `volksfest.json` | zwei Reihen am Zaun, beide Schmalseiten besetzt; Tore, Paraden und der Schlusspfiff werden bejubelt |

Im Augenblick ist „Volksfest“ der Standard (`index.json`). Die Geschichte schaltet später selbst um.

## Wo die Dateien liegen

```
locations/boni/szenen/
  index.json      welche Szenen es gibt und welche der Standard ist
  orte.json       wo an diesem Ort Figuren stehen können (benannte Gruppen von Stellen)
  leer.json       eine Szene
  alltag.json
  volksfest.json
src/welt/szene.js       rechnet aus einer Szene die Besetzung aus (kennt keine Grafik)
src/welt/bibliothek.js  zeichnet sie
```

Die Trennung ist Absicht:

- **Das Manifest** (`assets/manifest.json`) sagt, was eine Figur *ist*: Bild, Größe, Farbteile, wie hoch sie hüpft.
- **Die Orte** (`orte.json`) sagen, wo an diesem Platz jemand stehen *kann*.
- **Die Szene** sagt, wer dort *steht*.

## Eine Szene schreiben

```json
{
  "titel": "Regentag",
  "beschreibung": "Nur die Hartgesottenen sind da.",
  "erbt": "leer",
  "besetzung": {
    "zaun.nord.vorn": { "fuelle": 0.2, "figuren": ["character.zuschauer.kind-helm"] },
    "hunde": null
  },
  "reaktionen": { "tor": "kurzerJubel" }
}
```

1. Datei `locations/boni/szenen/<name>.json` anlegen.
2. Den Namen in `index.json` unter `szenen` eintragen.
3. `node --test tests/szenen.test.mjs` laufen lassen. Ansehen mit `welt.html?szene=<name>`.

| Schlüssel | Bedeutung |
|---|---|
| `titel`, `beschreibung` | erscheinen in der Auswahl der Tafel |
| `erbt` | Name einer Szene, von der diese ausgeht. Eine Gruppe, die hier steht, ersetzt die geerbte; `null` leert sie. |
| `besetzung` | je Gruppe aus `orte.json`: `fuelle` (0 bis 1, Anteil der besetzten Stellen) und `figuren` (Kennungen aus dem Manifest) |
| `reaktionen` | je Spielereignis eine Antwort der Menge; `null` nimmt eine geerbte weg |
| `fahrzeuge` | `fuelle` (0 bis 1): Anteil der Parkbuchten, in denen ein Auto steht (`docs/AUTOS.md`). Eine vollere Szene behält jedes Auto der leereren. |
| `passanten` | `anzahl`: wie viele Leute auf den Gehwegen unterwegs sind (`docs/PASSANTEN.md`) |
| `schmuck` | Wimpel, Ballons, Buden; je Stück ein Name. Ein Name hier ersetzt den geerbten, `null` nimmt ihn weg (siehe unten). |

Andere Schlüssel lehnt der Test ab, damit ein Tippfehler auffällt.

### Wie die Besetzung entsteht

- Die Stellen einer Gruppe haben eine **feste, gemischte Reihenfolge**, in jeder Szene dieselbe. `fuelle: 0.3` nimmt die ersten 30 Prozent davon.
- Die Figuren der Liste werden **reihum** auf diese Stellen verteilt. Wer zweimal in der Liste steht, kommt doppelt so oft dran.
- Deshalb gilt: **Wer im Alltag am Zaun steht, steht auch beim Volksfest dort**, als dieselbe Figur in denselben Farben. Der Platz füllt sich, niemand springt um.
- Eine Figur, die noch auf Freigabe wartet, hinterlässt keine Lücke: Ihre Stellen gehen an die anderen der Liste.
- Die Regel des Besitzers gilt in jeder Szene: **Keine Figur kommt zweimal vor.** Jede trägt eigene Farben; sie hängen an der Stelle, nicht an der Anzahl.

### Antworten der Menge

| Ereignis in der Szene | Wann |
|---|---|
| `tor` | Tor der Heimmannschaft |
| `gegentor` | Tor der Gäste |
| `gehalten` | Parade eines Torwarts |
| `schlusspfiff` | Spielende |

| Antwort | Was geschieht |
|---|---|
| `jubel` | 3,2 Sekunden: Alle Figuren bewegen sich doppelt so schnell, wer kann, hüpft (`huepft` im Manifest, Meter) |
| `kurzerJubel` | dasselbe für 1,2 Sekunden |

Das Spiel meldet jedes Ereignis an die Welt (`globalThis.BONI_3D.ereignis` in `src/scenes/rink.js`). Ob die Menge antwortet, entscheidet allein die Szene. Eine Geschichte kann die Menge also auch umdrehen: `"gegentor": "jubel"`.

### Schmuck

Schmuck gehört zur Szene, nicht zum Ort: Der Alltag hat keinen, das Volksfest hängt Wimpel und Ballons auf. Eine Geschichte kann ihren eigenen Schmuck mitbringen, ohne den Ort anzufassen. Jedes Stück hat einen Namen und eine `art`:

```json
"schmuck": {
  "wimpel.nord": { "art": "wimpelkette", "wozu": "Wimpel am Zaun gegenüber der Spielkamera", "von": [-12.4, 9.0], "bis": [12.4, 9.0] },
  "ballons.nordwest": { "art": "ballons", "wozu": "Ballons an der hinteren linken Ecke", "court": [-12.9, 9.3] },
  "bude.wurst": { "art": "asset", "wozu": "Wurstbude hinter dem linken Tor", "asset": "prop.bude.wurst", "court": [-16.6, -3.6] }
}
```

| Art | Schlüssel (Standard) | Was entsteht |
|---|---|---|
| `wimpelkette` | `von`, `bis` (Platzmeter), `hoehe` (3,7 m), `durchhang` (0,5 m), `feld` (4,2 m von Pfosten zu Pfosten), `abstand` (0,42 m), `farben` | Eine Schnur mit Durchhang zwischen den Pfosten, Dreieckswimpel im Wechsel der Farben. Im Code gezeichnet (`src/welt/schmuck.js`). |
| `ballons` | `court`, `hoehe` (2,6 m), `anzahl` (5), `farben` | Ein Bündel über dem Ankerpunkt, jeder Ballon an seiner Schnur. Im Code gezeichnet. |
| `asset` | `asset` (Kennung im Manifest), `court` | Ein Bild der Art-Bibliothek, aufgestellt wie eine Figur (Buden, später Kreidebilder, Tische). |

Jedes Stück sagt mit `wozu`, wofür es da ist. Der Test hält fest:
- Nichts hängt zwischen Spielkamera und Platz (b < −9).
- Hohes steht nur an der Längsseite gegenüber oder hinter den Toren.
- Eine Bude steht außerhalb des Zauns.
- Die Türen bleiben frei.
- Andere Schlüssel lehnt er ab.

## Die Orte am Boni (`orte.json`)

| Gruppe | Wo | Art |
|---|---|---|
| `zaun.nord.vorn` | erste Reihe an der Längsseite gegenüber der Spielkamera, zwischen den Türen | Reihe, alle 1,5 m |
| `zaun.nord.hinten` | zweite Reihe dahinter | Reihe, alle 2,1 m |
| `zaun.west`, `zaun.ost` | hinter den Toren | Reihe, alle 2 m |
| `hunde` | hinter der zweiten Reihe und an den Schmalseiten | Liste |
| `sand` | Sandflächen neben dem Platz | Liste |
| `baenke` | jede vierte kartierte Bank; wer dort sitzt, ersetzt die leere Bank | Punkte aus den Geodaten |

Eine Gruppe ist genau eines von dreien:

- `court`: Liste von Platzmetern `[a, b]`.
- `reihe`: von `von` bis `bis` alle `abstand` Meter eine Stelle, jede ein wenig verrückt (`wackeln`, Standard 0,15 m), damit die Menge nicht wie mit dem Lineal steht.
- `layer` + `match` (+ `jede`, `versatz`): kartierte Punkte einer Geodaten-Ebene. Mit `ersetzt: true` weicht dort das schlichte Asset.

Die Tests halten für jede Szene fest: Niemand steht auf dem Platz, vor einer Tür, zwischen Spielkamera und Platz oder näher als 0,8 m an einem anderen.

## Der Kalender (`kalender.json`, Stand 64)

Manches hängt nicht an einer Szene, sondern am Datum. `locations/boni/szenen/kalender.json` nennt Zeiten im Jahr und was dann hängt, in derselben Schreibweise wie `schmuck` in einer Szene:

```json
{ "name": "Advent", "von": "11-27", "bis": "01-06",
  "schmuck": { "lichter.nord": { "art": "lichterkette", "wozu": "…", "von": [-12.4, 9.0], "bis": [12.4, 9.0] } } }
```

- `von` und `bis` als Monat-Tag, beide Tage eingeschlossen. Eine Zeit darf über Neujahr laufen.
- Der Tag ist der Tag, den die Welt zeigt (Live-Wetter: heute; historisches oder gewähltes Wetter: dessen Datum).
- Der Kalenderschmuck liegt **unter** dem Schmuck der Szene: Trägt die Szene denselben Namen, gewinnt sie. So kann eine Storyszene den Advent abhängen oder ersetzen, ohne den Kalender zu ändern.
- Heute gibt es zwei Zeiten: **Advent** (27.11. bis 6.1.) mit Lichterketten an drei Zaunseiten und **Kürbiszeit** (15.10. bis 2.11.) mit drei Kürbislaternen (`prop.kuerbis`, Freigabe offen).
- **Lichterkette** ist eine neue Schmuckart (`lichterkette`, Schlüssel wie `wimpelkette`). Die Birnen tragen die Leuchtfarbe (`LICHTFARBE` in `src/welt/schmuck.js`), die die Farbstimmung nachts hell lässt: am Tag kleine warme Punkte, nachts leuchten sie.
- Abschaltbar mit `?kalender=0`. Geprüft: `tests/szenen.test.mjs`, Abschnitt „calendar“.

## Umschalten

- **In der Tafel:** Auswahl „Szene“. Die Wahl bleibt auf dem Gerät gespeichert.
- **In der Adresse:** `welt.html?szene=alltag`.
- **Aus Code** (für die Geschichte): `window.welt.szene.setze('alltag')`. Dazu `welt.szene.name`, `.liste`, `.figuren`.

Beim Umschalten werden nur die Figuren und Sprites der Art-Bibliothek neu aufgestellt. Häuser, Bäume und Boden bleiben stehen; das Spiel läuft weiter.

## Gemessen und nicht gemessen

- Gemessen am 2026-11-28 (Apple M4, 1280 × 800, im Spiel): Die Szene kostet keine messbare Rechenzeit, rund 3 ms je Bild mit 54 Figuren wie mit 7.
- **Nicht gemessen:** Handy und Tablet. Jede Figur hat eigene umgefärbte Bilder; beim Volksfest sind das gut 400 kleine Bilder im Speicher.

## Was Szenen noch nicht können

Geplant, aber nicht gebaut. Jedes Stück soll sich als eigener Schlüssel in dieselbe Datei einfügen:

- Zustand des Bodens, den eine Szene vorgibt (Kreidebilder, Konfetti).
- Fahrende Fahrzeuge und Fahrräder an den Ständern.
- Wetter und Uhrzeit, die eine Szene vorgibt.
- Abläufe über die Zeit (erst leer, dann füllt es sich während des Spiels).
