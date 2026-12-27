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
