"""Audit UEFA runtime profile location coverage; never infer a territory from a venue."""
import json, sqlite3, pathlib, collections, sys

root=pathlib.Path(__file__).resolve().parents[2]
def read(path): return json.loads((root/path).read_text())
with sqlite3.connect((root/'research/db150/FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True) as db:
    uefa={r[0] for r in db.execute("select host from association where region like 'UEFA%'")}
profiles={}
for path in sorted((root/'club-data/profiles/records').glob('*.json')):
    profiles.update(json.loads(path.read_text()))
venues=read('club-data/profiles/verified-grounds.json')['venues']
areas=read('src/engine/club/areaByClub.json')
eastern=read('src/engine/club/eastGeographyData.json')
fixed={i for anchor in eastern['fixedRegions'].values() for group in anchor.values() for i in group}
def counts(rows):
    out=collections.Counter()
    for c in rows:
        i=c['id']
        grounds=c.get('providerGrounds',[])+c.get('regionalGrounds',[])+[venues[x['venue']] for x in c.get('grounds',[])]
        local=bool(c.get('city') or c.get('locationObservations'))
        listed=any(g.get('city') or g.get('listedLocation') or g.get('coordinates') for g in grounds)
        out['clubs']+=1
        out['clubLocality']+=local
        out['groundLocationReference']+=listed
        out['anyLocationEvidence']+=local or listed
        out['allocationAreaOrPoint']+=i in areas or i in eastern['points'] or i in eastern['serbiaRegions'] or i in fixed
        out['missingLocationEvidence']+=not(local or listed)
    return dict(out)
rows=[c for c in profiles.values() if c['association'] in uefa]
report={'scope':'UEFA runtime profiles; ground references do not establish federation affiliation',
        'totals':counts(rows),'associations':{a:counts([c for c in rows if c['association']==a]) for a in sorted(uefa)}}
path=root/'research/geography/uefa-coverage.json'
data=json.dumps(report,indent=2)+'\n'
if sys.argv[1:]==['--check']:assert path.read_text()==data
else:path.write_text(data)
print(json.dumps(report['totals']))
