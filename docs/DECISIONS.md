# Entscheidungen

Kurz: Datum – Entscheidung – Grund. Ältere Spielentscheidungen stehen in `HANDOVER.md` (Abschnitt 2) und `docs/ROADMAP.md`; hier nur, was danach dazukommt.

| Datum | Entscheidung | Grund |
|---|---|---|
| 2026-11-30 | Arbeit wird über Ressourcenpools verteilt (A Max = Architekt/Integrator, B weitere Claude-Code-Konten, C API über OpenCode); Details in `docs/AGENT_WORKFLOW.md` | mehr Kapazität ohne doppelte Kosten oder Dateikonflikte |
| 2026-11-30 | Spezialisten einmal in `.claude/agents/` definiert; OpenCode verweist per `{file:…}` auf dieselben Texte | keine doppelten Agentendefinitionen |
| 2026-11-30 | OpenCode nutzt nur einen API-Schlüssel aus `BORSTENBOOM_ANTHROPIC_API_KEY`, kein Abo-Login | API-Guthaben und Abos getrennt halten |
| 2026-11-30 | Arbeiter aus B/C arbeiten in eigenem Worktree `~/Hockey-KRA-NN`, integriert wird nur in `~/Hockey-Max` | keine gleichzeitigen Änderungen an denselben Dateien |
| 2026-11-30 | Aufgaben laufen in **Linear** (Workspace `krawalker`, Team KRA, Projekt Tauwetter, früher BORSTENBOOM); die dateibasierte Warteschlange `orchestration/tasks/` ist gestrichen | ein einziges Aufgabensystem, auch vom Handy aus nutzbar |
| 2026-11-30 | Teilsysteme mit je einem Besitzer und Spezialisten; neu **story**, **ui**, **audio**, **art**; welt ohne die Geschichte, rendering ohne Halle-Spielwelt; Details `docs/agenten/` | jede Datei ein Besitzer, kein Wiederentdecken der Architektur |
| 2026-11-30 | Dauerhaftes Wissen je Spezialist über `memory: project` (`.claude/agent-memory/<name>/MEMORY.md`, im Repository); forscher und pruefer ohne Gedächtnis, damit sie nur lesen | Gedächtnis gibt Schreibrechte; Lese-Rollen bleiben rein |
| 2026-11-30 | **Keine Agent Teams** (experimentell, ohne Wiederaufnahme); dauerhafte Fäden über benannte Sitzungen (`claude -n … --agent … --worktree …`, `--resume`) | belegte, wiederaufnehmbare Mechanismen statt experimenteller |
| 2026-11-30 | Verträge V1–V16 (`docs/agenten/INTERFACE_CONTRACTS.md`) ändern sich nur über die Leitung; Pfadregel `.claude/rules/gemeinsame-dateien.md` erinnert daran | stille Brüche an `welt3.js`, `BONI_3D`, Testhaken vermeiden |
