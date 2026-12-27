"""Read-only audit of the eight private staging directories. Run from repo root."""
import csv, hashlib, json, pathlib
from collections import Counter
root = pathlib.Path(__file__).resolve().parents[2]
inputs = {}
def read(stream, path):
    data = (root.parent / ('expansion-'+stream) / 'research' / path).read_bytes()
    entry = inputs.setdefault(stream, {'files': {}})
    entry['files'][path] = hashlib.sha256(data).hexdigest()
    if path.endswith('.tsv'):
        return list(csv.DictReader(data.decode().splitlines(), delimiter='\t'))
    if path.endswith('.jsonl'):
        return [json.loads(line) for line in data.splitlines()]
    return json.loads(data)

def count(stream, rows, field, key):
    inputs[stream].update(rows=len(rows), **{key:sum(bool(field(r)) for r in rows)})

west = read('uefa-west','west/west.json')
areas = json.loads((root/'src/engine/club/areaByClub.json').read_text())
assert set(areas) <= set(west['clubs'])
registry = json.loads((root/'research/geography/federations.json').read_text())
members = json.loads((root/'src/engine/club/oberligaMembers.json').read_text())
assert all(len(groups)==len(registry['pools']) for groups in members)
for club, pool in registry['2026-07-01']['priorPool'].items():
    assert int(areas[club]) == pool
    assert west['clubs'][club]['placements']['2026-07-01'] == 'GER.4.west'
count('uefa-west',west['memberships'],lambda r:r.get('venueReference'),'directVenueRows')
inputs['uefa-west']['matchedAreaIDs'] = len(areas)
count('uefa-east',read('uefa-east','uefa-east/members.jsonl'),lambda r:r['stadiumEvidence'],'stadiumEvidenceRows')
east = read('afc-east','afc-east/editions.jsonl')
count('afc-east',[team for e in east for team in e['teams']],lambda r:isinstance(r,list) and len(r)>2 and r[2],'listedVenueRows')
count('afc-west',read('afc-west','afc-west/regional.json')['grounds'],lambda r:r.get('capacity'),'capacityRows')
count('caf',read('caf','caf/profiles.json')['venues'],lambda r:len(r)>4 and r[4],'capacityRows')
count('concacaf',read('concacaf','concacaf/memberships.jsonl'),lambda r:r[7],'listedVenueRows')
count('conmebol',read('conmebol','conmebol/field.tsv'),lambda r:r['venue'],'listedVenueRows')
count('ofc',read('ofc','global-clubs/ofc/context.json')['grounds'],lambda r:r.get('location'),'locationRows')

clubs = {}
for path in sorted((root/'club-data/profiles/records').glob('*.json')):
    clubs.update(json.loads(path.read_text()))
venues = json.loads((root/'club-data/profiles/verified-grounds.json').read_text())
assert all(g['venue'] in venues['venues'] for c in clubs.values() for g in c.get('grounds',[]))
usage = Counter(g['venue'] for c in clubs.values() for g in c.get('grounds',[]) if g['kind']=='shared')
coverage = json.loads((root/'club-data/profiles/coverage.json').read_text())
report = {'profiles':{k:coverage[k] for k in ['clubs','city','anyStadiumEvidence','anyCapacity','coordinateClubs']},
          'sharedClubLinks':usage,'areaEstimates':dict(Counter(clubs[i]['association'] for i in areas)),
          'regionalInputs':inputs}
print(json.dumps(report,indent=2,sort_keys=True))
