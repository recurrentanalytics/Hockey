# Betrieb der Agenten

Wie man mit den Spezialisten arbeitet (Claude Code 2.1.x). Konten, Pools und Worktree-Befehle: `../AGENT_WORKFLOW.md`.

## Einen Spezialisten beauftragen (in der Hauptsitzung)

In der Leitungssitzung (Desktop-App oder Terminal im Ordner des Spiels) genügt ein Satz:

> „Lass **story** … tun.“ · „Frag **forscher**, wo …“ · „**pruefer**, prüf den Diff von …“

Die Leitung startet den Subagenten mit einem Auftrag nach `AGENT_COORDINATION.md`. Er sieht nicht die Unterhaltung,
nur seine Definition, `CLAUDE.md`, sein Gedächtnis und den Auftrag. Seine Antwort ist die Übergabe (fünf Zeilen).

**Fortsetzen:** Die Leitung schreibt demselben Spezialisten später weiter (`SendMessage` an seine Agenten-ID); er hat
seinen ganzen Verlauf. Nach einem Neustart der Hauptsitzung (`claude --resume <name>`) geht das weiter, solange es
dieselbe Sitzung ist.

## Ein Spezialist mit eigenem, dauerhaftem Faden

Für große Arbeiten, die Tage dauern, bekommt ein Spezialist eine **eigene benannte Sitzung** in einem eigenen
Worktree. Im Terminal, im Spiel-Ordner:

```bash
claude -n tauwetter-story --worktree story --agent story
```

Später weiter:

```bash
claude --worktree story --resume tauwetter-story --agent story
```

- `--agent <name>` macht die Sitzung zum Spezialisten (seine Definition gilt für die ganze Sitzung; in Claude Code
  2.1.332 vorhanden, `claude --help`). Nicht geprüft: ob die Rolle beim `--resume` ohne erneutes `--agent` erhalten
  bleibt; sicherheitshalber beim Fortsetzen `--agent story` wieder angeben.
- In der Desktop-App: eine neue Sitzung im Ordner des Spiels, als Titel `tauwetter-story`; sie bleibt in der
  Seitenleiste und ist jederzeit wieder offen.
- Mit der Leitung reden: Sitzungen auf diesem Rechner schreiben einander (`ListAgents`, `SendMessage`). Eine
  Nachricht ist keine Zustimmung und kann keine Rechte ändern.
- Nicht zwei Prozesse auf denselben Faden setzen (`--resume` zweimal gleichzeitig verliert Nachrichten); für einen
  parallelen Versuch `--fork-session`.

**Erfahrung vom 30.11.:** Sitzungen, die die Desktop-App aus `~/Hockey-Max` startet, bekamen **keinen** eigenen Worktree
(der Ordner ist selbst ein Worktree von `~/Hockey`). Neun gleichzeitig gestartete Spezialisten-Sitzungen leerten mit
`npm ci` im gemeinsamen Ordner `node_modules`. Deshalb gilt: Der Besitzer schreibt nur in den Entwicklungs-Thread; die
Leitung beauftragt die Spezialisten als Subagenten mit eigenem Worktree. Die angelegten Sitzungen `tauwetter-<name>`
dienen nur zum Nachlesen, nie zum Schreiben, solange sie keinen geprüften eigenen Worktree haben.

## Was ein Spezialist weiß

- seine Definition: `.claude/agents/<name>.md`
- sein Gedächtnis: `.claude/agent-memory/<name>/MEMORY.md` (lädt beim Start, er pflegt es selbst)
- seine Chronik: `.claude/agent-memory/<name>/CHRONIK.md` (Einstiegsüberblick mit Zeitleiste, die Leitung pflegt sie)
- auf Abruf: `docs/agenten/*` und die Fachdoku seines Teilsystems

Ansehen: die Dateien lesen. Aufräumen: die Leitung kürzt ein Gedächtnis, das über 200 Zeilen wächst, und entfernt
Widersprüche; Änderungen am Gedächtnis gehen wie Code durch Git.

## Fortschritt und Prüfung

- Laufend: die Desktop-App zeigt laufende Subagenten und Sitzungen; Aufgaben in Linear (Triage → Ready → In Progress
  → Review → Done).
- Prüfen: `pruefer` über den Diff (`git diff main...task/…`), dann die volle Prüfkette (`CLAUDE.md`).
- Zusammenführen: nur die Leitung, nur im Integrations-Worktree (`~/Hockey-Max`).

## Konflikte lösen

1. Wer besitzt die Datei? (`FILE_OWNERSHIP.md`) Der Besitzer bleibt, der andere wartet.
2. Berührt es einen Vertrag? (`INTERFACE_CONTRACTS.md`) Dann Vertragsänderung nach `AGENT_COORDINATION.md`.
3. Uneinig? Die Leitung entscheidet und trägt es in `docs/DECISIONS.md` ein.

## Einen neuen Spezialisten anlegen

Nur, wenn ein Teilsystem groß und unabhängig genug ist (sonst einem bestehenden zuschlagen):

1. `.claude/agents/<name>.md` nach dem Muster der anderen: `name`, `description` (wann die Leitung ihn ruft),
   `tools`, `model`, `memory: project`; im Text: Dateien, Verträge, Tests, Grenzen, Eskalation, Übergabe.
2. `.claude/agent-memory/<name>/MEMORY.md` mit dem Stand des Teilsystems.
3. Einträge in `AGENT_ROSTER.md`, `FILE_OWNERSHIP.md`, `SUBSYSTEM_MAP.md`; bei OpenCode in `opencode.json`.
4. Probelauf: ein kleiner Leseauftrag; prüfen, dass er die richtigen Dateien findet und nichts außerhalb ändert.

## Grenzen (ehrlich)

- Spezialisten erben keinen Gesprächsverlauf; was sie wissen müssen, steht in Dateien oder im Auftrag.
- Agent Teams sind nicht im Einsatz (experimentell, ohne Wiederaufnahme).
- Ob eine Sitzung unter dem Pro-Konto Nachrichten einer Sitzung unter dem Max-Konto empfängt, ist nicht belegt.
- Ein Subagent kann keine Berechtigungen ändern; ein Leseverbot für `docs/familie/` in den Projekteinstellungen fehlt
  noch (nur mit Zustimmung des Besitzers).
