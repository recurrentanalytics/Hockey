// Der Flug über Hannover im Anflug (src/welt/anflug.js): vom Boni über die Eilenriede und den Zoo, den Maschsee, einmal rund um
// die Kuppel des Neuen Rathauses, über die Altstadt, den Hauptbahnhof und die Lister Meile zurück zum Boni. Nur Daten.
// Orte in lokalen Metern [Ost, Nord] um den Mittelpunkt des Platzes (rahmen.json). `korridor`: wo die weiße Stadt über
// ihren Umkreis hinaus gebaut wird (tools/stadt/fernstadt.py; am Rand dünnen die Häuser aus), `grund`: das Rechteck,
// über dem der ferne Boden liegt (mit dem Wald der Eilenriede; sein Rand geht im Dunst auf), `wahrzeichen`: was der Flug
// zeigt, `kamera`: die Punkte der Kamerafahrt (Sekunden des Anflugs; ziel, weite in m, richtung als Kompassgrad,
// neigung 0 senkrecht nach unten … 90 waagrecht), dazwischen weich. Der Rumpf nach `export default` ist reines JSON
// (Python liest ihn wie ort.js).
export default {
  "hinweis": "Lagen der Wahrzeichen nach den LoD2-Gebäuden (die höchsten Punkte) und der ALKIS-Nutzung (der Wald); die Kamera fliegt ab 20,6 s (dort endet das Video des Anflugs) über die Stadt.",
  "wahrzeichen": {
    "eilenriede": { "name": "Eilenriede", "ort": [2200, -1300] },
    "zoo": { "name": "Zoo Hannover", "ort": [1900, -1150], "hinweis": "später ein Ort zum Erkunden" },
    "maschsee": { "name": "Maschsee", "ort": [-300, -3300] },
    "rathaus": { "name": "Neues Rathaus", "ort": [-470, -2422] },
    "marktkirche": { "name": "Marktkirche", "ort": [-614, -1921] },
    "anzeiger": { "name": "Anzeiger-Hochhaus", "ort": [-873, -1347] },
    "bahnhof": { "name": "Hauptbahnhof", "ort": [-234, -1360] },
    "lister_meile": { "name": "Lister Meile", "ort": [100, -900] },
    "lister_turm": { "name": "Lister Turm", "ort": [1272, -243] },
    "telemax": { "name": "Telemax", "ort": [3745, 492] },
    "boni": { "name": "Boni", "ort": [0, 0] }
  },
  "grund": { "west_sued": [-2800, -4400], "ost_nord": [4900, 1800] },
  "korridor": [
    { "mitte": [-120, -3200], "radius": 700, "hinweis": "Maschsee und seine Ufer" },
    { "mitte": [-450, -2440], "radius": 800, "hinweis": "Neues Rathaus und alles, was man auf der Runde um seine Kuppel sieht" },
    { "mitte": [1000, -3150], "radius": 950, "hinweis": "die Südstadt zwischen Eilenriede und Maschsee" },
    { "mitte": [-560, -1950], "radius": 480, "hinweis": "Altstadt, Marktkirche" },
    { "mitte": [-700, -1400], "radius": 440, "hinweis": "Anzeiger-Hochhaus, Steintor" },
    { "mitte": [1900, -300], "radius": 1250, "hinweis": "die nördliche Eilenriede und ihre Ränder (Zooviertel, Buchholz)" },
    { "mitte": [3100, -2800], "radius": 1300, "hinweis": "die südliche Eilenriede und ihre Ränder (Kleefeld, Bult)" },
    { "mitte": [3745, 492], "radius": 60, "hinweis": "Telemax: nur der Turm, von weitem gesehen" }
  ],
  "kamera": [
    { "t": 20.6, "anschluss": true },
    { "t": 30.0, "ziel": [2400, -550, 0], "weite": 2600, "richtung": 105, "neigung": 58 },
    { "t": 35.5, "ziel": [1950, -1250, 0], "weite": 950, "richtung": 200, "neigung": 58 },
    { "t": 41.0, "ziel": [3100, -2900, 0], "weite": 1500, "richtung": 165, "neigung": 62 },
    { "t": 48.0, "ziel": [-150, -3300, 0], "weite": 1700, "richtung": 272, "neigung": 66 },
    { "t": 54.5, "ziel": [-300, -2850, 10], "weite": 1000, "richtung": 340, "neigung": 66 },
    { "t": 60.0, "ziel": [-470, -2422, 55], "weite": 420, "richtung": 360, "neigung": 72 },
    { "t": 63.5, "ziel": [-470, -2422, 55], "weite": 380, "richtung": 450, "neigung": 72 },
    { "t": 67.0, "ziel": [-470, -2422, 55], "weite": 380, "richtung": 540, "neigung": 72 },
    { "t": 70.5, "ziel": [-470, -2422, 55], "weite": 380, "richtung": 630, "neigung": 72 },
    { "t": 74.0, "ziel": [-470, -2422, 55], "weite": 400, "richtung": 720, "neigung": 70 },
    { "t": 79.0, "ziel": [-614, -1921, 40], "weite": 380, "richtung": 742, "neigung": 62 },
    { "t": 85.5, "ziel": [-420, -1380, 15], "weite": 460, "richtung": 778, "neigung": 64 },
    { "t": 92.5, "ziel": [140, -760, 10], "weite": 430, "richtung": 758, "neigung": 66 },
    { "t": 98.5, "ziel": [260, -260, 10], "weite": 360, "richtung": 690, "neigung": 64 },
    { "t": 104.0, "ziel": [0, 0, 0], "weite": 170, "richtung": 660, "neigung": 48 },
    { "t": 109.5, "ziel": [0, 0, 0.3], "weite": 60, "richtung": 660, "neigung": 26 },
    { "t": 125.5, "ziel": [0, 0, 0.3], "weite": 42, "richtung": 632, "neigung": 18 }
  ]
}
