// Die Looks der grauen Stadt (src/drei/look3.js) und das Zeug auf den Straßen (src/drei/strassenzeug3.js), soweit sie ohne
// Browser rechnen: die Wahl per Adresse, der getaute Kreis als Zahl, die Formen der Autos unter Schnee und wo etwas steht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, lookAusAdresse, tauKreis, tauAn, TAU_BLATT, streu } from '../src/drei/look3.js';
import { sonnenRichtung, schwadeWeiter, schwadeSicht } from '../src/drei/staublicht3.js';
import { fensterLichter, MAX_FENSTERLICHT, festeSonne, sonnenFlackern, wolkenMaske, wolkenTor } from '../src/drei/look3.js';
import { reihenPlaetze, papierBlaetter, eisAuto, bau, schneeAuto, schneeRad, dinge, AUTOFORMEN, TEIL, grundLeser, strassenPlaetze, fussSpuren, raeumSeite } from '../src/drei/strassenzeug3.js';

test('?look= wählt a bis d oder fluch, alles andere bleibt beim Standard fluch', () => {
  assert.equal(lookAusAdresse(''), 'fluch');
  for (const k of Object.keys(LOOKS)) assert.equal(lookAusAdresse(`?x=1&look=${k}`), k);
  assert.equal(lookAusAdresse('?look=D'), 'd', 'Großschreibung gilt');
  assert.equal(lookAusAdresse('?look=fluch'), 'fluch', 'der Fluch ist Aktenstaub');
  assert.equal(lookAusAdresse('?look=constructor'), 'fluch', 'nur eigene Namen gelten');
  assert.equal(lookAusAdresse('?look=z'), 'fluch');
  assert.equal(lookAusAdresse('?look='), 'fluch');
  assert.equal(lookAusAdresse('?geschichte=0'), 'a', 'die freie Welt bleibt ohne Fluch');
  assert.equal(lookAusAdresse('?sicht=boni'), 'a', 'Prüfansichten ohne Geschichte');
  assert.equal(lookAusAdresse('?geschichte=1&akt=2'), 'fluch', 'mit Geschichte gilt der Fluch');
  assert.equal(lookAusAdresse('?geschichte=0&look=fluch'), 'fluch', 'ausdrücklich gewählt gilt immer');
});

test('der getaute Kreis: bereinigt, innen voll, weich nach außen, null bei Radius 0 oder Unsinn', () => {
  assert.deepEqual(tauKreis({ x: 3, y: -4, radius: 20, staerke: 2 }), { x: 3, y: -4, radius: 20, staerke: 1 });
  assert.equal(tauKreis({ radius: 0 }).staerke, 0, 'ohne Radius kein Kreis');
  assert.equal(tauKreis({ x: NaN, radius: Infinity }).radius, 0, 'Unsinn macht keinen Kreis');
  const k = { x: 0, y: 0, radius: 40, staerke: 1 };
  assert.equal(tauAn(k, 0, 0), 1);
  assert.equal(tauAn(k, 20, 0), 1, 'bis zu drei Fünfteln voll');
  assert.equal(tauAn(k, 41, 0), 0);
  const mitte = tauAn(k, 30, 0);
  assert.ok(mitte > 0 && mitte < 1, 'dazwischen weich');
  assert.ok(tauAn(k, 25, 0) > tauAn(k, 35, 0), 'nach außen nimmt es ab');
  assert.equal(tauAn({ ...k, staerke: 0.5 }, 0, 0), 0.5);
  assert.ok(TAU_BLATT.radius > 0 && TAU_BLATT.x === 0 && TAU_BLATT.y === 0, 'das Blatt: ein Kreis am Mittelpunkt des Boni');
});

test('streu: gleiche Eingabe, gleiches Bild; Werte in [0, 1)', () => {
  assert.equal(streu(3, 4, 5), streu(3, 4, 5));
  assert.notEqual(streu(3, 4, 5), streu(4, 3, 5));
  for (let i = 0; i < 200; i++) { const v = streu(i, i * 7, 3); assert.ok(v >= 0 && v < 1); }
});

/** Eine Form ist heil: alles endlich, Indizes im Bereich, Normalen etwa Länge 1, Teile bekannt. */
function pruefeForm(f, name) {
  assert.ok(f.ecken > 0 && f.dreiecke > 0, `${name}: nicht leer`);
  assert.equal(f.positionen.length, f.ecken * 3); assert.equal(f.normalen.length, f.ecken * 3); assert.equal(f.teile.length, f.ecken);
  assert.ok([...f.positionen].every(Number.isFinite), `${name}: Positionen endlich`);
  assert.ok([...f.normalen].every(Number.isFinite), `${name}: Normalen endlich`);
  assert.ok(f.indizes.every((i) => i < f.ecken), `${name}: Indizes im Bereich`);
  assert.equal(f.indizes.length % 3, 0);
  const bekannt = new Set(Object.values(TEIL));
  assert.ok([...f.teile].every((t) => bekannt.has(t)), `${name}: Teile bekannt`);
  for (let i = 0; i < f.ecken; i++) { const l = Math.hypot(f.normalen[3 * i], f.normalen[3 * i + 1], f.normalen[3 * i + 2]); assert.ok(l < 1.001 && (l > 0.99 || l === 0), `${name}: Normale ${i} hat Länge ${l}`); }
}

test('Autos unter Schnee: vier Größen, heile Netze, Haube über dem Lack, Scheibe, Maße stimmen', () => {
  const laenge = {};
  for (const [k, form] of Object.entries(AUTOFORMEN)) {
    const f = schneeAuto(form); pruefeForm(f, k);
    const xs = [], ys = [], zs = [];
    for (let i = 0; i < f.ecken; i++) { xs.push(f.positionen[3 * i]); ys.push(f.positionen[3 * i + 1]); zs.push(f.positionen[3 * i + 2]); }
    laenge[k] = Math.max(...xs) - Math.min(...xs);
    assert.ok(Math.abs(laenge[k] - form.L) < 0.4, `${k}: Länge ${laenge[k]} nahe ${form.L}`);
    assert.ok(Math.max(...ys) - Math.min(...ys) > form.W && Math.max(...ys) - Math.min(...ys) < form.W + 0.4, `${k}: Breite mit leichtem Überhang`);
    assert.ok(Math.min(...zs) >= 0, `${k}: nichts unter dem Boden`);
    assert.ok(Math.max(...zs) > form.tops.reduce((m, [, h]) => Math.max(m, h), 0) - 0.05, `${k}: Dach so hoch wie die Hauben-Linie`);
    for (const teil of [TEIL.schnee, TEIL.lack, TEIL.dunkel, TEIL.scheibe, TEIL.licht]) assert.ok([...f.teile].includes(teil), `${k}: Teil ${teil} da`);
    // die Haube ist dick: die Schneeteile reichen über den Lack hinaus (Überhang)
    let lackBreite = 0, schneeBreite = 0;
    for (let i = 0; i < f.ecken; i++) { const y = Math.abs(f.positionen[3 * i + 1]); if (f.teile[i] === TEIL.lack) lackBreite = Math.max(lackBreite, y); if (f.teile[i] === TEIL.schnee) schneeBreite = Math.max(schneeBreite, y); }
    assert.ok(schneeBreite > lackBreite, `${k}: Schnee hängt über den Lack`);
  }
  assert.ok(laenge.klein < laenge.kombi && laenge.kombi < laenge.liefer, 'Größenmix: vom Kleinwagen bis zum Transporter');
});

test('Fahrrad und Dinge der Straße: alle Netze heil, jedes mit Schnee oder dunklen Teilen', () => {
  pruefeForm(schneeRad(), 'fahrrad');
  const alle = dinge();
  for (const k of ['tonne', 'lampe', 'briefkasten', 'litfass', 'wartehaus', 'salzkiste', 'schlitten', 'schneemann', 'weihnachtsbaum', 'raeumwall']) {
    assert.ok(alle[k], `${k} gibt es`); pruefeForm(alle[k], k);
    assert.ok([...alle[k].teile].includes(TEIL.schnee), `${k}: trägt Schnee`);
  }
  assert.ok(alle.tonne.dreiecke < 400 && alle.lampe.dreiecke < 400, 'Dinge bleiben klein (Handy)');
});

test('bau: ein Kasten hat 12 Dreiecke und seine Normalen zeigen nach außen', () => {
  const f = bau().kasten(0, 2, 0, 1, 0, 1, TEIL.ding).fertig();
  assert.equal(f.dreiecke, 12);
  for (let i = 0; i < f.ecken; i++) {
    const p = [f.positionen[3 * i] - 1, f.positionen[3 * i + 1] - 0.5, f.positionen[3 * i + 2] - 0.5], n = [f.normalen[3 * i], f.normalen[3 * i + 1], f.normalen[3 * i + 2]];
    assert.ok(p[0] * n[0] + p[1] * n[1] + p[2] * n[2] > 0, 'nach außen');
  }
});

/** Ein Grund aus Streifen: Fahrbahn (1) y −10…0, Gehweg (2) y 0…3, Haus (3) y 3…20; Rest 0 (die Fahrbahn reicht bis y −300 hier: −10…0 genügt der Probe). Bild 600 × 600 m, 1 m je Pixel. */
function grundBild() {
  const w = 600, h = 600, d = new Uint8Array(w * h * 4), lage = { west: -300, sued: -300, seite: 600 };
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const y = lage.sued + py + 0.5; d[((h - 1 - py) * w + px) * 4] = y < 0 ? 1 : y < 3 ? 2 : y < 20 ? 3 : 0; }
  return { art: grundLeser(d, w, h, lage), lage };
}

test('grundLeser liest die Nutzung an Metern um den Platz, außerhalb 0', () => {
  const { art } = grundBild();
  assert.equal(art(0, -5), 1); assert.equal(art(0, 1.5), 2); assert.equal(art(0, 10), 3); assert.equal(art(0, 25), 0);
  assert.equal(art(-301, 0), 0); assert.equal(art(0, -301), 0);
});

test('Straßenzeug steht nur auf Gehwegen, am Bordstein oder an der Wand, nie nahe dem Platz, und überall gleich', () => {
  const { art } = grundBild();
  const frei = 4, grenzen = { west: -298, sued: -9, ost: 298, nord: 20, mitte: [0, 1.5], frei };
  const a = strassenPlaetze(art, grenzen), b = strassenPlaetze(art, grenzen);
  assert.deepEqual(a, b, 'gleiche Eingabe, gleiche Plätze');
  assert.ok(a.length > 20, `genug Plätze (${a.length})`);
  const arten = new Set(a.map((p) => p.art));
  assert.ok(arten.has('lampe') && arten.has('tonne'), 'Laternen und Mülltonnen');
  for (const p of a) {
    assert.equal(art(p.x, p.y), 2, `${p.art} steht auf dem Gehweg`);
    assert.ok(Math.hypot(p.x, p.y - 1.5) >= frei, `${p.art} nicht am Platz`);
    assert.ok(p.rang >= 0 && p.rang < 1 && p.zufall >= 0 && p.zufall < 1);
  }
  const grenze = { lampe: 90, tonne: 110 };
  for (const [k, g] of Object.entries(grenze)) assert.ok(a.filter((p) => p.art === k).length <= g, `${k} bleibt unter der Grenze`);
  // Wandzeug (Weihnachtsbaum, Schneemann, Schlitten) nur dort, wo ein Haus anliegt und keine Straße
  for (const p of a.filter((x) => ['weihnachtsbaum', 'schneemann', 'schlitten'].includes(x.art))) assert.ok(art(p.x, p.y + 1.9) === 3 || art(p.x, p.y - 1.9) === 3 || art(p.x + 1.9, p.y) === 3 || art(p.x - 1.9, p.y) === 3);
});

test('Fußspuren bleiben auf dem Gehweg; Räumwall liegt auf der Seite ohne Fahrbahn', () => {
  const { art } = grundBild();
  const s = fussSpuren(art, [{ x: -10, y: 1.5, zufall: 0 }, { x: 5, y: 0.5, zufall: 0.25 }, { x: 0, y: 1.5, zufall: 0.5 }]);
  assert.ok(s.length > 5, 'es gibt Schritte');
  for (const t of fussSpuren(art, [{ x: -10, y: 1.5, zufall: 0 }])) assert.ok(t.y > 0.9 && t.y < 2.1, 'entlang des Gehwegs');
  // ein Auto auf der Fahrbahn, nach Osten geparkt: links (Norden) liegt der Gehweg, rechts die Fahrbahn
  assert.equal(raeumSeite(art, [0, -1.2], [1, 0]), 1, 'der Wall links, wo der Gehweg ist');
  assert.equal(raeumSeite(art, [0, -7], [1, 0]), 0, 'mitten auf der Fahrbahn: unbekannt');
});

test('Reihen im Fluch: Laternen und Tonnen immer im gleichen Abstand, abwechselnd, nur am Bordstein, nie am Platz', () => {
  const { art } = grundBild();
  const alle = reihenPlaetze(art, { west: -298, sued: -9, ost: 298, nord: 20, mitte: [0, 1.5], frei: 22, abstand: 18 }), r = alle.filter((p) => p.art !== 'kiste');
  assert.ok(alle.some((p) => p.art === 'kiste'), 'Aktenkisten an den Wänden'); assert.deepEqual(new Set(r.map((p) => p.art)), new Set(['lampe', 'schild', 'tonne']), 'Laterne, leeres Schild, Tonne im Wechsel');
  assert.ok(r.length > 20, `Reihe da (${r.length})`);
  const xs = r.map((p) => p.x).sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) assert.ok((xs[i] - xs[i - 1]) % 18 === 0 && xs[i] - xs[i - 1] >= 18, `Abstand ein Vielfaches von 18 (${xs[i] - xs[i - 1]}; größer nur dort, wo der Platz Raum nimmt)`);
  r.sort((a, b) => a.x - b.x).forEach((p, i) => { if (i && p.x - r[i - 1].x === 18) assert.notEqual(p.art, r[i - 1].art, 'abwechselnd'); assert.equal(art(p.x, p.y), 2); assert.ok(Math.hypot(p.x, p.y - 1.5) >= 22); });
  assert.deepEqual(alle, reihenPlaetze(art, { west: -298, sued: -9, ost: 298, nord: 20, mitte: [0, 1.5], frei: 22, abstand: 18 }), 'immer dasselbe');
});

test('Fensterlicht: ein Ort ist ein Eintrag, aus nimmt ihn weg, höchstens acht, Unsinn wird übergangen', () => {
  const f = fensterLichter();
  assert.equal(f.setze([10, 20], true), 1); assert.equal(f.setze({ x: 10.4, y: 20.3 }, true, 9), 1, 'derselbe Ort');
  assert.deepEqual(f.alle(), [[10.4, 20.3, 9]]);
  assert.equal(f.setze([10, 20], false), 0);
  f.setze([NaN, 1], true); assert.equal(f.alle().length, 0);
  for (let i = 0; i < 30; i++) f.setze([i * 50, 0]);
  assert.equal(f.alle().length, MAX_FENSTERLICHT); assert.equal(f.alle()[0][0], 6 * 50, 'das älteste geht');
  assert.ok(MAX_FENSTERLICHT >= 24, 'viele Häuser zugleich');
  f.leer(); f.setze([1, 2], true, 9, { leute: true, schimmer: 3, t0: 5 });
  assert.deepEqual(f.eintraege(), [{ x: 1, y: 2, radius: 9, leute: true, schimmer: 1, t0: 5 }], 'Leute, Schimmer (bis 1), Zeit des Anschaltens');
});

test('Staublicht: die Sonne steht tief neben der Blickrichtung, Schwaden laufen im Kasten um und blenden am Rand aus', () => {
  const d = sonnenRichtung(0); assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9 && d[2] > 0 && d[2] < 0.2, 'tief');
  const p = schwadeWeiter([99, 0], [1, 0], 2, [0, 0], 100); assert.ok(p[0] < -97 && p[0] >= -99, 'läuft hinten wieder herein');
  const q = schwadeWeiter([-99, 5], [-1, 0], 3, [0, 0], 100); assert.ok(q[0] > 96);
  assert.ok(schwadeSicht([0, 0], [0, 0], 100, 40) > 0.99); assert.equal(schwadeSicht([100, 0], [0, 0], 100, 40), 0); assert.equal(schwadeSicht([0, 0], [0, 0], 100, 2), 0, 'direkt vor der Kamera: nichts');
});

test('Papier am Boden: Verwehungen an Wänden und Bordsteinen, nur auf Gehweg und Fahrbahn, nie am Platz; Auto im Fluch ist ein heiles Netz', () => {
  const { art } = grundBild();
  const b = papierBlaetter(art, { west: -298, sued: -9, ost: 298, nord: 20, mitte: [0, 1.5], frei: 20 });
  assert.ok(b.length > 30 && b.length <= 1400, `Blätter da (${b.length})`);
  for (const s of b) { assert.ok([1, 2].includes(art(s.x, s.y)) || Math.abs(s.x) < 400, 'auf dem Boden'); assert.ok(s.z >= 0 && s.z < 0.3); }
  const nahPlatz = papierBlaetter(art, { west: -298, sued: -9, ost: 298, nord: 20, mitte: [0, 1.5], frei: 20 }).filter((s) => Math.hypot(s.x, s.y - 1.5) < 18);
  assert.ok(nahPlatz.length <= 12, 'nahe dem Platz liegt (fast) nichts: nur die Streu der Haufen an seinem Rand');
  assert.deepEqual(b, papierBlaetter(art, { west: -298, sued: -9, ost: 298, nord: 20, mitte: [0, 1.5], frei: 20 }), 'immer dasselbe');
  const f = eisAuto();
  assert.ok(f.dreiecke > 20 && [...f.positionen].every(Number.isFinite) && f.indizes.every((i) => i < f.ecken), 'das Eis-Auto ist heil');
  assert.ok(![...f.teile].includes(TEIL.schnee), 'keine Schneehaube mehr');
});

test('Die Zeit steht still: feste tiefe Sonne, Flackern nur kurz alle paar Minuten, Wolken ab und zu', () => {
  const a = festeSonne(0), b = festeSonne(5000);
  assert.deepEqual(a, b, 'ohne Wandern ändert sich nichts');
  assert.ok(Math.abs(Math.hypot(...a) - 1) < 1e-9 && a[2] > 0.1 && a[2] < 0.35, 'tief');
  const c = festeSonne(600, true); assert.notDeepEqual(c, a, '?licht=wechsel: sie wandert');
  assert.equal(sonnenFlackern(10), 1); assert.equal(sonnenFlackern(100), 1);
  let ab = 0; for (let t = 168; t < 171.2; t += 0.05) if (Math.abs(sonnenFlackern(t) - 1) > 0.02) ab++;
  assert.ok(ab > 3 && ab < 40, 'ein kurzer Ruck');
  for (let t = 0; t < 500; t += 1) assert.ok(Math.abs(sonnenFlackern(t) - 1) <= 0.18 + 1e-9, 'kaum merklich');
  let da = 0, n = 0; for (let t = 0; t < 400; t += 1) { n++; if (wolkenTor(t) > 0.5) da++; }
  assert.ok(da > 10 && da < n * 0.5, `Wolken nur ab und zu (${da} von ${n})`);
  assert.equal(wolkenMaske(10, 10, 0.3, 0.2, 0), 0, 'ohne Tor keine Wolke');
  let hell = 0, dunkel = 0; for (let x = -600; x < 600; x += 25) { const v = wolkenMaske(x, 40, 0.1, 0.1, 1); assert.ok(v >= 0 && v <= 1); if (v > 0.9) dunkel++; if (v < 0.05) hell++; }
  assert.ok(hell > 3 && dunkel > 3, 'Flecken und Lücken');
});
