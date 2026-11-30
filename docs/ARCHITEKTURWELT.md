# Versuch: die Architekturwelt

Stand 125 · 29.11. · **Seit Stand 125 ist die weiße Stadt (Stil A) die Welt um das Viertel** (Entscheidung E1 in
`docs/bibel/ENTSCHEIDUNGEN.md`: steriles Architektenweiß in hoher Detailtiefe; der Planet von außen lebt; der Boni
haucht der Welt über die Kinder das Leben ein). `?stadt=b` und `?stadt=c` zeigen die anderen Stile, `?stadt=0` das
Luftbild und, mit Token, Googles Stadt wie bis Stand 124.

Stand 125: 1,5 km Umkreis, 7766 Gebäude, 13 230 Modellbäume (3148 aus OSM kartiert, der Rest in Parks und Wald aus
ALKIS verteilt; Datei unter ODbL getrennt), zusammen etwa 429 000 Dreiecke, 3,3 MB. Weiße Fassaden mit Fensterlaibungen
und Geschossdecken, die in der Ferne ausblenden; warmes Sonnenlicht, kühle Schatten; der Grund ohne Grün.

Die Idee: Das bunte Pixel-Viertel am Bonifatiusplatz liegt in einem großen, genauen, hellen Architekturmodell der
echten Stadt, wie in einem Wettbewerbsbeitrag. Das Viertel bleibt, wie es ist; nur die Welt drumherum ist neu.

    welt.html?stadt=a&sicht=schraeg     A  weißes Architekturmodell
    welt.html?stadt=b&sicht=schraeg     B  rechnerische Stadt (parametrische Fassaden und Dächer)
    welt.html?stadt=c&sicht=schraeg     C  digitaler Zwilling (Höhen in Farbe, Geschosslinien, Höhenlinien, UTM-Gitter)
    Taste M wechselt den Stil; welt3.stadt.stil = 'a' | 'b' | 'c' in der Konsole

## 1. Bestand (geprüft, nicht angenommen)

- **Engine:** Seit Stand 123 ist `welt.html` die Three.js-Welt (`src/drei/welt3.js`); die CesiumJS-Welt heißt
  `welt-cesium.html`. Der Auftrag sagt „CesiumJS erhalten, keine andere Engine“: Er wurde vor dem Umschalten
  geschrieben. Der Versuch bleibt darum in Three.js, der Engine, die heute läuft. Kein Wechsel, keine neue Abhängigkeit.
- **Daten im Bestand:** LGLN-LoD2-Dächer (`tools/ort/lod2.py`), ALKIS über WFS und OpenStreetMap (`tools/ort/geodaten.py`),
  Luftbild (WMS), alles nur für das Viertel (400 m Quadrat).
- **Vorbacken** (`docs/LEISTUNG.md`): teure Daten werden vorab gerechnet und als Datei geliefert. Das Stadtmodell
  folgt demselben Muster: gepackte Kacheln, gzip, `ladeBinaer`.
- **Licht:** Die Häuser des Viertels haben Sonnenrichtung und Nacht als Uniforms; das Stadtmodell teilt sie, so
  stimmen Tageszeit und Wetter von selbst.
- **Bedienung:** Der Überblick (`sicht=schraeg`, Taste U, am Gamepad die West-Taste, X bei Xbox) dreht, kippt und
  zoomt vom Platz bis zur ganzen Erde (Stand 145): über der Stadt zeigt er die ferne Stadt mit ihrer Schneeebene bis
  zum Horizont, ab 2,6 km zeichnet er wie der Anflug aus der Erde (`erde3.js`, notfalls jetzt erst geladen), und die
  Neigung geht mit der Höhe zurück, damit Hannover in der Mitte bleibt. Der linke Stick oder die Pfeiltasten verschieben
  ihn (höchstens 25 km weit), LB/RB oder R/F kippen. In der Iso-Ansicht drehen LB und RB in Vierteln (Sprinten dort: RT).

## 2. Offene Geodaten (recherchiert am 29.11.2026)

| Datensatz | Abdeckung | Detail | Lizenz, Weitergabe | Eignung |
|---|---|---|---|---|
| **LGLN LoD2** | Niedersachsen | echte Dach- und Wandflächen, Funktion, Höhe | CC BY 4.0 (AGNB §7, 01.10.2024) | sehr gut, genutzt |
| LGLN DGM1 / DOM1 | Niedersachsen | 1 m Raster, Hannover Stand 2016 | CC BY 4.0 | sehr gut, noch nicht genutzt |
| LGLN DOP10/20 | Niedersachsen | 10/20 cm, Flug 06.03.2025 | CC BY 4.0 | für Farben, noch nicht genutzt |
| **LGLN ALKIS** | Niedersachsen | Nutzungsflächen, Grundrisse | CC BY 4.0 | genutzt (Grund) |
| LH Hannover 3D-Modell | Stadt Hannover | LoD2 verallgemeinert, Stand 2010 | CC BY 4.0 | nur Ausweichquelle |
| GlobalBuildingAtlas | weltweit | nur Klötze (LoD1), Höhenfehler Europa ~4 m | Höhen CC BY-NC 4.0 | grob, nicht kommerziell |
| Overture Buildings | weltweit | Höhen meist aus OSM | ODbL | gut für „überall“ |
| **OpenStreetMap** | weltweit | in List: 76 % mit Geschossen und Dachform | ODbL (Teilen unter gleicher Lizenz) | genutzt (Straßenklassen) |
| Copernicus DEM GLO-30 | weltweit | 30 m | frei mit Pflichthinweis | Gelände in der Ferne |
| Sentinel-2 / EOX Cloudless | weltweit | 10 m | EOX: nur 2016 CC BY 4.0, später nur nicht kommerziell | Erdball nutzt 2016 |

**Global gegen lokal:** Weltweit gibt es Grundrisse mit geschätzten Höhen (Klötze) und 30-m-Gelände. Echte
Dachgeometrie gibt es nur aus amtlichem LoD2 (deutsche Länder, Niederlande u. a.) oder aus gut gepflegten OSM-Tags.
Für Flüge an andere Orte heißt das: Wo es LoD2 gibt, sieht die Stadt aus wie hier; sonst als Klötze aus OSM/Overture.

## 3. Der Versuch

**Daten** (Werkzeuge in `tools/stadt/`, Rohdaten nur lokal, nicht im Repository):

- `stadtmodell.py`: liest die LoD2-Kacheln im Umkreis, zerlegt Dach- und Wandflächen in Dreiecke und schreibt Kacheln
  von 500 m nach `assets/welt/stadt/`. Lage in 2-cm-Schritten (Int16), je Ecke Art (Wand, Dach), Klasse (gewöhnlich,
  besonders, Wahrzeichen aus ALKIS-Gebäudefunktion und Höhe), Zufall, Geschosse. Die Häuser des Viertels bleiben
  draußen (216 Stück): Dort stehen die Pixel-Häuser.
- `grund.py`: ein Bild 2 × 2 km, 1 m je Pixel: ALKIS-Nutzung (Fahrbahn, Weg, Wohnen, Gewerbe, Grün, Wald, Wasser,
  Bahn), Straßenklasse aus OSM, Geländehöhe (vorerst geschätzt aus den Bodenhöhen der Gebäude).

| Umkreis 1 km | |
|---|---|
| Gebäude | 4018 (216 im Viertel ausgelassen) |
| Dreiecke | 174 848 (etwa 44 je Gebäude) |
| Gebäudekacheln | 21, zusammen 1,4 MB gepackt |
| Grund | 0,4 MB |
| Backen | 5 s Gebäude, 1 min Grund (davon Netz) |

**Zeichnen** (`src/drei/stadt3.js`): ein Shader für alle Häuser, einer für den Grund, keine Nachbearbeitung.
Normalen aus den Ableitungen (kein Normalen-Attribut), Kontaktschatten an den Wandfüßen, Dunst in der Ferne.
Schlagschatten aus einer Tiefenkarte von der Sonne aus (2048², 1,4 km um den Platz), die nur neu gezeichnet wird,
wenn die Sonne sich um mehr als ein halbes Grad bewegt hat: Im normalen Bild kostet das einen Blick je Bildpunkt.

## 4. Die drei Stile (erste Fassung)

Bilder: Stand 124, Überblick, gewähltes Wetter „Sonne, 13 Uhr“ Ende November (die Sonne steht dann nur ~15° hoch,
daher die langen Schatten).

- **A, weißes Modell:** am stärksten. Die Stadt wird zur ruhigen weißen Masse, das Viertel leuchtet darin. Die langen
  Schatten tragen das Bild.
- **B, rechnerische Stadt:** Fassaden mit Lochfenstern, Lamellen, Fensterbändern, Diagrid auf großen Bauten;
  Solardächer, Kupferdach auf Wahrzeichen. Von weitem grau und unruhiger; nah besser.
- **C, digitaler Zwilling:** Höhen als Farbverlauf, Geschosslinien, Höhenlinien alle 0,5 m, UTM-Gitter alle 100 m.
  In der ersten Fassung zu schwach: Höhenlinien und Gitter sieht man im Überblick kaum (List ist flach, das Gelände
  ist nur geschätzt).

## 5. Leistung (gemessen)

| Mac, Chrome ohne Fenster, CPU ÷3 (`profil.mjs --zusatz &stadt=…`) | Bilder in der Messzeit | lange Aufgaben |
|---|---|---|
| Fahren ohne Stadtmodell | 2172 | nur der Start der Aufzeichnung |
| Fahren mit A / B / C | 2177 / 2172 / 2175 | ebenso |

Das Modell kostet am Mac nichts Messbares. **Auf dem Telefon nicht gemessen** — das ist die eigentliche Frage.
Gegen die Google-Kacheln: 1,8 MB einmal statt laufend nachgeladener Kacheln, keine Anfrage nach außen, kein Token.

## 6. Lizenz und Hosting

- LGLN (LoD2, ALKIS): CC BY 4.0. Pflichtvermerk „© GeoBasis-DE/LGLN <Jahr>, Daten geändert“ direkt am Bild: steht
  in der Quellenzeile, sobald das Stadtmodell zu sehen ist.
- OSM (Straßenklassen im Blau-Kanal von `grund.png`): ODbL. Abgeleitete Daten müssen unter ODbL stehen; sauberer
  wäre ein eigenes Bild nur für OSM. Noch offen.
- Alles liegt als Datei auf GitHub Pages. Keine Google-Abfrage, kein Cesium-ion-Token, keine Geheimnisse.

## 7. Empfehlung und nächste Schritte

1. **Auf dem Telefon messen** (A, B, C). Erst danach entscheiden.
2. Stil **A als Richtung**; aus B die Fassaden nur in der Nähe, aus C die Höhenlinien und das Gitter für den Flug.
3. Gelände aus dem **DGM1** statt geschätzt; Bäume als weiße Modellbäume in Grünflächen; Wahrzeichen (Kirchturm,
   Christuskirche) hervorheben.
4. Mehr Umkreis (2–3 km) mit vereinfachten fernen Kacheln (LoD1 statt LoD2), wenn das Telefon Luft hat.
5. Der Anflug landet heute im Luftbild; mit Stadtmodell sollte er im Modell landen.

## Stand 126: Hochleistung statt Rohleistung

- **Umgebungsverdeckung, einmal gerechnet:** Beim Laden zeichnet die Grafikkarte die Höhen der Stadt von oben in ein
  Bild und rechnet daraus für jeden Punkt, wie offen der Himmel ist (12 Richtungen, bis ~45 m). Straßenschluchten,
  Höfe und Wandfüße werden dunkler. Danach kostet es einen Lesezugriff je Bildpunkt. 1280² am Rechner, 768² am Telefon.
- **Qualitätsstufen, die sich selbst einstellen:** Werden die Bilder länger als der Takt des Bildschirms (gemessen am
  schnellsten Zehntel, gerundet auf 120/90/60/30 Hz), fallen zuerst die fernen Bäume weg, dann die Kacheln jenseits
  900 m (der Dunst rückt näher), dann die Fassadendetails; mit Luft kommen sie zurück. `?stufe=0…3` hält eine Stufe fest.
- **Vereinfachte ferne Häuser (LoD1) geprüft und verworfen:** Sie hatten mehr Dreiecke (317 000 statt 313 000), weil
  die LoD2-Häuser schlank und die Grundrisse eckig sind. Die Option bleibt im Werkzeug (`--nah`).
- Die Welt zeichnet ohnehin mit einfacher Pixeldichte (`setPixelRatio(1)`); dynamische Auflösung brächte darum wenig
  und würde die Pixel-Figuren unscharf machen.

Gemessen (Mac, Playwright): Start 245 ms eigene Zeit (Grenze 446), Fahren 1,8 ms je Bild. **Telefon: nicht gemessen.**

## Die ferne Stadt für den Flug über Hannover (Stand 137, erweitert 144)

`tools/stadt/fernstadt.py` baut die LoD2-Gebäude im Korridor des Anflugs (`locations/boni/flugweg.js`: Eilenriede mit
Zooviertel, Buchholz, Kleefeld und Bult, Südstadt, Maschsee, Neues Rathaus mit seiner Umgebung, Altstadt,
Anzeiger-Hochhaus, Telemax) über den Umkreis der nahen Stadt hinaus. Am Rand eines Korridorkreises dünnen die Häuser
über 350 m zufällig aus, damit die Stadt nicht in einer Kreislinie endet (13 318 Gebäude, 513 000 Dreiecke, 4,1 MB).
Dazu kommen ein Grund unter dem ganzen Flug (7,7 × 6,2 km, 2 m je Pixel, 0,6 MB), dessen Rand über 900 m im Dunst und
dann im Himmel aufgeht, und die Bäume des Waldes darauf, vor allem der Eilenriede (69 291, aus der ALKIS-Nutzung Wald,
0,3 MB). Die Straßen des fernen Grunds kommen aus ALKIS (Overpass war beim Bauen nicht erreichbar). In `stadt.json` unter `fern`; der
Browser lädt sie erst, wenn der Anflug beginnt (`stadt3.js`, `fernLaden`), und zeigt sie nur während des Flugs über
die Stadt. Die Wahrzeichen stehen in den offenen Daten mit ihrer Höhe (Rathaus 89 m, Marktkirche 94 m, Telemax 200 m).

## Ganz Hannover als weiße Stadt (Stand 147)

`tools/stadt/ganzestadt.py` baut jedes Gebäude innerhalb der Stadtgrenze der Landeshauptstadt (Verwaltungsgrenzen des
LGLN, 204 km², 256 LoD2-Kacheln zu je 1 km), das nicht schon im nahen Umkreis oder im Korridor des Anflugs als LoD2
steht, als **einfachen Block**: den Grundriss, vereinfacht auf höchstens 8 Ecken (Visvalingam, Ecken unter 3 m² fallen),
hochgezogen bis zur mittleren Dachhöhe, auf dem flachen Grund stehend (so schwebt am Kronsberg nichts). Schuppen und
Garagen unter 25 m² fallen weg. Die Ecken teilen sich Wand und Dach: Der Shader nimmt die Richtung der Fläche aus ihr
selbst, darum reichen 2 × n Punkte je Haus.

| Teil | Menge | Größe |
|---|---|---|
| Blöcke | 113 920 Häuser, 1,25 Mio. Dreiecke, 209 Kacheln (`ganz_<E>_<N>.bin.gz`) | 8,1 MB |
| Grund der ganzen Stadt (`ganz_grund.png`, 8 m je Pixel, 24 × 19 km): Wasser, Wald, Gleise, große Straßen aus OSM | 3000 × 2375 Pixel | 0,3 MB |
| Bäume der großen Wälder (`ganz_baeume.bin.gz`, alle 30 m, wo die feineren Böden keine eigenen haben) | 68 462 | 0,4 MB |

**Nachladen nach Entfernung** (`src/welt/kachelwahl.js`, rein und getestet; `stadt3.js`, `ganzTakt`): Mit dem Anflug
beginnt das Laden, die Kacheln um den Platz zuerst (bis 6 km), vier zugleich. Sobald die Stadt zu sehen ist, zählt der
Ort des Auges: Gezeigt wird, was innerhalb der Reichweite liegt (1,8 × Sichtweite des Dunstes oder 3 × Höhe, 4 bis
30 km), geladen das Nächste davon. Geladene Kacheln bleiben (alle zusammen etwa 1,25 Mio. Dreiecke).

**Im Überblick** reicht die weiße Stadt jetzt bis 20 km Höhe (Stufe „Region“), darüber zeichnet die Erde (`erde3.js`).
Der Dunst liegt mit der Höhe weiter weg (Sichtweite 2,2 × Abstand), die Schneeebene geht vor ihrem Rand ganz im Dunst
auf. Von hoch oben werden die feinen Böden (Viertel 1 m, Korridor 2 m je Pixel) zu Schnee und verlieren ihre
Verschattung, sonst lägen sie als graues Viereck in der Stadt. Die Ränder aller fernen Böden laufen ins Weiß der
Schneeebene aus.

Nicht dabei: 13 Kacheln am Stadtrand gibt es beim LGLN unter diesem Namen nicht (404), dort fehlen Häuser am äußersten
Rand. Aus der Nähe sind die Blöcke Klötze ohne Dachform; das LoD2 gibt es nur im Umkreis und im Korridor. Gemessen nur
ohne Grafikkarte (SwiftShader): JavaScript-Speicher 131 MB mit allen Kacheln; Bildraten auf echter Hardware und auf dem
Telefon: **nicht gemessen**.

## Hannover für den Alltag: Adressen, Schulen, Kitas, Halte, Wege (30.11.)

Daten für Kapitel 1 („Der Alltag“) und den frei wählbaren Wohnort in ganz Hannover. Welche Adresse das eigene Zuhause
ist und welche Schule ein Kind besucht, steht **nur auf dem Gerät**; im Repository liegen nur die öffentlichen Listen.

- **Adressen** (`tools/ort/adressen.py` → `locations/boni/hannover/adressen.json.gz`): jede Gebäudeadresse der
  Landeshauptstadt aus ALKIS vereinfacht (WFS `alkis_wfs_einfach`, GebaeudeBauwerk: `lagebeztxt`, `funktion`,
  Gemeindeschlüssel 03241001), in 500-m-Kacheln geladen, eine volle Seite (1000) geviertelt. Je Adresse die Mitte des
  größten Gebäudes und ob dort gewohnt wird (die Funktion nennt „Wohn…“). Gruppiert nach Straße, ganze Meter um den
  Platz. Lizenz laut den Capabilities des Dienstes: CC BY 4.0, Quellenvermerk „LGLN (Jahr)“, keine Gebühren.
- **Einrichtungen und Halte** (`tools/ort/einrichtungen.py` → `locations/boni/hannover/einrichtungen.json`): Schulen, Kitas,
  Krippen und Horte (OSM `amenity=school|kindergarten|childcare`) innerhalb der Stadtgrenze, nach Alter eingeteilt
  (`krippe` 0–3, `kita` 3–6, `hort` 6–12, `grundschule` 6–10, `weiterfuehrend` 10–19, `foerderschule`, `sonstige` für
  Erwachsene); Kitas mit `min_age`/`max_age` gehören allen Arten, deren Alter sie abdecken. Dazu die Halte von
  Stadtbahn und Bus, je Name zusammengefasst. © OpenStreetMap-Mitwirkende, ODbL (Overpass API).
- **Modul** `src/rpg/hannover.js` (rein, Node-getestet): `adressbuch` (Straßensuche ohne Groß-/Kleinschreibung,
  Umlaute und ß; Hausnummern; nächste Adresse), `einrichtungsbuch` (`fuer(alter, punkt)`: nächste zuerst;
  `naechsterHalt`), `alltagsArt(alter)`, `imViertel`, `eintritt(von)` (wo eine Reise ins begehbare Viertel kommt),
  `wegArt(distanz, alter)` (laufen bis 600/900/1200 m nach Alter, Roller 4–9 Jahre bis 2 km, Rad ab 8 bis 4 km, sonst
  Bus oder ab 3 km Stadtbahn), `reisezeit`, `fahrtKamera(von, nach, art)` (8–25 s über die weiße Stadt, im Format von
  `flugweg.js`, mit 2–4 Plätzen für Zeilen) und `kameraBei(pfad, t)`.
