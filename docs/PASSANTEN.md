# Passanten

Leute gehen auf den Gehwegen rund um den Boni. Wer wo geht, folgt Regeln und dem Tag; nichts ist von Hand gesetzt. Code: `src/welt/passanten.js`, Regeln: `assets/welt/passanten.json`.

## Die Figuren

Drei gehende Figuren, abgeleitet aus den Zuschauern (`character.passant.eltern`, `.oma`, `.jugend`; Aufträge in `docs/art/prompts/passanten.md`):

- **Bilder:** Seitenansicht, 8 Bilder Gehbewegung.
- **Blickrichtung:** Je nach Laufrichtung und Kamera schauen sie nach links oder rechts.
- **Von hinten und von vorn** (Stand 62, freigegeben mit Stand 66): Wer ins Bild hinein geht, zeigt den Rücken, wer herauskommt, das Gesicht (`ansicht()` in `src/welt/passanten.js`, je Figur `hinten` und `vorn` in `assets/welt/passanten.json`). Die Ansichten tragen dieselben Farben wie das Seitenbild.
- **Keine Figur doppelt:** Jeder Passant trägt eigene Farben (`varianten` im Manifest).

## Regeln

| Was | Regel |
|---|---|
| Wege | Die kartierten Fußwege (OSM `footway`, `path`, `pedestrian`, `living_street`) und eine Linie `vomBord` m (1,6) hinter jedem Bordstein auf dem Gehweg. Wege kürzer als `mindest` m fallen weg. |
| Gesperrt | Auf dem Spielfeld und im Streifen zwischen Spielkamera und Platz geht niemand (`sperre`, Platzmeter). |
| Tagesplan | Jeder Passant bekommt je Tag einen Plan aus Bausteinen: gehen (8 bis 58 m), stehen (3 bis 15 s), umdrehen. Dazu Weg, Startpunkt, Richtung und Tempo (Oma 0,75 m/s, Eltern 1,25, Jugend 1,35, je ±15 %). Der Plan wird aus Name und Tag gemischt: derselbe Tag, derselbe Plan; der nächste Tag, ein anderer. Am Ende eines Weges kehrt man um. |
| Zeit | Wo jemand ist, folgt allein aus der Uhrzeit (`wo`). Niemand wird außerhalb des Bildes simuliert. |
| Blase | Gezeichnet wird nur, wer höchstens `blase` m (90) von der Figur entfernt ist, oder vom Punkt unter der Kamera, solange sie tiefer als 600 m steht. |
| Figur | Kommt die laufende Figur näher als `schauen` m (2,5), bleibt der Passant stehen, schaut zu ihr und geht `schauSekunden` später weiter. |
| Szene | `passanten.anzahl`: leer 5, Alltag 14, Volksfest 30; nachts und bei Regen weniger (`draussen`, `docs/VERKEHR.md`). |
| Tauben | Kommt die Figur näher als 3 m, fliegen die Tauben im Bogen weg und landen nach 6 s wieder auf ihrem Fleck (`scheu` im Manifest, `flucht` in `bibliothek.js`). |

Solange jemand im Bild geht, zeichnet die Welt etwa zwölf Bilder je Sekunde, sonst nur bei Bedarf.

## Ausschalten

`welt.html?passanten=0`

## Noch offen

- Passanten gehen durch geparkte Fahrräder hindurch und weichen einander nicht aus.
- Fahrende Fahrzeuge (Roadmap Schritt 5).
