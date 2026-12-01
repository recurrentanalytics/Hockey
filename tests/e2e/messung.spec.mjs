// Die faire Leistungsmessung (welt.html?messung, src/drei/welt3/messablauf.js): der Ablauf läuft von selbst durch (3 s Aufwärmen, sechs
// Blattkameras, Kreis, Flug: 83 s), am Ende steht die Tafel mit dem Knopf „Kopieren“, und das Ergebnis hat das Format des Vertrags. In
// Software gezeichnet sind es nur wenige Bilder je Abschnitt; die Zahlen sagen hier nichts über die Leistung, nur dass der Weg trägt.
import { test, expect } from './fixtures.mjs';

test('?messung: der Ablauf läuft durch, die Tafel erscheint, das Ergebnis hat das Format des Vertrags', async ({ page }) => {
  test.setTimeout(420_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/welt.html?messung&google=0&commit=test123&geraet=Pruefstand&vsync=0');
  await page.waitForFunction(() => window.messung?.fertig === true, null, { timeout: 360_000, polling: 1000 });
  const e = await page.evaluate(() => window.messung.ergebnis);
  expect(Object.keys(e)).toEqual(['fassung', 'commit', 'geraet', 'gpu', 'browser_oder_os', 'aufloesung', 'vsync', 'ladezeit_s', 'abschnitte', 'gesamt']);
  expect(e.fassung).toBe('browser'); expect(e.commit).toBe('test123'); expect(e.geraet).toBe('Pruefstand'); expect(e.vsync).toBe(false);
  expect(e.aufloesung).toEqual([1280, 720]);
  expect(e.ladezeit_s).toBeGreaterThan(0);
  expect(e.abschnitte.map((a) => a.name)).toEqual(['start', 'boni', 'strasse', 'tauen', 'daemmerung', 'sturm', 'kreis', 'flug']);
  for (const a of [...e.abschnitte, e.gesamt]) {
    expect(Object.keys(a).filter((k) => k !== 'name')).toEqual(['fps_mittel', 'fps_1pct', 'p99_ms', 'max_ms', 'haenger']);
    expect(a.fps_mittel, `${a.name ?? 'gesamt'}: Bilder gezählt`).toBeGreaterThan(0);
    expect(a.max_ms).toBeGreaterThanOrEqual(a.p99_ms);
  }
  // die Tafel: sichtbar, ganz im Fenster, der Knopf „Kopieren“ da; sonst keine Oberfläche
  const tafel = page.locator('#messtafel');
  await expect(tafel).toBeVisible();
  const box = await tafel.locator('pre').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(1280 + 1);
  await expect(tafel.getByRole('button', { name: 'Kopieren' })).toBeVisible();
  await expect(tafel.locator('pre')).toContainText('GESAMT');
  expect(JSON.parse(await page.evaluate(() => window.messung.json)).gesamt).toEqual(e.gesamt);
});
