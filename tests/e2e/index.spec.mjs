// Smoke test of the classic hall (index.html): the title screen, the real menus, a 4-on-4 match with
// goalies, a goal and the final whistle, without a single uncaught error.
import { test, expect, startMatchThroughMenus, matchInfo, scoreHomeGoal, nearFinalWhistle, colours } from './fixtures.mjs';

test('hall: title, menus, a match, a goal and the final whistle', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#screen')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.app?.top?.constructor?.name)).toBe('TitleScene');
  await expect.poll(() => colours(page), { message: 'the title screen is drawn' }).toBeGreaterThan(6);
  expect(await page.evaluate(() => !!globalThis.BONI_3D), 'the hall runs without the 3D bridge').toBe(false);

  await startMatchThroughMenus(page);
  await expect.poll(async () => (await matchInfo(page)).state, { message: 'face-off becomes live play' }).toBe('play');
  const info = await matchInfo(page);
  expect(info).toMatchObject({ home: 4, away: 4, rosterHome: 8, goalies: 2, score: { home: 0, away: 0 } });
  expect(info.rinkLength, 'arena rink').toBe(60);
  expect(info.ruleset).toBeTruthy();
  await expect.poll(() => colours(page), { message: 'the match is drawn' }).toBeGreaterThan(6);

  // steer a little: the controlled skater must move
  const before = await page.evaluate(() => { const s = window.app.top.match.humans[0].skater; return [s.pos.x, s.pos.y]; });
  // (held until it has moved: in software rendering few frames pass, and skating starts with a push, not at full speed)
  const weg = () => page.evaluate(([x, y]) => { const s = window.app.top.match.humans[0].skater; return Math.hypot(s.pos.x - x, s.pos.y - y); }, before);
  await page.keyboard.down('KeyD');
  await expect.poll(weg, { message: 'the skater moved', timeout: 15_000 }).toBeGreaterThan(0.3);
  await page.keyboard.up('KeyD');

  await scoreHomeGoal(page);

  await nearFinalWhistle(page);
  await expect.poll(async () => (await matchInfo(page)).state, { timeout: 90_000, message: 'final whistle' }).toBe('final');
  expect(await page.evaluate(() => window.app.top.match.ref.result), 'the match has a result').toBeTruthy();

  // the end says how it went for the player, and one press plays the same match once more
  expect(await page.evaluate(() => window.app.top.banner?.text), 'the board says won, lost or drawn').toMatch(/^(GEWONNEN!|VERLOREN|UNENTSCHIEDEN)$/);
  await page.evaluate(() => { window.__alt = window.app.top; });
  await page.waitForTimeout(1000);
  for (let i = 0; i < 10 && (await page.evaluate(() => window.app.top === window.__alt)); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(700); }
  expect(await page.evaluate(() => window.app.scenes.map((s) => s.constructor.name)), 'a fresh match in the old one\'s place').toEqual(['TitleScene', 'MainMenuScene', 'RinkScene']);
  expect(await page.evaluate(() => window.app.top !== window.__alt && window.app.top.match.score), 'from 0:0').toEqual({ home: 0, away: 0 });
  // the pause: start again, the controls, the settings; leaving asks once more; a hidden page pauses by itself
  await page.evaluate(() => window.app.top.pause());
  expect(await page.evaluate(() => window.app.top.menu.items.map((i) => i.label))).toEqual(expect.arrayContaining(['WEITER', 'NEU STARTEN', 'STEUERUNG', 'EINSTELLUNGEN', 'ZUM MENÜ']));
  const zeile = (label) => page.evaluate((l) => { const m = window.app.top.menu, it = m.items.find((i) => i.label === l); m.index = m.items.indexOf(it); it.onSelect(); return [window.app.top.constructor.name, it.value?.() ?? '']; }, label);
  expect(await zeile('ZUM MENÜ'), 'the first press only asks').toEqual(['PauseScene', 'NOCHMAL DRÜCKEN']);
  expect((await zeile('ZUM MENÜ'))[0], 'the second press leaves').toBe('MainMenuScene');
  expect(await page.evaluate(() => { const m = window.app.top.menu; return m.items[m.index].label; }), 'back in the menu the cursor is on LOS GEHTS').toBe('LOS GEHTS');
});
