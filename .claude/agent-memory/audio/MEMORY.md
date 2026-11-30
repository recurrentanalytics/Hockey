# Gedächtnis: audio

Stand 30.11.2026 (Spiel-Stand 150). Von der Leitung angelegt; ab jetzt pflegt es der Agent selbst.

- Klangsystem `src/klang/{muster,klang}.js` (Stand 140), in der Welt über `src/drei/musik3.js` (Stand 144): Farbe der Musik nach Lage (Anflug/Titel grau, Geschichte nach Erwachen, freie Welt 0,6, Match 0,9), Sturm dämpft, Puls bei „… pocht etwas“.
- Halle → Musik: `scenes/rink.js` ruft `BONI_3D.klang` (V11).
- Offen: wie es klingt, hat der Besitzer nicht abgenommen; `engine/audio.js` ohne Test; Viertel-Geräusche (`src/welt/geraeusche.js`) nur in der Cesium-Altlast eingebunden (gewollt?).
- D2 (Stand nach bdb4c8c): ein Klangweg (sturm3 ohne Ton, Wind+Puls in klang.js), Stationen/Stille/Nähe via lageMix, Ereignisse schritt/graben/fund/tauen/tuer/heimkehr, Gamepad-Ton-Hinweis `wartetAufGeste`; Klang nur im Labor hörbar, Besitzer nicht abgenommen.
