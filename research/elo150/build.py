"""Run from repository root with python3 -B research/elo150/build.py."""
import csv
import hashlib
import json
import random
from snapshot import regional, snapshot
from expansion import prior_fields
import sqlite3
from collections import Counter, defaultdict
from datetime import date
from functools import lru_cache
from pathlib import Path
from statistics import mean, median

from results import edition, fit, matches
from backtest import evaluate
from earlier import independent
from registers import registers
from tiers import gap_model
from europe import prior_tables
from evidence import adjudicate, evidence, prior_evidence, continental, domestic_form
from math import log, tanh

out = Path(__file__).parent
engine = Path('src/engine/club')
db,digest = snapshot()
db.row_factory = sqlite3.Row
starts = ['2026-01-01','2026-07-01']
inputs = [out/'tiers.py',out/'entrants.txt',out/'brazil.csv',out/'earlier.py',out/'first-round.csv',out/'evidence.py',out/'backtest.py',out/'wdl.csv',out/'snapshot.py', out/'results.py']

sources = {}
def source(name):
    blob = regional(name)
    sources[name] = hashlib.sha256(blob).hexdigest()
    return blob

def read(path):
    inputs.append(Path(path))
    return json.loads(Path(path).read_text())

inputs.append(out/'expansion.py')
expansion = prior_fields(read(out/'expansion-history.json'))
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
for i,c in json.loads(source('research/west/west.json'))['clubs'].items():
    if c['family'].get('kind'):
        families[aliases.get(i,i)] = c['family']
for row in map(json.loads,source('research/uefa-east/members.jsonl').splitlines()):
    if row['family']:
        families[aliases.get(row['id'],row['id'])] = row['family']
for path in ['afc-east/region','afc-west/regional','caf/caf','conmebol/archive','global-clubs/ofc/delta']:
    clubs = json.loads(source('research/'+path+'.json'))['clubs']
    for i,c in (clubs.items() if isinstance(clubs,dict) else ((c['club_id'],c) for c in clubs)):
        if c.get('club_kind') in ('reserve','academy'):
            families[aliases.get(i,i)] = {'kind':c['club_kind']}

for team,senior in db.execute("select team,senior from squad_assignment where team_role='reserve'"):
    families[team] = dict(kind='reserve',parent=senior)
choices = adjudicate(db)
inputs.append(out/'resolutions.csv')
asia = json.loads(source('research/afc-east/region.json'))
facts,points = evidence(db,read(out/'allocations.json'),asia)
supplement,form_points = registers(db,read,inputs,asia)
# A club can have a verified earlier entry even when the final table is too late.
for ref,record in supplement.items():
    if ref not in facts or record[0]<facts[ref][0]:
        facts[ref] = record
for ref,form_point in form_points.items():
    points.setdefault(ref,form_point)
cups = read(out/'continental.json')
domestic = read(out/'domestic.json')
for anchor,extra in read(out/'uefa-fields.json').items():
    assert not domestic[anchor].keys() & extra.keys()
    domestic[anchor].update(extra)
january = {row[0]:row[1:] for row in db.execute("""select club_id,host,tier,competition
    from dated_membership where start='2026-01-01' group by club_id
    having count(*)=1 and tier!=''""")}
form = read(out/'domestic-form.json')
inputs.extend([out/'europe.py',out/'europe.csv'])
europe = prior_tables(out/'europe.csv')
individual = {r['id']:r for r in read(out/'uefa-individual.json')}
review = {i for row in db.execute('select candidates from review') for i in row[0].split('|')}
region = global_ids | dict.fromkeys(r6['uefa'].values(),'UEFA')
# Historical guests outside R6 use existing identifiers. No additional registration.
region.update({'9b935e9d66a05e3ade02':'AFC','33894f0a9a4888d1b066':'OFC','ec6ca3cc8846aba293c5':'UEFA'})
games = matches(region)
assert len(set(edition(g[0]) for g in games))==10
audit = {'independentEra':independent(),'holdout':evaluate(games,region,r6)}
live = {}
report = []

def quant(xs,q):
    return sorted(xs)[int((len(xs)-1)*q)]

def bridge(start, col, eligible):
    cutoff = date.fromisoformat(start)
    rng = random.Random(142)
    @lru_cache(None)
    def estimate(draw):
        z = fit(eligible, cutoff, region, draw)
        # Translate the relative signal at opening only. Do not fit to V8 outcomes.
        u = [i for i in z if region[i]=='UEFA' and i not in edited]
        if not u:
            return {}
        origin = median(v8[i][col]-z[i] for i in u)
        return {i:origin+x for i,x in z.items() if i in global_ids}
    events = sorted({edition(g[0]) for g in eligible})
    point = estimate(tuple(events))
    samples = [estimate(tuple(sorted(rng.choices(events,k=len(events))))) for _ in range(1000)]
    return point,samples,[estimate(tuple(t for t in events if t!=e)) for e in events]

def build(start,col):
    cutoff = date.fromisoformat(start)
    eligible = [g for g in games if 0<(cutoff-g[0]).days<=1826]
    games_by_id = defaultdict(list)
    for d,a,b,y,h in eligible:
        for i,j in [(a,b),(b,a)]:
            games_by_id[i].append((d,j))
    signal, draws, exclusions = bridge(start,col,eligible)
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
    extrapolate = gap_model(centres)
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
        if (host,base) in centres:
            return extrapolate(host,base,tier)
        return round(max(500,top-(tier-base)*fallback))

    blocked = review
    deduced = prior_evidence(start,facts,points,choices)
    fixtures = continental(cups,start)
    performances = domestic_form(form,start)
    active = {i:(code,r) for code,r in domestic[start].items() for i in r['ids']}
    for i,(code,field) in active.items():
        if (start,code,i)==('2026-07-01','MDA.3','5d81be83dd034791ba9d'):
            # Real Succes was drawn on June 17. The I1 list reflects a July withdrawal.
            assert i in v8 and field['known']=='2026-06-17' and '/17788/' in field['sources'][0]
        else:
            assert any(m['competition']==field['code'] for m in members[i])
        assert field['sources'] and (field['known']<start if field['known'] else any(m['dated'] for m in members[i]))
    spread = median((quant(v,.9)-quant(v,.1))/2.563 for v in pools.values()
                    if len(v)>=10 and Counter(v).most_common(1)[0][1]<len(v)/2)
    assert 10<spread<180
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
    # I3 supplies a few exact regional keys missing at this I1 anchor.
    # Add only a strength row. Keep the I1 membership and training pools intact.
    extra = {i:field for (s,i),field in expansion.items() if s==start}
    for i in sorted(extra.keys() | members.keys() | global_ids.keys() | v8.keys() | previous.keys() | fixtures.keys()):
        rows = members.get(i,[])
        if (start,i) in choices:
            rows = [row for row in rows if row['competition']==choices[start,i]]
            assert rows
        r = min(rows,key=lambda x:(not x['dated'],x['role']!='league',int(x['tier'] or 99)),default=None)
        if r:
            host,role = r['host'],r['role']
        elif i in extra:
            host,role = extra[i][0],'regional-key'
        else:
            host = owners[aliases[i]]
            role = 'legacy-key' if aliases[i]!=i else 'archive'
        tier = int(r['tier']) if r and r['tier'] else None
        ref = known = basis = ''
        table_games = 0
        deviation = 0
        matches = fixtures.get(i,[])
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
            depth = tier if dated or (not ref and i not in global_ids and not matches) else 1
            path = role
            method = 'dated' if dated else 'previous' if ref else 'registry' if i in global_ids else 'continental' if matches else 'staged'
            if method=='continental':
                host = owners[i]
            if i in deduced:
                observed,known,table_games,deviation,basis = deduced[i]
                if not dated or (tier and table_games) or basis=='BRA25':
                    host = observed['host']
                    depth = int(observed['tier']) if observed['tier'] else None
                    path = observed['role']
                    ref = observed['ref']
                    method = 'evidence'
                elif not table_games:
                    basis = known = ''
                else:
                    ref = observed['ref']
            if i in active and not dated:
                # Use the approved opening field for coverage. Retain a
                # returning club's own earlier table instead of a promotion bonus.
                if not table_games:
                    code,field = active[i]
                    host,depth = code.split('.')[:2]
                    depth = int(depth)
                    method,ref,known,basis = 'domestic',code,field['known'],'I3'
            # Complete prior tables also identify returning feeder clubs outside the playable fields.
            if i in performances and (i in active or i in extra or performances[i][2].startswith(('GHA.', 'NGA.'))):
                if method=='staged':
                    method='evidence'
                assert not table_games
                table_games,deviation,ref = performances[i]
                # Preserve the source tier for movers. A destination-tier
                # centre plus champion form would count promotion twice.
                depth = int(ref.split('.')[1])
                basis = 'I3-form'
                known = '2025-12-31' if col==0 else '2026-06-30'
            if (start,i) in europe:
                assert not table_games and i not in performances
                ref,table_games,deviation,known = europe[start,i]
                assert ref.split('.')[0]==host
                depth = int(ref.split('.')[1])
                method,basis = 'evidence','UEFA-form'
            # Only reuse a stable ID, never an alias or a parent club.
            # A stale table gets half weight and cannot displace newer form.
            if col and not table_games and (starts[0],i) in europe:
                pool,n,z,cutoff = europe[starts[0],i]
                country,source_tier,_ = pool.split('.')
                if country==host and (method=='staged' or depth==int(source_tier)):
                    depth = int(source_tier)
                    ref,table_games,deviation,known = pool,n,z/2,cutoff
                    method,basis = 'evidence','UEFA-carry'
            if col and method=='staged' and i in january and regions.get(host,'').startswith('UEFA'):
                # Earlier participation supports a tier prior only, never July admission.
                country,source_tier,ref = january[i]
                assert country==host
                depth = int(source_tier)
                method,basis,known = 'evidence','I1-January','2026-01-01'
            if col and method=='staged' and i in individual:
                item=individual[i]
                assert item['host']==host and regions.get(host,'').startswith('UEFA')
                assert item['known']<start and item['url'].startswith('https://')
                depth=item['tier']
                method,basis,known,ref='evidence','UEFA-individual',item['known'],i
            # Earlier form keeps the observed source tier, including movers.
            if i in extra and not table_games:
                assert method in ('staged','evidence') and not matches,(i,method,ref)
                country,depth,ref,known = extra[i]
                assert country==host
                method,basis = 'evidence','I3-peer'
            # Special pathways have no invented national tier.
            value = prior(host,depth or 1)
            if not depth:
                value -= {'feeder':fallback,'parallel':fallback,'state':2*fallback,
                          'transition':{'jpn_vision23':fallback,'jpn_jfl_cup':3*fallback}.get(r['competition'] if r else '',0)}.get(path,0)
            # Domestic and continental competitions are disjoint. Use a
            # single pooled deviation, with a sample-size penalty for short runs.
            if table_games:
                value += round(spread*deviation)
            if matches:
                value += round(4*400/log(10)*sum(g[2] for g in matches)/(len(matches)+12))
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
            if (method=='staged' or basis=='I3-peer') and i in families:
                peers = reserve_peers[host,depth,families[i]['kind']]
                if len(peers)>=6 and len(set(peers))>len(peers)/2:
                    value = round(median(peers))
                    if method=='staged':
                        ref = 'V8-same-kind'
            if method!='staged':
                live.setdefault(i,[None,None])[col] = value
        counts[method] += 1
        family = families.get(i,{})
        matches_i = games_by_id[i]
        report.append([start,i,regions.get(host,host),host,tier or '',role,r['competition'] if r else '',
                       r['subgroup'] if r else '',family.get('kind',''),family.get('parent',''),
                       method,grade,value,ref,len(matches_i),len(set(j for d,j in matches_i)),
                       len(set(edition(d) for d,j in matches_i)),lo,hi,missing,
                       round(sum(.5*2**(-(date.fromisoformat(start)-d).days/730) for d,j in matches_i),3),
                       max((d.isoformat() for d,j in matches_i),default=''),shift,raw_shift,basis,known,table_games,
                       ('2025-12-31' if basis in ('BRA25','AFC25','UEFA-carry') or col==0 else '2026-06-30') if table_games else '',
                       '|'.join(g[1] for g in sorted(matches))])
    audit[start] = dict(counts=counts,spread=spread,continentalGames=sum(map(len,fixtures.values()))//2,medianGap=fallback,includingPlayoffs=len(members),
                        members=sum(any(r['role'] not in ('pool','playoff') for r in rs) for rs in members.values()))

for col,start in enumerate(starts):
    build(start,col)
assert not live.keys() & v8.keys()
assert global_ids.keys() <= live.keys()
with (out/'openings.csv').open('w',newline='') as f:
    w = csv.writer(f,lineterminator='\n')
    w.writerow('start id region host tier role competition group kind parent method confidence estimate priorRef games opponents editions bridgeP05 bridgeP95 disconnectedDraws effectiveGames lastMatch maxEditionShift rawMaxEditionShift evidence bound tableGames formBound cupRefs'.split())
    w.writerows(report)
(engine/'eloGlobalV9.json').write_text(json.dumps(live,sort_keys=True,separators=(',',':'))+'\n')
audit['regional'] = sources
audit['database'] = digest
audit['sha256'] = {str(p.resolve().relative_to(Path.cwd())):hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs}
(out/'audit.json').write_text(json.dumps(audit,sort_keys=True,indent=2)+'\n')
print(audit['holdout'],audit[starts[0]],audit[starts[1]])
