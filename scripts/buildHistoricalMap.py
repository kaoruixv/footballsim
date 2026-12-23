"""Build non-overlapping European map editions. Run with Python 3 and Shapely >= 2.1."""
import json
import math
import re
import subprocess
from collections import defaultdict
from pathlib import Path

import shapely as geo
from shapely.affinity import translate
from shapely.geometry import MultiPoint, Point, Polygon, box, mapping, shape
from shapely.ops import orient

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'src/data/boundaries'
GRID = 0.0001


def polygons(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    return [p for part in getattr(g, 'geoms', ()) for p in polygons(part)]


def clean(g):
    return geo.set_precision(geo.union_all(polygons(geo.make_valid(g))), GRID)


def atlas_geometry(data):
    # TopoJSON joins the two shores of the date line. Unwrap each ring
    # before planar clipping, then wrap the pieces back to map longitudes.
    parts = []
    for poly in polygons(shape(data)):
        rings = []
        for ring in (poly.exterior, *poly.interiors):
            coords = []
            for x,y in ring.coords:
                if coords:
                    x += 360 * round((coords[-1][0] - x) / 360)
                coords.append((x,y))
            if rings:
                shift = 360 * round((rings[0][0][0] - coords[0][0]) / 360)
                coords = [(x+shift,y) for x,y in coords]
            rings.append(coords)
        poly = clean(Polygon(rings[0], rings[1:]))
        if poly.is_empty:
            continue
        for tile in range(math.floor((poly.bounds[0]+180)/360), math.floor((poly.bounds[2]+180)/360)+1):
            piece = poly.intersection(box(-180+360*tile,-90,180+360*tile,90))
            parts.extend(polygons(translate(piece,xoff=-360*tile)))
    return clean(geo.union_all(parts))


def source(name):
    return {k: clean(shape(v)) for k, v in json.loads((DATA / (name + '.json')).read_text()).items()}


# Decode exactly the same atlas as the renderer, including multipart territories.
atlas = json.loads(subprocess.check_output(['node', '-e', """
const topo=require('world-atlas/countries-50m.json');
console.log(JSON.stringify(require('topojson-client').feature(topo,topo.objects.countries)));
"""], cwd=ROOT))
component = (ROOT / 'src/components/WorldMapView.tsx').read_text()
ids = dict(re.findall(r"'(\d{3})': '([a-z_]+)'", component))
modern = {}
for f in atlas['features']:
    key = ids.get(f.get('id')) or ('kosovo' if f['properties']['name'] == 'Kosovo' else None)
    if key:
        g = atlas_geometry(f['geometry'])
        if key == 'france':
            g = g.intersection(box(-6, 41, 10, 52))
        modern[key] = g if key not in modern else clean(modern[key].union(g))

soviet = 'russia ukraine belarus moldova estonia latvia lithuania georgia armenia azerbaijan kazakhstan kyrgyzstan tajikistan turkmenistan uzbekistan'.split()
balkans = 'slovenia croatia bosnia serbia kosovo montenegro north_macedonia'.split()
area = set(soviet + balkans + 'finland poland germany austria hungary czechia slovakia romania bulgaria greece turkey albania italy france belgium'.split())
extra = source('periodLand')
geometry_bank = []
registry = {}
editions = {}

# The modern Russian exclave is wholly inside pre-1945 East Prussia. Reuse its
# atlas coast and islands where the historical snapshots fall short of the shore.
northern_east_prussia = modern['russia'].intersection(box(18, 53, 23, 56))
pre_versailles_pomerania = modern['poland'].intersection(box(14, 53.88, 19.85, 55.2))

# The Danube frontier west of Southern Dobruja survives in the atlas. Use one
# common frontier for both countries and divert it only between the 1913 and
# 1940 settlements. The land line follows the 1930 source with atlas endpoints.
danube_window = box(22.65, 43.2, 29.0, 44.43)
romania_danube = modern['romania'].intersection(danube_window)
bulgaria_danube = modern['bulgaria'].intersection(danube_window)
southern_dobruja = bulgaria_danube.intersection(Polygon([
    (26.54,44.35), (26.54,44.10), (26.72,43.99), (27.13,43.85),
    (27.37,43.61), (27.58,43.58), (27.72,43.48), (27.85,43.48),
    (28.035,43.392), (28.037,43.27), (28.6,43.27), (28.6,44.35),
]))


def danube_claims(year):
    if 1913 <= year < 1940:
        return [('romania', romania_danube.union(southern_dobruja)),
                ('bulgaria', bulgaria_danube.difference(southern_dobruja))]
    return [('romania', romania_danube), ('bulgaria', bulgaria_danube)]


def allocate_gap(p, owners, index, geoms, labels):
    # For a gap along several coasts/frontiers, extend each bordering owner
    # locally. Assigning the entire connected strip to one owner creates spikes.
    sites = {}
    for i in index.query(p, predicate='intersects'):
        contact = p.boundary.intersection(geoms[i].boundary)
        for line in geo.get_parts(contact):
            if line.length <= GRID or line.geom_type != 'LineString':
                continue
            count = max(1, round(line.length / 0.15))
            for j in range(count):
                xy = line.interpolate((j + 0.5) / count, normalized=True).coords[0]
                sites[xy] = labels[i]
    if len(set(sites.values())) <= 1:
        owner = next(iter(sites.values()), None)
        if owner is None:
            owner = labels[index.nearest(p.representative_point())]
        owners[owner].append(p)
        return
    cells = geo.voronoi_polygons(MultiPoint(list(sites)), extend_to=p.envelope, ordered=True)
    for owner, cell in zip(sites.values(), cells.geoms):
        owners[owner].extend(polygons(cell.intersection(p)))


def edition(name, members, claims, fallback):
    domain = geo.union_all([modern[k] for k in sorted(members)])
    owned = {}
    remaining = domain
    # Later claims take precedence, e.g. Danzig and the Saar inside a base country.
    for k, g in reversed(claims):
        portion = clean(g.intersection(remaining))
        if not portion.is_empty:
            owned[k] = clean(owned.get(k, Polygon()).union(portion))
            remaining = clean(remaining.difference(portion))

    fragments = defaultdict(list)
    geoms = list(owned.values())
    labels = list(owned)
    index = geo.STRtree(geoms)
    for p in polygons(remaining):
        if not any(p.touches(g) for g in geoms):
            # Detached islands keep the period identity of their atlas country.
            pt = p.representative_point()
            country = next((k for k in sorted(members) if modern[k].covers(pt)), None)
            if country is not None:
                fragments[fallback.get(country, country)].append(p)
                continue
        allocate_gap(p, fragments, index, geoms, labels)
    regions = {k: clean(geo.union_all([owned.get(k, Polygon()), *fragments[k]]))
               for k in sorted(set(owned) | set(fragments))}
    # Thin detached strips sharing a substantial edge with another country
    # come from disagreements between snapshots. Islands have no such edge.
    for k, region in list(regions.items()):
        for piece in polygons(region):
            if piece.area > 0.15 or piece.area / piece.length > 0.025 or piece.equals(region):
                continue
            contacts = [(piece.boundary.intersection(g.boundary).length, other)
                        for other, g in regions.items() if other != k and piece.intersects(g)]
            if contacts:
                length, neighbor = max(contacts)
                if length >= piece.length * 0.45:
                    regions[k] = clean(regions[k].difference(piece))
                    regions[neighbor] = clean(regions[neighbor].union(piece))
    # Node all final edges together. Polygonizing once prevents independent
    # rounding during boolean operations from leaving microscopic gaps.
    domain = geo.set_precision(domain, 0)
    keys = list(regions)
    regions_float = [geo.set_precision(regions[k], 0) for k in keys]
    tree = geo.STRtree(regions_float)
    edges = geo.union_all([domain.boundary, *(r.boundary for r in regions_float)])
    faces = defaultdict(list)
    geo.prepare(domain)
    for face in geo.get_parts(geo.polygonize(geo.get_parts(edges))):
        sample = face.representative_point()
        if domain.covers(sample):
            candidates = tree.query(sample, predicate='intersects')
            owner = min(candidates) if len(candidates) else tree.nearest(sample)
            faces[keys[owner]].append(face)
    regions = {k: geo.union_all(pieces).intersection(domain) for k,pieces in faces.items()}
    # Very thin faces can have a representative point on a coastline vertex.
    # Reconcile those residuals against the exact land mask after classification.
    for p in polygons(domain.difference(geo.union_all(list(regions.values())))):
        owner = keys[tree.nearest(p.representative_point())]
        regions[owner] = regions[owner].union(p)
    coverage = geo.union_all(list(regions.values()))
    gap = domain.symmetric_difference(coverage).area
    overlap = abs(sum(g.area for g in regions.values()) - coverage.area)
    assert max(gap, overlap) < 1e-8, (name, gap, overlap)
    refs = {}
    for k, g in regions.items():
        # Clockwise exteriors are required by d3-geo.
        coords = [mapping(orient(p, sign=-1))['coordinates'] for p in polygons(g)]
        string = json.dumps(coords, separators=(',', ':'))
        if string not in registry:
            registry[string] = len(geometry_bank)
            geometry_bank.append(coords)
        refs[k] = registry[string]
    editions[name] = {'replace': sorted(members), 'regions': refs}
    print(name, 'unassigned / overlapping square degrees:', gap, overlap, flush=True)
    return regions


# Close the lower Dniester against the coast and Prut-side atlas footprints.
# Only the modern Moldovan and Ukrainian land inside this window is reassigned.
river = json.loads((DATA / 'lowerDniester.json').read_text())
west_bank = Polygon([*river, (30.8,45.5), (30.8,44.9), (26.5,44.9)])
eastern_land = modern['moldova'].union(modern['ukraine'])
bessarabia = west_bank.intersection(eastern_land)
# The western end of the river line meets historic Bukovina.
bessarabia = bessarabia.difference(source('1914')['austria'])


def prewar(year):
    b = source('balkans1900' if year < 1913 else 'balkans1914')
    base = source('1914')
    base.update(b)
    if year >= 1913:
        # Bucharest and Constantinople settlements.
        # Eastern Thrace reverted to the Ottomans. Before the 1915 convention
        # they also retained the railway corridor west of the Maritsa.
        base['turkey'] = base['turkey'].union(modern['turkey'].intersection(box(25, 40, 30, 42.2)))
        if year < 1915:
            corridor = Polygon([(26.27,41.73),(26.38,41.92),(26.65,41.85),(26.74,41.30),
                                (26.34,41.27),(26.30,41.42),(26.43,41.60),(26.27,41.73)])
            base['turkey'] = base['turkey'].union(corridor)
        strumica = Polygon([(22.40,41.28),(22.46,41.53),(22.63,41.61),(22.88,41.61),
                            (23.04,41.45),(22.96,41.28),(22.72,41.31),(22.55,41.34)])
        base['bulgaria'] = base['bulgaria'].union(strumica)
        base['serbia'] = base['serbia'].difference(strumica)
    # Keep the surveyed Hungarian crown frontier. The lower-resolution Balkan
    # layer crosses it in the Carpathians and crosses the Prut into Bessarabia.
    base['romania'] = base['romania'].difference(eastern_land).difference(base['hungary']).difference(base['austria'])
    claims = list(base.items())
    claims.extend([('rus_emp', bessarabia), ('hungary', base['hungary']), ('austria', base['austria'])])
    for key in ['romania','turkey']:
        claims.append((key, base[key]))
    claims.append(('greece' if year >= 1913 else 'crete', modern['greece'].intersection(box(23.45,34.75,26.36,35.76))))
    claims.extend(danube_claims(year))
    claims.extend([('germany', modern['germany']), ('germany', pre_versailles_pomerania),
                   ('germany', northern_east_prussia)])
    fallback = ({'albania': 'turkey'} if year < 1913 else {}) | dict.fromkeys(soviet,'rus_emp') | dict.fromkeys(balkans,'austria') | {'slovakia':'hungary','czechia':'austria','poland':'rus_emp'}
    regions = edition(str(year), area, claims, fallback)
    if year >= 1913:
        for k, xy in [('romania',(27.83,43.57)),('turkey',(26.55,41.68)),('bulgaria',(22.64,41.44)),
                      ('bulgaria',(25.87,40.87)),('bulgaria',(26.2,41.77)),('greece',(24.4,40.95)),('serbia',(21.43,42.0))]:
            assert regions[k].covers(Point(*xy)), (year,k,xy)

for year in (1904,1913,1915):
    prewar(year)

for year in (1918,1919,1920,1922,1923,1935,1938,1940):
    historical = source('1920' if year < 1923 else '1930')
    danzig = source('1930')['danzig']
    historical.pop('danzig',None)
    fallback = dict.fromkeys(balkans,'yugoslavia') | {'czechia':'czechoslovakia','slovakia':'czechoslovakia'}
    if year >= 1923:
        fallback.update(dict.fromkeys(soviet,'ussr'))
        fallback.update({k:k for k in ('estonia','latvia','lithuania')})
    # Supply complete base countries only for places absent from the snapshot.
    # Historical claims are then cut out of them in the same partition.
    base = [(fallback.get(k,k),modern[k]) for k in sorted(area)
            if fallback.get(k,k) not in historical]
    claims = base + list(historical.items()) + [('italy',extra['italy'])]
    # The 1920 source cuts East Prussia at today's Kaliningrad frontier.
    # Restore the interwar province after the Versailles settlement and keep
    # the pre-settlement German eastern frontier in the 1918 edition.
    interwar = source('1930')
    if year < 1920:
        claims.append(('germany', source('1914')['germany'].intersection(
            geo.union_all([modern[k] for k in ('poland','lithuania','russia')]))))
        claims.append(('germany', pre_versailles_pomerania))
    else:
        prussia = next(part for part in polygons(interwar['germany']) if part.covers(Point(20.51,54.71)))
        claims.append(('germany', prussia))
    claims.append(('finland', source('1914' if year < 1920 else '1930')['finland']))
    if 1920 <= year < 1923:
        memel = source('1914')['germany'].intersection(modern['lithuania'])
        claims.append(('memel_territory', memel))
    if 1919 <= year < 1923:
        vilnius_region = source('1920')['lithuania'].intersection(interwar['poland'])
        claims.append(('central_lithuania' if 1920 <= year < 1922 else 'poland', vilnius_region))
    claims.append(('romania', bessarabia))
    # Remove modern Moldova's left bank and constrain the historical Romanian
    # claim to the river, including around Tiraspol and the Dniester estuary.
    left_bank = modern['moldova'].union(historical['romania'].intersection(eastern_land)).difference(west_bank)
    left_bank = left_bank.intersection(box(27,44.9,31,48.6))
    claims.append(('ukraine' if year < 1923 else 'ussr', left_bank))
    claims.extend(danube_claims(year))
    claims.extend([('germany', modern['germany']), ('germany', northern_east_prussia)])
    if year >= 1920:
        claims.extend([('danzig',danzig),('saar_territory' if year<1935 else 'germany',extra['saar'])])
    if year >= 1938:
        claims = [('germany' if k == 'austria' else k, g) for k, g in claims]
        fallback['austria'] = 'germany'
    edition(str(year),area,claims,fallback)

for year in (1947,1949,1957):
    members = {'germany','france'}
    german_regions = [('germany', modern['germany'])] if year < 1949 else list(source('1960').items())
    claims = [*german_regions, ('france', modern['france'])]
    if year<1957:
        claims.append(('saarland',extra['saar']))
    edition(str(year),members,claims,{'germany':'west_germany'} if year>=1949 else {})

# Apply the same coastline contract to the other historical overlays.
homes = source('britain')
for name, excluded in [('homeUnited', {'ireland', 'n_ireland'}), ('homeSplit', {'ireland_united'})]:
    edition(name, {'england','ireland'}, [(k,g) for k,g in homes.items() if k not in excluded],
            {'ireland':'ireland_united'} if name=='homeUnited' else {})
asia = source('asia')
edition('vietnam', {'vietnam'}, [(k,asia[k]) for k in ('north_vietnam','south_vietnam')], {'vietnam':'south_vietnam'})
mandate_neighbors = {'israel','palestine','lebanon','syria','jordan'}
edition('mandate', mandate_neighbors,
        [(k,modern[k]) for k in sorted(mandate_neighbors - {'israel','palestine'})] +
        [('mandatory_palestine',asia['mandatory_palestine'])],
        {'israel':'mandatory_palestine','palestine':'mandatory_palestine'})

(DATA/'historicalPartitions.json').write_text(json.dumps({'editions':editions,'coordinates':geometry_bank},separators=(',',':'))+'\n')
