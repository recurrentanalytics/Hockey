# Der Boden: Flächen, Kleinteile, Wetter

Der Boden des Viertels wird gezeichnet, nicht fotografiert. Er entsteht in drei Lagen, jede nach Regeln aus den Daten. Von Hand gesetzt wird nichts.

1. **Flächen** (`src/welt/boden.js`, `bodenplan`):
   - Fahrbahn, Gehweg, Hof, Rasen und Platz kommen aus der Nutzung (ALKIS) und aus OpenStreetMap.
   - Gefüllt werden sie mit den Texturen aus `assets/welt/boden/boden.json`.
   - Die Bordsteine sind der Umriss der Fahrbahn.
2. **Kleinteile** (`src/welt/bodenzier.js`, `kleinteile`): Gullys, Baumscheiben, Parkbuchten, Bordsteinabsenkungen, Kreidebilder. Die Regeln stehen in `boden.json` unter `kleinteile`.
3. **Wetter und Jahreszeit** (`bodenZustand`): nasser Asphalt und Pfützen, Laub, Schnee. Woher die Werte kommen, steht im Abschnitt „Wetter und Jahreszeit“ unten.

Die Kacheln werden gemalt, wenn Cesium sie anfordert (`bodenKacheln`). Auf der feinsten Stufe sind es 12,5 Pixel je Meter, so groß wie die Pixel der Hausfassaden.

## Kleinteile

| Teil | Regel | Schlüssel in `kleinteile` |
|---|---|---|
| Gully | Am Bordstein entlang alle `abstand` m (22), `vomBord` m (0,35) in der Rinne. Kein Gully in einer Absenkung, an einer Ecke oder auf einer Baumscheibe. | `gully` |
| Baumscheibe | Um jeden Baum, der auf Fahrbahn oder Gehweg steht. Der Radius wächst mit dem Stamm (`min` … `max`). Bäume auf Rasen und Sand bekommen keine. | `baumscheibe` |
| Bordsteinabsenkung | Überall, wo ein Fußweg (2,4 m breit, mit Rillenplatten) oder eine Einfahrt (4 m) den Bordstein kreuzt. Dazu an kartierten Querungen (`kerb=lowered`, `highway=crossing`) im Umkreis von `fang` m. | `absenkung` |
| Parkbucht | Die Straße sagt in OpenStreetMap je Seite, ob dort geparkt wird (`parking:left/right/both`) und wie (`…:orientation`). Bei `lane` oder `street_side` gibt es weiße Trennstriche je Bucht. Bei `lane` kommt eine gestrichelte Außenlinie dazu. Nicht an Ecken, Absenkungen und Baumscheiben. | `parken` |
| Kreidebild | `anzahl` Bilder auf dem Platz, `weit` m vom Zaun. Nie näher als 3 m an einer Tür oder 1,8 m an einem Stamm, untereinander mindestens `abstand` m. Jedes Bild hat ein anderes Motiv (Himmel und Hölle, Sonne, Blume, Herz, Stern, Schnecke). | `kreide` |
| Pfütze | In der Rinne alle `rinne` m mit dem Anteil `anteil`, dazu in Mulden des Platzes (ein Raster von `feld` m, Anteil `mulden`). Nie auf dem Spielfeld. Sichtbar nur bei Regen. | `pfuetzen` |

Der Zufall ist stabil (`streuung`). Bei jedem Laden liegt alles am selben Ort. Ändern sich die Daten, verschiebt sich nur das, was an ihnen hängt.

## Wetter und Jahreszeit

Wetter, Uhrzeit und Jahreszeit kommen aus `src/intro/environment.js` (`visuals`). `bodenZustand` macht daraus drei Stufen:

| Zustand | Woher | Was der Boden zeigt |
|---|---|---|
| `nass` (0, ½, 1) | Regen | dunklerer, leicht blauer Boden; ab ½ Pfützen mit Lichtreflex; Kreide verblasst |
| `laub` (in Vierteln) | Tag im Jahr (`laubAmBoden`): ab Oktober, voll im November, zum Jahreswechsel gefegt | Blätter in Herbstfarben unter jeder Krone |
| `schnee` (0, ½, 1) | Schnee | alles weiß; die Fahrbahn geräumt, grauer Matsch; kein Laub, keine Nässe |
| `nacht` (0, ½, 1) | Tageslicht (`day`) | unter jeder Laterne ein warmer Lichtkegel, zum Rand hin gerastert |

Ändert sich der Zustand, werden die Kacheln mit einer neuen Ebene neu gemalt. Die alte Ebene verschwindet erst, wenn die neue darüber liegt, so flackert nichts. Das Spielfeld zeigt seinen eigenen Zustand (Laub, Nässe, Schnee im Shader des Platzes). Der Boden malt nur dort, wo schon Boden ist.

## Abends und nachts

Was von selbst leuchtet, hat eine eigene Schlüsselfarbe (`LEUCHT_FARBE` in `src/intro/environment.js`). Der Farbabgleich der Nacht dunkelt die ganze Szene ab, nur Pixel in dieser Farbe lässt er hell.

- **Fenster:** In den Häusern geht abends ein Teil der Fenster an, etwa vier von zehn (`u_nacht`, `u_tag` in `src/welt/haeuser.js`).
  - Welche, entscheidet der Zufall je Haus, Fenster und Tag.
  - In der Dämmerung erst gerastert, dann ganz.
  - Bei den gemalten Fassaden wird das Glas an seiner Farbe erkannt.
- **Laternen:** Jede Straßenlaterne hat nachts einen Schein am Kopf (`welt.js`) und einen Lichtkegel am Boden (oben, `nacht`).

## Ausschalten (zum Vergleichen)

- `welt.html?kleinteile=0`: ohne Kleinteile
- `welt.html?bodenwetter=0`: Boden ohne Wetter

## Freigabe

Texturen, Kleinteile und Wetter hat der Besitzer am 2026-11-28 freigegeben („Boden Go“, nach den Vorher-Nachher-Bildern).
