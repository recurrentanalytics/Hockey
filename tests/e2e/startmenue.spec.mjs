// The start menu of the world (welt.html, Stand 152): the bare address opens the story's menu, not the intro. A first
// visit offers „Neues Spiel“ and „Intro ansehen“; „Neues Spiel“ plays the intro once and goes straight on into the
// story (the opening's first line). The intro counts as seen only once it was really shown.
import { test, expect } from '@playwright/test';
import { watch } from './fixtures.mjs';

test('the bare address opens the start menu; „Neues Spiel“ shows the intro once and then the story begins', async ({ page, baseURL }) => {
  test.setTimeout(420_000);
  const watched = await watch(page, new URL(baseURL).origin); // (the earth's tiles from outside are blocked: their failed loads are expected)
  await page.goto('/welt.html?google=0&ton=0');
  await page.waitForFunction(() => !document.body.classList.contains('laedt') && document.body.classList.contains('gelandet'), null, { timeout: 240_000 });
  await expect(page.locator('#los')).toHaveText('Neues Spiel ▶');
  await expect(page.locator('#introKnopf')).toBeVisible();
  await expect(page.locator('#neuKnopf')).toBeHidden();
  await expect(page.locator('#losSpiel')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('boni.anflug'))).toBeNull(); // (standing at the menu is not having seen it)
  await page.click('#los');
  await expect(page.locator('body')).toHaveClass(/\banflug\b/, { timeout: 30_000 });
  await page.click('#ueberspringen');
  await expect(page.locator('#rpgDialog .text')).toHaveText('Dort, mitten in der verschneiten Stadt, lebte eine Familie.', { timeout: 120_000 });
  await expect(page.locator('body')).not.toHaveClass(/\bgelandet\b|\bkino\b/);
  expect(await page.evaluate(() => localStorage.getItem('boni.anflug'))).toBe('gesehen');
  expect(watched.problems.filter((p) => !/Failed to fetch|Failed to load tile/.test(p)), 'no errors').toEqual([]);
});
