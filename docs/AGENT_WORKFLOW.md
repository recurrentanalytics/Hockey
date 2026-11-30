# Arbeitsweise mit mehreren Agenten und Konten

Kurzfassung: Der Hauptagent (Claude Max, Desktop-App, `~/Hockey-Max`) ist Architekt und Integrator. Andere Konten und die API liefern zusätzliche, getrennt abgerechnete Arbeitskraft. Geteilt werden nur Git, die Doku und die Aufgabendateien.

- Pools und Zugänge: [orchestration/RESOURCE_POOLS.md](../orchestration/RESOURCE_POOLS.md)
- Welche Aufgabe wohin: [orchestration/ROUTING_RULES.md](../orchestration/ROUTING_RULES.md)
- Kosten: [orchestration/BUDGETS.md](../orchestration/BUDGETS.md)
- Warteschlange und Vorlage: [orchestration/TASK_QUEUE.md](../orchestration/TASK_QUEUE.md)

## Ablauf einer Aufgabe

1. **A legt an:** Datei nach Vorlage in `orchestration/tasks/pending/`, Eintrag in `TASK_QUEUE.md`.
2. **Start:** Datei nach `active/`, Zeile in `ACTIVE_WORK.md`. Für B/C legt A den Worktree an (unten) und nennt dem Besitzer den Startbefehl.
3. **Arbeit:** Der Arbeiter ändert nur „Darf ändern“, führt die Abnahme aus, füllt „Übergabe“ aus. Arbeiter aus B/C committen auf ihren Aufgaben-Branch, **pushen nie** auf `claude/inline-hockey-game-v0a0yo`.
4. **Review:** Datei nach `review/`. A (oder Subagent `pruefer`, bei großen Stücken ein anderes Konto) prüft den Diff.
5. **Integration (nur A):** in `~/Hockey-Max` mergen, volle Prüfkette, Commit, Push nach den Projektregeln. Datei nach `completed/`, Worktree entfernen.

## Git-Konventionen

- `~/Hockey` – Original (`claude/inline-hockey-game-v0a0yo`), nicht anfassen.
- `~/Hockey-Max` – Integration, Branch `work/max-development`, nur Pool A.
- `~/Hockey-Pro` – `work/pro-review`, Pool B1 für unabhängige Reviews.
- Aufgaben: Branch `task/T-NNN-kurzname`, Worktree `~/Hockey-T-NNN`, abgezweigt vom aktuellen `work/max-development`:
  ```bash
  git -C ~/Hockey-Max worktree add ~/Hockey-T-NNN -b task/T-NNN-kurzname work/max-development
  ```
  Danach `npm ci` im neuen Worktree (`node_modules` ist nicht geteilt). Aufräumen: `git worktree remove ~/Hockey-T-NNN`.
- Kein `git stash` ohne eindeutigen Namen (der Stash ist über alle Worktrees geteilt). Kein Force-Push. Bei abgelehntem Push: fetch und merge.
- Vor dem Merge: `git merge --no-commit --no-ff task/…` und Konflikte prüfen; bei Konflikten in Dateien außerhalb von „Darf ändern“ zurückweisen.
- `docs/familie/` steht in der lokalen Ausschlussliste (`.git/info/exclude`) und taucht in keinem Worktree als neue Datei auf.

## Pool B starten (anderes Konto)

Im Terminal, im Aufgaben-Worktree:
```bash
cd ~/Hockey-T-NNN && claude-pro
```
Erste Nachricht: „Arbeite `orchestration/tasks/active/T-NNN-….md` ab.“ Die Spezialisten aus `.claude/agents/` stehen dort ebenfalls zur Verfügung, weil sie im Repo liegen.

## Pool C einrichten (OpenCode, API) – einmalig

1. Installieren (der Besitzer selbst): `brew install sst/tap/opencode` oder `npm i -g opencode-ai`.
2. In der Claude Console einen Workspace für BORSTENBOOM mit **Ausgabenlimit 100 USD/Monat** anlegen und dort einen API-Schlüssel erzeugen.
3. Schlüssel in den macOS-Schlüsselbund und beim Start als Umgebungsvariable setzen, nie in eine Datei im Repo:
   ```bash
   security add-generic-password -a "$USER" -s borstenboom-anthropic-api -w
   ```
   ```bash
   export BORSTENBOOM_ANTHROPIC_API_KEY="$(security find-generic-password -a "$USER" -s borstenboom-anthropic-api -w)"
   ```
4. **Nicht** `opencode auth login` → „Claude Pro/Max“ wählen – das würde ein Abo statt des API-Guthabens belasten. `opencode.json` liest nur `BORSTENBOOM_ANTHROPIC_API_KEY` und setzt die API-Adresse fest (falls in der Shell ein fremdes `ANTHROPIC_BASE_URL` gesetzt ist).
5. Start im Aufgaben-Worktree: `opencode`, Agent `umsetzer` (Tab) oder `@forscher` / `@pruefer` / `@qa`. Kosten nach jeder Sitzung in `BUDGETS.md` eintragen.

## Übergabe-Format

Fünf Zeilen im Abschnitt „Übergabe“ der Aufgabendatei: getan / geänderte Dateien / Prüfungen mit Ergebnis / Kosten oder Kontingent / offene Punkte. Keine Logs, keine Dateiinhalte.
