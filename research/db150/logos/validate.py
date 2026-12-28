"""Run with an optional path to the generated WebP pack."""
import csv
import hashlib
import json
from pathlib import Path
import sqlite3
import subprocess
import sys

d = Path(__file__).resolve().parent
root = d.parents[2]
db = sqlite3.connect((d.parent/'FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True)
baseline = (d.parent/'revisions.txt').read_text().splitlines()[0]
logos = json.loads((root/'src/data/competitionLogos.json').read_text())
old = json.loads(subprocess.check_output(['git','show',baseline+':src/data/competitionLogos.json'],cwd=root))
assert old.items() <= logos.items()
assert not db.execute('PRAGMA foreign_key_check').fetchall()
assert db.execute('SELECT count(*) FROM club').fetchone()==db.execute('SELECT count(*) FROM crest').fetchone()
assert not db.execute("""SELECT 1 FROM crest c JOIN club a ON a.id=c.club_id
    LEFT JOIN club b ON b.id=c.owner LEFT JOIN crest p ON p.club_id=c.owner
    WHERE (c.method='missing')!=(c.path IS NULL) OR (c.method='parent' AND
    (a.association!=b.association OR c.owner=c.club_id OR p.path IS NOT c.path
    OR p.method NOT IN ('direct','alias') OR c.review!='' OR p.review!=''))""").fetchall()
ids = dict(db.execute('SELECT * FROM identity'))
for k,path,owner in db.execute('SELECT club_id,path,owner FROM crest WHERE path IS NOT NULL'):
    assert ids[Path(path).stem]==owner, k
assert {code:Path(path).name for code,path in db.execute(
    'SELECT code,path FROM competition_logo WHERE path IS NOT NULL')}==logos
assert not db.execute("""SELECT * FROM crest c WHERE method='parent' AND NOT EXISTS
    (SELECT 1 FROM crest_family f WHERE c.club_id=f.club_id AND c.owner=f.parent)""").fetchall()
assert not db.execute("""SELECT * FROM membership m LEFT JOIN competition_logo l ON m.competition=l.code
    WHERE m.role!='pool' AND l.code IS NULL""").fetchall()
assert not db.execute("""SELECT * FROM logo_scope JOIN competition_logo USING(code)
    WHERE role IN ('cup','supercup') AND path IS NULL""").fetchall()
assert db.execute('SELECT count(DISTINCT source) FROM crest_lead').fetchone()==(8,)
assert not db.execute("""SELECT webp FROM artwork GROUP BY webp
    HAVING count(DISTINCT webp_bytes)>1""").fetchall()
for code in ['ALB.Cup','AND.Cup','ALB.Supercup','AND.Supercup']:
    assert code in logos
for date in ['2026-01-01','2026-07-01']:
    index = json.loads((root/'club-data/c0-18'/date/'index.json').read_text())
    assert all(x['competition'] in logos for x in index['competitions'])
counts = {}
for row in csv.DictReader((d/'coverage.csv').open()):
    k = tuple(row[col] for col in ('host','tier','role','start'))
    assert k not in counts
    counts[k] = int(row['clubs'])
    assert int(row['clubs'])==sum(int(row[k]) for k in ('direct','alias','parent','missing'))
    assert int(row['flagged_mapped'])<=int(row['clubs'])-int(row['missing'])
for host,tier,role,start,clubs in db.execute('SELECT host,tier,role,start,clubs FROM coverage'):
    # Each coverage row must account for the same set size as the database.
    assert clubs==counts[host,tier,role,start]==db.execute("""SELECT count(DISTINCT club_id) FROM membership JOIN crest USING(club_id)
        WHERE host=? AND coalesce(tier,'')=? AND role=? AND start=?""",(host,tier,role,start)).fetchone()[0]
decisions = json.loads((d/'decisions.json').read_text())
assert set(decisions)=={k for k, in db.execute('SELECT club_id FROM crest_decision')}
for k,sha,stored,review in db.execute("""SELECT club_id,selected_sha256,sha256,review
        FROM crest_decision JOIN crest USING(club_id) JOIN artwork USING(path)"""):
    assert sha==stored==decisions[k]['selected'] and not review, k
confirmed = json.loads((d.parent/'identity-decisions.json').read_text())['reserves']
for child, owner, reason in db.execute("""SELECT c.club_id,c.owner,d.reason FROM crest c JOIN crest_decision d ON c.owner=d.club_id
    WHERE c.method='parent' AND d.reason!='conflicting-art'"""):
    assert reason=='resolved-alias' and confirmed[child]['parent']==owner, (child,owner,reason)
resolved_parents={r['parent'] for r in confirmed.values()} | {
    r['parent'] for r in json.loads((d.parent/'identity-decisions.json').read_text())['distinct']
    if r.get('parent') and r['parent'] in decisions and decisions[r['parent']]['reason']=='alias'}
assert {k for k, in db.execute("SELECT club_id FROM crest_decision WHERE reason='resolved-alias'")}==resolved_parents
packed = {}
for path,sha,url,rights,key,size in db.execute('SELECT path,sha256,url,rights,webp,webp_bytes FROM artwork'):
    b = (root/path).read_bytes()
    assert hashlib.sha256(b).hexdigest()==sha and url.startswith('https://') and rights
    assert b.startswith(b'\x89PNG\r\n\x1a\n') if path.endswith('.png') else b'<svg' in b[:4096]
    assert key and packed.setdefault(key,size)==size
if len(sys.argv)>1:
    folder = Path(sys.argv[1])
    assert {p.stem for p in folder.glob('*.webp')}==packed.keys()
    for key,size in packed.items():
        data = (folder/(key+'.webp')).read_bytes()
        assert data[8:12]==b'WEBP' and len(data)==size and hashlib.sha256(data).hexdigest()==key
print('PASS identity links, parent isolation, both catalogues, source hashes, coverage,',
      len(logos),'competition codes and',len(packed),'unique artwork hashes')
