# Hockey: Messungen

Wie man misst (Stufe A von [PLAN.md](PLAN.md)):

| Was | Befehl |
|---|---|
| Fahrgefühl in Zahlen | `node tools/test/gefuehl.mjs` (Halle) und `node tools/test/gefuehl.mjs --boni`; festgehalten in `tests/referenz/hockey-gefuehl.json`, geprüft von `tests/hockey-gefuehl.test.mjs` |
| Balance | `node tools/test/balance.mjs --games 36` (Halle) und `--boni` (echter Platz, 3 gegen 3, 2 Reihen) |
| Im Browser einstellen | `test.html?hockeylabor`: Schieberegler live, „Messen“, „Kopieren“ |
| Zufall festlegen | `src/engine/rng.js`, `setzeSeed(n)`: der Spielablauf nutzt `zufall()`; ohne Seed ist es `Math.random` |

## Stand vor der Überarbeitung (30.11., Stufe A)

**Fahrgefühl:**

| | Halle | Boni-Platz |
|---|---|---|
| Höchsttempo | 7,5 m/s | 5,7 m/s |
| Antritt bis 90 % | 0,50 s | 0,45 s |
| Ausrollen (Stick los) | 2,19 m | 1,19 m |
| Stick zurück | 1,55 m | 1,00 m |
| Kurve bei 3 m/s: Radius, Tempoverlust | 0,19 m, 67 % | 0,14 m, 82 % |
| Kurve bei 5 m/s | 0,47 m, 71 % | 0,25 m, 86 % |
| Kurve bei 7 m/s | 0,89 m, 72 % | – |

**Lesart:**
- **Kurven:** Wer den Stick quer hält, dreht fast auf der Stelle (Radius unter 1 m auch bei vollem Tempo) und verliert dabei 70–86 % des Tempos.
- **Stick zurück:** Er bremst kaum stärker als Loslassen.
- So fährt eine Spielfigur, keine Skaterin. Ziel von Stufe B: Kurven mit Radius nach Tempo und wenig Tempoverlust, ein echter Stopp.

**Balance auf dem Boni-Platz** (`balance.mjs --boni --games 12`, KI gegen KI, 3 gegen 3, 5-Minuten-Drittel):

| Kennzahl | Wert |
|---|---|
| Tore je Spiel | 2,25 |
| Torschüsse je Spiel | 188 |
| Trefferquote | 1,2 % |
| Paraden | 98,8 % |
| unbeendete Spiele | 5 von 12 (Verlängerung ohne Tor bis zur Grenze von 40 min) |

**Ursache, am Code:** Das Tor auf dem Platz ist 1,37 m breit (`locations/boni/ort.js`, Straßenhockeytor). Der Torwart deckt aber mit Hallenmaßen ab: Blockradius 0,38 m plus 0,1 am Boden (`src/game/goalie.js:51-55`). Das sind rund 0,96 m des Tors. Gegen die KI ist der echte Platz damit fast torlos.

**Folge:** In Stufe D (Schuss) und G (KI) wird der Torwart auf die Torgröße eingestellt. Für die Herausforderung „wer zuerst 3 Tore“ gilt das schon heute: Kinder treffen dort vermutlich nur dank der Zielhilfe.

**Halle zum Vergleich** (`docs/BALANCE_ANALYSE.md`): 4,6 Tore je Spiel, 44 Torschüsse, 10,4 % Trefferquote, 89,6 % Paraden.
