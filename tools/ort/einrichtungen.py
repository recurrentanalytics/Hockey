"""Schulen, Kitas, Krippen und Haltestellen in Hannover (30.11., für Kapitel 1 „Der Alltag“): jede Einrichtung, in die ein
Kind gehen kann, innerhalb der Landeshauptstadt (Grenze wie tools/ort/adressen.py), aus OpenStreetMap: amenity=school,
kindergarten, childcare; dazu die Halte der Stadtbahn (railway=tram_stop, station) und der Busse (highway=bus_stop),
zusammengefasst je Name. Eingeteilt nach Alter: krippe (0–3), kita (3–6), hort (6–12), grundschule (6–10),
weiterfuehrend (10–19), foerderschule (6–19), sonstige (nicht für Kinder: Kochschule, Kolleg …). Lage in ganzen Metern um
den Platz (rahmen.json, [Ost, Nord]) und UTM 32. Ausgabe: locations/boni/hannover/einrichtungen.json, gelesen von
src/rpg/hannover.js.

Aufruf:  python3 tools/ort/einrichtungen.py --daten <Ordner für Rohdaten (nicht einchecken)>
Quelle: © OpenStreetMap-Mitwirkende, ODbL (Overpass API). Welche Schule ein Kind besucht, steht nur auf dem Gerät.
"""
import argparse, json, math, os, re, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from utm import to_utm32  # noqa: E402
from adressen import grenze, im_polygon, WURZEL  # noqa: E402

OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
FRAGE = ('[out:json][timeout:180];area["boundary"="administrative"]["name"="Hannover"]["admin_level"="8"]->.h;'
         '(nwr["amenity"~"^(school|kindergarten|childcare)$"](area.h);nwr["railway"="tram_stop"](area.h);'
         'nwr["highway"="bus_stop"](area.h);nwr["railway"="station"](area.h););out center tags;')
ALTER = {'krippe': [0, 3], 'kita': [3, 6], 'hort': [6, 12], 'grundschule': [6, 10], 'weiterfuehrend': [10, 19], 'foerderschule': [6, 19], 'sonstige': [18, 99]}


def hole(daten):
    ziel = os.path.join(daten, 'osm_einrichtungen.json')
    if os.path.exists(ziel) and os.path.getsize(ziel) > 1000:
        return json.load(open(ziel))
    for runde in range(3):
        for url in OVERPASS:
            try:
                roh = urllib.request.urlopen(urllib.request.Request(url, data=urllib.parse.urlencode({'data': FRAGE}).encode(), headers={'User-Agent': 'borstenboom-tools'}), timeout=240).read()
                d = json.loads(roh)
                open(ziel, 'wb').write(roh)
                return d
            except Exception as e:
                print(f'Overpass {url}: {e}', file=sys.stderr)
        time.sleep(30)
    raise SystemExit('Overpass nicht erreichbar')


def jahre(t):
    """An OSM age („3“, „18 months“, „8 weeks“) in years, or None."""
    if not t:
        return None
    m = re.match(r'^\s*(\d+(?:[.,]\d+)?)\s*(months?|weeks?|years?)?', t)
    if not m:
        return None
    v = float(m.group(1).replace(',', '.'))
    return v / 12 if (m.group(2) or '').startswith('month') else v / 52 if (m.group(2) or '').startswith('week') else v


def einteilen(tags):
    """[arten], [min, max] of a facility from its tags (and its name where tags are missing)."""
    name, amen = tags.get('name', ''), tags.get('amenity')
    if amen in ('kindergarten', 'childcare'):
        lo, hi = jahre(tags.get('min_age')), jahre(tags.get('max_age'))
        if lo is None and hi is None:
            if re.search(r'krippe|krabbel', name, re.I):
                lo, hi = 0, 3
            elif re.search(r'\bhort\b|schülertreff|schulkind', name, re.I):
                lo, hi = 6, 12
            else:
                lo, hi = 1, 6  # (most of Hannover's Kinderläden and Kitas take the little ones too)
        lo = 0 if lo is None else lo
        hi = 6 if hi is None else hi
        arten = [a for a, (a0, a1) in (('krippe', (0, 3)), ('kita', (3, 6)), ('hort', (6, 12))) if lo < a1 and hi > a0]
        return arten or ['kita'], [math.floor(lo), math.ceil(hi)]
    art = f"{tags.get('school:de', '')};{tags.get('school', '')};{name}"
    if re.search(r'kolleg|abendgymnas|abendschul|volkshoch', art, re.I) or (re.search(r'koch|fahr|tanz|musik|sprach|berufs', art, re.I) and not re.search(r'grund|gymnas|realschul|hauptschul|oberschul|igs|kgs|gesamt', art, re.I)):  # (for grown-ups)
        return ['sonstige'], ALTER['sonstige']
    arten = []
    if re.search(r'förder|foerder|sehbehind|hörgeschäd|körperbehind|stötzner|lernhilfe', art, re.I):
        arten.append('foerderschule')
    if re.search(r'grundschul|primar', art, re.I):
        arten.append('grundschule')
    if re.search(r'gymnas|realschul|hauptschul|oberschul|igs|kgs|gesamtschul|sekundar', art, re.I):
        arten.append('weiterfuehrend')
    if not arten:
        arten = ['grundschule', 'weiterfuehrend'] if re.search(r'montessori|waldorf|international|freie', art, re.I) else ['grundschule']
    lo = min(ALTER[a][0] for a in arten); hi = max(ALTER[a][1] for a in arten)
    return arten, [lo, hi]


def adresse(t):
    s, n = t.get('addr:street'), t.get('addr:housenumber')
    return f'{s} {n}' if s and n else s or None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--daten', required=True)
    ap.add_argument('--ziel', default=os.path.join(WURZEL, 'locations', 'boni', 'hannover', 'einrichtungen.json'))
    a = ap.parse_args()
    os.makedirs(a.daten, exist_ok=True)
    e0, n0 = json.load(open(os.path.join(WURZEL, 'locations', 'boni', 'geo', 'rahmen.json')))['ursprung_utm32']
    ring = grenze(a.daten)
    d = hole(a.daten)
    einrichtungen, halte = [], {}
    for el in d['elements']:
        t = el.get('tags', {})
        lat, lon = (el['lat'], el['lon']) if 'lat' in el else (el.get('center', {}).get('lat'), el.get('center', {}).get('lon'))
        if lat is None:
            continue
        x, y = to_utm32(lon, lat)
        if not im_polygon(x, y, ring):
            continue
        ort = [round(x - e0), round(y - n0)]
        if t.get('amenity') in ('school', 'kindergarten', 'childcare'):
            arten, alter = einteilen(t)
            einrichtungen.append({'id': f"{el['type'][0]}{el['id']}", 'name': t.get('name') or ('Kita' if t['amenity'] != 'school' else 'Schule'),
                                  'arten': arten, 'alter': alter, **({'adresse': adresse(t)} if adresse(t) else {}), 'ort': ort, 'utm': [round(x, 1), round(y, 1)]})
        else:
            art = 'bus' if t.get('highway') == 'bus_stop' else 'bahn'
            name = t.get('name')
            if not name:
                continue
            # the platforms of one stop (each direction, each line) as one: by name and kind, near each other
            k = (name, art)
            liste = halte.setdefault(k, [])
            for h in liste:
                if math.hypot(h['summe'][0] / h['n'] - ort[0], h['summe'][1] / h['n'] - ort[1]) < 400:
                    h['summe'][0] += ort[0]; h['summe'][1] += ort[1]; h['n'] += 1
                    break
            else:
                liste.append({'summe': list(ort), 'n': 1})
    halt_liste = [{'name': name, 'art': art, 'ort': [round(h['summe'][0] / h['n']), round(h['summe'][1] / h['n'])]} for (name, art), l in sorted(halte.items()) for h in l]
    einrichtungen.sort(key=lambda e: (e['arten'][0], e['name']))
    zahl = {art: sum(1 for e in einrichtungen if art in e['arten']) for art in ALTER}
    aus = {
        'version': 1,
        'quelle': '© OpenStreetMap-Mitwirkende, ODbL (Overpass API, Stand ' + d.get('osm3s', {}).get('timestamp_osm_base', '?')[:10] + ')',
        'hinweis': 'Schulen, Kitas, Krippen und Horte der Landeshauptstadt Hannover und die Halte von Stadtbahn und Bus (tools/ort/einrichtungen.py). arten nach Alter (alter: [von, bis] Jahre); ort in ganzen Metern um den Platz [Ost, Nord]. Welche Einrichtung ein Kind besucht, steht nur auf dem Gerät.',
        'alter': ALTER, 'anzahl': zahl,
        'einrichtungen': einrichtungen, 'halte': halt_liste,
    }
    json.dump(aus, open(a.ziel, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    open(a.ziel, 'a').write('\n')
    print(f'{len(einrichtungen)} Einrichtungen {zahl}; {len(halt_liste)} Halte '
          f'({sum(1 for h in halt_liste if h["art"] == "bahn")} Stadtbahn); {os.path.getsize(a.ziel) / 1e3:.0f} KB → {a.ziel}', file=sys.stderr)


if __name__ == '__main__':
    main()
