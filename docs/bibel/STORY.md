# Die Story: grober Ablauf

Stand 29.11.2026 · Entwurf nach den Vorgaben des Besitzers vom 29.11. Noch nichts davon ist gebaut.
Grundgedanke: **Alles, was wir schon gebaut haben (die bunten Pixel-Häuser, die Leute, die Tiere, die Autos), ist
nicht verloren: Es ist das Ziel.** Das Spiel beginnt mit allem weiß und still, und die Kinder holen es Stück für Stück
zurück.

---

## 1. Der Anfang: der Anflug (neuer Text)

Winter. Es schneit. Von außen lebt der Planet (Satellitenbild, Wolken, Schnee). Unten: Hannover ganz weiß. **Überall**
weiße Häuser, auch die, die heute bunt sind; weiße Bäume, weiße Bänke, weiße Laternen. **Keine Menschen, keine
Tiere**, auch nicht die Pixel-Figuren, die es schon gibt. Kein Verkehr. Nur fallender Schnee und Stille.

Gesprochen von Thorsten (Entwurf; die ersten Sätze wie heute, damit der Anfang vertraut bleibt):

| # | Bild | Text |
|---|---|---|
| 1 | das Weltall, die Erde | „Ganz weit draußen, im großen, dunklen Weltall … schwebt eine kleine blaue Kugel.“ |
| 2 | Europa, Deutschland | „Auf dieser Kugel gibt es ein Land.“ |
| 3 | Hannover kommt näher, alles weiß | „In diesem Land eine Stadt. Weiß wie ein leeres Blatt Papier.“ |
| 4 | Straßen, Ampeln, Bürofenster, niemand zu sehen | „Hier wohnen die Großen. Sie haben Termine, Sitzungen, Formulare und Staus.“ |
| 5 | tiefer über weißen Dächern | „Irgendwann hatten sie keine Zeit mehr zum Spielen. Da wurde ihre Stadt weiß. Erst ein Fenster, dann eine Straße, dann alles.“ |
| 6 | Papier fällt über dem Platz, Reif überall | „Eisig kalt, und Papier fällt vom Himmel. Die Stadt hat vergessen, wie Lachen klingt.“ |
| 7 | der Platz unter großen, kahlen Bäumen | „Doch mitten in der Stadt liegt ein kleiner Platz unter großen Bäumen. Und tief unter dem Papier …“ |
| 8 | ein rotes Leuchten unter dem Papier, das pocht | „… pocht etwas. Rot und warm, wie ein kleines Herz. Ein Puck, so groß wie eine Kinderhand.“ |
| 9 | das Leuchten, leise | „Einst haben hier Kinder gespielt. Man hörte sie lachen, bis die Laternen angingen.“ |
| 10 | das Leuchten | „Die Legende sagt: Wenn unerschrockene Kinder den Puck wieder ins Spiel bringen … wacht die Stadt auf.“ |

Im Spiel seit Stand 128 (`src/welt/anflug.js`): Der Flug bis über den Platz bleibt wie bisher (das Video passt), die
Sätze 6–10 laufen, während die Kamera über dem Platz steht; 53 s statt 31 s. Gesprochen sind bisher nur die Sätze 1
und 2; die neuen brauchen die Stimme (Piper mit Thorsten, `tools/voice/make_voice.py`), die auf diesem Rechner nicht
installiert ist.

Bestätigt am 30.11.: die Legende so, „Kinderhand“. Länge etwa 45 s statt heute 30 s; der Satz über die Erwachsenen
soll traurig und ein bisschen komisch klingen, nicht anklagend: Sie sind nicht böse, nur festgefahren.

## 2. Die erste Szene: der Puck

1. Das Kind (die Spielfigur) steht allein am weißen, verschneiten Platz. Nur der rote Puck pulsiert unter dem Schnee in
   der Mitte.
2. Es gräbt den Puck aus. Bei der ersten Berührung: ein Pulsschlag. Die Linien des Platzes leuchten auf, werden
   Pixel. Ein Stück Asphalt taut, das erste bisschen Farbe.
3. Erste Schüsse, erste Stürze (lustig, nie strafend). Mit jedem Treffer pulsiert der Puck, und der Platz wird bunter:
   Tore, Zaun, Bande.
4. **Papa** kommt dazu. Er hat eine Theorie (die erste von vielen) und Inlineskates, die er nicht bremsen kann.
5. **Mama** schreibt die erste Seite der Chronik: „Tag 1. Ein roter Puck im Schnee. Papa sagt, das ist Physik.“
6. Das Ende der ersten Szene: Ein einziger Mensch kehrt zurück, **Oma auf ihrer Bank**. Sie sagt: „Na endlich.“
7. **Der Boni ist danach der einzige pixelige Ort** in einer ganz weißen Stadt: der Platz, seine Bäume, der Spielplatz
   mit dem Nilpferd. Direkt dahinter beginnt das Weiß, auch die Häuser rings um den Platz sind noch weiß.

## 3. Der große Ablauf

| Akt | Name | Was erwacht | Woran man es sieht |
|---|---|---|---|
| I | **Der Puck** | der Platz | Linien, Tore, Zaun, Bande in Pixel; das erste Tauwetter auf dem Asphalt |
| II | **Der Boni** | der ganze Bonifatiusplatz, **und nur er** | Bäume bekommen Laub, Spielplatz, Oma, Opa, die Kinder am Zaun, Tauben, Dackel; Lachen ist wieder zu hören. Rundherum bleibt alles weiß |
| III | **Das Viertel** | nur durch Fortschritt: Haus für Haus das heutige Pixel-Viertel | weiße Häuser werden die bunten Pixel-Häuser, die es schon gibt; Passanten, Autos, Eiswagen |
| IV | **Die List** | Straßen und Plätze rundum | der Saum wächst über die Straßen hinaus, Pixel-Häuser in neuen Blöcken |
| V | **Hannover** | grüne Bänder zur Eilenriede, zu Parks und Wasser | Stück für Stück die Stadt, mit Festen und Lichtern |

Die Jahreszeit läuft mit: Das Spiel beginnt im Winter; mit dem Erwachen kommt der Frühling.

## 4. Was die Stadt erweckt

Vom Boni ausgehend wird die Stadt Stück für Stück pixeliger und süßer, durch:

- **Missionen**: Geschichten mit Anfang, Wendung, Pointe (siehe GESCHICHTEN.md, z. B. Papas Theorien, Omas Linde)
- **Aufgaben**: kleine Dinge im Viertel (einen Ball zurückbringen, eine Pirouette, eine Herausforderung annehmen)
- **Werte aufbauen**: die Spielfigur wird besser (Vorgabe vom 29.11.: „Stats-Aufbau“)
- **Gewonnene Spiele**: Siege gegen die Kinder vom Platz, gegen andere Teams, im Turnier
- **Gemeinsames**: was der Verein in echt tut (erwachen.json)

Jeder Schritt zeigt sich in der Welt: ein Haus wird bunt, eine Figur kehrt zurück, ein Geräusch ist wieder da.

## 5. Was das für den Bestand heißt

- Alle Assets bleiben. Am Anfang sind sie **weiß oder fehlen**; das Erwachen bringt sie zurück.
- Die bunten Pixel-Häuser des Viertels (Bestand) sind das Ziel von Akt III; außerhalb des Viertels müssten neue
  Pixel-Häuser entstehen (dasselbe Bauwerkzeug, größerer Umkreis).
- Die Szenen „leer“, „Alltag“, „Volksfest“ (Bestand) passen zu den Akten II bis V.
- Der Nachmittag (Bestand: Ball zum Platz, Herausforderung, Revanche) wird zu den ersten Aufgaben.
- Die Geräusche des Viertels (Bestand) kommen mit dem Erwachen nach und nach zurück. Am Anfang: nur Wind und Schnee.

## 6. Was sich gegenüber der Bibel ändert

| | bisher | jetzt |
|---|---|---|
| Der Boni am Anfang | bunt, die einzige Ausnahme | **auch weiß**; nur der rote Puck pulsiert unter dem Schnee. Nach dem ersten Akt ist der Boni **der einzige pixelige Ort**; alles andere wird es nur durch Fortschritt |
| Die Erwachsenen | kamen nicht vor | ihre Welt ist traurig, trist und festgefahren (Termine, Formulare, Staus); deshalb wurde sie weiß |
| Häuser beim Erwachen (E7) | bleiben weiß, bekommen Leben | **werden pixelig und bunt** („pixeliger und süßer“) |
| Fortschritt | Fertigkeiten statt Zahlen; Sieg und Niederlage gleich (GAME_DESIGN §3) | **Werte aufbauen, gewonnene Spiele zählen** |
| Jahreszeit beim Start | live | **Winter, Schnee** |

Werte und Siege: entschieden am 30.11. wie vorgeschlagen (ENTSCHEIDUNGEN.md, E13).

## Im Spiel (Stand 128, zum Ansehen)

- `welt.html?akt=0`: Akt 0. Winter, Schneefall, alles weiß, auch das Viertel (seine 216 Häuser und 87 Bäume als eigenes
  weißes Modell, `tools/stadt/stadtmodell.py`, `baeume.py`); keine Leute, keine Tiere, keine Autos, kein Schmuck, keine
  Begegnungen. Mitten auf dem Platz pocht der rote Puck im Schnee (`src/drei/puck3.js`, Doppelschlag wie ein Herz).
- `welt.html?akt=0&anflug=1`: der neue Anflugtext dazu.
- Ohne `?akt=0` bleibt die Welt wie bisher. Achtung: `?akt=0` stellt das gewählte Wetter auf Winter und Schnee, und
  das merkt sich das Gerät (Wetter → Live stellt es zurück).
- `welt.html?geschichte=1` (Stand 133, der Anfang seit Stand 145): **der Prolog, spielbar.** Nach dem Anflug und
  „Losfahren“ führt das rote Licht vom Boni ins Viertel. **Der Anfang:** „Dort gab es ein Kind und sein Geschwisterkind“
  (die Wahl: Kind A, Kind B oder ein eigenes Kind, das den Platz seiner Grundfigur einnimmt; das andere bleibt
  Geschwisterkind; für beide Name und Alter, nach dem Alter groß oder klein; auch mit dem Gamepad); „Sie lebten hier“
  (man blättert durch die Wohnhäuser rund um den Platz, das gewählte leuchtet rot; es ist fortan das Zuhause, nur auf
  dem Gerät); dann das **Wohnzimmer** der Familie, immer dasselbe (gezeichnet, blass und grau, die Großen grau, die
  Kinder in Farbe; durchs Fenster fällt Schnee), darin das Gespräch, bis das Kind zur Tür hinausgeht. Dann der
  Winterspaziergang mit Schneewehen,
  Bücherschrank, Bank und Schneewall; der Sturm, das Verirren, das rote Licht, das Graben, die Stille, der getaute
  Mittelkreis; der Puck in der Hand, das Wiedersehen. Daten: `locations/boni/geschichte/` (docs/rpg/SCHEMA.md).
- Der Ball der ersten Fassung ist seit Stand 133 ein **Puck** (Vorgabe der Phase 4).
- **Der Anflug** (Stand 136–144): aus dem All über den normalen Globus, in dem nur Deutschland grau und ganz verschneit liegt, der Schnee an den Grenzen weich in die Nachbarländer und ihre Städte auslaufend (`tools/schnee/siedlungsschnee.mjs`), hinunter nach Hannover; dann der Flug über die weiße Stadt:
  die Eilenriede, still und weiß, der zugefrorene Maschsee, einmal rund um die Kuppel des Neuen Rathauses, Altstadt mit Marktkirche, Anzeiger-Hochhaus, Hauptbahnhof, Lister Meile, zum Boni, wo
  das rote Licht unter dem Schnee pocht (Route und Kamera: `locations/boni/flugweg.js`; die Gebäude des Korridors:
  `tools/stadt/fernstadt.py`). Der Text erzählt, wie die Häuser der Großen erst die Farbe, dann die Fenster, dann die
  Schnörkel verloren, bis sie flach und grau waren; die Legende verspricht, dass die Stadt ihre Farben wiederbekommt.
- Noch nicht: das Erwachen des Boni durch Spielen (Kapitel 1), Innenräume, Mehr-Spieler-Steuerung (Spieler 2 läuft mit).
  Keine Stimme: alles ist Text.
