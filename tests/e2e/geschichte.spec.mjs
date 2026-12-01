// Der Prolog in der echten Welt (welt.html?geschichte=1, src/drei/geschichte3.js): der Anfang (die beiden Kinder mit
// Namen und Alter, das Haus der Nachbarschaft, das Wohnzimmer), der Aufbruch zur Tür hinaus, der Sturm, das Graben am Mittelkreis mit der Leertaste, die Stille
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
const setze = (page, ab) => page.evaluate((x) => { welt3.z.ab = x; welt3.z.ziel = null; welt3.z.vel = [0, 0]; }, ab);

/** The opening's house: the picker shows, left and right turn the pages, Enter takes the one shown (the first: nearest the data's home). */
async function hausNehmen(page) {
  await expect(page.locator('#rpgHaus')).toBeVisible({ timeout: 30_000 });
  const erst = await page.locator('#rpgHaus .adresse').textContent();
  await page.keyboard.press('ArrowRight'); await expect(page.locator('#rpgHaus .adresse')).not.toHaveText(erst);
  await page.keyboard.press('ArrowLeft'); await expect(page.locator('#rpgHaus .adresse')).toHaveText(erst);
  await page.keyboard.press('Enter');
  await expect(page.locator('#rpgHaus')).toHaveCount(0);
}

test('the prologue: the children, the house, the living room, storm, digging, silence, the puck carried home, the family; kept after a reload', async ({ page }) => {
  test.setTimeout(720_000); // (the prologue and all of kapitel 1: on a machine drawing in software several minutes)
  await page.goto('/welt.html?geschichte=1&ohneanflug&google=0&ton=0');
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  // the story's sound events (the contract with the music): noted here as the stage sends them
  await page.evaluate(() => { window.__klang = []; const o = welt3.musik.ereignis.bind(welt3.musik); welt3.musik.ereignis = (n, m) => { window.__klang.push(n); return o(n, m); }; });
  // ---- the opening: the family builder (baukasten.js), the standard family to start with
  await expect(text(page)).toHaveText('Dort, mitten in der grauen Stadt, lebte eine Familie.', { timeout: 30_000 });
  await page.keyboard.press('Space');
  await expect(page.locator('#rpgFamilie')).toBeVisible();
  await expect(page.locator('#rpgFamilie h2')).toHaveText('Wer kommt mit aufs Foto?');
  const figuren = page.locator('#rpgFamilie .buehne .figurknopf');
  await expect(figuren).toHaveCount(4); // (the standard family stands in the photo from the start: „Los“ would do)
  // ---- Kind B plays, two years older than drawn; Kind A, the big brother, a year younger
  await page.locator('#rpgFamilie .buehne .figurknopf.kind').nth(1).click();
  await page.locator('#rpgFamilie button[title="Dieses Kind spielen"]').click();
  await expect(page.locator('#rpgFamilie .zeile[aria-label="Alter"] span')).toHaveText('7 Jahre');
  for (let i = 0; i < 2; i++) await page.locator('#rpgFamilie button[title="älter"]').click();
  await page.locator('#rpgFamilie .buehne .figurknopf.kind').nth(0).click(); // (the circle keeps its places: Kind A again)
  await page.locator('#rpgFamilie button[title="jünger"]').click();
  await expect(page.locator('#rpgFamilie .zeile[aria-label="Alter"] span')).toHaveText('9 Jahre');
  // the names come last and are optional
  await page.locator('#rpgFamilie .namenknopf').click();
  await page.locator('#rpgFamilie input[aria-label="Name: Kind B"]').fill('Testkind'); await page.keyboard.press('Enter');
  await page.locator('#rpgFamilie input[aria-label="Name: Kind A"]').fill('Testbruder'); await page.keyboard.press('Enter');
  await page.locator('#rpgFamilie button.haupt.los').click();
  await expect(text(page)).toHaveText('Das waren Testkind und Testbruder.', { timeout: 15_000 });
  await page.keyboard.press('Space');
  // ---- the house: one of the neighbourhood, chosen on this device
  await expect(text(page)).toContainText('Sie lebten hier'); await page.keyboard.press('Space');
  await hausNehmen(page);
  // ---- the living room: the family in it, then the home conversation there; the child goes out of the door
  await expect(text(page)).toContainText('Ihr Wohnzimmer sah aus', { timeout: 15_000 });
  await expect(page.locator('#rpgWohnzimmer')).toBeVisible();
  await weiter(page, 'Mama? Papa? Mir ist langweilig.');
  await expect(text(page)).toHaveText('Mama? Papa? Mir ist langweilig.', { timeout: 15_000 });
  expect(await pruef(page, () => { const s = welt3.geschichte.spielstand; return [s.spieler[0].alter, s.geschwister.alter, Array.isArray(s.zuhause), s.welt.flags['anfang.haus']]; })).toEqual([9, 9, true, true]);
  await weiter(page, 'Dann spiel eben ich da');
  await expect(text(page)).toContainText('Dann spiel eben ich da', { timeout: 15_000 });
  await page.keyboard.press('Space');
  await expect(page.locator('#rpgDialog .name')).toHaveText('Testbruder');
  await expect(text(page)).toHaveText('Bring mir was Schönes mit!');
  await expect(page.locator('#rpgDialog')).toHaveAttribute('data-art', 'figur');
  await weiter(page);
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.zustand('prologue.red_ball'))).toBe('aktiv');
  await expect(page.locator('#rpgWohnzimmer')).toBeHidden({ timeout: 15_000 }); // (out of the door: the world)
  expect(await pruef(page, () => welt3.geschichte.sperrt)).toBe(false);
  // ---- out and into the storm: leaving home, then the place where the wind rises
  const zuhause = await pruef(page, () => welt3.geschichte.pruefung.orte.zuhause.ort);
  await setze(page, [zuhause[0] + 12, zuhause[1] - 2]); await page.waitForTimeout(800);
  await setze(page, [-100, -1]);
  await page.waitForFunction(() => welt3.geschichte.pruefung.sturm.staerke > 0.3, null, { timeout: 120_000 });
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.ziel('prologue.red_ball').id)).not.toBe('leave_home');
  // ---- at the light: digging with the action key, six spadefuls
  await setze(page, [0.5, 0.3]);
  await page.waitForFunction(() => welt3.geschichte.pruefung.moeglich()?.art === 'graben', null, { timeout: 30_000 });
  { const m = await pruef(page, () => welt3.geschichte.musik); expect(m.naehe).toBeGreaterThan(0.95); expect(m.stille).toBe(false); expect(['sturm', 'draussen']).toContain(m.station); }
  await expect(page.locator('#spielstart')).toHaveText('Graben ▶');
  // (a spadeful takes 0.45 s at least: keys in between are lost, so press until it is dug out, at a human pace)
  for (let i = 0; i < 40 && !(await pruef(page, () => welt3.geschichte.pruefung.puck.liegtFrei)); i++) { await page.keyboard.press('Space'); await page.waitForTimeout(500); }
  expect(await pruef(page, () => welt3.geschichte.pruefung.puck.liegtFrei)).toBe(true);
  await expect(text(page)).toHaveText('Ein Hockey-Puck? Mitten unter lauter Papier?', { timeout: 90_000 }); // (a second of game time after the find: the storm holds its breath)
  await weiter(page);
  // ---- the silence: no storm, no snow; the centre circle melts and stays so
  await page.waitForFunction(() => welt3.geschichte.pruefung.sturm.staerke === 0, null, { timeout: 90_000 });
  expect(await pruef(page, () => document.getElementById('weatherFx').style.visibility)).toBe('hidden');
  await page.waitForFunction(() => welt3.geschichte.pruefung.welt.daten.getaut.length === 1, null, { timeout: 120_000 }); // (1.6 s of game time into the silence)
  expect(await pruef(page, () => welt3.geschichte.pruefung.welt.daten.getaut.map((g) => g.id))).toEqual(['mittelkreis']);
  expect((await pruef(page, () => welt3.geschichte.musik)).station).toBe('stille');
  // ---- picking the puck up: it is carried
  await page.waitForFunction(() => welt3.geschichte.pruefung.moeglich()?.art === 'aufheben', null, { timeout: 240_000 }); // (six seconds of game time: on a machine drawing in software, frames are few and long, and game time runs slower)
  await page.locator('#spielstart').click();
  await page.waitForFunction(() => welt3.geschichte.pruefung.puck.getragen && welt3.geschichte.pruefung.welt.fund('roter_puck'), null, { timeout: 5_000 }); // (the direction takes it up in the next frame)
  // ---- home: the family meets the child; the sibling speaks of the brother with his pronoun
  await setze(page, [-140, 2]); await page.waitForTimeout(500);
  const heim = await pruef(page, () => welt3.geschichte.pruefung.orte.zuhause.ort);
  await setze(page, [heim[0] + 1, heim[1]]);
  await expect(text(page)).toHaveText('Da bist du ja endlich!', { timeout: 20_000 });
  expect((await pruef(page, () => welt3.geschichte.musik)).station).toBe('heimkehr');
  await weiter(page, 'Du warst ewig weg!');
  await expect(page.locator('#rpgDialog .name')).toHaveText('Testbruder');
  await page.keyboard.press('Space');
  await expect(text(page)).toHaveText('Er stand die ganze Zeit am Fenster.');
  await weiter(page, 'Und am Boni taute das Eis weiter');
  await expect(text(page)).toContainText('Und am Boni taute das Eis weiter, ganz leise');
  await weiter(page);
  await expect(page.locator('#rpgMeldung')).toContainText('ENDE DES PROLOGS', { timeout: 10_000 });
  await expect(page.locator('#rpgMeldung')).toContainText('Die Stadt wartet auf ihre Farben.');
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.zustand('prologue.homecoming'))).toBe('erledigt');
  expect((await pruef(page, () => welt3.geschichte.musik)).station).toBe('ende');
  { const k = await pruef(page, () => window.__klang); for (const n of ['graben', 'fund', 'tauen', 'puls', 'tuer', 'heimkehr']) expect(k, `klang ${n}`).toContain(n); }
  // ---- loaded again: the same child, the puck in its hand, the melted circle, no conversation from the start
  await page.reload();
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  await page.waitForTimeout(1500);
  expect(await pruef(page, () => { const p = welt3.geschichte.pruefung; return [p.puck.getragen, p.welt.daten.getaut.length, p.q.zustand('prologue.homecoming'), p.welt.daten.kapitel]; })).toEqual([true, 1, 'erledigt', 1]);
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.zustand('kapitel1.alltag'))).toBe('aktiv');
  await page.waitForTimeout(1500);
  await expect(page.locator('#rpgDialog')).toBeHidden(); // (chapter 1 does not begin by itself: the child stays free outside)
  // ---- chapter 1 only when freed (?kapitel1): then it begins at the load
  await page.goto('/welt.html?geschichte=1&ohneanflug&google=0&ton=0&kapitel1=1');
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  // ---- kapitel 1, the everyday: the morning, the way to school and back as a trip over the city, the afternoon
  await expect(text(page)).toHaveText('Am nächsten Morgen war alles wie immer. Fast.', { timeout: 20_000 });
  await weiter(page, 'Und die Großen zu ihren Terminen.');
  await expect(text(page)).toContainText('Testkind ging in die'); await expect(text(page)).toContainText('Testbruder in die');
  await page.keyboard.press('Space');
  await expect(text(page)).toContainText('war alles grau', { timeout: 90_000 }); // (after the trip there)
  await weiter(page, 'Am Nachmittag');
  await expect(text(page)).toContainText('Am Nachmittag', { timeout: 90_000 }); // (after the trip back)
  await weiter(page);
  // ---- together: both children out, Tab switches who plays; at the Boni the chapter's first picture
  await expect(page.locator('#kinderLeiste')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#kinderLeiste .k.an')).toHaveText('Testkind');
  await page.keyboard.press('Tab');
  await expect(page.locator('#kinderLeiste .k.an')).toHaveText('Testbruder');
  expect(await pruef(page, () => welt3.geschichte.pruefung.q.zustand('kapitel1.boni'))).toBe('aktiv');
  await setze(page, [0, 0]);
  await expect(text(page)).toContainText('Da lag er, der Boni', { timeout: 30_000 });
  await weiter(page);
  await expect(page.locator('#rpgMeldung')).toContainText('KAPITEL 1', { timeout: 10_000 });
});

test('a save of Stand 133 (version 2) is carried over: the puck lies dug out, the centre circle stays melted when one leaves and comes back; a save file loads', async ({ page }) => {
  test.setTimeout(400_000);
  const v2 = {
    version: 2, spieler: [{ platz: 1, figur: 'kind_a', name: 'Altkind', aussehen: {} }], zuhause: null,
    welt: { kapitel: 0, tag: 1, flags: { 'regie.stille': true, name_gegeben: true }, werte: {}, beziehungen: {}, funde: [], getaut: [{ id: 'mittelkreis', mitte: [0, 0], radius: 9 }], wetter: 'ruhig' },
    auftraege: { 'prolog.roter_ball': { aktiv: true, ziel: 4, erledigt: ['losgehen', 'boni', 'ausgraben'], fertig: false } },
    dialoge: { verlauf: [], wahl: {}, offen: null }, einstellungen: {}, geschichte: { ort: [-2, 1.5] },
  };
  await page.addInitScript((s) => { if (!sessionStorage.getItem('gesetzt')) { localStorage.setItem('inline-hockey:spielstand', JSON.stringify(s)); sessionStorage.setItem('gesetzt', '1'); } }, v2);
  await page.goto('/welt.html?geschichte=1&ohneanflug&google=0&ton=0');
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  await page.waitForTimeout(1000);
  const lage = () => pruef(page, () => { const p = welt3.geschichte.pruefung; return { getaut: p.welt.daten.getaut.map((g) => [g.id, g.radius]), frei: p.puck.liegtFrei, getragen: p.puck.getragen, sturm: p.sturm.staerke, auftrag: p.q.ziel('prologue.red_ball')?.id ?? p.q.ziel('prologue.homecoming')?.id, version: p.spielstand ? JSON.parse(localStorage.getItem('inline-hockey:spielstand')).version : null }; });
  let l = await lage();
  expect(l.getaut).toEqual([['mittelkreis', 9]]); expect(l.frei).toBe(true); expect(l.getragen).toBe(false);
  // (on load the direction says the awakening was seen: the first quest is done, the second asks to pick it up)
  await page.waitForFunction(() => welt3.geschichte.pruefung.q.zustand('prologue.red_ball') === 'erledigt', null, { timeout: 10_000 });
  expect((await lage()).auftrag).toBe('pick_up');
  await expect(page.locator('#rpgDialog')).toBeHidden();
  // away from the court and back: still melted, no snow mound over the puck, no storm, no talk from before
  await setze(page, [-70, -1]); await page.waitForTimeout(1500);
  await setze(page, [0.6, 0.4]); await page.waitForTimeout(1500);
  l = await lage();
  expect([l.getaut, l.frei, l.sturm]).toEqual([[['mittelkreis', 9]], true, 0]);
  await page.waitForFunction(() => welt3.geschichte.pruefung.moeglich()?.art === 'aufheben', null, { timeout: 10_000 });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => welt3.geschichte.pruefung.welt.geborgen('roter_puck'), null, { timeout: 5_000 });
  await pruef(page, () => welt3.geschichte.pruefung.sichern());
  expect(await pruef(page, () => JSON.parse(localStorage.getItem('inline-hockey:spielstand')).version)).toBe(5);
  // a browser reload: the same
  await page.reload(); await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 }); await page.waitForTimeout(800);
  l = await lage(); expect([l.getaut, l.getragen, l.auftrag]).toEqual([[['mittelkreis', 9]], true, 'go_home']);
  // a save file: sichern, then a fresh device state, then laden through the menu
  await page.locator('#menueKnopf').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#sichernZeile').click()]);
  const datei = await download.path();
  await pruef(page, () => { localStorage.removeItem('inline-hockey:spielstand'); });
  await page.reload(); await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  expect(await pruef(page, () => welt3.geschichte.pruefung.welt.daten.getaut.length)).toBe(0); // (a new story: all under snow)
  await page.locator('#menueKnopf').click();
  const [wahl] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#ladenZeile').click()]);
  await Promise.all([page.waitForEvent('load'), wahl.setFiles(datei)]);
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 }); await page.waitForTimeout(800);
  l = await lage(); expect([l.getaut, l.getragen, l.auftrag]).toEqual([[['mittelkreis', 9]], true, 'go_home']);
});

test('a save from before the walk (Stand 130–132: the quest begun at home, nothing since) starts with the opening (nothing asked again), never silently', async ({ page }) => {
  test.setTimeout(300_000);
  const alt = { version: 2, spieler: [{ platz: 1, figur: 'kind_a', name: 'Altkind', aussehen: {} }], zuhause: null, welt: { kapitel: 0, tag: 1, flags: { name_gegeben: true }, werte: {}, beziehungen: {}, funde: [], getaut: [], wetter: null }, auftraege: { 'prolog.roter_ball': { aktiv: true, ziel: 0, erledigt: [], fertig: false } }, dialoge: { verlauf: [], wahl: {} }, einstellungen: {} };
  await page.addInitScript((s) => { if (!sessionStorage.getItem('gesetzt')) { localStorage.setItem('inline-hockey:spielstand', JSON.stringify(s)); sessionStorage.setItem('gesetzt', '1'); } }, alt);
  await page.goto('/welt.html?geschichte=1&ohneanflug&google=0&ton=0');
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  // the children were chosen then, and the story was under way: nothing is asked again, straight into the living room
  await expect(text(page)).toContainText('Das waren Altkind', { timeout: 30_000 });
  await page.keyboard.press('Space'); await expect(text(page)).toContainText('Ihr Wohnzimmer sah aus');
  await expect(page.locator('#rpgHaus')).toHaveCount(0);
  await weiter(page, 'Mama? Papa? Mir ist langweilig.');
  await expect(text(page)).toHaveText('Mama? Papa? Mir ist langweilig.', { timeout: 15_000 });
  // under way (left home): the game says where the story stands
  await weiter(page, 'Dann spiel eben ich da');
  await expect(text(page)).toContainText('Dann spiel eben ich da', { timeout: 15_000 }); // (named before: Mama does not ask)
  await weiter(page);
  await page.waitForFunction(() => welt3.geschichte.pruefung.q.zustand('prologue.red_ball') === 'aktiv', null, { timeout: 10_000 });
  const zuhause = await pruef(page, () => welt3.geschichte.pruefung.orte.zuhause.ort);
  await setze(page, [zuhause[0] + 12, zuhause[1] - 2]);
  await page.waitForFunction(() => welt3.geschichte.pruefung.q.ziel('prologue.red_ball')?.id !== 'leave_home', null, { timeout: 60_000 });
  await pruef(page, () => welt3.geschichte.pruefung.sichern());
  await page.reload();
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  await expect(page.locator('#rpgMeldung')).toContainText('WEITER', { timeout: 10_000 });
  await expect(page.locator('#rpgDialog')).toBeHidden();
});

test('another family: an only child with one parent; the lines adapt, nobody missing is spoken for, the family stays on the device', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/welt.html?geschichte=1&ohneanflug&google=0&ton=0');
  await page.waitForFunction(() => window.welt3?.geschichte?.pruefung?.laeuft, null, { timeout: 240_000 });
  await expect(text(page)).toHaveText('Dort, mitten in der grauen Stadt, lebte eine Familie.', { timeout: 30_000 });
  await page.keyboard.press('Space');
  await expect(page.locator('#rpgFamilie')).toBeVisible();
  // the second child and the second parent leave
  await page.locator('#rpgFamilie .buehne .figurknopf.kind').nth(1).click(); await page.locator('#rpgFamilie .aktion .raus').click();
  await expect(page.locator('#rpgFamilie .buehne .figurknopf.kind')).toHaveCount(1);
  await page.locator('#rpgFamilie .buehne .figurknopf.erwachsen').nth(1).click(); await page.locator('#rpgFamilie .aktion .raus').click();
  await expect(page.locator('#rpgFamilie .buehne .figurknopf.erwachsen')).toHaveCount(1);
  await page.locator('#rpgFamilie .namenknopf').click();
  await page.locator('#rpgFamilie input[aria-label^="Name:"]').first().fill('Einzelkind'); await page.keyboard.press('Enter');
  await page.locator('#rpgFamilie button.haupt.los').click();
  await expect(text(page)).toHaveText('Das war Einzelkind.', { timeout: 15_000 });
  await page.keyboard.press('Space');
  await expect(text(page)).toContainText('Sie lebten hier'); await page.keyboard.press('Space');
  await hausNehmen(page);
  await expect(text(page)).toContainText('Ihr Wohnzimmer sah aus', { timeout: 15_000 });
  await expect(page.locator('#rpgWohnzimmer')).toBeVisible();
  await weiter(page, 'Mir ist langweilig.');
  await expect(text(page)).toHaveText('Mama? Mir ist langweilig.', { timeout: 15_000 });
  const gesagt = [];
  for (let i = 0; i < 20 && (await page.locator('#rpgDialog').isVisible()); i++) { gesagt.push(await text(page).textContent()); await page.keyboard.press('Space'); await page.waitForTimeout(150); }
  expect(gesagt.join(' | '), 'no sibling says goodbye').not.toContain('Bring mir was Schönes mit!');
  const st = await pruef(page, () => { const s = welt3.geschichte.spielstand; return { kinder: s.familie.mitglieder.filter((m) => m.art === 'kind').length, erw: s.familie.mitglieder.filter((m) => m.art === 'erwachsen').length, geraet: JSON.parse(localStorage.getItem('inline-hockey:familien') ?? 'null') }; });
  expect([st.kinder, st.erw]).toEqual([1, 1]);
  expect(st.geraet?.liste?.[0]?.titel, 'the changed family is kept on this device').toBe('Unsere Familie');
});
