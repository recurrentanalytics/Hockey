# Gedächtnis: rendering

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Weiße Stadt: Nahbereich LoD2 (1,5 km), Korridor des Anflugs, ganz Hannover als Blöcke nach Entfernung (`src/welt/kachelwahl.js`, Stand 149), Schneeebene bis zum Horizont, Bodenränder laufen in Dunst aus.
- Überblick bis zur Erde: ab 20 km zeichnet der Globus (`erde3.js`), darunter die ferne Stadt; Wolkendecke im Überblick 8–16 km.
- Deutschland-Schneedecke weich über die Grenze (`schnee3.js`, Stand 144).
- Offen: `stadt3.js` nur Formprüfung; Bildrate mit ganz Hannover auf echter Grafikkarte nicht gemessen; 13 Kacheln am Stadtrand fehlen (LGLN).
- Looks (Welle 2a, 30.11.): `?look=a|b|c|d` (`look3.js`, Standard a), Shader in `stadt3.js` (u_look, u_tau, u_kit = 4 Fassadenbausätze nebeneinander, u_dach = ziegel.png). Nur Look d hat `strassenzeug3.js` (Autos unter Schnee, Straßenzeug, Spuren) und `stadt.tauen({x,y,radius,staerke},{dauer})`; die Geschichte soll es später aufrufen (Buehne-Durchreiche wäre eine Zeile in buehne.js, Leitung). Besitzer wählt den Look.
- Look `fluch` (Entscheidung 30.11.: Fluch = Aktenstaub über einem Winter): u_look 4 in stadt3 (Staub matt grau, Kantenlinien über fwidth(n), kühle Schatten, früher Dunst via dunst()), im Kreis weißer Glitzerschnee + Farbe, kein grüner Rasen (der gehört dem Frühling). sturm3: Staubsturm + Blätter bei ?look=fluch; #weatherFx wird in stadt3 per CSS-Filter grau getönt. Standard bleibt a.
- Falle Akt 0: `welt3.js` blendet alle Kinder von `welt` außer Stadt/Figur/Ball/Erde/Geschichte aus, auch `autos3`/Pixelhäuser. Alles für die graue Stadt muss deshalb in `stadt.gruppe` (viertelGruppe) hängen. Autos: welt3 reicht `autos.liste` an `starteStadt3({autos})` (eine Zeile).
- Falle Kamera: `z.ab` sind Platzachsen (A/B), nicht Ost/Nord; Ortsdaten der Stadt sind Ost/Nord lokal. Umrechnung linear über `welt3.zumPlatz`. Blickpunkt der Kamera in stadt3 = Strahl auf z=0 in lokalen Metern (nicht Weltkoordinaten).
- Bildproben: `node tools/test/static-server.mjs <Port>`, Playwright mit swiftshader; Software-Bildzeit sagt nichts zur Handy-Leistung (Fragment-Last verzerrt). Skripte lagen im Scratchpad, nicht im Repo.
- D3 Bild (Welle 1): Pink-Fluten kam von puck3 weit=abstand/8 bei Ausreißer-Abstand (Ansichtswechsel, 1 Frame 329 m); jetzt /20, max 60, geglättet. Baumkronen unter 28 m um die Mitte halb so groß + Stamm (kronenMass, stadt3). Feedback-Loop: Schattenpass bindet leer statt u_schatten. Fenster Iso (welt3.js:605 Radius 9, fenster3.js) offen bei Leitung.
