# Hockey-Überarbeitung auf der Entwicklungsseite

Für die Leitung (Entwicklungs-Thread, Max), die die Entwicklungsseite baut. Wunsch des Besitzers (01.12.): Das ganze Tuning, alle Messläufe und Ergebnisse seit Anfang, vorher und nachher, Werte und Gefühl, sollen dort groß und möglichst interaktiv zu sehen sein.

## Die Daten

**`docs/hockey/verlauf.json`**, erzeugt von `node tools/test/hockey-verlauf.mjs --aus docs/hockey/verlauf.json`.

- **Wie gemessen wird:** Jeder Stand (Commit) wird mit `git archive` entpackt und mit **derselben heutigen Messung** vermessen. So sind die Zahlen über alle Stufen vergleichbar.
- **Dauer:** etwa 2 Minuten.
- **Neuer Stand:** In `STUFEN` im Werkzeug ergänzen, oder `--stufen "E:<commit>"` übergeben.

```text
{ version, erzeugt, werkzeug, hinweis,
  stufen: [ {
    stufe ("vorher" | "B" | "C" | "D" …), titel, notiz (was sich änderte), commit, datum, betreff,
    werte:   { halle: { SKATE, SHOT }, boni: { SKATE, SHOT } },          // die Einstellungen
    gefuehl: { halle | boni: {
      hoechst (m/s), antritt_s (0 → 90 %), ausrollen_m (Stick los), stopp_m (Stick zurück / Bremse),
      wende: { "3" | "5" | "7": { radius_m, tempoverlust (0…1), seitenzug_g } },   // Kurve bei 3/5/7 m/s
      rueckwaerts: { tempo (m/s), blickGehalten } } },                   // Bremse halten, Stick zurück (Stufe H)
    balance: { halle | boni: {
      spiele, spieler, reihen, toreJeSpiel, toreSE, toreJe10min, torschuesseJeSpiel, versucheJeSpiel,
      trefferquote, paraden, passquote, paesseJeSpiel, pfostenJeSpiel, strafenJeSpiel, unbeendet,
      nachEntfernung: [ { bereich, schuesse, tore, quote } ],
      jeStufe: { easy | normal | hard: { toreJeSpiel, paraden } } } },
    wetter: { trocken | regen | schnee | glaette | hitze | wind: {
      ballWeg, ballZeit, ballDrift, ballSprung, anfahrenS, bremswegM, wendenS, stuerzeVon200 } } | null
  } ] }
```

**Herkunft der Zahlen:**

| Bereich | Quelle |
|---|---|
| Fahrgefühl | `tools/test/gefuehl.mjs` am echten Skater-Code des Stands |
| Balance | `tools/test/balance.mjs`: KI gegen KI, feste Seeds; Halle 36 Spiele, Boni 12 |
| Wetter | die Referenz der Wetter-Sonde des Stands |

Ausführlich in Worten: `docs/hockey/MESSUNGEN.md`; Hintergrund: `BESTANDSAUFNAHME.md` und `PLAN.md`.

## Was die Zahlen erzählen (Kern für die Seite)

| | vorher | B | D | G | H |
|---|---|---|---|---|---|
| Kurve bei 7 m/s (Halle): Radius | 0,89 m | 3,61 m | 3,61 m | 3,61 m | 3,61 m |
| Kurve bei 7 m/s (Halle): Tempoverlust | 72 % | 3 % | 3 % | 3 % | 3 % |
| Stopp aus Höchsttempo (Halle) | 1,55 m (nur Stick zurück) | 1,22 m (Hockey-Stopp) | 1,22 m | 1,22 m | 1,22 m |
| Ausrollen (Halle) | 2,19 m | 5,94 m | 5,94 m | 5,94 m | 5,94 m |
| Rückwärts mit Blick nach vorn (Halle) | nein, dreht um | nein | nein | nein | 4,5 m/s |
| Tore je Spiel, Halle | 4,58 | 5,92 | 5,92 | 7,72 | 7,53 |
| Tore je Spiel, Boni | 2,25 | 2,75 | 3,17 | 3,92 | 4,00 |
| Paraden auf dem Boni-Platz | 98,8 % | 96,8 % | 96,3 % | 93,9 % | 93,8 % |
| Strafen je Spiel, Halle | 6,6 | 5,3 | 5,3 | 5,8 | 3,3 |

Jeder Wert stammt aus der Messung in `verlauf.json`.

**Die Geschichte dahinter:**
- Vorher drehte die Figur auf der Stelle und verlor dabei fast alles Tempo. Das ist eine Spielfigur, keine Skaterin.
- Jetzt fährt sie schnell weite Bögen, langsam enge, und bremst aktiv.
- Die Halle hat das angestrebte Tempo von etwa 6 Toren je Spiel.
- Seit Stufe H hat die Figur einen Körper: Sie fährt rückwärts mit Blick nach vorn, legt sich in die Kurve, hat eine Stockseite. Die KI-Verteidiger halten den Abstand rückwärts statt hineinzustochern, deshalb fallen die Strafen fast um die Hälfte.
- Der Boni-Platz war gegen die KI fast torlos. Seit Stufe G (Schusswahl und Zielen der KI im Maß des kleinen Tores) fallen dort fast doppelt so viele Tore wie vorher; die Halle liegt wieder beim ursprünglichen Ziel von etwa 7,5.

## Vorschläge für die Seite

1. **Vorher/nachher-Kurve:** Die Bahn einer Kurve bei 3, 5 und 7 m/s als Linie, vorher gegen jetzt. Daten: `gefuehl.*.wende`. Am stärksten wirkt eine Animation, in der die Figur die Kurve fährt.
2. **Stopp und Ausrollen:** Balken je Stufe und Ort (`stopp_m`, `ausrollen_m`).
3. **Tore je Spiel je Stufe:** Halle und Boni nebeneinander, mit Fehlerbalken (`toreSE`). Dazu die Paraden auf dem Boni-Platz als zweite Kurve.
4. **Treffer nach Entfernung:** gestapelte Balken je Bereich (`nachEntfernung`): wo Tore fallen und wo nicht.
5. **Wetter:** Bremsweg, Wenden und Stürze je Wetter (`wetter`), vorher gegen jetzt.
6. **Einstellungen:** eine Tabelle von `werte.*.SKATE`, mit hervorgehobenem Unterschied zwischen den Stufen.

## Interaktiv

**Live messen statt nur Zahlen zeigen.** Die Messung des Fahrgefühls läuft auch im Browser, mit dem echten Code des Spiels:

```js
import { SKATE, RINK } from '<spiel>/src/config.js';
import { Skater } from '<spiel>/src/world/skater.js';
import { miss } from '<spiel>/src/diag/hockeygefuehl.js';
SKATE.kurveSchnell = 1.4;                 // ein Schieberegler setzt einen Wert …
const m = miss({ Skater, SKATE, RINK });  // … und die Seite zeigt sofort Radius, Stopp, Antritt
```

- Welche Werte es gibt und was sie bedeuten: `src/config.js`, Kommentar über `ARENA_SKATE`.
- Ein fertiges Labor mit Schiebereglern gibt es schon: `test.html?hockeylabor` (`src/test/labor.js`). Es lässt sich einbetten, oder die Seite baut es in ihrem Stil nach.
- Dass der Seiten-Server `src/` ausliefert, ist nicht geprüft; der Import oben setzt das voraus.

**Spielbar:** Die Übungen (`index.html` → MEHR → ÜBUNGEN) zeigen das neue Fahren und Schießen direkt.

## Ehrlich

- **Bildraten** aus der Entwicklungsumgebung (Software-Grafik) sagen nichts über Geräte und gehören nicht auf die Seite. Gerätewerte gibt es nur aus den Messungen des Besitzers (`docs/DREI_PROBE.md`, Stadt-Messfahrt T21).
- **Das Gefühl selbst** ist nur am Gerät zu beurteilen. Die Zahlen zeigen, was sich am Modell geändert hat, nicht, wie es sich anfühlt. Ein Spieltest des Besitzers steht aus.
- **Die KI-Balance** misst die neuen Möglichkeiten seit Stufe I mit: Die KI täuscht, lupft, schießt direkt und zieht von der Spitze ab, je nach Stufe. Bis Stufe H nutzte sie davon nur die Schussarten.
