# Bericht: Prolog, Phasen A–E, Welle 1 (Stand 158, 30.11.2026)

## 1. Ausgangszustand
Der Prolog lief technisch durch (17 Szenen), war aber an seinen Höhepunkten leer: kein Ziel vor und im Sturm, der Puck
beim Fund unsichtbar, keine Stille, eine Heimkehr ohne Wärme, ein „Fortsetzung folgt“ und danach startete Kapitel 1
von selbst. Klanglich nur Spieluhr und Wind; ohne Maus/Taste blieb das Spiel stumm. Neuladen im Heimkehr-Gespräch
blockierte das Ende. Einzelheiten: `BESTANDSAUFNAHME.md` (Phase A), `REGIEPRUEFUNG.md` (Phase B).

## 2./3./4. Szenenbewertung und Probleme
Siehe `REGIEPRUEFUNG.md`: Szenenbewertung S0–S16, Problemliste P1–P65 (alle 37 bekannten eingeordnet, **27 neu**),
Vorschläge V1–V11 mit den fünf Prüffragen. Neu in Phase E gefunden: **P66** Dialog-Porträts der Erwachsenen sind
farbig, die Figuren grau (E1).

## 5. Priorisierung
`REGIEKONZEPT.md`: Welle 0 (Vorbedingungen), Welle 1 (Dramaturgie, Klang, Bild-Fehler, Bedienung – parallel nach
Dateien getrennt), Welle 2 (Dämmerung/Laternen, Sturmbild, Boni als Ort, Haustür, Intro-Video, Leistung).

## 6. Umgesetzt in Welle 1

**Behoben und verifiziert** (Unit-/Browser-Test oder Bild im Durchlauf):
- P1/P28 Neuladen im Gespräch setzt fort (neuer Browser-Test in `heimweg.spec.mjs`).
- P55 Kapitel 1 startet nach dem Prolog nicht mehr von selbst (Durchlauf: nach dem Ende kein Dialog mehr; Freigabe
  über das Flag `kapitel1.frei`, Adresse `?kapitel1`).
- P21/V7 Ende mit Verheißung („ENDE DES PROLOGS – Die Stadt wartet auf ihre Farben.“) – im Durchlauf gesehen.
- P5 rosa Gesamtbild (Ursache: Schein des Pucks mit Ausreißern bis 329 m) – im Durchlauf nicht mehr zu sehen.
- P6 Bäume am Boni: halbe Krone, sichtbarer Stamm (Test `baum-mitte`).
- P48 Puck beim Fund als rote Scheibe sichtbar (Bild `23-fund-hockey-puck`).
- P13/P16/P25 Spur kräftiger, auch heimwärts (Bild `27-heimweg`), Abkürzen zählt.
- P17 Erwachsene draußen grau (Bild `28-heimkehr-familie`); Familie geht ins Haus und kommt zur Heimkehr heraus.
- P14 Kamerapult, Hinweise und Steuerkreuz weichen Dialog, Baukasten, Hauswahl; Aktionstaste wird genannt.
- P29 Feedback-Loop im Startmenü (Konsole frei).
- P3/P4/P10/P11/P37 Sturm: Ziel „Geh zum Boni.“, Lockruf, rotes Licht nach 18 s, Anrede über Rollen, Wehe ≥ 1 m/s,
  kein Sprint (Unit-Tests; im Durchlauf Ablauf bestätigt).
- P12/P27/P36 Graben mit Takt, kein Sprung, Bücken (Unit-Tests, Browser-Tests mit 0,5 s je Stich).
- P19/P32/P35 Startmenü auf dem Handy, Menü ohne Doppelungen (Bilder der ui-Prüfung).
- P20/P30/P34/P39–P47/P53/P65 Texte, Widersprüche, Heimkehr mit Trost (Durchlauf, Tests der Familienformen).

**Behoben, aber nicht vollständig verifiziert:**
- P2 Ton bei reinem Gamepad (Code und Unit-Tests; mit echtem Controller und Browser nicht geprüft).
- P8/P9/P22/P61 Klangwelt: Schritte, Graben, Fund, Tauen, Tür, Heimkehr-Akkord, echte Stille, Herz zum Boni hin
  lauter, ein Klangweg, Hörbild je Station – **gehört hat es niemand**; Klanglabor `labor/klang.html` zum Anhören.
- P57 helles Durchsichtfenster in Iso kleiner (9 → 5 m), weicherer Rand – im Bild noch deutlich, Wirkung zu beurteilen.
- P18 Handy: Zoomleiste weicht der Ziel-Tafel; Hauswahl im Querformat nicht verbessert.
- V4 Zeitplan der Stille und V8 Intro-Texte – Ablauf im Code und Durchlauf, Wirkung nicht beurteilt.

**Identifiziert, noch nicht behoben (Welle 2):**
- P7 erkennbare Haustür und Kamera auf Tür und Fenster; P15 Sturm als Bild (Schneefahnen); P24 Intro-Video neu (alter
  Flugweg, braucht echte Grafikkarte); P49 getaute Farbe und Funken; P51/V10 Boni als besonderer Ort (Besitzer wählt);
  P54/V5 Dämmerung und Laternen; P62 Leistung auf echten Geräten; P66 farbige Porträts; P38 Bildschirmtastatur-Markierung;
  P31 Hausmarke; P33 Intro kürzen (Flugweg).

**Bewusst nicht umgesetzt:**
- P26 Kamera im Prolog sperren: der Besitzer wollte drei Ansichten und Zoom frei; die Kamera-Hinweise der Geschichte
  stellen die Ansicht wieder her.
- Schüsse nach dem Aufheben: im Prolog gibt es keinen Schläger.
- P42 Begleitung bei fernem Zuhause: nur eigene Zeile („Ich fahr nur kurz zum Boni.“); Entscheidung des Besitzers offen.

## 8. Technische Tests
`npm run assets:check` 0 Fehler · `precache:check` aktuell · 438 Unit-Tests grün (auch mit TZ=UTC) · 32 Browser-Tests
grün (6,7 min, Software-Rendering). Durchlauf Startmenü → „ENDE DES PROLOGS“ ohne Seitenfehler; in der Konsole nur die
gesperrten Google-Kacheln und Leistungsmeldungen des Testbrowsers.

## 9. Visuelle und erzählerische Nachprüfung
31 Bilder des Durchlaufs (lokal), verglichen mit Phase A: Fund, Stille, Heimweg und Heimkehr deutlich stärker; Grau-Bild
der Erwachsenen stimmig. Ob die Inszenierung **wirkt** – Tempo, Stille, Klang, Gefühl –, kann nur ein Spieldurchlauf des
Besitzers und am besten mit Kindern zeigen.

## 10. Verbleibend
Welle 2 (oben), die Abnahme durch den Besitzer, Messung auf echten Geräten, Hörprobe.
