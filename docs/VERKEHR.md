# Fahrende Autos

Ein paar Autos fahren langsam durchs Viertel. Code: `src/welt/verkehr.js`, Regeln: `assets/welt/verkehr.json`. Die Modelle sind dieselben wie bei den parkenden Autos (`docs/AUTOS.md`, `fahrzeug` in `autos.js`), jedes fahrende als eigenes Primitive.

| Was | Regel |
|---|---|
| Straßen | Straßen aus OpenStreetMap (`residential`, `tertiary`, `unclassified`, `living_street`), mindestens 60 m lang |
| Wahl | Jedes Auto bekommt je Tag eine Straße, gewichtet nach Länge und Nähe zum Platz (`naehe` m), dazu Tempo (4,2 m/s ± 20 %), Pause, Typ und Farbe. Derselbe Tag, dieselben Autos. |
| Fahrt | `spur` m (1,7) rechts der Straßenmitte, immer mit der Nase voran. Am Ende der Straße wartet das Auto außer Sicht (40 bis 160 s) und fährt dann zurück. Wo es ist, folgt allein aus der Uhrzeit. |
| Figur | Steht die laufende Figur bis `anhalten` m (7) vor einem Auto auf seiner Spur, hält es an. |
| Blase | Gezeichnet wird nur, was höchstens `blase` m (160) von der Figur oder der Kamera entfernt ist. Fährt ein Auto im Bild, zeichnet die Welt etwa zwanzig Bilder je Sekunde. |
| Szene | `fahrzeuge.fahrend`: leer 2, Alltag 5, Volksfest 3 |

## Tageszeit und Wetter

`draussen(v, look)` verringert die Zahl der Passanten und der fahrenden Autos. Gestuft wird in Vierteln, mindestens ein Viertel bleibt draußen.

| Lage | Anteil |
|---|---|
| Nachts | ein Viertel |
| Regen | knapp die Hälfte |
| Schnee | sechs Zehntel |

## Ausschalten

`welt.html?verkehr=0`

## Noch offen

- Müllabfuhr und Eiswagen als Ereignis (eigene Sprites).
- Abbiegen an Kreuzungen. Heute fährt ein Auto nur seine eine Straße hin und zurück und taucht an ihren Enden auf und ab.
- Autos weichen einander nicht aus.
