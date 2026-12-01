// The way home goes to the address entered (Stand 156, src/rpg/heim.js): an address in the walkable quarter that is no
// house of the list is home itself (not the nearest listed house); a far address is reached by tram from the stop at the
// quarter's edge, and the family waits at its real door. Both played from the house choice to the homecoming.
import { test, expect } from '@playwright/test';
import { watch } from './fixtures.mjs';

test.use({ reducedMotion: 'reduce' });
const text = (page) => page.locator('#rpgDialog .text');
const pruef = (page, fn) => page.evaluate(fn);
const setze = (page, ab) => page.evaluate((x) => { welt3.z.ab = x; welt3.z.ziel = null; welt3.z.vel = [0, 0]; }, ab);
async function weiter(page, bis = null, max = 40) {
  for (let i = 0; i < max; i++) {
    if (await page.locator('#rpgDialog').isHidden()) return;
    if (bis && (await text(page).textContent()).includes(bis)) return;
    await page.keyboard.press('Space'); await page.waitForTimeout(150);
  }
}
/** The address's place in court metres (the address book gives local metres from the frame's origin). */
const platzVon = (page, strasse, nr) => page.evaluate(async ([s, n]) => {
  const h = await import('/src/rpg/hannover.js'), b = await h.ladeAdressen('/locations/boni/hannover/adressen.json.gz'), a = b.adresse(s, n);
  const r = await (await fetch('/locations/boni/geo/rahmen.json')).json();
  return welt3.zumPlatz([r.ursprung_utm32[0] + a.ort[0], r.ursprung_utm32[1] + a.ort[1]]);
}, [strasse, nr]);
const abstand = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

async function bisZurHeimkehr(page, adresse) {
  await page.goto('/welt.html?geschichte=1&ohneanflug&google=0&ton=0');
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  await expect(text(page)).toHaveText('Dort, mitten in der grauen Stadt, lebte eine Familie.', { timeout: 30_000 });
  await page.keyboard.press('Space');
  await page.locator('#rpgFamilie button.haupt').click();
  await expect(text(page)).toContainText('Das waren', { timeout: 15_000 }); await page.keyboard.press('Space');
  await expect(text(page)).toContainText('Sie lebten hier'); await page.keyboard.press('Space');
  // ---- anywhere in Hannover: the street and number in one go
  await expect(page.locator('#rpgHaus')).toBeVisible({ timeout: 30_000 });
  await page.locator('#rpgHaus .anderswo summary').click();
  await page.locator('#rpgHaus .anderswo input').fill(adresse);
  await page.locator('#rpgHaus .anderswo button.wort').click();
  await expect(page.locator('#rpgHaus')).toHaveCount(0);
  // ---- the living room, out of the door
  await expect(text(page)).toContainText('Ihr Wohnzimmer sah aus', { timeout: 15_000 });
  await weiter(page);
  await expect(page.locator('#rpgWohnzimmer')).toBeHidden({ timeout: 120_000 }); // (a far home: the tram first)
  await page.waitForFunction(() => !welt3.geschichte.sperrt, null, { timeout: 120_000 });
  const zuhause = await pruef(page, () => welt3.geschichte.pruefung.orte.zuhause.ort);
  await setze(page, [zuhause[0] + 12, zuhause[1] - 2]); await page.waitForTimeout(800);
  await setze(page, [-100, -1]);
  await page.waitForFunction(() => welt3.geschichte.pruefung.sturm.staerke > 0.3, null, { timeout: 120_000 });
  await setze(page, [0.5, 0.3]);
  await page.waitForFunction(() => welt3.geschichte.pruefung.moeglich()?.art === 'graben', null, { timeout: 30_000 });
  for (let i = 0; i < 40 && !(await pruef(page, () => welt3.geschichte.pruefung.puck.liegtFrei)); i++) { await page.keyboard.press('Space'); await page.waitForTimeout(500); } // (a spadeful takes 0.45 s at least)
  await expect(text(page)).toHaveText('Ein Hockey-Puck? Mitten unter lauter Papier?', { timeout: 90_000 });
  await weiter(page);
  await page.waitForFunction(() => welt3.geschichte.pruefung.moeglich()?.art === 'aufheben', null, { timeout: 240_000 });
  await page.locator('#spielstart').click();
  await page.waitForFunction(() => welt3.geschichte.pruefung.puck.getragen, null, { timeout: 5_000 });
  await setze(page, [-140, 2]); await page.waitForTimeout(500);
  const heim = await pruef(page, () => welt3.geschichte.pruefung.orte.zuhause.ort);
  await setze(page, [heim[0] + 1, heim[1]]);
  await expect(text(page)).toHaveText('Da bist du ja endlich!', { timeout: 180_000 }); // (a far home: the trip home first)
}

test('a near address that is no listed house is home itself: the way home ends at its door', async ({ page, baseURL }) => {
  test.setTimeout(720_000);
  const watched = await watch(page, new URL(baseURL).origin);
  await bisZurHeimkehr(page, 'Bürgerstraße 8');
  const ziel = await platzVon(page, 'Bürgerstraße', '8');
  expect(await pruef(page, () => welt3.geschichte.spielstand.zuhauseFern)).toBeNull();
  expect(abstand(await pruef(page, () => welt3.geschichte.pruefung.orte.zuhause.ort), ziel)).toBeLessThan(25);
  // a reload in the middle of the homecoming conversation: it goes on at its line (P1), the family comes out of the door again
  await page.keyboard.press('Space'); await expect(text(page)).toHaveText('Komm her. Du bist ja ganz kalt. Der Kakao steht schon da.');
  await pruef(page, () => welt3.geschichte.pruefung.sichern());
  await page.reload(); await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  await expect(text(page)).toHaveText('Komm her. Du bist ja ganz kalt. Der Kakao steht schon da.', { timeout: 60_000 });
  await weiter(page);
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.zustand('prologue.homecoming'))).toBe('erledigt');
  expect(watched.problems.filter((p) => !/Failed to fetch|Failed to load tile/.test(p)), 'no errors').toEqual([]);
});

test('a far address: the light leads to the stop, the tram home, and the family waits at the real door', async ({ page, baseURL }) => {
  test.setTimeout(720_000);
  const watched = await watch(page, new URL(baseURL).origin);
  await bisZurHeimkehr(page, 'Lister Meile 1');
  const ziel = await platzVon(page, 'Lister Meile', '1');
  expect(await pruef(page, () => Array.isArray(welt3.geschichte.spielstand.zuhauseFern))).toBe(true);
  expect(abstand(await pruef(page, () => welt3.z.ab), ziel)).toBeLessThan(30); // (the child at the real door)
  if (process.env.HEIMWEG_BILD) { await page.waitForTimeout(3000); await page.screenshot({ path: process.env.HEIMWEG_BILD }); } // (to look at the far door by hand)
  expect(watched.problems.filter((p) => !/Failed to fetch|Failed to load tile/.test(p)), 'no errors').toEqual([]);
});
