"""Generate the small pinned runtime geography-v2 index from reviewed evidence."""
import json, sqlite3, pathlib, sys

root=pathlib.Path(__file__).resolve().parents[2]
def read(path):return json.loads((root/path).read_text())
with sqlite3.connect((root/'research/db150/FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True) as db:
    associations=dict(db.execute('select id,association from club'))
serbia=read('research/geography/serbia-territories.json')['clubs']
territories={}
for i,r in serbia.items():
    assert associations[i]=='SRB' and r['territorySource'].startswith('https://')
    assert r['competition']=='SRB.3.srpska-liga-'+r['territory']
    territories[i]=r['competition']
points={}
east_file=root/'research/geography/east-travel.json'
if east_file.exists():
    for i,r in read('research/geography/east-travel.json')['clubs'].items():
        assert associations[i]==r['association'] and r['association'] in ('UKR','TUR')
        if r.get('point'):
            lat,lon=r['point']
            assert 35<=lat<=55 and 20<=lon<=48 and r.get('coordinateSource'),(i,r)
            points[i]=[lat,lon]
# Verified fixed-group prior affiliations by anchor; never backdate
# future observations or assume an upper club's unknown federation.
fixed={}
prefixes=['BIH.2.','BIH.3.fbih-','BUL.3.','SVK.3.','SVN.3.']
for start,anchor in read('research/geography/uefa-regional-affiliations.json')['anchors'].items():
    rows={}
    for code,group in anchor['groups'].items():
        if not any(code.startswith(prefix) for prefix in prefixes):continue
        for i in group['datedIds']:
            assert associations[i]==code[:3]
            key='BIH.3.fbih' if code.startswith('BIH.3.fbih-') else '.'.join(code.split('.')[:2])
            assert i not in rows.setdefault(key,{}) or rows[key][i]==code
            rows[key][i]=code
    fixed[start]={key:dict(sorted(ids.items())) for key,ids in sorted(rows.items())}
out={'points':dict(sorted(points.items())),'serbiaRegions':dict(sorted(territories.items())),'fixedRegions':fixed}
path=root/'src/engine/club/eastGeographyData.json'
data=json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n'
if sys.argv[1:]==['--check']:assert path.read_text()==data,'Geography data stale'
else:path.write_text(data)
print(f'{len(points)} travel anchors; {len(territories)} Serbian federation territories')
