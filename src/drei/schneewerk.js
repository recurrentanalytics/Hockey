// Der Hintergrund-Thread der Schneekarte (schnee3.js): lädt die Kacheln der NASA, legt die Tage übereinander, filtert
// die verirrten Punkte und schickt eine fertige Deckung zurück. Auf dem Hauptthread kostete das zweimal 250–310 ms am
// Stück (gemessen mit tools/diag/profil.mjs, CPU vierfach gedrosselt, im Anflug).
import { SCHNEE, kachelGrad, kachelnFuer, entrauschen, istSchnee } from './schnee3.js';

self.onmessage = async ({ data: { id, z, gebiet, tage, r } }) => {
  try {
    const g = kachelGrad(z), px = SCHNEE.kachel / g, kacheln = kachelnFuer(z, gebiet);
    const [w, , e, n] = gebiet, W = Math.round((e - w) * px), H = Math.round((n - gebiet[1]) * px);
    const flaeche = new OffscreenCanvas(W, H), g2 = flaeche.getContext('2d', { willReadFrequently: true }), maske = new Uint8Array(W * H);
    let geladen = 0;
    for (const tag of tage) { // one day after another onto the same mask: snow seen on any of them counts
      const bilder = await Promise.all(kacheln.map(async ([x, y]) => { try { const a = await fetch(SCHNEE.url(z, y, x, tag)); return a.ok ? await createImageBitmap(await a.blob()) : null; } catch { return null; } }));
      g2.clearRect(0, 0, W, H);
      kacheln.forEach(([x, y], i) => { if (bilder[i]) { geladen++; g2.drawImage(bilder[i], Math.round((x * g - 180 - w) * px), Math.round((y * g - 90 + n) * px)); bilder[i].close(); } });
      const d = g2.getImageData(0, 0, W, H).data;
      for (let i = 0; i < W * H; i++) if (istSchnee(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3])) maske[i] = 1;
    }
    const deckung = entrauschen(maske, W, H, { r });
    // white snow with its cover, rows from the south up (a data texture is not flipped): ready for the GPU as it is
    const bild = new Uint8Array(W * H * 4).fill(255);
    for (let y = 0; y < H; y++) { const von = (H - 1 - y) * W, nach = y * W; for (let x = 0; x < W; x++) bild[(nach + x) * 4 + 3] = deckung[von + x]; }
    self.postMessage({ id, W, H, bild, geladen }, [bild.buffer]);
  } catch (fehler) { self.postMessage({ id, fehler: String(fehler?.message ?? fehler) }); }
};
