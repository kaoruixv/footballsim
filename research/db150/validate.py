"""Independent checks against original data. Run after build.py."""
import csv
import json
import sqlite3
from collections import Counter
from pathlib import Path

out = Path(__file__).resolve().parent
root = out.parent.parent
db = sqlite3.connect((out / 'FootballSim-1.5.0.sqlite').as_uri() + '?mode=ro', uri=True)

def scalar(sql, *args):
    return db.execute(sql, args).fetchone()[0]

def read(name):
    return json.loads((out.parent / (name + '.json')).read_text())

def entries(name):
    return sum(1 for _ in (out.parent / (name + '.jsonl')).open())

assert __debug__
assert scalar('PRAGMA integrity_check') == 'ok'
assert not list(db.execute('PRAGMA foreign_key_check'))
ids = dict(db.execute('SELECT * FROM identity'))
assert all(ids[k] == k for k in ids.values())
assert set(read('global-clubs/id-crosswalk').values()) <= ids.keys()
for ref, provenance in db.execute('SELECT ref,provenance FROM observation'):
    assert json.loads(provenance), ref
assert not scalar("SELECT count(*) FROM evidence_rows JOIN held USING(raw_id)")
assert not scalar("""SELECT count(*) FROM evidence_rows WHERE role='archive' OR
    status IN ('withdrawn','expelled','excluded','annulled') OR edition IN ('2025','2027')""")
assert scalar('SELECT sum(reports) FROM membership') == scalar('SELECT count(*) FROM snapshot')
assert scalar('SELECT count(*) FROM observation') == scalar('SELECT count(DISTINCT ref) FROM observation')
assert scalar('SELECT count(*) FROM alias WHERE source=?','west/aliases.json') == len(read('west/aliases'))
for key,n in {
    'west':len(read('west/west')['memberships']),
    'uefa-east':entries('uefa-east/members'),
    'concacaf':entries('concacaf/memberships'),
    'afc-east':len(read('afc-east/region')['memberships']),
    'afc-west':len(read('afc-west/regional')['memberships']),
    'caf':len(read('caf/caf')['memberships']),
    'conmebol':len(read('conmebol/archive')['memberships']),
    'conmebol-history':len(read('conmebol/archive')['historical_memberships']),
    'ofc':len(read('global-clubs/ofc/delta')['memberships']),
    'associate':len(read('global-clubs/ofc/context')['associate_memberships']),
    'prior':len(read('global-clubs/ofc/context')['prior_memberships']),
    'R6':442
}.items():
    assert scalar('SELECT count(*) FROM observation WHERE ref GLOB ?',key+':*') == n, key

dates = ['2026-01-01','2026-07-01']
for start in dates:
    base = root/'club-data/c0-18'/start
    expected = {(p.stem,i) for p in (base/'core').glob('*.json') if p.stem.split('.')[1].isdigit()
                for i in json.loads(p.read_text())['clubs']}
    expected.update(('reserve',r['id']) for r in json.loads((base/'reserve.json').read_text())['clubs'])
    actual = set(db.execute("SELECT competition,raw_id FROM evidence_rows WHERE start=? AND ref LIKE ?",(start,start+':club-data/%')))
    assert actual == expected
    for code,size in [('ofc_pro',8),('aus_aleague',12),('ENG.1',20),('mls',30)]:
        assert scalar('SELECT count(*) FROM membership WHERE start=? AND competition=?',start,code)==size
    assert not scalar("SELECT count(*) FROM membership WHERE host='BRA' AND tier='5'")
    assert not scalar("SELECT count(*) FROM membership WHERE host='AUS' AND role='feeder'")
    assert not scalar("SELECT count(*) FROM membership WHERE competition LIKE 'UEFA.%' OR competition IN ('ENG.FA','ENG.EFL')")
    wrong = ['2026/27','2026-27','2026A',dates[1]] if start==dates[0] else ['2025/26','2025-26','2026C',dates[0]]
    assert not scalar('SELECT count(*) FROM membership WHERE start=? AND edition IN (?,?,?,?)',start,*wrong)
assert ids['e4f0a743bc84f515cd0b']==ids['e37e95e4210285f3aade']!=ids['1d26ec956306f11a5f7b']
assert not scalar("SELECT count(*) FROM dated_membership JOIN overlap USING(start,club_id)")
assert not scalar("SELECT count(*) FROM membership WHERE host='EGY' AND start='2026-07-01'")
counts = Counter()
seen = set()
for a,t,r,s,i in db.execute("SELECT DISTINCT host,coalesce(tier,''),role,start,club_id FROM membership WHERE role NOT IN ('pool','playoff')"):
    counts[a,t,r,s] += 1
for row in csv.DictReader((out/'coverage.csv').open()):
    k = tuple(row[x] for x in ('host','tier','role','start'))
    assert k not in seen and counts[k]==int(row['clubs']), k
    seen.add(k)
assert counts.keys() <= seen
assert all((*k[:3],s) in seen for k in seen for s in dates)
print('PASS regional row counts, baseline IDs, integrity, snapshot separation, special pathways and',len(seen),'coverage rows')
