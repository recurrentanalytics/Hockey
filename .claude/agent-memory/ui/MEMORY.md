# Gedächtnis: ui

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Kameraleiste oben links (Stand 146): − Zoomstufen + mit Namen (`src/welt/zoomstufen.js`), Iso-Kompass mit vier Drehungen; V/Y nächste Ansicht (Fahren → Iso → Überblick); LB/RB drehen Iso, kippen im Überblick; X wechselt das Kind (Geschichte).
- Vollbild beim ersten Klick, Tipp oder Tastendruck (in `welt3.js`), nicht bei Pad-Druck (Browserregel); wer es verlässt, bleibt im Fenster.
- Intro in Kinobalken, Zeilen warm-weiß (`css/rahmen.css` `body.anflug`/`body.kino`).
- Im Wohnzimmer ist `#obenLinks` ausgeblendet; `#kinderLeiste` (Geschichte) sitzt in `#obenLinks`.
- Offen: Rahmen-IDs ohne Formtest (V13); `index.html` (Halle) eigener Rahmen.
- Gerät Maus + Einstiegszeile je Gerät (Stand 152+): `geraetAusZeiger`, `einstiegText`, Schlüssel `tauwetter.einstiegGezeigt` in `rahmen.js`; Maus kann nur Ziehen + Rad (kein Klick-Fahren).
