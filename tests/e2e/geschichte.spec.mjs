// Der Prolog in der echten Welt (welt.html?geschichte=1, src/drei/geschichte3.js): vor dem Haus die Familie, die
// Figurenwahl mit dem Geschwisterkind, der Aufbruch, der Sturm, das Graben am Mittelkreis mit der Leertaste, die Stille
// und das Tauen, der Puck in der Hand, das Wiedersehen und das Ende; dann neu geladen: alles ist noch so. Die Wege
// selbst geht der Test nicht ab (dass sie begehbar sind, prüft tests/rpg.test.mjs gegen Häuser und Zäune): er setzt das
// Kind an die Orte der Regie. Keine Fehler in der Konsole.
import { test, expect } from './fixtures.mjs';

const pruef = (page, fn) => page.evaluate(fn);
const text = (page) => page.locator('#rpgDialog .text');
/** Through a conversation (text at once: reduced motion), one line a press; until the box closes or `bis` is shown. */
async function weiter(page, bis = null, max = 30) {
  for (let i = 0; i < max; i++) {
    if (await page.locator('#rpgDialog').isHidden()) return;
    if (bis && (await text(page).textContent()).includes(bis)) return;
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
  }
}
test.use({ reducedMotion: 'reduce' }); // (the lines stand at once: one press, one line)
const setze = (page, ab) => page.evaluate((x) => { welt3.z.ab = x; welt3.z.ziel = null; }, ab);

test('the prologue: home, choice, storm, digging, silence, the puck carried home, the family; kept after a reload', async ({ page }) => {
  test.setTimeout(400_000);
  await page.goto('/welt.html?geschichte=1&ohneanflug&google=0&ton=0');
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  // ---- at home: Mama, Papa and both children before the house; the child speaks first
  await expect(text(page)).toHaveText('Mama? Papa? Mir ist langweilig.', { timeout: 30_000 });
  await weiter(page, 'wie sollen wir dich eigentlich nennen');
  await page.keyboard.press('Space');
  await expect(page.locator('#rpgWahl')).toBeVisible();
  // ---- the choice: Kind B; the sibling (Kind A, the big brother) gets a name on this device too
  await page.locator('#rpgWahl .karte').nth(1).click();
  await expect(page.locator('#rpgWahl .geschwister')).toContainText('großer Bruder');
  await page.locator('#rpgWahl input').nth(0).fill('Testkind');
  await page.locator('#rpgWahl .geschwister input').fill('Testbruder');
  await page.locator('#rpgWahl button.haupt').click();
  await expect(text(page)).toContainText('Dann gehe ich eben ein bisschen raus', { timeout: 15_000 });
  await page.keyboard.press('Space');
  await expect(page.locator('#rpgDialog .name')).toHaveText('Testbruder');
  await expect(text(page)).toHaveText('Bring mir was Schönes mit!');
  await expect(page.locator('#rpgDialog')).toHaveAttribute('data-art', 'figur');
  await weiter(page);
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.zustand('prolog.roter_ball'))).toBe('aktiv');
  // ---- out and into the storm: leaving home, then the place where the wind rises
  await setze(page, [-138, 1]); await page.waitForTimeout(800);
  await setze(page, [-100, -1]);
  await page.waitForFunction(() => welt3.geschichte.pruefung.sturm.staerke > 0.3, null, { timeout: 60_000 });
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.ziel('prolog.roter_ball').id)).not.toBe('losgehen');
  // ---- at the light: digging with the action key, six spadefuls
  await setze(page, [0.5, 0.3]);
  await page.waitForFunction(() => welt3.geschichte.pruefung.moeglich()?.art === 'graben', null, { timeout: 30_000 });
  await expect(page.locator('#spielstart')).toHaveText('Graben ▶');
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(150); }
  await expect(text(page)).toHaveText('Ein Hockey-Puck? Mitten im Schnee?', { timeout: 15_000 });
  await weiter(page);
  // ---- the silence: no storm, no snow; the centre circle melts and stays so
  await page.waitForFunction(() => welt3.geschichte.pruefung.sturm.staerke === 0, null, { timeout: 15_000 });
  expect(await pruef(page, () => document.getElementById('weatherFx').style.visibility)).toBe('hidden');
  expect(await pruef(page, () => welt3.geschichte.pruefung.welt.daten.getaut.map((g) => g.id))).toEqual(['mittelkreis']);
  // ---- picking the puck up: it is carried
  await page.waitForFunction(() => welt3.geschichte.pruefung.moeglich()?.art === 'aufheben', null, { timeout: 20_000 });
  await page.locator('#spielstart').click();
  await page.waitForFunction(() => welt3.geschichte.pruefung.puck.getragen && welt3.geschichte.pruefung.welt.fund('roter_puck'), null, { timeout: 5_000 }); // (the direction takes it up in the next frame)
  // ---- home: the family meets the child; the sibling speaks of the brother with his pronoun
  await setze(page, [-140, 2]); await page.waitForTimeout(500);
  const heim = await pruef(page, () => welt3.geschichte.pruefung.orte.zuhause.ort);
  await setze(page, [heim[0] + 1, heim[1]]);
  await expect(text(page)).toHaveText('Da bist du ja endlich!', { timeout: 20_000 });
  await weiter(page, 'Du warst ewig weg!');
  await expect(page.locator('#rpgDialog .name')).toHaveText('Testbruder');
  await page.keyboard.press('Space');
  await expect(text(page)).toHaveText('Er stand die ganze Zeit am Fenster.');
  await weiter(page);
  await expect(page.locator('#rpgMeldung')).toContainText('ENDE DES PROLOGS', { timeout: 10_000 });
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.zustand('prolog.roter_ball'))).toBe('erledigt');
  // ---- loaded again: the same child, the puck in its hand, the melted circle, no conversation from the start
  await page.reload();
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  await page.waitForTimeout(1500);
  expect(await pruef(page, () => { const p = welt3.geschichte.pruefung; return [p.puck.getragen, p.welt.daten.getaut.length, p.q.zustand('prolog.roter_ball'), p.welt.daten.kapitel]; })).toEqual([true, 1, 'erledigt', 1]);
  await expect(page.locator('#rpgDialog')).toBeHidden();
});
