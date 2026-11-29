"""Der Grund der Architekturwelt (docs/ARCHITEKTURWELT.md): ein Bild über den Umkreis des Platzes, 1 m je Pixel,
Nord oben, in dem jeder Stil seinen Boden findet:
  R  Nutzung (ALKIS): 0 sonst, 1 Fahrbahn, 2 Weg/Platz, 3 Wohnen, 4 Gewerbe/Gemeinbedarf, 5 Grün/Sport/Friedhof,
     6 Wald/Gehölz, 7 Wasser, 8 Bahn
  G  Geländehöhe über dem Boden des Platzes: (h + 12,8 m) × 10, also 0,1 m je Stufe
  B  Straßenklasse (OpenStreetMap): 0 keine, 1 Wohnstraße, 2 Sammel-/Nebenstraße, 3 Hauptstraße, 4 Fernstraße, 5 Fußweg
Die Geländehöhe schätzt das Werkzeug aus den Bodenhöhen der LoD2-Gebäude (ein glattes Mittel). Später: das DGM.

Aufruf:  python3 tools/stadt/grund.py --daten <Ordner der Rohdaten> [--radius 1000]
Quellen: ALKIS © GeoBasis-DE / LGLN, CC BY 4.0 · Straßen © OpenStreetMap-Mitwirkende, ODbL
"""
import argparse, json, math, os, struct, sys, time, urllib.parse, urllib.request, zlib
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'ort'))
from stadtmodell import WURZEL, gebaeude_lesen  # noqa: E402
from utm import to_utm32, from_utm32  # noqa: E402

ALKIS_WFS = 'https://opendata.lgln.niedersachsen.de/doorman/noauth/alkis_wfs_einfach'
OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
NS = {'a': 'http://repository.gdi-de.org/schemas/adv/produkt/alkis-vereinfacht/2.0', 'gml': 'http://www.opengis.net/gml/3.2'}
KLASSE = {'Weg': 2, 'Platz': 2, 'Wohnbaufläche': 3, 'Industrie- und Gewerbefläche': 4, 'Fläche besonderer funktionaler Prägung': 4,
          'Fläche gemischter Nutzung': 3, 'Sport-, Freizeit- und Erholungsfläche': 5, 'Friedhof': 5, 'Landwirtschaft': 5, 'Gehölz': 6,
          'Wald': 6, 'Fließgewässer': 7, 'Stehendes Gewässer': 7, 'Hafenbecken': 7, 'Bahnverkehr': 8, 'Unland/Vegetationslose Fläche': 5}
STRASSE = {'residential': 1, 'living_street': 1, 'service': 1, 'unclassified': 2, 'tertiary': 2, 'tertiary_link': 2,
           'secondary': 3, 'secondary_link': 3, 'primary': 3, 'primary_link': 3, 'trunk': 4, 'trunk_link': 4, 'motorway': 4,
           'footway': 5, 'cycleway': 5, 'path': 5, 'pedestrian': 5}
BREITE = {1: 7, 2: 9, 3: 13, 4: 18, 5: 3}


def hole(url, daten=None, ziel=None):
    if ziel and os.path.exists(ziel):
        return open(ziel, 'rb').read()
    req = urllib.request.Request(url, data=daten, headers={'User-Agent': 'borstenboom-tools'})
    roh = urllib.request.urlopen(req, timeout=300).read()
    if ziel:
        open(ziel, 'wb').write(roh)
    return roh


def nutzung(daten, box):
    """ALKIS land use in 500 m pieces (the service gives at most 1000 objects at once)."""
    w, s, o, n = box
    aus, gesehen = [], set()
    for x in range(int(w), int(o), 500):
        for y in range(int(s), int(n), 500):
            url = (f'{ALKIS_WFS}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ave:Nutzung&COUNT=1000'
                   f'&SRSNAME=urn:ogc:def:crs:EPSG::25832&BBOX={x},{y},{x + 500},{y + 500},urn:ogc:def:crs:EPSG::25832')
            roh = hole(url, ziel=os.path.join(daten, f'alkis_nutzung_{x}_{y}.gml'))
            if b'numberReturned="1000"' in roh[:2000]:
                print(f'Warnung: {x} {y} hat 1000 Flächen, vielleicht abgeschnitten', file=sys.stderr)
            for ft in ET.fromstring(roh).iter('{%s}Nutzung' % NS['a']):
                oid = ft.findtext('a:oid', namespaces=NS)
                if oid in gesehen:
                    continue
                gesehen.add(oid)
                art = ft.findtext('a:nutzart', namespaces=NS) or ''
                bez = ft.findtext('a:bez', namespaces=NS) or ''
                k = 1 if art == 'Straßenverkehr' and not bez else 2 if art == 'Straßenverkehr' else KLASSE.get(art, 0)
                for poly in ft.iter('{%s}Polygon' % NS['gml']):
                    ringe = []
                    for rolle in ('exterior', 'interior'):
                        for r in poly.findall('gml:%s/gml:LinearRing/gml:posList' % rolle, NS):
                            z = [float(v) for v in r.text.split()]
                            ringe.append(list(zip(z[0::2], z[1::2])))
                    aus.append((k, ringe))
    return aus


def strassen(daten, box):
    w, s, o, n = box
    (lon0, lat0), (lon1, lat1) = from_utm32(w, s), from_utm32(o, n)
    frage = f'[out:json][timeout:120][bbox:{lat0 - 0.002},{lon0 - 0.003},{lat1 + 0.002},{lon1 + 0.003}];way["highway"];out geom;'
    datei = os.path.join(daten, 'osm_strassen.json')
    for url in OVERPASS:
        try:
            roh = hole(url, urllib.parse.urlencode({'data': frage}).encode(), ziel=datei)
            break
        except Exception as e:  # next server
            print('Overpass:', e, file=sys.stderr)
    else:
        return []
    aus = []
    for el in json.loads(roh).get('elements', []):
        k = STRASSE.get(el.get('tags', {}).get('highway'))
        if k and el.get('geometry'):
            aus.append((k, [to_utm32(p['lon'], p['lat']) for p in el['geometry']]))
    return aus


def fuelle(bild, seite, ringe, wert, w, n, kanal):
    """Scanline fill of a polygon with holes (even-odd), 1 m per pixel, north up."""
    kanten = []
    for r in ringe:
        for i in range(len(r) - 1):
            (x1, y1), (x2, y2) = r[i], r[i + 1]
            kanten.append((x1 - w, n - y1, x2 - w, n - y2))
    if not kanten:
        return
    ys = [k[1] for k in kanten] + [k[3] for k in kanten]
    for zeile in range(max(0, int(min(ys))), min(seite, int(max(ys)) + 1)):
        yc = zeile + 0.5
        xs = sorted(x1 + (yc - y1) * (x2 - x1) / (y2 - y1) for x1, y1, x2, y2 in kanten if (y1 > yc) != (y2 > yc))
        for i in range(0, len(xs) - 1, 2):
            for sp in range(max(0, int(xs[i] + 0.5)), min(seite, int(xs[i + 1] + 0.5))):
                bild[(zeile * seite + sp) * 3 + kanal] = wert


def linie(bild, seite, punkte, wert, breite, w, n, kanal):
    r = breite / 2
    for (x1, y1), (x2, y2) in zip(punkte, punkte[1:]):
        x1, y1, x2, y2 = x1 - w, n - y1, x2 - w, n - y2
        l = max(1, int(math.hypot(x2 - x1, y2 - y1)))
        for t in range(l + 1):
            cx, cy = x1 + (x2 - x1) * t / l, y1 + (y2 - y1) * t / l
            for yy in range(int(cy - r), int(cy + r) + 1):
                for xx in range(int(cx - r), int(cx + r) + 1):
                    if 0 <= xx < seite and 0 <= yy < seite and (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r:
                        i = (yy * seite + xx) * 3 + kanal
                        if bild[i] == 0 or bild[i] == 5 or wert < 5 and wert > bild[i]:
                            bild[i] = wert


def png(datei, seite, rgb):
    roh = b''.join(b'\0' + bytes(rgb[z * seite * 3:(z + 1) * seite * 3]) for z in range(seite))
    def stueck(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(datei, 'wb').write(b'\x89PNG\r\n\x1a\n' + stueck(b'IHDR', struct.pack('>IIBBBBB', seite, seite, 8, 2, 0, 0, 0))
                            + stueck(b'IDAT', zlib.compress(roh, 9)) + stueck(b'IEND', b''))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ort', default='boni')
    ap.add_argument('--daten', required=True)
    ap.add_argument('--radius', type=float, default=1000)
    ap.add_argument('--lod2', required=True, help='Ordner der LoD2-Rohkacheln (stadtmodell.py --daten)')
    ap.add_argument('--ziel', default=os.path.join(WURZEL, 'assets', 'welt', 'stadt'))
    a = ap.parse_args()
    rahmen = json.load(open(os.path.join(WURZEL, 'locations', a.ort, 'geo', 'rahmen.json')))
    e0, n0 = rahmen['ursprung_utm32']
    seite = int(2 * a.radius)
    w, s, o, n = e0 - a.radius, n0 - a.radius, e0 + a.radius, n0 + a.radius
    os.makedirs(a.daten, exist_ok=True)
    bild = bytearray(seite * seite * 3)
    t = time.time()
    flaechen = nutzung(os.path.join(a.daten), (math.floor(w / 500) * 500, math.floor(s / 500) * 500, o, n))
    for k, ringe in sorted(flaechen, key=lambda f: f[0] in (1, 2)):  # roads last: they cut through the blocks
        if k:
            fuelle(bild, seite, ringe, k, w, n, 0)
    print(f'{len(flaechen)} Nutzungsflächen ({time.time() - t:.0f} s)', file=sys.stderr)
    for k, punkte in strassen(a.daten, (w, s, o, n)):
        linie(bild, seite, punkte, k, BREITE[k], w, n, 2)
    # the ground's height: the buildings' lowest points, smoothed onto a 25 m grid, then bilinear
    stadt = json.load(open(os.path.join(a.ziel, 'stadt.json')))
    basis = stadt['basis_hoehe']
    punkte = []
    lod2 = a.lod2
    for datei in sorted(os.listdir(lod2)):
        if datei.endswith('.gml'):
            for g in gebaeude_lesen(os.path.join(lod2, datei)):
                ps = [q for _, p in g['flaechen'] for q in p]
                if ps:
                    cx, cy = sum(q[0] for q in ps) / len(ps), sum(q[1] for q in ps) / len(ps)
                    if w - 200 < cx < o + 200 and s - 200 < cy < n + 200:
                        punkte.append((cx, cy, g['boden'] - basis))
    zelle, m = 25.0, int(seite / 25) + 2
    gitter = []
    for j in range(m):
        for i in range(m):
            x, y = w + i * zelle, n - j * zelle
            sw = sh = 0.0
            for px, py, h in punkte:
                d2 = (px - x) ** 2 + (py - y) ** 2
                if d2 < 160 ** 2:
                    g = 1.0 / (d2 + 400.0)
                    sw += g; sh += g * h
            gitter.append(sh / sw if sw else 0.0)
    for zeile in range(seite):
        fy = zeile / zelle; j = min(m - 2, int(fy)); ty = fy - j
        for sp in range(seite):
            fx = sp / zelle; i = min(m - 2, int(fx)); tx = fx - i
            h = (gitter[j * m + i] * (1 - tx) * (1 - ty) + gitter[j * m + i + 1] * tx * (1 - ty)
                 + gitter[(j + 1) * m + i] * (1 - tx) * ty + gitter[(j + 1) * m + i + 1] * tx * ty)
            bild[(zeile * seite + sp) * 3 + 1] = max(0, min(255, round((h + 12.8) * 10)))
    png(os.path.join(a.ziel, 'grund.png'), seite, bild)
    stadt['grund'] = {'datei': 'grund.png', 'seite_m': seite, 'west_sued': [w - e0, s - n0],
                      'quelle': 'Nutzung: ALKIS © GeoBasis-DE / LGLN, CC BY 4.0 · Straßen © OpenStreetMap-Mitwirkende, ODbL · Höhe geschätzt aus LoD2'}
    json.dump(stadt, open(os.path.join(a.ziel, 'stadt.json'), 'w'), indent=1)
    print(f'grund.png: {seite} × {seite} m, {os.path.getsize(os.path.join(a.ziel, "grund.png")) / 1e6:.1f} MB, {len(punkte)} Höhenpunkte')


if __name__ == '__main__':
    main()
