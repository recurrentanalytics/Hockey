// The cameras of the world (welt.html, Three.js) on a pad (30.11.): the shoulders turn the iso view a quarter, the north
// button goes on through the views (driving, iso, overview), the overview's right stick zooms out to the whole planet
// (the earth loads then) and its shoulders tilt it; the level bar follows. A stand-in pad in Xbox layout (standard
// mapping: LB 4, RB 5, Y 3).
import { test, expect } from '@playwright/test';
import { watch } from './fixtures.mjs';

test.describe.configure({ mode: 'serial' });
let context, page, watched;

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  context = await browser.newContext({ baseURL, serviceWorkers: 'block' });
  page = await context.newPage();
  watched = await watch(page, new URL(baseURL).origin);
  await page.goto('/welt.html?sicht=iso');
  await expect.poll(() => page.evaluate(() => !!window.welt3 && !document.body.classList.contains('laedt')), { timeout: 240_000 }).toBe(true);
});
test.afterAll(async () => { await context?.close(); });

const blick = () => page.evaluate(() => window.welt3.blick);
const drueck = async (i, an) => page.evaluate(([k, a]) => { window.__pad.buttons[k] = { pressed: a, value: a ? 1 : 0 }; }, [i, an]);
/** Press a button until `bis()` holds (frames are slow when drawn in software, and a press must span one), then let go. */
const tipp = async (i, bis = null) => {
  await drueck(i, true);
  if (bis) await expect.poll(bis, { timeout: 60_000 }).toBe(true); else await page.waitForTimeout(1500);
  await drueck(i, false); await page.waitForTimeout(1500);
};

test('the shoulders turn the iso view a quarter, the north button goes on to the overview, which goes out to the planet and tilts', async () => {
  test.setTimeout(240_000);
  await page.evaluate(() => {
    window.__pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', mapping: 'standard', connected: true, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__echtePads = navigator.getGamepads; navigator.getGamepads = () => [window.__pad];
  });
  await expect.poll(() => page.evaluate(() => window.welt3.ansicht)).toBe('iso');
  await page.waitForTimeout(1000); // (the pad is seen at rest first: src/input/pads.js, RUHE)
  const d0 = (await blick()).dreh;
  await tipp(5, async () => (await blick()).dreh === d0 + 1); // RB turns right
  await tipp(4, async () => (await blick()).dreh === d0); await tipp(4, async () => (await blick()).dreh === d0 - 1); // LB left
  expect((await blick()).dreh, 'one quarter each press').toBe(d0 - 1);
  // the overview: Y, then the right stick down zooms out until the earth is drawn
  await tipp(3, () => page.evaluate(() => window.welt3.ansicht === 'schraeg'));
  await page.waitForTimeout(2500); // (the change of view)
  await page.evaluate(() => { window.__pad.axes[3] = 1; });
  await expect.poll(async () => (await blick()).ueber.abstand, { message: 'out to the planet', timeout: 120_000 }).toBeGreaterThan(5e6);
  await expect.poll(async () => (await blick()).fern, { message: 'drawn from the earth', timeout: 120_000 }).toBe(true);
  await expect(page.locator('body')).toHaveClass(/fernblick/);
  await expect(page.locator('#zoomName'), 'the level bar names it').toHaveText('Erde');
  // back down, then RB held tilts it
  await page.evaluate(() => { window.__pad.axes[3] = -1; });
  await expect.poll(async () => (await blick()).ueber.abstand, { timeout: 120_000 }).toBeLessThan(1000);
  await page.evaluate(() => { window.__pad.axes[3] = 0; });
  await expect.poll(async () => (await blick()).fern).toBe(false);
  const n0 = (await blick()).ueber.neigung;
  await tipp(5, async () => (await blick()).ueber.neigung > n0 + 5); // RB held tilts
  // Y again: on to driving
  await tipp(3, () => page.evaluate(() => window.welt3.ansicht === 'fahren'));
  await page.evaluate(() => { navigator.getGamepads = window.__echtePads; });
  // (the earth's pictures come from outside, which the tests block: those failed fetches are expected, nothing else)
  expect(watched.problems.filter((p) => !/Failed to fetch|Failed to load tile/.test(p)), 'no errors').toEqual([]);
});

// Review R2 (docs/review/STAND-124-150.md): the white city's shadow map is drawn anew when the sun moves; the far city
// (the flight, the overview) must stay out of that pass, its materials read the very texture drawn into (a WebGL
// feedback loop: the driver drops the draw and complains)
test('the white city\'s shadow pass leaves the far city out (no WebGL feedback loop)', async () => {
  test.setTimeout(240_000);
  const schleifen = [];
  const hoer = (m) => { if (/feedback loop/i.test(m.text())) schleifen.push(m.text()); };
  page.on('console', hoer);
  test.skip(!(await page.evaluate(() => !!window.welt3.stadt)), 'no white city in this world');
  // out over the city in the overview (the far city shows from 700 m: welt3.js, ueberblickFern), by the wheel
  await page.evaluate(() => window.welt3.view('schraeg')); await page.waitForTimeout(3000);
  await page.mouse.move(500, 320);
  for (let i = 0; i < 60 && (await blick()).ueber.abstand < 1500; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(400); }
  await expect.poll(() => page.evaluate(() => window.welt3.stadt.fern), { message: 'the far city is shown', timeout: 60_000 }).toBe(true);
  await page.evaluate(() => window.welt3.stadt.fernLaden());
  const vorher = await page.evaluate(() => window.welt3.stadt.info().schatten);
  for (const stunde of [10, 13, 16]) { // (the sun moves by far more than half a degree: the map is drawn again)
    await page.evaluate((h) => window.welt3.umwelt.set({ mode: 'pick', look: 'sun', season: 'winter', hour: h }), stunde);
    await page.waitForTimeout(2500);
  }
  await expect.poll(() => page.evaluate(() => window.welt3.stadt.info().schatten), { message: 'the shadow map was drawn again', timeout: 60_000 }).toBeGreaterThan(vorher);
  page.off('console', hoer);
  await page.evaluate(() => window.welt3.view('fahren'));
  expect(schleifen, 'no feedback loop while drawing the shadows').toEqual([]);
});
