"""Check the exported records independently, using a disposable relational import."""
from pathlib import Path
import hashlib
import json
import sqlite3

here = Path(__file__).resolve().parent
root = here.parents[1]
payload = (here / 'west.json').read_bytes()
m = json.loads((here / 'manifest.json').read_text())
assert hashlib.sha256(payload).hexdigest() == m['importSha256']
data = json.loads(payload)
db = sqlite3.connect(':memory:')
db.executescript("""
PRAGMA foreign_keys=ON;
CREATE TABLE club(id TEXT PRIMARY KEY, family TEXT NOT NULL);
CREATE TABLE division(snapshot TEXT, code TEXT, PRIMARY KEY(snapshot,code));
CREATE TABLE membership(snapshot TEXT, code TEXT, id TEXT REFERENCES club,
  continuity TEXT REFERENCES club, PRIMARY KEY(snapshot,id), UNIQUE(snapshot,continuity),
  FOREIGN KEY(snapshot,code) REFERENCES division);
""")
for i, c in data['clubs'].items():
    db.execute('INSERT INTO club VALUES (?,?)', (i, c['family']['status']))
    f = c['family']
    for parent in f.get('possibleParents', []) + ([f['parent']] if f.get('parent') else []):
        assert parent != i and parent in data['clubs']
    if 'crestReference' in c:
        assert (root / c['crestReference']).is_file()
    for date, rating in c.get('ratingEvidence', {}).items():
        assert rating['eloDate'] <= date
for g, spec in data['groups'].items():
    db.execute('INSERT INTO division VALUES (?,?)', g.split('/'))
    assert spec['policy'] in data['policies']
for r in data['memberships']:
    date, div = r['group'].split('/')
    i = r['id']
    c = data['clubs'][i]
    assert c['country'] == div[:3] and c['placements'][date] == div
    key = c['continuityId']
    db.execute('INSERT INTO membership VALUES (?,?,?,?)', (date, div, i, key))
    assert data['returnIndex'][key][date] == {'id': i, 'division': div}
    if data['groups'][r['group']]['role'] == 'feeder':
        assert all(r['eligibility'][k] is None for k in ('promotion','licence','cup'))
    if 'retrospectiveExit' in r:
        assert r['retrospectiveExit']['date'] > date
assert db.execute('PRAGMA integrity_check').fetchone() == ('ok',)
assert not db.execute('PRAGMA foreign_key_check').fetchall()
assert len(data['memberships']) == m['memberships']
for date, country in m['coverage'].items():
    for path in (root/'club-data/c0-18'/date/'core').glob('*.json'):
        if path.stem[:3] not in country or not path.stem[4].isdigit():
            continue
        got = db.execute('SELECT id FROM membership WHERE snapshot=? AND code=?', (date,path.stem))
        assert {row[0] for row in got} == set(json.loads(path.read_text())['clubs']), path
for row in m['excluded']:
    assert not any(r['label']==row['name'] and r['group']==row['group'] for r in data['memberships'])
# A relegated team keeps its history through a later feeder readmission.
for name in ['Altona 93', 'SV Schaffhausen']:
    rows = [r for r in data['memberships'] if r['label']==name]
    assert len(rows)==2 and len({data['clubs'][r['id']]['continuityId'] for r in rows})==1
    assert len({data['groups'][r['group']]['tier'] for r in rows})==2
assert not any(k in data for k in ('fixtures','results','players'))
print('PASS relational import, original packs, dates, eligibility holds, crests, return index')

# Check the review inventory independently of the active reserve classifier.
def read_file(name):
    return json.loads((here / name).read_text())

clubs = data['clubs']
initial = read_file('initial-review.json')
reviewed = read_file('reviewed.json')
assert len(initial) == len(set(initial)) == 166 and set(initial) <= reviewed.keys()
for i, r in reviewed.items():
    if i not in clubs:
        assert r == m['initialReview']['outsideScope'][i] and r['excluded']
        assert r['parent'] in clubs
        continue
    c = clubs[i]
    f = c['family']
    assert f['status'] == 'matched' and all(f[k] == v for k, v in r.items())
    if r['kind'] == 'independent':
        assert r['parent'] is None
        continue
    p = clubs[r['parent']]
    assert p['name'] == r['parentLabel'] and c['country'] == p['country']
    for date in c['placements']:
        parent = f['parentByDate'][date]
        assert clubs[parent]['continuityId'] == r['parent'] != c['continuityId']
        assert date in clubs[parent]['placements']
assert all(c['family']['status'] != 'review' for c in clubs.values())

dates = ['2026-01-01', '2026-07-01']
sizes = dict(ENG=16,GER=35,FRA=24,ESP=34,ITA=28,POR=20,NED=8,BEL=4,SUI=5,AUT=9)
for date in dates:
    for code, count in sizes.items():
        groups = [g for g,v in data['groups'].items()
                  if g.startswith(date+'/'+code+'.') and v['role']=='feeder']
        assert len(groups) == count, (date,code,len(groups))
        assert data['policies'][code]['licensing']['references']
        if code == 'SUI':
            assert all(data['groups'][g]['count']==14 for g in groups)
v8file = root / data['provenance']['v8Reference']
assert hashlib.sha256(v8file.read_bytes()).hexdigest() == m['v8Sha256']
ratings = json.loads(v8file.read_text())
approved = {v['id']:v['approved'] for v in json.loads((root / data['provenance']['ownerException']).read_text())}
licences = 0
blobs = 0
for i,c in clubs.items():
    if i in ratings:
        assert c['v8Reference'] == {d:dates.index(d) for d in c['placements']}
        if i in approved:
            assert c['ownerException'] and ratings[i] == approved[i]
    for d,record in c.get('eloFootball',{}).items():
        assert record['date'] <= d and d in c['placements'] and record['url'].startswith('https://')
    for d,record in c.get('archiveElo',{}).items():
        assert d in c['placements'] and record[1] > 0
    for d,record in c.get('licensingDecision',{}).items():
        assert d in c['placements'] and record['name']==c['name']
        assert record['sources'] and all(u.startswith('https://') for u in record['sources'])
        licences += 1
    ref = c.get('crestSource',{})
    if ref.get('match') == 'identical blob':
        b = (root / c['crestReference']).read_bytes()
        assert hashlib.sha1(b'blob '+str(len(b)).encode()+bytes([0])+b).hexdigest() == ref['gitBlob']
        blobs += 1
assert sum(len(v) for v in read_file('decisions.json').values()) == 195
assert licences == m['licensingRecords'] == 268 and blobs == m['identicalCrests'] == 799
from urllib.parse import unquote
for row in data['memberships']:
    if 'seasonGround' in row:
        venue = row['seasonGround']
        assert unquote(venue['source']).split('#')[0] == unquote(data['groups'][row['group']]['source']).split('#')[0]
        assert venue['ground'] and (venue['capacity'] is None or venue['capacity']>0)
    if 'federationRegistration' in row:
        assert all(v.isdigit() for v in row['federationRegistration'].values())
for name,code in [('Melilla B','ESP.6.melilla'),('Portmany','ESP.6.ibiza'),('SV Schaffhausen','SUI.5.5')]:
    c, = [c for c in clubs.values() if c['name']==name and code in c['placements'].values()]
    h = data['returnIndex'][c['continuityId']]
    assert h[dates[1]]['division']==code and h[dates[0]]['division']!=code
assert clubs['r3-GER.5-SV%20Tasmania%20Berlin']['continuityId']=='c71abb7cb66162cd1f26'
print('PASS 166 initial reviews, all feeder group counts, season parents, licensing, V8, grounds and crest provenance')

observations = 0
grounds = 0
for i,c in clubs.items():
    for date,ratings in c.get('ratingObservations', {}).items():
        assert date in c['placements']
        for provider,observation in ratings.items():
            domain = {'clubElo':'https://clubelo.com/', 'eloFootball':'https://www.elofootball.com/'}[provider]
            assert observation['url'].startswith(domain)
            assert observation['date'] < date and 0 < observation['value'] < 4000
            observations += 1
    for date,decision in c.get('licensingDecision', {}).items():
        for ground in decision.get('declaredGrounds', []):
            assert c['country']=='POR' and date==dates[0]
            assert ground['ground'] and ground['city'] and ground['category'] in [1,2,3]
            grounds += 1
assert grounds == 50 and observations == m['supplementaryRatings'] == 780
assert 'ratingObservations' not in clubs['west-NED-ff8ed0595a38dba8cc8d']
assert clubs['ea852021eb9961f0e8ae']['ratingObservations'][dates[0]]['eloFootball']['name']=='Feyenoord'
assert len(read_file('venue-supplement.json')) == 989
for r in data['memberships']:
    if 'venueObservation' in r:
        v=r['venueObservation']
        assert v['ground'] and v['url'].startswith('https://')
        assert v['capacity'] is None or 100<=v['capacity']<120000
        assert ('2025' if r['group'].startswith(dates[0]) else '2026') in v['url']
logo = read_file('logos/manifest.json')
assert logo['regionalData']==m['importSha256'] and logo['clubs'].keys()==clubs.keys()
assert not logo['rights']['publicRelease']
for i,row in logo['clubs'].items():
    if row['method']=='parent':
        f=clubs[i]['family']
        assert f['kind'] in ('B','C','youth') and row['parent']==clubs[f['parent']]['continuityId']
    if row['asset']:
        assert row['asset'] in logo['assets']
    elif 'crestReference' in clubs[i]:
        assert row['heldBaselineReference']==clubs[i]['crestReference']
pairs = read_file('logos/trophy-pairs.json')
assert len(pairs) == logo['summary']['reviewedTrophyPairs'] == 53
seen_pairs = {}
for i,row in logo['clubs'].items():
    if 'preferredAsset' not in row:
        assert 'pairReview' not in row
        continue
    name = row['pairReview']
    decision = pairs[name]
    assert row['method'] == 'direct' and not row.get('review')
    assert row['preferredAsset'] == decision[decision['prefer']] in logo['assets']
    seen_pairs.setdefault(name, []).append((clubs[i]['continuityId'], row['asset']))
assert seen_pairs.keys() == pairs.keys()
for name, records in seen_pairs.items():
    assert len(records) == 2 and len({k for k, h in records}) == 1
    assert {h for k, h in records} == {pairs[name]['january'], pairs[name]['july']}
assert {g.split('/')[1] for g in data['groups']} <= logo['competitions'].keys()
print('PASS supplementary ratings, declared grounds, season venues, logo links and rights holds')
