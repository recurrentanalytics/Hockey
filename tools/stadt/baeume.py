"""Die Bäume der weißen Stadt (docs/ARCHITEKTURWELT.md): jeder in OpenStreetMap kartierte Baum im Umkreis, dazu Bäume
in Parks, Grünflächen und Wald aus der ALKIS-Nutzung (gleichmäßig mit Zufall verteilt). Im Viertel selbst nicht: Dort
stehen die Pixel-Bäume. Ausgabe: assets/welt/stadt/baeume.bin.gz (Int16 Lage in 0,1 m, Uint8 Kronenradius in 0,1 m,
Uint8 Höhe in 0,25 m) und ein Eintrag in stadt.json.

Aufruf:  python3 tools/stadt/baeume.py --daten <Ordner der Rohdaten> [--radius 1500]
Quellen: Bäume © OpenStreetMap-Mitwirkende, ODbL · Flächen ALKIS © GeoBasis-DE / LGLN, CC BY 4.0
Diese Datei ist eine abgeleitete Datenbank aus OSM und steht darum unter ODbL (getrennt von den LGLN-Kacheln).
"""
import argparse, gzip, json, math, os, random, struct, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'ort'))
from stadtmodell import WURZEL, im_ring  # noqa: E402
from grund import nutzung, hole, OVERPASS  # noqa: E402
from utm import to_utm32, from_utm32  # noqa: E402

ABSTAND = {5: 16.0, 6: 7.5}   # Grün/Sport/Friedhof: locker; Wald: dicht (m zwischen den Bäumen)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ort', default='boni')
    ap.add_argument('--daten', required=True)
    ap.add_argument('--radius', type=float, default=1500)
    ap.add_argument('--ziel', default=os.path.join(WURZEL, 'assets', 'welt', 'stadt'))
    a = ap.parse_args()
    rahmen = json.load(open(os.path.join(WURZEL, 'locations', a.ort, 'geo', 'rahmen.json')))
    e0, n0 = rahmen['ursprung_utm32']
    vw, vs, ve, vn = rahmen['ausschnitt_utm32']
    w, s, o, n = e0 - a.radius, n0 - a.radius, e0 + a.radius, n0 + a.radius
    drin = lambda x, y: math.hypot(x - e0, y - n0) < a.radius
    im_viertel = lambda x, y: vw < x < ve and vs < y < vn  # (those as their own file: the quarter while it is still white)
    zufall = random.Random(61)
    baeume = []
    # the mapped trees
    (lon0, lat0), (lon1, lat1) = from_utm32(w, s), from_utm32(o, n)
    frage = f'[out:json][timeout:120][bbox:{lat0},{lon0},{lat1},{lon1}];node["natural"="tree"];out;'
    roh = None
    for url in OVERPASS:
        try:
            roh = hole(url, urllib.parse.urlencode({'data': frage}).encode(), ziel=os.path.join(a.daten, f'osm_baeume_{int(a.radius)}.json')); break
        except Exception as e:
            print('Overpass:', e, file=sys.stderr)
    kartiert = 0
    for el in json.loads(roh or b'{"elements":[]}').get('elements', []):
        x, y = to_utm32(el['lon'], el['lat'])
        if drin(x, y):
            t = el.get('tags', {})
            try: h = float(t.get('height', '0').split()[0])
            except ValueError: h = 0
            try: kr = float(t.get('diameter_crown', '0').split()[0]) / 2
            except ValueError: kr = 0
            h = h or zufall.uniform(9, 17); kr = kr or h * zufall.uniform(0.28, 0.38)
            baeume.append((x, y, kr, h)); kartiert += 1
    # parks, green and woods: a jittered grid inside the polygons
    flaechen = nutzung(a.daten, (math.floor(w / 500) * 500, math.floor(s / 500) * 500, o, n))
    for k, ringe in flaechen:
        if k not in ABSTAND or not ringe:
            continue
        d = ABSTAND[k]
        xs = [p[0] for p in ringe[0]]; ys = [p[1] for p in ringe[0]]
        for gx in range(int(min(xs) // d), int(max(xs) // d) + 1):
            for gy in range(int(min(ys) // d), int(max(ys) // d) + 1):
                x, y = (gx + zufall.random()) * d, (gy + zufall.random()) * d
                if k == 5 and zufall.random() < 0.45:
                    continue
                if not drin(x, y) or not im_ring(x, y, ringe[0]) or any(im_ring(x, y, r) for r in ringe[1:]):
                    continue
                h = zufall.uniform(12, 22) if k == 6 else zufall.uniform(8, 16)
                baeume.append((x, y, h * zufall.uniform(0.3, 0.4), h))
    # no two closer than their crowns allow (the mapped ones win: they come first)
    gitter, frei = {}, []
    for b in baeume:
        z = (int(b[0] // 6), int(b[1] // 6))
        if any(math.hypot(b[0] - c[0], b[1] - c[1]) < max(2.5, (b[2] + c[2]) * 0.55)
               for i in (-1, 0, 1) for j in (-1, 0, 1) for c in gitter.get((z[0] + i, z[1] + j), [])):
            continue
        gitter.setdefault(z, []).append(b); frei.append(b)
    def schreibe(liste_b, datei):
        pos = b''.join(struct.pack('<hh', round((x - e0) * 10), round((y - n0) * 10)) for x, y, _, _ in liste_b)
        groesse = bytes(v for _, _, kr, h in liste_b for v in (min(255, round(kr * 10)), min(255, round(h * 4))))
        kopf = [{'name': 'lage', 'typ': 'Int16Array', 'laenge': len(liste_b) * 2, 'versatz': 0},
                {'name': 'groesse', 'typ': 'Uint8Array', 'laenge': len(liste_b) * 2, 'versatz': (len(pos) + 7) // 8 * 8}]
        open(os.path.join(a.ziel, datei), 'wb').write(gzip.compress(pos + b'\0' * (kopf[1]['versatz'] - len(pos)) + groesse, 9, mtime=0))
        return kopf
    aussen = [b for b in frei if not im_viertel(b[0], b[1])]
    innen = [b for b in frei if im_viertel(b[0], b[1])]
    liste_datei = os.path.join(a.ziel, 'stadt.json')
    liste = json.load(open(liste_datei))
    liste['baeume'] = {'datei': 'baeume.bin.gz', 'anzahl': len(aussen), 'kartiert': kartiert, 'kopf': schreibe(aussen, 'baeume.bin.gz'),
                       'quelle': 'Bäume © OpenStreetMap-Mitwirkende (ODbL) und Flächen ALKIS © GeoBasis-DE / LGLN; Datei unter ODbL'}
    liste['viertel_baeume'] = {'datei': 'baeume_viertel.bin.gz', 'anzahl': len(innen), 'kopf': schreibe(innen, 'baeume_viertel.bin.gz')}
    json.dump(liste, open(liste_datei, 'w'), indent=1)
    frei = aussen
    print(f'{len(frei)} Bäume ({kartiert} kartiert), {os.path.getsize(os.path.join(a.ziel, "baeume.bin.gz")) / 1024:.0f} KB')


if __name__ == '__main__':
    main()
