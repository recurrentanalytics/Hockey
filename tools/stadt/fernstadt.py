"""Die ferne weiße Stadt für den Flug über Hannover (locations/<ort>/flugweg.js): die LoD2-Gebäude im Korridor des
Flugs (Eilenriede, Maschsee, Neues Rathaus, Altstadt mit Marktkirche, Anzeiger-Hochhaus, der Telemax) über den Umkreis
der nahen Stadt (stadtmodell.py) hinaus, in denselben Kacheln (fern_<E>_<N>.bin.gz), ein Grund unter dem ganzen Flug
(flugweg.js `grund`; fern_grund.png, 2 m je Pixel, wie grund.png: R Nutzung, G Höhe, B Straßenklasse) und die Bäume
des Waldes darauf, vor allem der Eilenriede (fern_baeume.bin.gz). Eingetragen in stadt.json unter `fern`; der Browser
lädt sie erst für den Flug (src/drei/stadt3.js).

Aufruf:  python3 tools/stadt/fernstadt.py --daten <Ordner der Rohdaten> --lod2 <Ordner der LoD2-Rohkacheln>
Quellen: 3D-Gebäudemodell LoD2 und ALKIS © GeoBasis-DE / LGLN, CC BY 4.0 · Straßen © OpenStreetMap-Mitwirkende, ODbL
"""
import argparse, gzip, json, math, os, random, struct, sys
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'ort'))
from stadtmodell import WURZEL, KACHEL_URL, holen, gebaeude_lesen, im_ring, schreibe  # noqa: E402
from grund import nutzung, strassen, BREITE  # noqa: E402

MPP = 2.0  # metres per pixel of the far ground
AUSFRANSEN = 350.0  # metres beyond a corridor circle over which its buildings thin out
WALD = 9.0  # metres between the far woods' trees (a jittered grid; baeume.py has 7.5 m near)


def korridor_pruefer(weg, e0, n0):
    """Whether a building (its centre, UTM) belongs to the corridor's LoD2 city: inside a circle, or in the ring around it
    with a chance that falls off outwards (no hard round edge). Deterministic: ganzestadt.py leaves out the same ones."""
    kreise = [(k['mitte'][0] + e0, k['mitte'][1] + n0, k['radius']) for k in weg['korridor']]

    def im_korridor(x, y):
        d = min(math.hypot(x - kx, y - ky) - r for kx, ky, r in kreise)
        if d <= 0:
            return True
        k = max(0.0, min(1.0, d / AUSFRANSEN))
        return random.Random(round(x) * 7919 + round(y)).random() > k * k * (3 - 2 * k)
    return im_korridor


def lade_js(pfad):
    text = open(pfad, encoding='utf-8').read()
    return json.loads(text.split('\nexport default', 1)[1].strip().rstrip(';'))


def fuelle_mpp(bild, b, h, ringe, wert, w, n):
    """Scanline fill of a polygon with holes (even-odd) at MPP metres per pixel, north up, channel R."""
    kanten = []
    for r in ringe:
        for i in range(len(r) - 1):
            (x1, y1), (x2, y2) = r[i], r[i + 1]
            kanten.append(((x1 - w) / MPP, (n - y1) / MPP, (x2 - w) / MPP, (n - y2) / MPP))
    if not kanten:
        return
    ys = [k[1] for k in kanten] + [k[3] for k in kanten]
    for zeile in range(max(0, int(min(ys))), min(h, int(max(ys)) + 1)):
        yc = zeile + 0.5
        xs = sorted(x1 + (yc - y1) * (x2 - x1) / (y2 - y1) for x1, y1, x2, y2 in kanten if (y1 > yc) != (y2 > yc))
        for i in range(0, len(xs) - 1, 2):
            for sp in range(max(0, int(xs[i] + 0.5)), min(b, int(xs[i + 1] + 0.5))):
                bild[(zeile * b + sp) * 3] = wert


def png_rgb(datei, b, h, rgb):
    import struct, zlib
    roh = b''.join(b'\0' + bytes(rgb[z * b * 3:(z + 1) * b * 3]) for z in range(h))
    def stueck(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(datei, 'wb').write(b'\x89PNG\r\n\x1a\n' + stueck(b'IHDR', struct.pack('>IIBBBBB', b, h, 8, 2, 0, 0, 0))
                            + stueck(b'IDAT', zlib.compress(roh, 9)) + stueck(b'IEND', b''))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ort', default='boni')
    ap.add_argument('--daten', required=True, help='Ordner für ALKIS- und OSM-Rohdaten der Ferne (nicht einchecken)')
    ap.add_argument('--lod2', required=True, help='Ordner der LoD2-Rohkacheln')
    ap.add_argument('--ziel', default=os.path.join(WURZEL, 'assets', 'welt', 'stadt'))
    a = ap.parse_args()
    geo = os.path.join(WURZEL, 'locations', a.ort, 'geo')
    rahmen = json.load(open(os.path.join(geo, 'rahmen.json')))
    e0, n0 = rahmen['ursprung_utm32']
    weg = lade_js(os.path.join(WURZEL, 'locations', a.ort, 'flugweg.js'))
    stadt = json.load(open(os.path.join(a.ziel, 'stadt.json')))
    nah_r, basis, kachel = stadt['radius_m'], stadt['basis_hoehe'], stadt['kachel_m']
    kreise = [(k['mitte'][0] + e0, k['mitte'][1] + n0, k['radius']) for k in weg['korridor']]
    im_korridor = korridor_pruefer(weg, e0, n0)
    # ---- the buildings in the corridor, beyond the near city's circle
    km = lambda v: int(math.floor(v / 1000))
    kacheln = sorted({(e, n) for kx, ky, r in kreise for e in range(km(kx - r - AUSFRANSEN), km(kx + r + AUSFRANSEN) + 1) for n in range(km(ky - r - AUSFRANSEN), km(ky + r + AUSFRANSEN) + 1)})
    os.makedirs(a.daten, exist_ok=True)
    alle = []
    for e, n in kacheln:
        datei = os.path.join(a.lod2, f'LoD2_32_{e}_{n}_1_ni.gml')
        holen(KACHEL_URL.format(e=e, n=n), datei)
        for g in gebaeude_lesen(datei):
            ps = [q for _, p in g['flaechen'] for q in p]
            if not ps:
                continue
            cx, cy = sum(q[0] for q in ps) / len(ps), sum(q[1] for q in ps) / len(ps)
            if math.hypot(cx - e0, cy - n0) <= nah_r or not im_korridor(cx, cy):
                continue
            g['mitte'] = (cx, cy)
            alle.append(g)
        print(f'Kachel {e} {n}: bisher {len(alle)} Gebäude', file=sys.stderr)
    eintraege, dreiecke = schreibe(alle, kachel, a.ziel, e0, n0, basis, 1e9, 'fern_')
    # ---- the far ground: under the whole flight (flugweg.js `grund`, local metres); the near ground draws over it
    (gw, gs), (go, gn) = weg['grund']['west_sued'], weg['grund']['ost_nord']
    w, o, s, n = e0 + gw, e0 + go, n0 + gs, n0 + gn
    b, h = int((o - w) / MPP), int((n - s) / MPP)
    bild = bytearray(b * h * 3)
    for i in range(b * h):
        bild[i * 3 + 1] = 128  # (flat: height 0 over the court's ground)
    flaechen = nutzung(a.daten, (math.floor(w / 500) * 500, math.floor(s / 500) * 500, o, n))
    for k, ringe in sorted(flaechen, key=lambda f: f[0] in (1, 2)):
        if k:
            fuelle_mpp(bild, b, h, ringe, k, w, n)
    strassen_liste = strassen(a.daten, (w, s, o, n))
    # the streets (grund.py's linie() draws on a square at 1 m per pixel: here a rectangle at MPP)
    for k, punkte in strassen_liste:
        r = max(1.0, BREITE[k] / MPP / 2)
        for (x1, y1), (x2, y2) in zip(punkte, punkte[1:]):
            px1, py1, px2, py2 = (x1 - w) / MPP, (n - y1) / MPP, (x2 - w) / MPP, (n - y2) / MPP
            l = max(1, int(math.hypot(px2 - px1, py2 - py1)))
            for t in range(l + 1):
                cx, cy = px1 + (px2 - px1) * t / l, py1 + (py2 - py1) * t / l
                for yy in range(int(cy - r), int(cy + r) + 1):
                    for xx in range(int(cx - r), int(cx + r) + 1):
                        if 0 <= xx < b and 0 <= yy < h and (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r:
                            j = (yy * b + xx) * 3 + 2
                            if bild[j] == 0 or bild[j] == 5 or (k < 5 and k > bild[j]):
                                bild[j] = k
    png_rgb(os.path.join(a.ziel, 'fern_grund.png'), b, h, bild)
    # ---- the woods' trees beyond the near city (its own trees: baeume.py): a jittered grid on the ground's wood pixels
    zufall, baeume = random.Random(73), []
    for gy in range(int(s // WALD), int(n // WALD) + 1):
        for gx in range(int(w // WALD), int(o // WALD) + 1):
            x, y = (gx + zufall.random()) * WALD, (gy + zufall.random()) * WALD
            px, py = int((x - w) / MPP), int((n - y) / MPP)
            if not (0 <= px < b and 0 <= py < h) or bild[(py * b + px) * 3] != 6 or bild[(py * b + px) * 3 + 2] or math.hypot(x - e0, y - n0) < nah_r:
                continue
            hoehe = zufall.uniform(13, 24)
            baeume.append((x - e0, y - n0, hoehe * zufall.uniform(0.3, 0.42), hoehe))
    pos = b''.join(struct.pack('<hh', round(x * 4), round(y * 4)) for x, y, _, _ in baeume)
    groesse = bytes(v for _, _, kr, hh in baeume for v in (min(255, round(kr * 10)), min(255, round(hh * 4))))
    kopf = [{'name': 'lage', 'typ': 'Int16Array', 'laenge': len(baeume) * 2, 'versatz': 0},
            {'name': 'groesse', 'typ': 'Uint8Array', 'laenge': len(baeume) * 2, 'versatz': (len(pos) + 7) // 8 * 8}]
    open(os.path.join(a.ziel, 'fern_baeume.bin.gz'), 'wb').write(gzip.compress(pos + b'\0' * (kopf[1]['versatz'] - len(pos)) + groesse, 9, mtime=0))
    stadt['fern'] = {
        'kacheln': eintraege, 'dreiecke': dreiecke, 'gebaeude': len(alle), 'korridor': weg['korridor'],
        'grund': {'datei': 'fern_grund.png', 'm_je_pixel': MPP, 'breite_px': b, 'hoehe_px': h, 'west_sued': [w - e0, s - n0]},
        'baeume': {'datei': 'fern_baeume.bin.gz', 'anzahl': len(baeume), 'm_je_einheit': 0.25, 'kopf': kopf},
        'quelle': '3D-Gebäudemodell LoD2 und Nutzung ALKIS © GeoBasis-DE / LGLN, CC BY 4.0 · Straßen © OpenStreetMap-Mitwirkende, ODbL',
    }
    json.dump(stadt, open(os.path.join(a.ziel, 'stadt.json'), 'w'), indent=1)
    groesse = sum(os.path.getsize(os.path.join(a.ziel, k['datei'])) for k in eintraege)
    print(f'{len(alle)} Gebäude im Korridor, {dreiecke} Dreiecke, {len(eintraege)} Kacheln, {groesse / 1e6:.1f} MB; '
          f'Grund {b} × {h} Pixel, {os.path.getsize(os.path.join(a.ziel, "fern_grund.png")) / 1e6:.1f} MB; {len(baeume)} Waldbäume, '
          f'{os.path.getsize(os.path.join(a.ziel, "fern_baeume.bin.gz")) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
