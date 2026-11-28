# Parkende Autos

Die Autos stehen in den Parkbuchten, die der Boden nach Regel markiert (`docs/BODEN.md`, Kleinteile).

**Warum Modelle:** Jedes Auto ist ein kleines 3D-Modell mit Pixel-Textur, kein Sprite. Ein Sprite dreht sich immer zur Kamera; ein geparktes Auto muss längs zum Bordstein stehen bleiben, auch wenn man um den Platz fährt.

## Wie ein Auto entsteht (`src/welt/autos.js`)

- **Form:** Unterbau, Kabine und Räder sind Seitenprofile, die über die Breite gezogen werden (`typen`, `teile`, `netz`).
- **Typen:** Kleinwagen, Kombi und Lieferwagen.
- **Bild:** Es wird im Code aus denselben Profilen gezeichnet, mit 12,5 Pixeln je Meter wie Häuser und Boden (`zeichneAtlas`). So liegt jede Kontur auf einer Kante des Modells.
- **Lack:** Der Lack ist eine Schlüsselfarbe im Bild; jedes Auto bringt seine eigene Farbe mit.
- **Zeichnen:** Alle Autos zusammen sind ein Primitive. Im Winter liegt Schnee auf den Dächern, bei Regen sind sie dunkler (`bodenZustand`).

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

Die Autos sind **zur Wahl, nicht freigegeben**. Der Besitzer wählt einen von vier Stilen; bis dahin steht `stil` auf `null` und es steht kein Auto im Viertel.

| Stil | Aussehen |
|---|---|
| 1 | kantig |
| 2 | gefast |
| 3 | niedlich: kürzer, höher, größere Räder |
| 4 | niedlich mit dicker Kontur |

**Zum Ansehen:**
- `welt.html?autostil=3` zeigt einen Stil.
- `window.weltAutos.stelle(2)` wechselt ihn zur Laufzeit.
- `?autos=0` schaltet die Autos aus.

## Noch offen

- Szenen-Schlüssel `fahrzeuge` (Füllung je Szene: leer, Alltag, Volksfest).
- Die Figur geht noch durch Autos; ihre Grundrisse kommen in die Hindernisse (`hindernisse.js`).
- Fahrräder an den Fahrradständern.
- Fahrende Fahrzeuge (Roadmap Schritt 5).
