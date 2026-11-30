# Gedächtnis: geo

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Ursprung und Achsen: `locations/boni/geo/rahmen.json`; lokale Meter [Ost, Nord] um den Platz.
- Anflug: `locations/boni/flugweg.js` (Eilenriede, Zoo, Maschsee, Rathaus-Runde, …), `src/welt/anflug.js`, Ende 125,5 s.
- Ganz Hannover: `tools/stadt/ganzestadt.py` (113 920 Häuser als Blöcke, 209 Kacheln); Korridor: `fernstadt.py`.
- Hannover-Daten der Geschichte (mit story): `tools/ort/{adressen,einrichtungen}.py` → `locations/boni/hannover/` (ALKIS CC BY 4.0, OSM ODbL).
- Rohdaten liegen außerhalb des Repositorys (Scratchpad), nie einchecken. Google-3D-Kacheln nie dauerhaft speichern.
