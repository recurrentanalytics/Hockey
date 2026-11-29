// Die Teile des Schmucks (src/welt/schmuck.js, schmuckTeile): dieselben für die CesiumJS-Welt und die Three.js-Probe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { schmuckTeile, wimpel, ballons, SCHMUCK_MASS } from '../src/welt/schmuck.js';

test('a scene\'s decoration as pieces and strings, the same for both worlds', () => {
  const schmuck = {
    w: { art: 'wimpelkette', wozu: 'x', von: [0, 9], bis: [8, 9] },
    l: { art: 'lichterkette', wozu: 'y', von: [0, -9], bis: [4, -9] },
    b: { art: 'ballons', wozu: 'z', court: [2, 10], anzahl: 3 },
    s: { art: 'asset', wozu: 'stand', asset: 'prop.stall', court: [5, 5] },
  };
  const { stuecke, linien } = schmuckTeile(schmuck);
  const zahl = (art) => stuecke.filter((x) => x.art === art).length;
  assert.equal(zahl('wimpel'), wimpel(schmuck.w).faehnchen.length, 'every pennant of the string');
  assert.equal(zahl('birne'), wimpel(schmuck.l).faehnchen.length, 'every bulb of the fairy lights');
  assert.equal(zahl('ballon'), 3, 'every balloon');
  assert.equal(stuecke.length, zahl('wimpel') + zahl('birne') + zahl('ballon'), 'a stall is no drawn piece (it stands with the art library)');
  assert.ok(stuecke.filter((x) => x.art !== 'ballon').every((x) => x.haengt) && stuecke.filter((x) => x.art === 'ballon').every((x) => !x.haengt), 'pennants and bulbs hang, balloons float');
  assert.equal(linien.length, 2 + 3, 'one string per chain, one per balloon');
  assert.deepEqual(linien[2].punkte[0], { court: [2, 10], hoehe: 1 }, 'a balloon\'s string from its anchor');
  assert.deepEqual(stuecke.filter((x) => x.art === 'ballon').map((x) => x.court), ballons(schmuck.b, 'b').map((x) => x.court), 'the balloons where the bunch puts them');
  assert.deepEqual(Object.keys(SCHMUCK_MASS).sort(), ['ballon', 'birne', 'wimpel']);
  assert.deepEqual(schmuckTeile(null), { stuecke: [], linien: [] }, 'no decoration');
});
