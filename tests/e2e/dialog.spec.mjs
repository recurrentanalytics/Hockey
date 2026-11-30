// Die Dialogbox im Browser (src/rpg/anzeige.js mit src/rpg/dialog.js) auf einer eigenen Testbühne ohne Welt
// (tests/e2e/dialog-buehne.html, das Beispielgespräch locations/boni/geschichte/dialoge/beispiel.json):
// Schreibmaschine, erster Druck zeigt alles, zweiter geht weiter; Leertaste, Enter und eine eigene Taste; Wahl mit
// Pfeilen und Enter; Tippen auf dem Touchscreen; fehlendes Porträt; ruhige Bewegung; nichts verschwindet von selbst.
import { test, expect } from '@playwright/test';

const box = '#rpgDialog', text = '#rpgDialog .text', knoten = (page) => page.evaluate(() => buehne.dialog.aktuell?.id ?? null);
const oeffne = async (page, q = '') => {
  const fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
  await page.goto(`/tests/e2e/dialog-buehne.html${q}`);
  await expect(page.locator(box)).toBeVisible();
  return fehler;
};

test('typewriter: the first press shows the whole line, the second goes on; Space and Enter', async ({ page }) => {
  const fehler = await oeffne(page, '?tempo=8');
  expect(await page.evaluate(() => buehne.fehler.filter((f) => !f.includes('hat kein Bild')))).toEqual([]);
  await expect(page.locator(`${box} .name`)).toHaveText('Papa');
  expect(await page.evaluate(() => buehne.box.tippt)).toBe(true);
  await page.keyboard.press('Space');
  await expect(page.locator(text)).toHaveText('Also, technisch gesehen ist Schnee nur gefrorenes Wasser mit Ehrgeiz.');
  expect(await knoten(page)).toBe('papa_001');
  await page.keyboard.press('Space');
  await expect(page.locator(`${box} .name`)).toHaveText('Mama');
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  expect(await knoten(page)).toBe('papa_002');
  expect(await page.evaluate(() => buehne.log.filter(([n]) => n === 'dialog_aktion').map(([, e]) => e.cue))).toEqual(['nah_papa']);
  expect(fehler).toEqual([]);
});

test('choices: arrows and Enter; the answer changes the world and the next line uses the name', async ({ page }) => {
  await oeffne(page, '?tempo=0');
  await page.keyboard.press('Space'); await page.keyboard.press('Space');
  const knoepfe = page.locator(`${box} .wahl button`);
  await expect(knoepfe).toHaveCount(2);
  await expect(knoepfe.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(knoepfe.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(knoepfe.nth(0)).toBeFocused();
  await page.locator(`${box} .kasten .text`).click();
  expect(await knoten(page), 'a press beside the answers does not pass the choice').toBe('papa_002');
  await page.keyboard.press('ArrowDown'); await expect(knoepfe.nth(0)).toBeFocused(); await page.keyboard.press('Enter');
  await expect(page.locator(text)).toHaveText('Testkind ist dabei!');
  await expect(page.locator(box)).toHaveAttribute('data-art', 'spieler');
  expect(await page.evaluate(() => [buehne.welt.beziehung('papa'), buehne.welt.wert('schneemaenner')])).toEqual([1, 1]);
  await page.keyboard.press('Enter');
  await expect(page.locator(text)).toHaveText('Schneemänner bis jetzt: 1. Ich schreib\'s auf.');
  await page.keyboard.press('Enter');
  await expect(page.locator(box)).toBeHidden();
  expect(await page.evaluate(() => buehne.dialog.fertig)).toBe(true);
});

test('two players: the shared answer is there and player 2 speaks', async ({ page }) => {
  await oeffne(page, '?tempo=0&spieler=2');
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await expect(page.locator(`${box} .wahl button`)).toHaveCount(3);
  await page.locator(`${box} .wahl button`).nth(2).click();
  await expect(page.locator(`${box} .name`)).toHaveText('Zweitkind');
  await expect(page.locator(text)).toHaveText('Ich mache den Kopf, Testkind den Bauch!');
});

test('a key of the player\'s own and a tempo of their own; Escape leaves where allowed and nothing goes by itself', async ({ page }) => {
  await oeffne(page, '?tempo=0&taste=KeyE');
  await page.keyboard.press('Space');
  expect(await knoten(page), 'Space is not the key now').toBe('papa_001');
  await page.keyboard.press('KeyE');
  expect(await knoten(page)).toBe('mama_001');
  await page.evaluate(() => buehne.box.einstellen({ tempo: 5, tasten: ['Space'] }));
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => buehne.box.tippt)).toBe(true);
  await page.waitForTimeout(1500);
  expect(await knoten(page), 'a line never moves on by itself').toBe('papa_002');
  await page.keyboard.press('Escape');
  await expect(page.locator(box)).toBeHidden();
  expect(await page.evaluate(() => buehne.log.find(([n]) => n === 'dialog_abbruch')?.[1].zustand.knoten)).toBe('papa_002');
});

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 700 } });
  test('tap shows the line, tap goes on, tap an answer; the box fits a phone', async ({ page }) => {
    await oeffne(page, '?tempo=8');
    const kasten = page.locator(`${box} .kasten`);
    await kasten.tap();
    await expect(page.locator(text)).toHaveText(/Ehrgeiz\.$/);
    await kasten.tap(); await kasten.tap(); await kasten.tap();
    await expect(page.locator(text)).toHaveText(/Wissenschaftlich\.$/);
    await page.locator(`${box} .wahl button`).nth(1).tap();
    await expect(page.locator(text)).toHaveText('Lieber Hockey, Papa.');
    const b = await kasten.boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(375);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the text is there at once; a speaker without a portrait shows the name only', async ({ page }) => {
    await oeffne(page, '?tempo=8');
    await expect(page.locator(text)).toHaveText(/Ehrgeiz\.$/);
    expect(await page.evaluate(() => buehne.box.tippt)).toBe(false);
    await page.evaluate(() => buehne.box.zeige({ name: 'Erzähler', bild: null, text: 'Es schneite.', art: 'erzaehler' }));
    await expect(page.locator(box)).toHaveClass(/ohneBild/);
    await expect(page.locator(`${box} img`)).toBeHidden();
    await expect(page.locator(`${box} .name`)).toHaveText('Erzähler');
  });
});
