# Probe: der Boni mit Three.js (Stand 85)

**Frage:** Läuft die Welt flüssig, wenn statt CesiumJS eine schlanke Spiele-Grafik zeichnet? CesiumJS ist ein Geo-Viewer für den ganzen Planeten:
- Globus mit Kacheln
- Mischung mehrerer Luftbild-Schichten
- Doppelpräzision
- Entity-System
- Schatten in mehreren Durchgängen

Wir brauchen ein Viertel von etwa 1 km.

**Öffnen:** `welt-three.html` (mit `?fps` die Leistungsanzeige). Weitere Schalter:

| Schalter | Wirkung |
|---|---|
| `?sicht=iso` | Start in der Iso-Ansicht |
| `?szene=volksfest` | volle Szene |
| `?aufl=0.5` | halbe Auflösung mit harten Pixeln |

**Steuerung:**
- **Tastatur:** Pfeiltasten oder WASD fahren, V wechselt Fahren und Iso, in Iso drehen Q und E, + und − zoomen.
- **Touch:** Steuerkreuz links unten.

## Was drin ist, aus denselben Daten wie die Welt
- **Boden:** das eigene Luftbild (`assets/welt/boni_umgebung.jpg`), als eine Fläche im UTM-Gitter.
- **Häuser:** dieselben Netze und Bausätze (`src/bau/haus.js`), derselbe Fassaden-Shader (`HAUS_FS`) und Fassaden-Atlas (`maleBlatt`) aus `src/welt/haeuser.js`. Ein Zeichenaufruf für alle Häuser, einer für das Relief (`src/drei/haeuser3.js`).
- **Platz:** das Modell `assets/intro/boni_platz.glb`, so ausgerichtet wie in der Welt.
- **Bäume und Leute:** gebündelte Sprites, ein Zeichenaufruf je Bildart. Das Daumenkino läuft im Shader, der Prozessor rechnet je Bild nichts dafür (`src/drei/figuren3.js`).
- **Spielfigur:** mit der Physik der Welt (`schritt`, `src/welt/hindernisse.js`), Steuerung in Bildschirmrichtung (`amBoden`), Steuerkreuz mit Glättung (`glaette`).
- **Kameras:** Fahren hinter der Figur, Iso orthografisch (`src/welt/iso.js`).

## Gemessen (Entwicklungsumgebung, Software-Grafik ohne Grafikkarte)

| | Laden bis zum Bild | Bildzeit (Median) | Zeichenaufrufe je Bild |
|---|---|---|---|
| Three.js-Probe | etwa 0,8 s | etwa 170–200 ms | 25 |
| CesiumJS-Welt (Messfahrt Stand 83/84) | etwa 10 s | etwa 800–1500 ms | viele hundert |

**Einordnung:** In derselben Umgebung zeichnet die Probe also vier- bis siebenmal schneller und ist zehnmal schneller da. Echte Gerätewerte fehlen noch; die Software-Grafik sagt nur das Verhältnis.

## Was fehlt (bewusst, für die Probe)
Es fehlen:
- Pixelboden und gezeichneter Boden
- Wetter, Tageszeit, Schatten
- Passanten und Verkehr
- Nachmittag und Spiel
- Anflug
- weicher Wechsel der Ansichten
- Google-Kacheln

Kommt die Probe auf dem Gerät deutlich besser an, zieht die Welt Schritt für Schritt um. Die Daten, die Regeln, das Spiel und die Bilder bleiben dabei, wie sie sind.

## Bitte messen
Auf dem Handy messen:
1. `welt.html?fps` und `welt-three.html?fps`, jeweils 30 s herumfahren.
2. Danach dasselbe in Iso.

Die FPS-Zeile und „Ruckler“ ablesen oder „Kopieren“ tippen.
