# BORSTENBOOM! – Audio-Vision: Das Hockeyherz klingt

Stand 140 · 30.11.2026. Eine Untersuchung und ein Vorschlag, dazu der erste Prototyp (`labor/klang.html`).
Keine Technik ist hier schon entschieden; die Empfehlung am Ende ist ein Vorschlag zum Ausprobieren.

## In drei Sätzen

1. Die Musik von BORSTENBOOM! wächst aus **einem einzigen Klang**: dem Herzschlag des roten Pucks (ba-dumm … ba-dumm).
   Er ist Rhythmus, Leitmotiv und Erzählung zugleich: In der grauen Welt schlägt nur er, und jede Farbe, die die Kinder
   zurückbringen, bringt ein Instrument zurück.
2. Im Spiel **ist das Hockey selbst ein Teil der Musik**: Pass, Schuss, Pfosten und Tor klingen im Takt und in der
   Tonart des Moments, so wie in Rez oder Hi-Fi Rush, aber leise und kindgerecht.
3. Technisch empfehle ich **kein großes Werkzeug von außen**, sondern ein kleines eigenes Klangsystem auf Web Audio:
   Musik als Daten (Muster, Motive, Harmonien), gespielt von eigenen Instrumenten aus Synthese und eigenen Aufnahmen.
   Komponiert und ausprobiert wird mit allem, was Spaß macht: Strudel, plugdata, einer DAW; ins Spiel kommt nur, was
   klein, schnell und frei lizenziert ist.

## 1. Erst die Musik, dann die Technik

### Die musikalische Idee: eine Welt, der die Instrumente fehlen

Die Geschichte erzählt von einer Stadt, die ihre Farben verloren hat. Musik kann das hörbar machen, ohne ein Wort:

| Zustand der Welt | Was man hört |
|---|---|
| **Grau** (Prolog, die Stadt der Großen) | Nur eine Spieluhr, leicht verstimmt, gedämpft wie hinter Schnee. Darunter der Herzschlag des Pucks als tiefer, weicher Puls. Wind. Ferner Verkehr als Brummen. Viel Stille. |
| **Erwachen** (der Boni taut auf) | Die Spieluhr findet ihren Ton. Gezupfte Saiten, eine Kalimba, ein weiches Pad. Das Leitmotiv erklingt zum ersten Mal ganz. |
| **Farbe** (ein lebendiges Viertel, ein Spiel) | Das ganze kleine Orchester: Melodica, Glockenspiel, Bass, Schlagzeug aus Hockeygeräuschen. Schneller, heller, in Dur. |

Die Instrumentierung ist also die **Erzählung des Fortschritts**: Die Kinder holen nicht nur Farben zurück, sondern
auch Instrumente. Das passt zur Pixel-Erwachen-Mechanik (STORY.md) und ist sofort verständlich, auch für ein
fünfjähriges Kind: „Jetzt spielt die Trommel wieder mit!“

### Das Leitmotiv „Hockeyherz“

- Der Rhythmus ist der Doppelschlag des Pucks (kurz-lang, wie ein Herz): Er steckt in jeder Fassung, vom leisen Puls im
  Schnee bis zur Torhymne.
- Die Melodie ist kurz (vier bis sechs Töne), singbar, mit einem kleinen Sprung nach oben am Ende, als Frage. In Moll
  in der grauen Welt, in Dur, wenn die Farbe zurückkommt; dieselben Töne, eine andere Harmonie darunter.
- Wiedererkennbar trotz Variation: Rhythmus und Kontur bleiben, Instrument, Tempo, Harmonie und Verzierung wechseln.
  Das ist das Prinzip der Leitmotive bei Wagner wie bei Austin Wintory (Journey) oder Lena Raine (Celeste).

### Sounddesign: drei Klangwelten

- **Die Welt der Großen**: Grau klingt nach Rauschen, Lüftung, Verkehr, Bürotelefon in der Ferne, Wind zwischen hohen
  Häusern. Alles leicht tiefpassgefiltert, als hätte man Watte in den Ohren. Keine Melodie.
- **Die Welt der Kinder**: Holz, Blech, Gummi, Schnee. Knirschen, Klappern, Plopp. Spielzeug-Instrumente. Hell, nah,
  trocken.
- **Die Magie**: der Puck (ein warmer, tiefer Herzschlag mit einem Glockenklang darin), das Tauen (aufsteigende
  Glitzertöne, die in die Tonart fallen), die Stille nach dem Sturm (der stärkste Effekt im ganzen Prolog ist das
  plötzliche Fehlen von Wind).

### Hockey: Treffer müssen sich großartig anfühlen

Was Hockey befriedigend macht, ist **Kontrast und Präzision**:

- **Ein sofortiger Transient** (unter 10 ms nach dem Treffer), dann Körper, dann Raum: ein Schuss ist ein trockener
  Knall (Holz auf Gummi), ein tiefer Puls (der Körper), ein Pfeifen (der Flug) und der Klang des Ziels (Bande, Netz,
  Pfosten, Zaun am Boni).
- **Stärke hörbar machen**: Ein aufgeladener Schuss ist nicht nur lauter, sondern tiefer im Körper, länger im Flug,
  heller im Knall. Das Spiel kennt die Aufladung schon (`rink.js`, `shot.charge`).
- **Musikalisch gestimmt**: Der Pfosten klingt als Glocke in der Tonart des Augenblicks (im Grau als Moll-Terz, im
  Erwachen als Quinte). Ein Tor löst die Kadenz auf, die die Musik vorbereitet hat: Die Musik „wartet“ auf das Tor.
- **Im Takt, aber nie verzögert**: Der Treffer selbst klingt sofort (sonst fühlt es sich träge an). Nur sein
  musikalisches Echo, ein kurzer Ton oder Akkord, wird auf den nächsten Schlag gesetzt. So klingt das Spiel wie Musik,
  ohne sich nach Musikspiel anzufühlen.

### Wetter, Tageszeit, Geschichte

Parameter statt Schalter: Sturm (0 … 1) ist mehr Rauschen, tiefere Tonart, weniger Instrumente; Nacht ist weniger
Höhen, mehr Hall; Schnee sind hohe, glitzernde Töne; Sonne die Dur-Fassung. Story-Momente sind **Haltepunkte**: Die
Musik kann auf ein Ereignis warten (das Ausgraben), darauf ausklingen (die Stille) und neu einsetzen (der Heimweg).

## 2. Der Möglichkeitsraum, kritisch

Ich habe die Ansätze danach beurteilt, was sie für **dieses** Spiel leisten: kleine Kinder, ein Vater als Entwickler,
der experimentieren will, Browser auf Handys, ein öffentliches Repository ohne Lizenzdatei.

### A. Audio-Middleware: FMOD Studio, Wwise

Großartige Werkzeuge für adaptive Musik (Ebenen, Übergänge, Parameter, Zufall), mit eigener grafischer Umgebung. FMOD
läuft im Browser (HTML5/WebAssembly) und ist für Projekte unter 600 000 $ Budget kostenlos (Indie-Lizenz, Registrierung
nötig). Aber: Die Laufzeit ist eine große Binärdatei, die Klänge liegen in Bänken, die nur das Werkzeug lesen kann, nichts
davon ist im Repository nachvollziehbar oder live veränderbar, und die Spiellogik müsste sich nach FMOD richten.
**Für BORSTENBOOM! nicht passend**: viel Werkzeug für Probleme, die wir nicht haben, und genau die Offenheit, die du
willst, fehlt.

### B. Live Coding: Strudel, TidalCycles, Sonic Pi, Glicol

- **Strudel** (strudel.cc): TidalCycles' Mustersprache in JavaScript, im Browser. Wunderbar, um Rhythmen und Motive in
  Minuten zu skizzieren, und sehr musikalisch. Lizenz **AGPL-3.0**: Bindet man es ins Spiel ein, muss das ganze Spiel
  unter AGPL stehen. Da das Repository ohnehin öffentlich ist, wäre das sogar möglich, aber es ist eine Entscheidung
  über das ganze Projekt, keine über ein Werkzeug. **Als Skizzenbuch außerhalb des Spiels hervorragend.**
- **TidalCycles, Sonic Pi**: Desktop-Werkzeuge (Haskell + SuperCollider, Ruby + SuperCollider), sehr gut zum Komponieren,
  aber nichts für die Laufzeit im Browser.
- **Glicol** (Rust/WebAssembly, MIT): Live Coding als Graph, klein und im Browser. Interessant als Inspiration für
  unsere eigene Mustersprache.

### C. Visuelles Patchen: Pure Data/plugdata, Max/RNBO, VCV Rack, cables.gl

- **plugdata** (modernes Pure Data) + **hvcc** (Heavy-Compiler): Man patcht mit Kabeln und Knoten und kompiliert den
  Patch nach WebAssembly. So hat Brian Eno die Musik von Spore gebaut (Pd). Der Compiler steht unter GPLv3, die
  Laufzeit unter der freien ISC-Lizenz; was für die erzeugten Patch-Dateien gilt, muss man vor einer Verwendung in
  deren Kopf prüfen. **Sehr interessant für Geräusch-Instrumente**, die du selbst patchen willst.
- **Max/RNBO** (Cycling '74): das ausgereifteste visuelle System mit Web-Export. Kostet ein Abo, exportiert in der
  Cloud (online), der erzeugte Code ist doppelt lizenziert (GPLv3 oder die eigene Lizenz von Cycling '74, frei unter
  200 000 $ Umsatz). Mächtig, aber geschlossen und kostenpflichtig.
- **VCV Rack / Cardinal**: virtuelle Modularsynthesizer, großartig zum Erforschen von Klängen, nicht für die Laufzeit.
- **cables.gl**: visuelles Patchen im Browser, eher für Grafik; zeigt aber, wie ein Patch-Editor im Browser aussehen kann.

### D. Klang als Code: Elementary, Faust, Csound, Tone.js

- **Elementary Audio** (MIT seit 2023): Instrumente als reine JavaScript-Funktionen, die im Browser über AudioWorklet
  laufen; Änderungen werden ohne Knacken übernommen. Das ist der eleganteste Weg zu **eigenen Instrumenten, live
  veränderbar, in JavaScript**. Etwas Laufzeitgröße (WebAssembly), aber klein gegen Middleware.
- **Faust**: eine eigene DSP-Sprache, kompiliert nach WebAssembly/AudioWorklet; der erzeugte Code ist frei. Für
  anspruchsvolle Effekte (Hall, physikalische Modelle eines Pucks auf Holz, Glocken).
- **Csound** (LGPL, WebAssembly): sehr mächtig, sehr alt, für unser Ziel schwerfällig.
- **Tone.js** (MIT): bequem (Synthesizer, Takt, Effekte), aber klingt schnell nach Tone.js; eher Gerüst als Instrument.

### E. Komponierte Musik: DAW, Stems, adaptive Mischung

Die höchste Klangqualität entsteht immer noch in einer DAW (Bitwig, Ableton, Reaper) mit echten Instrumenten. Adaptiv
wird sie durch **Stems** (getrennte Spuren, die das Spiel ein- und ausblendet) und **Abschnitte**, zwischen denen es an
musikalischen Grenzen wechselt. So macht es Untitled Goose Game (Debussy-Préludes, in Stücke geschnitten, die sich nach
der Aufregung richten) oder No Man's Sky (Stems von 65daysofstatic, neu kombiniert). Nachteil: Jede Änderung braucht
die DAW, und Dateien wiegen Megabytes.

### F. Klänge von echten Orten: eigene Aufnahmen

Der ungewöhnlichste und vielleicht wertvollste Ansatz: **den echten Boni aufnehmen**. Schläger der Kinder auf dem
Asphalt, der Ball am Zaun, das Klappern der Bande, Schnee unter Stiefeln, die Straßenbahn der Lister Meile, Kinder,
die „Tor!“ rufen (nur auf dem Gerät, nicht im öffentlichen Repository, wenn Stimmen erkennbar sind). Ein Handy reicht
für den Anfang. Daraus werden Instrumente: Der Ton eines Schlägers als Hi-Hat, der Zaun als Becken. Kein Spiel der Welt
klingt dann wie BORSTENBOOM!. Freie Bibliotheken ergänzen (Freesound mit CC0, VSCO 2 Community Edition, gemeinfrei).

### G. Lernende Systeme: Magenta.js, RAVE

Magenta.js (Apache-2.0) kann zwischen Melodien interpolieren (MusicVAE): Varianten des Leitmotivs, die trotzdem
verwandt klingen. Spannend als Werkzeug zum Komponieren, nicht als Laufzeit. Klangumwandlung (RAVE, DDSP) ist für den
Browser auf Handys noch zu schwer.

### H. Das Spiel als Instrument

Nicht ein Werkzeug, sondern ein Gedanke: In Rez, Tetris Effect, Hi-Fi Rush, Electroplankton und Townscaper ist das
Spielen selbst Musik. In Townscaper klingt jedes gesetzte Haus als kleiner Glockenton. Für uns: Jedes Haus, das wieder
Farbe bekommt, singt einen Ton; jede Straße, die erwacht, eine kleine Melodie. Das Erwachen der Stadt wird hörbar.

## 3. Was andere tun (und was wir davon nehmen)

| Spiel / Projekt | Was es mit Klang tut | Was wir nehmen |
|---|---|---|
| **Rez, Tetris Effect** (Mizuguchi) | Jede Aktion des Spielers wird auf den Takt gesetzt und erklingt als Teil der Musik | das musikalische Echo der Treffer, auf den Schlag gesetzt |
| **Hi-Fi Rush** | Die ganze Welt bewegt sich im Takt, ohne dass man im Takt spielen muss | Bande, Passanten, Lichter im Takt; die Steuerung bleibt frei |
| **Untitled Goose Game** | Klavier nach Debussy, zerschnitten, gespielt je nach Aufregung | Musik, die der Spannung folgt, mit echten komponierten Stücken |
| **Celeste** (FMOD) | Ebenen je Kapitel und Zustand, Übergänge an Takten | Zustände Grau / Erwachen / Farbe als Ebenen |
| **Journey** | Der Spieler hat eine eigene Stimme (einen Ruf), die Musik antwortet | das Kind „pfeift“ oder ruft, der Puck antwortet |
| **Spore** (Eno, Pure Data) | prozedurale Musik aus Patches | Patches als Instrumente, aus denen Musik wächst |
| **Townscaper** | Jeder gesetzte Block klingt als Glocke in einer Tonleiter | jedes erwachte Haus singt einen Ton |
| **Inside** | fast keine Musik, präzises Geräusch, Stille als Spannung | die Stille nach dem Sturm |
| **Chrome Music Lab, Blob Opera** | Musik im Browser, die Kinder sofort verstehen | einfache, sofort reagierende Klangspiele |

## 4. Bewertung

★ wenig … ★★★★★ sehr viel; beim Aufwand heißt mehr Sterne **weniger** Aufwand.

| Ansatz | Klangqualität | Kreative Freiheit | Patchbarkeit | Live experimentieren | Spiel-Einbindung | Aufwand (★ = viel) |
|---|---|---|---|---|---|---|
| A FMOD/Wwise | ★★★★★ | ★★★ | ★★ | ★★ | ★★ (Browser, Größe) | ★★ |
| B Strudel (als Skizzenbuch) | ★★★ | ★★★★★ | ★★ | ★★★★★ | ★ (AGPL) | ★★★★★ |
| C plugdata + hvcc | ★★★★ | ★★★★ | ★★★★★ | ★★★ | ★★★ | ★★★ |
| C Max/RNBO | ★★★★★ | ★★★★ | ★★★★★ | ★★★ | ★★★ | ★★ (Kosten) |
| D Elementary | ★★★★ | ★★★★ | ★★★ | ★★★★ | ★★★★ | ★★★ |
| D Faust | ★★★★★ | ★★★ | ★★ | ★★★ | ★★★★ | ★★ |
| E DAW + Stems | ★★★★★ | ★★★ | ★ | ★ | ★★★★ | ★★ |
| F eigene Aufnahmen | ★★★★★ (eigen) | ★★★★ | – | ★★★ | ★★★★★ | ★★★★ |
| Eigenes kleines Klangsystem | ★★★ bis ★★★★ | ★★★★★ | ★★★ | ★★★★ | ★★★★★ | ★★★ |

## 5. Fünf grundverschiedene Konzepte

1. **„Die Partitur“**: Ein Komponist (oder du) schreibt in der DAW; Stems und Abschnitte als Opus-Dateien; das Spiel
   blendet nach Zustand. Höchste Qualität, wenig Experiment im Spiel.
2. **„Das lebende Orchester“**: Ein eigenes kleines Klangsystem im Spiel. Instrumente aus Synthese und Aufnahmen, Musik
   als Muster in Textform, das Spiel schreibt mit (Ereignisse, Wetter, Story). Ein Labor im Browser, in dem du live
   änderst. Größte Freiheit, Qualität hängt an Instrumenten und Komposition.
3. **„Erst patchen“**: Alles in plugdata gepatcht, mit hvcc nach WebAssembly übersetzt. Du arbeitest visuell mit
   Kabeln, das Spiel ruft die Patches. Sehr modular, an den Compiler gebunden.
4. **„Middleware“**: FMOD Studio als Werkzeug und Laufzeit. Bewährt, geschlossen, groß.
5. **„Die Stadt spielt“**: radikal: keine Hintergrundmusik, nur Klänge der Welt, die sich mit dem Erwachen zu Musik
   ordnen (Townscaper, Inside). Sehr eigen, aber zu leer für Hockey.

## 6. Empfehlung

**Konzept 2, mit Stücken aus 1 und 3**, in dieser Reihenfolge:

1. **Ein eigenes, kleines Klangsystem** (`src/klang/`): Web Audio ohne Abhängigkeiten, ein genauer Taktgeber, wenige
   gute Instrumente, Musik als Muster in einer kleinen Textsprache (an Strudel angelehnt, aber eigen und frei), das
   Spiel als Mitspieler (Ereignisse, Parameter). Das ist die Laufzeit: klein, schnell, robust, im Repository lesbar.
2. **Ein Klanglabor** (`labor/klang.html`): dieselbe Laufzeit mit Reglern, Mustern zum Ändern während es spielt,
   Knöpfen für jedes Spielereignis. Erst wenn es dort musikalisch funktioniert, kommt es ins Spiel.
3. **Komponieren, wo es am besten geht**: Motive und Groove gern in Strudel skizzieren (außerhalb des Spiels), dann in
   die eigene Mustersprache übertragen. Für aufwendige Klänge später Elementary oder Faust als Instrument-Baukasten,
   für Geräusch-Patches plugdata + hvcc, beide erst, wenn ein konkreter Klang es braucht.
4. **Eigene Aufnahmen vom Boni**: so früh wie möglich. Sie geben dem Spiel seinen Klang mehr als jedes Werkzeug.

**Kritisch zu deinen Ideen**: Ein Entwickler-System, das „wesentlich komplexer“ ist als das Spiel, ist eine Falle: Man
baut Werkzeuge statt Musik. Ein Knoten-Editor mit Kabeln ist reizvoll, kostet aber Wochen und ersetzt kein einziges
gutes Motiv. Ich würde ihn erst bauen, wenn du im Labor merkst, dass Textmuster und Regler nicht reichen. Und: Die
Frage, ob es **großartig** klingt, ist eine musikalische, keine technische. Den größten Unterschied machen das
Leitmotiv, zwei, drei wirklich gute Instrumente und eigene Aufnahmen.

## 7. Der erste Prototyp: Klanglabor 0

`labor/klang.html` (Stand 140), eine Seite, kein Spiel. Ohne Abhängigkeiten, nur Web Audio.

- **Das Leitmotiv in drei Zuständen** mit einem Regler „Farbe“ (0 Grau, 0,5 Erwachen, 1 Farbe) und einem Regler
  „Sturm“: Spieluhr hinter Schnee; dann Zupfen, Kalimba, Pad; dann das kleine Orchester mit Schlagzeug.
- **Der Herzschlag des Pucks** als Puls unter allem.
- **Hockey-Knöpfe** (und Tasten): Pass, Schuss (mit Aufladung), Pfosten, Bande, Parade, Tor. Der Treffer klingt
  sofort, sein musikalisches Echo im Takt und in der Tonart. Das Tor löst die Musik auf.
- **Muster zum Ändern**: Die Spuren stehen als Text da (`melodie: d4 . f4 a4 | g4 . f4 e4 …`) und lassen sich während
  des Spielens ändern (Strg+Enter). Das ist der Keim des eigenen Instruments.

**Woran wir merken, ob es großartig wird** (nach einer Stunde Spielen damit):

- Erkennt man das Motiv in allen drei Zuständen wieder, und berührt der Wechsel von Grau zu Farbe?
- Fühlen sich Schuss und Tor mit dem Echo im Takt **besser** an als ohne, oder lenkt es ab?
- Würden die Kinder es nach dem Spielen vor sich hin summen?
- Macht das Ändern der Muster Spaß, oder fehlt sofort etwas (Klangfarben, Effekte, ein Editor)?

Danach: die besten Teile ins Spiel (zuerst der Herzschlag und die Stille im Prolog, dann das Hockey), und die Aufnahme
am Boni planen.

## 8. Im Spiel (Stand 144)

Das Klangsystem spielt jetzt in der Welt (`welt.html`), über `src/drei/musik3.js`:

- **Beginn:** beim ersten Klick, Tipp oder Tastendruck (Browser erlauben Ton erst dann). Wer im Ladebildschirm „Vollbild“
  drückt, hört den Anflug schon mit Musik, sonst beginnt sie mit „Losfahren“.
- **Die Farbe der Musik folgt der Lage:** Anflug und Titel grau (Spieluhr hinter Schnee, der Herzschlag darunter); in
  der Geschichte so bunt, wie die Welt erwacht ist (Puck gefunden 0,15 · etwas getaut 0,3 · Puck geborgen 0,42 ·
  Kapitel 1 0,55), der Sturm der Geschichte dämpft und verdunkelt sie; die freie Welt 0,6; im Hockeyspiel 0,9.
  Die Farbe wandert langsam (etwa 4 s), der Sturm schneller.
- **Ereignisse:** Im Anflug schlägt das Herz bei „… pocht etwas“, in der Geschichte beim Puls des Pucks. Im Hockeyspiel
  klingen Pass, Schuss, Pfosten, Bande, Parade und Tor mit ihrem Echo im Takt (`src/scenes/rink.js` meldet sie).
- **Lautstärke:** folgt „Ton“ (etwas leiser als die Effekte), dazu ein eigener Menüschalter „Musik an/aus“.
- Den Wind macht in der Welt weiter der Sturm (`sturm3.js`), nicht das Klangsystem. Die Halle (`index.html`) hat noch
  keine Musik.

**Nicht geprüft:** wie es klingt (das muss man hören), auf dem Telefon und unter Windows.

## Quellen (Lizenzen geprüft am 30.11.2026)

- Strudel: AGPL-3.0, Einbettung nur, wenn das Projekt AGPL ist: [Strudel FAQ](https://strudel.cc/learn/faq/), [Using Strudel in your Project](https://strudel.cc/technical-manual/project-start)
- Elementary Audio: seit v2.0 (Mai 2023) offen und frei lizenziert (MIT): [Elementary Audio v2.0: Now Open Source](https://buttondown.com/elemaudio/archive/elementary-audio-now-open-source)
- hvcc (Heavy, Pure Data nach WebAssembly): Compiler GPLv3, Laufzeit ISC: [hvcc (Wasted Audio)](https://wasted-audio.github.io/hvcc/docs/01.introduction.html), [JavaScript-Ausgabe](https://wasted-audio.github.io/hvcc/docs/03.gen.javascript.html)
- FMOD: Indie-Lizenz frei unter 600 000 $ Budget: [FMOD Licensing](https://fmod.com/licensing)
- RNBO: Web-Export, Code doppelt lizenziert (GPLv3 oder Cycling '74, frei unter 200 000 $): [RNBO Web Export](https://rnbo.cycling74.com/learn/the-web-export-target), [Cycling '74 License for Max-Generated Code](https://support.cycling74.com/hc/en-us/articles/10730031661587-Cycling-74-License-for-Max-Generated-Code-for-Export)
