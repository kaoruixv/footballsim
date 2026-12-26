"""Import public-domain identity observations from the existing C0 research DB.
Run with the original C0 sqlite archive. No fuzzy matching or fixture inference.
Existing runtime IDs are the source catalogue's stable IDs.
"""
import collections, csv, gzip, html, json, pathlib, re, sqlite3, sys
root=pathlib.Path(__file__).resolve().parents[1]
db=sqlite3.connect(sys.argv[1])
clubs={}
for path in sorted(root.glob('club-data/c0-18/*/core/*.json')):
    for id,c in json.loads(path.read_text())['clubs'].items():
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
    if len(rest)==2 and rest[0].startswith('@') and clean(rest[0][1:].strip()) and clean(rest[1]):
        identity['city']=rest[1]
        identity['groundObservation']=rest[0][1:].strip()
    elif len(rest)==1 and not rest[0].startswith('@') and clean(rest[0]):
        identity['city']=rest[0]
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
for c in clubs.values(): c.pop('identityReview',None)
out=root/'club-data/profiles'; shards=out/'records'; shards.mkdir(exist_ok=True)
groups=collections.defaultdict(dict)
for id,c in sorted(clubs.items()): groups[id[:2]][id]=c
for prefix,records in groups.items():
    (shards/(prefix+'.json')).write_text(json.dumps(records,ensure_ascii=False,separators=(',',':'))+'\n')
coverage={'clubs':len(clubs),'identityFields':sum('identitySource' in c for c in clubs.values()),'foundingYear':sum('founded' in c for c in clubs.values()),'city':sum('city' in c for c in clubs.values()),'undatedGroundObservations':sum('groundObservation' in c for c in clubs.values()),'providerGroundClubs':sum('providerGrounds' in c for c in clubs.values()),'providerCapacityClubs':sum(any('capacity' in g for g in c.get('providerGrounds',[])) for c in clubs.values()),'reviewedVenueClubs':len(curated['clubs']),'reviewedVenues':len(curated['venues']),'existingCrests':sum('crest' in c for c in clubs.values()),'clubsWithAnySquadEvidence':sum('squads' in c for c in clubs.values()),'anyStadiumEvidence':sum(bool(c.get('groundObservation') or c.get('providerGrounds') or c.get('grounds')) for c in clubs.values())}
(out/'coverage.json').write_text(json.dumps(coverage,indent=2)+'\n')
print(coverage)
