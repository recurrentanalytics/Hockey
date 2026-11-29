"""Das Stadtmodell um das Viertel (Versuch „Architekturwelt", docs/ARCHITEKTURWELT.md): liest das 3D-Gebäudemodell
LoD2 des LGLN (CityGML, 1-km-Kacheln) im Umkreis des Platzes, zerlegt jede Dach- und Wandfläche in Dreiecke und
schreibt sie als kleine gepackte Kacheln nach assets/welt/stadt/. Die Häuser des Viertels selbst (die Pixel-Häuser,
locations/<ort>/geo/gebaeude.geojson) bleiben draußen: Dort steht die Pixel-Welt.

Daten: © GeoBasis-DE / LGLN (Jahr), CC BY 4.0 (so in den Kacheln angegeben; früher dl-de/by-2-0).
Kacheln: https://lod2.opengeodata.lgln.niedersachsen.de/LoD2_32_<E km>_<N km>_1_ni.gml

Aufruf:  python3 tools/stadt/stadtmodell.py --daten <Ordner für die Rohkacheln> [--radius 1000] [--kachel 500]
Benötigt: Python 3 (nur Standardbibliothek).

Ausgabe je Kachel (kachel × kachel Meter, am UTM-Gitter) eine Datei <E>_<N>.bin.gz, darin hintereinander:
  position  Int16 × 3   (Ost, Nord, Höhe) in 2 cm um die Kachelmitte, Höhe über dem Boden des Platzes
  info      Uint8 × 4   (Art 0 Wand / 1 Dach, Klasse 0 gewöhnlich / 1 besonders / 2 Wahrzeichen, Zufall, Geschosse)
  index     Uint16 oder Uint32
und eine Liste stadt.json mit Lage, Kopf jeder Datei (wie src/welt/gebacken.js, packe) und Quellenangabe.
"""
import argparse, gzip, json, math, os, random, struct, sys, urllib.request
import xml.etree.ElementTree as ET

WURZEL = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..'))
KACHEL_URL = 'https://lod2.opengeodata.lgln.niedersachsen.de/LoD2_32_{e}_{n}_1_ni.gml'
NS = {'bldg': 'http://www.opengis.net/citygml/building/1.0', 'core': 'http://www.opengis.net/citygml/1.0',
      'gen': 'http://www.opengis.net/citygml/generics/1.0', 'gml': 'http://www.opengis.net/gml'}
B = '{%s}' % NS['bldg']
G = '{%s}' % NS['gml']
# ALKIS building functions that make a building stand out (Gebäudefunktion, 31001_xxxx)
WAHRZEICHEN = {'3040', '3041', '3042', '3043', '3044'}            # churches and other places of worship
BESONDERS = {'3010', '3020', '3021', '3022', '3023', '3030', '3050', '3051', '3060', '3070', '3071', '3072', '3080',
             '3090', '3100', '3200', '3210', '3211', '3220', '3240', '3260', '2310', '2410', '2461', '2500'}


def holen(url, ziel):
    if os.path.exists(ziel) and os.path.getsize(ziel) > 1000:
        return
    print('lade', url, file=sys.stderr)
    req = urllib.request.Request(url, headers={'User-Agent': 'borstenboom-tools'})
    open(ziel, 'wb').write(urllib.request.urlopen(req, timeout=600).read())


def punkte(poslist):
    z = [float(v) for v in poslist.split()]
    p = [(z[i], z[i + 1], z[i + 2]) for i in range(0, len(z) - 2, 3)]
    if len(p) > 1 and p[0] == p[-1]:
        p.pop()
    return p


def dreiecke(ring):
    """Ear clipping of a planar 3D polygon (no holes: the LGLN tiles have none). Returns index triples."""
    n = len(ring)
    if n < 3:
        return []
    # Newell normal, then drop its largest axis
    nx = ny = nz = 0.0
    for i in range(n):
        x1, y1, z1 = ring[i]; x2, y2, z2 = ring[(i + 1) % n]
        nx += (y1 - y2) * (z1 + z2); ny += (z1 - z2) * (x1 + x2); nz += (x1 - x2) * (y1 + y2)
    ax = max(range(3), key=lambda k: abs((nx, ny, nz)[k]))
    u, v = [(1, 2), (2, 0), (0, 1)][ax]
    flaeche = (nx, ny, nz)[ax]
    p2 = [(q[u], q[v]) for q in ring]
    if flaeche < 0:
        reihe = list(range(n))[::-1]
    else:
        reihe = list(range(n))

    def kreuz(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    def drin(p, a, b, c):
        return kreuz(a, b, p) >= 0 and kreuz(b, c, p) >= 0 and kreuz(c, a, p) >= 0

    aus, schutz = [], 0
    while len(reihe) > 3 and schutz < 10000:
        schutz += 1
        m = len(reihe)
        for k in range(m):
            i0, i1, i2 = reihe[(k - 1) % m], reihe[k], reihe[(k + 1) % m]
            a, b, c = p2[i0], p2[i1], p2[i2]
            if kreuz(a, b, c) <= 1e-12:
                continue
            if any(drin(p2[j], a, b, c) for j in reihe if j not in (i0, i1, i2)):
                continue
            aus.append((i0, i1, i2)); reihe.pop(k); break
        else:  # degenerate: fan the rest
            for k in range(1, len(reihe) - 1):
                aus.append((reihe[0], reihe[k], reihe[k + 1]))
            return aus
    if len(reihe) == 3:
        aus.append(tuple(reihe))
    return aus


def im_ring(x, y, ring):
    d = False
    for i in range(len(ring) - 1):
        (x1, y1), (x2, y2) = ring[i][:2], ring[i + 1][:2]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            d = not d
    return d


def gebaeude_lesen(datei):
    """Every building of a tile: { id, funktion, dach, hoehe, boden, flaechen [(art, [punkte])] }."""
    for _, el in ET.iterparse(datei, events=('end',)):
        if el.tag != B + 'Building':
            continue
        f = (el.findtext('bldg:function', default='', namespaces=NS) or '').split('_')[-1]
        attr = {a.get('name'): a.findtext('gen:value', namespaces=NS) for a in el.iter('{%s}stringAttribute' % NS['gen'])}
        flaechen, boden, grund = [], [], []
        for art, tag in ((0, 'WallSurface'), (1, 'RoofSurface'), (2, 'GroundSurface')):
            for s in el.iter(B + tag):
                for pl in s.iter(G + 'posList'):
                    p = punkte(pl.text)
                    if art == 2:
                        boden += [q[2] for q in p]
                        if len(p) >= 3: grund.append(p)
                    elif len(p) >= 3:
                        flaechen.append((art, p))
        yield {'id': el.get('{%s}id' % NS['gml']), 'funktion': f, 'dach': el.findtext('bldg:roofType', default='', namespaces=NS),
               'hoehe': float(el.findtext('bldg:measuredHeight', default='0', namespaces=NS) or 0),
               'boden': min(boden) if boden else float(attr.get('AbsoluteHoehe') or 0), 'flaechen': flaechen, 'grund': grund}
        el.clear()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ort', default='boni')
    ap.add_argument('--daten', required=True, help='Ordner für die LoD2-Rohkacheln (nicht einchecken)')
    ap.add_argument('--radius', type=float, default=1000)
    ap.add_argument('--kachel', type=float, default=500)
    ap.add_argument('--nah', type=float, default=1e9, help='bis hierhin das volle Modell, weiter draußen einfache Blöcke (LoD1). Am Boni bringt das nichts: die LoD2-Häuser sind schlank, die Grundrisse eckig (Stand 126 gemessen: 317 000 statt 313 000 Dreiecke)')
    ap.add_argument('--ziel', default=os.path.join(WURZEL, 'assets', 'welt', 'stadt'))
    a = ap.parse_args()
    geo = os.path.join(WURZEL, 'locations', a.ort, 'geo')
    rahmen = json.load(open(os.path.join(geo, 'rahmen.json')))
    e0, n0 = rahmen['ursprung_utm32']
    # the quarter's own houses stay out: there the pixel world stands
    viertel = []
    for f in json.load(open(os.path.join(geo, 'gebaeude.geojson')))['features']:
        g = f['geometry']
        for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []):
            viertel.append(poly[0])
    os.makedirs(a.daten, exist_ok=True); os.makedirs(a.ziel, exist_ok=True)
    km = lambda v: int(math.floor(v / 1000))
    alle, ausgelassen, im_viertel = [], 0, []
    for e in range(km(e0 - a.radius), km(e0 + a.radius) + 1):
        for n in range(km(n0 - a.radius), km(n0 + a.radius) + 1):
            datei = os.path.join(a.daten, f'LoD2_32_{e}_{n}_1_ni.gml')
            holen(KACHEL_URL.format(e=e, n=n), datei)
            for g in gebaeude_lesen(datei):
                ps = [q for _, p in g['flaechen'] for q in p]
                if not ps:
                    continue
                cx, cy = sum(q[0] for q in ps) / len(ps), sum(q[1] for q in ps) / len(ps)
                if math.hypot(cx - e0, cy - n0) > a.radius * 1.0:
                    continue
                g['mitte'] = (cx, cy)
                if any(im_ring(cx, cy, r) for r in viertel):
                    ausgelassen += 1; im_viertel.append(g); continue  # (as their own tiles: the quarter while it is still white)
                alle.append(g)
            print(f'Kachel {e} {n}: bisher {len(alle)} Gebäude', file=sys.stderr)
    # the ground at the court: the lowest points of the buildings near it (the scene's height 0)
    nah = sorted(g['boden'] for g in alle if math.hypot(g['mitte'][0] - e0, g['mitte'][1] - n0) < 400)
    basis = nah[len(nah) // 2] if nah else 0.0
    liste = {'quelle': '3D-Gebäudemodell LoD2 © GeoBasis-DE / LGLN, CC BY 4.0', 'ursprung_utm32': [e0, n0], 'basis_hoehe': round(basis, 2),
             'kachel_m': a.kachel, 'radius_m': a.radius, 'quant_m': 0.02, 'gebaeude': len(alle), 'ausgelassen_viertel': ausgelassen, 'kacheln': []}

    def schreibe(gebaeude, vorsilbe=''):
        """The buildings in tiles on the UTM grid: files <vorsilbe><E>_<N>.bin.gz; returns (entries, triangles)."""
        kacheln, eintraege, gesamt_dreiecke = {}, [], 0
        for g in gebaeude:
            kacheln.setdefault((math.floor(g['mitte'][0] / a.kachel), math.floor(g['mitte'][1] / a.kachel)), []).append(g)
        for (ke, kn), gs in sorted(kacheln.items()):
            mx, my = (ke + 0.5) * a.kachel, (kn + 0.5) * a.kachel
            pos, info, idx = [], [], []
            for g in gs:
                klasse = 2 if g['funktion'] in WAHRZEICHEN or g['hoehe'] > 32 else 1 if g['funktion'] in BESONDERS or g['hoehe'] > 22 else 0
                zufall = random.Random(g['id']).randrange(256)
                geschosse = max(1, min(255, round((g['hoehe'] or 6) / 3.0)))
                flaechen = g['flaechen']
                if math.hypot(g['mitte'][0] - e0, g['mitte'][1] - n0) > a.nah and g['grund']:
                    # far away: a block from the footprint up to the roof's mean height (the haze hides the roof's shape)
                    oben = sum(q[2] for art, p in g['flaechen'] if art == 1 for q in p) / max(1, sum(len(p) for art, p in g['flaechen'] if art == 1))
                    flaechen = []
                    for ring in g['grund']:
                        z0 = min(q[2] for q in ring)
                        for i in range(len(ring)):
                            (x1, y1, _), (x2, y2, _) = ring[i], ring[(i + 1) % len(ring)]
                            flaechen.append((0, [(x1, y1, z0), (x2, y2, z0), (x2, y2, oben), (x1, y1, oben)]))
                        flaechen.append((1, [(x, y, oben) for x, y, _ in ring]))
                for art, ring in flaechen:
                    tri = dreiecke(ring)
                    if not tri:
                        continue
                    b0 = len(pos)
                    for (x, y, z) in ring:
                        pos.append((round((x - mx) / 0.02), round((y - my) / 0.02), round((z - basis) / 0.02)))
                        info.append((art, klasse, zufall, geschosse))
                    idx += [b0 + i for t in tri for i in t]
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
            name = f'{vorsilbe}{int(ke * a.kachel)}_{int(kn * a.kachel)}.bin.gz'
            open(os.path.join(a.ziel, name), 'wb').write(gzip.compress(bytes(daten), 9, mtime=0))
            gesamt_dreiecke += len(idx) // 3
            eintraege.append({'datei': name, 'mitte': [mx - e0, my - n0], 'gebaeude': len(gs), 'dreiecke': len(idx) // 3, 'kopf': kopf})
        return eintraege, gesamt_dreiecke
    liste['kacheln'], liste['dreiecke'] = schreibe(alle)
    vk, vd = schreibe(im_viertel, 'viertel_')
    liste['viertel'] = {'kacheln': vk, 'dreiecke': vd, 'gebaeude': len(im_viertel)}
    json.dump(liste, open(os.path.join(a.ziel, 'stadt.json'), 'w'), indent=1)
    groesse = sum(os.path.getsize(os.path.join(a.ziel, k['datei'])) for k in liste['kacheln'] + liste['viertel']['kacheln'])
    print(f"{len(alle)} Gebäude ({ausgelassen} im Viertel, als eigene Kacheln), {liste['dreiecke']} Dreiecke, {len(liste['kacheln'])} Kacheln, {groesse / 1e6:.1f} MB gepackt, Boden {basis:.2f} m")


if __name__ == '__main__':
    main()
