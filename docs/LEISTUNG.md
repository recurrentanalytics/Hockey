# Leistung: der Plan für feste 60 fps

Statt vieler kleiner Korrekturen ein Umbau in fünf Schritten. Ziel: auf dem Telefon (Mali-G610) feste 60 fps,
1%-Low ≥ 40, 99 % der Bilder ≤ 25 ms, keine Hänger über 100 ms. Alles in der Three.js-Probe (`welt-three.html`),
bevor `welt.html` umgestellt wird (Schritt 8 in `UMZUG-THREE.md`).

| Schritt | Was | Stand |
|---|---|---|
| 1 | **Vorbacken:** Teures, das nur an Dateien im Repository hängt, einmal vorab rechnen und als Datei liefern | läuft |
| 2 | **Ein Planer** für alle Hintergrundarbeit: festes Budget je Bild (etwa 2 ms), Schweres in Workern | offen |
| 3 | **Leistungsprüfung in CI:** `tools/diag/profil.mjs` mit Grenzen, ein Rückschritt lässt CI scheitern | offen |
| 4 | **Spiel in der 3D-Szene** statt als 2D-Leinwand darüber | offen |
| 5 | **Zeichnen in eigenem Thread** (OffscreenCanvas im Worker) | offen |

## Schritt 1: Vorbacken

- `src/welt/gebacken.js`: was gebacken wird (`EINGABEN`: die Dateien, von denen es abhängt), Packen und Laden.
- `node tools/backen/backen.mjs --seite http://localhost:8160/welt-three.html` öffnet die Probe mit `?backen` in Chrome
  ohne Fenster. Die Probe rechnet wie immer und gibt die Ergebnisse heraus. Gebacken wird also mit genau dem Code der
  Seite. Der Server muss Anfragen nebeneinander bedienen (`python3 -m http.server`), nicht `serve.py`.
- `assets/welt/gebacken/gebacken.json` zählt die Dateien auf, jede mit dem Fingerabdruck ihrer Eingaben.
  `tests/gebacken.test.mjs` schlägt fehl, wenn eine Eingabe sich geändert hat: dann neu backen.
- Fehlt eine Datei (oder kann der Browser kein gzip auspacken), rechnet die Seite wie bisher selbst.

| Gebacken | Datei | vorher beim Start (Mac, CPU ÷3) |
|---|---|---|
| Pixelboden um den Platz | `pixelboden.png`, 82 KB | eine Aufgabe von 759 ms |
| Häuser: Netze und Fassaden-Atlas | `haeuser.bin.gz`, 3,0 MB (39 MB entpackt) | 419 ms Netze, 2 × 82 ms Atlas |

Startprofil danach (Stand 115, `profil.mjs --szenario start --drossel 3`): längste Aufgabe 185 ms (vorher 759),
5 Aufgaben über 100 ms (vorher 6). Was noch lang ist: Hochladen der Texturen (185 ms), Bodenzier innen (142 ms),
Kleinteile und Passanten (154 ms), die Umrisse der Häuser (`viertel`, 110 ms), der Autos-Atlas (93 ms).
Als Nächstes: diese backen.
