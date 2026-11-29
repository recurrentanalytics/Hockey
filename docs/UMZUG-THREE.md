# Plan: die Welt zieht auf Three.js um

Stand 98 · 29.11. · Vom Besitzer am 29.11. freigegeben („Ja, Schritt 1“). Die Grafik baut diese Sitzung; die neue Welt wird erst nach Schritt 7 Startseite.

## Warum

Gemessen auf dem Handy des Besitzers (Mali-G610, 120 Hz), Einzelheiten in `docs/DREI_PROBE.md`:

| | CesiumJS-Welt (`welt.html`) | Three.js-Probe (`welt-three.html`) |
|---|---|---|
| Bilder pro Sekunde | 5,5 | 60 |
| Hänger über 100 ms in 30–40 s | 187 | 0–5 |
| Google-Kacheln | aus | an |

Die Welt ist dort also etwa zehnmal zu langsam. Am Zeichnen von Häusern, Bäumen und Figuren liegt das nicht: Dieselben Daten und Bilder laufen in der Probe flüssig. CesiumJS ist für den ganzen Planeten gebaut, wir brauchen ein Viertel von etwa 1 km.

## Grundsätze

1. **Nur das Zeichnen zieht um.** Daten, Regeln, Bilder, Szenen, das Hockeyspiel, die Bedienung und die Steuerung bleiben, wie sie sind. Viele Module enthalten schon heute kein CesiumJS (siehe unten).
2. **Die jetzige Welt bleibt Startseite**, bis die Three.js-Fassung alles kann, was ein Kind am Boni tut. Danach heißt die alte Fassung `welt-cesium.html` und bleibt eine Weile als Rückfall erreichbar.
3. **Jeder Schritt wird auf dem Handy gemessen.** Grenze: Median höchstens 16,7 ms (60 Bilder/s), 99 % unter 33 ms. Reißt ein Schritt die Grenze, wird er verschlankt, bevor der nächste kommt.
4. **Eine Welt, mehrere Blicke** bleibt: Fahren, Iso und Überblick sind Kameras derselben Szene.
5. **Eine Sitzung baut an der Grafik.** Die andere arbeitet nur an Teilen ohne Grafik (Spiel, Menüs, Controller), damit niemand die Dateien des anderen überschreibt.

## Was schon ohne CesiumJS ist

Diese Module ziehen unverändert mit:
- `anflug.js` (Geschichte und Kamerabahn)
- `bedienung.js`, `rahmen.js`, `steuerpult.js` (Bedienung, Menü, Controller)
- `bodenzier.js`, `pixelboden.js` (Pixelboden)
- `geraeusche.js` (Ton)
- `hindernisse.js`
- `luftbild.js`
- `szene.js`
- `utm.js`
- `verkehr.js` (Fahrregeln)
- `src/bau/haus.js` (Hausregeln)
- das ganze Hockeyspiel

Hauptsächlich CesiumJS sind dagegen:
- `welt.js` (1 373 Zeilen; enthält alles Zusammenspiel)
- `src/intro/environment.js` (Licht, Himmel, Wetter, Farbfilter)
- `baeume.js`, `haeuser.js`, `autos.js`
- `figurenschatten.js`, `spieler.js`, `rig.js`

## Schritte

Aufwand: **S** etwa ein Stand, **M** zwei bis drei Stände, **L** vier und mehr.

| Nr. | Schritt | Was dazukommt | Aufwand | Danach kann man |
|---|---|---|---|---|
| 1 ✅ | **Spiel auf dem Platz** (Stand 89) | Die Brücke `BONI_3D` für Three.js (`toCss` über die Kamera, die feste Spielkamera, Pause beim Verlassen); das Spielmenü über dem Platz | M | in der Probe Hockey spielen |
| 2 ✅ | **Bedienung** (Stand 91) | Menü, Meldezeile, Hilfe, Hinweiszeile, Controller, Steuerkreuz aus der Welt übernehmen (`rahmen.js`, `bedienung.js`, `steuerpult.js`); weicher Wechsel Fahren ↔ Iso | M | die Probe wie die Welt bedienen |
| 3 ✅ | **Boden** (Stand 92) | Pixelboden und gezeichneter Boden statt des Luftbilds im Viertel (`pixelboden.js`, `bodenzier.js`), Spuren auf dem Platz | M | ohne verschwommene Straßen fahren |
| 4 ✅ (Stand 94–97) | **Licht** | Tageszeit, Sonne, Himmel, Wetter, Regen und Schnee, Farbfilter; Schatten der Häuser und Figuren in einer sparsamen Form (eine Schattenkarte nur ums Viertel, auf schwachen Geräten aus) | L | Tag, Nacht und Wetter sehen |
| 5 ✅ (Stand 98–101) | **Leben** | Passanten, Verkehr und parkende Autos, Schmuck (Lichterketten, Kürbisse), die Menge am Zaun antwortet auf Tore | M | durch ein belebtes Viertel fahren |
| 6 ✅ (Stand 105) | **Nachmittag** | Begegnungen, Herausforderung am Platz, Erlebnisse und Trikots (`nachmittag.js`) | S | den ganzen Nachmittag spielen |
| 7 ✅ (Stand 106) | **Anflug** | Aus dem All bis zum Platz mit den Google-Kacheln; ohne Token mit dem Satellitenbild von EOX; Titel mit „Losfahren“ und „Spiel starten“ | M | den Einstieg wie heute erleben |
| 8 ✅ (Stand 123) | **Umschalten** | `welt.html` wird die Three.js-Fassung, die alte heißt `welt-cesium.html`; Browser-Tests umgestellt; Android-App neu gebaut | M | — |
| 9 | **Aufräumen** | Werkstatt (Ebenen, Zeiger, Objektinfo), alte CesiumJS-Teile entfernen, wenn sie einige Wochen niemand vermisst hat | S | — |

**Reihenfolge:** Erst spielen (1, 2), dann schön (3, 4), dann lebendig (5, 6), zuletzt der Einstieg (7). Nach Schritt 2 hat die Probe alles, was ein Kind braucht, um am Boni Hockey zu spielen; ab dann lohnt sich ein Spieltest mit Kindern auf dem Handy.

## Risiken

- **Licht und Schatten (Schritt 4)** kosten am meisten Leistung. Schatten in Echtzeit auf dem Handy sind teuer. Notfalls bekommen die Häuser einen fest eingerechneten Schatten je Tageszeit statt einer Schattenkarte.
- **Google-Logo:** Ob die Nutzungsregeln der Google-Kacheln zusätzlich das Logo im Bild verlangen, ist nicht geklärt. Vor dem Umschalten (Schritt 8) prüfen.
- **Anflug ohne CesiumJS (Schritt 7):** Die Erdkugel aus dem All ist in CesiumJS eingebaut. Mit 3DTilesRendererJS geht sie über die Google-Kacheln. Wie gut das ohne Token mit dem EOX-Satellitenbild geht, ist offen.
- **Android-App:** Die App lädt die Seite in einem WebView; dort ist noch nicht gemessen.
- **Zwei Sitzungen:** Die Cloud-Sitzung hat die Probe gebaut und baut weiter an der Welt. Ohne Absprache überschreiben wir uns.

## Zu entscheiden

1. **Umziehen ja oder nein.**
2. **Wer baut die Grafik:** diese Sitzung oder die Cloud-Sitzung. Die andere übernimmt in der Zeit Spiel, Menüs und Controller (Etappen B bis E aus `docs/OBERFLAECHE-BEFUNDE.md`, darunter die falsch belegten Controller-Tasten).
3. **Wo die Grenze liegt:** Ob die Three.js-Fassung schon nach Schritt 2 Startseite wird (spielbar, aber ohne Wetter und Leben) oder erst nach Schritt 7.

## Erledigt

- **Schritt 1 (Stand 89):** In `welt-three.html` öffnet „Spiel starten“ (oder Enter auf dem Platz) das Spielmenü über dem Platz; die Partie läuft durch die feste Spielkamera der Welt (`src/drei/spiel3.js`). Bäume, die den Platz verdecken, treten für das Spiel beiseite. „Zurück ins Viertel“ führt in die Probe zurück; der nächste Besuch beginnt wieder im Menü. Geprüft im Browser bei 1280 × 720 und 812 × 375, mit und ohne Google-Kacheln. Noch ohne Linien auf dem Platz (die kommen mit dem Pixelboden in Schritt 3), ohne Sonnenschatten der Figuren (Schritt 4) und ohne jubelnde Menge (Schritt 5).
- **Schritt 2 (Stand 91):** Die Probe hat dieselbe Bedienung wie die Welt. Das Aussehen liegt für beide Seiten in `css/rahmen.css`; Menü, Meldezeile, Hinweiszeile, Hilfe und Steuerkreuz kommen aus denselben Modulen (`rahmen.js`, `bedienung.js`). Drei Ansichten (Fahren, Iso, Überblick) mit weichem Wechsel über den Kamera-Rig der Welt (`rig.js`, `fuehrung`), die gewählte Ansicht wird gemerkt. Ziehen verschiebt in Iso und im Überblick, Strg + Ziehen dreht und kippt im Überblick. Der Controller fährt, dreht und zoomt die Kamera, öffnet mit START das Menü, wechselt mit der oberen Taste die Ansicht und startet auf dem Platz das Spiel. Google-Kacheln schaltet eine Menüzeile. Nebenbei behoben: `hidden` wurde von den Knopfregeln überschrieben (Befund 75), auch in der Welt.
  - **Noch nicht:** Zwei-Finger-Gesten (zoomen, kippen) auf dem Handy; am Controller L (Kamera hinter die Figur), ZL (Überblick halten), ZR (umsehen) und Zoomen in Iso; Antippen des Bodens zum Hinfahren.
- **Schritt 3 (Stand 92):** Die Probe hat dieselben Böden wie die Welt, in derselben Reihenfolge: Luftbild, Pixelboden um den Platz mit den Linien des Spielfelds (`pixelboden.js`), darüber der gezeichnete Boden mit Straßen, Gehwegen, Höfen, Rasen, Gullys und Kreide (`boden.js`, `bodenzier.js`). Der Maler des gezeichneten Bodens ist aus dem CesiumJS-Kachelanbieter herausgelöst (`bodenMaler`); beide Welten malen mit ihm. In Three.js (`src/drei/boden3.js`) liegt der Boden in 8 × 8 Kacheln zu 82 m; jede wird so fein gemalt, wie die Kamera sie gerade sieht (64 bis 1024 Bildpunkte, höchstens zwei neue Kacheln je Bild, Kacheln außerhalb des Blickfelds grob). Grafikspeicher für den Boden im Browser gemessen: Überblick 6 MB, Fahren 23 MB, Iso 49 MB.
  - **Noch nicht:** Wetter auf dem Boden (nass, Pfützen, Laub, Schnee): kommt mit Schritt 4 (`zustand()` ist schon da). Die Spuren und Teilchen (`spuren.js`) gehören zu Schritt 4 und 5.
- **Schritt 4a (Stand 94):** Das Wetter ist ein gemeinsamer Teil beider Welten (`wetterLauf` in `src/intro/environment.js`: live von Open-Meteo, gewählt oder von früher; Regen und Schnee über allem; die Figuren des Spiels im selben Licht), dazu das gemeinsame Wetterfeld. In der Probe (`src/drei/umwelt3.js`): der Farbfilter der Welt als ein Durchgang über das fertige Bild, die Farbe des Himmels nach Tag, Nacht und Wolken, das Licht der Häuser mit erleuchteten Fenstern, nasser, verschneiter und belaubter Boden, die Spielfläche für die Physik und der Sonnenschatten der Figuren im Spiel. Wetterknopf und Menüzeile „Wetter“ wie in der Welt.
- **Schritt 4b (Stand 95):** Die Bäume tragen das Kleid des Tages, jeder an seinem eigenen Tag (`baeume.js`: baumstand, baumbilder; ein Sprite-Bündel je Art und Kleid). Häuser und Bäume werfen Schatten auf den Boden (`src/drei/schatten3.js`): eine harte Schattenkarte der Sonne über dem Viertel, neu gerechnet nur, wenn die Sonne wandert oder die Bäume sich umziehen; die Bäume werfen ihren eigenen Umriss mit Flächen zur Sonne (`schattenflaechen`), eine durchsichtige Fläche fängt den Schatten. Unter Wolken und in der Nacht kein Schatten.
- **Schritt 4c, Teil 1 (Stand 96):** Was zwischen Kamera und Figur steht, lässt in einem Kreis um die Figur durchsehen, in Bäumen und Häusern, mit einem geordneten Pixelrand (`src/drei/fenster3.js`, ein Stück GLSL in den Shadern der Bäume und Häuser); was der Kamera näher als etwa 4 m ist, wird ganz ausgeblendet (ein Stamm neben der Kamera verdeckte sonst ein Drittel des Bildes). Nur in Fahren und Iso, nicht im Überblick und nicht im Spiel.
- **Schritt 4c, Teil 2 (Stand 97):** Laternen in der Nacht wie in der Welt: die 56 Masten (bis die Kunstbibliothek mit Schritt 5 kommt, stellt die Probe sie selbst auf, nach der Regel der Welt, `vomFahrdamm`), der Schein in der Schlüsselfarbe, die der Farbfilter hell lässt, und die Lichtflecken der nächsten acht im Farbfilter. Anders als in der Welt liegen die Flecken in Metern auf dem Boden: Der Filter liest die Tiefe jedes Bildpunkts (wo die Böden keine schreiben, schneidet er den Sehstrahl mit dem Boden), so leuchtet eine Laterne hinter einem Haus nicht auf dessen Dach. Bei Nässe bleibt der Spiegelstreifen der Welt.
  - **Bleibt für später:** Scheinwerfer der Autos (mit dem Verkehr in Schritt 5), Wolkenschatten, Fernseher hinter den Fenstern, Schatten der Leute und der Spielfigur, Schatten auf den Hauswänden, wiegende Baumschatten im Wind. Wenn in Schritt 5 die Kunstbibliothek kommt, stellt sie die Laternen auf; die eigenen der Probe fallen dann weg.
- **Schritt 5a (Stand 98):** Die Kunstbibliothek steht in der Probe wie in der Welt: Bänke, Laternen, Fahrradständer, Mülleimer, Picknicktische, Klettergerüst, Nilpferd und die Figuren der Szene. Die Planung (wer wo steht, in welchen Farben) ist aus `placeLibrary` herausgelöst (`bibliotheksPlan`) und für beide Welten dieselbe. In der Probe ein Sprite-Bündel je Ding; Figuren mit eigenen Farben bekommen einen eigenen Streifen im Bild des Bündels, keinen eigenen Zeichenaufruf. Bei einem Tor jubelt die Menge, wie die Szene es sagt (doppelt so schnell, die Kinder hüpfen); Tauben fliegen auf, wenn die Figur kommt. Die eigenen Laternenmasten der Probe sind weg, die Bibliothek stellt sie.
- **Schritt 5b (Stand 99):** Die Passanten gehen in der Probe auf denselben Gehwegen wie in der Welt: dieselben Leute am selben Tag zur selben Uhrzeit (Gehwegnetz, Tagespläne und Regeln aus `src/welt/passanten.js` und `assets/welt/passanten.json`), so viele, wie das Wetter nach draußen lässt. Jeder Passant ist ein kleines Sprite-Bündel in seinen eigenen Farben mit drei Streifen (von der Seite, von hinten, von vorn), gezeigt nur in der Blase um die Figur, im Spiel um den Platz (`src/drei/passanten3.js`). Kommt die Figur nah, bleibt er stehen und schaut sie an. Geprüft im Browser bei 1280 × 720 (Fahren und Iso); ein eigener Test fehlt, das Rechnen ist das der Welt und dort geprüft.
- **Schritt 5c (Stand 100):** Autos wie in der Welt: die geparkten in den markierten Buchten und die Fahrräder an den Ständern (Formen, Seitenbilder, Lack und Plätze aus `src/welt/autos.js`), die fahrenden auf den Straßen mit den Regeln der Welt (`src/welt/verkehr.js`: so viele, wie Licht und Wetter hinauslassen; sie warten auf die Figur; an warmen Sommernachmittagen der Eiswagen). In der Probe ein Instanzen-Netz je Typ für alle geparkten, dazu eines je fahrendem Auto, alle mit dem Shader der Welt (Lack, Sonne, Schnee, Nässe; `src/drei/autos3.js`). Geparkte Autos sind Wände für die Figur und werfen Schatten. Nachts fallen die Scheinwerfer der nächsten drei fahrenden Autos auf die Straße, vor den Laternen. Geprüft im Browser bei 1280 × 720: Fahren und Iso, bei Tag und nachts, mit `?eiswagen=1`; die Bildzeit änderte sich mit und ohne die 864 Autos und Räder nicht messbar (im Prüf-Browser). Nicht geprüft: auf dem Telefon, in der Spielansicht. Fahrende Autos werfen noch keinen Schatten (die Schattenkarte wird nicht in jedem Bild neu gerechnet).
- **Schritt 5d (Stand 101):** Der Schmuck der Szene und des Kalenders wie in der Welt: Wimpelketten, Lichterketten (nachts hell, sie tragen die Leuchtfarbe), Ballons und die Stände. Was ein Schmuck aus Teilen ist, rechnet jetzt `schmuckTeile` in `src/welt/schmuck.js` für beide Welten; die Welt zeichnet daraus wie bisher, die Probe ein Sprite-Bündel je Bild und die Schnüre als Linien (`src/drei/schmuck3.js`). Die Stände gehen wie in der Welt als Dinge der Kunstbibliothek in die Besetzung. Die Probe baut ihre Leute einmal beim Laden: der Kalender des Ladetags (`?tag=` für einen anderen Tag im Jahr, `?kalender=0` ohne). Geprüft im Browser bei 1280 × 720: Volksfest (Wimpel, Ballons, zwei Stände), Advent bei Nacht (Lichterketten), und die Welt zeigt ihre Wimpel unverändert. Damit ist Schritt 5 fertig.
- **Schritt 6 (Stand 105):** Der Nachmittag in der Probe wie in der Welt: das Kind mit dem Helm am Eingang des Platzes und seine Einladung, die Herausforderung (direkt eine kurze Partie bis drei Tore, danach zurück ins Viertel), der Ball zum Zurückbringen, Winken und Pirouette, Erlebnisse und Trikots mit dem Album im Menü. `src/welt/nachmittag.js` zeichnet nicht mehr selbst: Es bekommt von der Welt, wie ein Punkt auf den Bildschirm kommt (`zumBild`), was nach jedem Bild zu tun ist (`jedesBild`), und wie Kind und Ball gezeichnet werden (`stelleKind`, `stelleBall`). Die CesiumJS-Welt gibt Billboards, die Probe Sprite-Bündel. Dabei behoben (beide Welten): Nach einem Sieg sagte das Kind immer „Wow, zu null!“, weil das Ergebnis bei seinem Satz nicht ankam. Geprüft im Browser: Einladung, Herausforderung bis zum Ende (nachgestellt), Antwort des Kindes, neues Trikot und Album, Trikot an der Figur, Ball aufnehmen und abgeben; die Welt zeigt Kind und Einladung wie vorher. Nicht geprüft: Winken und Pirouette in der Probe (dieselben Regeln, nur angestoßen), eine echte gespielte Herausforderung.
- **Schritt 7 (Stand 106):** Der Anflug in der Probe wie in der Welt: dieselbe Kamerafahrt und Geschichte (`src/welt/anflug.js`), Deutschlands Umriss und die Marke „Hannover“, danach der Titel mit „Losfahren“ und „Gleich ein Spiel“. Die Erde ist eine Kugel aus 3DTilesRendererJS (`GeneratedSurfacePlugin`) mit dem Satellitenbild von EOX, also auch ohne Token; mit Token legen sich über der Stadt die Google-Kacheln darüber (`src/drei/erde3.js`). Beim Herunterkommen wird der Himmel vom Schwarz des Alls zur Tageszeit, der Farbfilter geht von den rohen Satellitenfarben zu Licht und Wetter über, und unter 900 m steht das gezeichnete Viertel. Der Anflug ist ein Zustand des Kamera-Rigs: „Losfahren“ fährt weich aus seinem letzten Bild in die gemerkte Ansicht. Wer ihn gesehen hat, landet gleich auf dem Titel (`boni.anflug`, wie die Welt); das Menü zeigt ihn wieder, `?ohneanflug` oder `?sicht=` öffnen ohne ihn. Die Gestaltung von Untertitel und Titel liegt jetzt in `css/rahmen.css` für beide Seiten. Geprüft im Browser: Weltall, Land, Stadt, Platz und Titel, mit und ohne Google-Kacheln, „Losfahren“ bis in die Fahransicht, „Gleich ein Spiel“ bis ins Spielmenü, der Titel der Welt unverändert. Nicht geprüft: der Controller auf dem Titel, die Stimmen (mit `?ton=0` geprüft), das Telefon.
  - **Stand 108:** Die Kacheln der Erde zeichneten an jeder Kante eine feine gestrichelte Linie: Ihre „Schürzen“ (nach unten hängende Ränder gegen Spalten) malten über die Nachbarkachel, weil die Erde keine Tiefe schrieb. Jetzt schreibt sie Tiefe, ein wenig nach hinten versetzt, sodass Google-Kacheln und Viertel davor bleiben; darunter liegt eine grobe Erdkugel im selben Satellitenbild. Der Anflug lässt sich als Video aufnehmen (`tools/anflug/aufnahme.mjs`: Chrome ohne Fenster, Bild für Bild erst, wenn die Erde scharf ist, doppelt so fein gezeichnet und heruntergerechnet, nur EOX und das Viertel, nie Google). Probeaufnahmen der ersten 10 Sekunden in 1080p und 1440p mit 60 Bildern/s liegen beim Besitzer zur Wahl; der Besitzer hat sich für das Video entschieden (Stand 109).
  - **Stand 109:** Der Anflug vom Weltall bis 2 km über die Stadt ist ein Video, die Seite wählt die Fassung selbst (`src/welt/anflugvideo.js`): quer 1080p, quer 1440p ab 1300 echten Bildpunkten Höhe, hochkant 1080 × 1920; keines im Datensparmodus, in langsamem Netz oder wenn es nicht nach 2,5 s abspielbereit ist (dann fliegt alles live). Das Video wird als Hintergrund der Szene gezeichnet (`src/drei/anflugvideo3.js`), die Uhr des Anflugs läuft mit seiner Zeit (Untertitel, Stimmen), die Welt darunter ruht bis drei Sekunden vor dem Übergang. Darüber liegen, was das Video nicht wissen kann:
    - **Jahreszeit** (`src/welt/jahreszeit.js`): Das Grün des Sommerbilds wird im Herbst bräunlich, im Winter fahl, im Frühling frisch; auf dem Video und der live gezeichneten Erde gleich. Der Besitzer bekam den Vergleichsbogen.
    - **Schnee** (`src/drei/schnee3.js`): wo heute Schnee liegt, nach der freien täglichen Schneekarte der NASA (MODIS Terra, NDSI ab 40, die letzten drei Tage übereinander, Einzelpunkte gefiltert), eine grobe Hülle für die Welt und eine feine für Deutschland, die Alpen und Südskandinavien. Rund um Hannover entscheidet das Wetter der Welt. Die 8-Tage-Karte taugte nicht: Sie machte Ende November Benelux und Norddeutschland weiß (Wolken).
    - **Wolkendecke** (`wolkenSchleier`): Bei trübem Wetter fliegt man zwischen 3,2 und 1,3 km durch einen Schleier (bei Tag hellgrau, nachts dunkel); in ihm übergibt das Video an die Live-Welt. Regen und Schnee fallen erst darunter.
    Die Videos (`assets/intro/anflug-*.mp4`) sind ohne Jahreszeit aufgenommen (`?roh`); Quelle: EOX, Untertitel und Knöpfe liegen beim Abspielen darüber. `?video=0` fliegt live, `?schnee=0` ohne Schnee.

- **Schritt 8 (Stand 123), auf Wunsch des Besitzers sofort:** `welt.html` ist jetzt die Three.js-Welt, die alte heißt
  `welt-cesium.html` und bleibt erreichbar. `welt-three.html` leitet mit allen Zusätzen (`?fps` …) nach `welt.html`.
  Browser-Tests: die alte Welt unter `welt-cesium.html`, die Leistungsprüfung unter `welt.html`; alle 18 grün.
  Die Google-Kacheln zeigen jetzt die Bilder aus ihren Quellen (Googles Logo von Cesium ion), wie die alte Welt.
  Offen: Mit Token nicht geprüft (kein Token auf dem Prüfrechner). Den Cesium-Token eingeben geht weiter nur in der
  alten Welt (Werkstatt); ein gespeicherter Token gilt für beide. Die Android-App muss der Besitzer neu bauen
  (Signaturschlüssel); `tools/android/build.sh` packt dafür jetzt `vendor/` mit ein. Spiel mit Anpfiff und Tor ist
  auf dem Telefon in der Three.js-Welt noch nicht gemessen.
