"""Exercise additive imports against the checked-out R6 data, in memory only."""
import json
from pathlib import Path
import hashlib
import subprocess
import sys

root = Path(__file__).resolve().parent
subprocess.run([sys.executable, str(root/'build.py'), '--check'], check=True)
read = lambda file: json.loads((root/file).read_text())
db = read('../../../src/engine/club/global/database.json')
delta, report, context = map(read, ('delta.json','manifest.json','context.json'))
assert report['base_sha256']=='5af9c9def5b5e7fe76931d6dd7f25f3f6b9064fc4a2f89813e92b95961e434d2'
keys = {'clubs':['club_id'], 'associations':['association_code'], 'sources':['source_id'],
        'memberships':['competition_id','edition','entry_stage','club_id'],
        'aliases':['club_id','alias','source_id']}
def merge():
    counts={}
    for table, fields in keys.items():
        key=lambda row: tuple(row[k] for k in fields)
        index={key(row):row for row in db[table]}
        before=len(db[table])
        for row in delta[table]:
            if key(row) in index:
                assert index[key(row)]==row,(table,key(row))
            else:
                index[key(row)]=row
                db[table].append(row)
        counts[table]=len(db[table])-before
    return counts
assert merge()=={k:len(v) for k,v in delta.items()}
assert not any(merge().values())
clubs={c['club_id']:c for c in db['clubs']}
sources={r['source_id'] for r in db['sources']}
codes={r['association_code'] for r in db['associations']}
assert {c['association_code'] for c in delta['clubs']}<=codes
assert len(delta['clubs'])==253 and len(delta['memberships'])==465
assert len(context['associate_clubs'])==21
assert all(c==clubs[c['club_id']] for c in context['references'])
assert all(m in db['memberships'] for m in context['prior_memberships'])
assert all(clubs[r['club_id']]['association_code']==clubs[r['parent_id']]['association_code'] for r in context['reserves'])
for table in ['ratings','grounds','crests']:
    assert all(r['club_id'] in clubs and r['source_id'] in sources for r in context[table])
assert all(r['club_id'] in clubs and r['source_id'] in sources for r in delta['aliases'])
assert clubs[context['professional_fifa_exclusion']]['confederation_id']=='AFC'
for y in ('2025','2026'):
    entrants=lambda i:{m['club_id'] for m in db['memberships'] if m['competition_id']==i and m['edition']==y}
    regs=set.union(*(entrants('nzl_'+i) for i in ['northern','central','southern']))
    assert len(regs)==32 and len(entrants('nzl_championship'))==11 and entrants('nzl_championship')<=regs
    assert len(entrants('ofc_cl'))==(10 if y=='2025' else 11)
    assert len(entrants('sol_s'))==(12 if y=='2025' else 10)
for c in delta['clubs']:
    assert c['club_id']==hashlib.sha256(('footballsim-global-v1:'+c['seed_id']).encode()).hexdigest()[:20]
print('PASS regional R6 staging, identity, provenance, membership and repeat import')
