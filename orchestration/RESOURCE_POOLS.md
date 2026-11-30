# Ressourcenpools

Jeder Pool hat eigenen Login, eigenes Kontingent, eigenen Verlauf. Nichts davon wird geteilt; geteilt werden nur Git, die Dokumente und Linear.

| Pool | Was | Wie gestartet | Arbeitsort | Abrechnung |
|---|---|---|---|---|
| **A** – Claude Max | Desktop-App, Code-Tab (zwei Rollen, unten) | Claude-App | Entwicklung: `~/Hockey-Max`, Branch `work/max-development` | Max-Abo |
| **B1** – Profil `claude-pro` | eigenes Konto, CLI | `claude-pro` (Alias in `~/.zshrc`, `CLAUDE_CONFIG_DIR=~/.claude-pro`) | `~/Hockey-Pro` (`work/pro-review`) oder ein eigener Worktree je Aufgabe | eigenes Abo |
| **B2** – Profil `claude-max` | eigenes Konto, CLI | `claude-max` (Alias, `CLAUDE_CONFIG_DIR=~/.claude-max`) | eigener Worktree je Aufgabe | eigenes Abo |
| **C** – Claude-API über OpenCode | Claude-Console-Organisation, API-Guthaben ~100 USD/Monat | `opencode` im Terminal (noch nicht installiert, siehe `docs/AGENT_WORKFLOW.md`) | eigener Worktree je Aufgabe | API, nach Token |

**Achtung:** `claude` im Terminal mit dem Standardprofil `~/.claude` meldet „API Usage Billing“ – es zählt damit zu **C** (API-Guthaben), nicht zu A. Die Desktop-App ist A.

## Zwei Rollen in Pool A (Festlegung des Besitzers, 30.11.2026)

- **Entwicklungs-Thread** (Hauptagent, Integrator): die Sitzung in `~/Hockey-Max` mit ihren Subagenten. Setzt Issues um,
  testet, integriert und pusht – als einzige. Arbeiter aus B und C liefern auf `task/KRA-NN-…`; er prüft und integriert.
- **Governance-Thread** (Systemsitzung): Architektur, Regeln, Abläufe, Doku, lesende Prüfungen; legt Linear-Issues mit
  Befunden an und übergibt sie auf Ready. Kein Eingriff in Spielcode, Assets oder das Spiel-Repo.

Ausführlich im Vault (`Werkstatt/System/AGENTEN.md`).

## Grenzen, die nicht verhandelbar sind

- Der Entwicklungs-Thread (A) steuert B und C **nicht** direkt. Er legt Linear-Issues an; der Besitzer startet die Sitzung im anderen Profil oder in OpenCode und nennt ihr das Issue.
- Kein automatischer Kontowechsel, kein Umgehen von Nutzungsgrenzen.
- Schlüssel nur in Umgebungsvariablen oder im Schlüsselbund, nie in Repo, Linear-Issue, Log oder Commit.
- API-Guthaben bezahlt keine Abo-Nutzung und umgekehrt.
- OpenCode meldet sich **mit API-Schlüssel** an, nicht mit dem Claude-Pro/Max-Login (OpenCode bietet beides an).

## Wofür welcher Pool

- **A, Entwicklung:** schwierige Fehler, kritische Umsetzung, Integration, Endprüfung, Status der Issues. Subagenten (`.claude/agents/`) laufen auf A-Kontingent.
- **A, Governance:** Architektur und Regeln, Befunde, neue Issues (Ready).
- **B:** abgeschlossene Features, größere Umbauten, unabhängige Reviews, Gegenentwürfe – in eigenem Worktree.
- **C:** Erkunden, Doku lesen, Tests schreiben, Routineumsetzung, Zweitreview, Recherche – mit Kostendeckel je Aufgabe.

Routing: [ROUTING_RULES.md](ROUTING_RULES.md). Budget: [BUDGETS.md](BUDGETS.md).
