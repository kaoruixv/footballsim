"""Run from repository root with python3 -B research/elo150/build.py."""
import csv
import hashlib
import json
import random
import sqlite3
from collections import Counter, defaultdict
from datetime import date
from functools import lru_cache
from pathlib import Path
from statistics import mean, median

from results import expect, fit, matches
from math import log, tanh

out = Path(__file__).parent
engine = Path('src/engine/club')
dbfile = Path('research/db150/FootballSim-1.5.0.sqlite')
db = sqlite3.connect(f'file:{dbfile}?mode=ro', uri=True)
db.row_factory = sqlite3.Row
starts = ['2026-01-01','2026-07-01']
inputs = [dbfile, out/'results.py', Path('research/db150/revisions.txt')]

def read(path):
    inputs.append(Path(path))
    return json.loads(Path(path).read_text())

v8 = read(engine/'eloRatingsV8.json')
edited = {r['id'] for r in read('ELO-V8-EXCEPTIONS.json')}
r6 = read(engine/'global/database.json')
global_ids = {c['club_id']:c['confederation_id'] for c in r6['clubs']}
regions = dict(db.execute('select host,region from association'))
regions['OFC'] = 'OFC'
owners = dict(db.execute('select id,association from club'))
aliases = dict(db.execute('select raw_id,club_id from identity'))
assert all(aliases[i] == i for i in global_ids)
families = read(engine/'reserveIdentities.json')
for i,c in read('research/west/west.json')['clubs'].items():
    if c['family'].get('kind'):
        families[aliases.get(i,i)] = c['family']
east = Path('research/uefa-east/members.jsonl')
inputs.append(east)
for row in map(json.loads,east.open()):
    if row['family']:
        families[aliases.get(row['id'],row['id'])] = row['family']
for path in ['afc-east/region','afc-west/regional','caf/caf','conmebol/archive','global-clubs/ofc/delta']:
    clubs = read('research/'+path+'.json')['clubs']
    for i,c in (clubs.items() if isinstance(clubs,dict) else ((c['club_id'],c) for c in clubs)):
        if c.get('club_kind') in ('reserve','academy'):
            families[aliases.get(i,i)] = {'kind':c['club_kind']}

review = {i for row in db.execute('select candidates from review') for i in row[0].split('|')}
region = global_ids | dict.fromkeys(r6['uefa'].values(),'UEFA')
games = matches(region)
assert Counter(g[0].year for g in games) == {2023:7,2024:5,2025:48}
# Pure historical holdout, with no modern locks and zero deviations for unseen clubs.
def holdout(year):
    train = fit(games,min(d for d,*_ in games if d.year==year),region)
    test = [(y,expect(train.get(a,0)-train.get(b,0)+h),expect(h))
            for d,a,b,y,h in games if d.year==year]
    return dict(n=len(test), mse=mean((y-p)**2 for y,p,_ in test),
                log_loss=mean(-y*log(p)-(1-y)*log(1-p) for y,p,_ in test),
                equal_strength_mse=mean((y-base)**2 for y,p,base in test),
                bias=mean(y-p for y,p,_ in test))

audit = {'holdout':{year:holdout(year) for year in [2024,2025]}}
live = {}
report = []

def quant(xs,q):
    return sorted(xs)[int((len(xs)-1)*q)]

def bridge(start, col):
    cutoff = date.fromisoformat(start)
    rng = random.Random(142)
    @lru_cache(None)
    def estimate(draw):
        z = fit(games, cutoff, region, draw)
        # Translate the relative signal at opening only. Do not fit to V8 outcomes.
        u = [i for i in z if region[i]=='UEFA' and i not in edited]
        origin = median(v8[i][col]-z[i] for i in u)
        return {i:origin+x for i,x in z.items() if i in global_ids}
    point = estimate((2023,2024,2025))
    samples = [estimate(tuple(sorted(rng.choices([2023,2024,2025],k=3)))) for _ in range(1000)]
    return point,samples,[estimate(pair) for pair in [(2023,2024),(2023,2025),(2024,2025)]]

def build(start,col):
    games_by_id = defaultdict(list)
    for d,a,b,y,h in games:
        for i,j in [(a,b),(b,a)]:
            games_by_id[i].append((d,j))
    signal, draws, exclusions = bridge(start,col)
    pools = defaultdict(list)
    members = defaultdict(list)
    for r in db.execute('select * from membership where start=? order by club_id,competition,subgroup,edition',(start,)):
        i = r['club_id']
        members[i].append(r)
        if i in v8 and i not in edited and r['baseline'] and r['tier']:
            pools[r['host'],int(r['tier'])].append(v8[i][col])
    centres = {k:median(v) for k,v in pools.items() if len(v)>=6}
    gaps = [centres[h,t-1]-v for (h,t),v in centres.items()
            if (h,t-1) in centres and centres[h,t-1]>v]
    fallback = round(median(gaps))
    # Matched opening peers. Non-European associations are provisional assumptions.
    def prior(host,tier):
        if host=='BRA':
            top = mean(centres[h,1] for h in ['NED','POR'])
        elif host in ('ARG','MEX','USA','JPN','KSA'):
            top = median(centres[h,1] for h in ['AUT','DEN','SUI'])
        elif host in ('KOR','EGY','MAR','TUN','AUS','UAE','QAT','IRN','COL','ECU','URU','RSA'):
            top = median(centres[h,1] for h in ['CRO','POL','HUN'])
        elif regions.get(host)=='OFC':
            top = centres['ISL',1] if host in ('NZL','OFC') else centres['MLT',1]
        else:
            top = median(centres[h,1] for h in ['SVK','ROU','BUL'])
        base = max([t for h,t in centres if h==host and t<=tier],default=1)
        gap = centres.get((host,base-1),0)-centres.get((host,base),0)
        step = min(180,max(65,gap)) if gap>0 else fallback
        return round(max(500,centres.get((host,base),top)-(tier-base)*step))

    blocked = review | {r[0] for r in db.execute('select club_id from overlap where start=?',(start,))}
    # Dated prior-season evidence provides a peer, never a new membership.
    previous = {}
    for r in db.execute("""select club_id,host,ref,competition,known_by from observation join identity using(raw_id)
        where known_by != '' and known_by < ? and
        ((role='league' and tier='1' and status!='baseline') or
        (role='archive' and competition in ('arg_lpf','bra_seriea','jpn_j1','kor_kleague1','mex_ligamx','mls')))
        order by known_by,ref""",(start,)):
        previous[r['club_id']] = r
    counts = Counter()
    # Reserve-only peer centres where the approved pool supports them.
    reserve_peers = defaultdict(list)
    for i,rows in members.items():
        if i in v8 and i not in edited and i in families:
            for key in {(r['host'],int(r['tier']),families[i]['kind']) for r in rows if r['baseline'] and r['tier']}:
                reserve_peers[key].append(v8[i][col])
    for i in sorted(members.keys() | global_ids.keys() | v8.keys() | previous.keys()):
        rows = members.get(i,[])
        r = min(rows,key=lambda x:(not x['dated'],x['role']!='league',int(x['tier'] or 99)),default=None)
        host = r['host'] if r else owners[aliases[i]]
        role = r['role'] if r else 'legacy-key' if aliases[i]!=i else 'archive'
        tier = int(r['tier']) if r and r['tier'] else None
        ref = ''
        grade,lo,hi,missing,shift,raw_shift = 'prior-only','','','','',''
        if i in v8:
            value,method,grade = v8[i][col],'locked','approved'
        elif i in blocked:
            value,method,grade = None,'withheld','unresolved'
        else:
            dated = bool(r and r['dated'])
            if i in previous and not dated:
                host = previous[i]['host']
                ref = previous[i]['ref']
            if i in global_ids and not dated and not ref:
                host = owners[i]
            depth = tier if dated or (not ref and i not in global_ids) else 1
            # Special pathways have no invented national tier.
            value = prior(host,depth or 1)
            if not depth:
                value -= {'feeder':fallback,'parallel':fallback,'state':2*fallback,
                          'transition':{'jpn_vision23':fallback,'jpn_jfl_cup':3*fallback}.get(r['competition'],0)}.get(role,0)
            method = 'dated' if dated else 'previous' if ref else 'registry' if i in global_ids else 'staged'
            if i in signal:
                # Retain the uncapped sensitivity for independent review.
                def raw(draw):
                    return round(.65*draw.get(i,value)+.35*value)
                raw_shift = max(abs(raw(signal)-raw(x)) for x in exclusions)
                def combine(draw):
                    return round(value+100*tanh(.65*(draw.get(i,value)-value)/100))
                xs = [combine(draw) for draw in draws]
                lo,hi,missing = quant(xs,.05),quant(xs,.95),sum(i not in x for x in draws)
                shift = max(abs(combine(signal)-combine(x)) for x in exclusions)
                value,method,grade = combine(signal),'bridge','low'
            if method=='staged' and i in families:
                peers = reserve_peers[host,tier,families[i]['kind']]
                if len(peers)>=6 and len(set(peers))>len(peers)/2:
                    value = round(median(peers))
                    ref = 'V8-same-kind'
            if method!='staged':
                live.setdefault(i,[None,None])[col] = value
        counts[method] += 1
        family = families.get(i,{})
        matches_i = games_by_id[i]
        report.append([start,i,regions.get(host,host),host,tier or '',role,r['competition'] if r else '',
                       r['subgroup'] if r else '',family.get('kind',''),family.get('parent',''),
                       method,grade,value,ref,len(matches_i),len(set(j for d,j in matches_i)),
                       len(set(d.year for d,j in matches_i)),lo,hi,missing,
                       round(sum(.5*2**(-(date.fromisoformat(start)-d).days/730) for d,j in matches_i),3),
                       max((d.isoformat() for d,j in matches_i),default=''),shift,raw_shift])
    audit[start] = dict(counts=counts,medianGap=fallback,includingPlayoffs=len(members),
                        members=sum(any(r['role'] not in ('pool','playoff') for r in rs) for rs in members.values()))

for col,start in enumerate(starts):
    build(start,col)
assert not live.keys() & v8.keys()
assert global_ids.keys() <= live.keys()
with (out/'openings.csv').open('w',newline='') as f:
    w = csv.writer(f,lineterminator='\n')
    w.writerow('start id region host tier role competition group kind parent method confidence estimate priorRef games opponents editions bridgeP05 bridgeP95 disconnectedDraws effectiveGames lastMatch maxEditionShift rawMaxEditionShift'.split())
    w.writerows(report)
(engine/'eloGlobalV9.json').write_text(json.dumps(live,sort_keys=True,separators=(',',':'))+'\n')
audit['sha256'] = {str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs}
(out/'audit.json').write_text(json.dumps(audit,sort_keys=True,indent=2)+'\n')
print(audit['holdout'],audit[starts[0]],audit[starts[1]])
