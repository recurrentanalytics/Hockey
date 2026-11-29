# Der Bonifatiusplatz – Ortsanalyse für das Spiel

## Quellen
- **Luftbild (DOP20, 20 cm/Pixel) und Liegenschaftskarte (ALKIS):** © GeoBasis-DE / LGLN, Lizenz CC BY 4.0. Abgerufen über die offenen WMS-Dienste `opendata.lgln.niedersachsen.de/doorman/noauth/dop_wms` und `…/alkis_wms`. Ausschnitte: `docs/ort/`.
- **Koordinaten:**
  - Bonifatiusschule: 52,38935 N / 9,74430 O
  - Comeniusschule: 52,38821 N / 9,74558 O
  - (beide aus den Geodaten von Wikimedia Commons)
- **Fotos:**
  - Trainingsfotos des Vereins: nur als Vorlage, nicht veröffentlicht, weil Kinder zu sehen sind.
  - Wikimedia Commons (Axel Hindemith, CC BY-SA 3.0).

## Anordnung
- **Form:** Der Platz ist eine lange, tropfenförmige Grünfläche in Nordwest–Südost-Richtung: im Nordwesten abgerundet, im Südosten breit an der Kollenrodtstraße.
- **Straßen:** Ringsum verläuft die Straße „Bonifatiusplatz“ mit Parkreihen.
- **Nordost:** Gründerzeit-Häuserzeile (4–5 Geschosse, rote Ziegeldächer, Gauben). Nördlich steht die **Bonifatiusschule** (großer Bau, rotes Dach).
- **Südwest:** die **Ricarda-Huch-Schule** und Wohnhäuser.
- **Südost:** jenseits der Kollenrodtstraße die **Comeniusschule** (historisch, Rundbogenfenster).
- **In der Grünfläche:** Rindenmulch, große Linden und Platanen, ein Kuppel-Klettergerüst, die Edelstahl-Schale (die glänzende Stelle im Luftbild), Drehkreisel, ein Sandkasten mit dem Holz-Nilpferd, ein Spielhaus mit rotem Dach, Bänke und ein kleines Häuschen mit rotem Dach am Südostende.
- **Bolzplatz (vom Verein bestätigt):** die Asphaltfläche **links neben der Edelstahl-Schale**, also nordwestlich davon. Die glänzende Stelle im Luftbild ist die Schale. **Links neben dem Bolzplatz** liegt der **Sandspielplatz mit der Holz-Nilpferd-Skulptur** (Klinker-Einfassung, Schaukel, Spielhaus mit rotem Dach). Reihenfolge von Nordwest nach Südost: Sandspielplatz mit Nilpferd, Bolzplatz, Schale, übriger Spielbereich, Häuschen mit rotem Dach. Ringsum steht ein hoher Stabmattenzaun mit Schrägstreben und eingebauten Stahl-Fußballtoren.

## Spielansicht
Die Kamera steht an der Südwest-Langseite des Bolzplatzes und schaut nach Nordosten. Von dort sieht man:
- vorn Bande und Spielfeld (vom Spiel selbst gezeichnet)
- dahinter den Zaun mit den Stahltoren
- Mulch und Linden
- die Straße mit Parkreihe
- die Häuserzeile, links die Bonifatiusschule
- links (Nordwest) hinter dem Zaun den Sandspielplatz mit Nilpferd, Schaukel und Spielhaus
- rechts (Südost) direkt am Zaun die Edelstahl-Schale und die Drehkreisel

Die Skizze `docs/ort/boni_skizze.png` (erzeugt von `tools/art/venue/boni_blockout.py`) legt diese Anordnung fest. Die Bild-KI zeichnet sie im Ligne-claire-Stil nach (`tools/art/venue/pollinations_edit.py`, Modell `microsoft/mai-image-2.7`, Beschreibung in `boni_backdrop_prompt.txt`).

## Grundriss Bolzplatz (aus dem Luftbild rekonstruiert, vom Verein in Lage und Form bestätigt)

Bild: `docs/ort/boni_bolzplatz_grundriss.jpg` (Luftbild © GeoBasis-DE / LGLN, CC BY 4.0).

- **Form:** Rechteck, eingezäunt. Die linke Seite folgt dem Rand der hellen Asphaltfläche (zum Nilpferd-Sandplatz), die untere Seite der Zaunlinie entlang der Hecke an der Straße, die obere Seite der Kante zur Straße mit den Parkplätzen.
- **Größe:** ca. 18 m (Seite oben) × 25 m (Seite links), Messgenauigkeit etwa ±1 m; im Winterbild verdecken Astschatten den Rand.
- **Ausrichtung:** Die Seiten sind um ca. 28° gegen die Nord-Süd- und Ost-West-Achse gedreht, also etwa parallel zu den umliegenden Straßen.
- **Ecken (WGS84, Breite/Länge):**
  - A Nord: 52.389138 / 9.744614
  - B Ost: 52.389062 / 9.744847
  - C Süd: 52.388862 / 9.744671
  - D West: 52.388939 / 9.744438
- **Umgebung:** links (Nordwest) der Sandspielplatz mit Holz-Nilpferd, rechts (Südost) hinter Mulchstreifen die Metallschale, oben die Straße mit Schrägparkern und Altbauten, unten links Hecke und Straße.

## Intro-Anflug

`intro.html` zeigt einen Kameraflug: aus 1,2 km Höhe über Hannover-List hinab auf den Boni, Drehung, bis der Platz quer liegt, und Abkippen in den Blickwinkel der Spielkamera (60° aus der Senkrechten, Boden 2:1 gestaucht wie `PROJ`). Am Ende erscheinen die Platzlinie, der Vereinsname und „Spiel starten“.

### Fotorealistisch: Google 3D über Cesium ion (`src/intro/photoreal.js`)

- **Daten:** „Google Photorealistic 3D Tiles“ (Cesium-ion-Asset 2275207), dargestellt mit CesiumJS 1.147.0 (vom CDN jsDelivr).
- **Zugang:** kostenloses Cesium-ion-Community-Konto des Vereins, 1.000 Sitzungen („Root Tiles“) im Monat, nur nicht-kommerziell. Das Google- und das Cesium-Logo müssen sichtbar bleiben; CesiumJS blendet sie ein.
- **Token:** einmalig `intro.html?token=<Cesium-ion-Token>` aufrufen; er wird im Browser gespeichert. Der Token ist im Spiel für jeden auslesbar, das ist bei Cesium so vorgesehen. Im Cesium-Konto unter „Access Tokens“ sollte er auf die Adresse des Spiels beschränkt werden („Allowed URLs“).
- **Ohne Token** oder wenn das Laden scheitert, läuft die Luftbild-Version unten.
- **Bekannte Eigenheit:** Im Google-Modell überdecken die Baumkronen den Platz großteils. Das Spiel zeichnet Feld, Banden und Tore ohnehin selbst über diese Stelle.
- **Vorschauvideo in der Entwicklungsumgebung:** `CESIUM_DIR=<node_modules/cesium/Build/Cesium> node tools/intro/record.cjs <ordner> 960 540 20 proxy` (der Token kommt dort vom Netzwerk-Proxy).
- **Echte Schatten:** `tools/intro/shadow_casters.py` baut aus dem amtlichen Höhenmodell (DOM1 minus DGM1, ALKIS-Gebäude, LGLN CC BY 4.0) eine weichgezeichnete Kronen- und Dachhöhenkarte im Umkreis von 46 m: `assets/intro/boni_schatten_hoehen.png` (rot: Höhe in 0,2-m-Stufen, grün: Dach). Boden, Zaun und Tore verfolgen pro Pixel den Strahl zur Sonne durch diese Karte (`TREE_LIGHT` in `src/intro/environment.js`). Dächer blockieren ganz. Kronen lassen Licht durch ihre Lücken (Lichtflecken, Rauschtextur `laub.png`), an dünnen Kronenrändern mehr. Pfosten und Rahmen werfen zusätzlich Schatten über Cesiums Schattenkarte, Netze und Maschendraht nicht. Das Spiel liest dieselbe Karte, um zu entscheiden, ob eine Figur in der Sonne steht.
- **Jahreszeiten** (`season()` in `environment.js`): Laub treibt Mitte April bis Mai aus und fällt Mitte Oktober bis Mitte November. Danach lassen die Kronen fast alles Licht durch. Im Herbst färben sich die Google-Bäume Baum für Baum gelb, orange und braun, und Laub liegt auf dem Platz. Im Winter werden die Kronen grau-braun und rund um den Platz ausgedünnt. Darunter liegt dann das amtliche Luftbild als Boden (`boni_schatten_luftboden.glb`, 1,5 m unter dem Platz), weil das Google-Modell unter Kronen keinen Boden hat. Im Wetter-Menü lassen sich unter „Wählen“ die Jahreszeiten einstellen; „Damals“ und „Live“ nehmen das echte Datum.
  Neu erzeugen: `python3 tools/intro/shadow_casters.py hoehe.png gebaeude.png assets/intro/boni_schatten.glb luftbild.jpg` (Rasterbilder aus dem LGLN-WMS wie bei `boni_hoehe.png`, Luftbild DOP20 im selben Ausschnitt).
- **Wetter und Spielphysik** (`src/game/surface.js`): Wetter, Temperatur, Laub und Wind verändern das Fahren und den Ball. Nasser Platz: wenig Grip in Kurven, langer Bremsweg, Ausrutscher bei harten Wenden, der Ball rollt zäh und springt kaum. Schnee: langsam und glatt, der Ball bleibt fast liegen. Frost oder Glätte: kaum Bremswirkung. Kälte: harte Rollen, der Ball springt mehr. Hitze: viel Grip, aber die Spieler werden schnell müde. Laub macht rutschig, nasses Laub besonders. Wind treibt den Ball vor allem in der Luft, durch die Bäume gebremst. Live und „Damals“ nutzen die echten Werte von Open-Meteo (Temperatur, Wind, Niederschlag). Unter „Wählen“ lassen sich Temperatur und Wind einstellen. Oben links zeigt das Spiel den Platzzustand an.

### Rückfallebene: Luftbild-Version (`src/intro/aerial.js`)

Die ganze Umgebung ist echtes 3D, gebaut nur aus freien amtlichen Daten des LGLN (CC BY 4.0):

| Datei | Quelle | Inhalt |
|---|---|---|
| `assets/intro/boni_umgebung.jpg` | DOP20 (`dop_wms`, `ni_dop20`) | Luftbild 1,2 × 1,2 km, 0,5 m/Pixel |
| `assets/intro/boni_park.jpg` | DOP20 | Referenz-Luftbild des Viertels, 2× vergrößert |
| `assets/intro/boni_platz.jpg` | DOP20 | Platzumgebung, 4× vergrößert |
| `assets/intro/boni_hoehe.png` | DOM1 und DGM1 (`dom_wms`, `dgm_wms`, Farbskala) | Höhe über Grund, 1 m Raster, 0,15 m je Stufe |
| `assets/intro/boni_gebaeude.png` | ALKIS (`alkis_wms`) | Gebäudegrundrisse, 1 m Raster |

- **Glättung des Luftbilds:** `tools/intro/enhance.py` (OpenCV): Entrauschen (entfernt JPEG-Blöcke), Lanczos-Vergrößerung, kantenerhaltende Glättung, leichtes Nachschärfen. Es wird nichts erfunden, nur interpoliert.
- **Höhen:** `tools/intro/height.py` liest die Farbskala des DOM-Kartendienstes zurück in Meter (Kalibrierung: Firsthöhe der Gründerzeitblöcke ≈ 21 m, Genauigkeit etwa ±0,5 m je Punkt, Maßstab ±15 %). Der eingezäunte Platz wird eingeebnet, denn im Sommer-Oberflächenmodell hängen Baumkronen darüber.
- **Häuser und Bäume:** `tools/intro/buildings.py` macht aus der Liegenschaftskarte eine Gebäudemaske. Hauswände bekommen Putz- oder Klinkerfarben mit Fensterreihen (das Luftbild zeigt nur Dächer), Baumkronen werden als Laub schattiert (das Luftbild ist eine Winteraufnahme).
- **Sichtlinie:** Zwischen Kamera und vorderem Zaun versinken Bäume und Häuser, die höher als die Sichtlinie auf den Platz wären. Im Luftbild bleiben sie sichtbar.
- **Darstellung:** WebGL2, Gitter mit 1 m (Viertel) und 4 m (Umgebung) Maschenweite, Mipmaps, anisotrope Filterung, Tiefenpuffer, leichter Dunst (`src/intro/intro.js`).
- **Vorschauvideo:** `node tools/intro/record.cjs <ordner> 960 540 25` (Playwright und ffmpeg).
- **Grenzen:** Die Daten haben 1 m (Höhe) und 20 cm (Bild) Auflösung. Aus der Nähe wirken Baumkronen wie weiche Wände, Dachkanten sind leicht abgerundet, und das Luftbild ist nicht entzerrt (hohe Dächer liegen etwas versetzt).

## Ortsdaten reproduzierbar neu erzeugen

Alle Rohdaten lassen sich mit einem Skript neu laden. Sie werden nicht eingecheckt (Ordner `daten/`, siehe `.gitignore`).

```sh
python3 tools/ort/abrufen.py tools/ort/boni.json daten/boni          # LGLN-WMS + Asphaltfoto, ca. 1 Minute
python3 tools/intro/shadow_casters.py daten/boni/hoehe.png daten/boni/gebaeude.png \
        assets/intro/boni_schatten.glb daten/boni/luftbild.jpg      # Kronenkarte, Luftbild-Boden
python3 tools/intro/court_glb.py daten/boni/clean_asphalt_diff_2k.jpg \
        assets/intro/boni_platz.glb assets/intro/boni_boden.glb daten/boni/flecken.png   # Platzmodell
```

Benötigt: Python 3 mit numpy, Pillow, opencv-python.

| Quelle | Dienst / Adresse | Layer | Lizenz |
|---|---|---|---|
| Digitales Oberflächenmodell DOM1 (Farbskala) | `opendata.lgln.niedersachsen.de/doorman/noauth/dom_wms` | `ni_dom1_farbe` | © GeoBasis-DE / LGLN, CC BY 4.0 |
| Digitales Geländemodell DGM1 (Farbskala) | `…/dgm_wms` | `ni_dgm1_farbe` | © GeoBasis-DE / LGLN, CC BY 4.0 |
| Liegenschaftskarte ALKIS (Farbe) | `…/alkis_wms` | `ALKIS` | © GeoBasis-DE / LGLN, CC BY 4.0 |
| Digitales Orthophoto DOP20 | `…/dop_wms` | `ni_dop20` | © GeoBasis-DE / LGLN, CC BY 4.0 |
| Asphaltfoto „clean_asphalt“ | Poly Haven | – | CC0 |

Der Ausschnitt (1224 × 1226 m um den Platz, UTM 32 / EPSG:25832) und das Pixelraster der Werkzeuge stehen in `tools/ort/boni.json`. Den Ursprung des Rasters habe ich aus den vier Platzecken zurückgerechnet. Die vier Ecken ergeben ihn übereinstimmend auf etwa 0,2 m genau.

**Prüfung am 27. November 2026** (Neuabruf gegen die Dateien im Spiel):

| Ergebnis | Übereinstimmung |
|---|---|
| Platzmodell `boni_platz.glb`, Boden `boni_boden.glb` | bitgleich |
| Höhenumrechnung (aus den damaligen Rohdaten) | bitgleich |
| Kronenkarte um den Platz (±46 m) | im Mittel 0,32 m Abweichung, 98 % der Zellen gleich belegt, Dächer IoU 0,87 |
| Gebäudemaske (aus der damaligen Karte) | IoU 0,96; die damaligen Handschritte sind nicht überliefert |

Die Kronenkarte ist nicht bitgleich, weil der LGLN-Dienst das 1-m-Raster bei jedem Abruf leicht anders auf Pixel umrechnet. An Kronen- und Dachkanten wirkt sich das stark aus, am Platz selbst kaum. Die Dateien im Spiel bleiben unverändert. Wer sie neu erzeugt, bekommt einen gleichwertigen, nicht identischen Stand. Abhilfe für später: den Ausschnitt auf das 1-m-Raster des LGLN ausrichten (ganze Meter in UTM), damit Pixel und Rasterzellen deckungsgleich sind.


## Vektor-Geodaten (Grundrisse, Wege, Platz)

Neben den Rasterbildern oben gibt es den Boni jetzt als Vektordatensatz in `locations/boni/geo/`: amtliche Gebäudegrundrisse und Nutzungsflächen (ALKIS-WFS des LGLN, CC BY 4.0), dazu Wege, Flächen, Bäume, Zäune und Ausstattung aus OpenStreetMap (ODbL), alles in ETRS89 / UTM 32N und mit dem Platzrahmen (Achsen a und b wie in `shadow_casters.py`). Quellen, Lizenzen, Prüfergebnisse und die Liste dessen, was fehlt oder unsicher ist, stehen in `locations/boni/geo/README.md`; die Datei wird mit erzeugt.

```sh
python3 tools/ort/geodaten.py abrufen tools/ort/boni.json   # Rohdaten neu laden (Netz), nach locations/boni/geo/roh/
python3 tools/ort/geodaten.py bauen   tools/ort/boni.json   # Ebenen, Rahmen, Prüfung und Bericht aus den Rohdaten
python3 tools/ort/geodaten.py pruefen tools/ort/boni.json   # Neubau im Speicher, Vergleich mit den Dateien
python3 serve.py                                            # Ansicht: http://localhost:8000/tools/ort/ansicht.html
```

- Die Rohdaten sind eingecheckt (gepackt, 180 KB), damit `bauen` ohne Netz dasselbe Ergebnis liefert. `abrufen` holt einen neuen Stand; danach ändern sich die Ebenen.
- Der Ausschnitt ist ein Quadrat um die Platzmitte (`geodaten.halbe_seite_m` in `tools/ort/boni.json`, derzeit 200 m). Für Nachbarblöcke den Wert vergrößern.
- Die Ansicht legt die Ebenen auf Wunsch über das Luftbild oder die Liegenschaftskarte des LGLN und rechnet den Zeiger in Platzmeter um. Bilder: `docs/ort/boni_geodaten_ansicht.jpg`, `docs/ort/boni_geodaten_luftbild.jpg` (Luftbild © GeoBasis-DE / LGLN, CC BY 4.0).
- Das Spiel liest diese Daten noch nicht. Sie sind die Grundlage für die Welt um den Platz.

## Weltansicht (`welt.html`)

Der Boni als begehbare 3D-Ansicht aus den Vektor-Geodaten, im selben 3D-Unterbau wie das Intro (CesiumJS):

```sh
python3 serve.py      # dann http://localhost:8000/welt.html   (?sicht=oben|schraeg|spiel|platz)
```

- **Boden:** das amtliche Luftbild DOP20, live aus dem WMS des LGLN (3 km um den Platz), auf dem Ellipsoid.
- **Gebäude:** die ALKIS-Grundrisse als Volumen. Die Höhe kommt aus `hoehe_m` (OSM-Höhe oder Schätzung aus Geschossen); Grundrisse ohne Angabe stehen heller und 10 m hoch, Durchfahrten und Arkaden 4 m.
- **Flächen und Wege:** ALKIS-Nutzung halb durchsichtig über dem Luftbild, OSM-Wege als Linien, Zäune und Mauern als 1,4 m hohe Wände.
- **Bäume:** an ihrer OSM-Position, als Kegel mit angenommener Größe (9 m hoch, 3 m Kronenradius). Die Größe steht nicht in den Daten.
- **Bolzplatz:** Zaunlinie, Ecken A–D und die Achsen a (gelb) und b (blau).
- **Kamera:** frei drehen, zoomen, kippen; Knöpfe für Schrägblick, Draufsicht, Platz und die Spielkamera (Richtung 118,2°, 60° aus der Senkrechten).
- **Zeiger und Klick:** Position in UTM und Platzmetern, Eigenschaften des angeklickten Objekts.
- **Google-3D-Kacheln:** zuschaltbar, wenn auf dem Gerät der Cesium-Token des Vereins gespeichert ist (wie im Intro). Dann stehen die Grundrisse halb durchsichtig auf der gemessenen Bodenhöhe der Kacheln. Dieser Teil ist ohne Token geschrieben und noch nicht ausprobiert.
- **Gelände:** keins. Ohne die Google-Kacheln ist die Welt eben.

Bilder: `docs/ort/boni_welt_schraeg.jpg`, `boni_welt_platz.jpg`, `boni_welt_spielkamera.jpg` (Luftbild © GeoBasis-DE / LGLN, CC BY 4.0). Die Koordinaten rechnet `src/welt/utm.js` um; ein Test hält sie mit `tools/ort/utm.py` gleich.

## Bäume, Schatten und Losfahren (`src/welt/baeume.js`, `src/welt/spieler.js`)

In `welt.html` steht auf jedem in OSM kartierten Baumstandort ein Baum aus Stamm und Krone mit Bodenschatten; mit „Losfahren“ steuert man den Spieler aus der Art-Bibliothek hindurch (Pfeiltasten oder WASD, oder auf den Boden tippen; die Kamera folgt im Blickwinkel des Spiels).

- **Standort:** die Punkte aus `locations/boni/geo/baeume.geojson`, unverändert.
- **Abgeleitete Bäume:** OSM kennt am Platz nur einen Teil der Bäume (11 von grob 36 Kronen im vermessenen Bereich). Jeder Kronengipfel der Höhenkarte ab 7 m, der keinen kartierten Baum im Umkreis von 5 m hat und nicht über dem Bolzplatz liegt, wird deshalb ein weiterer Baum (`standort: 'abgeleitet'`, Kennung `dom/<a>_<b>`, derzeit 32). Sein Stamm steht am Gipfel der Krone, also nur ungefähr richtig. Außerhalb der Höhenkarte (46 m um den Platz) gibt es weiter nur die kartierten Bäume.
- **Fotografierte Bäume:** Unter jeder gezeichneten Krone ersetzt der Pixel-Boden das Foto durch den Bodenton, der direkt außerhalb der Krone liegt, damit kein Baum unter dem Baum liegt (`pixelboden.js`). Außerhalb des Pixel-Bodens und in den Google-3D-Kacheln bleiben die echten Bäume sichtbar.
- **Größe:** wo die Kronenhöhenkarte des amtlichen Oberflächenmodells reicht (`assets/intro/boni_schatten_hoehen.png`, ±46 m um den Platz), die dort gemessene Kronenhöhe; sonst 9 bis 16 m, festgelegt über die OSM-Kennung des Baums. Kronenradius 0,32 × Höhe (2 bis 6,5 m), Stammradius 0,035 × Höhe.
- **Art:** OSM kennt hier nur „Laubbaum“. Solange das so ist, wird jedem Baum über seine Kennung eine der Baumarten der Art-Bibliothek zugeteilt (derzeit Platane und Linde) und er wird gespiegelt oder nicht. Gleiche Daten ergeben immer denselben Hain.
- **Stamm und Krone:** aus einem Sprite, geteilt an der Zeile, in der der Umriss breiter als der Stamm wird. Ohne freigegebenes Baum-Sprite stehen dort ein schlichter Stamm und eine Kugel in derselben Größe.
- **Licht:** eine Sonne für alles (`LICHT`: aus 73°, 45° hoch), so gewählt, dass das Licht in der Spielkamera von links oben kommt wie in den Sprites.
- **Schatten und Luftbild:** Im Luftbild sind die Schlagschatten der echten Bäume schon enthalten. Solange das Luftbild der Boden ist, zeichnet das System deshalb nur einen Kontaktschatten unter der Krone. Den vollen Schlagschatten nach `LICHT` gibt es, wenn der Boden gezeichnet ist (Luftbild aus).
- **Kollision:** Kreis aus Stammradius plus 0,35 m Wurzelanlauf; der Spieler gleitet daran entlang.
- **Tiefe und Verdeckung:** Die 3D-Ansicht sortiert Stamm, Krone und Spieler nach ihrer Lage. Steht der Spieler aus Sicht der Kamera hinter einer Krone, wird nur diese Krone durchscheinend; der Stamm bleibt.
- **Noch nicht:** Häuser und Zäune halten den Spieler nicht auf. Art, Kronenform und Stammumfang sind keine Messwerte. Der Sonnenstand des Luftbilds ist nicht ausgewertet.

Bilder: `docs/art/set/welt-fahren.jpg`, `docs/art/set/welt-hinter-baum.jpg`.

## Pixel-Boden: vom Luftbild zur Pixelart (`src/welt/pixelboden.js`)

Rund um den Bolzplatz wird das Luftbild selbst zu Pixelart; das Viertel außen bleibt das unveränderte Foto. Schalter „Pixel-Boden um den Platz“ in `welt.html`.

- **Quelle:** dasselbe DOP20, einmal für 260 × 260 m um die Platzmitte geholt und mit seiner eigenen Georeferenz wieder auf den Boden gelegt. Nichts wird verschoben oder verzerrt.
- **Pixelraster:** fest in der Welt, 0,25 m je Pixel, ohne Glättung dargestellt. Es wandert nicht mit der Kamera.
- **Kantenvereinfachung:** leichte Glättung vor der Farbreduktion, damit Kleinteiliges (Äste, Rauschen) zu Flächen wird.
- **Palette und Dithering:** die warme Palette des Art-Standards (17 Farben) mit geordnetem 4×4-Raster zwischen benachbarten Tönen.
- **Umrisse:** dunkle Linie nur entlang echter, kartierter Kanten: Zaun des Bolzplatzes, Umriss des Spielplatzes (OSM), Wegeflächen (ALKIS), und nur dort, wo der Stil schon überwiegt.
- **Platzboden:** innerhalb des Zauns nur Asphalttöne; Hell und Dunkel des Fotos bleiben, Farbrauschen nicht. Darauf die echten Markierungen, wie sie für das Platzmodell des Intros aus den Vereinsfotos rekonstruiert wurden (weißer Rahmen 0,5 m innerhalb des Zauns, Mittellinie, Mittelkreis 3 m, Bögen 6 m vor den Toren).
- **Maske:** volle Pixelart bis 6 m um den Zaun, dann weich abnehmend bis 26 m, auf der Spielplatzfläche bis 62 m. Der Übergang ist selbst gerastert (2×2-Pixel-Punkte lösen sich ins Foto auf), es gibt keine gerade Kante und kein Rechteck.
- **Grenzen:** Das Luftbild ist eine Winteraufnahme; Grün entsteht nicht, wo das Foto keins hat. Mit den Google-3D-Kacheln ist der Pixel-Boden nicht zu sehen (die Kacheln ersetzen den Boden). Häuser sind weiter schlichte Volumen, Straßen und Autos außerhalb der Maske unverändert Foto.

Bilder: `docs/ort/boni_hybrid_platz.jpg`, `docs/ort/boni_hybrid_viertel.png` (Luftbild © GeoBasis-DE / LGLN, CC BY 4.0).

## Das Viertel befahren und ein Spiel starten (`src/welt/hindernisse.js`)

`welt.html` → „Losfahren“: Der Spieler startet auf dem Bolzplatz und fährt durch das echte Viertel (Pfeiltasten oder WASD, am Handy auf den Boden tippen). Auf dem Platz erscheint „Spiel starten“: mit gespeichertem Cesium-Token das Spiel auf dem echten Platz in 3D, dort wo das Intro endet (`intro.html?quick`), sonst das Spiel auf dem schlichten Testplatz (`test.html`), jeweils 3 gegen 3.

- **Tempo:** 5,5 m/s, alle Maße in echten Metern.
- **Hauswände:** jeder ALKIS-Grundriss samt Innenhöfen. Durchfahrten und Arkaden (ALKIS „Bauteil“) bleiben offen und sind ab 3,2 m Höhe gezeichnet, darunter fährt man durch.
- **Mauern, Zäune, Hecken:** die in OSM kartierten Linien. An jedem kartierten Tor bleibt eine 3 m breite Öffnung.
- **Zaun des Bolzplatzes:** zu sehen ist das Platzmodell des Intros (`assets/intro/boni_platz.glb`: Doppelstabzaun, Fußballtore in den Stirnseiten, rote Streethockey-Tore), auf demselben Zaunrechteck wie im Intro. Aufgehalten wird man an den vier Seiten zwischen den Ecken. **Die Eingänge sind angenommen** (Mitte der beiden langen Seiten, je 3 m; die Stirnseiten tragen die Tore); wo sie wirklich liegen, steht weder in einem Datensatz noch im Modell (`PLATZ_EINGAENGE`). Dort fährt man durch den gezeichneten Zaun.
- **Bäume:** wie zuvor, Stamm mit Wurzelanlauf.
- **Tiefe:** Häuser, Bäume und Spieler verdecken sich nach ihrer Lage. Häuser und Kronen, die aus Sicht der Spielkamera vor dem Spieler stehen, werden durchscheinend, solange er dahinter ist.
- **Ausschnitt:** alles im Datensatz (400 × 400 m): Platz, Park und die Blöcke ringsum. Außerhalb gibt es weder Wände noch Grenze.
- **Noch nicht:** Der Rückweg aus dem Hockeyspiel in die Welt, Türen und Hauseingänge, parkende Autos, andere Figuren. Die Zäune um den Sandspielplatz und die Schale fehlen in den Daten und halten deshalb niemanden auf.

Bild: `docs/ort/boni_viertel_strasse.jpg`.

Bild mit dem Platzmodell des Intros in der Weltansicht: `docs/ort/boni_welt_introplatz.jpg`.

**Eigene Kopie des Luftbilds (`src/welt/luftbild.js`):** Die Welt steht auf `assets/welt/boni_umgebung.jpg` (DOP20 des LGLN, 1,2 × 1,2 km um den Platz, 0,5 m je Pixel; es ist das Luftbild der früheren Intro-Fassung, aus der Git-Historie zurückgeholt; Ausdehnung in `boni_umgebung.json`). Auch der Pixel-Boden wird daraus gerechnet. Der Live-Dienst des LGLN liegt als zuschaltbare Ebene darüber (0,2 m, schärfer) und schaltet sich nach sechs Fehlern selbst ab. Anlass: Am 27.11.2026 antwortete der ganze LGLN-Server zeitweise mit „Dienst nicht verfügbar“, und die Welt stand ohne Boden da. Seitdem hängt sie für den Boden an keinem fremden Dienst mehr; nur CesiumJS kommt weiter vom CDN.

## Eine Szene: Viertel und Spiel ohne Seitenwechsel

Seit Stand 14 läuft das Hockeyspiel in `welt.html` selbst, über derselben Welt (Platzmodell, Pixel-Boden, Bäume, Häuser):

- **Betreten:** Auf dem Platz „Spiel starten“. Die Kamera geht in die feste Spielkamera des Intro-Endes (118,2°, 60° aus der Senkrechten, 20° Bildwinkel, der Platz füllt die Breite). Das Spiel zeichnet seine Figuren wie am Intro-Ende durch diese Kamera auf eine durchsichtige Ebene (`globalThis.BONI_3D.toCss`). Bäume und Häuser zwischen Kamera und Platz werden für die Dauer des Spiels durchscheinend.
- **Verlassen:** „◀ Platz verlassen“ legt das Spiel schlafen (`BONI_3D.pausiert`, eine Zeile in `src/main.js`), blendet es aus und gibt den Spieler im Viertel wieder frei. Beim nächsten Betreten läuft dasselbe Spiel weiter.
- **Intro:** Am Ende von `intro.html` steht unter „Spiel starten“ der Verweis „Viertel erkunden“ (`welt.html?sicht=fahren`). Das ist ein Seitenwechsel: Intro und Welt sind noch zwei getrennte 3D-Szenen.
- **Licht und Wetter (seit Stand 15):** Die Welt benutzt das Umgebungsmodul des Intros unverändert (`src/intro/environment.js`): Live-Wetter von Open-Meteo oder von Hand gewählt, Uhrzeit, Jahreszeit; Farbstimmung der ganzen Ansicht, Regen und Schnee über allem, dasselbe Wetterfeld (⛅ neben der Tafel). Von dort weitergereicht wie im Intro: der Belag für die Spielphysik (`src/game/surface.js`: nass, Laub, Frost, Wind), der Sonnenschatten der Figuren und ihr Baumschatten per Strahl durch die Kronenhöhenkarte (`BONI_3D.shadow`), dazu Richtung und Tiefe der Baumschatten der Welt.
- **Noch nicht aus dem Intro übernommen:** die Lichtflecken unter den Bäumen auf dem Platzboden und am Zaun (das sind Shader auf dem Bodenmodell und den Google-Kacheln des Intros; in der Welt liegt der Pixel-Boden), Laub auf dem Boden, Laternen bei Nacht, herbstlich gefärbte und ausgedünnte Bäume.

Bild: `docs/ort/boni_welt_spiel.jpg`.

Bild bei gewähltem Regen am Herbstabend: `docs/ort/boni_welt_regen.jpg`.

## Anflug in der Welt (`src/welt/anflug.js`)

`welt.html` beginnt seit Stand 16 mit einem Anflug in derselben Szene, in der man danach fährt und spielt: vom ganzen Planeten über Deutschland (Umriss) und Hannover hinab auf den Boni, mit den sechs Sätzen und den Sprachaufnahmen des Intros, Landung in der Spielkamera. Dort stehen Logo, „Losfahren“ und „Spiel starten“. Mit `?sicht=…` oder `?ohneanflug` startet die Welt ohne Anflug; jede Taste oder „Überspringen“ springt zur Landung.

- **Planet:** das Natural-Earth-Bild, das CesiumJS mitbringt. Kein Konto, kein Token.
- **Lücke in der Mitte:** Zwischen rund 100 km und 1 km Höhe gibt es außer der Luftbild-Kopie (1,2 km) kein Bild der Stadt; der Platz erscheint dort als kleines Quadrat auf einfarbigem Grund. Das Intro (`intro.html`) fliegt an dieser Stelle durch die Google-3D-Kacheln und sieht deshalb anders aus.
- **Das Intro bleibt** unverändert als eigene Seite bestehen.

Bilder: `docs/ort/boni_anflug_land.jpg`, `docs/ort/boni_anflug_landung.jpg`.

## Stand 2026-11-28: eine Seite für alles

- **`welt.html` ist die Startseite** (Web-App und Android-App): Anflug → Landung auf dem Platz → Losfahren oder Spiel starten, Platz verlassen und wieder betreten, alles in einer Szene.
- **Normalfall:** SpriteCook-Fassaden für alle Häuser, gezeichneter Boden im Viertel, Straßenmöbel, Bäume, Pixel-Boden am Platz, Wetter. Die schlichten Blöcke gibt es nur noch mit `?haeuser=alt`.
- **Entfernt:** `intro.html` mit `src/intro/main.js` und `src/intro/photoreal.js`, dazu die nur dort benutzten `assets/intro/boni_boden.glb`, `boni_schatten_luftboden.glb` und `tools/intro/record.cjs`. Abschnitte oben über `intro.html` und `photoreal.js` beschreiben diesen früheren Stand.
- **Ohne Netz:** CesiumJS kommt vom CDN (in der Android-App aus der mitgelieferten Kopie). Lädt es nicht, startet nach kurzer Meldung die Hallen-Version.
- **Android-App:** Startadresse und Build-Skript zeigen auf `welt.html` (mit `locations/`); der Token wird mit der App geteilt. Die App ist damit nicht neu gebaut und nicht auf einem Gerät geprüft.

## Eingänge des Bolzplatzes (2026-11-28, vom Verein beschrieben)

Drei Türen, je 2 m breit, in Zaunmodell (`tools/intro/court_glb.py`, `DOORS`) und Kollision (`src/welt/hindernisse.js`, `PLATZ_EINGAENGE`) gleich:
- auf der Längsseite zum Holz-Nilpferd (A–D, b = −9) eine am rechten Ende, vom Nilpferd aus gesehen (a = +10,9);
- auf der gegenüberliegenden Längsseite (B–C, b = +9) je eine an beiden Enden (a = ±10,9).

Die genaue Lage am Ende (Abstand zur Ecke) ist geschätzt. `assets/intro/boni_platz.glb` ist dafür neu erzeugt; außer den Zaunteilen ist es mit dem vorigen Modell gleich (Tore, Netze, Texturen pixelgleich geprüft). Bild: `docs/ort/boni_platz_tueren.jpg`.

## Spiel direkt vom Platz (2026-11-28)

- **„Spiel starten“ auf dem Platz** führt ohne Titelbild und Menüs direkt zum Bully: Borstentiere gegen den Gegner aus der Auswahl am Knopf (gespeichert wie in den Spieleinstellungen), Regeln und Spielzeit aus den Einstellungen. `main.js` ruft dafür `BONI_3D.start(app)` statt den Titel zu zeigen.
- **„Platz verlassen“** lässt das Match stehen (Uhr steht); beim nächsten Betreten geht es weiter.
- **Schlusspfiff** oder **„Spiel beenden“** im Pausenmenü (dort statt „Zum Menü“) bringt dich zurück ins Viertel; das nächste Betreten startet ein neues Match.
- **Figur im Viertel:** der 32er-Chibi aus der Art-Bibliothek (`character.skater.stride`, Bühnenmaß). Ein Versuch, stattdessen Bonny aus dem Figurenrenderer des Spiels zu nehmen, ist beim Zusammenführen zugunsten des Chibi verworfen; `spieler.js` kann weiterhin ein eigenes Standbild (`stehenRechts`, `stehenLinks`) und einen Rand unter den Füßen (`unten`) verarbeiten.

## Bedienfeld einklappbar (2026-11-28)

Der Knopf ☰ klappt das Bedienfeld der Weltansicht auf seinen Knopf zusammen; die Ebenenliste klappt für sich ein und ist anfangs zu. Beides merkt sich das Gerät (`boni.tafel`, `boni.ebenen`). Auf kleinen Bildschirmen (kürzere Seite bis 640 Pixel) startet das Bedienfeld eingeklappt. Die Hauptadresse ohne Dateinamen leitet auf `welt.html` weiter; `index.html` beim Namen ist die Halle.

## Schatten an den Häusern und Himmel (2026-11-28)

- **Fassaden:** Schatten der eigenen Bauteile sind in die Fassadenbilder gemalt; die Häuser werfen bei Sonne Schlagschatten auf Straße und Nachbarn. Einzelheiten, Schalter und Kosten: `docs/art/HAEUSER.md`, Abschnitt „Schatten“.
- **Himmel:** Nach der Landung steht die Atmosphäre von CesiumJS über dem Viertel, beleuchtet von der Sonne der Uhr: blau am Mittag, warm am Abend, dunkel in der Nacht, dann mit Sternen. Unter Wolken, Regen, Schnee und Nebel ist sie grauer und dunkler. Vorher war der Himmel aus Straßenhöhe schwarz mit Sternen. Mit den Google-Kacheln und ihrem Dunst bleibt der Himmel die Dunstfarbe; im Anflug aus dem All gilt der Himmel des Anflugs.
- **Nicht geprüft:** Google-Kacheln zusammen mit dem neuen Himmel, Handy und Tablet.

## Baumschatten (2026-11-28)

Bei Sonne werfen die Bäume ihren eigenen Umriss als Schlagschatten auf Boden, Zäune und Häuser. Die Schatten wandern mit der Sonne.

- **Wie:** `schattenwerfer()` in `src/welt/baeume.js` stellt je Baum zwei unsichtbare Flächen mit seinem Sprite auf: den Stamm aufrecht zur Sonne gedreht, die Krone quer zu den Sonnenstrahlen. So ist der Schatten der Krone bei jedem Sonnenstand so lang wie der einer runden Krone. Die Flächen zeichnen sich nur in die Schattenkarte; in der Ansicht sieht man sie nicht. Ein Zeichenobjekt je Baumart.
- **Wo nicht:** Auf dem Luftbild als Boden bleibt es beim Kontaktschatten, dort sind die echten Schatten schon im Bild.
- **Schalter:** die Ebene „Schlagschatten der Häuser“ (sie gilt für beide), `?baumschatten=0` nur für die Bäume.
- **Kosten:** auf einem Apple M4 nicht messbar (rund 120 Bäume, zwei Flächen je Baum).
- **Grenzen:** Die Schattenkarte ist gröber als die Blätter: Man sieht die Form der Krone, nicht die Lücken im Laub.

## Schatten auf dem Bolzplatz (2026-11-28)

Im ersten Intro hatte der Platz eigene Schattenregeln: Ein eigenes Bodenmodell rechnete Baum- und Hausschatten aus der Kronenhöhenkarte, Zaunpfosten und Torrahmen warfen Schatten über die Schattenkarte, das Maschengitter nicht. Mit dem alten Intro ist das Bodenmodell entfallen; in der Weltansicht ist der Platzboden der Pixel-Boden. Geprüft am 2026-11-28: Der Bodenshader aus `environment.js` hing an nichts mehr, Zaunschatten waren nicht zu sehen (die Schattenkarte reichte 5 km weit und war dafür zu grob), und der Boden zeigte die Schatten aus dem Luftbild.

Jetzt gilt auf dem Platz dieselbe Regel wie im Viertel:

- **Bäume und Häuser** werfen ihre Schlagschatten auch auf den Platz. Die runden Ersatzschatten am Platz sind weg.
- **Zaun und Tore:** Pfosten und Torrahmen werfen immer Schatten. Maschengitter und Netze werfen ihre, wo die Schattenkarte fein genug ist (im Spiel und nah am Platz), siehe „Das Spiel auf dem Boni“.
- **Reichweite der Schattenkarte:** das Vierfache der Kamerahöhe, zwischen 120 m und 1500 m. Nah am Boden (Spiel, Fahrt) werden die Schatten damit scharf genug für einen Zaunpfosten.
- **Luftbild auf dem Platz:** Die Schatten, die die echten Bäume beim Fotografieren warfen, lägen sonst für immer unter den wandernden. Auf dem Asphalt bleibt deshalb nur gut ein Drittel des Fotokontrasts (`PLATZ_FOTO` in `pixelboden.js`), als Abnutzung.
- **Figuren:** unverändert. Ob eine Figur in der Sonne steht, kommt weiter aus der Kronenhöhenkarte (`BONI_3D.shadow.lit`). Die gezeichneten Bäume stehen an denselben Kronen, es passt deshalb ungefähr, aber nicht pixelgenau.
- **Nicht mehr da:** die Lichtflecken unter dem Laub aus dem ersten Intro. Der Bodenshader dafür liegt weiter in `environment.js`, ist in der Welt aber nicht angeschlossen.

## Bäume und Sprites stehen richtig (2026-11-28)

- **Kein Baum wächst in ein Haus** (`haltAbstand` in `baeume.js`). Das Bild eines Baums dreht sich zur Kamera, seine Krone reicht also in jede Richtung die halbe Bildbreite weit: Das muss zwischen Stamm und nächste Wand passen. Ein zu breiter Baum wird kleiner gezeichnet (bis 4 m). Passt auch der kleinste nicht, wird ein aus der Kronenkarte abgeleiteter Baum (sein Stamm ist ohnehin geschätzt) bis zu 4 m von der Wand weggerückt; ein kartierter fällt weg. Am Boni: von 114 Bäumen stehen 106, davon 23 kleiner und 14 gerückt (höchstens 3,8 m); 8 fallen weg.
- **Nichts aus der Art-Bibliothek steht auf der Fahrbahn** (`vomFahrdamm` in `bibliothek.js`). Fahrbahn ist die ALKIS-Nutzung „Straßenverkehr“ ohne nähere Bezeichnung, wie beim gezeichneten Boden. Ein kartierter Punkt auf der Fahrbahn rückt 0,7 m hinter den nächsten Bordstein, sofern dort weder Fahrbahn noch Haus ist. Betroffen: 49 von 56 Laternen (in der List hängen viele an Seilen über der Straßenmitte; unser Sprite ist ein Mast), 18 von 46 Fahrradbügeln, 11 von 26 Mülleimern. Weiteste Verschiebung 6,7 m, keiner fällt weg.
- **Bäume auf der Fahrbahn** bleiben, wo sie kartiert sind: Straßenbäume stehen dort wirklich im Parkstreifen.

## Das Spiel auf dem Boni: bewegtes Bild (2026-11-28)

Dieselben Regeln gelten überall. Im Spiel wird mehr dafür ausgegeben, weil die Spielkamera nur den Platz und sein Umfeld sieht.

| Was | Überall | Im Spiel |
|---|---|---|
| Kronen wiegen sich im Wind, ihre Schlagschatten mit | auf jedem Bild, das ohnehin gezeichnet wird | die 3D-Szene wird eigens 20-mal je Sekunde gezeichnet |
| Schattenkarte | 2048, harte Kanten, Reichweite das Vierfache der Kamerahöhe | 4096 (Handy 2048), weiche Kanten, nur Platz und Umfeld (Abstand der Kamera plus 35 m) |
| Maschengitter und Netze | werfen Schatten, wo die Reichweite unter 220 m liegt | werfen Schatten |
| Lichtflecken im Laub | keine (die Schattenkarte wäre zu grob) | Lücken in den Kronenschatten, die langsam kommen und gehen; mehr davon, wenn das Laub fällt |
| Fassaden-Relief | nach Ebene | wird nicht gezeichnet (aus der Spielkamera nicht zu erkennen) |

- **Wiegen:** `wiegeWinkel()` in `baeume.js`: ein Winkel um den Stammfuß, je Baum eigener Takt und eigene Phase, stärker bei Wind (Wind aus dem Wettermodul). Das Kronenbild dreht sich um den Stammfuß; der Schattenwerfer rechnet im Shader dieselbe Bewegung.
- **Gitter:** Die echten Drähte sind zu dünn, um aus der Spielkamera einen Schatten zu zeigen. Im Schattendurchgang wirft das Platzmodell deshalb ein kräftigeres Muster gleicher Art: Rauten für den Zaun (32 cm), Quadrate für die Netze (16 cm). Auf dem Handy sind die Drähte breiter, weil die Schattenkarte dort gröber ist.
- **Takt:** Kostet ein 3D-Bild mehr als 18 ms, wird die Szene nur noch 10-mal je Sekunde gezeichnet, über 40 ms 5-mal. Das Spiel selbst läuft davon unabhängig.
- **Gemessen** auf einem Apple M4: 20 Bilder je Sekunde für die 3D-Szene, 3 ms Rechenzeit je Bild. Auf Handy und Tablet nicht gemessen.

## Fallendes Laub und die belebte Welt (2026-11-28)

- **Laub:** Im Herbst lösen sich Blätter in den Kronen der Bäume, die gerade Laub tragen (`laubfall()`: wenig beim Färben, stetig in voller Farbe, am meisten beim Kahlwerden), sinken, flattern, treiben mit dem Wind und bleiben kurz liegen. 80 Blatt-Sprites rund um den Ort, auf den man schaut (Platzmitte im Spiel, die Figur beim Fahren); ein knappes Drittel weht von der Windseite herein, damit auch über dem offenen Platz Laub fällt. Die Blätter sind in Code gezeichnet (4 × 4 Pixel, fünf Herbstfarben), 40 cm groß: größer als echt, wie alles auf der Bühne.
- **Takt der belebten Welt:** Im Spiel 20 Bilder je Sekunde (langsamer, wo das zu viel kostet), beim Fahren durchs Viertel 10, in den Übersichten keiner. So wiegen sich die Kronen und fällt das Laub auch, wenn die Figur steht. In einem verdeckten Fenster ruht der Takt.

## Sprites in Metern: die Höhe war abgeschnitten (behoben 2026-11-28)

CesiumJS führt die Höhe einer Bildtafel als ganze Zahl, auch wenn sie in Metern zählt. Eine Bank von 0,9 m Höhe bekam die Höhe 0 und wurde gar nicht gezeichnet, ebenso Fahrradbügel (0,85 m) und Picknicktisch (0,8 m); die Spielerfigur (1,44 m) stand 1 m hoch, die Laterne (4,5 m) 4 m. Die Breite war nicht betroffen, die Sprites waren also zusätzlich verzerrt. Jetzt gibt `tafelmass()` in `src/welt/bild.js` die Größe in ganzen Zentimetern an, und der Maßstab der Tafel macht daraus Meter. Gilt für die Art-Bibliothek, die Bäume, die Spielerfigur und das Laub.

Dabei wurden Schläger und Puck sichtbar, die seit der Art-Fabrik (Phase 3) als Probe auf der Platzmitte lagen. Ihre Platzierung ist aus dem Manifest genommen; die Assets bleiben.

## Zuschauer und Tiere (2026-11-28, freigegeben)

Fünf animierte Figuren: jubelndes Kind, Elternteil mit Kaffeebecher, Oma auf der Bank, Taube, Hund. Aufstellung, Aufträge und Auswahl: `docs/art/prompts/figuren.md`. Regel des Besitzers: Keine Figur kommt zweimal vor; jede trägt eigene Farben (dort beschrieben). Die Art-Bibliothek kann dafür jetzt Listen von Platzpunkten, jede n-te Stelle einer Ebene, einen eigenen Takt je Figur und versetztes, gespiegeltes Abspielen (`src/welt/bibliothek.js`).

## Mehr Gestalten am Zaun (2026-11-28, freigegeben)

Sechs weitere animierte Figuren: Kind mit Zöpfen, Kind mit Helm, Elternteil mit Kinderwagen, Opa, Jugendliche mit Kopfhörern, Dackel. Aufträge, Auswahl und Farbteile: `docs/art/prompts/figuren.md`.

## Szenen (2026-11-28)

Wer im Viertel steht und wie die Menge auf das Spiel antwortet, steht nicht mehr im Code und nicht mehr im Manifest, sondern in Szenen: kleinen Datendateien unter `locations/boni/szenen/`. Drei gibt es: leerer Platz, Alltag, Volksfest (Standard). Umschalten in der Tafel, mit `?szene=name` oder aus Code mit `window.welt.szene.setze(name)`; dabei werden nur die Figuren neu aufgestellt. Bei einem Tor der Borstentiere jubelt die Menge: schnellere Bewegung, Hüpfen. Alles Weitere, auch wie man eine neue Szene schreibt: `docs/SZENEN.md`.

## Inszenierung: Kamera, Schatten, Licht (2026-11-29, Stand 55)

Das Viertel war voll, aber die Kamera zeigte das Beste davon nicht: Beim Fahren sah man aus 12 m Höhe vor allem Autodächer. Dieser Abschnitt ändert, wie man die Welt sieht, nicht was in ihr steht.

### Fahrkamera (`src/welt/spieler.js`, `FAHRT`)

- **Im Viertel** steht die Kamera 11 m hinter der Figur und schaut 18° unter den Horizont (rund 4,4 m hoch). Vorher: 22 m, 30°.
- **Auf dem Platz** steht sie 15 m entfernt und schaut 22° hinab (rund 6,6 m hoch). Zuerst waren es 22 m; das sah fast aus wie die alte Kamera, und weil die Welt auf dem Platz beginnt, wirkte es, als hätte sich nichts geändert (Rückmeldung des Besitzers, Stand 50).
- **Beim Start der Fahrsicht** steht die Kamera sofort im Abstand des Ortes, ohne erst heran- und wieder hinauszugleiten.
- **Zoom auf einer Schiene** (`FAHRT`, `schiene()`; Wunsch des Besitzers, Stand 54): Mausrad, zwei Finger oder der rechte Stick fahren die Kamera auf einer einzigen Bahn.
  - Von 6,5 m bis 2,2 km. Je weiter weg, desto steiler der Blick: bei 400 m das ganze Viertel (58°), bei 1,2 km der Stadtteil (68°), am Ende 76°.
  - Bei 2,2 km ist Schluss: Weiter draußen füllt das eigene Luftbild (rund 3,3 km im Quadrat) das Bild nicht mehr, und um es herum ist der Globus leer.
  - Am nahen Ende geht die Bahn weiter ins **Hochschauen** (nur mit dem Stick): Die Kamera bleibt bei 6,5 m, sinkt auf 1,3 m über dem Boden und schaut bis 30° über den Horizont, zu Fassaden, Kronen und Himmel. Ganz oben ist die Figur nicht mehr im Bild.
  - Aus mehr als 70 m Entfernung zeigt eine orange Marke, wo die Figur steht.
  - Der Abstand wird getrennt für Viertel und Platz gemerkt (`localStorage`, `boni.zoom`), aber höchstens 30 m: Der nächste Besuch beginnt bei der Figur, nicht über der Stadt.
- **Die Kamera dreht mit** (Entscheidung des Besitzers am 2026-11-28: „das wird geiler und mehr wie ein echtes Spiel“; `DREHEN`, `blickBei()`):
  - Sie beginnt auf der Richtung der Spielkamera (118,2°), dasselbe Bild wie nach einem Spiel.
  - Tasten und Tippen meinen den Bildschirm: oben fährt ins Bild hinein, rechts nach rechts, wohin die Kamera auch gedreht ist.
  - Jeder seitliche Anteil der Fahrt dreht die Kamera in diese Richtung (66° je Sekunde bei voller Seitwärtsfahrt). So schwenkt sie hinter die Figur, und „oben und etwas rechts“ steuert durch eine Kurve.
  - Fährt die Figur genau auf die Kamera zu, dreht sich nichts; die Kamera tritt zurück und schaut ein Stück voraus (`VORAUS`).
  - Ziehen mit Maus oder Finger dreht die Kamera von Hand; sie bleibt dort.
  - **Eine gehaltene Richtung behält ihre Bedeutung am Boden** (`eingabeBezug()`, Stand 55): „Rechts“ ist das Rechts des Bildes in dem Moment, in dem man es drückt. Die Kamera schwenkt hinter die Fahrt und kommt dort zur Ruhe. Vorher galt „rechts“ immer für das gerade gedrehte Bild; die Kamera kreiste dann endlos und die Figur fuhr im Kreis (gemeldet vom Besitzer: „die Kamera rotiert die ganze Zeit herum“). Eine deutlich neue Richtung (mehr als 24°) oder Drehen von Hand nimmt das Bild, wie es dann ist; so lenkt der rechte Stick die Fahrt.
- **Die Figur zeigt, wohin sie fährt** (`SICHT`): von hinten, wenn sie ins Bild hineinfährt, von vorn, wenn sie herausfährt, sonst von der Seite. Die Bilder von hinten und vorn (`character.skater.stride-hinten`, `-vorn`) sind aus der gewählten Figur abgeleitet (`docs/art/prompts/niedlich.md`) und vom Besitzer am 2026-11-28 freigegeben (Stand 52).
- **Grenzen:** Passanten gibt es nur von der Seite. Beim Spielstart springt das Bild von der gedrehten Fahrsicht auf die feste Spielkamera.

### Fenster in den Bäumen (`src/welt/baeume.js`, `fenster()`)

Ein Baum zwischen Kamera und Figur wurde bisher als Ganzes durchscheinend und lag wie ein Schleier über dem Bild. Jetzt wird er, solange er die Figur verdecken könnte, als eigene Fläche gezeichnet: genau dort, wo sein Sprite steht, aber mit einem runden Fenster um die Figur. Jeder Pixel, der vor der Figur und im Kreis liegt, entfällt; der Rand besteht aus losen Sprite-Pixeln. Das gilt für Krone und Stamm.

- Welche Bäume das betrifft, entscheidet `vorDerFigur()` großzügig: Außerhalb des Fensters sieht die Fläche aus wie das Sprite.
- **Grenze:** Autos, Zuschauer und Zaun bekommen kein Fenster. Häuser vor der Figur werden wie bisher durchscheinend.
- Im Spiel gibt es kein Fenster; dort sind die Kronen über dem Feld fast unsichtbar (Deckung 0,1 statt 0,3).

### Schatten für alles, was ein Sprite ist (`src/welt/figurenschatten.js`)

Sprites sind Bilder, die sich zur Kamera drehen, und warfen keinen Schatten. Figuren schienen zu schweben.

- **Schlagschatten:** Der Umriss des Sprites als Fläche, die nur die Schattenkarte sieht, aufrecht und quer zum Licht gestellt (wie bei den Bäumen). Für Spielfigur, Zuschauer, Passanten, Bänke, Laternen, Mülleimer, Buden.
- **Bodenfleck:** ein weicher dunkler Fleck unter den Füßen jeder Figur, auch an grauen Tagen und nachts (dann schwächer).
- Der Sonnenstand ist eine Zahl im Shader: Eine neue Sonne baut nichts neu. Bewegte Figuren verschieben ihre beiden Flächen ebenfalls über eine Zahl.
- **Grenzen:** Der Schatten zeigt immer das erste Bild der Animation. Tauben haben keinen (sie fliegen auf, der Schatten bliebe liegen). Beim Jubelhüpfen bleibt der Schatten am Boden.
- Abschaltbar mit `?figurenschatten=0`.

### Licht (`src/intro/environment.js`, `src/welt/wolken.js`)

- **Abend:** Eine tiefe Sonne wirft jetzt noch Schatten (vorher verschwanden sie unter etwa 10° Sonnenhöhe) und färbt das Bild deutlich warm. Unter geschlossener Wolkendecke bleibt das Abendrot aus.
- **Nacht:** Unter den nächsten acht Laternen liegt ein Lichtkegel. Dort behält die Welt ihre eigenen Farben, gewärmt, in fünf Stufen mit Korn; alles andere bleibt im Blau der Nacht. Die Kegel sind Ellipsen auf dem Schirm, je Bild aus den Laternenorten berechnet (`umwelt.lichter()`), und werden in der Farbstimmung gezeichnet.
  - **Grenze:** Ein Kegel kennt keine Tiefe. Er hellt auch auf, was auf dem Schirm in ihm liegt, aber weiter hinten steht.
- **Mond:** Der Mond von CesiumJS stand tagsüber als dunkler Punkt im blauen Himmel. Er erscheint jetzt wie die Sterne erst nachts (Stand 59).
- **Wolken:** Pixelbilder, im Code gezeichnet (vier Formen), 1,7 bis 5,2 km weit draußen, 200 bis 640 m hoch. Anzahl nach Wetter (Sonne 5, wechselhaft 10, bedeckt 15, Nebel keine), Stellung nach dem Tag. Abschaltbar mit `?wolken=0`.

### Autos und Schnee

- **Dächer** (`autos.js`, `zeichneAtlas`): Naht um das Dachfeld, Schiebedach am Kleinwagen, Reling am Kombi, Rippen am Lieferwagen, Falz auf der Haube, Streifen im Glas. Alles im Code gezeichnet, keine neuen Assets.
- **Vorgärten** (`boden.js`, Regel `vorgarten` in `assets/welt/boden/boden.json`): Auf Wohngrundstücken liegt entlang von Gehweg und Straße ein 3,2 m tiefer Rasenstreifen mit dunklerem Saum, wo vorher Hofbelag bis an den Gehweg reichte. Wo ein Haus direkt am Gehweg steht, steht es einfach darauf. Der Saum ist flach gemalt, keine Hecke mit Höhe.
- **Schnee** lag als regelmäßiges Punktraster über Straße und Autos. Auf dem Boden sind es jetzt lose Flecken ohne Raster (`bodenzier.js`), auf den Autos eine geschlossene Decke mit wenigen bläulichen Dellen.

### Spiel

- **Trikots:** Sehen sich zwei Trikots ähnlich (Grün gegen Grün: Borstentiere gegen Vipers), trägt eine Seite ihr Auswärtstrikot (`kitClash()` in `src/config.js`). Die Borstentiere spielen dann in Creme.
- **Bildausschnitt:** Der Platz füllt 84 statt 78 Prozent der Breite; die Figuren sind entsprechend größer.

### Gemessen und nicht geprüft

- Gemessen (Apple M4, 1280 × 800, Fenster mit 30 Bildern je Sekunde): beim Fahren rund 4 ms Rechenzeit je Bild, im Spiel rund 3 ms, vor und nach diesem Abschnitt gleich.
- **Nicht geprüft:** Handy und Tablet, auch nicht der Zwei-Finger-Zoom. Wolken habe ich nur als Form im Test gesehen, nicht am Himmel im Bild. Echte Google-3D-Kacheln mit der neuen Kamera.
- **Nicht gebaut:** Fahrbahnmarkierungen (die Straßen am Boni haben in Wirklichkeit keine Mittellinie), Hecken mit Höhe, eine Kamera, die im Spiel dem Geschehen folgt, und der Bildvergleich an festen Kameras (Roadmap 0.4). Der Browser-Test prüft stattdessen, dass Kamera, Schatten und Nachtlicht da sind.

## Controller in der Welt (2026-11-28, Stand 53)

Die Welt lässt sich jederzeit mit einem Gamepad bedienen, gedacht für den 8BitDo SN30 Pro des Vereins, per Kabel oder Bluetooth (`src/welt/steuerpult.js`). Im Spiel selbst las das Spiel den Controller schon; die Welt davor nicht. Die Belegungen sind die des Spiels (`src/input/pads.js`), ein Knopf heißt also überall dasselbe.

| Wo | Controller |
|---|---|
| Anflug | jeder Knopf überspringt |
| Titel | links und rechts wählen zwischen „Losfahren“ und „Spiel starten“, A bestätigt |
| Viertel | linker Stick oder Steuerkreuz fährt (der Stick auch langsam: je weiter gedrückt, desto schneller); rechter Stick links und rechts dreht die Kamera (115° je Sekunde); hoch holt sie heran und schaut am nahen Ende nach oben, runter schiebt sie weg bis über den Stadtteil |
| Viertel, Schultertasten (Stand 59) | **R** sprintet (1,6-fach, wie R im Spiel; auf der Tastatur die Umschalttaste). **L** schwenkt die Kamera zurück hinter die Figur, in die Richtung, in die sie zuletzt fuhr. **ZL** gehalten zeigt den Überblick aus 320 m und kehrt beim Loslassen zurück, ohne den gewählten Abstand zu ändern. **ZR** gehalten lässt den rechten Stick frei hoch (bis 50°) und runter (bis 25°) schauen statt zu zoomen; beim Loslassen kehrt der Blick zurück. |
| Auf dem Platz | A startet das Spiel |
| Im Spiel | wie bisher das Spiel selbst; neu: SELECT verlässt den Platz |

- **Welcher Knopf A ist:** auf Controllern mit Nintendo-Beschriftung (8BitDo, Switch) der rechte, sonst der untere, wie im Spiel.
- **Modi des SN30 Pro:** Switch (START + Y), macOS (START + A) und X-input (START + X) meldet der Browser als Standard-Gamepad. Im D-input-Modus (START + B) kommt das Steuerkreuz als eine Achse und die Knöpfe haben andere Nummern; beides ist berücksichtigt.
- **Mehrere Controller:** Gehört wird, wer gerade etwas tut.
- **Android-App:** Dort reicht die App die Controller selbst herein (`src/native/pads.js`); die Welt lädt das jetzt gleich mit.
- **Geprüft** ist das mit einem nachgestellten Controller im Browser (Anflug überspringen, Titel wählen, fahren, langsam fahren, drehen, zoomen, Spiel starten, Platz verlassen) und mit Tests für alle Modi. **Nicht geprüft:** ein echter SN30 Pro, weder per Kabel noch per Bluetooth. Im D-input-Modus ist die Achse des rechten Sticks (2 und 5) eine Annahme nach der üblichen Belegung.
- Browser zeigen einen Controller erst, nachdem auf ihm einmal ein Knopf gedrückt wurde.
- **Ruhelage (Stand 56):** Nicht jede Achse eines Controllers steht in Ruhe auf null: Ein Trigger ruht bei −1 oder 1, ein Steuerkreuz als Achse bei etwa 1,29, ein ausgeleierter Stick etwas neben der Mitte. Als Stick gelesen, drehte so eine Achse die Kamera ohne Ende (gemeldet vom Besitzer: „dreht sich ununterbrochen, auch im Stehen, direkt beim Start“). Deshalb misst die Welt die Achsen, wenn sie einen Controller zum ersten Mal sieht (`RUHE`, `stickAchsen()`):
  - Das gilt nur für den **rechten** Stick. Der linke liegt bei jedem Controller auf den Achsen 0 und 1 und wird immer gelesen. In Stand 56 galt die Prüfung für beide: Wer den Stick schon drückte, als der Controller zum ersten Mal gesehen wurde, hatte einen toten Stick, und der Controller schien gar nicht da zu sein (Stand 58 behebt das).
  - Eine Achse, die weiter als 0,5 von der Mitte ruht, ist kein Stick.
  - Der rechte Stick liegt dort, wo die Belegung es sagt, wenn diese Achsen in der Mitte ruhen; sonst auf den nächsten beiden, die es tun; sonst gibt es keinen.
  - Eine kleine Abweichung von der Mitte (unter 0,2) wird abgezogen. Der rechte Stick hat eine größere tote Zone (0,3) als der linke.
  - War der rechte Stick beim ersten Sehen gerade gedrückt, wird er wieder gelesen, sobald er eine gute halbe Sekunde in der Mitte gestanden hat.
  - Manche Controller melden auf einem Trigger zuerst 0 und erst nach dem ersten echten Bericht −1. Eine Achse, die zehn Sekunden lang vollkommen still weit neben der Mitte steht, gilt deshalb nachträglich als ruhend.
- **Drehen von Hand** zählt nur, während Finger oder Maus auf dem Bild sind oder gerade waren (2,5 Sekunden Nachlauf).
- **Robustheit (Stand 57):** Ein Fehler in einer einzelnen Runde des Lesens beendet das Zuhören nicht mehr; er wird festgehalten und in `?pult` gezeigt. Ein Knopf gilt als gedrückt, wenn der Browser ihn so meldet, auch mit Wert 0 (vorher zählte nur der Wert).
- **`welt.html?pult`** zeigt zuerst, was der Browser selbst meldet (kein Controller, wie viele, oder dass er keine kennt), und dann unten links, was der Controller wirklich meldet: Name, Belegung, jede Achse jetzt und in Ruhe, welche Achsen als Sticks gelesen werden, gedrückte Knöpfe. Ein Foto davon reicht, um eine falsche Belegung zu finden.

## Spuren und kleine Bewegung (2026-11-29, Stand 60)

Die Welt antwortet auf die Figur und steht nie ganz still (`src/welt/spuren.js`). Alles sind wenige kleine Sprites, im Code gezeichnet wie das fallende Laub, bewegt im Takt der belebten Welt (Fahrsicht und Spiel).

- **Aufwirbeln:** Die Figur wirbelt auf, was am Boden liegt: im Winter Schnee, auf nasser Straße Tropfen, im Herbst Laub (so viel, wie dort liegt). Gerechnet wird je gefahrenem Meter, beim Sprint anderthalbmal so viel.
- **Spur im Schnee:** Hinter der Figur bleiben zwei Linien, 26 cm auseinander, rund 20 m lang.
- **Atem:** Unter 4 °C steigt alle paar Sekunden eine Atemwolke von jedem auf, der im Umkreis von 45 m steht (höchstens 30).
- **Rauch:** Unter 9 °C raucht jedes dritte Haus im Umkreis von 140 m (höchstens 14). Der Rauch steigt über der Mitte des Hauses auf, nicht aus einem vermessenen Schornstein.
- **Vögel:** Tagsüber kreisen einige Vögel über dem Platz, je nach Wetter null bis sieben, jeden Tag andere Bahnen.
- Höchstens 150 Teilchen. Abschaltbar mit `?spuren=0`.
- **Nicht gebaut:** größere Spritzer genau an den Pfützen, flatternde Wimpel.

## Licht, zweite Runde (2026-11-29, Stand 63)

Vier Dinge, die sich von selbst bewegen. Alle laufen in vorhandenen Shadern mit, es gibt keine neuen Bilder.

- **Wolkenschatten:** An sonnigen und heiteren Tagen ziehen Schattenflecken über Boden, Dächer und Fassaden (`WOLKENSCHATTEN` in `src/intro/environment.js`). Die Farbstimmung liest dazu die Tiefe jedes Bildpunkts, rechnet ihn in Meter des Orts zurück und legt ein Rauschmuster in 3-Meter-Stufen darüber, das mit 3,4 m/s zieht. Stärke nach dem direkten Sonnenlicht, höchstens 34 %; bei bedecktem Himmel, Regen, Schnee, Nebel und nachts keine. Sprites (Figuren, Bäume) schreiben keine Tiefe: Sie nehmen den Schatten des Bodens hinter sich an. Abschaltbar mit `?wolkenschatten=0`.
- **Scheinwerfer:** Nachts werfen die fahrenden Autos einen Lichtfleck 5 m vor sich auf die Straße (`scheinwerfer()` in `src/welt/verkehr.js`). Sie bekommen bis zu drei der acht Lichtplätze der Farbstimmung, vor den Laternen.
- **Nasse Straße:** Bei Regen läuft das Licht jeder Laterne und jedes Scheinwerfers als schmaler Streifen auf den Betrachter zu (`streifen()` im selben Shader, Stärke nach `wet`).
- **Fernsehlicht:** Hinter etwa jedem sechsten erleuchteten Fenster läuft ein Fernseher: Das Fenster wechselt ein paar Mal je Sekunde zwischen hellem und mattem Blau, jedes in seinem eigenen Takt (`FERNSEH_FARBE`, `flimmern()` in `src/welt/haeuser.js`).

Weil die Szene nur bei Bedarf zeichnet, fordert `welt.js` viermal je Sekunde ein Bild an, solange Wolkenschatten ziehen oder es Nacht ist.

**Geprüft** im Browser: Wolkenschatten am Tag (mit verstärkter Stärke eindeutig, liegt auf Boden und Häusern), Regennacht mit Laternenkegeln, Lichtfleck vor einem fahrenden Auto und hellen Fenstern. **Nicht einzeln geprüft:** das Flimmern über mehrere Sekunden (nur Standbilder), die Streifen aus der Nähe, Wolkenschatten über den Google-Kacheln, Kosten auf schwachen Geräten (ein Tiefenzugriff und drei Rauschwerte je Bildpunkt).

## Controller im Spiel (2026-11-29, Stand 67)

Der Besitzer meldete: „die steuerung im hockey spiel läuft völlig amok“, während die Erkundung mit demselben Controller gut lief. Die Welt las den Controller schon vorsichtig (`src/welt/steuerpult.js`), das Spiel nicht (`src/input/manager.js`). Drei Dinge sind jetzt gleich, die Regeln stehen in `src/input/pads.js`:

- **Ruhelage:** Eine Achse, die in Ruhe weit von null steht (Schultertaste bei −1, Steuerkreuz als Hut bei 1,29), ist keine Richtung. Die Belegung für 8BitDo im D-Input-Modus nennt die Achsen 6 und 7 als Steuerkreuz (so meldet es Firefox unter Linux); stehen sie woanders in Ruhe auf ±1, lief die Figur ohne Ende in eine Richtung. `achsenwert()` liest solche Achsen nicht. Der linke Stick (Achsen 0 und 1) wird immer gelesen.
- **Wach:** Ein Browser kann einen Controller doppelt melden oder etwas melden, das kein Gamepad ist. Ein gemeldeter Controller steuert erst, wenn ein Knopf darauf gedrückt wurde oder sein linker Stick sich bewegt hat (`padWach()`).
- **Ein Gerät zur Zeit:** Der Spieler „jedes Gerät“ mischte Tastatur, Touch und alle Controller. Solange ein Gamepad das benutzte Gerät ist, steuern nur Gamepads; eine Taste oder ein Finger übernimmt in dem Moment, in dem er benutzt wird (`mischen()`).

`?pult` listet jetzt jeden gemeldeten Controller mit seinen Achsen und bleibt auch im Spiel sichtbar.

**Geprüft** mit simulierten Controllern im Browser: ein D-Input-8BitDo mit Schultertasten bei −1, Achsen 6 und 7 bei ±1 und Hut bei 1,29 steht still und fährt mit dem Stick; eine nie berührte zweite Meldung mit schiefen Achsen steuert nichts; eine gehaltene Taste zieht nicht mehr gegen den Stick. **Nicht geprüft:** der echte Controller des Besitzers. Welche Achsen er meldet, ist hier nicht bekannt; läuft es weiter schief, zeigt `welt.html?pult` die Rohwerte.

Außerdem: Das Manifest der Bilder wird jetzt bei jedem Laden beim Server nachgefragt (`cache: 'no-cache'`). Es trägt Maße, auf die der Code baut (Hände, Farben, die Stockhand der Torhüter); eine Kopie von vor einem Update passte nicht zum neuen Code, und die Torhüter standen dann ohne Kelle da. Fehlt das Maß trotzdem, hält der Torhüter die Kelle wie in der Grundstellung.

## Wenn alte und neue Dateien sich mischen (2026-11-29, Stand 68)

Nach Stand 67 meldete der Besitzer: Der Controller werde gar nicht mehr erkannt, das Spiel lasse sich nicht einmal starten. Auf der öffentlichen Seite lief Stand 67 bei frischem Laden mit simuliertem Controller (fahren, mit A ins Spiel). Die wahrscheinliche Ursache, nicht am Gerät des Besitzers bewiesen: GitHub Pages erlaubt dem Browser, jede Datei zehn Minuten zu behalten. Kurz nach einem Update läuft eine Seite deshalb mit einigen Skripten von vorher und einigen von nachher. Stand 67 ließ `steuerpult.js` und `manager.js` Dinge aus `pads.js` holen, die es erst in der neuen Fassung gibt. Trifft ein neues Skript auf die alte `pads.js`, startet der Browser gar nichts: keine Welt, kein Spiel, kein Controller.

Drei Sicherungen:

- **`src/app/heile.js`** steht in allen drei Seiten vor den Modulen. Meldet der Browser, dass ein Skript von einem anderen etwas verlangt, das dieses nicht hat, holt es alle Skripte am Zwischenspeicher vorbei und lädt einmal neu (höchstens einmal je Minute, keine Schleife). Auch wenn das Spiel in der Welt nicht nachlädt.
- **Service Worker:** Eigene Dateien fragt er jetzt immer beim Server nach (`no-cache`), statt sie zehn Minuten aus dem Browserspeicher zu nehmen. Der Wechsel auf `boni-v4` lässt ihn alles einmal frisch holen.
- **Manifest** (schon Stand 67): wird bei jedem Laden nachgefragt.

Geprüft: `tests/heile.test.mjs`; im Browser löst ein absichtlich unpassendes Skript genau ein Neuladen aus, danach läuft das Spiel.

## Anflug mit echten Satellitenbildern, Figuren ohne Aufblitzen, Controller-Marke (2026-11-29, Stand 69)

Wünsche des Besitzers: „ich wünschte dass wir die ganze zeit echte satellitendaten sehen würden bis wir dann zu unseren pixeln kommen“, und: „anfangs werden ganz kurz noch die anderen figuren geladen“.

- **Satellitenbild für den ganzen Anflug:** Der Globus trägt jetzt Sentinel-2 ohne Wolken (EOxCloudless, Jahrgang 2016, bis 10 m), darunter als Rückfall das Natural-Earth-Bild von CesiumJS. Quelle und Lizenz: „EOxCloudless (cloudless.eox.at) von EOX IT Services GmbH, enthält veränderte Copernicus-Sentinel-Daten 2016“, CC BY 4.0; die Angabe steht in der Quellenzeile. Laut FAQ des Anbieters darf der freie Dienst für den Jahrgang 2016 bei maßvollem Verkehr eingebunden werden, ohne Zusage zur Verfügbarkeit. Dass die Kachelschicht `s2cloudless_3857` dieser Jahrgang ist, ist die übliche Zuordnung, auf den gelesenen Seiten aber nicht wörtlich genannt. Abschaltbar mit `?satellit=0`.
- **Erst nah kommen die Pixel:** Der gezeichnete Boden und die gebauten Häuser erscheinen erst zwischen 1800 m und 500 m Abstand (`ANKUNFT` in `welt.js`); bis dahin sieht man Satellitenbild und das eigene Luftbild. Aus der Ferne lag vorher ein beiges Quadrat auf einer einfarbigen Kugel.
- **Tageslicht von oben:** Bis 5 km Abstand zeigt die Farbstimmung das Bild so, wie der Satellit es sah (`umwelt.roh()`), darunter übernehmen Uhrzeit und Wetter. Vorher war der Anflug nachts fast schwarz.
- **Figuren zuerst:** Das Spiel wartet vor dem Start auf die beiden Figurenbilder (`loadFirst` in `src/engine/assets.js`, höchstens 2,5 Sekunden). Die im Programm gezeichneten Figuren blitzen nicht mehr auf. Im Test: 0 Bilder mit alten Figuren.
- **Controller-Marke:** Unten links steht immer, ob der Browser einen Controller meldet („🎮 8BitDo“ oder „🎮 kein Controller“). Ein Tipp darauf zeigt die Rohwerte (wie `?pult`). Meldet der Browser keinen, kann nichts im Spiel ihn lesen.

**Zur Meldung „Controller wird nicht mehr erkannt“:** Der Code für den Controller in der Welt ist seit Stand 66 unverändert, und mit simuliertem Controller laufen Welt und Spiel auf der öffentlichen Seite. Eine mögliche Ursache lag bei den Prüfungen selbst: In der Browser-Ansicht der App war nach den Tests ein simulierter Controller eingesetzt geblieben, der einen echten verdrängt. Nach jeder solchen Prüfung wird die Ansicht jetzt auf eine frisch geladene Seite gestellt. **Am echten Controller weiter unbestätigt.**

**Nicht geprüft:** Ladezeit auf dem Gerät des Besitzers (hier startet der Anflug 1,3 Sekunden nach dem Aufruf, mit vollem Zwischenspeicher), Anflug am Tag im Zusammenhang, der Kacheldienst unter Last.


## Oberfläche aufgeräumt: Spielmenü, feste Orte, ein Menü (2026-11-29, Stand 77 und 78)

Der Besitzer wollte die Oberfläche „vor allem übersichtlicher und aufgeräumter“ und vermisste das Spielmenü vor dem Hockeyspiel. Die Durchsicht mit 76 Befunden, die acht Aufräumregeln und der Plan stehen in `docs/OBERFLAECHE-BEFUNDE.md`. Frühere Abschnitte dieser Datei beschreiben die Tafel, die Controller-Marke und „Platz verlassen“; die gibt es so nicht mehr.

- **Spielmenü (Stand 77):** „Spiel starten“ öffnet über dem Platz das Spielmenü (`src/scenes/mainMenu.js`): LOS GEHTS unter dem Zeiger, Gegner, Spieler, Spielzeit, Stufe, „Mehr“. Nach dem Abpfiff steht man wieder dort. „Zurück ins Viertel“ beendet den Besuch.
- **Feste Orte (Stand 78, `welt.html`):** oben links die Ansicht, oben rechts Wetter und Menü ☰, unten Mitte der eine gelbe Knopf, unten rechts die Quellen. Im Anflug, auf dem Titel, beim Laden und im Spiel sind diese Bedienelemente aus (eine CSS-Regel je Zustand).
- **Menü ☰ (`src/welt/rahmen.js`):** Hilfe, Wetter, Ton an/aus, Vollbild, Szene, Bild, Anflug noch einmal, Stand, Werkstatt-Schalter. Esc öffnet und schließt es, am Controller START; der Stick geht durch die Zeilen.
- **Meldungen:** ein Ort unter der oberen Zeile. „bereit“ zeigt nichts, Laden bleibt stehen, Hinweise gehen nach 4,5 Sekunden, Fehler bleiben mit „Neu laden“. Beim Laden und bei einem Fehler bleibt der Rest der Bedienung aus.
- **Hinweiszeile unten links:** eine Zeile für das Gerät in der Hand (Tastatur oder Controller), neun Sekunden lang; am Platz sagt sie, wie das Spiel startet (Enter oder die Bestätigungstaste). Die Hilfe zeigt nur dieses Gerät und nennt die Tasten nach dem Aufdruck des Controllers (auf Nintendo-Pads ist oben X).
- **Quellen:** Auf dem Bild steht eine kurze Zeile („© GeoBasis-DE / LGLN · OpenStreetMap · EOX“). Die vollen Texte mit Lizenzen öffnet „Quellen“ (Cesiums eigenes Feld). Die Angaben der Google-Kacheln bleiben wie von Google verlangt auf dem Bild.
- **Anflug:** Er läuft beim ersten Besuch; danach landet die Seite sofort auf dem Titel (`boni.anflug` im `localStorage`). „Anflug noch einmal ansehen“ im Menü oder `?anflug=1` zeigt ihn wieder. Der Erzähler richtet sich nach der Lautstärke und `?ton=0`.
- **Ansicht:** Die gewählte Ansicht wird gemerkt, egal ob per Knopf, V oder Controller. Eine gemerkte Iso-Ansicht öffnet sich nach „Losfahren“; direkt hinein geht es nur noch mit `?grafik=iso`. „Spiel starten“ erscheint auch in der Iso-Ansicht.
- **Werkstatt:** Status, alle Ebenen, Prüfansichten, Zeiger, Objekt und die Rohwerte des Controllers stehen nur noch dort (`?werkstatt`, `?pult` oder der Schalter im Menü).
- **Nicht geprüft:** echter Controller, echtes Handy und Tablet, Notch-Ränder am Gerät.
