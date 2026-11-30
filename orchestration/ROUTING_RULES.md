# Routing-Regeln

Gilt nur für **substanzielle** Aufgaben. Alles, was ein paar Werkzeugaufrufe erledigen, macht der Entwicklungs-Thread selbst – ohne Issue, ohne Agent.

## Entscheidung in fünf Fragen

1. **Braucht es Aufsicht im Dialog** mit dem Besitzer (Geschmack, Spielgefühl, Bildwahl)? → **A**, selbst.
2. **Architektur, Integration, schwer zu greifender Fehler, Rendering-/Geo-Kern?** → **A**, Opus.
3. **Reines Lesen/Suchen/Zusammenfassen** (keine Änderung)? → A-Subagent `forscher` (Haiku) wenn das Ergebnis jetzt gebraucht wird; sonst **C** (Haiku).
4. **Klar umrissene Änderung mit Tests als Abnahme**, eigene Dateien, kein Zeitdruck? → **C** (Sonnet) bis ~2 USD; größer oder heikler → **B**.
5. **Großes, unabhängiges Stück** (Feature, Umbau, Zweitmeinung zur Architektur)? → **B** in eigenem Worktree.

## Modellwahl

| Arbeit | Modell | Preis in/out je 1 Mio. Token |
|---|---|---|
| Architektur, Integration, schwere Fehler | Opus 5.5 (`claude-opus-5-5`) | 4 / 20 USD |
| Umsetzung, Tests, Review | Sonnet 5.5 (`claude-sonnet-5-5`) | 2 / 10 USD |
| Suchen, Lesen, Bestandslisten, Doku-Abgleich | Haiku 5.5 (`claude-haiku-5-5`) | 0,10 / 0,50 USD |

Nie automatisch das stärkste Modell. Hochstufen erst, wenn das günstigere Ergebnis nachweislich nicht reicht – und das im Linear-Issue vermerken.

## Parallelität

- Normal höchstens **2** gleichzeitig laufende Arbeiter (über alle Pools zusammen), bei wirklich unabhängigen großen Aufgaben höchstens **4**.
- Vorher: Abhängigkeiten klären, **Dateibesitz** festlegen (Feld „Darf ändern“ im Issue), eigenen Worktree anlegen, Integrator ist immer der Entwicklungs-Thread (A).
- Zwei Arbeiter ändern nie dieselbe Datei. Gemeinsam genutzte Knoten (`src/welt/rahmen.js`, `welt.html`, `sw-files.js`, `css/`) gehören während einer Aufgabe genau einem Arbeiter.
- Parallel ist nicht automatisch billiger: jeder Arbeiter liest den Kontext neu ein.
