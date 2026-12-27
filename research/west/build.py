"""Run from any directory with Python 3.10+. Offline data build only."""
from pathlib import Path
import collections as co, json, re, hashlib, unicodedata, urllib.parse, sys
here=Path(__file__).resolve().parent
root=here.parents[1]
base=root/'club-data/c0-18'
engine=root/'src/engine/club'
def read(path):return json.loads(path.read_text())
depth=dict(ENG=8,GER=5,FRA=5,ESP=5,ITA=4,POR=4,NED=5,BEL=4,SUI=4,AUT=3)
dates=['2026-01-01','2026-07-01']
regional=[]
for filename in ('regional-final','swiss','territories','followup','regional','allocations','districts'):
    regional.extend(read(here/(filename+'.json')))
pools=read(here/'sources.json')+regional
exclusions=[]
for g,n,date,event in read(here/'exits.json'):
    d,div=g.split('/')
    a,=[a for a in pools if a['date']==d and a['division']==div and n in a['names']]
    if date<=d:
        exclusions.append(dict(group=g,name=n,date=date,event=event,source=a['source']))
        a['names'].remove(n)
parents=read(engine/'reserveIdentities.json')
profiles={k:v for f in sorted((root/'club-data/profiles/records').glob('*.json')) for k,v in read(f).items()}
venues=read(root/'club-data/profiles/verified-grounds.json')
clubs={}
index=co.defaultdict(set)
members=[]
used={}
sources={}
inventory={}
ratings={}
def key(c,n):
    n=unicodedata.normalize('NFKD',n.lower()).encode('ascii','ignore').decode()
    n=re.sub(r'\(res\)|\bu-?23$|\bm-21$|\bu-21$', ' ii',n)
    n=re.sub(r"\b([a-z])\.\s*([a-z])\.",r"\1\2",n)
    n=re.sub(r'\b(?:18\d\d|19\d\d|fc|cf|sc|sv|vv|as|us|ud|cd|ac|fk|sk|vfb|vfl|ssc|kv|ksv|rc|af|football club)\b','',n)
    return c,re.sub('[^a-z0-9]','',n) or n.strip() or 'empty'
def register(c,id,n):
    if id in clubs:assert clubs[id]['country']==c
    else:clubs[id]=dict(country=c,name=n)
    index[key(c,n)].add(id)
def group(date,div,source,kind,tag,count):
    id=date+'/'+div
    assert id not in sources and count>0 and source
    sources[id]=dict(source=source,evidence=kind,origin=tag,count=count)
    return id
def member(g,id,name,ground=None):
    d,div=g.split('/')
    assert (d,id) not in used,(g,id,name,used.get((d,id)))
    used[d,id]=div
    row=dict(group=g,id=id,label=name)
    if ground:row['venueReference']=ground
    members.append(row)
for d in dates:
    inventory[d]={}
    for p in sorted((base/d/'core').glob('*.json')):
        c=p.stem[:3]
        if c not in depth:continue
        pack=read(p)
        league=re.match(r'^\w{3}\.\d',p.stem)
        for id,x in pack['clubs'].items():
            register(c,id,x['name'])
            if x.get('elo') is not None:
                ratings.setdefault(id,{})[d]={k:v for k,v in x.items() if k.startswith('elo')}
        if not league:continue
        assert pack['competition']==p.stem and pack['start']==d
        g=group(d,p.stem,pack['source'],pack['membershipEvidence'],str(p.relative_to(root)),len(pack['clubs']))
        for id,x in pack['clubs'].items():member(g,id,x['name'])
    for c in depth:
        reserve=[x for x in read(base/d/'reserve.json')['clubs'] if x['association']==c]
        inventory[d][c]=dict(fallback=len(reserve),outsideLeague=[x['id'] for x in reserve if (d,x['id']) not in used])
        for x in reserve:register(c,x['id'],x['name'])
for id,x in profiles.items():
    if x['association'] in depth:register(x['association'],id,x['name'])
german=read(engine/'oberligaMembers.json')
refs=[line for line in (root/'R3-OBERLIGA.md').read_text().splitlines() if 'fussball.de/spieltag/' in line]
assert len(refs)==len(german[0])==len(german[1])==14
for t,d in enumerate(dates):
    for ref,names in zip(refs,german[t]):
        div='GER.5.'+ref.split('|')[1].strip().lower().replace(' ','-')
        g=group(d,div,re.findall(r'\((https://www.fussball.de/[^)]+)\)',ref)[t],'retrospective_only','src/engine/club/oberligaMembers.json',len(names))
        for n in names:
            id='r3-GER.5-'+urllib.parse.quote(n,safe="~()*!.'-_")
            register('GER',id,n)
            member(g,id,n)
existing=set(clubs)
aliases=read(here/'aliases.json')
def identity(c,n,div):
    label=aliases.get(div+'|'+n,aliases.get(c+'|'+n,n))
    k=key(c,label)
    assert k[1]!='empty',(div,n)
    if len(index[k])==1:return next(iter(index[k]))
    if len(index[k])>1:
        exact=[i for i in index[k] if clubs[i]['name']==label]
        assert len(exact)==1,(k,n,[(i,clubs[i]) for i in index[k]])
        return exact[0]
    return 'west-'+c+'-'+hashlib.sha256(('|'.join(k)).encode()).hexdigest()[:20]
for a in sorted(pools,key=lambda a:(a['date'],a['division'])):
    div=a['division']
    c=div[:3]
    g=group(a['date'],div,a['source'],'retrospective_only','regional' if a in regional else 'season table',len(a['names']))
    for n in a['names']:
        id=identity(c,n,div)
        if id not in clubs:register(c,id,aliases.get(div+'|'+n,aliases.get(c+'|'+n,n)))
        member(g,id,n,a.get('grounds',{}).get(n))
        if n in a.get('registration',{}):
            club,ground=a['registration'][n]
            members[-1]['federationRegistration']=dict(club=club,ground=ground)
        if n in a.get('associations',{}):members[-1]['regionalAssociation']=a['associations'][n]

# Do not infer an individual licence or cup entry from observed membership.
# Snapshot IDs remain authoritative even if the same spelling has multiple IDs.
reviewNames=read(here/'family-review.json')
reviewed=read(here/'reviewed.json')
def family(i):
    if i in reviewed:
        row=reviewed[i]
        assert row['name']==clubs[i]['name']
        return dict(status='matched',**row)
    if i in parents:return dict(status='registry',**parents[i])
    n=clubs[i]['name']
    country=clubs[i]['country']
    hint=reviewNames.get(country,{}).get(n)
    if hint:
        candidates=sorted(j for j in index[key(country,hint)] if clubs[j]['name']==hint and j in active)
        assert candidates,(country,n,hint)
        return dict(status='review',possibleParents=candidates)
    suffix=r'\s+(?:II|III|"?[BC]"?|M-?21|U-?2[13]|Amat\.|Amateure|II \(Amateure\)|\(res\)|\(2\)|1b|Reserves|Juniors)$'
    stem=re.sub(suffix,'',n,flags=re.I)
    if clubs[i]['country']=='FRA':stem=re.sub(' 2$','',stem)
    if n.startswith('Jong '):stem=n[5:]
    if n in ('Sporting Atlético','Atlético Levante','Deportivo Aragón','Milan Futuro','Ajax (amateurs)','Junge Wikinger Ried','LASK Amateure OÖ'):
        return dict(status='review')
    if stem==n:return dict(status='unclassified')
    ids=sorted(index.get(key(clubs[i]['country'],stem),set()).intersection(active)-{i})
    return dict(status='review',possibleParents=ids)
paths=read(here/'pathways.json')
assert set(paths)==set(depth)
for a in pools:
    if 'correction' in a:sources[a['date']+'/'+a['division']]['correction']=a['correction']
continuity=read(here/'continuity.json')
# These redirects apply only to the two dated memberships. Keep raw pack IDs.
trophy_reviews=read(here/'cups/identities.json')['clubs']
for review in trophy_reviews.values():
    jan,jul=review['january'],review['july']
    assert used[dates[0],jan]==review['from'] and used[dates[1],jul]==review['to']
    if jan!=jul:
        assert jul not in continuity
        continuity[jul]=jan
for alias,target in continuity.items():
    assert target not in continuity and clubs[target]['country']==clubs[alias]['country']
    assert all((d,alias) in used or (d,target) in used for d in dates)
seen=set()
for m in members:
    slot=(m['group'][:10],continuity.get(m['id'],m['id']))
    assert slot not in seen,slot
    seen.add(slot)
ids=sorted({m['id'] for m in members})
active=set(ids)
registry={}
for i in ids:
    p=profiles.get(i,{})
    f=family(i)
    r=registry[i]=dict(**clubs[i],family=f,original=i in existing)
    if i in ratings:r['ratingEvidence']=ratings[i]
    if 'providerGrounds' in p:r['profileGrounds']=p['providerGrounds']
    if i in venues['clubs']:r['venueHistory']=venues['clubs'][i]
    fallback=f.get('parent') if f['status']=='registry' or f.get('kind') in ('B','C') else None
    crest=next((x for x in [i,fallback] if x and profiles.get(x,{}).get('crest') and (base/'crests'/(x+'.'+profiles[x]['crest'])).is_file()),None)
    if crest:r['crestReference']='club-data/c0-18/crests/'+crest+'.'+profiles[crest]['crest']
    r['continuityId']=continuity.get(i,i)
    r['placements']={d:used[d,i] for d in dates if (d,i) in used}
for review in trophy_reviews.values():
    if 'displayName' in review:
        registry[review['july']]['identityNote']=dict(
            displayName=review['displayName'],source=review['source'],
            scope='2026 membership only, exclude predecessor history and assets')
# The July core uses an obsolete namesake. Preserve both original pack IDs.
registry['c71abb7cb66162cd1f26']['identityNote']=dict(
    displayName='SV Tasmania Berlin',source=paths['GER']['references'][-1],
    scope='2026 promotion only, no merger with the dissolved club')
for g,x in sources.items():
    date,div=g.split('/')
    c,t,*region=div.split('.')
    assert c in paths and 1<=int(t)<=depth[c]+1
    x.update(tier=int(t),role='feeder' if int(t)>depth[c] else 'league',policy=c)
    assert x['source'].startswith('https://') and not re.search(r'\s',x['source'])
    x['baseline']='core' if x['origin'].startswith('club-data/') else 'feeder' if x['origin'].startswith('src/') else None
    if not x['baseline']:x['eligibility']='membership-only'
for r in members:
    g=r['group']
    if sources[g]['role']=='feeder':
        r['eligibility']=dict(promotion=None,licence=None,cup=None,review=['regional allocation','sporting result','licence','team status'])
        if registry[r['id']]['family']['status']!='unclassified':r['eligibility']['review'].append('parent and reserve rules')
    assert r['label'].strip() and not re.search(r'【|】|\|\||…|\(Gr\.\)',r['label'])
history={}
for i,r in registry.items():
    for date,division in r['placements'].items():
        history.setdefault(r['continuityId'],{})[date]={'id':i,'division':division}
# Evidence is isolated from the engine and from actual eligibility flags.
gates=read(here/'licensing.json')
assert gates.keys()==paths.keys()
for country,gate in gates.items():paths[country]['licensing']=gate
v8path=engine/'eloRatingsV8.json'
v8=read(v8path)
exceptions={r['id']:r['approved'] for r in read(root/'ELO-V8-EXCEPTIONS.json')}
for i,r in registry.items():
    if i in v8:
        assert i not in exceptions or exceptions[i]==v8[i]
        r['v8Reference']={d:t for t,d in enumerate(dates) if d in r['placements']}
        if i in exceptions:r['ownerException']=True
    f=r['family']
    if f['status']=='matched' and f.get('parent'):
        f['parentByDate']={d:history[f['parent']][d]['id'] for d in r['placements']}
for i,decisions in read(here/'decisions.json').items():
    r=registry[i]
    for d,entry in decisions.items():
        assert r['name']==entry['name'] and d in r['placements']
    r['licensingDecision']=decisions
for i,by_date in read(here/'licence-supplement.json').items():
    decisions=registry[i].setdefault('licensingDecision',{})
    assert not decisions.keys() & by_date.keys()
    decisions.update(by_date)
for i,by_date in read(here/'rating-supplement.json').items():
    assert by_date.keys() <= registry[i]['placements'].keys()
    registry[i]['ratingObservations']=by_date
for i,record in read(here/'evidence.json').items():
    assert not registry[i].keys() & record.keys()
    registry[i].update(record)
supplement=read(here/'venue-supplement.json')
for m in members:
    k=m['group'][:10]+'/'+m['id']
    if k in supplement:m['venueObservation']=supplement.pop(k)
assert not supplement
grounds=read(here/'grounds.json')
for m in members:
    k=m['group']+'/'+m['id']
    if k in grounds:m['seasonGround']=grounds.pop(k)
assert not grounds
initial=read(here/'initial-review.json')
assert len(set(initial))==166 and set(initial)<=reviewed.keys()
excludedReview={i:r for i,r in reviewed.items() if i not in registry}
assert all(r.get('excluded') for r in excludedReview.values())
for g,n,date,event in read(here/'exits.json'):
    if date>g[:10]:
        row,=[r for r in members if r['group']==g and r['label']==n]
        row['retrospectiveExit']={'date':date,'event':event}
assert len(used)==len(members)
assert co.Counter(m['group'] for m in members)=={g:x['count'] for g,x in sources.items()}
assert all((d,i) in used for i in ids for d in registry[i]['placements'])
def summary(d,c):
    levels={}
    for t in range(1,depth[c]+2):
        groups=[x for g,x in sources.items() if g.startswith(d+'/'+c+'.') and x['tier']==t]
        assert groups,(d,c,t)
        levels[t]=dict(divisions=len(groups),members=sum(x['count'] for x in groups),baselineCore=sum(x['count'] for x in groups if x['baseline']=='core'),baselineFeeders=sum(x['count'] for x in groups if x['baseline']=='feeder'))
    rows=[m for m in members if m['group'].startswith(d+'/'+c+'.')]
    def missing(test):
        return [m['id'] for m in rows if not test(registry[m['id']],m)]
    gaps=dict(licence=missing(lambda r,m:d in r.get('licensingDecision',{})),
              v8=missing(lambda r,m:d in r.get('v8Reference',{})),
              crestFile=missing(lambda r,m:'crestReference' in r),
              listedVenue=missing(lambda r,m:'venueReference' in m or 'seasonGround' in m or 'venueObservation' in m))
    return dict(target=depth[c],feeder=depth[c]+1,levels=levels,
                missingEvidence={k:len(v) for k,v in gaps.items()},**inventory[d][c])
counts={d:{c:summary(d,c) for c in depth} for d in dates}
restore={c+'.'+str(t):counts[dates[1]][c]['levels'][t]['members'] for c in depth for t in range(1,depth[c]+1) if counts[dates[0]][c]['levels'][t]['baselineCore'] and not counts[dates[1]][c]['levels'][t]['baselineCore']}
assert restore=={'AUT.3':63,'FRA.4':49,'ITA.4':162,'NED.4':36,'SUI.3':18,'SUI.4':48},restore
assert [counts[d]['GER']['levels'][5]['baselineFeeders'] for d in dates]==[237,239]
assert all(counts[d]['ESP']['levels'][5]['members']==324 for d in dates)
assert all(counts[d]['ENG']['levels'][9]['divisions']==16 for d in dates)
# Unused baseline profiles are not admissions. A club returning to a known
# division can be looked up without regenerating its ID or copying its rating.
byname=co.defaultdict(list)
for i in ids:byname[key(clubs[i]['country'],clubs[i]['name'])].append(i)
review=[v for v in byname.values() if len(v)>1]
manifest=dict(baseline='7d6f040e7082b99aa8d408fa73085753cd652aa0',finalArchiveMatch=None,
              readyForSimulation=False,scope='observed membership, not certified admissions',coverage=counts,
              julyRestored=restore,clubs=len(ids),newIds=sum(i not in existing for i in ids),memberships=len(members),
              divisions=len(sources),feederRows=sum(x['count'] for x in sources.values() if x['role']=='feeder'),
              addedRows=sum(x['count'] for x in sources.values() if x['baseline'] is None),
              venueObservations=sum('venueReference' in m or 'seasonGround' in m or 'venueObservation' in m for m in members),
              licensingRecords=sum(len(c.get('licensingDecision',{})) for c in registry.values()),
              seasonGrounds=sum('seasonGround' in m for m in members),
              supplementaryRatings=sum(len(r) for c in registry.values() for r in c.get('ratingObservations',{}).values()),
              capacities=sum(bool(m.get('seasonGround',{}).get('capacity') or m.get('venueObservation',{}).get('capacity')) for m in members),
              registrations=sum('federationRegistration' in m for m in members),
              initialReview=dict(decisions=len(initial),outsideScope=excludedReview),
              v8Sha256=hashlib.sha256(v8path.read_bytes()).hexdigest(),
              identicalCrests=sum(c.get('crestSource',{}).get('match')=='identical blob' for c in registry.values()),
              clubEvidence={k:sum(k in r for r in registry.values()) for k in ['ratingEvidence','profileGrounds','venueHistory','crestReference','crestSource','groundLead','eloFootball','archiveElo','ratingObservations','v8Reference','ownerException','licensingDecision']},
              families=dict(co.Counter(r['family']['status'] for r in registry.values())),continuityLinks=len(continuity),similarNames=[v for v in review if len({registry[i]['continuityId'] for i in v})>1],excluded=exclusions,
              outstanding=read(here/'gaps.json'))
provenance=dict(archiveElo='https://github.com/xgabora/Club-Football-Match-Data',groundLead='https://github.com/openfootball/clubs',
                v8Reference=str(v8path.relative_to(root)),ownerException='ELO-V8-EXCEPTIONS.json',
                researchOnly=['groundLead','archiveElo','eloFootball','ratingObservations','venueObservation','seasonGround','crestSource'],crestRights='unverified')
data=dict(schema=2,provenance=provenance,returnIndex=history,manifest='manifest.json',clubs=registry,groups=sources,policies=paths,memberships=members)
def emit(name,obj,indent=None):
    path=here/name
    payload=(json.dumps(obj,ensure_ascii=False,sort_keys=True,indent=indent,separators=None if indent else (',',':'))+'\n').encode()
    if '--check' in sys.argv:assert path.read_bytes()==payload,name+' is stale'
    else:path.write_bytes(payload)
    return hashlib.sha256(payload).hexdigest()
manifest['importSha256']=emit('west.json',data)
emit('manifest.json',manifest,2)
print(f'PASS {len(sources)} groups, {len(ids)} IDs, {len(members)} memberships, {len(continuity)} continuity links')
