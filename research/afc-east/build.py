"""Build a standalone research overlay. Never edit the shipping R6 pack."""
import csv, hashlib, json, re, sys, uuid
from pathlib import Path
from collections import Counter, defaultdict

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DB = ROOT/'src/engine/club/global/database.json'
R6 = json.loads(DB.read_text())
DATE = '2026-12-27'
def check(ok, *detail):
    if not ok:
        raise ValueError(detail)

def unique(rows, key):
    result = {key(row): row for row in rows}
    check(len(rows) == len(result), 'duplicate', key)
    return result

def key(c):
    return c['association_code'], c['canonical_name']

base = unique(R6['clubs'], key)
crosswalk = json.loads((HERE.parent/'global-clubs/id-crosswalk.json').read_text())
for c in base.values():
    check(crosswalk[c['seed_id']] == c['club_id'], c)
nations = ''.join(f.read_text() for f in (ROOT/'src/data/nations').glob('*.ts'))
codes = set(re.findall(r"mkNation\('[^']+',\s*'[^']+',\s*'([^']+)'", nations))
renames = list(csv.reader((HERE/'identities.tsv').open(), delimiter='\t'))
aliases = {(a,n):k for a,n,k in renames}
check(len(aliases)==len(renames), 'duplicate alias')
used = set()
editions = list(map(json.loads,(HERE/'editions.jsonl').read_text().splitlines()))
unique(editions, lambda x:(x['id'],x['e'],x['g']))
depth = dict(JPN=4,KOR=4,CHN=3,THA=2,MAS=2,IDN=2,VIE=2,AUS=1)
sources, clubs, memberships, venues, coverage = {}, {}, [], [], []
existing = {(r['competition_id'],r['edition'],r['club_id']):r for r in R6['memberships']}
output = HERE/'region.json'
prior = json.loads((HERE/'id-lock.json').read_text())
locked = {key(c):c for c in prior}
def identify(a,n):
    if n in ['Auckland FC','Wellington Phoenix']: a='NZL'
    if n=='DPMM': a='BRU'
    if n.startswith('澳门'): a='MAC'
    if (a,n) in aliases:
        used.add((a,n))
        n=aliases[a,n]
    if (a,n) in clubs:
        return clubs[a,n]
    original=base.get((a,n))
    seed='gc_'+str(uuid.uuid5(uuid.NAMESPACE_URL,'footballsim:afc-east:'+a+':'+n))
    cid=hashlib.sha256(('footballsim-global-v1:'+seed).encode()).hexdigest()[:20]
    if original:
        seed,cid=original['seed_id'],original['club_id']
    elif (a,n) in locked:
        seed,cid=locked[a,n]['seed_id'],locked[a,n]['club_id']
    kind='senior_candidate'
    if re.search(r' (B|II|Reserves|Second|Satellite A)$|Jeonbuk Hyundai Motors N|Deren-2',n):
        kind='reserve'
    if re.search(r' Youth$| Academy$|U-?\d\d|Development (Club|Team)|Young Lions',n):
        kind='development_review'
    check(a in codes or a=='NMI',a)
    row=dict(association_code=a,canonical_name=n,club_id=cid,seed_id=seed,
             club_kind=original['club_kind'] if original else kind,
             confederation_id='OFC' if a=='NZL' else 'AFC',
             identity_status='r6' if original else 'unmapped_nation' if a=='NMI' else 'candidate',
             strength_rating=None,rating_status='not_sourced')
    clubs[a,n]=row
    return row

def source(url):
    check(url.startswith('https://'),url)
    sid='east_'+hashlib.sha256(url.encode()).hexdigest()[:12]
    sources[sid]=dict(url=url,accessed_at=DATE,source_kind='official' if 'www.jfl.or.jp/' in url else 'secondary')
    return sid

for x in editions:
    comp,edition,group,tier=x['id'],x['e'],x['g'],x['t']
    host=comp[:3].upper()
    level=depth.get(host,1)
    role='parallel' if tier is None else 'feeder' if tier>level else 'target'
    if comp in ('jpn_jfl_cup','jpn_vision1','jpn_vision23','kor_k5_championship','bhu_qualifier'):
        role='special'
    sid=source(x['url'])
    common=dict(competition_id=comp,edition=edition,group=group)
    check(len(x['teams'])==x['n']>0,common)
    active=0
    for team in x['teams']:
        name,city,stadium,capacity,local,status=team+[None]*(6-len(team))
        check(name.strip()==name and name and not re.search('[†�{}?^]',name),name)
        club=identify(host,name)
        cid=club['club_id']
        before=existing.get((comp,edition,cid))
        ids=[sid]
        if status=='annulled' and x.get('additional'):
            ids.append(source(x['additional']))
        active+=not status
        memberships.append(dict(**common,club_id=cid,source_name=name,local_name=local,
            source_ids=ids,entry_stage='membership',status=status or 'listed',
            known_by=before['known_by'] if before else DATE,
            cutoff_basis=before['cutoff_basis'] if before else 'retrospective_observation',
            action='reference' if before else 'stage'))
        if stadium:
            capacity=capacity or None
            check(capacity is None or 0<capacity<150000,team)
            venues.append(dict(**common,club_id=cid,location=city,stadium=stadium,capacity=capacity,source_id=sid))
    coverage.append(dict(**common,host=host,tier=tier,role=role,phase=1 if host in depth else 2,
                         source_id=sid,locator=x['loc'],source_rows=x['n'],listed=active))
check(used==set(aliases),'unused aliases',set(aliases)-used)
unique(memberships,lambda r:(r['competition_id'],r['edition'],r['club_id']))
unique(list(clubs.values()),lambda c:c['club_id'])
unique(list(clubs.values()),lambda c:c['seed_id'])
check(set(locked)<=set(clubs),'identity removed without review')
for k,c in locked.items():
    check(c['club_id']==clubs[k]['club_id'] and c['seed_id']==clubs[k]['seed_id'],k)
for c in clubs.values():
    check(c['identity_status']=='r6' or c['club_id'] not in crosswalk.values(),c)
for comp,n in [('jpn_j1',20),('kor_kleague1',12),('chn_csl',16)]:
    ids={r['club_id'] for r in memberships if r['edition']=='2025' and r['competition_id']==comp}
    check(len(ids)==n and ids=={k[2] for k in existing if k[:2]==(comp,'2025')},comp)
normal={(x['competition_id'],x['edition']) for x in coverage if x['role'] in ('target','feeder','parallel')}
unique([r for r in memberships if (r['competition_id'],r['edition']) in normal],
       lambda r:(r['edition'],r['club_id']))
evidence=json.loads((HERE/'evidence.json').read_text())
nominations=[]
elite={r['club_id']:r['qualification_id'] for r in R6['qualifications']
       if r['source_ids']=='afc27' and r['club_id'] in {c['club_id'] for c in clubs.values()}}
for target,stage,a,n,route in csv.reader((HERE/'nominations.tsv').open(),delimiter='\t'):
    club=clubs[a,aliases.get((a,n),n)]
    cid=club['club_id']
    ref={'afc_acle':'edition183','afc_acl2':'edition181','afc_acgl':'edition182'}[target]
    nominations.append(dict(target_competition_id=target,target_edition='2026/27',
                            entry_stage=stage,club_id=cid,qualification_route=route,
                            source=ref,known_by=DATE,r6_qualification_id=elite.get(cid)))
unique(nominations, lambda r:r['club_id'])
check(len(elite)==16 and set(elite)=={r['club_id'] for r in nominations
                                     if r['target_competition_id']=='afc_acle' and
                                     (r['entry_stage']!='preliminary' or r['qualification_route'] in ('acl2_holder','league_1'))},'elite')
check(all(not x['primary'] or x['primary'] in evidence['references'] for x in evidence['cups']),'cup references')
# Domestic performance measures retain their own evidence. Never use as R6 Elo.
indexed=unique(memberships,lambda r:(r['competition_id'],r['edition'],r['group'],r['source_name']))
performance=[]
balances=defaultdict(Counter)
for comp,e,g,n,p,w,d,l in csv.reader((HERE/'results.tsv').open(),delimiter='\t'):
    row=indexed[comp,e,g,n]
    p,w,d,l=map(int,(p,w,d,l))
    check(p==w+d+l and p>0 and min(w,d,l)>=0,(comp,n))
    balances[comp,e,g].update(w=w,l=l,d=d)
    performance.append(dict(competition_id=comp,edition=e,group=g,club_id=row['club_id'],
        played=p,wins=w,draws=d,losses=l,points_per_game=round((3*w+d)/p,4),
        known_by=DATE,source_id=row['source_ids'][0]))
unique(performance,lambda r:(r['competition_id'],r['edition'],r['club_id']))
check(all(v['w']==v['l'] and v['d']%2==0 for v in balances.values()),'unbalanced table')
for x in coverage:
    group=[r for r in memberships if all(r[k]==x[k] for k in ('competition_id','edition','group'))]
    x['venues']=sum(1 for v in venues if all(v[k]==x[k] for k in ('competition_id','edition','group')))
    x['r6_references']=sum(r['action']=='reference' for r in group)
    x['status']='source_list_only' if x['host']!='NMI' else 'no_nation_mapping'
    x['eligibility']='not_inferred'
check({c['club_id'] for c in clubs.values() if c['identity_status']=='r6'}==
      {c['club_id'] for c in R6['clubs'] if c['association_code'] in {x['host'] for x in coverage}
       or c['canonical_name']=='Auckland FC'},'R6 reconciliation')
boundaries=json.loads((HERE/'boundaries.json').read_text())
check(set(boundaries['phase1'])==set(depth),'phase 1')
check({r['host'] for r in coverage}==set(depth)|(set(boundaries['phase2'])-{'PAK'}),'scope')
for host,policy in boundaries['phase1'].items():
    check(set(policy['references'])<=set(evidence['references']),host)
    check({r['tier'] for r in coverage if r['host']==host and r['role'] in ('target','feeder')}
          ==set(range(1,(policy['feeder'] or policy['depth'])+1)),host)
for a,n,m in boundaries['identity_review']:
    for label in (n,m):
        clubs[a,label]['identity_status']='hold'
by_id={c['club_id']:c for c in clubs.values()}
for r in memberships:
    c=by_id[r['club_id']]
    if c['identity_status'] in ('hold','unmapped_nation') or c['club_kind'] in ('reserve','development_review'):
        r['action']='overlay_only'
    if r['status']!='listed':
        r['action']='archive'
counts=Counter(r['identity_status'] for r in clubs.values())
print(counts,len(memberships),'memberships',len(venues),'venues',len(sources),'sources')
print('Unmatched R6', [n for a,n in base if a in {x['host'] for x in coverage} and (a,n) not in clubs])
data=dict(schema='afc-east-research-v1',base_sha256=hashlib.sha256(DB.read_bytes()).hexdigest(),
          evidence=evidence,performance=performance,nominations=nominations,clubs=list(clubs.values()),memberships=memberships,venues=venues,sources=sources)
stage_ids={r['club_id'] for r in memberships if r['action']=='stage'}
manifest=dict(as_of=DATE,actions=Counter(r['action'] for r in memberships),
              new_r6_candidates=sum(by_id[c]['identity_status']=='candidate' for c in stage_ids),
              competition_editions=len({(x['competition_id'],x['edition']) for x in coverage}),
              venues_with_capacity=sum(v['capacity'] is not None for v in venues),boundaries=boundaries,performance_rows=len(performance),observed_ratings=0,crest_assets=0,nominations=len(nominations),cups=len(evidence["cups"]),clubs=len(clubs),identities=counts,memberships=len(memberships),
              referenced=sum(r['action']=='reference' for r in memberships),venues=len(venues),
              venues_clubs=len(set(r['club_id'] for r in venues)),sources=len(sources),coverage=coverage)
for path,doc in [(output,data),(HERE/'coverage.json',manifest)]:
    blob=json.dumps(doc,ensure_ascii=False,separators=(',',':'))+'\n'
    if '--check' in sys.argv:
        check(path.read_text()==blob,'stale',path)
    else:
        path.write_text(blob)
