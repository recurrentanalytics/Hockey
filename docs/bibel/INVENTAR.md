# Bestandsaufnahme: was es von BORSTENBOOM! schon gibt

Stand 29.11.2026. Geprüft im Code, in allen Dokumenten, in der Git-Geschichte und in den Assets. Gilt nur als
**gebaut**, was der Code wirklich benutzt; was nur in einem Dokument steht, ist **Konzept**.

Quellen der Prüfung: `docs/GAME_DESIGN.md`, `docs/VISUELLE_NEUAUSRICHTUNG.md`, `docs/ROADMAP.md`, `docs/SZENEN.md`,
`docs/art/prompts/*`, `assets/manifest.json`, `src/welt/nachmittag.js`, `src/welt/anflug.js`, `src/scenes/*`,
`src/config.js`, `locations/boni/szenen/*`, `tools/voice/lines.json`, 270 Commits.

**Lücken, die ich nicht füllen kann:**
- Die „private Notiz außerhalb des Repos“ mit der echten Familiengeschichte (`GAME_DESIGN.md` §11) liegt nicht auf
  diesem Rechner. Was dort steht, kenne ich nicht.
- Ideen, die nur in Gesprächen außerhalb dieses Projekts entstanden sind (andere Chats, Cloud-Sitzungen), kann ich
  nicht sehen. In den lokalen Sitzungen kommen Chronistin, Pixel-Energie und Erwachen nicht vor.
- Die **Pixel-Erweckung** (Pixel Awakening) ist neu mit dem Auftrag vom 29.11.; im Repository gab es sie vorher nicht.

---

## 1. Gebaut und im Spiel

**Figuren**
- Spielfigur in der Welt: Chibi-Kind mit grünem Helm und Borstentiere-Trikot (`character.skater.stride`, 8 Bilder).
- Hockeyspieler (24 Posen) und Torwart (8 Posen) im Match, umgefärbt je Team (`src/world/pixelfiguren.js`).
- Teams: **Borstentiere** (grün-orange, Kinder), **Balding Borstis** (Erwachsene: Glatze, Brille, „HAARE OPTIONAL!“),
  Gegner BLAZERS (Fuchs), WAVES (Robbe), VIPERS (Schlange), STORM (Eule); Teamwahl, Auswärtstrikots.
- **Bonny**, das Wildschwein mit der 61: als Spieler im Match (Fell, Hauer, Ohr auf die Figur gesetzt), Pixelbild beim
  Torjubel und Sieg, Kopf im Mittelkreis, Ruf „BONNY! BONNY! BONNY!“.
- Zuschauer am Platz: Kind mit Bommelmütze, Kind mit Zöpfen, **Kind mit Helm** (der Herausforderer), Eltern mit
  Kaffee, Mann mit Bart und Kinderwagen, Opa mit Stock, Jugendliche mit Kopfhörer und Skateboard, Oma auf ihrer Bank,
  Hund, Dackel, Tauben.
- Passanten mit Tagesplänen (Eltern, Oma, Jugend), die stehen bleiben und zuschauen.
- **Thorsten**, die Stimme: Erzähler des Anflugs und Kommentator („Toooor für die Borstentiere!“, „Borstenboom!“).

**Geschichte und Welt**
- **Der Anflug** „Die rote Kugel“: vom All auf den Boni, sechs Sätze, gesprochen, als Video mit Jahreszeit und Schnee.
- **Ein Nachmittag am Boni**: Ball finden und zum Platz bringen, Winken, Pirouette ums Klettergerüst, Herausforderung
  „Wer zuerst 3 Tore schießt?“, Revanche; 8 Erlebnisse, 7 Trikots; Sieg und Niederlage zählen gleich; nur auf dem Gerät.
- **Szenen** leer, Alltag, Volksfest (wer am Platz steht, wie die Menge auf Tore antwortet).
- **Kalender**: Kürbiszeit (15.10.–2.11.), Advent mit Lichterketten (27.11.–6.1.).
- **Wetter** live, gewählt oder „Damals“ (Wetter eines vergangenen Tages); Tageszeit, Jahreszeiten, Laternen, Fenster.
- Leben im Viertel: Verkehr, parkende Autos, **Eiswagen** an warmen Nachmittagen mit eigener Melodie, Kreidebilder,
  Pfützen, Laub, Schnee, auffliegende Tauben.
- Die echte Stadt: Häuser, Bäume, Boden aus amtlichen Daten; seit Stand 124 als Versuch auch das **weiße
  Architekturmodell** von 1 km Umkreis (`?stadt=a`).

**Hockey**
- Drei Regelwerke, Strafen, Überzahl, Penalty, Verlängerung, Shootout, Müdigkeit, Linienwechsel, Bully-Duell.
- Modi: gegen KI, zu zweit gegeneinander oder zusammen, Training, Turnier; Stufe „KIDS“.
- Wetter wirkt aufs Spiel (rutschiger Platz, Wind); Zeitlupe, Torlicht, La-Ola, Konfetti, Hymne als Torsong.

## 2. Entwickelt oder vereinbart, aber nicht gebaut

| Konzept | Quelle | Stand |
|---|---|---|
| **Kind A „Hockeyherz“**, **Kind B „eigener Weg“** (eigene Geschichte, Vorschlag Freestyle oder Entdeckerin) | GAME_DESIGN §5 | Text |
| **Papa**: hat die Idee, Inlineskaten zu lernen; ungeschickt, mutig, Grund für viele komische Stürze | GAME_DESIGN §5 | Text |
| **Mama**: Chronistin, kommentiert das Familienalbum; eigene Stimme nötig | GAME_DESIGN §5, §7 | Text |
| **Familienalbum**: Seiten mit Pixelszene, Datum, Ort, Wetter, einem Satz von Mama | GAME_DESIGN §7 | ein Keim im Nachmittag (Liste der Erlebnisse) |
| **Prolog** in 10 Stationen (allein, Stürze, Frust, Rückblende auf Papas Idee, die Familie beginnt) | GAME_DESIGN §6 | Text |
| **Lebenswege statt Karriereleiter**: kein Endziel, Pausen ohne Verlust, Chronik der Erlebnisse statt Siege | GAME_DESIGN §3 | Grundsatz, im Nachmittag schon befolgt |
| Fertigkeiten statt Zahlenwerte (bremsen, übersetzen, rückwärts, Pass, Schuss, Trick) | GAME_DESIGN §5 | Text |
| **Charaktereditor**: Name nur auf dem Gerät, Haare, Helm, Trikot, Nummer | GAME_DESIGN §5, ROADMAP | Figurenzeichnung ist schon parametrisch |
| Echte Vereinskinder als Pixelfiguren, Thorsten nennt sie (nur mit Einverständnis) | ROADMAP Phase 2 | Text |
| **Die Reise der roten Kugel**: Weltkarte, Orte, Thorsten erzählt dazwischen | ROADMAP, WORLD_ARCHITECTURE | Text |
| Szenen als Handlungsbogen (leer → Alltag → Volksfest), „die Geschichte schaltet selbst um“ | SZENEN.md | Daten da, kein Umschalter |
| Zeitreise mit „Damals“ (Häuser und Bäume früherer Jahre) | ROADMAP Phase 4 | nur das Wetter |
| Comic-Effekte (RUMMS!, BÄM!, Vögelchen beim Sturz) | VISUELLE_NEUAUSRICHTUNG §5 | Text |
| **Comicstil und „Eilenriede-Bande“** (Bonny und Waldtiere als Team), Helm mit Ohr-Aussparung | VISUELLE_NEUAUSRICHTUNG §10 | 26.11. als Prototyp gebaut, **27.11. entfernt**; seitdem Pixel-Art. Das Dokument nennt es noch „Entscheidung“ |
| Müllabfuhr als Ereignis, Stadionsprecher-Lauftext, Buhrufe | VERKEHR.md, HANDOVER | Text |
| Weitere Orte, Eishockey, Street Hockey, Beer League, Freestyle | GAME_DESIGN §8–10 | Text |

Freigegebene Assets ohne Verwendung: Skater-Ansichten von hinten, vorn und iso (nur in der alten Cesium-Welt),
`equipment.stick`, `character.skater.glide`; Bögen `muede` und `schuss` der Hockeyfiguren.

## 3. Neu mit dem Auftrag vom 29.11. (zu entwickeln)

- Die **Pixel-Erweckung**: Hannover beginnt weiß und still, nur der Bonifatiusplatz pulsiert; die Borstentiere
  bringen Farbe, Natur und Leben in die Stadt.
- Mama als Chronistin mit **eigener Chronik** über die ganze Welt (bisher: Familienalbum).
- **Papa als liebenswerter Trottel**, Hauptquelle des Humors (bisher: ungeschickt, mutig, Stürze).
- **Gemeinsame, dauerhafte Welt**: alle Spieler verwandeln dieselbe Stadt (bisher: alles nur auf dem Gerät).
- **Drei Bildschichten**: weiße Architektur, lebende Natur, Pixel-Spielwelt.
- Stufen der Verwandlung von der weißen Stadt bis zur lebendigen Stadt.

## Widersprüche, die entschieden werden müssen

Siehe [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md). Die wichtigsten:

1. **Fotorealismus oder weiße Stadt.** GAME_DESIGN §2.1 und deine Aussage vom 29.11. („ich mag den Fotorealismus“)
   gegen „Hannover beginnt weiß“.
2. **Comic-Tierbande oder Pixel-Kinder.** Im Code gilt Pixel-Art mit Menschenkindern; das Dokument nennt die
   Waldtier-Bande noch entschieden.
3. **Gemeinsame Welt oder nur auf dem Gerät.** GAME_DESIGN §10: „kein Konto, keine Online-Funktionen“.
4. **Lebenswege ohne Leiter** gegen eine Fortschrittsstufe der Stadt.
