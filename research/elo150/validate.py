"""Independently audit the generated handoff against the pinned SQLite snapshot."""
import csv
import hashlib
import json
import sqlite3
from collections import Counter, defaultdict
from pathlib import Path

root = Path(__file__).parent
engine = Path('src/engine/club')
db = sqlite3.connect('file:research/db150/FootballSim-1.5.0.sqlite?mode=ro',uri=True)
audit = json.loads((root/'audit.json').read_text())
for name,digest in audit['sha256'].items():
    assert hashlib.sha256(Path(name).read_bytes()).hexdigest()==digest,name
live = json.loads((engine/'eloGlobalV9.json').read_text())
locks = json.loads((engine/'eloRatingsV8.json').read_text())
r6 = {c['club_id'] for c in json.loads((engine/'global/database.json').read_text())['clubs']}
assert len(r6)==381 and not live.keys() & locks.keys()
assert len(locks)==4152
for entry in json.loads(Path('ELO-V8-EXCEPTIONS.json').read_text()):
    assert locks[entry['id']]==entry['approved']
rows = list(csv.DictReader((root/'openings.csv').open()))
index = {(r['start'],r['id']):r for r in rows}
assert len(rows)==len(index)
members = set(db.execute('select distinct start,club_id from membership'))
assert members <= index.keys()
dated = set(db.execute('select distinct start,club_id from dated_membership'))
blocked = set(db.execute('select start,club_id from overlap'))
reviews = {i for ids, in db.execute('select candidates from review') for i in ids.split('|')}
sources = {ref:(i,known) for ref,i,known in db.execute(
    'select ref,club_id,known_by from observation join identity using(raw_id)')}
groups = defaultdict(list)
for col,start in enumerate(['2026-01-01','2026-07-01']):
    seen = set()
    for (s,i),r in index.items():
        if s!=start:
            continue
        method = r['method']
        if i in locks:
            assert method=='locked' and float(r['estimate'])==locks[i][col]
        elif (s,i) in blocked or i in reviews:
            assert method=='withheld' and not r['estimate']
            continue
        elif method=='staged':
            assert (s,i) in members and (s,i) not in dated
        else:
            assert live[i][col]==float(r['estimate'])
            seen.add(i)
            if method=='dated':
                assert (s,i) in dated
            elif method=='previous':
                owner,known = sources[r['priorRef']]
                assert owner==i and known and known<start
            else:
                assert i in r6 and method in ['registry','bridge']
        if method=='bridge':
            assert int(r['maxEditionShift'])<=100
            assert 0<float(r['effectiveGames'])<12 and r['lastMatch']<start
            assert r['confidence']=='low' and 0<=int(r['disconnectedDraws'])<=1000
        elif method!='locked':
            assert r['confidence']=='prior-only'
        rating = float(r['estimate'])
        assert 350<=rating<=2400 and r['parent']!=i
        if (s,i) in members:
            groups[s,r['host'],r['tier'],r['role'],r['kind'],r['confidence']].append(rating)
    assert seen=={i for i,v in live.items() if v[col] is not None}
    assert r6<=seen
    print(start,len(seen),'expansion keys, all approved cells and dated inputs verified')

with (root/'distributions.csv').open('w',newline='') as f:
    w = csv.writer(f,lineterminator='\n')
    w.writerow('start host tier role kind confidence n p10 p50 p90 modeCount flag'.split())
    flags = Counter()
    for group,values in sorted(groups.items()):
        n = len(values)
        p10,p50,p90 = [sorted(values)[int((n-1)*q)] for q in [.1,.5,.9]]
        mode = max(Counter(values).values())
        flag = 'small' if n<5 else 'flat' if p10==p90 else 'concentrated' if mode*2>=n else 'spread'
        flags[flag]+=1
        w.writerow([*group,n,p10,p50,p90,mode,flag])
    print('Distribution diagnostics',flags)
print('PASS',len(members),'ID/start memberships,',len(index),'rows including locks and archives')

# Contract test only. Staging evidence alone never authorises a pack entry.
from pack import staged_peers, opening_club
peers = staged_peers()
assert len(peers)==sum(r['method']=='staged' for r in rows)
for (start,i,code,group),value in peers.items():
    c = {'id':i,'elo':None}
    args = dict(start=start,competition=code,group=group,source='test-only',known_by=start)
    assert opening_club(peers,c,**args)==dict(c,estimate=value,expansionPrior='peer-v1')
    assert opening_club(peers,c,**(args | {'competition':'wrong'})) is c
    assert opening_club(peers,dict(c,elo=1372.5),**args)['elo']==1372.5
    try:
        opening_club(peers,c,**(args | {'known_by':'2026-12-31'}))
    except ValueError:
        pass
    else:
        raise AssertionError('Late evidence accepted')
print('PASS',len(peers),'staged pack joins, exact keys and cutoff guards')
