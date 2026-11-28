# Parkende Autos und Fahrräder

Die Autos stehen in den Parkbuchten, die der Boden nach Regel markiert (`docs/BODEN.md`, Kleinteile).

**Warum Modelle:** Jedes Auto ist ein kleines 3D-Modell mit Pixel-Textur, kein Sprite. Ein Sprite dreht sich immer zur Kamera; ein geparktes Auto muss längs zum Bordstein stehen bleiben, auch wenn man um den Platz fährt.

## Wie ein Auto entsteht (`src/welt/autos.js`)

- **Form:** Unterbau, Kabine und Räder sind Seitenprofile, die über die Breite gezogen werden (`typen`, `teile`, `netz`).
- **Typen:** Kleinwagen, Kombi und Lieferwagen.
- **Bild:** Es wird im Code aus denselben Profilen gezeichnet, mit 12,5 Pixeln je Meter wie Häuser und Boden (`zeichneAtlas`). So liegt jede Kontur auf einer Kante des Modells.
- **Lack:** Der Lack ist eine Schlüsselfarbe im Bild; jedes Auto bringt seine eigene Farbe mit.
- **Zeichnen:** Alle Autos zusammen sind ein Primitive. Im Winter liegt Schnee auf den Dächern, bei Regen sind sie dunkler (`bodenZustand`).

## Sprites (seit Stand 40)

Die Seiten der Autos und Fahrräder sind gezeichnete Sprites von SpriteCook (`assets/welt/autos/`, `docs/art/prompts/fahrzeuge.md`).

- **Größe:** 25 px je Meter, wie die Figuren.
- **Gewählt:** Kleinwagen 3, Kombi 2, Lieferwagen 2, Rad 2. Die Auswahl hat der Besitzer übertragen.
- **Modell bleibt:** Sie bleiben Modelle, damit ein Auto längs am Bordstein steht, egal von wo man schaut.
- **Umriss aus dem Bild:** Die Modelle werden aus dem Sprite gerechnet (`mitBild`).
  - Höhe aus dem Seitenverhältnis des Bildes.
  - Unterbau und Kabine als konvexe Hülle dessen, was das Bild unter und über der Gürtellinie zeigt.
  - Die Räder sind im Bild.
- **Umfärben:** Der Lack ist im Bild reines Grün (#3cb043). Jedes Auto färbt es in seine Farbe um (`istLack`); Glas, Lichter, Reifen und Kontur bleiben.
- **Fahrrad:** eine dünne Scheibe mit dem Sprite. Wo das Bild durchsichtig ist, ist das Rad es auch.
- **Noch von Hand im Code gezeichnet:** Front, Heck und Dach.
- **Ohne Sprites:** `?autobilder=0` zeigt die Modelle mit gezeichneten Seiten.

## Wo sie stehen

| Regel | Wo |
|---|---|
| Ein Auto steht zwischen zwei Trennstrichen derselben Bordsteinkante, die eine Bucht voneinander entfernt liegen. | `stellplaetze` |
| Liegen zwei Bordsteine so nah, dass sich Plätze überdecken, behält der erste seinen Platz. | `stellplaetze` |
| Jeder Platz zieht einmal eine Zahl. Besetzt ist er, wenn die Zahl unter der Füllung liegt; eine vollere Szene behält also jedes Auto einer leereren. | `besetze` |
| Typ und Farbe hängen am Platz, nicht an der Füllung. | `besetze` |
| Zwei benachbarte Plätze haben nie dieselbe Farbe. | `besetze` |
| Querparken nimmt nur Kleinwagen. | `besetze` |

**Regeln in `assets/welt/autos.json`:**
- Gewichte der Typen
- Lackfarben
- Umkreis um den Platz (220 m)
- Füllung (0,7)
- `stil`: der gewählte Stil

## Stand

**Gewählt: Stil 3 (niedlich)**: kürzer, höher, rundlicher, größere Räder. Der Besitzer ist am 2026-11-28 der Empfehlung gefolgt. Die anderen Stile bleiben zum Vergleich ansehbar: `welt.html?autostil=1` (kantig), `2` (gefast), `4` (niedlich mit dicker Kontur). `window.weltAutos.stelle(n)` wechselt zur Laufzeit, `?autos=0` schaltet die Autos aus.

- **Szenen:** Der Schlüssel `fahrzeuge` sagt mit `fuelle`, wie voll die Straßen sind:

  | Szene | `fuelle` | Autos |
  |---|---|---|
  | leer | 0,35 | |
  | Alltag | 0,6 | rund 390 |
  | Volksfest | 0,95 | rund 600 |

  Wer am Alltag parkt, steht am Volksfest am selben Platz im selben Auto.
- **Hindernisse:** Die laufende Figur geht um die Autos herum. Ihre Grundrisse werden bei jedem Szenenwechsel in die Wände gelegt (`ersetzeZusatz` in `hindernisse.js`).
- **Gemessen am 2026-11-28 im Software-Renderer der Testumgebung (SwiftShader, 1000 × 650):**
  - Volksfest mit rund 600 Autos und rund 150 000 Ecken: 6,0 ms je Bild; zweite Messung mit Autos: 4,2 ms.
  - Ohne Autos: 5,7 ms.
  - Ein messbarer Unterschied ist das nicht.
- **Nicht gemessen:** Handy, Tablet, echte Grafikkarte.

## Fahrräder

Fahrräder sind Modelle wie die Autos (`fahrrad`) und haben dieselbe Szenen-Füllung. Die Figur kommt an ihnen vorbei; sie sind kein Hindernis.

- **Form:** dünne Rohre im Lack, Sattel und Lenker dunkel, Räder zum Durchsehen.
- **Wo und wie viele:**
  - Sie stehen an jedem kartierten Fahrradstand (`amenity=bicycle_parking`).
  - Es gibt so viele Plätze, wie der Stand hat (`capacity`), höchstens `max`.
  - Sie stehen in einer Reihe längs zum nächsten Bordstein oder Fußweg, quer dazu und leicht versetzt.
- **Stand auf der Fahrbahn:** Ist ein Stand auf der Fahrbahn kartiert (ein Bügel in einer früheren Parkbucht), stehen die Räder dort, wo die Art-Bibliothek den Bügel hinstellt: hinter dem Bordstein.
- **Keine Autos am Stand:** In 3,5 m um einen Fahrradstand parkt kein Auto.
- **Regeln:** in `autos.json` unter `fahrraeder`.

## Noch offen

- Fahrende Fahrzeuge (Roadmap Schritt 5).
