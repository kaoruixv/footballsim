"""Validate CAF overlay against a read-only 1.5.0 checkout with an in-memory trial."""
import hashlib,json,sqlite3,sys
from pathlib import Path
if not __debug__:
    raise RuntimeError("Assertions required")
P=Path(__file__).resolve().parent
root=Path(sys.argv[1]) if len(sys.argv)>1 else P.parents[2]/'150-database'
def read(name):
    return json.loads((P/name).read_text())

manifest=read('logo-manifest.json')
integrated=read('integration-assets.json')
delta=read('regional-delta.json')
original=read('caf.json')
clubs=manifest['clubs']
assert original['clubs'].keys()<=clubs.keys()
assert len(set(integrated)&set(manifest['assets']))==0
hashes=set()
for key,r in integrated.items():
    assert key in clubs or key in manifest['competitions']
    digest=hashlib.sha256((root/r['path']).read_bytes()).hexdigest()
    assert digest==r['file_sha256'] and digest not in hashes
    hashes.add(digest)
for key,r in manifest['assets'].items():
    assert r['club_id']==key and r['rights'] in manifest['permissions']
    digest=hashlib.sha256((P/r['file']).read_bytes()).hexdigest()
    assert digest==r['sha256'] and digest not in hashes
    hashes.add(digest)
for key,(code,name,tiers,status,parent,page) in clubs.items():
    if status=='inherit':
        assert parent in integrated and code==clubs[parent][0]
assert sum(sum(b.values()) for b in manifest['gaps_by_association_and_tier'].values())==sum(len(r[2]) for r in clubs.values())+len(manifest['competitions'])
base=root/'research/db150'
db=sqlite3.connect(':memory:',uri=True)
db.execute("ATTACH DATABASE ? AS prior",[(base/'FootballSim-1.5.0.sqlite').resolve().as_uri()+'?mode=ro'])
db.executescript("""
CREATE TABLE team AS SELECT id,association,name FROM prior.club;
CREATE UNIQUE INDEX ids ON team(id);
CREATE TABLE trial AS SELECT start,club_id,subgroup FROM prior.membership WHERE host='RSA' AND tier='3';
CREATE UNIQUE INDEX slots ON trial(start,club_id);
""")
for i,r in delta['new_clubs'].items():
    assert hashlib.sha256(('footballsim-global-v1:'+r['seed_id']).encode()).hexdigest()[:20]==i
    db.execute('insert into team values(?,?,?)',(i,'RSA',r['canonical_name']))
cross=read(base/'addition-ids.json')
for k,i in delta['addition_ids'].items():
    assert cross.get(k,i)==i
    assert db.execute('select association from team where id=?',(i,)).fetchone()==('RSA',)
for r in delta['additions']:
    date={'JAN':'2026-01-01','JUL':'2026-07-01'}[r['starts']]
    for n in r['clubs']:
        i=delta['addition_ids']['RSA|'+n]
        assert not db.execute("select 1 from prior.membership where start=? and club_id=?",(date,i)).fetchone()
        db.execute('insert into trial values(?,?,?)',(date,i,r['g']))
result=list(db.execute('select start,count(*),count(distinct subgroup) from trial group by start order by start'))
print(result)
assert result==[('2026-01-01',197,16),('2026-07-01',204,18)]
print('PASS private projection and',len(hashes),'asset hashes')
