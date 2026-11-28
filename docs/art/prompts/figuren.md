# Leben im Viertel: Zuschauer und Tiere (2026-11-28)

Fünf animierte Figuren im Maß der Spielerfigur (23 Pixel je Meter). Der Besitzer hat sie am 2026-11-28 freigegeben, mit einer Regel: **Jede Figur darf im Spiel nur einmal vorkommen.** Wo eine Figur mehrfach steht, müssen mindestens die Farben wechseln oder Assets gemischt werden.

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

Wer wo steht, sagt seit dem 2026-11-28 die **Szene**, nicht mehr das Manifest: `locations/boni/szenen/`, beschrieben in `docs/SZENEN.md`. Das Manifest sagt nur noch, was eine Figur ist.

- **Kinder** stehen in der ersten Reihe am Zaun, **Erwachsene** in der zweiten: an der Längsseite gegenüber der Spielkamera, zwischen den Türen. An beiden Schmalseiten stehen alle gemischt.
- **Oma** sitzt auf jeder vierten kartierten Bank; die schlichte Bank weicht dort von selbst.
- **Tauben** picken auf dem Sand neben dem Platz, **Hunde** sitzen hinter der zweiten Reihe und an den Schmalseiten.
- Jede Figur spielt in ihrem eigenen Takt (`frameMs`), gleiche Figuren ein paar Bilder versetzt, jede zweite gespiegelt.
- Bei Jubel (die Szene bestimmt, wann) bewegen sich alle doppelt so schnell, und wer kann, hüpft (`huepft` im Manifest: Kinder 25 bis 30 cm, Eltern 12 cm, Opa 6 cm; Oma, Kinderwagen und Tauben bleiben am Boden).

Die Figuren bewegen sich, solange die Welt gezeichnet wird: im Spiel 20-mal je Sekunde, beim Fahren 10-mal. Man kann durch sie hindurchfahren; sie sind keine Hindernisse.

## Keine Figur zweimal

So wird die Regel des Besitzers eingehalten:

- Ein Asset nennt im Manifest unter `varianten` seine **Farbteile**: je Teil eine Palette und die Farben des Teils im Bild, Hauptton zuerst. Beispiel Kind: Mütze, Jacke, Haar, Haut.
- Die **Paletten** stehen in `src/welt/bibliothek.js` (`PALETTEN`): Kleidung (10 Farben), gedeckte Töne, Haar, graues Haar, Haut, Fell, Gefieder, Taubenhals.
- `varianten()` wählt je Figur für jedes Teil eine Farbe, nach Nummer und Kennung, und vergibt **keine Kombination zweimal**. Gibt es mehr Figuren als Kombinationen, bricht es mit einem Fehler ab.
- `ersatzfarben()` färbt um: Der Hauptton eines Teils wird zur gewählten Farbe, die anderen Töne behalten ihren Abstand in Helligkeit und Sättigung. Schattierung und Umriss bleiben, wie gezeichnet.
- `npm run assets:check` prüft, dass jede genannte Farbe im Bild vorkommt und zu genau einem Teil gehört.

| Figur | Farbteile | Kombinationen | Beim Volksfest |
|---|---|---|---|
| Kind | Mütze, Jacke, Haar, Haut | 2400 | 7 |
| Eltern | Mantel, Schal, Haar, Haut | 2400 | 5 |
| Oma | Jacke, Haar, Haut, Rock | 800 | 6 |
| Taube | Gefieder, Hals | 12 | 7 |
| Hund | Fell, Halsband | 50 | 3 |

**Grenzen:** Figuren derselben Zeichnung haben dieselbe Gestalt und dieselbe Bewegung, sie unterscheiden sich in den Farben. Für verschiedene Gestalten gibt es die zweite Runde (unten). Bei den Tauben sind von 12 Kombinationen 7 vergeben: Mehr als 12 Tauben gehen nicht ohne neue Farben.

## Zweite Runde: sechs weitere Gestalten (2026-11-28, freigegeben)

Der Besitzer wollte nach der ersten Runde mehr gezeichnete Figuren, damit sich auch die Gestalten unterscheiden („Assets mischen“). Bestellt wie oben: Standbilder mit `pixel-engine-image-v1` (4 Varianten, 24 Credits je Motiv), die gewählte Variante animiert mit `pixel-engine-v1.5` (8 Bilder, 26 Credits). Zusammen 300 Credits. Vergleichsbogen: `art/candidates/2026-11-28-figuren2/sheet.png` (lokal, nicht im Repository).

| Figur | Kennung | Größe | Auftrag (Kern) | Vorschlag | Bewegung |
|---|---|---|---|---|---|
| Kind mit Zöpfen | `character.zuschauer.kind-zopf` | 26 × 32 | two short pigtails, fluffy white earmuffs, puffy blue winter jacket, yellow mittens | Variante 4 | bounces a little and pumps the hockey stick up and down in a cheer |
| Kind mit Helm | `character.zuschauer.kind-helm` | 26 × 34 | red hockey helmet, oversized teal jersey, holding one hockey stick upright like a staff, other hand on the hip | Variante 2 | taps the stick on the ground twice, shifts the weight from one foot to the other |
| Elternteil mit Kinderwagen | `character.zuschauer.kinderwagen` | 40 × 40 | purple beanie, short beard, green puffer jacket, both hands on the handle of a mustard yellow pram | Variante 1 | gently rocks the pram forward and back |
| Opa | `character.zuschauer.opa` | 26 × 40 | flat cap, white moustache, round glasses, long olive coat, red scarf, walking cane | Variante 2 | nods slowly, lifts the cane a little and sets it down |
| Jugendliche | `character.zuschauer.jugend` | 26 × 38 | big yellow headphones, loose purple hoodie, skateboard under one arm | Variante 2 | nods the head to the music, sways slightly |
| Dackel | `character.tiere.dackel` | 30 × 18 | dachshund standing on four very short legs, long body, blue collar | Variante 4 | wags its tail quickly, one small happy bark |

Freigabe des Besitzers am 2026-11-28 mit einer Auflage: Ein Hockeyschläger darf nicht unten **und** oben gebogen sein. Beim Kind mit Helm war er das (wie ein Bogen); das obere Ende ist in allen acht Bildern gerade gezeichnet, von Hand im Code, ohne neue Bestellung. Künftige Aufträge mit Schläger sagen deshalb: „straight shaft, blade only at the bottom“.

Das Kind mit Zöpfen kam in allen vier Varianten mit Hockeyschläger, obwohl der Auftrag „no hockey stick“ sagte; es jubelt jetzt mit dem Schläger. Nachbearbeitung: In zwei Bildern seiner Animation blieb beim Hüpfen ein loses Stück am Boden liegen; es ist entfernt.

### Gemischt aufgestellt

Die Figuren beider Runden stehen gemischt: Die Szene nennt je Gruppe von Stellen eine Liste von Figuren und verteilt sie reihum (`docs/SZENEN.md`). Beim Volksfest stehen 7 jubelnde Kinder, 6 mit Zöpfen, 6 mit Helm, 5 Eltern, 4 Kinderwagen, 4 Opas, 4 Jugendliche, 3 Hunde, 2 Dackel, 7 Tauben und 6 Omas. Die Regel „keine Figur zweimal“ gilt weiter: Auch die neuen haben Farbteile.

| Figur | Farbteile | Kombinationen |
|---|---|---|
| Kind mit Zöpfen | Jacke, Handschuhe, Haar (mit Schläger), Haut | 2400 |
| Kind mit Helm | Helm, Trikot, Haar, Haut | 2400 |
| Kinderwagen | Mütze, Jacke, Wagen, Bart (mit Schuhen), Haut | 24000 |
| Opa | Mütze, Mantel, Schal, Haut | 2000 |
| Jugendliche | Pulli, Kopfhörer, Haar, Haut | 2400 |
| Dackel | Fell, Halsband | 50 |

Beim Opa bleibt das Haar weiß: Schnurrbart und Brillengläser haben dieselbe Farbe, umgefärbt sähe die Brille wie eine Sonnenbrille aus. Schwarzes Haar (Jugendliche) wird beim Umfärben nicht mehr gleißend hell an den Glanzstellen: Ein Ton wird höchstens 1,6-mal so hell wie der neue Grundton (`ersatzfarben()`).
