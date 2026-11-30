# Chronik: qa (Tests und Qualität)

Einstiegsüberblick, Stand 30.11.2026 (Spiel-Stand 150). Erstellt von der Leitung aus der Git-Geschichte; Zahlen =
Commits, die Dateien dieses Teilsystems berühren (`docs/agenten/FILE_OWNERSHIP.md`).

```text
Commits je Tag
26.11.   0
27.11.  ███████ 21
28.11.  ███████████████████ 56
29.11.  █████████████████ 52
30.11.  ████████ 23
```

```mermaid
timeline
    title qa – Tests und Qualität
    27.11. : Playwright-Tests (Halle, Boni, 3D-Welt) und GitHub Actions
    28.11. : Prüfungen für Geodaten und die Offline-Liste
    29.11. : Leistungsmessung und echte Geräte (Stand 80–84); Umschalten auf Three.js (Stand 123)
    30.11. : Browser-Test vom Prolog bis Kapitel 1; Tests mit sieben Familien; Vertragstest für die Brücke Halle–Welt
```

**Jetzt:** 386 Unit-Tests und 29 Browser-Tests, alle grün. Browser-Tests in Software-Rendering sind langsam und wackeln gelegentlich.

**Als Nächstes:** Formtests für die Verträge V2, V4, V13; die Tests der alten Welt abbauen.
