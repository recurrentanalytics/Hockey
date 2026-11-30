# Gedächtnis: rendering

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Weiße Stadt: Nahbereich LoD2 (1,5 km), Korridor des Anflugs, ganz Hannover als Blöcke nach Entfernung (`src/welt/kachelwahl.js`, Stand 149), Schneeebene bis zum Horizont, Bodenränder laufen in Dunst aus.
- Überblick bis zur Erde: ab 20 km zeichnet der Globus (`erde3.js`), darunter die ferne Stadt; Wolkendecke im Überblick 8–16 km.
- Deutschland-Schneedecke weich über die Grenze (`schnee3.js`, Stand 144).
- Offen: `stadt3.js` nur Formprüfung; Bildrate mit ganz Hannover auf echter Grafikkarte nicht gemessen; 13 Kacheln am Stadtrand fehlen (LGLN).
