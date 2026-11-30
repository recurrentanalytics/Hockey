# Übergabe an die neue Leitungssitzung: Prolog, Welle 2

Stand 158 (30.11.2026, Commit d66595a). Die alte Leitungssitzung war zu lang geworden; diese Datei ist der Einstieg.
Zuerst lesen: `CLAUDE.md`, `docs/DECISIONS.md` (v. a. „Erst der Prolog, dann mehr Geschichte“), `docs/PROLOG_ABNAHME.md`,
`docs/prolog/REGIEKONZEPT.md`, `docs/prolog/BERICHT_WELLE1.md`; bei Bedarf `REGIEPRUEFUNG.md` (P1–P66) und
`BESTANDSAUFNAHME.md`. Arbeitsweise: `docs/agenten/` (Spezialisten als Subagenten mit eigenem Worktree; die Leitung führt
zusammen, prüft, pusht). Der Besitzer schreibt nur in die Leitungssitzung.

## Rückmeldung des Besitzers nach dem Spielen von Stand 158 (Priorität vor dem alten Welle-2-Plan)

1. **Führungslinie wie in GTA** für die Aufgaben: eine durchgehende Linie auf dem Boden entlang der Straßen zum aktuellen
   Ziel (nicht nur rote Punkte). Vorhanden: Wegsuche im Straßennetz `wegAmNetz` (Dijkstra) und `spurProben` in
   `src/rpg/heim.js`, Spur-Zeichnung in `src/drei/geschichte3.js`. Ziel je Auftrag aus `auftraege.json`/`orte.json`.
   Gilt für den ganzen Prolog (Boni hin, Heimweg) und später allgemein.
2. **Familienwahl „absolut scheiße“** → neu gestalten (Familienbaukasten `src/rpg/baukasten.js`, `css/rpg.css`). Danach
   **ein Familienfoto**: entsteht nach dem Erstellen, hängt im Wohnzimmer (`src/drei/wohnzimmer3.js`), steht in der
   Chronik (Familienalbum, `docs/familie`-Regeln beachten: Namen nur auf dem Gerät) und lässt sich jederzeit ansehen
   (fester Platz im Menü). Vorschlag: aus den vorhandenen Figurenbildern gerendert (Canvas), keine neuen Assets nötig.
3. **Grafik zu steril** („nur weiß und grau … hart … vielleicht leichter Sepia-Ton oder mehr Detail? Ich weiß es nicht“).
   E1 (Erwachsenenwelt fahl grau) steht damit zur Prüfung. Vorgehen: **Vergleichsblatt** mit 3–4 Looks aus derselben
   Kamera (Startmenü, Straße im Viertel, Boni, Wohnzimmer-Fenster): (a) heute, (b) leichter Sepia/warmes Grau,
   (c) blaue Winterdämmerung mit warmen Fenstern und Laternen, (d) Grau mit mehr Details (Fassadentexturen,
   Schneekanten, Spuren, Gegenstände). Der Besitzer wählt (Regel: Grafik wählt der Besitzer); danach E1 in
   `docs/bibel/ENTSCHEIDUNGEN.md` und `docs/DECISIONS.md` anpassen und umsetzen (rendering).
4. **Kamera drehen per Touch** in der Ansicht „Fahren“ ist schwierig (ui: `src/welt/bedienung.js`, `steuerpult.js`;
   Kamera `src/drei/welt3/{eingabe,kamera}.js`).
5. **Überblick braucht eine eigene Gamepad-Taste** (heute nur über die Nord-Taste im Wechsel der drei Ansichten;
   `src/drei/welt3/eingabe.js`, `src/welt/steuerpult.js`, Hilfe-Texte in `rahmen.js`/`bedienung.js`).

## Alter Welle-2-Plan (aus REGIEKONZEPT, weiter gültig, nach 1–5 einordnen)
Dämmerung und Laternen auf dem Heimweg, Fensterlicht (V5, P54) · Sturm als Bild mit Schneefahnen (P15) · Boni als
besonderer Ort (V10, P51, Aussehen wählt der Besitzer) · erkennbare Haustür und Kamera auf Tür/Fenster (P7) · getaute
Farbe und Funken (P49, P59) · Intro-Video neu (P24, braucht echte Grafikkarte; Werkzeug `tools/anflug/aufnahme.mjs`)
· farbige Porträts der Erwachsenen grau (P66) · Leistung auf echten Geräten (P62, Messwerkzeug im Spiel) ·
P18 Hauswahl im Querformat · P31 Hausmarke · P33 Intro kürzen · P38 Markierung der Bildschirmtastatur.

## Nicht geprüft aus Welle 1
Klang gehört (Klanglabor `labor/klang.html`), Ton mit echtem Gamepad, Wirkung von Tempo und Stille, echte Geräte.

## Hinweise
- Kontingent: Wochenlimit war am 30.11. bei 85 % (Reset Fr 5.12.); sparsam mit großen Prüfrunden.
- Browser-Tests laufen in Software-Rendering langsam; lokal mit `node tools/test/static-server.mjs <Port>` (nicht
  `serve.py`, der hängt am Video). Controller-Check im Spiel: `welt.html?pads`.
- Fernseher: AirPlay „Spiegeln“ wählen, nicht als zweiten Bildschirm; sonst ist Vivaldi „hidden“ und der Controller tot.
