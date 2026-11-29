// The game menu: one short page before a match (src/scenes/mainMenu.js). What it needs from plain data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { settings, OPTIONS, stepOpponent } from '../src/settings.js';
import { periodLabel, resolveRules, RULESETS } from '../src/game/rules.js';
import { SKILL } from '../src/game/goalie.js';

test('a first match is short and easy, one player against the computer', () => {
  assert.equal(settings.periodLength, 5);
  assert.equal(settings.difficulty, 'easy');
  assert.equal(settings.players, 'one');
  assert.deepEqual(OPTIONS.players.map((o) => o.value), ['one', 'versus', 'coop']);
});

test('the opponent row walks through the teams and never lands on the own team', () => {
  const teams = OPTIONS.awayTeam;
  assert.ok(teams.length >= 3);
  const home = teams[1].value;
  let away = teams[0].value;
  const seen = new Set();
  for (let i = 0; i < teams.length * 2; i++) { away = stepOpponent(teams, home, away, 1); assert.notEqual(away, home); seen.add(away); }
  assert.equal(seen.size, teams.length - 1, 'every other team comes up');
  // backwards over the own team too
  assert.equal(stepOpponent(teams, home, teams[2].value, -1), teams[0].value);
  // an opponent that is not in the list (an old saved value) is replaced by a real one
  assert.notEqual(stepOpponent(teams, home, 'gibtsnicht', 1), home);
  // one team only: nothing to step to
  assert.equal(stepOpponent([{ value: 'a' }], 'a', 'a', 1), 'a');
});

test('the match length says what it is, for the rulebook length too', () => {
  assert.equal(periodLabel('worldskate', 5), '2 × 5 MIN');
  assert.equal(periodLabel('worldskate', 'rulebook'), '2 × 20 MIN (REGELBUCH)');
  for (const id of Object.keys(RULESETS)) {
    const r = resolveRules(id, 'rulebook');
    assert.ok(periodLabel(id, 'rulebook').startsWith(`${r.periods} × ${r.periodSeconds / 60} MIN`), id);
  }
  for (const o of OPTIONS.periodLength) assert.match(periodLabel(settings.ruleset, o.value), /^\d × \d+ MIN/);
});

test('every level of the menu has a goalie of its own, and each one is harder than the one before', () => {
  const levels = OPTIONS.difficulty.map((o) => o.value);
  assert.deepEqual(levels, ['kids', 'easy', 'normal', 'hard']);
  for (const l of levels) assert.ok(SKILL[l], `goalie for ${l}`);
  for (let i = 1; i < levels.length; i++) {
    const a = SKILL[levels[i - 1]], b = SKILL[levels[i]];
    assert.ok(a.react > b.react && a.speed < b.speed && a.dive < b.dive && a.err > b.err, `${levels[i - 1]} is easier than ${levels[i]}`);
  }
});
