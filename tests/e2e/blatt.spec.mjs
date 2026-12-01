// Die Blattkameras (welt.html?blatt=<name>, src/drei/welt3/blatt.js): feste Kamera und fester Weltzustand im Look `fluch`, ohne
// Oberfläche, mit angehaltener Zeit, für den Vergleich Browser gegen Godot (docs/godot/BLATTKAMERAS.json). Drei Blätter genügen für
// die Wege durch den Code: `start` (die ferne Stadt), `tauen` (Taukreis, Pixelboden, freies Herz), `sturm` (Staubschicht).
import { test, expect } from './fixtures.mjs';

const nah = (a, b, eps = 1e-2) => expect(Math.abs(a - b), `${a} ≈ ${b}`).toBeLessThan(eps);
const lade = async (page, name) => {
  await page.goto(`/welt.html?blatt=${name}&google=0&ton=0`);
  await page.waitForFunction(() => window.welt3?.blatt?.fertig === true, null, { timeout: 240_000, polling: 500 });
  return page.evaluate(() => ({ spez: welt3.blatt.spez, stand: welt3.blatt.stand, klasse: document.body.className, uhr: performance.now() }));
};
/** Was der Besucher sieht: die Kinder der Seite, die nicht ausgeblendet sind (außer Skripten und Stilen). */
const sichtbar = (page) => page.evaluate(() => [...document.body.children].filter((e) => !['SCRIPT', 'STYLE'].includes(e.tagName) && getComputedStyle(e).display !== 'none').map((e) => e.id || e.tagName));

for (const name of ['start', 'tauen', 'sturm']) {
  test(`?blatt=${name}: die Kamera der Spezifikation, die Welt dazu, keine Oberfläche, angehaltene Zeit`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    const { spez, stand, klasse, uhr } = await lade(page, name);
    expect(klasse).toContain('blatt');
    // die gezeichnete Kamera ist die beschriebene: Ort, Sichtfeld, Seitenverhältnis des Fensters
    const k = spez.kamera, g = stand.kamera_gezeichnet;
    for (let i = 0; i < 3; i++) nah(g.auge_lokal_ost_nord_hoch[i], k.auge.lokal_ost_nord_hoch[i], 2e-3);
    nah(g.fov_senkrecht_grad, k.fov_senkrecht_grad, 1e-6); nah(g.seitenverhaeltnis, 1280 / 720, 2e-3);
    // die Zeit steht: die Uhr der Seite bleibt, das Herz steht auf dem Höhepunkt seines Schlags
    expect(uhr).toBe(stand.uhr_ms); expect(stand.herz).toBeGreaterThan(0.99);
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => performance.now())).toBe(stand.uhr_ms);
    // keine Oberfläche: nur die Zeichenfläche (und die Schicht des Sturms)
    expect((await sichtbar(page)).filter((x) => !['drei', 'sturm'].includes(x))).toEqual([]);
    // der Fluch: der Look der Geschichte, ohne sie
    const welt = await page.evaluate(() => ({ look: welt3.stadt.look, tau: welt3.stadt.tau, geschichte: !!welt3.geschichte, google: !!welt3.kacheln, fern: welt3.stadt.fern }));
    expect(welt.look).toBe('fluch'); expect(welt.geschichte).toBe(false); expect(welt.google).toBe(false);
    if (name === 'start') { expect(spez.figur).toBeNull(); expect(k.ferne_stadt).toBe(true); expect(welt.fern).toBe(true); } else expect(welt.fern).toBe(false);
    if (name === 'tauen') { expect(welt.tau.radius).toBe(26); expect(welt.tau.staerke).toBe(1); expect(spez.figur.kennung).toBe('character.kind-a.winter'); } else expect(welt.tau.radius).toBe(0);
    if (name === 'sturm') {
      const gefuellt = await page.evaluate(() => { const c = document.getElementById('sturm'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n / (d.length / 4); });
      expect(gefuellt, 'die Staubschicht ist gezeichnet').toBeGreaterThan(0.2);
    }
  });
}
