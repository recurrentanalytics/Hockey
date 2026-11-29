// The page heals itself when its scripts do not fit together after an update (src/app/heile.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const quelle = fs.readFileSync(new URL('../src/app/heile.js', import.meta.url), 'utf8');

/** Run the script in a stand-in for a page; returns what it did. */
function seite(jetzt = () => 1_000_000) {
  const lager = new Map(), geholt = [], hoerer = {}, w = { geladen: 0 };
  const kontext = {
    window: w, Date: { now: jetzt }, JSON, Promise, String, Number,
    sessionStorage: { getItem: (k) => lager.get(k) ?? null, setItem: (k, v) => lager.set(k, v) },
    addEventListener: (art, f) => { hoerer[art] = f; },
    location: { reload: () => { w.geladen++; } },
    fetch: (url, opt) => { geholt.push([url, opt?.cache]); return Promise.resolve({ text: () => Promise.resolve('self.PRECACHE = ["./","welt.html","src/a.js","audio/x.mp3","assets/manifest.json","css/style.css"];') }); },
  };
  vm.runInNewContext(quelle, kontext);
  return { w, geholt, hoerer, lager };
}
const ruhe = () => new Promise((r) => setTimeout(r, 20));

test('healing: a script that asks another for something it does not have yet makes the page fetch everything afresh and load once more', async () => {
  const s = seite();
  assert.ok(s.w.boniHeile.passt("Uncaught SyntaxError: The requested module './pads.js' does not provide an export named 'RUHE'"), 'Chrome');
  assert.ok(s.w.boniHeile.passt("SyntaxError: Importing binding name 'RUHE' is not found."), 'Safari');
  assert.ok(s.w.boniHeile.passt('Failed to fetch dynamically imported module: https://x/src/main.js'));
  assert.ok(!s.w.boniHeile.passt("TypeError: Cannot read properties of undefined (reading 'x')"), 'an ordinary fault is not healed by reloading');
  assert.ok(!s.w.boniHeile.passt(undefined));
  // an ordinary error: nothing happens
  s.hoerer.error({ message: 'ReferenceError: x is not defined' }); await ruhe();
  assert.equal(s.w.geladen, 0); assert.equal(s.geholt.length, 0);
  // the refusal: the list, then every script, page and style afresh (not the sound), then one reload
  s.hoerer.error({ message: "Uncaught SyntaxError: The requested module './pads.js' does not provide an export named 'RUHE'" }); await ruhe();
  assert.equal(s.w.geladen, 1);
  assert.deepEqual(s.geholt.map((g) => g[0]), ['sw-files.js', 'welt.html', 'src/a.js', 'assets/manifest.json', 'css/style.css']);
  assert.ok(s.geholt.every((g) => g[1] === 'reload'), 'past the browser\'s store');
  // again at once (the reloaded page still does not fit): no loop
  s.hoerer.error({ message: 'does not provide an export named X' }); s.hoerer.unhandledrejection({ reason: { message: 'Failed to fetch dynamically imported module' } }); await ruhe();
  assert.equal(s.w.geladen, 1, 'at most once a minute');
});

test('healing: a minute later it may heal again; without a place to remember it never reloads', async () => {
  let zeit = 1_000_000; const s = seite(() => zeit);
  assert.equal(s.w.boniHeile.heile(), true); await ruhe();
  zeit += 30_000; assert.equal(s.w.boniHeile.heile(), false);
  zeit += 31_000; assert.equal(s.w.boniHeile.heile(), true); await ruhe();
  assert.equal(s.w.geladen, 2);
  // private mode: sessionStorage throws
  const kontext = { window: {}, Date, JSON, Promise, String, Number, sessionStorage: { getItem: () => { throw new Error('nein'); }, setItem: () => {} }, addEventListener: () => {}, location: { reload: () => { throw new Error('darf nicht'); } }, fetch: () => { throw new Error('darf nicht'); } };
  vm.runInNewContext(quelle, kontext);
  assert.equal(kontext.window.boniHeile.heile(), false);
});

test('healing: every page loads the script before its modules, and the service worker asks the server for each own file', () => {
  for (const seiteName of ['welt.html', 'index.html', 'test.html']) {
    const html = fs.readFileSync(new URL('../' + seiteName, import.meta.url), 'utf8');
    const heile = html.indexOf('src="src/app/heile.js"'), modul = html.search(/<script type="module" src=/);
    assert.ok(heile > 0 && heile < modul, `${seiteName}: heile.js stands before the first module`);
  }
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /cache: 'no-cache'/);
  assert.ok(!/import\s/.test(quelle) && !/=>/.test(quelle), 'a plain old script: nothing it could fail to import');
});
