// An afternoon at the Boni (src/welt/nachmittag.js): the encounters, the challenge, experiences and jerseys; and the
// match to three goals the challenge plays (src/game/referee.js, torGrenze).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ORTE, ERLEBNISSE, TRIKOTS, HERAUSFORDERUNG, neuerStand, ladeStand, freieTrikots, erlebe, waehleTrikot, spielEnde, nachDemSpiel,
  ballOrtFuer, ballSchritt, winkSchritt, trickSchritt, istTrikotgruen, trikotFarben,
} from '../src/welt/nachmittag.js';
import { baueHindernisse, loese, aufDemPlatz } from '../src/welt/hindernisse.js';
import { platzmeter } from '../src/welt/baeume.js';
import { Match, resolveRules, seed } from './helpers/headless.mjs';

const G = 'locations/boni/geo/', json = (f) => JSON.parse(fs.readFileSync(G + f, 'utf8'));

test('afternoon: every place of an encounter is free: not in a house, not inside a fence, off the court', () => {
  const frame = json('rahmen.json');
  const welt = baueHindernisse({ gebaeude: json('gebaeude.geojson'), einfriedungen: json('einfriedungen.geojson'), platz: json('platz.geojson'), frame });
  const frei = (p) => { const q = loese(p, p, welt); return Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6 && !welt.haeuser.some((h) => p[0] > h.box[0] && p[0] < h.box[2] && p[1] > h.box[1] && p[1] < h.box[3]); };
  for (const p of [ORTE.herausforderer, ...ORTE.baelle]) { assert.ok(frei(p), `${p} is free`); assert.ok(!aufDemPlatz(p), `${p} is off the court`); }
  const g = platzmeter(frame, ORTE.klettergeruest);
  assert.ok(Math.hypot(...g) > 20 && Math.hypot(...g) < 80, 'the climbing frame is on the square, beside the court');
  assert.ok(Math.hypot(ORTE.herausforderer[0] - 10.9, ORTE.herausforderer[1] + 9) < 4, 'the challenger stands at the court entrance');
});

test('afternoon: experiences, and a jersey for each, by different paths; winning is one of them, losing another', () => {
  let s = neuerStand();
  assert.deepEqual(freieTrikots(s).map((t) => t.id), ['verein']);
  const r = erlebe(s, 'ball'); s = r.stand;
  assert.equal(r.neu, true); assert.deepEqual(r.trikots.map((t) => t.id), ['sonne']);
  assert.equal(erlebe(s, 'ball').neu, false, 'once only');
  assert.throws(() => erlebe(s, 'quest'), /unbekannt/);
  // every experience that brings a jersey is a different one, and both winning and losing bring one
  const wege = TRIKOTS.filter((t) => t.durch).map((t) => t.durch);
  assert.equal(new Set(wege).size, wege.length); assert.ok(wege.includes('sieg') && wege.includes('gekaempft'));
  for (const w of wege) assert.ok(w in ERLEBNISSE);
  assert.equal(waehleTrikot(s, 'orange').trikot, 'verein', 'a jersey not yet found cannot be worn');
  assert.equal(waehleTrikot(s, 'sonne').trikot, 'sonne');
});

test('afternoon: the saved game survives junk and old versions', () => {
  assert.deepEqual(ladeStand(null), neuerStand());
  assert.deepEqual(ladeStand('kaputt'), neuerStand());
  const s = ladeStand({ erlebt: { ball: '2026-11-29', quest: 'x', trick: 5 }, trikot: 'sonne', spiele: 3, siege: -1, tore: 2.7 });
  assert.deepEqual(s.erlebt, { ball: '2026-11-29' }); assert.equal(s.trikot, 'sonne'); assert.equal(s.spiele, 3); assert.equal(s.siege, 0); assert.equal(s.tore, 2);
  assert.equal(ladeStand({ trikot: 'orange' }).trikot, 'verein', 'a jersey not earned falls back');
  assert.deepEqual(ladeStand(JSON.parse(JSON.stringify(s))), s, 'round trip');
});

test('afternoon: the end of a challenge counts what happened, and the challenger answers', () => {
  let r = spielEnde(neuerStand(), { score: { home: 1, away: 3 }, winner: 'away' });
  assert.deepEqual(r.neu, ['spiel', 'tor', 'gekaempft']); assert.equal(r.gewonnen, false);
  assert.deepEqual(r.trikots.map((t) => t.id).sort(), ['kirsche', 'meer']);
  assert.equal(nachDemSpiel(r), 'Knapp! Revanche?', 'a goal of your own: close, not "next time you will score"');
  assert.equal(nachDemSpiel(spielEnde(neuerStand(), { score: { home: 3, away: 1 }, winner: 'home' })), 'Du bist echt schnell! Nochmal?', 'a 3:1 is no win to nil');
  r = spielEnde(r.stand, { score: { home: 3, away: 0 }, winner: 'home' });
  assert.match(nachDemSpiel(r), /zu null/);
  assert.deepEqual(r.neu, ['revanche', 'sieg']); assert.equal(r.stand.spiele, 2); assert.equal(r.stand.siege, 1); assert.equal(r.stand.tore, 4);
  assert.match(nachDemSpiel({ ...r, score: { home: 3, away: 0 } }), /zu null/);
  assert.deepEqual(spielEnde(neuerStand(), { score: { home: 0, away: 0 }, winner: null }).neu, ['spiel', 'gekaempft'], 'a draw is no defeat, but no win either');
});

test('afternoon: the ball is picked up near it, carried, and handed over on the court', () => {
  let ball = { ort: [-4, -28], getragen: false, abgegeben: false };
  let r = ballSchritt(ball, [10, 10]); assert.equal(r.ereignis, null);
  r = ballSchritt(ball, [-4.5, -27.5]); assert.equal(r.ereignis, 'aufgenommen'); ball = r.ball;
  r = ballSchritt(ball, [-3, -20]); assert.equal(r.ereignis, null); assert.deepEqual(r.ball.ort, [-3, -20], 'it comes along'); ball = r.ball;
  r = ballSchritt(ball, [0, 0]); assert.equal(r.ereignis, 'abgegeben'); ball = r.ball;
  assert.equal(ballSchritt(ball, [-4, -28]).ereignis, null, 'handed over: done');
  assert.deepEqual(ballOrtFuer(0), ORTE.baelle[0]); assert.deepEqual(ballOrtFuer(5), ORTE.baelle[1]); assert.deepEqual(ballOrtFuer(-1), ORTE.baelle.at(-1));
});

test('afternoon: someone waves now and then, not all the time, never the same one again at once', () => {
  const leute = [{ kennung: 'a', ab: [2, 0] }, { kennung: 'b', ab: [3, 0] }, { kennung: 'c', ab: [30, 0] }];
  let w = { zuletzt: -Infinity, je: {} };
  let r = winkSchritt(w, [0, 0], leute, 0); assert.equal(r.wer.kennung, 'a', 'the nearest'); w = r.w;
  assert.equal(winkSchritt(w, [0, 0], leute, 5000).wer, null, 'a pause between two');
  r = winkSchritt(w, [0, 0], leute, 25000); assert.equal(r.wer.kennung, 'b', 'not the same one again so soon'); w = r.w;
  assert.equal(winkSchritt(w, [0, 0], leute, 50000).wer, null, 'nobody else near');
  assert.equal(winkSchritt(w, [0, 0], leute, 200000).wer.kennung, 'a', 'later the first one again');
  assert.equal(winkSchritt({ zuletzt: -Infinity, je: {} }, [20, 0], leute, 0).wer, null, 'nobody near');
});

test('afternoon: once round the climbing frame is a trick; half a round, or too slow, or too far, is not', () => {
  const mitte = [8, 48];
  const fahre = (schritte, radius = 4, dt = 0.2, bis = 1) => {
    let t = { winkel: 0, letzter: null, uhr: 0 }, geschafft = false;
    for (let i = 0; i <= schritte; i++) { const a = (i / schritte) * 2 * Math.PI * bis; const r = trickSchritt(t, [mitte[0] + radius * Math.cos(a), mitte[1] + radius * Math.sin(a)], mitte, dt); t = r.t; geschafft ||= r.geschafft; }
    return geschafft;
  };
  assert.equal(fahre(40), true, 'a full round in 8 s');
  assert.equal(fahre(40, 4, 0.2, -1), true, 'the other way round too');
  assert.equal(fahre(20, 4, 0.2, 0.5), false, 'half a round');
  assert.equal(fahre(40, 4, 1), false, 'too slow: 40 s');
  assert.equal(fahre(40, 15), false, 'too far away');
});

test('afternoon: the jersey colours change only the club green, keeping light and shade', () => {
  assert.ok(istTrikotgruen('#2d5034') && istTrikotgruen('#213c29') && istTrikotgruen('#4b764f'));
  assert.ok(!istTrikotgruen('#edb886') && !istTrikotgruen('#290d03') && !istTrikotgruen('#35382b'), 'skin, outline and the grey-green trousers stay');
  const k = trikotFarben(['#2d5034', '#213c29', '#4b764f', '#edb886'], '#c2453c');
  assert.equal(k.size, 3); assert.ok(!k.has('237,184,134'));
  const [haupt, dunkel, hell] = [k.get('45,80,52'), k.get('33,60,41'), k.get('75,118,79')];
  const l = (c) => c.reduce((a, b) => a + b, 0);
  assert.ok(l(dunkel) < l(haupt) && l(haupt) < l(hell), 'shade and light stay in order');
  assert.ok(haupt[0] > haupt[1] && haupt[0] > haupt[2], 'it is red now');
  assert.equal(trikotFarben(['#2d5034'], null).size, 0, 'the club green: nothing to change');
});

test('challenge: a match to three goals ends with the third goal, at once', () => {
  seed(3);
  const rules = { ...resolveRules('worldskate', 5), ...HERAUSFORDERUNG.regeln };
  const m = new Match({ home: { team: 'blazers', skaters: 4 }, away: { team: 'waves', skaters: 4 }, humans: [], ai: [], rules });
  assert.equal(rules.periods, 1); assert.equal(rules.periodSeconds, 180);
  m.score.home = 2; assert.equal(m.ref.onGoal('home'), false, 'two goals: on');
  m.score.home = 3; assert.equal(m.ref.onGoal('home'), true);
  assert.equal(m.state, 'final'); assert.equal(m.ref.result.winner, 'home');
  assert.ok(m.events.some((e) => e.type === 'final' && e.winner === 'home'));
  // without a limit nothing changes
  const n = new Match({ home: { team: 'blazers', skaters: 4 }, away: { team: 'waves', skaters: 4 }, humans: [], ai: [], rules: resolveRules('worldskate', 5) });
  n.score.home = 9; assert.equal(n.ref.onGoal('home'), false); assert.notEqual(n.state, 'final');
});
