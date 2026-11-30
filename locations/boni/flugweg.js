// Der Flug über Hannover im Anflug (src/welt/anflug.js): vom Maschsee über das Neue Rathaus, die Altstadt, den
// Hauptbahnhof und die Lister Meile zum Boni. Nur Daten. Orte in lokalen Metern [Ost, Nord] um den Mittelpunkt des
// Platzes (rahmen.json). `korridor`: wo die weiße Stadt über ihren Umkreis hinaus gebaut wird (tools/stadt/fernstadt.py),
// `wahrzeichen`: was der Flug zeigt, `kamera`: die Punkte der Kamerafahrt (Sekunden des Anflugs; ziel, weite in m,
// richtung als Kompassgrad, neigung 0 senkrecht nach unten … 90 waagrecht), dazwischen weich. Der Rumpf nach
// `export default` ist reines JSON (Python liest ihn wie ort.js).
export default {
  "hinweis": "Lagen der Wahrzeichen nach den LoD2-Gebäuden (die höchsten Punkte); die Kamera fliegt ab 20,6 s (dort endet das Video des Anflugs) über die Stadt.",
  "wahrzeichen": {
    "maschsee": { "name": "Maschsee", "ort": [-90, -3250] },
    "rathaus": { "name": "Neues Rathaus", "ort": [-470, -2422] },
    "marktkirche": { "name": "Marktkirche", "ort": [-614, -1921] },
    "anzeiger": { "name": "Anzeiger-Hochhaus", "ort": [-873, -1347] },
    "bahnhof": { "name": "Hauptbahnhof", "ort": [-234, -1360] },
    "lister_meile": { "name": "Lister Meile", "ort": [100, -900] },
    "lister_turm": { "name": "Lister Turm", "ort": [1272, -243] },
    "telemax": { "name": "Telemax", "ort": [3745, 492] },
    "boni": { "name": "Boni", "ort": [0, 0] }
  },
  "korridor": [
    { "mitte": [-120, -3200], "radius": 700, "hinweis": "Maschsee und seine Ufer" },
    { "mitte": [-450, -2440], "radius": 400, "hinweis": "Neues Rathaus" },
    { "mitte": [-560, -1950], "radius": 480, "hinweis": "Altstadt, Marktkirche" },
    { "mitte": [-700, -1400], "radius": 440, "hinweis": "Anzeiger-Hochhaus, Steintor" },
    { "mitte": [3745, 492], "radius": 60, "hinweis": "Telemax: nur der Turm, von weitem gesehen" }
  ],
  "kamera": [
    { "t": 20.6, "anschluss": true },
    { "t": 28.5, "ziel": [-260, -2650, 0], "weite": 1500, "richtung": 350, "neigung": 64 },
    { "t": 35.5, "ziel": [-330, -2580, 25], "weite": 620, "richtung": 338, "neigung": 68 },
    { "t": 41.5, "ziel": [-470, -2422, 40], "weite": 360, "richtung": 12, "neigung": 64 },
    { "t": 47.5, "ziel": [-614, -1921, 40], "weite": 380, "richtung": 22, "neigung": 62 },
    { "t": 54.0, "ziel": [-420, -1380, 15], "weite": 460, "richtung": 58, "neigung": 64 },
    { "t": 61.0, "ziel": [140, -760, 10], "weite": 430, "richtung": 38, "neigung": 66 },
    { "t": 67.0, "ziel": [260, -260, 10], "weite": 360, "richtung": 330, "neigung": 64 },
    { "t": 72.5, "ziel": [0, 0, 0], "weite": 170, "richtung": 300, "neigung": 48 },
    { "t": 78.0, "ziel": [0, 0, 0.3], "weite": 60, "richtung": 300, "neigung": 26 },
    { "t": 94.0, "ziel": [0, 0, 0.3], "weite": 42, "richtung": 272, "neigung": 18 }
  ]
}
