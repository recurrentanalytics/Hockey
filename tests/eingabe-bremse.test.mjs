// Ältere gespeicherte Tastenbelegungen bekommen die später dazugekommene Taste BREMSEN (docs/hockey/PLAN.md, Stufe B),
// ohne eine schon anders belegte Taste doppelt zu vergeben.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= { addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { ergaenzeFehlende } = await import('../src/input/manager.js');
const { defaultProfile } = await import('../src/input/actions.js');

test('an old saved keyboard profile gains the brake key, a key already in use is not taken twice', () => {
  const alt = defaultProfile('kb1'); delete alt.brake;
  assert.deepEqual(ergaenzeFehlende(alt, defaultProfile('kb1')).brake, ['KeyU']);
  const belegt = { ...alt, check: ['KeyU'] };
  assert.deepEqual(ergaenzeFehlende(belegt, defaultProfile('kb1')).brake, [], 'U was the check key there: no double');
  const neu = defaultProfile('kb1');
  assert.deepEqual(ergaenzeFehlende(neu, defaultProfile('kb1')), neu, 'a current profile stays as it is');
});
