# Fahrplan: Geschichte und Bild ins Spiel bringen

Stand 29.11.2026 · Entwurf. Technisch realistisch, in kleinen Schritten, jeder auf dem Telefon gemessen.
Grundlage bleibt, was läuft: ES-Module ohne Build, die Three.js-Welt (`welt.html`, seit Stand 123; die CesiumJS-Welt
bleibt als `welt-cesium.html`), das Hockeyspiel, die Geodaten, SpriteCook-Bilder, Tests, GitHub Pages.
**Kein Engine-Wechsel, kein Neubau von Funktionierendem.**

Hinweis: Der Auftrag nennt CesiumJS als bestehende Grundlage. Das stimmt seit Stand 123 nicht mehr; die Welt ist auf
deinen Wunsch auf Three.js umgezogen. Der Fahrplan geht vom heutigen Stand aus.

---

## Getrennte Bausteine

| Baustein | Was er weiß | Wo (Vorschlag) |
|---|---|---|
| **Figuren** | wer es gibt, wie sie aussehen, wie sie sprechen | `locations/boni/figuren.json` (Rollen, Bilder, Sätze) |
| **Geschichten** | Episoden als Ketten aus Begegnung, Aufgabe, Satz, Folge | `locations/boni/geschichten/*.json`, abgespielt von einem kleinen Modul nach dem Muster von `nachmittag.js` |
| **Chronik** | Seiten: unsere (Gerät) und die des Boni (für alle) | `src/welt/chronik.js`; Gerät: `storage.js`; Boni: `locations/boni/chronik.json` |
| **Gemeinschaftsstand** | welche Stufe, welche Orte erweckt sind | `locations/boni/erwachen.json` (vom Verein gepflegt) |
| **Verwandlung der Welt** | was in welcher Stufe zu sehen ist | `src/drei/stadt3.js` liest `erwachen.json` |

Jeder Baustein ist Daten plus ein kleines Modul. Keiner kennt die Interna der anderen.

## Schritte

| # | Schritt | Was entsteht | Aufwand | Voraussetzung |
|---|---|---|---|---|
| 0 | **Bibel bestätigt** | deine Entscheidungen in [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md) | – | – |
| 1 | **Weiße Stadt als Grundlage** | Stil A wird die Welt um das Viertel (statt Luftbild); Modellbäume; Anflug landet im Modell; auf dem Telefon gemessen | M | E1 |
| 2 | **Chronik** | das Album des Nachmittags wird Mamas Chronik: Datum, Ort, Wetter, Pixelszene, ihr Satz; Lücken schließen (Tor und Revanche schalten Trikots frei, Rückkehr nach Pause) | M | Mamas Sätze (Text zuerst, Stimme später) |
| 3 | **Papa und Mama als Figuren** | SpriteCook-Vergleichsblatt, du wählst; im Viertel aufgestellt; erste Sätze | M | E8 |
| 4 | **Gemeinschaftsstand ohne Server** | `erwachen.json`: Stufe und erweckte Orte; der Verein trägt echte Ereignisse ein; alle Geräte sehen dieselbe Stadt; die Natur wächst sichtbar (Saum, Pixelbäume, Gras) | M | E4 |
| 5 | **Episoden als Daten** | Geschichten-Modul; E1 „Papas Theorie Nr. 1“ und E2 „Der erste Garten“ als erste Episoden | M | Schritte 2, 3 |
| 6 | **Figurenauswahl** | Charaktereditor: Grundfigur, Haare, Helm, Trikot, Nummer, Accessoire; Name nur auf dem Gerät | M | E9 |
| 7 | **Prolog** | Anflug in die weiße Stadt, Stürze, Papas Idee, der erste Puls | L | Schritte 1, 3 |
| 8 | **Kapitel und Kalender** | Kapitelanfänge in der Chronik; Szenenstufe folgt dem Gemeinschaftsstand (leer → Alltag → Volksfest); Kalenderepisoden | M | Schritte 4, 5 |
| 9 | später | Online-Speicher (wenn gewollt), weitere Orte (Reise der roten Kugel), Damals, Kind Bs eigener Weg | – | E4, E10 |

Jeder Schritt: Tests, Leistungsprüfung in CI (eigene JavaScript-Zeit), Messung auf dem Telefon, Stand-Nummer, Doku.

## Technische Leitplanken

- **Leistung:** Das Stadtmodell kostet am Mac nichts Messbares; auf dem Telefon ungemessen. Ziel bleibt 60 fps. Natur-
  Wachstum über Instanzen und Shader, nicht über viele Einzelobjekte.
- **Datenschutz:** keine Kinderdaten auf Servern, keine Namen im Repository, Chronik „unsere Seiten“ nur auf dem Gerät.
- **Lizenzen:** LGLN „© GeoBasis-DE/LGLN <Jahr>, Daten geändert“ sichtbar; OSM-Ableitungen unter ODbL getrennt.
- **Bilder:** jedes neue Bild über SpriteCook, Vergleichsblatt, deine Wahl.

## Stand

- **Schritt 1 (weiße Stadt als Grundlage):** Stand 125–126. Stil A ist die Welt; Umgebungsverdeckung, Qualitätsstufen.
- **Schritt 4 (Gemeinschaftsstand), begonnen in Stand 127:** `locations/boni/erwachen.json` mit sechs Stufen und dem
  Saum je Stufe (0, 45, 140, 320, 650, 1500 m); heute Stufe 2. Im Saum sickert Leben ins Weiß: Pixel-Gras und Blumen
  auf dem Grund, Efeu an den Wandfüßen, grüne Baumkronen; über dem Platz steigt Pixel-Energie auf (260 Funken, ein
  Zeichenaufruf). `?erwachen=1…6` zeigt eine Stufe zum Ansehen. Die Häuser bleiben weiß (E7).
