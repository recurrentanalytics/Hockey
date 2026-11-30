# Agenten-Architektur von TAUWETTER

Stand 30.11.2026 (Stand 150 des Spiels). Grundlage: Bestandsaufnahme des Repositorys (`SUBSYSTEM_MAP.md`) und die
geprüften Fähigkeiten von Claude Code 2.1.332 (Quellen: code.claude.com, Seiten sub-agents, agent-teams, sessions,
worktrees, cross-session-messaging, memory). Wer welches Konto und welchen Worktree nutzt, steht weiter in
[`../AGENT_WORKFLOW.md`](../AGENT_WORKFLOW.md); dieses Dokument ergänzt es um die **Teilsysteme und ihre Spezialisten**.

## Die Ordnung in einem Satz

Eine Leitung (`lead`, die Hauptsitzung mit Claude Max) kennt das ganze Spiel und führt zusammen; elf Spezialisten
kennen je ein Teilsystem, haben ein eigenes dauerhaftes Notizbuch und arbeiten nur in ihren Dateien; gemeinsame
Dateien und Verträge ändert nur, wer sie besitzt, und nie ohne die Leitung.

## Welche Mechanismen tragen (und welche nicht)

| Mechanismus | Was er leistet | Einsatz hier |
|---|---|---|
| **Subagenten** (`.claude/agents/*.md`) | eigener Kontext, eigener Prompt, eigene Werkzeuge und Modellwahl; erbt die Unterhaltung der Leitung **nicht** | jeder Spezialist ist ein Subagent |
| **Gedächtnis je Agent** (`memory: project`) | `MEMORY.md` in `.claude/agent-memory/<name>/` lädt beim Start (die ersten 200 Zeilen), der Agent pflegt es selbst; liegt im Repository | das **dauerhafte Arbeitswissen** jedes Spezialisten |
| **Fortsetzen** (`SendMessage` an die Agenten-ID) | ein Spezialist arbeitet mit seinem ganzen Verlauf weiter, auch nach einem Neustart derselben Sitzung | Folgeaufgaben innerhalb einer Leitungssitzung |
| **Benannte Sitzungen** (`claude -n <name>`, `claude --resume <name>`) | ein **dauerhafter Gesprächsfaden** je Teilsystem, Tage später wieder aufnehmbar | große, lange Arbeiten eines Spezialisten (eigene Sitzung, eigener Worktree) |
| **Worktrees** (`claude --worktree`, `isolation: worktree`) | getrennte Arbeitskopie auf eigenem Zweig | jede gleichzeitige Code-Arbeit |
| **Nachrichten zwischen Sitzungen** (`ListAgents`, `SendMessage`) | Sitzungen auf diesem Rechner schreiben einander (über einen lokalen Socket); Nachrichten sind keine Zustimmung | Rückfragen und Übergaben zwischen Leitung und Spezialisten-Sitzung |
| **Pfadregeln** (`.claude/rules/*.md` mit `paths:`) | Hinweise, die erst laden, wenn eine passende Datei berührt wird | Besitz-Hinweis an heißen gemeinsamen Dateien |
| **Agent Teams** | Mannschaft mit gemeinsamer Aufgabenliste und Postfach | **nicht genutzt**: experimentell, standardmäßig aus, lässt sich nicht mit `/resume` wiederaufnehmen |

Nicht belegt und deshalb **nicht** versprochen: dass eine Sitzung unter einem Konto (Max) eine Sitzung unter einem
anderen Konto (Pro) steuern oder ihr schreiben kann. Konten bleiben getrennt; Übergaben laufen über Git und die
Aufgabe (Linear), wie in `AGENT_WORKFLOW.md`.

## Hierarchie

```mermaid
graph TD
  L[lead · Hauptsitzung, Claude Max<br/>Architektur, Verträge, Integration, Push]
  subgraph Spezialisten
    ST[story] --- UI[ui] --- AU[audio] --- AR[art]
    RE[rendering] --- WE[welt] --- GE[geo] --- GA[gameplay]
  end
  subgraph Prüfung
    QA[qa] --- PR[pruefer] --- FO[forscher]
  end
  L --> Spezialisten
  L --> Prüfung
  Spezialisten -. Rückfrage, Vertragsänderung .-> L
```

- Die **Leitung** setzt Aufgaben auf (Besitzer, Betroffene, gemeinsame Dateien, Erwartung, Tests), gibt sie an den
  Besitzer, lässt prüfen und führt zusammen. Sie baut selbst nur, was mehrere Teilsysteme gleichzeitig verdrahtet
  (vor allem `welt3.js`-Verträge), und die Shell (Offline-Liste, Android, Startseite).
- **Spezialisten** bauen und testen in ihren Dateien (`FILE_OWNERSHIP.md`) und pflegen ihr Gedächtnis.
- **qa** hält die Prüfkette und die Browser-Tests; **pruefer** urteilt unabhängig über einen Diff; **forscher** liest
  und sucht billig. Keiner der drei baut Spielfunktionen.

## Kontext: was ein Spezialist bekommt

Kein Spezialist erbt die Unterhaltung der Leitung. Er startet mit:

1. seiner Definition (`.claude/agents/<name>.md`: Rolle, Dateien, Verträge, Tests, Eskalation, kurz),
2. `CLAUDE.md` (globale Regeln, unter 40 Zeilen),
3. seinem Gedächtnis (`.claude/agent-memory/<name>/MEMORY.md`: Stand, offene Punkte, gelernte Fallen),
4. dem **Auftrag** der Leitung (Ziel, Dateien, Abnahme). Alles Weitere liest er bei Bedarf: `SUBSYSTEM_MAP.md`,
   `INTERFACE_CONTRACTS.md`, die Fachdoku seines Teilsystems.

So bleibt der Kontext klein, und das Wissen liegt in Dateien statt in Gesprächsverläufen.

## Parallelität und Mittel

- Normal höchstens **zwei** bauende Spezialisten gleichzeitig, bei großen, wirklich getrennten Aufgaben bis zu vier;
  lesende Prüfungen (forscher, pruefer) zusätzlich, wenn das Budget es erlaubt.
- Bauende Arbeit, die gleichzeitig mit anderer läuft, bekommt einen **Worktree**; lesende nie.
- Modelle: Spezialisten `sonnet`, forscher `haiku`, die Leitung Opus in der Hauptsitzung. Welches Konto (Max, Pro,
  OpenCode/API) eine Aufgabe bekommt, regeln `orchestration/RESOURCE_POOLS.md` und `ROUTING_RULES.md`.

## Die Dokumente

| Dokument | Inhalt |
|---|---|
| [`SUBSYSTEM_MAP.md`](SUBSYSTEM_MAP.md) | die 15 Teilsysteme, ihre Abhängigkeiten, die heißen Dateien |
| [`AGENT_ROSTER.md`](AGENT_ROSTER.md) | die Spezialisten: wofür, warum, welches Modell, welches Gedächtnis |
| [`FILE_OWNERSHIP.md`](FILE_OWNERSHIP.md) | Pfad → Besitzer, gemeinsame Dateien |
| [`INTERFACE_CONTRACTS.md`](INTERFACE_CONTRACTS.md) | die Verträge zwischen Teilsystemen (V1–V16) und wer sie ändern darf |
| [`AGENT_COORDINATION.md`](AGENT_COORDINATION.md) | Auftrag, Status, Vertragsänderung, Konflikt, Abnahme |
| [`SUBSYSTEM_STATUS.md`](SUBSYSTEM_STATUS.md) | Reife, Tests, bekannte Probleme je Teilsystem |
| [`AGENT_OPERATIONS.md`](AGENT_OPERATIONS.md) | starten, fortsetzen, Gedächtnis ansehen, prüfen, neue Agenten anlegen |
