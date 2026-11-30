"""Alle Adressen von Hannover (30.11., für den frei wählbaren Wohnort): jede Gebäudeadresse innerhalb der Landeshauptstadt
aus ALKIS vereinfacht (GebaeudeBauwerk: `lagebeztxt` wie „Osterstraße 44, 46“ oder „Platz 1; Straße 3“, `funktion`,
Gemeindeschlüssel 03241001), mit der Mitte des größten Gebäudes je Adresse und ob dort gewohnt wird (die Funktion
nennt „Wohn…“). Ausgabe gruppiert nach Straße, Lage in ganzen Metern um den Platz (rahmen.json), gzip:
locations/boni/hannover/adressen.json.gz. Gelesen von src/rpg/hannover.js.

Aufruf:  python3 tools/ort/adressen.py --daten <Ordner für die Rohkacheln (nicht einchecken)> [--parallel 6]
Quelle und Lizenz: ALKIS vereinfacht © GeoBasis-DE / LGLN (Jahr des Bezugs), CC BY 4.0 (laut Capabilities des WFS:
AccessConstraints „Creative Commons Namensnennung – 4.0 International“, Fees NONE).
"""
import argparse, datetime, gzip, json, math, os, re, sys, time, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

WURZEL = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
WFS = 'https://opendata.lgln.niedersachsen.de/doorman/noauth/alkis_wfs_einfach'
GRENZE_WFS = ('https://opendata.lgln.niedersachsen.de/doorman/noauth/verwaltungsgrenzen_wfs?SERVICE=WFS&VERSION=2.0.0'
              '&REQUEST=GetFeature&TYPENAMES=ms:ni_gemeinden&SRSNAME=urn:ogc:def:crs:EPSG::25832'
              '&BBOX=535000,5788000,566000,5820000,urn:ogc:def:crs:EPSG::25832&COUNT=200')
GEMEINDE, SCHLUESSEL = 'Hannover, Landeshauptstadt', '03241001'
NS = {'a': 'http://repository.gdi-de.org/schemas/adv/produkt/alkis-vereinfacht/2.0', 'gml': 'http://www.opengis.net/gml/3.2'}
SEITE = 1000   # the service gives at most so many objects at once; a full page is split in four


def hole(url, ziel):
    if os.path.exists(ziel) and os.path.getsize(ziel) > 0:
        return open(ziel, 'rb').read()
    for versuch in range(5):
        try:
            roh = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'borstenboom-tools'}), timeout=120).read()
            open(ziel, 'wb').write(roh)
            return roh
        except Exception as e:  # a busy service: wait and again
            print(f'  {e} ({versuch + 1}/5)', file=sys.stderr); time.sleep(3 + 5 * versuch)
    raise SystemExit(f'nicht erreichbar: {url}')


def grenze(daten):
    """The city's boundary: the largest outer ring of GEMEINDE, as [(E, N)]."""
    wurzel = ET.fromstring(hole(GRENZE_WFS, os.path.join(daten, 'grenze_gemeinden.xml')))
    beste = []
    for el in wurzel.iter():
        if not el.tag.endswith('}ni_gemeinden') or next((c.text for c in el.iter() if c.tag.endswith('}gemeinde')), '') != GEMEINDE:
            continue
        for pl in el.iter('{%s}posList' % NS['gml']):
            z = [float(v) for v in pl.text.split()]
            ring = list(zip(z[0::2], z[1::2]))
            if len(ring) > len(beste):
                beste = ring
    return beste


def im_polygon(x, y, ring):
    d = False
    for i in range(len(ring)):
        (x1, y1), (x2, y2) = ring[i], ring[(i + 1) % len(ring)]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            d = not d
    return d


def kachel(daten, x, y, s):
    """The buildings of one square (a full page: its four quarters instead)."""
    url = (f'{WFS}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ave:GebaeudeBauwerk&COUNT={SEITE}'
           f'&SRSNAME=urn:ogc:def:crs:EPSG::25832&BBOX={x},{y},{x + s},{y + s},urn:ogc:def:crs:EPSG::25832')
    roh = hole(url, os.path.join(daten, f'geb_{x}_{y}_{s}.gml'))
    if f'numberReturned="{SEITE}"'.encode() in roh[:3000] and s > 60:
        h = s // 2
        return [g for dx in (0, h) for dy in (0, h) for g in kachel(daten, x + dx, y + dy, h)]
    aus = []
    for ft in ET.fromstring(roh).iter('{%s}GebaeudeBauwerk' % NS['a']):
        text = ft.findtext('a:lagebeztxt', namespaces=NS)
        if not text or ft.findtext('a:gmdschl', namespaces=NS) != SCHLUESSEL:
            continue
        pl = ft.find('.//gml:exterior//gml:posList', NS)
        if pl is None:
            continue
        z = [float(v) for v in pl.text.split()]
        ring = list(zip(z[0::2], z[1::2]))
        a = 0.5 * sum(ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1] for i in range(len(ring) - 1))
        cx, cy = sum(p[0] for p in ring[:-1]) / max(1, len(ring) - 1), sum(p[1] for p in ring[:-1]) / max(1, len(ring) - 1)
        aus.append({'oid': ft.findtext('a:oid', namespaces=NS), 'text': text, 'funktion': ft.findtext('a:funktion', namespaces=NS) or '', 'flaeche': abs(a), 'mitte': (cx, cy)})
    return aus


NUMMER = re.compile(r'^\d+[A-Za-z]?(?:\s*-\s*\d+[A-Za-z]?)?$')


def zerlege(text):
    """„Osterstraße 44, 46; Platz 3A“ → [('Osterstraße', '44'), ('Osterstraße', '46'), ('Platz', '3A')]."""
    aus = []
    for teil in text.split(';'):
        teil = teil.strip()
        m = re.match(r'^(.*?)\s+(\d.*)$', teil)
        if not m:
            continue
        strasse = m.group(1).strip()
        for n in m.group(2).split(','):
            n = n.strip().replace(' ', '')
            if NUMMER.match(n):
                aus.append((strasse, n))
    return aus


def hnr_schluessel(n):
    m = re.match(r'^(\d+)(.*)$', n)
    return (int(m.group(1)), m.group(2)) if m else (10 ** 6, n)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--daten', required=True)
    ap.add_argument('--parallel', type=int, default=6)
    ap.add_argument('--ziel', default=os.path.join(WURZEL, 'locations', 'boni', 'hannover', 'adressen.json.gz'))
    a = ap.parse_args()
    os.makedirs(a.daten, exist_ok=True)
    e0, n0 = json.load(open(os.path.join(WURZEL, 'locations', 'boni', 'geo', 'rahmen.json')))['ursprung_utm32']
    ring = grenze(a.daten)
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    S = 500
    w, s, o, n = int(min(xs) // S * S), int(min(ys) // S * S), int(max(xs)), int(max(ys))
    # the squares the boundary touches: a corner or the middle inside, or a boundary point in it
    rand = {(int(x // S * S), int(y // S * S)) for x, y in ring}
    kacheln = [(x, y) for x in range(w, o, S) for y in range(s, n, S)
               if (x, y) in rand or any(im_polygon(x + dx, y + dy, ring) for dx in (0, S / 2, S) for dy in (0, S / 2, S))]
    print(f'{len(kacheln)} Kacheln zu {S} m', file=sys.stderr)
    gebaeude, fertig = [], 0
    with ThreadPoolExecutor(a.parallel) as pool:
        for teil in pool.map(lambda k: kachel(a.daten, k[0], k[1], S), kacheln):
            gebaeude.extend(teil); fertig += 1
            if fertig % 50 == 0:
                print(f'  {fertig}/{len(kacheln)}: {len(gebaeude)} Gebäude mit Adresse', file=sys.stderr)
    # one building appears in each square it touches: once by its oid
    gebaeude = list({g['oid']: g for g in gebaeude}.values())
    adressen = {}
    for g in gebaeude:
        if not im_polygon(*g['mitte'], ring):
            continue
        wohn = 'Wohn' in g['funktion']
        for strasse, nr in zerlege(g['text']):
            k = (strasse, nr)
            alt = adressen.get(k)
            if alt is None or g['flaeche'] > alt['flaeche']:
                adressen[k] = {'mitte': g['mitte'], 'flaeche': g['flaeche'], 'wohn': wohn or (alt or {}).get('wohn', False)}
            elif wohn:
                alt['wohn'] = True
    strassen = {}
    for (strasse, nr), x in adressen.items():
        strassen.setdefault(strasse, []).append([nr, round(x['mitte'][0] - e0), round(x['mitte'][1] - n0), 1 if x['wohn'] else 0])
    for liste in strassen.values():
        liste.sort(key=lambda r: hnr_schluessel(r[0]))
    jahr = datetime.date.today().year
    daten = {
        'version': 1,
        'quelle': f'ALKIS vereinfacht © GeoBasis-DE / LGLN ({jahr}), CC BY 4.0',
        'hinweis': 'Alle Gebäudeadressen der Landeshauptstadt Hannover (tools/ort/adressen.py): je Straße [Hausnummer, Ost, Nord (ganze Meter um den Platz, rahmen.json), Wohnen 1/0]. Gelesen von src/rpg/hannover.js. Welche davon das eigene Zuhause ist, steht nur auf dem Gerät.',
        'anzahl': len(adressen), 'wohnen': sum(1 for x in adressen.values() if x['wohn']),
        'strassen': dict(sorted(strassen.items())),
    }
    roh = json.dumps(daten, ensure_ascii=False, separators=(',', ':')).encode()
    open(a.ziel, 'wb').write(gzip.compress(roh, 9, mtime=0))
    print(f'{len(adressen)} Adressen ({daten["wohnen"]} Wohnen) in {len(strassen)} Straßen; {len(roh) / 1e6:.1f} MB roh, '
          f'{os.path.getsize(a.ziel) / 1e6:.2f} MB gzip → {a.ziel}', file=sys.stderr)


if __name__ == '__main__':
    main()
