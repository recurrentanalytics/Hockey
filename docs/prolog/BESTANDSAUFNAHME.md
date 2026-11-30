# Prolog – Bestandsaufnahme (Phase A)

Stand 30.11.2026, Commit `3611a14` (Stand 157). Nur Ist-Zustand, keine Vorschläge. Grundlage: Code und Daten
(`locations/boni/geschichte/**`, `src/drei/geschichte3.js`, `src/rpg/*`, `src/drei/welt3*`, `sturm3`, `puck3`,
`wohnzimmer3`, `musik3`, `src/klang/klang.js`, `src/welt/anflug.js`) und ein Durchlauf im Testbrowser (Playwright,
SwiftShader, 1280 × 720, `reducedMotion`, Standardfamilie, allein, Haus „Harnischstraße 4“, Ton an, Google aus). Der
Durchlauf setzt das Kind an die Orte der Regie (kein echtes Gehen). Die Bilder liegen nur im Scratchpad:
`/private/tmp/claude-501/-Users-timmwalker-Hockey-Max/812e50e1-a558-43ce-846f-71e088013c30/scratchpad/phaseA/`
(Dateinamen unten; dort auch `protokoll.json` mit allen Zuständen). Mängel-Nummern (#) verweisen auf
`docs/PROLOG_ABNAHME.md`.

## 1. Szenenübersicht (tatsächliche Reihenfolge)

### 1a. Handlung, Bedienung, Auslöser, Dauer

| # | Szene | Handlung · Schauplatz | Interaktion | Auslöser | Dauer (Daten / gemessen) |
|---|---|---|---|---|---|
| S0 | Startmenü | Logo „TAUWETTER“ (Schläger, roter Puck), graue Stadt von oben, Kamera kreist; Herz pocht klein am Boni | „Neues Spiel ▶“ (50 px) / „Intro ansehen“ (36 px, im Kinobalken); bei Spielstand „Weiterspielen“ + „Neues Spiel“ | Seitenaufruf ohne Parameter (`welt3/start.js`, `menueZuerst`) | bereit nach 5,5 s (Testbrowser) |
| S1 | Intro (Anflug) | All → Deutschland grau verschneit → Hannover → Flug über die Stadt → Boni; 17 Untertitelzeilen, Legende am Schluss | „Überspringen“; sonst nichts | „Neues Spiel“, nur beim ersten Mal (`boni.anflug`) oder „Intro ansehen“ | 125,5 s (`ENDE`); Video bis s 20, danach live |
| S2 | Übergang | Rotes Licht läuft die Spur vom Boni zum Haus, Kamera fährt mit, Iso Stufe 8 | keine | Ende/Abbruch des Intros → `vorLos()` (`fuehren`) | 3,6 s Lauf; erste Zeile ~4 s nach Überspringen |
| S3 | Anfang + Familienbaukasten | Erzähler „Dort, mitten in der verschneiten Stadt, lebte eine Familie.“ → Tafel „Wer gehört zu eurer Familie?“ → „Das waren {kinder.namen}.“ | Leertaste/Enter/Tippen/A; Baukasten: Kind wählen, Farben, Name, Alter, „So ist es“-Kärtchen, + Kind/Erwachsene/Tier; „So, los! ▶“ | Regie `anfang` (Start, Auftrag offen) → `prolog.anfang`, Aktion `kinderwahl`; übersprungen, wenn Flag `anfang.kinder` | spielerabhängig |
| S4 | Hauswahl | „Sie lebten hier, in einem der Häuser rund um den Bonifatiusplatz.“ → Tafel „Wo wohnt ihr?“, Haus rot markiert, Iso über dem Haus | ‹ › Haus, ◂ Straße ▸, „Hier wohnen wir ▶“, „Anderswo in Hannover …“ (Adresssuche) | `hauswahl`; übersprungen bei `anfang.haus` | spielerabhängig |
| S5 | Wohnzimmer | Gezeichnetes Pixelzimmer (192 × 108); 2 Erzählzeilen + Gespräch (11 Zeilen Standardfamilie allein): langweilig → keine Zeit → „Bleib lieber in der Nähe“ → „Dann gehe ich eben ein bisschen raus“ → Geschwister „Bring mir was Schönes mit!“; Kind geht zur Tür | Weiter-Taste | Knoten `zimmer_001` (`szene wohnzimmer an`); Regie `wohnzimmer` (dialog_ende `prolog.anfang`) → `prolog.zuhause` | Abgang 2,3 s |
| S6 | Vor dem Haus / Aufbruch | Kind vor dem Haus, Familie steht daneben im Schnee; Meldung „EIN SELTSAMES LEUCHTEN – Geh ein bisschen raus.“; leichter Schnee; Fußspuren; Entdeckungen am Weg (Wehe, Bücherschrank, Bank, Schneewall, Wehe 2) | Gehen (Pfeile/WASD, Klick, Stick, Steuerkreuz); Aktionsknopf unten „Springen/Ansehen/Schneeball ▶“ (Leertaste/Enter/A) | Knoten `los` → `auftrag_start`; Regie `aufbruch` beim Verlassen von `zuhause` (r 7): Sturm 0,12; `spuren` +9 s | Meldung 4,5 s; **danach ohne Bewegung 25 s lang nichts** (gemessen) |
| S7 | Sturm, Verirren | Glimmen in der Ferne, Wind steigt, Spuren verweht, „Ist das die Schule?“, drei Verirrt-Blasen | Gehen gegen Wind (Gas × 0,62·(1−0,4·Sturm), Wehe × 0,5), Wind schiebt seitlich | `glimmen` (r 22 um `sturm` [−100,−1]), `wind` (r 9): 0,45/6 s; `sturm` +7 s: 0,95/10 s; `verirrt_1–3` bei 14/22/29 s Sturm > 0,5; `schule` am Ort | Wind→Licht gemessen 39 s |
| S8 | Rotes Licht, Spur | „Da … ein Licht. Ganz rot.“; Leuchten 0,8, rote Spur an, Kamera hinter die Figur (Fahren) | Gehen; Spur optional (`follow_trail`, nicht gemeldet) | `licht`: 33 s Sturm; `licht_nah` (r 45 um Boni) | – |
| S9 | Boni-Ankunft | Zaun, Tore, Bäume im Schneetreiben; Meldung „ZIEL – Finde, was da leuchtet.“; Blasen „Was ist das?“, „Da leuchtet etwas!“, „Kommt das vom Boni?“ | Gehen | `boni` (r 26), `boni_2` +3 s, `boni_nah` (r 12) | – |
| S10 | Graben | Am Mittelpunkt: Knopf „Graben ▶“; Figur springt neben das Licht (#19c), Hügel schrumpft je Stich, Schneewölkchen; nach Stich 4 Blase „Hier ist es!“ | 6 × Aktion; kein Mindesttakt (#8b) | `mitte` (r 2,4): `entdecke roter_puck`, `graben an`, Kamera `puck` (Fahren, 7 m) | gemessen ~4 s bei 0,7 s/Stich |
| S11 | Fund | Dialog: „Ein Hockey-Puck? Mitten im Schnee?“ – „Warum leuchtest du?“ (Puls) | Weiter-Taste | `puck_frei` (Ereignis `puck_ausgegraben`) | 2 Zeilen |
| S12 | Stille, Tauen | Sturm sofort 0, Schneefall aus, Spur aus, Leuchten 0, Puls; Mittelkreis taut (r 9, wächst 1,6 m/s) und zeigt den Pixelboden mit Spielfeldlinien; Kamera Iso auf Mittelkreis | keine | `stille` (dialog_ende `prolog.boni`), merkt `regie.stille` | +6 s bis Aufheben (gemessen ~5 s) |
| S13 | Aufheben | Meldung „DER WEG NACH HAUSE – Nimm den Puck mit.“, Knopf „Aufheben ▶“; Puck springt in die Hand (#25a); Blasen „Du kommst jetzt erst mal mit.“ / „Die anderen müssen das sehen!“; Meldung „ZIEL – Bring den Puck nach Hause.“; +14 s „So still hier auf einmal.“ | 1 × Aktion | `aufheben` (+6 s): `erwachen_gesehen` → Auftrag `prologue.homecoming`; `mitnehmen` (Ereignis `puck_aufgehoben`) | – |
| S14 | Heimweg | Zu Fuß zurück ohne Spur und ohne Licht; fern: Kamerafahrt „In der Stadtbahn nach Hause …“ bis zur echten Tür | Gehen | `heimkehr` (r 5 um `zuhause`, Puck geborgen): Uhr +1 h, Sturm 0, `szene heimweg` | ~145 m Weg, Gehzeit nicht gemessen |
| S15 | Heimkehr-Gespräch | Familie kommt entgegen (vor dem Haus, auf der Straße); 16 Zeilen (Standardfamilie allein): Sorgen, Geschwister „Du warst ewig weg!“, „Ich habe etwas gefunden!“, „Der Sturm hat aufgehört?“, „…“ (Puls), „Warum leuchtet der?“, „Vom Boni. Es lag unter dem Schnee.“, „Das ist doch unmöglich.“, Erzähler „Der Puck pulsiert. Draußen ist es ganz still.“ | Weiter-Taste | Knoten `mama_001` (Kamera `zuhause`, Familie `entgegen`) | 16 Zeilen |
| S16 | Ende | Meldung „ENDE DES PROLOGS – Was ist dieser Puck? Fortsetzung folgt …“; Puls-Ring; dann **beginnt Kapitel 1 von selbst** („Am nächsten Morgen war alles wie immer. Fast.“, wieder Wohnzimmer) | keine | Knoten `ende`: `familie_gezeigt`, `szene ende` (+0,6 s, 7 s); `k1_abend` Uhr +14 h, `k1_morgen` +9 s | Karte 7 s; Kapitel 1 nach ~8 s (gemessen) |

### 1b. Wirkung, Bild, Klang, Technik

Klang allgemein (Code, gehört wurde nichts): Musik = `musik3.js` → `klang.js` (Spieluhr, Herzschlag-Schicht, je nach
„Farbe“ Zupfen/Pad …), startet erst beim ersten Klick/Tipp/Tastendruck (nie mit Gamepad allein, #1). Der Sturm hat
einen **eigenen** Audio-Kontext (`sturm3.js`: Wind aus Rauschen + tiefer Puls-Ton). `szene puls` löst beides aus →
doppelter Puls (#17). Im ganzen Prolog gibt es **keinen** Klang für Schritte, Sprung, Schneeball, Ansehen, Graben, Fund,
Aufheben, Tür, Familie (keine `klang`-Aufrufe außer `puls`). Keine Stimme (Intro ohne `stimme`-Felder, Entscheidung 30.11.).
Gemessener Musikzustand (`farbe`/`sturm`): S0–S9 0/0→0,95; Graben 0,05; Fund 0,13; Stille 0,19–0,28 (Sturm fällt in
~1,5 s auf 0); getragen 0,33–0,41; Heimkehr 0,42; Ende 0,45→0,54.

| # | Emotionale Funktion heute | Visuell (Kamera, Licht, Wetter, Farbe) | Akustisch | Dateien | Bild |
|---|---|---|---|---|---|
| S0 | Neugier, Ruhe; Logo verspricht Hockey und Farbe | Kreisende Kamera 1700 m, graue Stadt, Schneeflocken; Kinobalken | stumm bis zum ersten Druck | `welt3/start.js`, `welt.html` | `01-startmenue.png` |
| S1 | Märchenton, Melancholie, Legende als Verheißung; lang (#23) | Globus, nur Deutschland grau (E1); Stadtflug; Untertitel im Balken | Spieluhr (Farbe 0), Puls bei „pocht etwas“ | `src/welt/anflug.js`, `anflugvideo*.js`, `erde3.js`, `locations/boni/flugweg.js` | `02-intro.png`, `03-intro.png` |
| S2 | „Das Licht weiß, wo du wohnst“ – kaum lesbar, zu kurz | **Ganzes Bild rosa-rot** über dem Platz (E1, vgl. #3), dann Iso auf Haus, Kamerapult sichtbar | wie S1 | `geschichte3.js` (`vorLos`, `fuehren`), `welt3/start.js` | `04-uebergang-licht.png`, `05-uebergang-licht-2.png` |
| S3 | Märchenbeginn; danach Formular-Gefühl (Baukasten deckt fast alles, #18) | Iso Stufe 8–10, Standardfamilie schon vor dem Haus sichtbar (vor der Wahl); Kamerapult + Hinweiszeile über dem Dialog (#9) | Spieluhr | `baukasten.js`, `anzeige.js`, `familie.js`, `prolog.anfang.json` | `06-anfang-erste-zeile.png`, `07-baukasten.png`, `08-vor-hauswahl.png` |
| S4 | Persönlicher Bezug („unser Haus“) | Iso auf Haus, Dach als flache rote Fläche (#21), rotes Licht an der Tür | Spieluhr | `wohnorte.js`, `hannover.js`, `heim.js`, `geschichte3.js` (`waehleHaus`) | `09-hauswahl.png` |
| S5 | Wärme der Kinder vs. Grau der Großen; klar, ruhig | Vollbild-Pixelzimmer, Große grau, Kinder farbig, Schnee am Fenster; Kamerapult ausgeblendet | Spieluhr | `wohnzimmer3.js`, `prolog.zuhause.json` | `10-wohnzimmer.png`, `11-wohnzimmer-gespraech.png` |
| S6 | Freiheit, aber Ziellosigkeit (kein Wohin, #2) | Iso nah (Stufe 10), weißer Schleierkreis um das Kind; **Eltern draußen farbig** (#12); Häuser als graue Blöcke | Spieluhr; Sturm-Wind leise ab 0,12 | `winter3.js` (Formen, Fußspuren), `orte.json` | `12-…`, `13-draussen-25s-ohne-bewegung.png`, `14-aufbruch-spuren.png`, `15-entdeckung-schrank.png` |
| S7 | Wachsende Verlorenheit; Blasen tragen die Angst | Weißer Schleier, Flocken, Böen; nach `licht` Wechsel in Fahren-Ansicht hinter der Figur | Wind (sturm3) lauter; Musik dünner (`ruhe` 1−0,5·Sturm), gedämpft | `sturm3.js`, `regie/prolog.json` | `18-sturm-schule.png` |
| S8 | Hoffnung: ein rotes Licht im Weiß | Rotes Licht oben im Bild lesbar; **Spur nur als blasse Punkte** (#8c) | wie S7 | `geschichte3.js` (Schicht `lichter`, `spur`) | `16-sturm-rotes-licht.png`, `17-sturm-spur.png` |
| S9 | Annäherung, Staunen | Zaun und Tore im Treiben, großes rotes Licht | wie S7 | `orte.json` | `19-boni-ankunft.png`, `20-boni-nah.png` |
| S10 | Tun, aber ohne Widerstand; wirkt mechanisch | Fahren-Ansicht 7 m; Knopf „Graben ▶“ blass im Schnee; Hügel schrumpft | **nichts** außer Wind | `puck3.js` (`stufe`), `geschichte3.js` (`aktion`) | `21-graben-bereit.png`, `22-graben-dritter-stich.png` |
| S11 | Überraschung; Hockey als bekannt vorausgesetzt | Rotes Leuchten liegt **über der Figur** (Kind färbt sich rot); Porträt nur „neutral“ | Puls (doppelt) | `prolog.boni.json` | `23-fund-hockey-puck.png` |
| S12 | Stärkster Moment im Bild (Pixelfeld taut auf); als „Stille“ kaum hörbar | Iso über dem Platz, getauter Kreis mit Spielfeldlinien, großer roter Puls-Ring; **Bäume als graue Kugeln ohne Stamm** (#4) | Wind bricht ab; Musik wird **reicher** (Farbe steigt), keine echte Stille (#7) | `winter3.js` (`tauKreise`), `pixelboden3`, `umwelt.js` | `24-stille.png` |
| S13 | Besitz, Aufbruch | Iso; Puck rot in der Hand; Meldungen oben | Musik weiter heller | `puck3.js` (`tragen`) | `25-aufheben-bereit.png`, `26-puck-aufgehoben.png` |
| S14 | Leer: keine Führung, keine Veränderung der Welt sichtbar | Iso, kein Schnee mehr, keine Spur, kein Licht | Spieluhr + Zupfen | `heim.js`, `hannover.js` (`fahrtKamera`), `welt3/fern.js` | `27-heimweg.png` |
| S15 | Sorge, Vorwurf, Skepsis; Puck bleibt ungeklärt | Iso Stufe 10, Familie auf der Straße, keine Haustür erkennbar (#5); Eltern farbig | kein Tür- oder Familienklang, kein Akkord (#17) | `prolog.heimkehr.json`, `geschichte3.js` (`familieNach`) | `28-heimkehr-familie.png`, `29-heimkehr-gespraech.png` |
| S16 | Abrupt: Endkarte, dann geht es sofort weiter in Kapitel 1 | Meldung oben, Puls-Ring um die Familie; dann Wohnzimmer | Musik Farbe 0,45→0,55 | `geschichte3.js` (`szene ende`), `regie/prolog.json` (`k1_*`) | `30-ende-des-prologs.png`, `31-nach-ende.png` |

## 2. Chronologische Zustandsübersicht

| Punkt | Anwesend | Besitz der Kinder | Wissen (Spieler / Figur) | Flags · Aufträge |
|---|---|---|---|---|
| S0–S1 | – | – | Spieler: Logo (Hockeyschläger, Puck), Legende vom Herz unter dem Schnee – **nur, wenn das Intro gesehen wurde** (einmalig, überspringbar) | – |
| S3–S4 | Familie vor dem Haus (Sprites), dann „drinnen“ | – | Familie, Namen, Haus; „Bonifatiusplatz“ fällt einmal | `anfang.kinder`, `anfang.haus` · red_ball offen |
| S5 | Eltern grau, Kinder farbig, ggf. Haustiere | – | Große haben keine Zeit; Kind darf „in der Nähe“ raus | `name_gegeben` · red_ball **aktiv** (`leave_home`) |
| S6–S8 | Kind allein (2. Spieler folgt); Familie bleibt **draußen vor der Tür stehen** | – | Ziel nur „Geh ein bisschen raus.“ (4,5 s) | `leave_home` ✓ → `follow_trail` (optional, nie gezeigt) |
| S9–S11 | Kind | – | Ziel „Finde, was da leuchtet.“ | `reach_boni` ✓, `entdeckt: roter_puck`, `find_glow` ✓ → `excavate` ✓ |
| S12–S13 | Kind | Puck (in der Hand) | „Nimm den Puck mit“, „Bring den Puck nach Hause“ | `regie.stille`, `getaut: mittelkreis`, `puck_ausgegraben` · red_ball erledigt → homecoming aktiv; `geborgen: roter_puck` |
| S15–S16 | Haushalt „entgegen“ vor dem Haus | Puck | Familie sieht den Puck; Herkunft „vom Boni“ | `regie.heimkehr`, `prolog_fertig`, Kapitel 1 · `kapitel1.alltag` aktiv; Veränderungen `mittelkreis_taut_weiter`, `platz_offen` fällig |

Beziehungen: nur über Rollen der Familie (Elternteil, Geschwister); `beziehungen`-Werte der Welt werden im Prolog nicht
gesetzt. Uhr: +1 h (Heimkehr), +14 h (Abend) – ohne sichtbare Wirkung (Licht fest 15 Uhr, Schnee-Look).

**Vorausgesetzt, aber nicht etabliert** (⚠) und **Vergessenes** (↺):

- ⚠ **Hockey**: „Ein Hockey-Puck?“ (S11) setzt voraus, dass das Kind Hockey kennt. Erzählt wird es nirgends (Intro sagt
  „das Spiel zurückbringen“, nie „Hockey“; Wohnzimmer: Langeweile, Schnee). Nur Logo/Untertitel des Menüs, die Tore im
  Sturm-Bild und im alten Figurenwahl-Pfad die Karte „Hockeyherz“ (`KARTEN.kind_a`) deuten es an.
- ⚠ **„Boni“ als bekannter Ort**: Blase „Kommt das vom Boni?“ (S9) und „Vom Boni.“ (S15). Das Intro nennt den Platz
  nicht; der Name fällt nur als „Bonifatiusplatz“ in S4; das Ziel „Erreiche den Boni.“ wird nie angezeigt.
- ⚠ **Rucksack**: „schnüffelt am Rucksack“ (Heimkehr, Hund) und „den Puck fest im Rucksack“ (Heimweg Fahrrad). Kein
  Rucksack eingeführt; das Bild zeigt den Puck in der Hand.
- ⚠ **Legende/Herz**: Die Verheißung („Farben wieder“) steht nur im Intro; wer es überspringt oder schon gesehen hat,
  erfährt sie nie. Das Ende greift sie nicht auf („Was ist dieser Puck? Fortsetzung folgt …“, #16).
- ⚠ **Schläger, Tor, Spielfeld**: keine Zeile darüber; Tore stehen im Bild, Spielfeldlinien erscheinen beim Tauen
  unkommentiert. Das Hockey-Bild der Kinder (`character.kind-*.hockey`) wird nicht benutzt.
- ⚠ **„Mama?“** fest (verirrt_003, #8); „Kleines“, „Wir haben …“ bei einem Elternteil (#15); „Ist das die Schule?“ für jedes Alter (#24).
- ⚠ **Sturm vor dem Sturm**: „Du siehst doch, was da draußen los ist“ (S5) bei leichtem Schneefall; der Sturm kommt erst ~60 m später.
- ⚠ Technische Namen in der Erzählung: unbenannt heißt es „Das waren Kind A und Kind B.“, Sprecher „Kind A“.
- ↺ **Familie am Fenster**: Heimkehr „{Geschwister} stand die ganze Zeit am Fenster.“ – im Bild steht der ganze Haushalt
  seit dem Wohnzimmer **draußen vor der Tür im Schnee** (Regie `wohnzimmer`: `familie tuer`), auch während des Sturms.
- ↺ „Du bist bei diesem Wetter ganz allein losgezogen?“ – die Familie stand sichtbar daneben, als das Kind ging.
- ↺ „Draußen ist es ganz still.“ – das Gespräch findet draußen auf der Straße statt.
- ↺ „Was hast du denn da?“ – der Puck leuchtet seit dem Ankommen sichtbar rot in der Hand.
- ↺ **Grau (E1)**: Heimweg- und Schulwegtexte sagen „weiße Stadt“ (#20); Eltern draußen farbig, drinnen grau (#12).
- ↺ **Puls-Ring und Schnee**: nach der Stille schneit es nirgends mehr; das Tauen bleibt auf 9 m beschränkt, die Stadt
  auf dem Heimweg zeigt keinerlei Folge.
- ↺ **Ende vs. Entscheidung**: „Fortsetzung folgt …“, aber Kapitel 1 startet 9 s später automatisch (`k1_morgen`),
  obwohl laut Entscheidung vom 30.11. erst der Prolog fertig sein soll.

## 3. Vorhanden, aber im Prolog ungenutzt

Akt 0 blendet in `welt3.js` (Z. 610) alles aus außer Stadtmodell, Figur, Puck, Erde und Geschichtsgruppe. Deshalb:

| System / Asset | Wo | Stand im Prolog |
|---|---|---|
| Passanten mit Tagesplänen | `passanten3.js`, `welt/passanten.json`; `character.passant.*` | läuft nicht/ausgeblendet; die „grauen Großen“ der Stadt sind nie zu sehen |
| Verkehr, Autos, Scheinwerfer, Eiswagen | `welt/verkehr.js`, `autos3.js` | ausgeblendet; „Staus“ aus dem Intro nie im Bild/Ton |
| Tauben, Dackel, Hund, Zuschauer, Oma, Opa | `character.tiere.*`, `character.zuschauer.*` | ungenutzt; Haustiere nur als Textzeile (Hund-Bild nur im Baukasten/Wohnzimmer) |
| Szenen-Baukasten (leer, Alltag, Volksfest), Schmuck, **Kalender mit Advent-Lichterketten** (27.11.–6.1.) | `welt/szene.js`, `schmuck3.js`, `locations/boni/szenen/*.json` | ausgeblendet, obwohl das Datum passt |
| Tageszeit, Nacht, Laternen- und Fensterlicht | `umwelt3.js`, `lampenLicht`, Regie-Aktion `zeit`, Bedingung `tageszeit` | Licht fest 15 Uhr; `zeit vergehe` ändert nichts Sichtbares („bis die Laternen angingen“) |
| Wetterstufen, Übergänge | `intro/environment.js`, `umwelt.js` (`wetterUebergang`), Veränderungen `wetter/vegetation/jahreszeit` | nur der Sturm-Regler; `storyWetter` ist nur ein Etikett |
| Pixel-Erwachen der Stadt (Stufen, Saum, bunte Pixel-Häuser) | `locations/boni/erwachen.json`, `stadt3.js` (`viertelWeiss`), E7 | Prolog berührt es nicht; einziges Erwachen: ein Tau-Kreis |
| Tau-Kreise | `winter3.js` (`tauKreise`, bis 4 Kreise), `taue` mit `ziel/je_stunde` | ein Kreis (9 m); Weitertauen erst nach dem Prolog |
| Kamerafahrten | `buehne.kamerafahrt` (`welt3/fern.js`), `flugweg.js` | nur für fernes Zuhause; nicht für Stille, Fund oder Heimweg; nur 5 Kamera-Cues |
| Rotes Licht als Führung (`fuehren`) | `geschichte3.js` | nur vor dem Anfang (3,6 s), nicht auf dem Heimweg |
| Klangereignisse | `klang.js` (`pass, schuss, pfosten, bande, parade, tor`), Instrumente Glocke/Melodica, Klanglabor | im Prolog nur `puls`; Glitzer beim Tauen, Schritte usw. fehlen |
| Porträt-Ausdrücke | Daten nennen `besorgt, trotzig, ueberrascht …` | nur `neutral`-Porträts vorhanden; Ausdruck wirkungslos |
| Hockey-Bild der Kinder | `character.kind-a.hockey`, `kind-b.hockey` | ungenutzt |
| Entdeckungen (Wehe springen, Schneeball, Bank, Schrank) | `orte.json` | vorhanden und nutzbar, aber nicht angekündigt, außerhalb der Spur leicht zu verpassen |
| Sprint (Shift/R) | `welt3/eingabe.js` | offen, nie erklärt (#25b) |
| Kapitel-1-Mechanik „zusammen“ (Kinder wechseln, Hund kommt mit) | `geschichte3.js` | erst Kapitel 1 |

## 4. Was ich nicht prüfen konnte

- **Echtes Gehen**: Das Kind wurde an die Regie-Orte gesetzt. Gehzeiten, Gegenwind (#8a), Abkürzen der Spur (#19a),
  Lesbarkeit der Spur in Kurven, „nie länger als 20 s ohne Ziel“ beim echten Gehen – nicht gemessen.
- **Klang**: nur Zustände abgelesen; nicht gehört. Gamepad-allein-Start (#1) nur aus dem Code.
- **Geräte**: kein echtes Gamepad, kein Touch/Handy, kein Hochformat, kein Safari, keine echte Bildrate (SwiftShader).
- **Varianten**: nur Standardfamilie, allein, nahes Haus. Nicht durchgespielt: ein Elternteil, Haustiere, zwei
  Spieler, eigenes Kind, fernes Zuhause (Bahn), Neuladen an jeder Station (#0, #19d).
- **Intro komplett**: Video lief bis s ~20, dann übersprungen; der Live-Flug s 20–125 nicht als Bild geprüft.
- **Abnahme #3** (rosa beim Aufheben): in diesem Lauf beim Aufheben nicht gesehen, dafür beim Übergang (S2) – ob
  beides dieselbe Ursache hat, ist offen.
- **Konsole**: außer blockierten Erd-Kacheln (Testbrowser ohne Netz) und Treiber-Warnungen keine Fehler; den
  „Feedback loop“ (#19e) habe ich nicht gesehen.
