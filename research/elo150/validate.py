"""Independently audit the generated handoff against the pinned SQLite snapshot."""
import csv
import hashlib
import json
from snapshot import regional, snapshot
from expansion import payload, prior_fields
from collections import Counter, defaultdict
from pathlib import Path
from statistics import NormalDist

root = Path(__file__).parent
engine = Path('src/engine/club')
db,digest = snapshot()
audit = json.loads((root/'audit.json').read_text())
for section,n,editions in [('independentEra',45,6),('holdout',104,9)]:
    panel = audit[section]
    cross = panel['crossConfederation']
    assert cross['n']==panel['previousScale']['n']
    assert cross['mse']<panel['previousScale']['control']
    assert cross['n']==panel['pooledControl']['n']==n and cross['editions']==editions
    assert sum(b['n'] for b in cross['reliability'])==n
    assert cross['mse']<cross['equal_strength_mse'] and abs(cross['bias'])<.05
    dates = {key:value['cutoff'] for key,value in panel.items() if 'cutoff' in value}
    dates['CWC2010' if section=='independentEra' else 'CWC2017']='2010-12-08' if section=='independentEra' else '2017-12-06'
    assert len(dates)==editions+1
    for event,fold in panel.items():
        if 'training' in fold:
            assert fold['training'] and all(dates[t]<fold['cutoff'] for t in fold['training'])
assert audit['holdout']['R6Control']['n']==21
assert audit["database"] == digest
for name,checksum in audit['regional'].items():
    assert hashlib.sha256(regional(name)).hexdigest()==checksum,name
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
assert len(rows)==len(index) and all(r['method']!='withheld' for r in rows)
queue = Counter(tuple(r[k] for k in ['start','region','host','tier','role','competition','kind'])
                for r in rows if r['method']=='staged')
with (root/'pending.csv').open('w',newline='') as f:
    w = csv.writer(f,lineterminator='\n')
    w.writerow('start region host tier role competition kind count'.split())
    for key,count in sorted(queue.items(),key=lambda pair:(-pair[1],pair[0])):
        w.writerow([*key,count])
members = set(db.execute('select distinct start,club_id from membership'))
assert members <= index.keys()
dated = set(db.execute('select distinct start,club_id from dated_membership'))
blocked = set(db.execute('select start,club_id from overlap'))
reviews = {i for ids, in db.execute('select candidates from review') for i in ids.split('|')}
sources = {ref:(i,known) for ref,i,known in db.execute(
    'select ref,coalesce(team,club_id),known_by from observation join identity using(raw_id) left join squad_assignment using(ref)')}
resolved = {(r['start'],r['id']):r for r in csv.DictReader((root/'resolutions.csv').open())}
assert len(resolved)==29 and not blocked and not reviews
for key,r in resolved.items():
    assert key in members and index[key]['competition']==r['competition']
    if r['basis']!='edition sequence':
        assert r['competition'].startswith('GRE.4.') and r['basis'].endswith(r['competition'].split('.')[2].split('%20')[0])
domestic=json.loads((root/'domestic.json').read_text())
for anchor,extra in json.loads((root/'uefa-fields.json').read_text()).items():
    assert not domestic[anchor].keys() & extra.keys()
    domestic[anchor].update(extra)
january = {row[0]:row[1:] for row in db.execute("""select club_id,host,tier,competition
    from dated_membership where start='2026-01-01' group by club_id
    having count(*)=1 and tier!=''""")}
cups=json.loads((root/'continental.json').read_text())
forms=json.loads((root/'domestic-form.json').read_text())
assert sum(len(c['ids']) for season in domestic.values() for c in season.values())==1098
wdl={r['ref']:int(r['played']) for r in csv.DictReader((root/'wdl.csv').open())}
brazil={r['ref']:int(r['played']) for r in csv.DictReader((root/'brazil.csv').open())}
assert len(brazil)==60 and Counter(brazil.values())=={38:40,19:20}
for ref,played in wdl.items():
    assert played>=8 and ref in sources
new_sources = json.loads((root/'registers.json').read_text())
registers = {r['ref']:new_sources[r['source']] for r in csv.DictReader((root/'registers.csv').open())}
panel_games = {r['ref']:int(r['played']) for r in csv.DictReader((root/'panels.csv').open())}
norway = {ref:(day,w+d+l) for v in json.loads((root/'norway.json').read_text()).values()
          for ref,_,day,w,d,l in v['table'] if ref}
ap = json.loads(regional('research/afc-east/region.json'))['performance']
raw = {(club,code,group):ref for ref,club,code,group in db.execute(
    "select ref,raw_id,competition,subgroup from observation where edition='2025/26' and ref like 'afc-east:%'")}
for row in ap:
    if row['edition']=='2025/26':
        ref = raw[row['club_id'],row['competition_id'],row['group']]
        panel_games[ref]=row['played']
season_refs = {ref:(key,v['bound']) for key,v in json.loads((root/'seasons.json').read_text()).items()
               for ref in v['refs']}
season_rows = {r:(c+' '+ed) for r,c,ed in db.execute('select ref,competition,edition from observation')}
regional_tables = defaultdict(list)
with (root/'europe.csv').open() as f:
    for v in csv.DictReader(f):
        regional_tables[v['start'],v['pool']].append((v['id'],*[int(v[k]) for k in ('wins','draws','losses')]))
individual = {r['id']:r for r in json.loads((root/'uefa-individual.json').read_text())}
expansion = prior_fields(json.loads((root/'expansion-history.json').read_text()))
assert locks == payload('eloRatingsV8')
old = payload('eloGlobalV9','79a5e89eca764674797f60d3528ccb7025042d62')
from subprocess import check_output
old_conditional = {r['id'] for r in csv.DictReader(check_output(['git','show','79a5e89e:research/elo150/uefa-conditional.csv'],text=True).splitlines())}
with (root/'uefa-admission-handoff.csv').open() as f:
    unresolved = {r['id'] for r in csv.DictReader(f)}
assert unresolved <= old_conditional and len(unresolved)==16
uefa_added = old_conditional-unresolved
assert len(uefa_added)==53
previous = payload('eloGlobalV9','1837b786')
for col,start in enumerate(['2026-01-01','2026-07-01']):
    before = {i:v[col] for i,v in old.items() if v[col] is not None}
    after = {i:v[col] for i,v in live.items() if v[col] is not None}
    assert before.items() <= after.items()
    assert after.keys()-before.keys() == {i for s,i in expansion if s==start} | (uefa_added if col else set())
    previous_cells = {i:v[col] for i,v in previous.items() if v[col] is not None}
    assert previous_cells.items() <= after.items()
    assert after.keys()-previous_cells.keys() == (uefa_added if col else set())
    print('PASS',start,len(after)-len(before),'additional openings, all earlier ratings preserved')
groups = defaultdict(list)
for col,start in enumerate(['2026-01-01','2026-07-01']):
    seen = set()
    used = Counter()
    inferred_centres = defaultdict(set)
    movers = 0
    for code,field in domestic[start].items():
        assert field['sources'] and (field['known'] is None or field['known']<start)
        ratings = [locks[i][col] if i in locks else live[i][col] for i in field['ids']]
        assert None not in ratings and len(set(ratings))>=3,code
    for (s,i),r in index.items():
        if s!=start:
            continue
        method = r['method']
        if int(r['tableGames']):
            assert r['formBound'] and r['formBound']<start
            if r['evidence'] not in ('AFC25','BRA25','I3-form','UEFA-form','UEFA-carry'):
                assert col==1 and r['formBound']=='2026-06-30'
        else:
            assert not r['formBound']
        if r['cupRefs']:
            for ref in r['cupRefs'].split('|'):
                code,n=ref.split(':')
                day,h,a,*_=cups[code]['rows'][int(n)]
                assert i in (h,a) and day<start and (day,h)!=('2026-05-07','3cc7ceaa8aa5b4a61ea0')
                used[ref]+=1
        if (s,i) in expansion:
            host,depth,ref,bound = expansion[s,i]
            assert r['host']==host and method=='evidence' and not r['cupRefs']
            if int(r['tableGames']):
                assert col and r['evidence'] in ('I3-form','register-previous')
                if r['evidence']=='I3-form':
                    assert r['priorRef'].startswith(host+'.')
            else:
                assert r['evidence']=='I3-peer' and (r['priorRef'],r['bound'])==(ref,bound)
                if r['tier']:
                    assert int(r['tier'])==depth
        if r['evidence']:
            assert r['bound'] and r['bound']<start
            if r['evidence']=='I3':
                field=domestic[start][r['priorRef']]
                assert i in field['ids'] and field['known']==r['bound']
            elif r['evidence']=='I3-peer':
                assert (s,i) in expansion and not int(r['tableGames'])
            elif r['evidence']=='UEFA-individual':
                item=individual[i]
                assert col and r['region'].startswith('UEFA') and r['host']==item['host']
                assert r['priorRef']==i and r['bound']==item['known'] and not int(r['tableGames'])
                assert item['url'].startswith('https://') and item['detail']
                assert db.execute('select name from club where id=?',(i,)).fetchone()[0]==item['label']
            elif r['evidence']=='I1-January':
                assert col and r['bound']=='2026-01-01' and r['region'].startswith('UEFA')
                assert (r['host'],r['priorRef'])==january[i][::2]
            elif r['evidence'] in ('I3-form','UEFA-form','UEFA-carry'):
                carry = r['evidence']=='UEFA-carry'
                if carry:
                    jan=index['2026-01-01',i]
                    assert col and jan['evidence']=='UEFA-form' and jan['priorRef']==r['priorRef']
                    assert r['formBound']==r['bound']=='2025-12-31'
                    assert not any(i==t[0] for (date,_),panel in regional_tables.items() if date==start for t in panel)
                    table=regional_tables['2026-01-01',r['priorRef']]
                elif r['evidence']=='UEFA-form':
                    assert r['formBound']==r['bound']==('2025-12-31' if col==0 else '2026-06-30')
                    table=regional_tables[start,r['priorRef']]
                else:
                    table=forms[start+' '+r['priorRef']]['table']
                games = int(r['tableGames'])
                (_,w,d,l), = [row for row in table if row[0]==i]
                assert w+d+l==games
                # Recover the implied prior independently. A promoted
                # champion must share its former peers' original centre.
                if not r['cupRefs'] and method!='bridge':
                    score = (3*w+d)/games
                    scores = [(3*x+y)/(x+y+z) for _,x,y,z in table]
                    pct = sum((v<score)+.5*(v==score) for v in scores)/len(scores)
                    z = NormalDist().inv_cdf(max(.05,min(.95,pct)))
                    offset = round(audit[start]['spread']*z*games/(games+12)*(.5 if carry else 1))
                    inferred_centres[r['priorRef']].add(int(r['estimate'])-offset)
                    movers += r['tier']!=r['priorRef'].split('.')[1]
            else:
                assert sources[r['priorRef']][0]==i
                if r['evidence']=='season-prior':
                    ref = r['priorRef']
                    assert season_refs[ref]==(season_rows[ref],r['bound'])
                if r['evidence']=='season-2025':
                    assert season_rows[r['priorRef']].endswith(' 2025') and r['bound']=='2025-12-31'
                if r['evidence'].startswith('register-'):
                    src = registers[r['priorRef']]
                    assert r['evidence']=='register-'+src['kind']
                    expected = '2026-06-30' if src['kind'] in ('previous','spring') else '2025-12-31'
                    assert r['bound']==src.get('date',expected)
                if r['evidence']=='NFF-match':
                    assert col==1 and norway[r['priorRef']]==(r['bound'],int(r['tableGames']))
                elif r['evidence']=='BRA25':
                    assert int(r['tableGames'])==brazil[r['priorRef']]
                elif int(r['tableGames']) and r['evidence']!='AFC25':
                    assert col==1 and int(r['tableGames'])==wdl.get(r['priorRef'],panel_games.get(r['priorRef']))
        if i in locks:
            assert method=='locked' and float(r['estimate'])==locks[i][col]
        elif ((s,i) in blocked or i in reviews) and (s,i) not in resolved:
            assert method=='withheld' and not r['estimate']
            continue
        elif method=='staged':
            assert (s,i) in members and (s,i) not in dated
        else:
            assert live[i][col]==float(r['estimate'])
            seen.add(i)
            if method=='dated':
                assert (s,i) in dated
            elif method=='continental':
                assert r['cupRefs']
            elif method in ('evidence','domestic'):
                assert r['evidence']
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
    assert len(used)==[194,473][col] and set(used.values())=={2}
    assert movers>0 and all(len(v)==1 for v in inferred_centres.values()),inferred_centres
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
