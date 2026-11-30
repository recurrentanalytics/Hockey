# BORSTENBOOM! – Roadmap

Stand: 30. November 2026, Stand 150 (`6bbb395`). Erstfassung vom 27. November (`3938495`). Grundlage: [PROJECT_AUDIT.md](PROJECT_AUDIT.md), [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) (Nummern T1 bis T24), [GAME_DESIGN.md](GAME_DESIGN.md).

**Grundsatz:** Klein anfangen, groß werden können. Der Boni wird zuerst außergewöhnlich gut. Allgemeine Strukturen entstehen erst, wenn der nächste Schritt sie wirklich braucht. Das Spiel kennt keine Karriereleiter mit Endziel (GAME_DESIGN 3).

---

## 1. Stand nach Kategorien (30.11., Stand 150)

### Laufende Pläne

Diese Pläne steuern die Arbeit heute; die Phasen in Abschnitt 2 sind der Rahmen dahinter.

| Plan | Worum es geht | Stand |
|---|---|---|
| [UMZUG-THREE.md](UMZUG-THREE.md) | die Welt von CesiumJS auf Three.js | Schritte 1–8 ✅ (Stand 89–123); 9 Aufräumen offen |
| [LEISTUNG.md](LEISTUNG.md) | feste 60 Bilder/s auf dem Handy | 1 Vorbacken ✅, 2 Planer begonnen, 3 Leistungsprüfung in der CI ✅; 4 Spiel in der 3D-Szene und 5 Zeichnen im Worker offen |
| [bibel/FAHRPLAN.md](bibel/FAHRPLAN.md) | Geschichte und Bild ins Spiel bringen („Tauwetter“) | 1 weiße Stadt ✅, 4 Gemeinschaftsstand begonnen, 7 Prolog ✅ (Stand 133), Familie (Stand 147–148) und Kapitel 1 (Stand 150) gebaut; die übrigen Schritte siehe dort |
| [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) | Schulden T1–T24 | am 30.11. nachgeprüft; neu T18–T24 aus [review/STAND-124-150.md](review/STAND-124-150.md) |

Aufgaben selbst stehen in Linear (Team KRA, Projekt Tauwetter); wer was macht: [AGENT_WORKFLOW.md](AGENT_WORKFLOW.md).

### Bereits implementiert
- **Hockey:** Inlinehockey mit KI (auch Stufe „Kinder“), Torhütern, drei Regelwerken, Strafen, Bully, Dritteln, Verlängerung, Penaltyschießen, Statistik, Wiederholung, Turnier, Training, 2 Spielern; Hockeyfiguren als bestellte Zeichnung, Farben je Team.
- **Eingabe:** Tastatur, Touch (Steuerkreuz mit Glättung) und Gamepads (8BitDo Micro und SN30 Pro), frei belegbar.
- **Die Welt in Three.js** (`welt.html`, seit Stand 123):
  - die Teile:
    - der echte Boni mit gezeichneten Häusern aus LoD2-Daten
    - Pixelboden, Bäume durchs Jahr
    - Licht, Wetter und Schatten
    - Passanten, Verkehr, Schmuck, Szenen
  - die Ansichten Fahren, Iso und Überblick als Kameras einer Szene
  - Google-3D-Kacheln rund ums Viertel (mit Token)
  - auf dem Handy 60 Bilder/s gegen 5,5 mit der alten CesiumJS-Welt (`DREI_PROBE.md`)
- **Anflug:** aus dem All (Video) und über Hannover zum Boni, mit geschriebener Geschichte in Kinobalken; Überblick bis zur ganzen Erde.
- **Die weiße Stadt:** ganz Hannover als verschneites weißes Modell (Stand 125–149). Vom Boni aus sickert Leben ins Weiß (`locations/boni/erwachen.json`).
- **Der Boni-Nachmittag:** Begegnungen, Herausforderung bis 3 Tore, Revanche, Erlebnisse und Trikots (Stand 82, in Three.js seit Stand 105).
- **Erzähl-Rollenspiel:**
  - Gesprächs-Engine, Aufträge, Weltzustand, Regie
  - versionierter Spielstand (Version 5)
  - Prolog spielbar
  - Familienbaukasten (Kinder, Erwachsene, Haustiere)
  - Kapitel 1 „Der Alltag“ mit Schulweg, Wohnort überall in Hannover (nur auf dem Gerät)
- **Ton:** Synthetischer Ton, Hymne, Kommentar mit der Stimme „Thorsten“; Leitmotiv „Hockeyherz“ und Musik im Spiel (`docs/audio/`).
- **Messen und Prüfen:** `?fps` mit Abschnitten und Bericht, Messfahrt; 383 Unit-Tests, Browser-Tests, Leistungsprüfung in der CI.
- **Auslieferung:** PWA mit automatischer Aktualisierung, Offline-Halle und Offline-Testplatz, Android-App (Auslieferung und Signatur: `docs/AUSLIEFERUNG.md`).

### Teilweise implementiert
- **Umzug auf Three.js:** Schritt 9 offen. Die alte Welt liegt noch als `welt-cesium.html` vor, im Offline-Speicher und in der App (T22).
- **Weiße Stadt:** auf dem Handy ungemessen; Kacheln werden nie entladen (T21). Die Schattenkarte bildet eine WebGL-Rückkopplung mit der fernen Stadt (T19).
- **Kapitel 1:** Schulkinder bekommen oft einen Hort oder eine Kita statt einer Schule (T18).
- **Untergrund:** Torhüter ✅; KI ungeklärt (T8).
- **Google-Kacheln:** Google-Logo ungeklärt (T24).
- **Tests:** Standbilder an festen Kameras fehlen (0.4).

### Aktuell in Entwicklung
- Die Geschichte „Tauwetter“ nach [bibel/FAHRPLAN.md](bibel/FAHRPLAN.md): Kapitel 1, Gemeinschaftsstand, Chronik.

### Nächster sinnvoller Schritt
- T18 und T19: klein, klar, mit Test absicherbar.
- Die weiße Stadt auf dem Handy messen (T21), bevor sie weiter wächst.
- Umzug Schritt 9 (T22).

### Mittelfristige Erweiterungen
Phase 1 (Boni perfektionieren), Phase 2 (lebendige Spielwelt; große Teile sind durch Nachmittag und Geschichte gebaut), Phase 3 (Erweiterbarkeit).

### Langfristige Vision
Phase 4 (neue Orte, Reise), Phase 5 (neue Sportarten und gleichwertige Lebenswege, ohne vorgegebenes Endziel).

---

## 2. Phasen

### Phase 0 – Fundament sichern (neu, vorgezogen)

**Warum vor Phase 1:** Ohne Messung auf dem Tablet und ohne Test für den Boni-Pfad ist jede Feinarbeit an Optik und Physik ein Blindflug. Ohne reproduzierbare Ortsdaten hängt der Boni an Dateien, die nur in einer vergänglichen Arbeitsumgebung lagen. Alle Punkte sind klein.

| Schritt | Ziel | Bezug |
|---|---|---|
| 0.1 | ✅ Android-Assets korrigieren (Ersatzkopie vollständig, Prüfung im Build-Skript, App 0.8); Flugmodus-Test auf dem Gerät steht noch aus | T1 |
| 0.2 | ✅ Boni-Daten reproduzierbar: `tools/ort/abrufen.py`, Quellen und Prüfergebnis in `docs/BONI_ORT.md` | T3 |
| 0.3 | ✅ Handy gemessen (Mali-G610, `DREI_PROBE.md`, Stand 87–104); Tablet und weiße Stadt offen. Vorher: Tablet- und Handytest: seit Stand 80 mit Abschnitten je Ansicht, Bericht zum Kopieren und der Messfahrt `welt.html?fps&messfahrt` (Protokoll G); Gerätewerte stehen weiter aus. Anzeige `?fps` und App-Kurzbefehl „Leistungstest“ (App 0.9) fertig, Anleitung in `docs/PERFORMANCE_TEST.md`; Messung auf den Geräten steht aus | T4 |
| 0.4 | Boni-Test automatisieren: Testplatz und 3D-Standbilder ins Repo. Browser-Tests für Testplatz, Welt, Geschichte, Überblick und Leistung gibt es (`tests/e2e/`); Standbilder an festen Kameras fehlen | T2 |
| 0.5 | ✅ Signaturschlüssel übergeben (2026-11-28, direkt an den Besitzer, nicht über das Repository) | T17 |
| 0.6 | ✅ **Ortsbeschreibung für den Boni:** `locations/boni/ort.js` mit Ecken, Blick, Zaun, Spielfläche, Tor und Verweisen auf Geodaten, Dächer, Bausätze, Platzmodell und Quellen. `src/config.js` (Spielfeld, Tor) und die Weltansicht (Blick, Zaun) lesen daraus; Python liest sie mit `tools/ort/ort.py`; `tests/ort.test.mjs` gleicht mit `tools/ort/boni.json` ab. Noch nicht umgestellt: Platzmodell- und Schattenwerkzeuge (`tools/intro/`), siehe T5 | T5, WORLD_ARCHITECTURE 2 |

**Leitplanken, damit Phase 0 keine Großbaustelle wird:**
- Jeder Schritt ist ein eigener, kleiner Auftrag mit sichtbarem Ergebnis.
- Kein Umbau von `photoreal.js` oder des Spielkerns in Phase 0 (das ist T6 und T7, später).
- Die Ortsbeschreibung ist eine Datei mit Zahlen und Verweisen, die vorhandene Stellen lesen. Kein Ladesystem, keine Ortswechsel, keine Abstraktion für Orte, die es noch nicht gibt.
- Messen vor Optimieren: Performance-Arbeit (T12, T13) erst, wenn 0.3 einen Bedarf zeigt.
- Dokumentation (T14) nur dort nachziehen, wo sie falsch ist.

### Phase 1 – Boni perfektionieren

| Bereich | Inhalt | Bezug |
|---|---|---|
| Spielgefühl | Grip, Tempo, Auto-Wechsel und Wetterstärke nach Praxistest mit den Micros | – |
| Untergrund | Torhüter und KI an `SURF`; Schüsse auf Schnee und Laub | T8 |
| Physikqualität | Seed für Zufall, Kennzahlen-Test je Wetter | T10, T2 |
| Schatten | Figuren- und Bodenlicht nach denselben Regeln | T9 |
| Performance | je nach Messung: Jahreszeit-Shader begrenzen, Qualitätsstufen, Canvas-Auflösung | T12, T13, T4 |
| Installation | Hymne aus dem Precache oder kürzen | T11 |
| Optik | echte Laternenstandorte, Nässeglanz, Reif im Schatten | ENVIRONMENT_SYSTEM |
| Animation | Sturz- und Aufstehbewegung beim Ausrutschen, Spritzer bei Nässe, Schneestaub | – |

T5 (Ortsbeschreibung) ist nach Phase 0 vorgezogen: Es ändert nichts am Verhalten, verhindert aber, dass Optik, Physik und Werkzeuge bei jeder Feinarbeit auseinanderlaufen.

### Phase 2 – Der Boni als lebendige Spielwelt

| Inhalt | Bezug |
|---|---|
| Spielstand und Speicher vereinheitlichen (Voraussetzung für alles Weitere). Teilweise: Spielstand der Geschichte versioniert (`src/rpg/spielstand.js`); Nachmittag, Familien und Namen getrennt | T16 |
| Zwei Kinderfiguren (neutral im Code, Namen nur auf dem Gerät), Auswahl beim Start | GAME_DESIGN 5 |
| Lernaufgaben auf dem Boni (bremsen, übersetzen, rückwärts, Pass, Schuss), Fertigkeiten | GAME_DESIGN 5 |
| Prolog in der vorhandenen Intro-Zeitleiste (Zeitleiste als Liste von Bausteinen) | GAME_DESIGN 6, T6 (Teil Zeitleiste) |
| Familienalbum mit Auslösern aus `match.events` und Erlebnissen ohne Spiel, Mamas Kommentare | GAME_DESIGN 7 |
| Eigene Stimme für Mama klären (Piper-Stimmen prüfen oder eigene Aufnahme) | GAME_DESIGN 7 |
| **Die echten Kinder des Vereins** als Pixelfiguren: Vorname oder Spitzname, Rückennummer, Haarfarbe, Trikot; Thorsten nennt sie beim Namen; Vereinsjubelrufe. Datenschutz: nur Vor- oder Spitznamen, keine Fotos, Einverständnis der Eltern | bisherige Roadmap Punkt 1 |
| Charaktereditor (Name nur lokal, Haare, Helm, Trikot, Nummer) | GAME_DESIGN 5 |

**Stand 30.11.:** Gebaut sind:
- zwei Kinderfiguren mit Auswahl, Familienbaukasten und Editor (Farben)
- der Prolog (`src/rpg/`)
- das Album des Nachmittags

Offen sind Lernaufgaben, Mamas Kommentare und Stimme, die echten Kinder des Vereins sowie Frisur und Zubehör im Editor (brauchen eigene Bilder).

#### Belebtes Viertel (mit dem Besitzer abgestimmt am 2026-11-28)

Leitbild: ein Wimmelbild, das lebt. Man fährt durchs Viertel, entdeckt jedes Mal etwas anderes, und alles zieht zum Platz hin. In der Geschichte wird der Boni erst nach und nach voll; jede Stufe ist eine Szene (`docs/SZENEN.md`). Alles Folgende soll sich als eigener Teil in die Szenen einfügen, damit Geschichten leicht austauschbar bleiben.

| # | Inhalt | Stand |
|---|---|---|
| 1 | Szenen-Baukasten: Orte, Besetzung, Fülle, Antworten der Menge auf das Spiel; drei Szenen (leer, Alltag, Volksfest) | ✅ 2026-11-28 |
| 2 | Boden: Kleinteile nach Regel aus den Daten (Gullys, Baumscheiben, Parkbuchten, Kreidebilder), dazu Wetter (Pfützen, nasser Asphalt, Laub, Schnee) | ✅ freigegeben 2026-11-28 („Boden Go“) |
| 3 | Parkende Autos und Fahrräder. Vorschlag: Autos als kleine Modelle mit Pixel-Textur nach Bausatz wie die Häuser, nicht als Sprites (ein Sprite dreht sich zur Kamera); Stil gibt der Besitzer frei | gebaut: Autos (Stil 3) und Fahrräder an den Ständern (`docs/AUTOS.md`) |
| 4 | Passanten auf den Gehwegen, mit Tagesplänen aus Bausteinen, die je Tag gemischt werden; Reaktion auf die Figur (Tauben fliegen auf, Köpfe drehen sich). Leben nur in einer Blase um die Figur | ✅ gebaut (Stand 41/42, `docs/PASSANTEN.md`): Gehwege, Tagespläne, Blase, Blick zur Figur, Tauben fliegen auf |
| 5 | Wenige fahrende Fahrzeuge, langsam; Müllabfuhr oder Eiswagen als Ereignis | gebaut (Stand 42, `docs/VERKEHR.md`): Autos fahren langsam, halten für die Figur; Eiswagen an Sommernachmittagen (Stand 45); Müllabfuhr offen |
| 6 | Tagesablauf: Uhrzeit, Wetter und Jahreszeit bestimmen, wer draußen ist; abends erleuchtete Fenster und Laternen | ✅ gebaut (Stand 42/43): nachts und bei Regen weniger Leute und Autos; abends gehen Fenster an, Laternen leuchten mit Schein und Lichtkegel (`docs/BODEN.md`, `docs/VERKEHR.md`) |
| 7 | Geräusche des Viertels | gebaut (Stand 44, `docs/GERAEUSCHE.md`): Stadt, Wetter, Vögel, Autos, Menge, Tauben; noch nicht angehört |

#### Inszenierung (2026-11-28, Stand 49)

Nach dem belebten Viertel: nicht mehr Inhalt, sondern wie man ihn sieht. Beschrieben in `docs/BONI_ORT.md`, Abschnitt „Inszenierung“.

| Inhalt | Stand |
|---|---|
| Fahrkamera tiefer und näher, Zoom, runde Fenster in Bäumen vor der Figur | ✅ |
| Schatten für alle Sprites (Schlagschatten und Bodenfleck) | ✅ |
| Abendrot mit langen Schatten, Lichtkegel unter Laternen, Wolken | ✅ |
| Autodächer mit Details, Schnee als Decke | ✅ |
| Auswärtstrikot bei ähnlichen Farben, größerer Platz im Spielbild | ✅ |
| Vorgärten als Rasenstreifen mit Saum | ✅ |
| Hecken mit Höhe | offen |
| Spielkamera folgt dem Geschehen | offen |
| Bildvergleich an festen Kameras (Roadmap 0.4) | offen |
| Grafik B zum Testen: isometrische Pixel-Optik (`docs/GRAFIK.md`, `welt.html?grafik=iso`) | gebaut (Stand 70) |
| Kamera-Rig: weicher Wechsel A ↔ B (Dolly-Zoom), Steuerung und Sichtfreiheit in B (`docs/KAMERA_AUDIT.md`, Phasen 0–4) | gebaut (Stand 74) |
| Bedienung im Bild: drei Ansichten, Hilfe je Ansicht, Steuerkreuz fürs Handy, Werkstatt für Entwickler-Ebenen (`docs/GRAFIK.md`) | gebaut (Stand 76) |
| Echte Geräte: Messung je Abschnitt und Messfahrt (Stand 80), Steuerkreuz mit sanftem Anfahren und Rückmeldung, Auslieferung und Signatur geregelt (`docs/AUSLIEFERUNG.md`, Stand 81) | gebaut; Gerätewerte und Feinabstimmung des Kreuzes auf echten Geräten offen |
| Leistung: jedes Bild zeichnen statt im 50/80/100-ms-Takt, automatische Bildstufen (Schattenkaskaden, Reichweite, Google-Detail, Auflösung), Engpass-Suche auf dem Gerät (`src/welt/leistung.js`, Stand 84) | gebaut; 60 fps auf echten Geräten noch nicht belegt (Bericht von `?fps&messfahrt=engpass` steht aus) |
| Probe mit Three.js statt CesiumJS: Boden, Häuser mit Fassaden, Platz, Bäume, Leute, Figur, Fahren und Iso (`welt-three.html`, `docs/DREI_PROBE.md`, Stand 85); Google-3D-Kacheln rund um das Viertel mit 3DTilesRendererJS (Stand 87) | gebaut; Vergleich auf dem Gerät steht aus |
| Der erste Boni-Nachmittag: Ball, Winken, Trick, Herausforderung bis 3 Tore, Revanche, Erlebnisse und Trikots (`src/welt/nachmittag.js`, Stand 82) | gebaut; Spieltest mit Kindern offen (`docs/SPIELTEST.md`, Stand 83) |
| Pixelwelt (gebackene 2D-Bühne, `?pixel=1`) | gelöscht (Stand 75): zweite Darstellung neben der einen Welt; Grafik B ist der Weg (`docs/GRAFIK.md`) |

### Phase 3 – Technische Erweiterbarkeit

| Inhalt | Bezug |
|---|---|
| Ort per `?ort=<id>` laden, `BONI_3D` → `ORT` mit fester Schnittstelle | T7, WORLD_ARCHITECTURE 4 |
| `environment.js` aufteilen (`photoreal.js` ist mit dem alten Intro entfallen); dazu `welt3.js` stückweise zerlegen | T6, T23, WORLD_ARCHITECTURE 5 |
| Untergrund in Material, Zustand und Profile trennen (ohne Verhaltensänderung) | ENVIRONMENT_SYSTEM 2 |
| Zustand mit Gedächtnis (Abtrocknen, Gefrieren, Vorgeschichte von Open-Meteo) | ENVIRONMENT_SYSTEM 2 B |
| Werkzeuge lesen `ort.json` | T3, T5 |

**Mögliche Anpassung:** Wenn in Phase 2 der Prolog gebaut wird, sollte der Teil „Zeitleiste aus `photoreal.js` lösen“ aus T6 dort mit erledigt werden. Das ist ohnehin nötig und verhindert, dass der Prolog die Datei weiter aufbläht.

### Phase 4 – Neue Orte und größere Spielwelt

| Inhalt | Bezug |
|---|---|
| Zweiter Ort in Hannover als Probe des Ortsmodells | WORLD_ARCHITECTURE 6 |
| Vereinsort in der Region | GAME_DESIGN 8 |
| **Die Reise der roten Kugel:** Erdkugel als Weltkarte, Ort wählen, Anflug und Landung; Abenteuer-Modus: Sieg schaltet neue Orte frei, Thorsten erzählt zwischen den Stationen | bisherige Roadmap Punkt 2 |
| Material je Ort (Beton, Pflaster), Vegetation je Ort | ENVIRONMENT_SYSTEM 2 A, 5 |
| **Zeitreise am Boni:** Bebauung und Bäume früherer Jahre zum Regler „Damals“; vorher prüfen, welche alten Luftbilder und Karten es gibt. Passt nicht zur heutigen Google-Kulisse und braucht eine eigene Darstellung | bisherige Roadmap Punkt 3 |
| **Eigene 3D-Bäume am Platz (Weg B):** Google-Bäume im Umkreis von ca. 50 m durch echte Baummodelle ersetzen (Fotoscans, CC0), die im Winter wirklich kahl sind; als Versuch mit Vorher-nachher-Vergleich, Leistung auf dem Tablet prüfen | bisherige Roadmap Punkt 4 |
| Online gegeneinander auf zwei Geräten | bisherige kleinere Ideen |

### Phase 5 – Neue Sportarten und Lebenswege

| Inhalt | Bezug |
|---|---|
| Eigene Disziplin für Kind B (Vorschlag: Kunst- oder Freestyle-Skaten) | GAME_DESIGN 9 |
| Lockere Spielformen: Street Hockey, Beer League | GAME_DESIGN 9 |
| Eishockey: Profil Kufen, Eisfläche; Ausgangspunkt ist die Halle (60 × 30 m, Bodycheck-Regeln) | GAME_DESIGN 9 |
| Fortschritt als Netz gleichwertiger Wege (Verein, Eis, Freizeit, Tricks, Entdecken); die NHL ist eine mögliche Geschichte, kein Endziel | GAME_DESIGN 3, 10 |

### Nebenstrang – Architektur-Bibliothek (Häuser)

Grundlage ist die Architektur-Analyse vom 2026-11-28 (Roadmap-Schritte 0–9). Entscheidung des Besitzers am selben Tag: Was dem Spiel nützt, wird hier gemacht. Alles, was nur anderen Projekten nützt, ruht, bis es ein zweites Projekt gibt; dann zieht `src/bau/` mit `schema/` und dem Referenztest in ein eigenes Repository.

| Schritt | Inhalt | Stand |
|---|---|---|
| 0 | Neue Häuser als Standard | ✅ `f3505c1` |
| 1 | Ein Weltmaßstab (Kulisse 12,5, Bühne 23 Pixel je Meter), Bausätze in der Asset-Prüfung, Fenster, Türen und Gesimse je Fassade vermessen | ✅ `5bc26c1`, `f2acd26`, `d74d9de` |
| 2 | Hausregeln engine-neutral in `src/bau/haus.js`, Cesium nur noch Adapter, Referenz des gebauten Viertels | ✅ `3a6b937` |
| 3 | Datenmodell: `schema/bausatz.schema.json`, `schema/bauplan.schema.json` | ✅ `235befc` |
| 5 | Echte Dächer und Höhen aus dem LoD2-Gebäudemodell des LGLN (`tools/ort/lod2.py`, `locations/boni/geo/daecher.json`) | ✅ 2026-11-28 |
| 4 | 3D-Elemente der Fassaden: prozedurales Relief (Rahmen, Laibungen, Bänke, Gesimse) aus den vermessenen Bauteilen, ohne Blender; Straßenseiten im Umkreis von 100 m um den Platz | ✅ 2026-11-28, Leistung auf dem Gerät prüfen (`?relief=0`) |
| 6–9 | Zweiter Grafikstil, Godot-Adapter, zweite Architekturfamilie, eigenes Repository | ruht bis zu einem zweiten Projekt; nützt dem Spiel nicht |

---

## 3. Was bewusst nicht geplant ist

- **Kein Framework und kein Build-System.** Die Vanilla-Architektur trägt alle geplanten Schritte.
- **Kein Umbau des Spielkerns zu Laufzeit-Orten**, solange Neuladen je Ort genügt (WORLD_ARCHITECTURE 4, Weg A).
- **Keine eigene Intro-Engine.** Die vorhandene Zeitleiste wird erweitert.
- **Keine Online-Konten.** Spielstand und Album bleiben auf dem Gerät.
