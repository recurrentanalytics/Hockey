# Chronik: geo (Geodaten und Hannover)

Einstiegsüberblick, Stand 30.11.2026 (Spiel-Stand 150). Erstellt von der Leitung aus der Git-Geschichte; Zahlen =
Commits, die Dateien dieses Teilsystems berühren (`docs/agenten/FILE_OWNERSHIP.md`).

```text
Commits je Tag
26.11.  █ 4
27.11.  ███ 10
28.11.  ██ 5
29.11.  ██ 5
30.11.  ███ 10
```

```mermaid
timeline
    title geo – Geodaten und Hannover
    26.11. : 3D-Stadt aus dem LGLN-Oberflächenmodell, Platzmodell
    27.11. : Vektordaten des Bonifatiusplatzes (ALKIS, OSM), Abruf reproduzierbar
    28.11. : echte Dächer aus LoD2; Ortsbeschreibung `ort.js`
    29.11. : weiße Stadt als Architekturmodell, 1,5 km um den Boni (Stand 125)
    30.11. : Flug über Hannover; ganz Hannover als weiße Stadt (Stand 149); alle Adressen, Schulen, Kitas, Haltestellen (Stand 150)
```

**Jetzt:** Solide und reproduzierbar. 13 Kacheln am Stadtrand liefert das LGLN nicht; `adressen.py` und `einrichtungen.py` haben keinen eigenen Test.

**Als Nächstes:** Orte für die nächsten Kapitel – Eilenriede, Zoo, Rathausplatz, Bahnhof, Eisfläche auf dem Maschsee.
