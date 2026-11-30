# BORSTENBOOM! – „Tauwetter – Das Hockeyherz von Hannover“

Browserspiel (Vanilla-JS, ES-Module, **kein Build-Schritt**), Inlinehockey der Boni Borstentiere in einer fotorealistischen 3D-Welt von Hannover. Oberfläche und Doku auf Deutsch; mit dem Besitzer Deutsch sprechen.

## Einstieg
- Spielen lokal: `python3 serve.py` bzw. Vorschau `game` aus `.claude/launch.json`; Einstieg `welt.html`, Halle `index.html`.
- Architektur: `docs/ARCHITECTURE.md`, Welt: `docs/WORLD_ARCHITECTURE.md`, Plan: `docs/ROADMAP.md`, Entscheidungen: `docs/DECISIONS.md`.
- Regeln des Sports: `RULES.md` (Werte nur mit Regelnummer).

## Prüfen vor jedem Commit
`npm run assets:check && npm run precache:check && npm test` – bei sichtbaren Änderungen zusätzlich `npm run test:e2e`. Neue Spieldateien in `sw-files.js` eintragen (`precache:check` meldet es).

## Feste Regeln
- `docs/familie/` und Namen/Adresse der Kinder bleiben auf dem Gerät – nie committen, nie in Code oder Commit-Text.
- Keine Schlüssel/Tokens im Repo, in Logs oder Linear-Issues.
- Oberfläche aufgeräumt: nichts Neues auf dem Bildschirm ohne festen Platz.
- Grafik/Assets wählt der Besitzer; Kunst entsteht über SpriteCook.

## Zusammenarbeit mehrerer Agenten
Wer welche Arbeit macht, mit welchem Konto/Modell und in welchem Worktree: `docs/AGENT_WORKFLOW.md`. Zwei Rollen: der Entwicklungs-Thread in `~/Hockey-Max` setzt um, integriert und pusht als einziger; der Governance-Thread macht Architektur, Regeln und Befunde (Linear), ändert aber nichts im Spiel-Repo. Aufgaben stehen in Linear (Team KRA, Projekt Tauwetter). Arbeite nur in den Dateien, die deine Aufgabe dir zuweist.
Teilsysteme, Spezialisten (`.claude/agents/`, je mit Gedächtnis in `.claude/agent-memory/`), Dateibesitz und Verträge: `docs/agenten/` (Einstieg `AGENT_ARCHITECTURE.md`). Gemeinsame Dateien und Verträge nie still ändern.
