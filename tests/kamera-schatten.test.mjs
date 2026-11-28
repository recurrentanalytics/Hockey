// The follow camera of the quarter and the shadows of the figures: the numbers behind them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAHRT, neigungBei } from '../src/welt/spieler.js';
import { vorDerFigur } from '../src/welt/baeume.js';
import { FLECK, fleckRadius, querZumLicht } from '../src/welt/figurenschatten.js';

test('follow camera: near and flat between the houses, a little farther and steeper on the court', () => {
  assert.ok(FAHRT.nah < FAHRT.viertel && FAHRT.viertel < FAHRT.platz && FAHRT.platz < FAHRT.weit);
  assert.equal(neigungBei(FAHRT.nah), FAHRT.flachste);
  assert.ok(neigungBei(FAHRT.viertel) > 15 && neigungBei(FAHRT.viertel) < 22, `the quarter is seen ${neigungBei(FAHRT.viertel).toFixed(1)}° below the horizon`);
  assert.ok(FAHRT.platz - FAHRT.viertel >= 3 && FAHRT.platz <= 18, 'on the court clearly nearer than the old camera (22 m), so the world opens in the new view');
  assert.ok(neigungBei(FAHRT.platz) > neigungBei(FAHRT.viertel) && neigungBei(FAHRT.platz) < 26);
  assert.equal(neigungBei(2), neigungBei(FAHRT.nah)); assert.equal(neigungBei(99999), neigungBei(FAHRT.weit));
  for (let d = FAHRT.nah; d < FAHRT.weit; d += 1) assert.ok(neigungBei(d + 1) > neigungBei(d), 'the farther, the steeper');
  // the camera stays above head height, also at its nearest
  const hoehe = (d) => 1 + d * Math.sin((neigungBei(d) * Math.PI) / 180);
  assert.ok(hoehe(FAHRT.nah) > 2.2, `nearest camera ${hoehe(FAHRT.nah).toFixed(1)} m up`); assert.ok(hoehe(FAHRT.viertel) > 3.5 && hoehe(FAHRT.viertel) < 6);
});

test('window in the trees: only trees that could cover the player are redrawn with one', () => {
  const punkt = [0, 0], kamera = [0, -10], baum = (a, b, krone = 3) => ({ ab: [a, b], krone });
  assert.ok(vorDerFigur(punkt, kamera, baum(0, -5)), 'between camera and player');
  assert.ok(vorDerFigur(punkt, kamera, baum(2, -9)), 'beside the camera, its crown reaches into the view');
  assert.ok(vorDerFigur(punkt, kamera, baum(0, -12)), 'just behind the camera: the crown hangs over it');
  assert.ok(!vorDerFigur(punkt, kamera, baum(0, 6)), 'beyond the player');
  assert.ok(!vorDerFigur(punkt, kamera, baum(9, -5)), 'far to the side');
  assert.ok(!vorDerFigur(punkt, kamera, baum(0, -20)), 'far behind the camera');
  assert.ok(vorDerFigur(punkt, kamera, baum(7, -5), 6), 'a wide sprite counts by its width');
});

test('figure shadows: the cast face stands across the light, the patch fits under the feet', () => {
  const nah = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
  // sun in the south: the face runs east–west; sun in the east: north–south
  let q = querZumLicht(180); nah(Math.abs(q[0]), 1); nah(q[1], 0);
  q = querZumLicht(90); nah(q[0], 0); nah(Math.abs(q[1]), 1);
  for (const az of [0, 37, 118, 250, 359]) { const [x, y] = querZumLicht(az), s = [Math.sin((az * Math.PI) / 180), Math.cos((az * Math.PI) / 180)]; nah(x * x + y * y, 1); nah(x * s[0] + y * s[1], 0); }
  nah(querZumLicht(92, 2)[0], querZumLicht(90)[0]);
  assert.ok(fleckRadius(0.05) === FLECK.kleinster && fleckRadius(9) === FLECK.groesster);
  assert.ok(fleckRadius(1.1) > 0.3 && fleckRadius(1.1) < 0.6, 'a child\'s patch is about as wide as its feet');
  assert.ok(FLECK.nachts < FLECK.tags && FLECK.tags <= 0.5);
});

test('light: a low evening sun still throws shadows and warms the picture; clouds follow weather and day', async () => {
  const { visuals } = await import('../src/intro/environment.js'), { wolkenfeld, wolkenform, WOLKEN } = await import('../src/welt/wolken.js');
  // midsummer at the Boni, in summer time (two hours ahead of UTC): the same moments wherever the test runs
  const jahr = new Date().getFullYear(), wann = (h, m = 0) => new Date(Date.UTC(jahr, 5, 21, h - 2, m)), um = (h, m = 0) => visuals('sun', wann(h, m));
  const mittag = um(13), abend = um(20, 30), nacht = um(1);
  assert.ok(abend.sun.alt > 2 && abend.sun.alt < 12, `the evening sun stands ${abend.sun.alt.toFixed(1)}° high`);
  assert.ok(abend.sunlit > 0.3, `shadows in the evening (${abend.sunlit.toFixed(2)})`);
  assert.ok(abend.tint[0] / abend.tint[2] > 1.4, 'the evening is warm'); assert.ok(Math.abs(mittag.tint[0] / mittag.tint[2] - 1) < 0.12, 'noon is neutral');
  assert.ok(nacht.tint[2] > nacht.tint[0] && nacht.sunlit === 0, 'the night is blue and without sun');
  assert.ok(visuals('clouds', wann(20, 30)).tint[0] / visuals('clouds', wann(20, 30)).tint[2] < abend.tint[0] / abend.tint[2], 'no evening glow through a closed sky');
  // clouds: more of them the greyer the weather, none in fog, the same sky all day and another one tomorrow
  assert.ok(wolkenfeld('sun', 10).length < wolkenfeld('partly', 10).length && wolkenfeld('partly', 10).length < wolkenfeld('clouds', 10).length);
  assert.equal(wolkenfeld('fog', 10).length, 0); assert.deepEqual(wolkenfeld('partly', 10), wolkenfeld('partly', 10.7)); assert.notDeepEqual(wolkenfeld('partly', 10), wolkenfeld('partly', 11));
  for (const w of wolkenfeld('clouds', 3)) { assert.ok(w.weit >= WOLKEN.ring[0] && w.weit <= WOLKEN.ring[1]); assert.ok(w.hoch >= WOLKEN.hoch[0] && w.hoch <= WOLKEN.hoch[1]); assert.ok(w.form >= 0 && w.form < WOLKEN.formen); }
  const formen = Array.from({ length: WOLKEN.formen }, (_, f) => wolkenform(f).join('\n'));
  assert.equal(new Set(formen).size, WOLKEN.formen, 'every cloud shape is its own');
  for (const f of formen) { const zeilen = f.split('\n'); assert.equal(zeilen.length, WOLKEN.raster[1]); assert.ok(zeilen.at(-1).includes('s') && !zeilen[0].includes('w'), 'a flat shaded base, air above'); }
});

test('match: kits that look alike are told apart by an away kit', async () => {
  const { kitClash, TEAMS } = await import('../src/config.js');
  assert.ok(kitClash('borstentiere', 'vipers'), 'green against green');
  for (const gegner of ['blazers', 'waves', 'storm']) assert.ok(!kitClash('borstentiere', gegner), `Borstentiere against ${gegner} need no change`);
  assert.ok(!kitClash('borstentiere_away', 'vipers'), 'the cream away kit ends the clash');
  assert.ok(TEAMS.borstentiere_away && TEAMS.borstentiere_away.hidden, 'the away kit exists and is not offered as a team');
  assert.equal(kitClash('borstentiere', 'gibt-es-nicht'), false);
});

test('turning camera: keys mean the screen, the camera swings in behind the drive, looking ahead follows it', async () => {
  const { DREHEN, VORAUS, blickBei, drehung, vorausZiel } = await import('../src/welt/spieler.js'), { KAMERA } = await import('../src/welt/baeume.js');
  const nah = (a, b, wort = '') => assert.ok(Math.abs(a - b) < 1e-9, `${wort} ${a} ≈ ${b}`);
  // on the game camera's bearing the camera's directions are the court's axes: the first picture is the old one
  const start = blickBei(KAMERA.richtung); nah(start.vor[0], 0); nah(start.vor[1], 1); nah(start.rechts[0], 1); nah(start.rechts[1], 0);
  // a quarter turn to the right: what was to the right is now ahead
  const q = blickBei(KAMERA.richtung + 90); nah(q.vor[0], 1); nah(q.vor[1], 0); nah(q.rechts[0], 0); nah(q.rechts[1], -1);
  for (const k of [0, 77, 118.2, 200, 359]) { const { vor, rechts } = blickBei(k); nah(vor[0] ** 2 + vor[1] ** 2, 1); nah(vor[0] * rechts[0] + vor[1] * rechts[1], 0, 'at right angles'); nah(vor[1] * rechts[0] - vor[0] * rechts[1], 1, 'right is to the right of ahead'); }
  assert.equal(drehung(350, 10), 20); assert.equal(drehung(10, 350), -20); assert.equal(drehung(0, 180), -180); assert.equal(drehung(90, 90), 0);
  // driving sideways turns the camera that way until it stands behind the drive; driving straight at it turns nothing
  let kurs = KAMERA.richtung; const welt = [1, 0], dt = 1 / 30; // the figure drives along court axis a
  for (let i = 0; i < 30 * 12; i++) { const { rechts } = blickBei(kurs), seitlich = welt[0] * rechts[0] + welt[1] * rechts[1]; kurs += (seitlich * DREHEN.rate * dt * 180) / Math.PI; }
  assert.ok(Math.abs(drehung(kurs, KAMERA.richtung + 90)) < 2, `after a while the camera looks along the drive (${kurs.toFixed(1)}°)`);
  const zurKamera = blickBei(kurs).vor.map((x) => -x); nah(zurKamera[0] * blickBei(kurs).rechts[0] + zurKamera[1] * blickBei(kurs).rechts[1], 0, 'straight at the camera has no sideways part');
  assert.ok(DREHEN.rate > 0.6 && DREHEN.rate < 2, 'a bend, not a spin');
  // looking ahead, in the camera's own directions whatever its bearing
  for (const k of [KAMERA.richtung, 10, 250]) {
    const { vor, rechts } = blickBei(k), in_ = (v) => [v[0] * vor[0] + v[1] * vor[1], v[0] * rechts[0] + v[1] * rechts[1]];
    let z = vorausZiel(vor, vor); nah(in_(z.versatz)[0], VORAUS.weg); nah(in_(z.versatz)[1], 0); assert.equal(z.weiter, 1);
    z = vorausZiel(vor.map((x) => -x), vor); nah(in_(z.versatz)[0], -VORAUS.her); nah(z.weiter, 1 + VORAUS.weiter, 'towards the camera it steps back');
    z = vorausZiel(rechts, vor); nah(in_(z.versatz)[0], 0); nah(in_(z.versatz)[1], VORAUS.seit, 'to the right it looks to the right');
    z = vorausZiel([0, 0], vor); nah(z.versatz[0], 0); nah(z.versatz[1], 0); assert.equal(z.weiter, 1);
  }
});

test('camera rail: from looking up beside the figure out to a view over the city, without a jump', async () => {
  const { FAHRT, neigungBei, schiene } = await import('../src/welt/spieler.js');
  // far out: the quarter, the district, the city, ever steeper, never straight down
  assert.ok(FAHRT.weit >= 1500 && FAHRT.weit <= 2400, `out to ${FAHRT.weit} m: over the district, not past the edge of the place's aerial photo`);
  assert.ok(neigungBei(400) > 50 && neigungBei(400) < 65, 'the quarter at a glance'); assert.ok(neigungBei(FAHRT.weit) >= 72 && neigungBei(FAHRT.weit) < 88);
  for (let d = FAHRT.nah; d < FAHRT.weit; d *= 1.07) { assert.ok(neigungBei(d * 1.07) >= neigungBei(d), `steeper with distance at ${d.toFixed(0)} m`); assert.ok(neigungBei(d * 1.07) - neigungBei(d) < 2.5, `no jump at ${d.toFixed(0)} m`); }
  // the height of the camera above the ground grows all the way
  const hoehe = (d) => 1 + d * Math.sin((neigungBei(d) * Math.PI) / 180);
  assert.ok(hoehe(400) > 300 && hoehe(FAHRT.weit) > 1800);
  // the near end: the rail goes on into looking up, starting exactly where the zoom ends
  const anfang = schiene(FAHRT.nah, 0), eben = schiene(FAHRT.nah, 1e-6), oben = schiene(FAHRT.nah, 1);
  assert.deepEqual(anfang, { abstand: FAHRT.nah, neigung: FAHRT.flachste, ziel: 1 });
  assert.ok(Math.abs(eben.neigung - anfang.neigung) < 0.01 && Math.abs(eben.ziel - 1) < 0.01, 'no jump where looking up begins');
  assert.equal(oben.neigung, -FAHRT.hochblick); assert.ok(oben.ziel > 3, 'it looks at a point above the figure');
  for (const h of [0.1, 0.4, 0.7, 1]) { const o = schiene(FAHRT.nah, h), auge = o.ziel + o.abstand * Math.sin((o.neigung * Math.PI) / 180); assert.ok(auge >= FAHRT.tief - 1e-9 && auge < 2.7, `the camera stays above the ground (${auge.toFixed(2)} m at ${h})`); }
  assert.equal(schiene(200, 0.8).abstand, FAHRT.nah, 'looking up is the near end of the rail');
  assert.deepEqual(schiene(200, 0), { abstand: 200, neigung: neigungBei(200), ziel: 1 });
});

test('turning camera: a direction that is held keeps its meaning on the ground, so the camera comes to rest', async () => {
  const { DREHEN, blickBei, drehung, eingabeBezug } = await import('../src/welt/spieler.js'), { KAMERA } = await import('../src/welt/baeume.js');
  // the reference: taken when a direction begins, kept while it is held, taken anew for a clearly new one or by hand
  assert.equal(eingabeBezug(null, [0, 0], 100), null); assert.equal(eingabeBezug({ kurs: 5, winkel: 0 }, [0, 0], 100), null, 'nothing held: no reference');
  const b = eingabeBezug(null, [1, 0], 100); assert.deepEqual(b, { kurs: 100, winkel: 90 });
  assert.equal(eingabeBezug(b, [1, 0], 190), b, 'held: the camera may turn, the meaning stays');
  assert.equal(eingabeBezug(b, [0.98, 0.2], 190), b, 'a stick that wanders a little is the same direction');
  assert.deepEqual(eingabeBezug(b, [0, 1], 190), { kurs: 190, winkel: 0 }, 'a new direction means the picture as it is now');
  assert.deepEqual(eingabeBezug(b, [1, 0], 190, true), { kurs: 190, winkel: 90 }, 'turning by hand steers: the drive follows the camera');
  assert.ok(DREHEN.neuAb > 10 && DREHEN.neuAb < 45);
  // the whole loop, as spieler.js runs it: hold "right" for ten seconds
  const fahre = (eingabe, sekunden, festhalten = true) => {
    let kurs = KAMERA.richtung, bezug = null, ort = [0, 0]; const dt = 1 / 30, kurse = [];
    for (let i = 0; i < sekunden * 30; i++) {
      bezug = festhalten ? eingabeBezug(bezug, eingabe, kurs) : { kurs };
      const fest = blickBei(bezug.kurs), r = [fest.rechts[0] * eingabe[0] + fest.vor[0] * eingabe[1], fest.rechts[1] * eingabe[0] + fest.vor[1] * eingabe[1]], l = Math.hypot(...r);
      ort = [ort[0] + (r[0] / l) * 5.5 * dt, ort[1] + (r[1] / l) * 5.5 * dt];
      const seitlich = (r[0] * blickBei(kurs).rechts[0] + r[1] * blickBei(kurs).rechts[1]) / l;
      if (Math.abs(seitlich) > DREHEN.ruhe) kurs += (seitlich * DREHEN.rate * dt * 180) / Math.PI;
      kurse.push(kurs);
    }
    return { kurs, ort, kurse };
  };
  const rechts = fahre([1, 0], 10);
  assert.ok(Math.abs(drehung(KAMERA.richtung + 90, rechts.kurs)) < 6, `the camera stands behind the drive (${(rechts.kurs - KAMERA.richtung).toFixed(1)}° turned)`);
  assert.ok(Math.abs(rechts.kurse.at(-1) - rechts.kurse.at(-60)) < 0.5, 'and rests there');
  assert.ok(Math.abs(rechts.ort[1]) < 0.01 && rechts.ort[0] > 50, 'the figure drove a straight line');
  // the fault this replaces: taken from the turning picture, "right" never ends and the figure drives in circles
  const kreis = fahre([1, 0], 10, false);
  assert.ok(kreis.kurs - KAMERA.richtung > 300, 'without the reference the camera circles'); assert.ok(Math.hypot(...kreis.ort) < 12, 'and the figure goes nowhere');
  // a stick pushed up and a little to the side: a small swing, then rest
  const schraeg = fahre([0.3, 0.95], 6); assert.ok(schraeg.kurs - KAMERA.richtung > 8 && schraeg.kurs - KAMERA.richtung < 20 && Math.abs(schraeg.kurse.at(-1) - schraeg.kurse.at(-60)) < 0.5);
  // straight into the picture or straight out of it: nothing turns
  assert.equal(fahre([0, 1], 3).kurs, KAMERA.richtung); assert.equal(fahre([0, -1], 3).kurs, KAMERA.richtung);
});
