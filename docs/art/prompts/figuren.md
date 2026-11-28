# Leben im Viertel: Zuschauer und Tiere (2026-11-28)

Fünf animierte Figuren im Maß der Spielerfigur (23 Pixel je Meter). **Sie warten auf die Freigabe des Besitzers** und sind bis dahin nur mit `welt.html?preview=art` zu sehen.

## Standbilder

Modell `pixel-engine-image-v1`, 4 Varianten je Motiv, 6 Credits je Bild. Stil wie in `niedlich.md`: „cute chibi pixel art, 1px warm dark brown outline, flat colours, one shade step, light from upper left“, dazu „Cute, rounded, friendly, very readable. No ground, no shadow.“

| Motiv | Größe | Auftrag (Kern) | Vorschlag |
|---|---|---|---|
| Kind | 26 × 32 | kid watching a street hockey game, bobble hat in dark green with a cream pompom, orange scarf, both arms raised cheering | Variante 2 (als einzige ohne Schläger) |
| Eltern | 26 × 40 | adult parent, long warm coat, scarf, paper coffee cup in one hand | Variante 2 |
| Oma | 24 × 30 | grandmother in a seated pose, grey hair bun, round glasses, cardigan, handbag | Variante 3 |
| Taube | 16 × 16 | city pigeon, plump round grey body, shiny green neck, orange feet | Variante 2 |
| Hund | 22 × 20 | small dog sitting, floppy ears, brown and white, red collar, tongue out | Variante 1 |

Die Oma kam in allen vier Varianten mit eigener Bank, obwohl der Auftrag „only the person, no bench“ sagte. Sie steht deshalb als Ganzes dort, wo sonst jede vierte Bank stünde.

## Animationen

`animate_game_art`, Modell `pixel-engine-v1.5`, 8 Bilder, 26 Credits je Animation, `auto_enhance_prompt: false`:

| Figur | Bewegung |
|---|---|
| Kind | bounces up and down a little on both feet and waves both raised arms from side to side |
| Eltern | lifts the paper coffee cup to the mouth, takes a sip, lowers it again, gentle breathing sway |
| Oma | nods her head gently and lifts one hand in a small friendly wave; the bench does not move |
| Taube | dips its head down to the ground twice, then lifts it and bobs its head |
| Hund | stays sitting and wags its tail quickly, panting with its tongue out |

Nachbearbeitung: Beim Kind lag in jedem Bild ein loser Gegenstand (ein Puck) neben den Füßen; er ist entfernt.

## Aufstellung

Im Manifest (`place`), nichts von Hand im Code:

- **Kinder und Eltern** stehen außen am Zaun: an der Längsseite gegenüber der Spielkamera und an beiden Schmalseiten, nicht vor den Türen (`court`, Liste von Platzmetern).
- **Oma** sitzt auf jeder vierten kartierten Bank (`jede: 4, versatz: 1`); die schlichte Bank weicht dort von selbst.
- **Tauben** picken auf dem Sand neben dem Platz, ein **Hund** sitzt bei einem Elternteil, einer an einer Bank.
- Jede Figur spielt in ihrem eigenen Takt (`frameMs`), gleiche Figuren ein paar Bilder versetzt, jede zweite gespiegelt.

Die Figuren bewegen sich, solange die Welt gezeichnet wird: im Spiel 20-mal je Sekunde, beim Fahren 10-mal. Man kann durch sie hindurchfahren; sie sind keine Hindernisse.
