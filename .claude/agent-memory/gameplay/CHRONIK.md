# Chronik: gameplay (Hockey, Halle, Eingabe)

Einstiegsüberblick, Stand 30.11.2026 (Spiel-Stand 150). Erstellt von der Leitung aus der Git-Geschichte; Zahlen =
Commits, die Dateien dieses Teilsystems berühren (`docs/agenten/FILE_OWNERSHIP.md`).

```text
Commits je Tag
26.11.  █████████ 28
27.11.  ██████ 17
28.11.  ██ 7
29.11.  █████ 14
30.11.  ██ 5
```

```mermaid
timeline
    title gameplay – Hockey, Halle, Eingabe
    26.11. : Engine, Halle, Puck, Schüsse, Torhüter, Turnier, deutsche Oberfläche
    27.11. : Boni-Platz 3 gegen 3 mit Torhütern, Trikot der Borstentiere
    28.11. : Spiel direkt vom Platz; altes Intro entfernt
    29.11. : Spielmenü auf einer Seite (Stand 77), Hockeyfiguren aus der Bibliothek
    30.11. : Logo in der Halle (Stand 143); tote Aufrufe `onGoal` und `zoomLock` entfernt (erster Querschnittsauftrag)
```

**Jetzt:** Die Halle ist der älteste und solideste Teil. `scenes/rink.js` und `input/*` haben keine Unit-Tests.

**Als Nächstes:** Das Spiel in der Geschichte (Kapitel 2 – Tore bringen Farbe); später das Turnier in der Welt.
