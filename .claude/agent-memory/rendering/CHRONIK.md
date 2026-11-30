# Chronik: rendering (Darstellung und Leistung)

Einstiegsüberblick, Stand 30.11.2026 (Spiel-Stand 150). Erstellt von der Leitung aus der Git-Geschichte; Zahlen =
Commits, die Dateien dieses Teilsystems berühren (`docs/agenten/FILE_OWNERSHIP.md`).

```text
Commits je Tag
26.11.  ███ 10
27.11.  ███████ 21
28.11.  █████████████████ 51
29.11.  █████████████████████ 64
30.11.  █████ 16
```

```mermaid
timeline
    title rendering – Darstellung und Leistung
    26.11. : Pixelstil der Halle; das Spiel auf dem echten Boni über der 3D-Ansicht
    27.11. : Bäume aus der Kronenhöhenkarte, Platzmodell mit Zaun und Toren
    28.11. : Architektur-Bibliothek, Schatten, fallendes Laub
    29.11. : Umzug auf Three.js (Stand 96–123), Anflug aus dem All, Vorgebackenes (Stand 117)
    30.11. : graue Welt unter Schnee; Sturm im Prolog; Anflug über Eilenriede und Rathauskuppel (Stand 144); ganz Hannover (Stand 149, mit geo)
```

**Jetzt:** Solide. `welt3.js` ist ein Block von 1 120 Zeilen (Leitung); die ganze Stadt lädt in Software-Rendering langsam.

**Als Nächstes:** Leistung mit ganz Hannover messen; ein Effekt für „die Farbe kehrt zurück“.
