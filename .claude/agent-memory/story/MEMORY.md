# Gedächtnis: story

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Familie als Daten (`src/rpg/familie.js`, Stand 147): Mitglieder mit festen IDs, Beziehungen, Haushalt, Chronist, Haustiere (`art: tier`, Stand 150). Standardprofil neutral in `locations/boni/geschichte/familien.json`; echte Familien nur auf dem Gerät (`inline-hockey:familien`).
- Dialoge sprechen Rollen an (`dialog.js` ROLLEN, Ersatzketten); fehlt jemand, fällt die Zeile weg (`da`). Platzhalter `{eltern.anrede}`, `{<rolle>.name}`, `{kinder.namen}`, `{alltag.*}` in `geschichte3.js` (`namen`).
- Spielstand Version 5 (`familie`, `plaetze`, `zuhauseFern`). Ältere Stände bekommen die Standardfamilie mit ihrer Wahl (`familieAusWahl`).
- Kapitel 1 „Der Alltag“ (Stand 150): Morgen im Wohnzimmer, Schulweg als Kamerafahrt (`buehne.kamerafahrt`, `hannover.js` wegArt, fahrtKamera), Nachmittag, alle Kinder zusammen (`zusammenLos`, Wechseln mit Tab/X: `wechsle`), Boni, „KAPITEL 1“.
- Offen: eigene Wahl der Schule/Kita im Baukasten; spielbarer Schulweg zu Fuß; „Warte hier“; zwei Spieler mit eigenem Gamepad (Plan in `docs/familie/FAMILIENSYSTEM.md` liegt nur lokal, nicht lesen; Schritte 6–10); Familienalbum.
- Fallen: E2E `geschichte.spec.mjs` spielt Prolog und Kapitel 1 durch und braucht in Software-Rendering mehrere Minuten (Timeout 720 s; Warten auf Spielzeit bis 240 s). Keine Kindernamen in Tests, auch nicht als Suchmuster.
Probelauf 30.11.: Der Vertrag V2 (buehne) wird von geschichte3.js breit genutzt (ca. 30 Felder, u. a. kamerafahrt, gleite, figurWechseln); vor Vertragsänderungen immer die Feldliste in INTERFACE_CONTRACTS.md gegenlesen.
- Bildtastatur (Stand 152): `src/rpg/bildtastatur.js` (reine Logik) + Anzeige in `baukasten.js` (öffnet nur mit Pad-A auf Namens-/Anrede-Zeile, B löscht/schließt, START übernimmt); Browser-Test noch von der Leitung.
- Hauswahl „Anderswo“ (Stand 154): eigene Autovervollständigung, Logik in `src/rpg/vorschlaege.js` (Test `vorschlaege.test.mjs`); Pad: B betritt, A öffnet Bildtastatur; Browser-Test steht aus (Leitung).
- Heim (Stand 155): Zuhause = eingegebene Adresse; `src/rpg/heim.js` (heimArt haus/nah/fern, haltestelle, spurZurTuer entlang der Wege), Szene `heimweg` (Flags heim.fahrt/heim.da, ohne neues Stand-Feld); begehbar = ±188 m um den Platz, gelistete Häuser immer; Browser-Test steht aus.
- Prolog D1 (Stand 158, Regiekonzept V1–V8): Gespräch setzt nach Neuladen fort (fortsetzeOffenes), Kapitel 1 nur mit Flag kapitel1.frei (?kapitel1), Spur als Licht (spurProben), Klang-Vertrag über buehne.klang(name, {mehr}) und geschichte.musik {stille, naehe, station}; Falle: Pfade mit ".." in Bash-Heredocs werden von der Worktree-Sperre blockiert (Edit-Werkzeug nehmen).
