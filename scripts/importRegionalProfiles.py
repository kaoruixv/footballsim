"""Import exact-ID I1 venue observations without modifying frozen engine or historical match records."""
import collections, json, pathlib, re, sqlite3, sys, unicodedata
ROOT=pathlib.Path(__file__).resolve().parents[1]
PROFILE=ROOT/'club-data/profiles'
HANDOFF=ROOT/'research/stadium152/verified-observation-handoff.json'
def read(path): return json.loads(path.read_text())
def store(path,value):
    data=json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n'
    if not path.exists() or path.read_text()!=data: path.write_text(data)
def shard(id): return id[:2] if re.fullmatch('[a-f0-9]{20}',id) else 'other'
def runtime_clubs():
    clubs={}; core=set(); top=set(); review=set()
    def add(id,name,association):
        if id in clubs:
            assert clubs[id]['association']==association,(id,clubs[id],association)
        else: clubs[id]=dict(id=id,name=name,association=association)
    for path in sorted(ROOT.glob('club-data/c0-18/*/core/*.json')):
        pack=read(path)
        for id,c in pack['clubs'].items():
            add(id,c['name'],c['association']); core.add(id)
            if pack['tier']==1 and pack['competition'].endswith('.1'):top.add(id)
            if c.get('profile',{}).get('identityReview'):review.add(id)
    base=ROOT/'src/engine/club'
    for fields in [read(base/'domesticExpansion.json'),read(base/'newZealand.json')['fields']]:
        for anchor in fields.values():
            for field in anchor.values():
                for c in field['clubs']:add(c['id'],c['name'],c['association'])
    for code,field in read(base/'south.json').items():
        for id,c in field['clubs'].items():add(id,c['name'],code.split('.')[0])
    for c in read(base/'global/database.json')['clubs']:add(c['club_id'],c['canonical_name'],c['association_code'])
    return clubs,core,top,review
BAD=re.compile(r'^(?:[-–—?]+|unknown|n/?a|none|tbd|tbc|various(?: grounds| venues)?|not (?:known|available|listed|confirmed)|multiple venues)$',re.I)
def label(value):
    if not isinstance(value,str):return None
    value=' '.join(value.split())
    return value if 0<len(value)<=200 and not BAD.fullmatch(value) and '<' not in value and '>' not in value else None

def observations(clubs,review):
    db=sqlite3.connect(ROOT/'research/db150/FootballSim-1.5.0.sqlite')
    q='''select i.club_id,c.association,r.raw_id,r.locator,r.edition,r.source,r.detail
         from reference r join identity i on i.raw_id=r.raw_id join club c on c.id=i.club_id
         where r.category='venue' and not exists(select 1 from held h where h.raw_id=r.raw_id)
         order by i.club_id,r.locator,r.edition,r.source'''
    grounds=collections.defaultdict(list); locations=collections.defaultdict(list)
    for id,association,raw,locator,edition,source,detail in db.execute(q):
        if id not in clubs or id in review or clubs[id]['association']!=association:continue
        if locator.startswith(('../club-data/profiles/','db150/geography/clubProfileObservations.json')) or not source.startswith('https://'):continue
        row=json.loads(detail)
        if row.get('club_id',raw) not in (raw,id):continue
        # League/match host is not necessarily a club's stadium.
        if locator.startswith('global-clubs/ofc/') and row.get('basis')!='listed_ground':continue
        if row.get('scope') not in (None,'listed_venue'):continue
        name=label(row.get('ground') or row.get('stadium') or row.get('venue'))
        locality=label(row.get('city') or row.get('location') or row.get('locality'))
        season=label(edition or row.get('edition'))
        common={'source':source,'referenceLocator':locator}
        if season:common['referenceEdition']=season
        if row.get('known_by'):common['referenceDate']=row['known_by']
        if name:
            g={'name':name,**common}
            if locality:g['listedLocation']=locality
            cap=row.get('capacity')
            if type(cap) is int and 0<cap<=150000:g['capacity']=cap
            lat,lon=row.get('latitude'),row.get('longitude')
            if type(lat) in (float,int) and type(lon) in (float,int) and -90<=lat<=90 and -180<=lon<=180:
                g['coordinates']=[lat,lon];g['coordinateSource']=source
            grounds[id].append(g)
        elif locality and locator.startswith('conmebol/archive.json'):
            locations[id].append({'location':locality,**common})
    return grounds,locations

def reduced(rows,keys,identity):
    # More informative exact duplicate observations may replace less specific
    # ones. Conflicts remain separate; never combine facts across sources.
    candidates=sorted(rows,key=lambda r:(-sum(k in r for k in keys),r['referenceLocator'],r.get('referenceEdition',''),r['source']))
    result=[]
    for r in candidates:
        if any(other[identity].casefold()==r[identity].casefold() and all(k not in r or other.get(k)==r[k] for k in keys) for other in result):continue
        result.append(r)
    return result

def coverage(records,core,top,old):
    verified=read(PROFILE/'verified-grounds.json')['venues']
    def venue_rows(c):return c.get('providerGrounds',[])+c.get('regionalGrounds',[])+[verified[g['venue']] for g in c.get('grounds',[])]
    def has_stadium(c):return bool(c.get('groundObservation') or venue_rows(c))
    def has_capacity(c):return any(g.get('capacity') for g in venue_rows(c))
    def has_location(c):return bool(c.get('city') or c.get('locationObservations') or any(g.get('city') or g.get('listedLocation') or g.get('coordinates') for g in venue_rows(c)))
    def count(ids):
        selected=[records[i] for i in ids]
        return {'clubs':len(selected),'foundingYear':sum('founded' in c for c in selected),'city':sum('city' in c for c in selected),
            'anyStadiumEvidence':sum(has_stadium(c) for c in selected),'anyCapacity':sum(has_capacity(c) for c in selected)}
    values=list(records.values())
    return {**old,**count(records),'coreClubs':len(core),'locationClubs':sum(has_location(c) for c in values),
        'coordinateClubs':sum(any(g.get('coordinates') for g in venue_rows(c)) for c in values),
        'regionalGroundClubs':sum(bool(c.get('regionalGrounds')) for c in values),
        'regionalLocationClubs':sum(bool(c.get('locationObservations') or any(g.get('listedLocation') for g in c.get('regionalGrounds',[]))) for c in values),
        'topFlight':count(top),'coreCoverage':count(core)}

def belarus(clubs):
    locator='research/artwork152/blr2-pass3/city-venue-research.json'
    data=read(ROOT/locator);membership=set()
    for start in data['anchors']:
        membership.update(read(ROOT/'club-data/c0-18'/start/'core'/(data['competition']+'.json'))['clubs'])
    assert membership=={r['id'] for r in data['rows']}
    for index,row in enumerate(data['rows']):
        c=clubs[row['id']]
        assert (c['name'],c['association'])==(row['name'],row['association'])
        assert row['citySource'].startswith('https://') and label(row['city'])
        c.setdefault('locationObservations',[]).append({'location':row['city'],'source':row['citySource'],'referenceLocator':locator+f'#rows/{index}/city','referenceEdition':'2026','referenceDate':data['researchDate']})
        for field,target in [('seasonListedGrounds','regionalGrounds'),('matchObservations','reportedGrounds')]:
            for gi,g in enumerate(row[field]):
                record={'name':g['name'],'listedLocation':g.get('city'),'country':g.get('country'),'source':g['source'],
                    'referenceLocator':locator+f'#rows/{index}/{field}/{gi}','referenceEdition':g.get('sourceSeason'),
                    'referenceDate':g.get('observedAt') or g.get('date'),'referenceScope':g['scope']}
                assert label(record['name']) and record['source'].startswith('https://')
                if 'capacity' in g:
                    assert type(g['capacity']) is int and 0<g['capacity']<=150000
                    record['capacity']=g['capacity']
                c.setdefault(target,[]).append({k:v for k,v in record.items() if v})

def add_stadium_handoff(clubs,review):
    # Add only gaps after the maintenance I1/Belarus workflow.
    # This file is the selected, independently audited observation handoff;
    # every such row is rebuilt by --check, not merged from old shards.
    if not HANDOFF.is_file():return
    verified=read(PROFILE/'verified-grounds.json')['venues']
    data=read(HANDOFF)
    assert data['sourceCommit']=='1a4144b5'
    def norm(s):return ''.join(c for c in unicodedata.normalize('NFKD',s.casefold()) if c.isalnum())
    def fp(g):return (norm(g['name']),g.get('capacity'),norm(g.get('city') or g.get('listedLocation') or ''),tuple(g.get('coordinates') or ()))
    for id,row in sorted(data['clubs'].items(),key=lambda item:({'playable':0,'feederOnly':1,'globalPool':2}.get(item[1]['priority'],3),item[0])):
        assert id in clubs and id not in review
        c=clubs[id];assert c['association']==row['association']
        named=c.get('providerGrounds',[])+c.get('regionalGrounds',[])+[verified[g['venue']] for g in c.get('grounds',[])]
        if c.get('groundObservation'):named.append({'name':c['groundObservation']})
        for r in row['observations']:
            assert r['evidenceKind'] in ('I1-venue','regional-venue') and label(r['name']) and r['source'].startswith('https://') and r['referenceSection']
            if 'capacity' in r:assert type(r['capacity']) is int and 0<r['capacity']<=150000
            if 'coordinates' in r:assert -90<=r['coordinates'][0]<=90 and -180<=r['coordinates'][1]<=180 and r['coordinateSource'].startswith('https://')
            if r['evidenceKind']=='regional-venue':assert r['grade'] in ('high','medium')
            g={'name':r['name'],'source':r['source'],'referenceLocator':r['referenceSection'],'referenceEdition':r['edition'],'referenceScope':'Sourced reference only; not a verified home-ground interval.'}
            if 'city' in r:g['listedLocation']=r['city']
            for field in ('capacity','capacitySource','coordinates','coordinateSource'):
                if field in r:g[field]=r[field]
            scheduled=any(token in r['referenceSection'].lower() for token in ('scheduled home','listed home','home-listed','fixture','provisional'))
            if scheduled:
                g['referenceScope']='Listed fixture or provisional home site; not verified permanent ground.'
                reports=c.setdefault('reportedGrounds',[])
                if fp(g) not in {fp(x) for x in reports}:reports.append(g)
                continue
            if fp(g) in {fp(x) for x in named}:continue
            add=not named or (g.get('capacity') and not any(x.get('capacity') for x in named)) or (g.get('listedLocation') and not any(x.get('city') or x.get('listedLocation') for x in named)) or (g.get('coordinates') and not any(x.get('coordinates') for x in named))
            if add:
                c.setdefault('regionalGrounds',[]).append(g)
                named.append(g)

def add_stadium160(clubs,review):
    """Append pinned, exact-ID reference rows; never change grounds or fixtures."""
    path=ROOT/'research/stadium160/observations.json'
    if not path.is_file():return
    data=read(path)
    sources={f'{v["commit"]}:{k}' for k,v in data['sourceFiles'].items()}
    for r in data['observations']:
        id=r['id']
        assert id in clubs and id not in review
        c=clubs[id];assert (c['name'],c['association'])==(r['clubName'],r['association'])
        target=r['target'];assert target in ('regionalGrounds','reportedGrounds')
        g=r['ground'];assert label(g['name']) and g['source'].startswith('https://')
        assert g['referenceLocator'].split('#row=')[0] in sources and g['referenceScope']
        assert not g.get('referenceDate') or re.fullmatch(r'\d{4}-\d{2}-\d{2}',g['referenceDate']) and g['referenceDate']<'2026-07-01'
        if 'capacity' in g:assert type(g['capacity']) is int and 0<g['capacity']<=150000 and g['capacitySource']==g['source']
        if target=='reportedGrounds':assert 'reported site only' in g['referenceScope']
        if g not in c.setdefault(target,[]):c[target].append(g)

def main():
    check=sys.argv[1:]==['--check'];assert check or len(sys.argv)==1
    clubs,core,top,review=runtime_clubs()
    existing={i:c for path in (PROFILE/'records').glob('*.json') for i,c in read(path).items()}
    assert core<=existing.keys()
    for id,c in clubs.items():
        if id in existing:
            assert c['association']==existing[id]['association']
            c.update(existing[id]);c.pop('regionalGrounds',None);c.pop('locationObservations',None);c.pop('reportedGrounds',None)
    grounds,locations=observations(clubs,review)
    for id,rows in grounds.items():clubs[id]['regionalGrounds']=reduced(rows,['listedLocation','capacity','coordinates'],'name')
    for id,rows in locations.items():clubs[id]['locationObservations']=reduced(rows,[],'location')
    belarus(clubs)
    # Scope-only IDs must come from the independently accepted observation
    # manifest, not from an unreviewed expansion of the I1 query.
    if HANDOFF.is_file():
        for id,row in read(HANDOFF)['clubs'].items():
            assert re.fullmatch('[a-f0-9]{20}',id) and row['observations']
            clubs.setdefault(id,dict(id=id,name=row['name'],association=row['association']))
    add_stadium_handoff(clubs,review)
    add_stadium160(clubs,review)
    groups=collections.defaultdict(dict)
    for id,c in sorted(clubs.items()):groups[shard(id)][id]=c
    report=coverage(clubs,core,top,read(PROFILE/'coverage.json'))
    if check:
        assert clubs==existing,'Runtime records/source observations out of sync'
        assert report==read(PROFILE/'coverage.json'),'Coverage out of sync'
    else:
        for prefix,value in groups.items():store(PROFILE/'records'/f'{prefix}.json',value)
        (PROFILE/'coverage.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))
if __name__=='__main__':main()
