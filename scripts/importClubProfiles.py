"""Import public-domain identity observations from the existing C0 research DB.
Run with the original C0 sqlite archive. No fuzzy matching or fixture inference.
Existing runtime IDs are the source catalogue's stable IDs.
"""
import collections, csv, gzip, html, json, pathlib, re, sqlite3, sys, subprocess
root=pathlib.Path(__file__).resolve().parents[1]
# Apply additive reviewed batches without requiring the private C0 archives.
refresh=sys.argv[1:]==['--add-observations']
db=None if refresh else sqlite3.connect(sys.argv[1])
clubs={}
topflight=collections.defaultdict(set)
for path in sorted(root.glob('club-data/c0-18/*/core/*.json')):
    pack=json.loads(path.read_text())
    if pack['tier']==1 and pack['competition'].endswith('.1'):
        topflight[pack['competition']].update(pack['clubs'])
    for id,c in pack['clubs'].items():
        if id not in clubs: clubs[id]={'id':id,'name':c['name'],'association':c['association']}
        if c.get('profile',{}).get('crest'): clubs[id]['crest']=c['profile']['crest']
        if c.get('profile',{}).get('identityReview'): clubs[id]['identityReview']=True
# Availability only: no duplicate player records or simulation weights.
for start in ('2026-01-01','2026-07-01'):
    for path in (root/'club-data/c0-18'/start/'squad').glob('*.json'):
        if path.stem not in clubs: continue
        row=json.loads(path.read_text())
        clubs[path.stem].setdefault('squads',{}).setdefault(start,{})['list']='senior' if row.get('seniorRegistrations') else 'reference'
    for path in (root/'club-data/c0-18'/start/'detail').glob('*.json'):
        if path.stem in clubs: clubs[path.stem].setdefault('squads',{}).setdefault(start,{})['observations']=True
source='https://github.com/openfootball/clubs'
def norm(s): return re.sub(r'\W','',s.casefold())
def clean(s):
    return bool(s and len(s)<100 and re.fullmatch(r"[\wÀ-ž .’'()–-]+",s) and not re.search(r'\d|unknown|former|defunct|merged|until|since|[?]',s,re.I))
def local_city(s):
    # The archived catalogue explicitly separates city and region with ›.
    # Do not infer city from ground names, comments or unstructured fields.
    parts=[p.strip() for p in s.split('›')]
    return parts[0] if all(clean(p) for p in parts) else None
if refresh:
    existing={k:v for path in root.glob('club-data/profiles/records/*.json') for k,v in json.loads(path.read_text()).items()}
    assert clubs.keys()<=existing.keys()
    for id,c in clubs.items():
        assert all(c[field]==existing[id][field] for field in ('name','association'))
        c.update(existing[id])
else:
    for id,assoc,name,path,line in db.execute("select id,association,name,source_path,original_line from club_candidate where source_id='club_catalog'"):
        c=clubs.get(id)
        if not c or c['association']!=assoc or norm(c['name'])!=norm(name) or c.get('identityReview'): continue
        fields=line.split('#',1)[0].split(',')[1:]
        fields=[s.strip() for s in fields if s.strip()]
        # The archived list is undated, so an @ ground is NOT a 2026 home venue.
        years=[int(s) for s in fields if re.fullmatch(r'18\d\d|19\d\d|20[012]\d',s) and int(s)<=2025]
        identity={}
        if len(years)==1: identity['founded']=years[0]
        rest=[s for s in fields if not re.fullmatch(r'\d{4}',s)]
        if len(rest)==2 and rest[0].startswith('@') and clean(rest[0][1:].strip()) and local_city(rest[1]):
            identity['city']=local_city(rest[1])
            identity['groundObservation']=rest[0][1:].strip()
        elif len(rest)==1 and not rest[0].startswith('@') and local_city(rest[0]):
            identity['city']=local_city(rest[0])
        if identity:
            c.update(identity,identitySource={'url':source,'path':path,'kind':'undated catalogue'})
# Cached provider squad pages contain factual ground names and seat counts.
# Page headers can describe the provider's current ground even on old season
# URLs. Treat them as undated observations, never as the historical schedule.
if len(sys.argv)>3:
    links=collections.defaultdict(set)
    with gzip.open(sys.argv[2],'rt') as f:
        for row in csv.DictReader(f):
            if row['club_id'] in clubs: links[row['team']].add(row['club_id'])
    observations=collections.defaultdict(dict)
    for urlfile in sorted(pathlib.Path(sys.argv[3]).glob('*.url')):
        url=urlfile.read_text().strip()
        match=re.fullmatch(r'https://www\.transfermarkt\.com/[^/]+/kader/verein/(\d+)/saison_id/\d+/plus/1',url)
        if not match or len(links[match[1]])!=1: continue
        id=next(iter(links[match[1]]))
        if clubs[id].get('identityReview'): continue
        page=urlfile.with_suffix('').read_text(errors='replace')
        m=re.search(r'Stadium:\s*<span[^>]*>\s*<a[^>]*>([^<]+)</a>.*?<span class="tabellenplatz">([^<]*)</span>',page,re.S)
        if not m: continue
        name=html.unescape(m[1]).strip()
        capacity=re.fullmatch(r'([\d.,]+)\s+Seats',html.unescape(m[2]).strip())
        if not name or name in ('-','Unknown') or len(name)>120: continue
        record={'name':name,'source':url}
        if capacity and 0<int(re.sub(r'\D','',capacity[1]))<=150000:
            record['capacity']=int(re.sub(r'\D','',capacity[1]))
        observations[id][(name,record.get('capacity'))]=record
    for id,records in observations.items():
        clubs[id]['providerGrounds']=list(records.values())
# Reviewed, explicitly sourced venue intervals are independent of the raw catalogue.
curated=json.loads((root/'club-data/profiles/verified-grounds.json').read_text())
for id,links in curated['clubs'].items():
    assert id in clubs
    clubs[id]['grounds']=links
# Manually checked factual rows from season and club identity catalogues.
# These season tables are not proof of an exact ground/capacity on either start
# date. Keep them in the undated/reference stream, never in grounds intervals.
supplement=json.loads((root/'scripts/clubProfileObservations.json').read_text())
for batch in supplement['batches']:
    url=batch['source']
    assert url.startswith(('https://en.wikipedia.org/wiki/','https://leaguesmap.com/league/','https://www.globalgameguide.com/article/')) or url in {
        'https://kryeministri.rks-gov.net/en/news/kryeministri-ne-detyre-kurti-vuri-gurthemelin-e-zgjerimit-dhe-renovimit-te-stadiumit-ferki-aliu-ne-vushtrri/',
        'https://topbins.co.uk/assets/editions/topbins_edition2.pdf#page=30',
        'https://footballgroundguide.com/leagues/others/llandudno.html',
    }
    allowed=topflight[batch['competition']] if 'snapshot' not in batch else json.loads(
        (root/'club-data/c0-18'/batch['snapshot']/'core'/(batch['competition']+'.json')).read_text())['clubs']
    for id,row in batch['clubs'].items():
        c=clubs[id]
        assert id in allowed
        assert (c['name'],c['association'])==(row['name'],row['association'])
        if c.get('identityReview'): continue
        if 'matchVenues' in row:
            code=batch['competition']
            pack=json.loads((root/'club-data/c0-18/2026-01-01/core'/(code+'.json')).read_text())
            for v in row['matchVenues']:
                assert v['name'] and sum(r['home']==id and r['away']==v['away'] and r['date']==v['date'] for r in pack['results'])==1
            c['matchVenues']={'competition':code,'source':url,'matches':row['matchVenues']}
        if 'history' in row:
            seasons=row['history']
            assert len({r['season'] for r in seasons})==len(seasons)
            assert all(r['league'] and re.fullmatch(r'20[0-2]\d–\d\d',r['season']) and
                int(r['season'][:4])<=2024 and isinstance(r['place'],int) and r['place']>0 for r in seasons)
            c['history']={'source':url,'seasons':seasons}
        if 'honours' in row:
            assert all(isinstance(h,str) and h for h in row['honours'])
            c['honours']={'source':url,'titles':row['honours']}
        if 'referenceSquad' in row:
            squad=row['referenceSquad']
            assert '2026-01-01'<squad['date']<='2026-07-01' and squad['players']
            assert all(p['player'] and p['position'] in ('GK','DF','MF','FW') for p in squad['players'])
            c['referenceSquad']={**squad,'source':url}
        if 'ground' in row:
            g=row['ground']
            assert g['name'] and (not g.get('capacity') or 0<g['capacity']<=150000)
            if 'coordinates' in g:
                lat,lng=g['coordinates']
                assert -90<=lat<=90 and -180<=lng<=180 and g['coordinateSource'].startswith('https://en.wikipedia.org/wiki/')
            # Keep all reviewed alternative observations for a club with a missing
            # original capacity (e.g. Barcelona's different season grounds).
            old_provider=[g for g in c.get('providerGrounds',[]) if 'referenceSection' not in g]
            original_capacity=any(g.get('capacity') for g in old_provider) or any(curated['venues'][l['venue']].get('capacity') for l in c.get('grounds',[]))
            if not original_capacity or 'snapshot' in batch:
                observation={**g,'source':url,'referenceSection':batch['section']}
                if observation not in c.setdefault('providerGrounds',[]): c['providerGrounds'].append(observation)
        for field in ('founded','city'):
            if field not in row or field in c: continue
            assert (field=='founded' and 1800<=row[field]<=2025) or (field=='city' and clean(row[field]))
            c[field]=row[field]
            c.setdefault('identityEvidence',[]).append({'field':field,'url':url,'path':batch['section']})
for c in clubs.values(): c.pop('identityReview',None)
out=root/'club-data/profiles'; shards=out/'records'; shards.mkdir(exist_ok=True)
groups=collections.defaultdict(dict)
for id,c in sorted(clubs.items()): groups[id[:2]][id]=c
for prefix,records in groups.items():
    (shards/(prefix+'.json')).write_text(json.dumps(records,ensure_ascii=False,separators=(',',':'))+'\n')
coverage={'clubs':len(clubs),'identityFields':sum(bool(c.get('identitySource') or c.get('identityEvidence')) for c in clubs.values()),'foundingYear':sum('founded' in c for c in clubs.values()),'city':sum('city' in c for c in clubs.values()),'undatedGroundObservations':sum('groundObservation' in c for c in clubs.values()),'providerGroundClubs':sum('providerGrounds' in c for c in clubs.values()),'providerCapacityClubs':sum(any('capacity' in g for g in c.get('providerGrounds',[])) for c in clubs.values()),'reviewedVenueClubs':len(curated['clubs']),'reviewedVenues':len(curated['venues']),'existingCrests':sum('crest' in c for c in clubs.values()),'clubsWithAnySquadEvidence':sum('squads' in c for c in clubs.values()),'anyStadiumEvidence':sum(bool(c.get('groundObservation') or c.get('providerGrounds') or c.get('grounds')) for c in clubs.values())}
def has_capacity(c):
    return any(g.get('capacity') for g in c.get('providerGrounds',[])) or any(curated['venues'][l['venue']].get('capacity') for l in c.get('grounds',[]))
def counts(ids):
    selected=[clubs[id] for id in ids]
    return {'clubs':len(selected),'foundingYear':sum('founded' in c for c in selected),'city':sum('city' in c for c in selected),'anyStadiumEvidence':sum(bool(c.get('groundObservation') or c.get('providerGrounds') or c.get('grounds')) for c in selected),'anyCapacity':sum(bool(has_capacity(c)) for c in selected)}
coverage['historicalLeagueFinishes']=sum(len(c.get('history',{}).get('seasons',[])) for c in clubs.values())
coverage['matchVenues']=sum(len(c.get('matchVenues',{}).get('matches',[])) for c in clubs.values())
coverage['coordinateClubs']=sum(any(g.get('coordinates') for g in c.get('providerGrounds',[])) or
    any(curated['venues'][l['venue']].get('coordinates') for l in c.get('grounds',[])) for c in clubs.values())
coverage['referenceSquads']=sum('referenceSquad' in c for c in clubs.values())
coverage['referencePlayers']=sum(len(c.get('referenceSquad',{}).get('players',[])) for c in clubs.values())
coverage['historicalHonoursClubs']=sum('honours' in c for c in clubs.values())
coverage['anyCapacity']=counts(clubs)['anyCapacity']
coverage['reviewedObservationClubs']=sum(any('referenceSection' in g for g in c.get('providerGrounds',[])) for c in clubs.values())
coverage['reviewedIdentityClubs']=sum(bool(c.get('identityEvidence')) for c in clubs.values())
coverage['topFlight']=counts(set().union(*topflight.values()))
(out/'coverage.json').write_text(json.dumps(coverage,indent=2)+'\n')
print(coverage)
# Reapply exact-ID regional observations and runtime profile stubs after the core refresh.
subprocess.run([sys.executable,str(root/'scripts/importRegionalProfiles.py')],check=True)
