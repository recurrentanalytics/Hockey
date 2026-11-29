// Leistungsprüfung der Three.js-Probe (welt-three.html), Schritt 3 von docs/LEISTUNG.md. CI zeichnet in Software
// (SwiftShader): Bildraten sagen dort nichts. Geprüft wird darum nur, was unser eigenes JavaScript kostet:
//   1. der Start: die eigene Zeit aller Funktionen aus src/ im CPU-Profil, bis die Welt steht
//   2. das Fahren: je Bild die Teile ohne das Zeichnen (welt3.zaehler.teile), im Mittel und im längsten
//   3. der Anflug läuft an, die Texturen gehen über den Planer hoch
// CI-Rechner sind verschieden schnell: Die Grenze des Starts gilt darum in Vielfachen einer festen Probeaufgabe (eiche),
// die die Seite vorher rechnet. Sie liegt zwischen Stand 118 (gebacken) und dem Start ohne Gebackenes (?gebacken=0):
// Sie fängt Rückschritte dieser Größe, nicht Rauschen. Gemessene Werte stehen im Bericht.
import { test, expect } from '@playwright/test';
import { watch } from './fixtures.mjs';

/** Limits. start: in units of the test task (eiche); frames: ms. Measured on a Mac (Stand 118): EICHE_MAC ms the task,
 * start 233 ms baked and 666 ms unbaked, frames 0.45 ms mean, 3 ms the longest part. */
const EICHE_MAC = 11;
// bildMittel also in units of the task: since Stand 120 a ground tile goes up to the graphics card in its planner step,
// and in software rendering that is the CPU's work (CI, Stand 120: 4.6 ms with the task at 22 ms; the Mac 0.5 ms)
const GRENZE = { start: 450 / EICHE_MAC, bildMittel: 0.5, bildLaengstes: 120 };

/** A fixed piece of plain JavaScript, timed (the best of five): how fast this machine is. */
const eiche = (page) => page.evaluate(() => {
  let best = Infinity;
  for (let r = 0; r < 5; r++) {
    const a = performance.now(), m = new Map(); let x = 0;
    for (let i = 0; i < 300000; i++) { const k = (i * 2654435761) % 4093; m.set(k, (m.get(k) ?? 0) + Math.sqrt(i)); x += k & 7; }
    const arr = Array.from({ length: 60000 }, (_, i) => ({ v: (i * 7919) % 1000, w: [i, i * 2] })).sort((p, q) => p.v - q.v);
    best = Math.min(best, performance.now() - a + (x + arr[0].v) * 0);
  }
  return best;
});

test.describe.configure({ mode: 'serial' });

let context, page, cdp, watched;

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  context = await browser.newContext({ baseURL, viewport: { width: 919, height: 413 }, serviceWorkers: 'block' });
  page = await context.newPage();
  watched = await watch(page, new URL(baseURL).origin);
  cdp = await context.newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
});
test.afterAll(async () => { await context?.close(); });

/** Self time per function of our own files (src/), from a CPU profile: [[name, ms]], largest first. */
function eigeneZeit(profil) {
  const knoten = new Map(profil.nodes.map((n) => [n.id, n])), zeit = new Map();
  profil.samples.forEach((id, i) => {
    const n = knoten.get(id), url = n.callFrame.url;
    if (!url.includes('/src/')) return;
    const name = `${n.callFrame.functionName || '(anonym)'} ${url.replace(/^.*\/src\//, '').replace(/\?.*$/, '')}`;
    zeit.set(name, (zeit.get(name) ?? 0) + (profil.timeDeltas[i] ?? 0) / 1000);
  });
  return [...zeit].sort((a, b) => b[1] - a[1]);
}

test('start: our own JavaScript until the world stands stays within its limit', async ({}, info) => {
  await page.goto('/sw-files.js'); // (a page to time the test task on, before the world)
  const ms = await eiche(page);
  await cdp.send('Profiler.start');
  await page.goto('/welt-three.html?sicht=fahren&google=0&ton=0');
  await page.waitForFunction(() => !!window.welt3 && !document.body.classList.contains('laedt'), null, { timeout: 240_000 });
  await page.waitForTimeout(2000); // what follows the first frames (pictures put on, the first tiles)
  const { profile } = await cdp.send('Profiler.stop');
  const liste = eigeneZeit(profile), summe = liste.reduce((s, [, ms]) => s + ms, 0);
  await info.attach('start.txt', { body: `eigene Zeit gesamt ${summe.toFixed(0)} ms\n` + liste.slice(0, 25).map(([n, ms]) => `${ms.toFixed(1).padStart(7)} ms  ${n}`).join('\n'), contentType: 'text/plain' });
  const grenze = GRENZE.start * ms;
  console.log(`Leistung, Start: eigene Zeit ${summe.toFixed(0)} ms, Grenze ${grenze.toFixed(0)} ms (Probeaufgabe ${ms.toFixed(1)} ms, auf dem Mac ${EICHE_MAC}); vorn: ${liste.slice(0, 3).map(([n, t]) => `${n} ${t.toFixed(0)}`).join(', ')}`);
  expect(summe, `own JavaScript at the start: ${liste.slice(0, 5).map(([n, t]) => `${n} ${t.toFixed(0)} ms`).join('; ')}`).toBeLessThan(grenze);
});

test('driving: every frame\'s own parts (all but drawing) stay within their limits', async ({}, info) => {
  const ms = await eiche(page);
  await page.evaluate(() => window.welt3.zaehlerNeu());
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(3000);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(2000);
  await page.keyboard.up('ArrowRight'); await page.keyboard.up('ArrowUp');
  const teile = await page.evaluate(() => window.welt3.zaehler.teile);
  const ohne = Object.entries(teile).filter(([k]) => k !== 'zeichnen');
  const mittel = ohne.reduce((s, [, [m]]) => s + m, 0), laengstes = Math.max(...ohne.map(([, [, x]]) => x));
  await info.attach('fahren.json', { body: JSON.stringify(teile, null, 1), contentType: 'application/json' });
  const grenzeMittel = GRENZE.bildMittel * ms;
  console.log(`Leistung, Fahren: je Bild ${mittel.toFixed(2)} ms im Mittel (Grenze ${grenzeMittel.toFixed(1)}), längster Teil ${laengstes} ms (Grenze ${GRENZE.bildLaengstes})`);
  expect(mittel, JSON.stringify(teile)).toBeLessThan(grenzeMittel);
  expect(laengstes, JSON.stringify(teile)).toBeLessThan(GRENZE.bildLaengstes);
  expect(watched.problems).toEqual([]);
});

// (Stand 118's black flight, compileAsync, did not happen here in software rendering: this checks the flight starts at all)
test('the approach starts: the pictures go up in slices and the flight runs', async ({}, info) => {
  await page.goto('/welt-three.html?anflug=1&video=0&ton=0&google=0');
  await page.waitForFunction(() => document.body.classList.contains('anflug') && !document.body.classList.contains('laedt') && !!window.welt3, null, { timeout: 240_000 });
  const nebenher = await page.evaluate(() => window.welt3.zaehler.nebenher);
  await info.attach('nebenher.json', { body: JSON.stringify(nebenher), contentType: 'application/json' });
  console.log(`Leistung, Anflug: hochgeladen ${JSON.stringify(nebenher.hochladen)} [Schritte, ms gesamt, längster]`);
  expect(nebenher.hochladen?.[0], 'textures uploaded by the planner before the flight').toBeGreaterThan(10);
  expect(watched.problems.filter((p) => !/Failed to load|ERR_/.test(p))).toEqual([]);
});
