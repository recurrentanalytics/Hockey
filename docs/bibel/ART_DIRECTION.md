# Art Direction: drei Bildschichten

Stand 29.11.2026 · Entwurf. Was gebaut ist, steht dabei. Jedes neue Bild wählt der Besitzer selbst aus.

Grundsatz: **Drei Schichten mit eigenem Charakter, zusammen eine Welt.** Die Architektur bleibt weiß und genau;
was sich ausbreitet, ist Natur und Leben. Kein Farbfilter über Stadtteile.

---

## A Architektur: die weiße Welt

| | |
|---|---|
| Rolle | die bleibende geografische Grundlage, immer da, nie bunt |
| Daten | LGLN-LoD2: echte Grundrisse, Höhen, Dachformen (CC BY 4.0); ALKIS-Nutzung; Straßen aus OSM |
| Look | weiße, gebrochen weiße und hellgraue Baukörper; klare Kanten; zurückhaltende Dächer; weicher Kontaktschatten an Wandfüßen; lange Schlagschatten; Dunst in der Ferne |
| Hierarchie | gewöhnliche Häuser, besondere Bauten (Schule, Halle, Krankenhaus), Wahrzeichen (Kirchen; leicht warmes Weiß); Straßen heller als Blöcke |
| Gebaut | Versuch Stand 124, `?stadt=a` (`src/drei/stadt3.js`, `docs/ARCHITEKTURWELT.md`) |
| Nicht | Neon, Sci-Fi, Drahtgitter, überladene Anzeigen |

Die Stile B (rechnerische Stadt) und C (digitaler Zwilling) aus dem Versuch bleiben Werkzeuge: B für Fassaden in der
Nähe, C für Höhenlinien und Gitter im Anflug und auf der Weltkarte („die Stadt als Plan“).

## B Natur: die lebende Welt

| | |
|---|---|
| Rolle | wächst mit der Erweckung; das sichtbare Zeichen des Fortschritts |
| Look | organisch, farbig, stilisiert, mit Pixel-Details: Bäume, Gras, Blumen, Sträucher, Wasser; Jahreszeiten und Wetter |
| Gebaut | Bäume (Platane, Linde) mit Jahreszeitbildern, Pixelboden ums Viertel, gezeichneter Boden mit Laub, Pfützen, Schnee, Kreide; Wetter live |
| Neu | **Modellbäume** im weißen Teil (weiße Kugeln wie im Architekturmodell), die beim Erwachen zu Pixelbäumen werden; Gras, das an Wegrändern ins Weiß wächst; Wasser, das wieder blau wird |

## C Spiel: die Pixelwelt

| | |
|---|---|
| Rolle | alles, was lebt und spielt |
| Look | ausdrucksstarke Pixel-Art (SpriteCook), Chibi-Proportionen, kräftige Vereinsfarben Grün-Orange-Creme, Schrift Pixelify Sans |
| Gebaut | Spielfigur, Hockeyspieler, Torwart, Zuschauer, Passanten, Tiere, Bonny-Jubel, TOOOR!-Schriftzug, Gegenstände |
| Neu | Papa, Mama, Figurenauswahl; **Pixel-Energie** als Effekt: kleine leuchtende Pixel, die aus dem Boden steigen, wenn etwas erwacht (keine Partikelstürme) |

## Wie die Schichten sich treffen

1. **Die Grenze ist ein Saum, keine Linie.** Wo Pixelwelt und weiße Welt sich treffen, zerfällt das Weiß in Pixel
   (Bestand: Der Pixelboden „löst sich ins Foto auf“, Commit 171e08b; dasselbe Prinzip, nur nach außen ins Weiß).
2. **Häuser bleiben weiß, auch im erweckten Viertel?** Offen (ENTSCHEIDUNGEN, E7). Vorschlag: Im erweckten Bereich
   bekommen Häuser **Leben**, nicht Farbe: erleuchtete Fenster, Blumenkästen, Wäsche, Efeu; die Pixel-Häuser des
   Viertels bleiben, wie sie sind.
3. **Licht verbindet.** Alle drei Schichten teilen Sonne, Tageszeit und Wetter (Bestand: das Stadtmodell nutzt das
   Licht der Häuser).
4. **Kontrast ist gewollt.** Das bunte Viertel im weißen Modell ist das Bild des Spiels.

## Farben

| | |
|---|---|
| Weiße Welt | #ECEBE7 Wand, #F6F5F2 Dach, #E2E0DC Grund, #F6F5F2 Straße; Dunst #ECEAE6 |
| Verein | Grün, Orange, Creme (Trikot); Bonny-Orange |
| Pixel-Energie (neu) | warmes Gelb-Grün mit einem Hauch Orange: die Vereinsfarben als Licht |

## Die Chronik als Bild

Ein Sammelalbum: helles Papier, Mamas Handschrift (Pixel-Schreibschrift), Pixelszenen wie eingeklebte Fotos, ein
Streifen Klebeband, das Datum oben, Wetter und Ort klein darunter. Erweckte Orte als ausklappbare Karte im Stil C
(Höhenlinien, Straßen), auf der grüne Flecken wachsen.

## Offene Bildfragen

- Papa und Mama: Aussehen, Erkennungszeichen (ENTSCHEIDUNGEN, E8).
- Fotorealismus (Google) im Gesamtbild: nur für ferne Orte und den Erdball, oder gar nicht (E1).
- Der Comicstil von `docs/VISUELLE_NEUAUSRICHTUNG.md`: ruht er endgültig (E2)?
