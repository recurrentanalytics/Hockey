// Smoke test of the old 3D world view with CesiumJS (welt-cesium.html; since Stand 123 welt.html is the Three.js world). One shared page, run in order, because starting Cesium in
// software rendering is the expensive part:
//   1. initialisation, 2. geodata and art loaded, 3. camera presets, 4. weather and surface physics,
//   5. driving the player, 6. the hockey match inside the same scene, 7. no uncaught errors anywhere.
// CesiumJS comes from node_modules (pinned, same version as welt.js) instead of the CDN; every other
// request that leaves the test server (LGLN aerial service, Open-Meteo, Google) is blocked, so the run
// does not depend on the internet. The world has to cope with that, and does.
import { test as base, expect } from '@playwright/test';
import { watch, matchInfo, colours } from './fixtures.mjs';

const CESIUM = '/node_modules/cesium/Build/Cesium/';
const GEO = ['rahmen.json', 'gebaeude.geojson', 'nutzung.geojson', 'wege.geojson', 'baeume.geojson', 'einfriedungen.geojson', 'platz.geojson', 'ausstattung.geojson', 'flaechen.geojson'];
const test = base;
test.describe.configure({ mode: 'serial' });

let context, page, watched;
const loaded = new Set();
const heading = (deg) => ((deg % 360) + 360) % 360;
const wait = (fn, message, timeout = 120_000) => expect.poll(fn, { message, timeout, intervals: [250, 500, 1000] });

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  context = await browser.newContext({ baseURL, viewport: { width: 960, height: 600 }, serviceWorkers: 'block' });
  page = await context.newPage();
  watched = await watch(page, new URL(baseURL).origin);
  page.on('response', (r) => { if (r.ok()) loaded.add(new URL(r.url()).pathname); });
  await page.goto(`/welt-cesium.html?cesiumBase=${encodeURIComponent(CESIUM)}&sicht=schraeg`);
  await expect(page.locator('#status')).toHaveText('bereit', { timeout: 240_000 });
  await page.waitForFunction(() => !!window.welt, null, { timeout: 30_000 });
});

test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus) await info.attach('page', { body: await page.screenshot(), contentType: 'image/png' });
});
test.afterAll(async () => { await context?.close(); });

test('initialises: Cesium viewer, court frame, the controls in their places and no error status', async () => {
  const facts = await page.evaluate(() => ({
    status: document.getElementById('status').textContent,
    crs: window.welt.frame.crs, origin: window.welt.frame.ursprung_utm32,
    canvas: !!document.querySelector('#cesium canvas'),
    layers: window.welt.LAYERS.map((l) => l.id),
    cesium: window.Cesium?.VERSION,
  }));
  // 'bereit', or the notice that the (blocked) live aerial service was given up for the own copy
  expect(facts.status).toMatch(/^(bereit|LGLN-Dienst antwortet nicht: es gilt die eigene Kopie des Luftbilds)$/);
  expect(facts.cesium, 'the pinned CesiumJS').toBe('1.147.0');
  expect(facts.canvas, 'Cesium canvas').toBe(true);
  expect(facts.crs).toBe('EPSG:25832');
  expect(facts.origin).toHaveLength(2);
  expect(facts.layers).toEqual(expect.arrayContaining(['luftbild', 'pixelboden', 'gebaeude', 'baeume', 'platz', 'bibliothek']));
  // the world stands: its controls show, each in its place, and nothing is left to say
  await expect(page.locator('body')).not.toHaveClass(/laedt/);
  for (const id of ['#ansicht', '#menueKnopf']) await expect(page.locator(id)).toBeVisible();
  await expect(page.locator('#meldung')).toBeHidden();
  await expect(page.locator('#tafel'), 'the makers\' panel only in the workshop').toBeHidden();
  expect(await page.evaluate(() => [...document.querySelectorAll('.cesium-widget-credits .cesium-credit-textContainer, .cesium-widget-credits')].map((e) => e.textContent).join(' ')), 'the short line of sources').toContain('GeoBasis-DE / LGLN');
});

test('the menu holds what is needed less often: it opens and closes, the picture options fold on their own, the help is for the device in the hand', async () => {
  const knopf = page.locator('#menueKnopf');
  await expect(page.locator('#menue')).toBeHidden();
  await knopf.click();
  await expect(page.locator('#menue')).toBeVisible();
  await expect(knopf).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#ebenenKlappe > summary').click();
  await expect(page.locator('#ebenen')).toBeVisible();
  await page.locator('#ebenenKlappe > summary').click();
  await expect(page.locator('#ebenen')).toBeHidden();
  // the help card takes the menu's place, says how a match starts, and closes with its own button
  await page.locator('[data-menue="hilfe"]').click();
  await expect(page.locator('#menue')).toBeHidden();
  await expect(page.locator('#hilfe')).toContainText('Spiel starten: auf den Platz fahren');
  await page.locator('#hilfe .zu').click();
  await expect(page.locator('#hilfe')).toBeHidden();
  // Escape opens the menu and closes it again
  await page.keyboard.press('Escape');
  await expect(page.locator('#menue')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menue')).toBeHidden();
  // sound off and on: the row says which, and the setting is the game's own
  await knopf.click();
  const ton = () => page.evaluate(async () => (await import('/src/settings.js')).settings.sound);
  const laut = await ton();
  await page.locator('[data-menue="ton"]').click();
  expect(await ton()).toBe(0);
  await expect(page.locator('#tonWert')).toHaveText('aus');
  await page.locator('[data-menue="ton"]').click();
  expect(await ton()).toBe(laut);
  await knopf.click();
  await expect(page.locator('#menue')).toBeHidden();
});

test('loads the essential geodata and art', async () => {
  for (const f of GEO) expect(loaded, `locations/boni/geo/${f}`).toContain(`/locations/boni/geo/${f}`);
  for (const f of ['/assets/manifest.json', '/assets/welt/boni_umgebung.jpg', '/assets/intro/boni_schatten_hoehen.png']) expect(loaded, f).toContain(f);
  await wait(() => loaded.has('/assets/intro/boni_platz.glb'), 'the court model (fence and goals) loads');
  await wait(() => loaded.has('/assets/characters/skater/stride.png'), 'the approved skater sprite loads');
  await wait(() => loaded.has('/assets/world/bonifatiusplatz/plane-tree.png'), 'tree art loads');

  const count = (id) => page.evaluate((i) => window.welt.sources[i].entities.values.length, id);
  expect(await count('gebaeude'), 'ALKIS building volumes').toBeGreaterThan(20);
  expect(await count('einfriedungen'), 'fences and walls').toBeGreaterThan(0);
  // every tree is a trunk and a crown sprite; their drawn ground shadows are gone where the trees cast real ones
  await wait(() => page.evaluate(() => window.welt.baumtafeln), 'the tree grove is placed (mapped and derived trees)').toBeGreaterThan(60);
  await expect(page.locator('#bibliothek')).toHaveText(/^\d+ Sprites aus der Art-Bibliothek/, { timeout: 120_000 });
  const n = Number((await page.locator('#bibliothek').textContent()).match(/^\d+/)[0]);
  expect(n, 'benches and trees from the art library').toBeGreaterThan(20);
  expect(await page.evaluate(() => window.welt.hain.baeume.length), 'trees in the grove').toBeGreaterThan(30);
  await expect(page.locator('#ebenen input[type=checkbox]').first()).toBeChecked();
  expect(watched.blocked.some((u) => /lgln\.niedersachsen|open-meteo/.test(u)), 'external services were asked for and blocked, nothing else').toBe(true);
});

test('scenes: the standard scene fills the fence, another one swaps only the people, the crowd answers a goal', async () => {
  await wait(() => page.evaluate(() => window.welt.szene.figuren), 'the standard scene casts its crowd').toBeGreaterThan(30);
  expect(await page.evaluate(() => window.welt.szene.name)).toBe('volksfest');
  await expect(page.locator('#szene')).toHaveValue('volksfest');
  await expect(page.locator('#bibliothek')).toHaveText(/Szene „Volksfest“/, { timeout: 120_000 });
  const haeuser = await page.evaluate(() => window.welt.sources.gebaeude.entities.values.length);
  // the choice in the panel, as a tap on it would set it (the panel may be folded on this small window)
  const waehle = (name) => page.evaluate((n) => { const w = document.getElementById('szene'); w.value = n; w.dispatchEvent(new Event('change')); }, name);
  await waehle('leer');
  await expect(page.locator('#bibliothek')).toHaveText(/Szene „Leerer Platz“/, { timeout: 60_000 });
  expect(await page.evaluate(() => window.welt.szene.figuren), 'only the pigeons').toBeLessThan(10);
  expect(await page.evaluate(() => { globalThis.BONI_3D.ereignis({ type: 'goal', side: 'home' }); return window.welt.szene.stimmung.jubelBis > performance.now(); }), 'an empty square is silent').toBe(false);
  expect(await page.evaluate(() => window.welt.szene.setze('gibt-es-nicht'))).toBe(false);
  await waehle('volksfest');
  await expect(page.locator('#bibliothek')).toHaveText(/Szene „Volksfest“/, { timeout: 60_000 });
  expect(await page.evaluate(() => window.welt.sources.gebaeude.entities.values.length), 'the quarter itself stayed').toBe(haeuser);
  expect(await page.evaluate(() => { globalThis.BONI_3D.ereignis({ type: 'goal', side: 'away' }); return window.welt.szene.stimmung.jubelBis > performance.now(); }), 'no cheer for the other side').toBe(false);
  expect(await page.evaluate(() => { globalThis.BONI_3D.ereignis({ type: 'goal', side: 'home' }); return window.welt.szene.stimmung.jubelBis > performance.now(); }), 'the crowd cheers a home goal').toBe(true);
});

test('the aerial service being unreachable is handled: the live layer switches itself off, the own copy stays', async () => {
  await wait(() => page.evaluate(() => window.welt.LAYERS.find((l) => l.id === 'luftbildlive').on), 'live layer off after repeated failures').toBe(false);
  await expect(page.locator('#ebenen input[type=checkbox]').nth(1)).not.toBeChecked();
  expect(await page.evaluate(() => window.welt.LAYERS.find((l) => l.id === 'luftbild').on), 'own aerial copy stays on').toBe(true);
});

test('camera presets: game camera at 118.2° and 60° from vertical, top view straight down', async () => {
  const read = () => page.evaluate(() => { const c = window.welt.viewer.camera, d = (r) => (r * 180) / Math.PI; return { heading: d(c.heading), pitch: d(c.pitch) }; });
  await page.evaluate(() => window.welt.view('spiel'));
  let cam = await read();
  expect(heading(cam.heading)).toBeCloseTo(118.2, 0);
  expect(cam.pitch).toBeCloseTo(-30, 0);
  await page.evaluate(() => window.welt.view('oben'));
  expect((await read()).pitch).toBeCloseTo(-90, 0);
  await page.evaluate(() => window.welt.view('schraeg'));
  cam = await read();
  expect(heading(cam.heading)).toBeCloseTo(25, 0);
  expect(cam.pitch).toBeCloseTo(-38, 0);
  await page.evaluate(() => window.welt.view('platz'));
  expect((await read()).pitch).toBeCloseTo(-90, 0);
});

test('environment: weather panel, surface physics and sun shadow follow the settings', async () => {
  await expect(page.locator('#wxBtn')).toBeVisible();
  await page.locator('#wxBtn').click();
  await expect(page.locator('#wx')).toBeVisible();
  await page.locator('#wxBtn').click();

  const set = (p) => page.evaluate(async (s) => { await window.welt.umwelt.set(s); const { SURF } = await import('/src/game/surface.js'); return { label: document.getElementById('surface').textContent, grip: SURF.grip, ballDrag: SURF.ballDrag, shadow: !!globalThis.BONI_3D.shadow, shadowLit: typeof globalThis.BONI_3D.shadow?.lit, state: window.welt.umwelt.state.look }; }, p);

  const dry = await set({ mode: 'pick', look: 'sun', season: 'sommer', hour: 14, temp: 20, wind: 2 });
  expect(dry).toMatchObject({ label: 'trockener Platz', state: 'sun', shadow: true, shadowLit: 'function' });
  expect(dry.grip).toBeGreaterThan(0.95);

  const rain = await set({ look: 'rain', season: 'herbst', hour: 16, temp: 8, wind: 3 });
  expect(rain.label).toMatch(/nass/);
  expect(rain.grip, 'wet court: less grip').toBeLessThan(0.6);
  expect(rain.ballDrag, 'wet court: the ball drags').toBeGreaterThan(1.3);

  const snow = await set({ look: 'snow', season: 'winter', hour: 11, temp: -2, wind: 2 });
  expect(snow.label).toMatch(/Schnee/);
  expect(snow.grip, 'snow: very little grip').toBeLessThan(0.45);

  const night = await set({ look: 'sun', season: 'sommer', hour: 2, temp: 14, wind: 1 });
  expect(night.shadow, 'no sun shadow at night').toBe(false);
});

test('the player drives: keys move the figure, the match button shows on the court', async () => {
  await page.evaluate(() => { window.welt.spieler.zustand.ab = [0, 0]; window.welt.view('fahren'); });
  await expect(page.locator('#spielstart')).toBeVisible({ timeout: 60_000 });
  const start = await page.evaluate(() => [...window.welt.spieler.zustand.ab]);
  await page.keyboard.down('ArrowUp');
  await wait(() => page.evaluate((s) => Math.hypot(window.welt.spieler.zustand.ab[0] - s[0], window.welt.spieler.zustand.ab[1] - s[1]), start), 'the figure moved').toBeGreaterThan(0.5);
  await page.keyboard.up('ArrowUp');
  await page.evaluate(() => { const z = window.welt.spieler.zustand; z.ab = [0, 0]; z.vel = [0, 0]; }); // (set down standing: the figure skates with momentum)
  await expect(page.locator('#spielstart')).toBeVisible();
});

test('follow view: the camera comes close and glides out on the court; sprites have shadows; the night has lamps', async () => {
  // off the court the camera stands near and flat, on it far and steep (spieler.js, FAHRT)
  await page.evaluate(() => { window.welt.spieler.zustand.ab = [-24, -24]; window.welt.view('fahren'); });
  await wait(() => page.evaluate(() => { const z = window.welt.spieler.zustand; return z.gesetzt > 0 && z.abstand === z.wunsch.viertel ? z.gesetzt : 0; }), 'the follow camera settles in the quarter').toBeGreaterThan(6);
  const nah = await page.evaluate(() => ({ d: window.welt.spieler.zustand.gesetzt, pitch: (window.welt.viewer.camera.pitch * 180) / Math.PI }));
  expect(nah.d).toBeLessThan(15); expect(nah.pitch).toBeLessThan(-12); expect(nah.pitch).toBeGreaterThan(-24);
  await page.evaluate(() => { window.welt.spieler.zustand.ab = [0, 0]; });
  await wait(() => page.evaluate(() => { const z = window.welt.spieler.zustand; return z.aufPlatz && z.abstand === z.wunsch.platz ? z.gesetzt : 0; }), 'on the court it glides out a little').toBeGreaterThan(13);
  // every sprite that stands has a cast face, figures a patch under their feet; the roaming figure its own two
  await wait(() => page.evaluate(() => window.welt.schatten.anzahl), 'shadow faces of the sprites').toBeGreaterThan(4);
  expect(await page.evaluate(() => window.welt.wolken.anzahl), 'clouds are a number, also when the sky is clear of them').toBeGreaterThanOrEqual(0);
  // a summer night, picked by hand: nothing breaks when the lamps light their pools, and the day comes back
  await page.evaluate(() => window.welt.umwelt.set({ mode: 'pick', look: 'sun', season: 'sommer', hour: 23 }));
  await page.waitForTimeout(1500);
  expect(await page.locator('#status').textContent()).not.toMatch(/Fehler/);
  await page.evaluate(() => window.welt.umwelt.set({ mode: 'pick', look: 'sun', season: 'sommer', hour: 2, temp: 14, wind: 1 })); // as the weather test left it
  // and the figure stands on the court in the follow view, as the next test expects it (the match button shows)
  await page.evaluate(() => { window.welt.spieler.zustand.ab = [0, 0]; window.welt.view('fahren'); });
  await expect(page.locator('#spielstart')).toBeVisible({ timeout: 60_000 });
});

test('gamepad: a pad drives the figure, turns the camera and is told apart from the keys', async () => {
  // a stand-in for the club's pad in Switch mode (the browser would report it like this): left stick up, then right stick right
  const lage = () => page.evaluate(() => { const z = window.welt.spieler.zustand; return { ab: [...z.ab], kurs: z.kurs, gas: z.gas }; });
  await page.evaluate(() => {
    window.__pad = { id: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', mapping: 'standard', connected: true, index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__echtePads = navigator.getGamepads; navigator.getGamepads = () => [window.__pad];
    window.welt.spieler.zustand.ab = [0, 0]; window.welt.view('fahren');
  });
  const start = await lage();
  await page.evaluate(() => { window.__pad.axes[1] = -1; });
  await wait(async () => { const l = await lage(); return Math.hypot(l.ab[0] - start.ab[0], l.ab[1] - start.ab[1]); }, 'the stick drives the figure').toBeGreaterThan(0.5);
  await page.evaluate(() => { window.__pad.axes[1] = 0; window.__pad.axes[2] = 1; });
  await wait(async () => Math.abs((await lage()).kurs - start.kurs), 'the other stick turns the camera').toBeGreaterThan(5);
  // START opens the menu, the stick walks its rows, the other button closes it
  await page.evaluate(() => { window.__pad.axes[2] = 0; window.__pad.buttons[9] = { pressed: true, value: 1 }; });
  await expect(page.locator('#menue')).toBeVisible();
  // (which row comes first is the menu's business: the stick must move one row down from wherever the cursor is)
  const zeile = () => page.evaluate(() => [...document.querySelectorAll('#menue button.zeile')].indexOf(document.activeElement));
  const vorher = await zeile();
  expect(vorher, 'START puts the cursor on a row').toBeGreaterThanOrEqual(0);
  await page.evaluate(() => { window.__pad.buttons[9] = { pressed: false, value: 0 }; window.__pad.axes[1] = 1; });
  await wait(zeile, 'the stick moves down the rows').toBe(vorher + 1);
  await page.evaluate(() => { window.__pad.axes[1] = 0; window.__pad.buttons[0] = { pressed: true, value: 1 }; });
  await expect(page.locator('#menue')).toBeHidden();
  await page.evaluate(() => { window.__pad.buttons[0] = { pressed: false, value: 0 }; });
  expect(await page.evaluate(() => window.welt.rahmen.geraetJetzt), 'the pad is the device in the hand').toBe('controller');
  // unplugged: the keys are back, the figure stands on the court in the follow view on the game camera's bearing, as the next test expects it
  await page.evaluate(() => { window.__pad.axes[2] = 0; navigator.getGamepads = window.__echtePads; window.welt.spieler.zustand.ab = [0, 0]; window.welt.view('fahren'); });
  await expect(page.locator('#spielstart')).toBeVisible({ timeout: 60_000 });
});

test('the hockey match starts inside the world, sleeps when leaving and resumes', async () => {
  await page.locator('#spielstart').click();
  await expect(page.locator('body')).toHaveClass(/imspiel/, { timeout: 120_000 });
  // no title, but the game menu on the court (src/welt/welt.js neuesMatch): "LOS GEHTS" is under the cursor
  await wait(() => page.evaluate(() => window.app?.top?.constructor?.name), 'the game menu opens on the court').toBe('MainMenuScene');
  expect(await page.evaluate(() => { const m = window.app.top.menu; return m.items[m.index].label; })).toBe('LOS GEHTS');
  await page.evaluate(async () => { const e = await import('/src/settings.js'); Object.assign(e.settings, { homeTeam: 'borstentiere', players: 'one' }); });
  await page.locator('#screen').focus();
  // (a key pressed while the page is busy can get lost: press until the match is there)
  for (let i = 0; i < 10 && (await page.evaluate(() => window.app.top.constructor.name)) !== 'RinkScene'; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(800); }
  await wait(() => page.evaluate(() => window.app?.top?.constructor?.name), 'one press starts the match').toBe('RinkScene');
  expect(await page.evaluate(() => window.welt.imSpiel)).toBe(true);
  expect(await page.evaluate(() => globalThis.BONI_3D.pausiert)).toBe(false);
  await expect(page.locator('#screen')).toBeVisible();
  await wait(() => colours(page), 'the game draws its players over the world').toBeGreaterThan(6);
  await wait(async () => (await matchInfo(page)).state, 'face-off becomes live play').toBe('play');
  expect(await page.evaluate(() => window.app.top.match.sides.home.team), 'the roaming figure\'s team plays at home').toBe('borstentiere');
  const info = await matchInfo(page);
  expect(info.rinkLength, 'the real court, not the arena').toBe(22.8);
  expect(info).toMatchObject({ rosterHome: 6, goalies: 2 });   // 3 per line; on ice 4 today: known bug, tests/lineup.test.mjs

  // leaving the court puts the match to sleep: its clock stands still
  await page.evaluate(() => window.welt.verlasse());
  await expect(page.locator('body')).not.toHaveClass(/imspiel/);
  expect(await page.evaluate(() => globalThis.BONI_3D.pausiert)).toBe(true);
  const clock = (await matchInfo(page)).clock;
  await page.waitForTimeout(1500);
  expect((await matchInfo(page)).clock, 'the match clock stands still while away').toBe(clock);
  await expect(page.locator('#spielstart')).toBeVisible();

  // and back on the court it carries on
  await page.locator('#spielstart').click();
  await expect(page.locator('body')).toHaveClass(/imspiel/, { timeout: 60_000 });
  // the page switches at once, the match wakes after the camera has been drawn twice (slow in software rendering)
  await wait(() => page.evaluate(() => globalThis.BONI_3D.pausiert), 'the match wakes up').toBe(false);
  await wait(async () => (await matchInfo(page)).clock, 'the clock runs again').toBeLessThan(clock);

  // "back" in the game menu ends the visit (BONI_3D.zurWelt); the next one opens the menu afresh
  await page.evaluate(() => globalThis.BONI_3D.zurWelt());
  await expect(page.locator('body')).not.toHaveClass(/imspiel/);
  await page.locator('#spielstart').click();
  await wait(() => page.evaluate(() => window.app?.top?.constructor?.name), 'the next visit starts with the menu again').toBe('MainMenuScene');
  expect(await page.evaluate(() => window.app.scenes.length), 'nothing of the old match is left').toBe(1);
});

test('no uncaught errors, console errors or HTTP errors from our own server', async () => {
  expect(watched.problems).toEqual([]);
});
