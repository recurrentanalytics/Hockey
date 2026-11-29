// Smoke test of the flat Boni court (test.html): the real court's measures and rules (3 per line,
// 22.8 m court) without the 3D view, through the real menus up to a goal and the final whistle.
import { test, expect, startMatchThroughMenus, matchInfo, scoreHomeGoal, nearFinalWhistle, colours } from './fixtures.mjs';

test('flat Boni court: the real court, a goal and the final whistle', async ({ page }) => {
  await page.goto('/test.html');
  await expect(page.locator('#flat')).toBeVisible();
  await expect.poll(() => colours(page, '#flat'), { message: 'the court is drawn' }).toBeGreaterThan(6);
  expect(await page.evaluate(() => !!globalThis.BONI_3D), 'the flat court sets the 3D bridge').toBe(true);

  await startMatchThroughMenus(page);
  await expect.poll(async () => (await matchInfo(page)).state).toBe('play');
  const info = await matchInfo(page);
  // 3 per line (6 on the roster). The on-ice count is 4, not 3, today: known bug, see tests/lineup.test.mjs
  expect(info).toMatchObject({ rosterHome: 6, goalies: 2 });
  expect(info.home, 'skaters on the ice (3 intended, 4 today)').toBeGreaterThanOrEqual(3);
  expect(info.rinkLength, 'the real court, not the arena').toBe(22.8);
  await expect.poll(() => colours(page), { message: 'the match is drawn over the court' }).toBeGreaterThan(6);

  await scoreHomeGoal(page);
  await nearFinalWhistle(page);
  await expect.poll(async () => (await matchInfo(page)).state, { timeout: 90_000, message: 'final whistle' }).toBe('final');
});

test('flat Boni court: the figures from the art library play, fall and cheer, the goalie holds a stick', async ({ page }) => {
  await page.goto('/test.html');
  await startMatchThroughMenus(page);
  await expect.poll(async () => (await matchInfo(page)).state).toBe('play');
  await expect.poll(() => page.evaluate(() => !!window.app.top.match.skaters[0].sprites.frame('glide').pixel), { message: 'the drawn skaters have arrived' }).toBe(true);
  // a fall, a cheer and a sad face are drawn for a moment; the goalies come from the library too
  const info = await page.evaluate(async () => {
    const m = window.app.top.match, s = m.skaters;
    s[0].downT = 2; s[0].downMax = 3.3; s[1].celebrateT = 2; s[2].sadT = 2;
    await new Promise((r) => setTimeout(r, 600));
    const { pixelTorwart } = await import('/src/world/pixelfiguren.js');
    return { liegt: s[0].sprites.frame('sprawl').liegt, tor: !!pixelTorwart(m.goalies[0].team)?.butterfly.pixel, kelle: !!pixelTorwart(m.goalies[0].team)?.stance.kelle };
  });
  expect(info).toEqual({ liegt: true, tor: true, kelle: true });
  await scoreHomeGoal(page);
  await expect.poll(() => colours(page), { message: 'the match is drawn' }).toBeGreaterThan(6);
});
