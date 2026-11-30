# Zusammenarbeit der Agenten

Ergänzt [`../AGENT_WORKFLOW.md`](../AGENT_WORKFLOW.md) (Konten, Pools, Worktrees, Git) um die Regeln zwischen den
Teilsystemen. Aufgaben stehen in Linear (Team KRA, Projekt Tauwetter); Agenten legen dort nur Entwürfe in „Triage“ an.

## Ein Auftrag

Jede größere Aufgabe hat vor dem Start diese Karte (in Linear oder im Auftrag an den Spezialisten):

```text
Besitzer:        <ein Agent>                 Betroffen: <andere Teilsysteme, oder: keine>
Dateien:         <die der Besitzer ändern darf>
Gemeinsam:       <heiße Dateien oder Verträge, die berührt werden, oder: keine>
Erwartung:       <was danach anders ist, in zwei Sätzen>
Abnahme:         <prüfbare Kriterien>
Tests:           <welche Unit-, welche E2E-Tests; neue?>
Integration:     <wer führt zusammen (lead), Reihenfolge, Worktree ja/nein>
```

Ein Auftrag hat **genau einen** verantwortlichen Besitzer. Reicht er in ein anderes Teilsystem, teilt die Leitung ihn
auf oder macht die Verdrahtung selbst.

## Ablauf

1. **Leitung** setzt die Karte auf, wählt den Besitzer (`FILE_OWNERSHIP.md`) und das Konto (`ROUTING_RULES.md`).
2. **Besitzer** arbeitet nur in seinen Dateien; gleichzeitig mit anderen im eigenen Worktree. Er führt die Tests der
   Karte aus und meldet sich mit einer **Übergabe** (unten).
3. **qa** prüft Tests und Prüfkette, wo die Karte es verlangt; **pruefer** urteilt bei größeren Stücken über den Diff.
4. **Leitung** führt zusammen (Merge, volle Prüfkette, `Stand N`, Push nach den Projektregeln) und aktualisiert
   `SUBSYSTEM_STATUS.md` und die betroffenen Gedächtnisse.

Erfolg heißt: Die Abnahme ist erfüllt und die Tests sind grün, nicht „der Code lief ohne Fehler“.

## Übergabe (fünf Zeilen)

```text
Getan:           …
Dateien:         …
Prüfungen:       <Befehl → Ergebnis>
Verträge:        <unverändert | geändert: V? wie>
Offen:           …
```

## Vertragsänderung

Ein Vertrag aus `INTERFACE_CONTRACTS.md` ändert sich nie still:

1. Der Besitzer beschreibt die Änderung (alt → neu, betroffene Nutzer) **vor** dem Bauen der Leitung.
2. Die Leitung stimmt zu oder entscheidet anders; bei Bedarf schreibt sie die Nutzer an (`SendMessage` an deren
   Sitzung oder Agenten-ID).
3. Additiv vor brechend: neue Felder statt umbenannter; eine Umbenennung nur mit allen Nutzern in einem Schritt.
4. `INTERFACE_CONTRACTS.md` und die Tests werden im selben Commit angepasst.

## Konflikte

- Zwei Aufträge, eine Datei: der spätere wartet oder die Leitung teilt die Datei auf. Nie zwei Arbeiter in einer
  Datei.
- Uneinigkeit zwischen Spezialisten: die Leitung entscheidet und trägt es in `docs/DECISIONS.md` ein.
- Ein Spezialist stößt auf etwas außerhalb seines Teilsystems: er beschreibt es in der Übergabe unter „Offen“, statt
  es selbst zu ändern.

## Status

- Laufend: Linear (Status der Aufgabe) und `orchestration/ACTIVE_WORK.md`, falls vorhanden.
- Je Teilsystem: `SUBSYSTEM_STATUS.md` (die Leitung pflegt es nach jeder Integration).
- Wissen eines Spezialisten: sein `MEMORY.md` (er pflegt es selbst, die Leitung liest mit).
