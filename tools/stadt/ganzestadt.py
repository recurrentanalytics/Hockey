"""Ganz Hannover als weiße Stadt (30.11., Wunsch des Besitzers): jedes Gebäude innerhalb der Stadtgrenze der
Landeshauptstadt, das nicht schon im nahen Umkreis (stadtmodell.py) oder im Korridor des Anflugs (fernstadt.py) steht,
als einfacher Block: der Grundriss (vereinfacht, höchstens 12 Ecken) bis zur mittleren Dachhöhe hochgezogen, auf dem
flachen Grund stehend. Dazu ein grober Grund für die ganze Stadt (8 m je Pixel: Wasser, Wald, Gleise, große Straßen)
und die Bäume der großen Wälder, dünn. Der Browser lädt die Blöcke in 1-km-Kacheln nach Entfernung (src/drei/stadt3.js,
ganzLaden). Eingetragen in stadt.json unter `ganz`.

Aufruf:  python3 tools/stadt/ganzestadt.py --daten <Ordner für Zwischenstände> --lod2 <Ordner der LoD2-Rohkacheln> [--behalten]
Ohne --behalten werden neu geladene Rohkacheln (je ~25 MB) nach dem Lesen wieder gelöscht; der Zwischenstand je Kachel
(<daten>/ganz_<E>_<N>.json) bleibt, ein zweiter Lauf braucht sie nicht mehr.
Quellen: 3D-Gebäudemodell LoD2 und Verwaltungsgrenzen © GeoBasis-DE / LGLN, CC BY 4.0 · Wasser, Wald, Gleise, Straßen
© OpenStreetMap-Mitwirkende, ODbL
"""
import argparse, gzip, json, math, os, random, struct, sys, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'ort'))
from stadtmodell import WURZEL, KACHEL_URL, holen, gebaeude_lesen, dreiecke, WAHRZEICHEN, BESONDERS  # noqa: E402
from fernstadt import lade_js, korridor_pruefer, png_rgb  # noqa: E402
from grund import OVERPASS, STRASSE  # noqa: E402
from utm import to_utm32, from_utm32  # noqa: E402

GRENZE_WFS = ('https://opendata.lgln.niedersachsen.de/doorman/noauth/verwaltungsgrenzen_wfs?SERVICE=WFS&VERSION=2.0.0'
              '&REQUEST=GetFeature&TYPENAMES=ms:ni_gemeinden&SRSNAME=urn:ogc:def:crs:EPSG::25832'
              '&BBOX=535000,5788000,566000,5820000,urn:ogc:def:crs:EPSG::25832&COUNT=200')
GEMEINDE = 'Hannover, Landeshauptstadt'
KACHEL = 1000.0         # the browser's tiles (m)
QUANT = 0.02            # metres per unit of the packed positions (as stadt.json quant_m)
ECKEN = 8               # at most so many corners a footprint keeps (seen from far, a block reads by its outline)
KLEIN = 25.0            # m²: smaller footprints (sheds, garages) are left out far away
KLEINSTE = 3.0          # m²: corners whose triangle is smaller go (Visvalingam)
MPP = 8.0               # metres per pixel of the whole city's ground
WALD_ABSTAND = 30.0     # metres between the far woods' trees (thin: they are seen from far; the crowns larger)


def lies_grenze(datei):
    """The city's boundary: the largest outer ring of the municipality GEMEINDE, as [(E, N)]."""
    ns = {'gml': 'http://www.opengis.net/gml/3.2'}
    wurzel = ET.parse(datei).getroot()
    beste = []
    for el in wurzel.iter():
        if not el.tag.endswith('}ni_gemeinden'):
            continue
        name = next((c.text for c in el.iter() if c.tag.endswith('}gemeinde')), '')
        if name != GEMEINDE:
            continue
        for pl in el.iter('{%s}posList' % ns['gml']):
            z = [float(v) for v in pl.text.split()]
            ring = list(zip(z[0::2], z[1::2]))
            if len(ring) > len(beste):
                beste = ring
    if not beste:
        raise SystemExit(f'Grenze von „{GEMEINDE}“ nicht gefunden in {datei}')
    return beste


def im_polygon(x, y, ring):
    d = False
    for i in range(len(ring)):
        (x1, y1), (x2, y2) = ring[i], ring[(i + 1) % len(ring)]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            d = not d
    return d


def kacheln_der_grenze(ring, km=1000):
    """The 1 km LoD2 tiles (E km, N km) that touch the boundary's inside."""
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    aus = []
    for e in range(int(min(xs) // km), int(max(xs) // km) + 1):
        for n in range(int(min(ys) // km), int(max(ys) // km) + 1):
            ecken = [(e * km + dx, n * km + dy) for dx in (0, km / 2, km) for dy in (0, km / 2, km)]
            if any(im_polygon(x, y, ring) for x, y in ecken) or any(e * km <= x < (e + 1) * km and n * km <= y < (n + 1) * km for x, y in ring):
                aus.append((e, n))
    return aus


def flaeche(ring):
    return 0.5 * abs(sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring))))


def vereinfache(ring, ecken=ECKEN, kleinste=1.5):
    """Visvalingam: drop the corner with the smallest triangle until no triangle is under `kleinste` m² and at most `ecken` are left."""
    r = list(ring)
    def dreieck(i):
        (ax, ay), (bx, by), (cx, cy) = r[i - 1], r[i], r[(i + 1) % len(r)]
        return abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2
    while len(r) > 3:
        i = min(range(len(r)), key=dreieck)
        if dreieck(i) >= kleinste and len(r) <= ecken:
            break
        r.pop(i)
    return r


def block(g):
    """A building as blocks: [(ring [(E, N)], height over its ground)] from its ground surfaces; nothing for sheds."""
    if not g['grund']:
        return []
    dach = [q[2] for art, p in g['flaechen'] if art == 1 for q in p]
    aus = []
    for ring3 in g['grund']:
        ring = [(q[0], q[1]) for q in ring3]
        if len(ring) > 1 and ring[0] == ring[-1]:
            ring.pop()
        if len(ring) < 3 or flaeche(ring) < KLEIN:
            continue
        unten = min(q[2] for q in ring3)
        hoehe = (sum(dach) / len(dach) - unten) if dach else g['hoehe'] * 0.8
        if not hoehe > 0:
            hoehe = g['hoehe'] * 0.8 or 6.0
        aus.append((vereinfache(ring), max(2.5, min(300.0, hoehe))))
    return aus


def schreibe_bloecke(bloecke, ziel, e0, n0):
    """Blocks into 1 km tiles ganz_<E>_<N>.bin.gz (positions shared between walls and roof: the shader takes the normal
    from the surface). bloecke: [(cx, cy, ring, hoehe, klasse, zufall, geschosse)]. Returns (entries, triangles)."""
    kacheln = {}
    for b in bloecke:
        kacheln.setdefault((math.floor(b[0] / KACHEL), math.floor(b[1] / KACHEL)), []).append(b)
    eintraege, summe = [], 0
    for (ke, kn), bs in sorted(kacheln.items()):
        # the middle of what the tile holds (a big building reaches out of its kilometre), and the step that packs it
        # into Int16 (2 cm unless the tile is wider than 1.3 km)
        xs = [x for b in bs for x, _ in b[2]]; ys = [y for b in bs for _, y in b[2]]
        mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        quant = max(QUANT, max(max(xs) - min(xs), max(ys) - min(ys), 2 * max(b[3] for b in bs)) / 2 / 32000)
        pos, info, idx = [], [], []
        for cx, cy, ring, hoehe, klasse, zufall, geschosse in bs:
            n = len(ring); b0 = len(pos)
            for z in (-1.5, hoehe):
                for x, y in ring:
                    pos.append((round((x - mx) / quant), round((y - my) / quant), round(z / quant)))
                    info.append((0, klasse, zufall, geschosse))
            for i in range(n):
                j = (i + 1) % n
                idx += [b0 + i, b0 + j, b0 + n + j, b0 + i, b0 + n + j, b0 + n + i]
            for t in dreiecke([(x, y, hoehe) for x, y in ring]):
                idx += [b0 + n + k for k in t]
        if not idx:
            continue
        gross = len(pos) > 65535
        teile = [('position', 'Int16Array', b''.join(struct.pack('<hhh', *p) for p in pos), len(pos) * 3),
                 ('info', 'Uint8Array', bytes(v for q in info for v in q), len(info) * 4),
                 ('index', 'Uint32Array' if gross else 'Uint16Array', struct.pack('<%d%s' % (len(idx), 'I' if gross else 'H'), *idx), len(idx))]
        kopf, daten, versatz = [], bytearray(), 0
        for name, typ, roh, laenge in teile:
            versatz = (versatz + 7) // 8 * 8
            daten += b'\0' * (versatz - len(daten))
            kopf.append({'name': name, 'typ': typ, 'laenge': laenge, 'versatz': versatz})
            daten += roh; versatz += len(roh)
        datei = f'ganz_{int(ke * KACHEL)}_{int(kn * KACHEL)}.bin.gz'
        open(os.path.join(ziel, datei), 'wb').write(gzip.compress(bytes(daten), 9, mtime=0))
        summe += len(idx) // 3
        eintrag = {'datei': datei, 'mitte': [round(mx - e0, 2), round(my - n0, 2)], 'gebaeude': len(bs), 'dreiecke': len(idx) // 3, 'kopf': kopf}
        if quant != QUANT:
            eintrag['quant_m'] = round(quant, 5)
        eintraege.append(eintrag)
    return eintraege, summe


def osm_grund(daten, box):
    """Water, woods, rails and the big streets of the whole city from OpenStreetMap: [(klasse, [rings])], [(strassenklasse, [punkte])]."""
    w, s, o, n = box
    (lon0, lat0), (lon1, lat1) = from_utm32(w, s), from_utm32(o, n)
    frage = (f'[out:json][timeout:300][bbox:{lat0},{lon0},{lat1},{lon1}];('
             'way["natural"="water"];relation["natural"="water"];way["waterway"="riverbank"];'
             'way["landuse"="forest"];relation["landuse"="forest"];way["natural"="wood"];relation["natural"="wood"];'
             'way["landuse"="railway"];way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"];);out geom;')
    datei = os.path.join(daten, 'osm_ganz.json')
    roh = None
    if os.path.exists(datei):
        roh = open(datei, 'rb').read()
    else:
        for url in OVERPASS:
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': frage}).encode(), headers={'User-Agent': 'borstenboom-tools'})
                roh = urllib.request.urlopen(req, timeout=400).read(); open(datei, 'wb').write(roh); break
            except Exception as e:
                print('Overpass:', e, file=sys.stderr)
    if roh is None:
        return [], []
    flaechen, strassen = [], []
    def ring_von(geo):
        return [to_utm32(p['lon'], p['lat']) for p in geo if p]
    for el in json.loads(roh).get('elements', []):
        t = el.get('tags', {})
        k = 7 if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' else 6 if t.get('landuse') == 'forest' or t.get('natural') == 'wood' else 8 if t.get('landuse') == 'railway' else 0
        if el['type'] == 'way' and t.get('highway') in STRASSE and el.get('geometry'):
            strassen.append((STRASSE[t['highway']], ring_von(el['geometry'])))
        elif k and el['type'] == 'way' and el.get('geometry'):
            flaechen.append((k, [ring_von(el['geometry'])]))
        elif k and el['type'] == 'relation':
            aussen = [ring_von(m['geometry']) for m in el.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]
            innen = [ring_von(m['geometry']) for m in el.get('members', []) if m.get('role') == 'inner' and m.get('geometry')]
            for r in aussen:  # (outer ways of a relation are often split: each piece filled on its own is close enough at 8 m)
                flaechen.append((k, [r] + innen))
    return flaechen, strassen


def fuelle(bild, b, h, ringe, wert, w, n, mpp):
    kanten = []
    for r in ringe:
        for i in range(len(r)):
            (x1, y1), (x2, y2) = r[i], r[(i + 1) % len(r)]
            kanten.append(((x1 - w) / mpp, (n - y1) / mpp, (x2 - w) / mpp, (n - y2) / mpp))
    if not kanten:
        return
    ys = [k[1] for k in kanten] + [k[3] for k in kanten]
    for zeile in range(max(0, int(min(ys))), min(h, int(max(ys)) + 1)):
        yc = zeile + 0.5
        xs = sorted(x1 + (yc - y1) * (x2 - x1) / (y2 - y1) for x1, y1, x2, y2 in kanten if (y1 > yc) != (y2 > yc))
        for i in range(0, len(xs) - 1, 2):
            for sp in range(max(0, int(xs[i] + 0.5)), min(b, int(xs[i + 1] + 0.5))):
                bild[(zeile * b + sp) * 3] = wert


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ort', default='boni')
    ap.add_argument('--daten', required=True)
    ap.add_argument('--lod2', required=True)
    ap.add_argument('--behalten', action='store_true', help='neu geladene LoD2-Rohkacheln nicht löschen')
    ap.add_argument('--ziel', default=os.path.join(WURZEL, 'assets', 'welt', 'stadt'))
    a = ap.parse_args()
    os.makedirs(a.daten, exist_ok=True); os.makedirs(a.lod2, exist_ok=True)
    geo = os.path.join(WURZEL, 'locations', a.ort, 'geo')
    e0, n0 = json.load(open(os.path.join(geo, 'rahmen.json')))['ursprung_utm32']
    weg = lade_js(os.path.join(WURZEL, 'locations', a.ort, 'flugweg.js'))
    stadt = json.load(open(os.path.join(a.ziel, 'stadt.json')))
    nah_r = stadt['radius_m']
    im_korridor = korridor_pruefer(weg, e0, n0)
    # ---- the boundary
    gdatei = os.path.join(a.daten, 'grenze_gemeinden.xml')
    holen(GRENZE_WFS, gdatei)
    grenze = lies_grenze(gdatei)
    kacheln = kacheln_der_grenze(grenze)
    print(f'Grenze: {len(grenze)} Punkte, {len(kacheln)} LoD2-Kacheln', file=sys.stderr)
    # ---- the buildings, tile by tile (an intermediate file per tile: a second run reads only those)
    bloecke = []
    for nr, (e, n) in enumerate(kacheln):
        zwischen = os.path.join(a.daten, f'ganz_{e}_{n}.json')
        if not os.path.exists(zwischen):
            roh = os.path.join(a.lod2, f'LoD2_32_{e}_{n}_1_ni.gml')
            neu = not os.path.exists(roh)
            try:
                holen(KACHEL_URL.format(e=e, n=n), roh)
            except Exception as ex:
                print(f'Kachel {e} {n}: {ex}', file=sys.stderr); continue
            liste = []
            for g in gebaeude_lesen(roh):
                ps = [q for _, p in g['flaechen'] for q in p]
                if not ps:
                    continue
                cx, cy = sum(q[0] for q in ps) / len(ps), sum(q[1] for q in ps) / len(ps)
                klasse = 2 if g['funktion'] in WAHRZEICHEN or g['hoehe'] > 32 else 1 if g['funktion'] in BESONDERS or g['hoehe'] > 22 else 0
                for ring, hoehe in block(g):
                    liste.append([round(cx, 1), round(cy, 1), [[round(x, 1), round(y, 1)] for x, y in ring], round(hoehe, 1), klasse,
                                  random.Random(g['id']).randrange(256), max(1, min(255, round((g['hoehe'] or 6) / 3.0)))])
            json.dump(liste, open(zwischen, 'w'))
            if neu and not a.behalten:
                os.remove(roh)
        for b in json.load(open(zwischen)):
            cx, cy = b[0], b[1]
            if math.hypot(cx - e0, cy - n0) <= nah_r or im_korridor(cx, cy) or not im_polygon(cx, cy, grenze):
                continue  # (the near city and the corridor have these in LoD2; outside the city: none)
            ring = [tuple(p) for p in b[2]]
            if flaeche(ring) < KLEIN:
                continue
            bloecke.append((cx, cy, vereinfache(ring, ECKEN, KLEINSTE), b[3], b[4], b[5], b[6]))
        print(f'{nr + 1}/{len(kacheln)} Kachel {e} {n}: bisher {len(bloecke)} Blöcke', file=sys.stderr)
    for alt in os.listdir(a.ziel):
        if alt.startswith('ganz_') and alt.endswith('.bin.gz'):
            os.remove(os.path.join(a.ziel, alt))
    eintraege, summe = schreibe_bloecke(bloecke, a.ziel, e0, n0)
    # ---- the whole city's ground, coarse: the boundary's box and a kilometre round it
    xs, ys = [p[0] for p in grenze], [p[1] for p in grenze]
    w, s, o, n = math.floor(min(xs) / 1000) * 1000 - 1000, math.floor(min(ys) / 1000) * 1000 - 1000, math.ceil(max(xs) / 1000) * 1000 + 1000, math.ceil(max(ys) / 1000) * 1000 + 1000
    b, h = int((o - w) / MPP), int((n - s) / MPP)
    bild = bytearray(b * h * 3)
    for i in range(b * h):
        bild[i * 3 + 1] = 128
    flaechen, strassen = osm_grund(a.daten, (w, s, o, n))
    for k, ringe in sorted(flaechen, key=lambda f: f[0] == 7):  # (water last: over the woods)
        fuelle(bild, b, h, ringe, k, w, n, MPP)
    for k, punkte in strassen:
        r = max(0.6, {1: 7, 2: 9, 3: 13, 4: 18, 5: 3}[k] / MPP / 2)
        for (x1, y1), (x2, y2) in zip(punkte, punkte[1:]):
            px1, py1, px2, py2 = (x1 - w) / MPP, (n - y1) / MPP, (x2 - w) / MPP, (n - y2) / MPP
            l = max(1, int(math.hypot(px2 - px1, py2 - py1)))
            for t in range(l + 1):
                cx, cy = px1 + (px2 - px1) * t / l, py1 + (py2 - py1) * t / l
                for yy in range(int(cy - r), int(cy + r) + 1):
                    for xx in range(int(cx - r), int(cx + r) + 1):
                        if 0 <= xx < b and 0 <= yy < h and (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r and bild[(yy * b + xx) * 3] != 7:
                            bild[(yy * b + xx) * 3] = 1; bild[(yy * b + xx) * 3 + 2] = max(bild[(yy * b + xx) * 3 + 2], k)
    png_rgb(os.path.join(a.ziel, 'ganz_grund.png'), b, h, bild)
    # ---- the big woods' trees, thin, where the finer grounds have none of their own
    fg = stadt.get('fern', {}).get('grund')
    fern_rechteck = (e0 + fg['west_sued'][0], n0 + fg['west_sued'][1], e0 + fg['west_sued'][0] + fg['breite_px'] * fg['m_je_pixel'], n0 + fg['west_sued'][1] + fg['hoehe_px'] * fg['m_je_pixel']) if fg else None
    zufall, baeume = random.Random(97), []
    for gy in range(int(s // WALD_ABSTAND), int(n // WALD_ABSTAND) + 1):
        for gx in range(int(w // WALD_ABSTAND), int(o // WALD_ABSTAND) + 1):
            x, y = (gx + zufall.random()) * WALD_ABSTAND, (gy + zufall.random()) * WALD_ABSTAND
            px, py = int((x - w) / MPP), int((n - y) / MPP)
            if not (0 <= px < b and 0 <= py < h) or bild[(py * b + px) * 3] != 6 or bild[(py * b + px) * 3 + 2]:
                continue
            if math.hypot(x - e0, y - n0) < nah_r or (fern_rechteck and fern_rechteck[0] <= x < fern_rechteck[2] and fern_rechteck[1] <= y < fern_rechteck[3]):
                continue
            hoehe = zufall.uniform(16, 26)
            baeume.append((x - e0, y - n0, hoehe * zufall.uniform(0.42, 0.55), hoehe))
    # (positions in 0.5 m: Int16 reaches ±16 km)
    pos = b''.join(struct.pack('<hh', round(x * 2), round(y * 2)) for x, y, _, _ in baeume)
    groesse = bytes(v for _, _, kr, hh in baeume for v in (min(255, round(kr * 10)), min(255, round(hh * 4))))
    bkopf = [{'name': 'lage', 'typ': 'Int16Array', 'laenge': len(baeume) * 2, 'versatz': 0},
             {'name': 'groesse', 'typ': 'Uint8Array', 'laenge': len(baeume) * 2, 'versatz': (len(pos) + 7) // 8 * 8}]
    open(os.path.join(a.ziel, 'ganz_baeume.bin.gz'), 'wb').write(gzip.compress(pos + b'\0' * (bkopf[1]['versatz'] - len(pos)) + groesse, 9, mtime=0))
    # ---- the list
    schritt = max(1, len(grenze) // 400)
    stadt['ganz'] = {
        'kachel_m': KACHEL, 'kacheln': eintraege, 'dreiecke': summe, 'gebaeude': len(bloecke),
        'grenze': [[round(x - e0), round(y - n0)] for x, y in grenze[::schritt]],
        'grund': {'datei': 'ganz_grund.png', 'm_je_pixel': MPP, 'breite_px': b, 'hoehe_px': h, 'west_sued': [w - e0, s - n0]},
        'baeume': {'datei': 'ganz_baeume.bin.gz', 'anzahl': len(baeume), 'm_je_einheit': 0.5, 'kopf': bkopf},
        'quelle': '3D-Gebäudemodell LoD2 und Verwaltungsgrenzen © GeoBasis-DE / LGLN, CC BY 4.0 · Wasser, Wald, Gleise, Straßen © OpenStreetMap-Mitwirkende, ODbL',
    }
    json.dump(stadt, open(os.path.join(a.ziel, 'stadt.json'), 'w'), indent=1)
    groesse_mb = sum(os.path.getsize(os.path.join(a.ziel, k['datei'])) for k in eintraege) / 1e6
    print(f'{len(bloecke)} Blöcke, {summe} Dreiecke, {len(eintraege)} Kacheln, {groesse_mb:.1f} MB; Grund {b} × {h} Pixel, '
          f'{os.path.getsize(os.path.join(a.ziel, "ganz_grund.png")) / 1e6:.1f} MB; {len(baeume)} Waldbäume, '
          f'{os.path.getsize(os.path.join(a.ziel, "ganz_baeume.bin.gz")) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
