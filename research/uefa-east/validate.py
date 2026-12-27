"""Load the export into a disposable database and check snapshot integrity."""
from pathlib import Path
import csv
import json
import sqlite3
import subprocess
import sys

base = Path(__file__).resolve().parent
files = ['members.jsonl','divisions.jsonl','coverage.csv']
before = [(base/name).read_bytes() for name in files]
subprocess.run([sys.executable, str(base/'build.py')],check=True)
assert before==[(base/name).read_bytes() for name in files], 'Rebuilt files differ'
con = sqlite3.connect(':memory:')
con.executescript("""
PRAGMA foreign_keys=ON;
CREATE TABLE divisions(start TEXT,code TEXT,data TEXT,PRIMARY KEY(start,code));
CREATE TABLE members(start TEXT,code TEXT,id TEXT,data TEXT,PRIMARY KEY(start,id),
 FOREIGN KEY(start,code) REFERENCES divisions(start,code));
""")
rules=json.loads((base/'rules.json').read_text())
for a,r in rules.items():
    for source in r['sources']:
        assert source.startswith('https://') or (base.parents[1]/source).is_file(),(a,source)
for line in before[1].splitlines():
    d=json.loads(line)
    assert d['association'] in rules and d['code'].startswith(d['association']+'.')
    assert d['source'].startswith(('https://','http://')) or (base.parents[1]/d['source']).is_file()
    if d['origin']!='C0.18':
        assert d['status']=='hold' and d['evidence']=='retrospective-only'
    con.execute('INSERT INTO divisions VALUES(?,?,?)',(d['start'],d['code'],line.decode()))
for line in before[0].splitlines():
    m=json.loads(line)
    assert m['name'].strip() and m['id'] and m['promotion'] in (False,None)
    assert m['promotion'] is None or m['exclusionSource']
    assert not {'fixtures','results','score','players','elo'}.intersection(m)
    con.execute('INSERT INTO members VALUES(?,?,?,?)',(m['start'],m['code'],m['id'],line.decode()))
assert not con.execute("""
SELECT start,code FROM divisions d LEFT JOIN members m USING(start,code)
GROUP BY start,code HAVING count(id)<>json_extract(d.data,'$.count')
""").fetchall()
assert not con.execute("""
SELECT id FROM members GROUP BY id HAVING count(distinct substr(code,1,3))>1
""").fetchall()
rows=list(csv.DictReader(before[2].decode().splitlines()))
assert len({(r['start'],r['association']) for r in rows})==len(rules)*2==34
for r in rows:
    d,a=r['start'],r['association']
    assert int(r['target'])+1==int(r['feeder'])
    assert r['releaseReady']=='False'
    counts=dict(con.execute("""SELECT json_extract(d.data,'$.tier'),count(*) FROM members m
    JOIN divisions d USING(start,code) WHERE start=? AND substr(code,1,3)=? GROUP BY 1""",(d,a)))
    assert set(counts)==set(range(1,int(r['feeder'])+1)),(d,a,counts)
    assert sum(counts.values())==int(r['total'])==int(r['unresolved'])+int(r['excluded'])
    for k in ['target','feeder']:
        assert counts[int(r[k])]==int(r[k+'Clubs'])
print('PASS reproducibility, SQLite import, references, tier presence and totals')
print({k:sum(int(r[k]) for r in rows) for k in ('total','coreClubs','existingR3','feederClubs','rated','stadiums','crests','collisions','cupObserved','playoffObserved','excluded')})
