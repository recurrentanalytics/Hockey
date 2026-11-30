# Budgets und Kosten

Drei getrennte Buchhaltungen; sie werden nie verrechnet.

## Abos (Pool A, B1, B2)

Kein Dollarbetrag je Aufgabe, sondern Kontingent. Anzeige je Profil: `/usage` in der jeweiligen CLI bzw. Einstellungen der App. Eintrag hier nur, wenn ein Kontingent knapp wird.

| Monat | Pool | Bemerkung |
|---|---|---|
| 2026-11 | A | – |

## API (Pool C, OpenCode)

- Monatsrahmen: **100 USD**. Harte Grenze **in der Claude Console** setzen (eigener Workspace für BORSTENBOOM mit Ausgabenlimit) – das ist die einzige echte Bremse; dieses Dokument ist nur das Kassenbuch.
- Deckel je Aufgabe: steht im Linear-Issue (Standard 1 USD Haiku-Erkundung, 3 USD Sonnet-Umsetzung). Wird er erreicht: anhalten, Zwischenstand abgeben, nicht weitermachen.
- Kosten ablesen: OpenCode zeigt sie je Sitzung; Monatsübersicht in der Console unter Usage/Cost.
- Reserve: ab 80 USD verbraucht nur noch Aufgaben, die der Besitzer ausdrücklich freigibt.

| Datum | Aufgabe | Modell | Kosten USD | Summe Monat |
|---|---|---|---|---|
| – | – | – | – | 0,00 |

## Sparregeln

- Keine Agenten für Kleinkram; keine wiederholte Erkundung des ganzen Repos – Ergebnisse landen als Kommentar im Linear-Issue und werden wiederverwendet.
- Übergaben kurz (siehe `docs/AGENT_WORKFLOW.md`), keine rohen Terminal-Ausgaben.
- Gleichbleibende Anweisungen (CLAUDE.md, Spezialistenprompt) vorn halten, damit Prompt-Caching greift; Cache-Lesen kostet ein Zehntel.
