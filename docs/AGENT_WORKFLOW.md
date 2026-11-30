# Arbeitsweise mit mehreren Agenten und Konten

Kurzfassung: Der Entwicklungs-Thread (Claude Max, Desktop-App, `~/Hockey-Max`) setzt um und ist der einzige Integrator; der Governance-Thread (ebenfalls Max) macht Architektur, Regeln und Befunde, aber keine Änderungen am Spiel-Repo (Rollen: `orchestration/RESOURCE_POOLS.md`). Andere Konten und die API liefern zusätzliche, getrennt abgerechnete Arbeitskraft. Geteilt werden nur Git, die Doku und **Linear** (Workspace `krawalker`, Team KRA, Projekt Tauwetter).

- Pools und Zugänge: [orchestration/RESOURCE_POOLS.md](../orchestration/RESOURCE_POOLS.md)
- Welche Aufgabe wohin: [orchestration/ROUTING_RULES.md](../orchestration/ROUTING_RULES.md)
- Kosten: [orchestration/BUDGETS.md](../orchestration/BUDGETS.md)

## Ablauf einer Aufgabe

Linear ist die einzige Aufgabenliste. Status: Triage (Idea Inbox) → Backlog / Research Needed → Ready → In Progress → Review → Done; daneben Blocked und Parked. Eine Idee wird erst **Ready**, wenn der Besitzer sie freigibt – Agenten legen höchstens Vorschläge in Triage an. Issues mit Befunden aus dem Governance-Thread kommen auf Ready und gehen an den Entwicklungs-Thread.

1. **Issue (A):** Beschreibung nach der Vorlage unten, Labels Projekt, Art, Pool, Risiko; Priorität mit Linears eigener Priorität.
2. **Start:** Status In Progress. Für B/C legt A den Worktree an (unten) und nennt dem Besitzer den Startbefehl.
3. **Arbeit:** Der Arbeiter ändert nur „Darf ändern“, führt die Abnahme aus und schreibt die Übergabe als Kommentar ins Issue. Arbeiter aus B/C committen auf ihren Aufgaben-Branch, **pushen nie** auf `claude/inline-hockey-game-v0a0yo`.
4. **Review:** Status Review. A (oder Subagent `pruefer`, bei großen Stücken ein anderes Konto) prüft den Diff.
5. **Integration (nur der Entwicklungs-Thread):** in `~/Hockey-Max` mergen, volle Prüfkette, Commit (Issue-ID im Text, z. B. `KRA-12`), Push nach den Projektregeln. Status Done, Worktree entfernen.

Agenten legen Issues nur in **Triage** an; nach Ready schiebt nur der Besitzer.

Pool-C-Arbeiter (OpenCode) haben keinen Linear-Zugang: A kopiert den Issue-Text in die Sitzung und trägt die Übergabe zurück.

### Vorlage für die Issue-Beschreibung

```markdown
**Ziel:** <ein Satz>
**Pool / Modell:** A | B1 | B2 | C – opus | sonnet | haiku
**Warum dieser Pool:** <ein Satz, Regel aus orchestration/ROUTING_RULES.md>
**Kostendeckel (nur C):** <USD>
**Branch / Worktree:** task/KRA-NN-kurzname in ~/Hockey-KRA-NN
**Lesen:** <Pfade>
**Darf ändern:** <Pfade – alles andere ist tabu>
**Ergebnis:** <was abgegeben wird>
**Abnahme:** <Prüfungen, die grün sein müssen>
```

## Git-Konventionen

- `~/Hockey` – Original (`claude/inline-hockey-game-v0a0yo`), nicht anfassen.
- `~/Hockey-Max` – Integration, Branch `work/max-development`, nur Pool A.
- `~/Hockey-Pro` – `work/pro-review`, Pool B1 für unabhängige Reviews.
- Aufgaben: Branch `task/KRA-NN-kurzname`, Worktree `~/Hockey-KRA-NN`, abgezweigt vom aktuellen `work/max-development`:
  ```bash
  git -C ~/Hockey-Max worktree add ~/Hockey-KRA-NN -b task/KRA-NN-kurzname work/max-development
  ```
  Danach `npm ci` im neuen Worktree (`node_modules` ist nicht geteilt). Aufräumen: `git worktree remove ~/Hockey-KRA-NN`.
- Kein `git stash` ohne eindeutigen Namen (der Stash ist über alle Worktrees geteilt). Kein Force-Push. Bei abgelehntem Push: fetch und merge.
- Vor dem Merge: `git merge --no-commit --no-ff task/…` und Konflikte prüfen; bei Konflikten in Dateien außerhalb von „Darf ändern“ zurückweisen.
- `docs/familie/` steht in der lokalen Ausschlussliste (`.git/info/exclude`) und taucht in keinem Worktree als neue Datei auf.

## Pool B starten (anderes Konto)

Im Terminal, im Aufgaben-Worktree:
```bash
cd ~/Hockey-KRA-NN && claude-pro
```
Erste Nachricht: „Arbeite Linear-Issue KRA-NN ab.“ (Linear-MCP ist im Profil eingetragen; einmal `/mcp` → linear anmelden.) Die Spezialisten aus `.claude/agents/` stehen dort ebenfalls zur Verfügung, weil sie im Repo liegen.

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

Fünf Zeilen als Kommentar im Linear-Issue: getan / geänderte Dateien / Prüfungen mit Ergebnis / Kosten oder Kontingent / offene Punkte. Keine Logs, keine Dateiinhalte.
