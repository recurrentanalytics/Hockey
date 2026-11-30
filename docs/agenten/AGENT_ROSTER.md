# Die Spezialisten

Jeder Spezialist ist ein Subagent in `.claude/agents/<name>.md` mit eigenem Gedächtnis in
`.claude/agent-memory/<name>/MEMORY.md` (`memory: project`, im Repository). Es laufen nie alle gleichzeitig: Die
Leitung ruft nur, wen die Aufgabe braucht. Dateien: `FILE_OWNERSHIP.md`.

| Name | Teilsysteme | baut? | Modell | Warum es ihn gibt |
|---|---|---|---|---|
| **lead** | Leitung, S1 (`welt3.js`), S12, Verträge | ja (Verdrahtung) | Opus (Hauptsitzung) | einer muss das Ganze kennen und zusammenführen |
| **story** | S5 Geschichte und Familie | ja | sonnet | der größte Block mit laufender Arbeit (Familie, Kapitel, Dialoge); hatte keinen Besitzer |
| **ui** | S1b Oberfläche und Bedienung | ja | sonnet | Leitregel des Besitzers: „aufgeräumt“; Rahmen, Menüs, Gamepad, Touch brauchen einen Hüter |
| **audio** | S9 Klang | ja | sonnet | Klangsystem und Musik sind eigenständig, Halle und Welt rufen es |
| **art** | S10 Assets (SpriteCook-Pipeline) | ja (Pipeline, keine Bildwahl) | sonnet | jedes Bild wählt der Besitzer; der Agent hält Manifest, Freigabe, Bausätze und Prüfungen sauber |
| **rendering** | S2, S4 (Bild), S8 | ja | sonnet | die 3D-Darstellung ist groß und leistungskritisch |
| **welt** | S3, S4 (Zustand) | ja | sonnet | das lebendige Viertel: deterministische Simulation |
| **geo** | S11 | ja | sonnet | Koordinaten, Ortsdaten, Anflugwege, reproduzierbare Pipelines |
| **gameplay** | S6, S7 | ja | sonnet | das Hockeyspiel ist der älteste und eigenständigste Teil |
| **qa** | S13, S15 | Tests, Prüfkette | sonnet | Qualität ist keine Nachbereitung; E2E läuft in Software-Rendering und braucht Pflege |
| **pruefer** | – | nein | sonnet | unabhängiges Urteil über einen Diff vor jeder Integration |
| **forscher** | – | nein | haiku | billiges Lesen, Suchen, Abgleichen |

**Zusammengelegt oder bewusst nicht angelegt:** keine eigene Rolle für die Shell (S12, selten, bei der Leitung), für
die Diagnose (S13, bei qa) und für den Cesium-Rückbau (S14, eine einmalige Aufgabe, kein Dauer-Agent). Wetter ist
geteilt: den **Zustand** (Jahreszeit, Sturm als Wert) hält welt, das **Bild** (Schneedecke, Schleier, Shader)
rendering; der Vertrag dazwischen ist V12/V3.

## Gedächtnis

Jeder Spezialist liest beim Start die ersten 200 Zeilen seines `MEMORY.md` und hält es selbst aktuell: Stand des
Teilsystems, offene Punkte, gelernte Fallen, Entscheidungen. Kein Gesprächsverlauf, keine Namen oder Adressen der
Familie, keine Schlüssel. Die Leitung liest die Notizbücher bei der Integration mit und räumt auf, wenn sie
widersprechen.
