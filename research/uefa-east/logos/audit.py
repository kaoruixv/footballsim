"""Offline research export. No automatic runtime assignments."""
from pathlib import Path
from collections import Counter, defaultdict
import csv, json, hashlib, sys

here = Path(__file__).resolve().parent
root = here.parents[2]
def read(p):
    return json.loads(p.read_text())
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def emit(name, text):
    path = here/name
    if '--check' in sys.argv:
        assert path.read_bytes() == text.encode(), name
    else:
        path.write_text(text)
def dump(name, rows):
    emit(name, ''.join(json.dumps(r, ensure_ascii=False, sort_keys=True, separators=(',',':'))+'\n' for r in rows))

refs = read(here/'references.json')
scope = set(read(here.parent/'rules.json'))
members = list(map(json.loads,(here.parent/'members.jsonl').open()))
divisions = list(map(json.loads,(here.parent/'divisions.jsonl').open()))
profiles = {i:v for f in (root/'club-data/profiles/records').glob('*.json')
            for i,v in read(f).items() if v['association'] in scope}
families = read(root/'src/engine/club/reserveIdentities.json')
clubs = {i:(v['association'],v['name']) for i,v in profiles.items()}
parents = {}
seen = set()
rows = []
for m in members:
    i,d,c = m['id'],m['start'],m['code']
    assert clubs.setdefault(i,(c[:3],m['name']))[0]==c[:3]
    seen.add((d,i))
    if m['family']:
        parents[d,i]=m['family']['parent']
    rows.append((d,c[:3],c.split('.')[1],c,i,m['name'],'member'))
for d in sorted({m['start'] for m in members}):
    for v in read(root/'club-data/c0-18'/d/'reserve.json')['clubs']:
        i,a=v['id'],v['association']
        if a in scope and (d,i) not in seen:
            clubs.setdefault(i,(a,v['name']))
            rows.append((d,a,'pool','',i,v['name'],'pool'))
            seen.add((d,i))
dated = {i for _,i in seen}
for i,(a,n) in clubs.items():
    if i not in dated:
        rows.append(('',a,'profile','',i,n,'profile'))

competitions = {r['code']:(r['association'],str(r['tier']),r['role']) for r in divisions}
for r in csv.DictReader((root/'research/R3-COMPETITION-AUDIT.csv').open()):
    a,c = r['association'],r['competition']
    if a in scope:
        competitions.setdefault(c,(a,'catalogue',c.split('.')[1]))
competition_files = {c:f for c,f in read(root/'src/data/competitionLogos.json').items()
                     if c.split('.')[0] in scope | {'UEFA'}}
for c in competition_files:
    competitions.setdefault(c,(c.split('.')[0],'continental' if c.startswith('UEFA.') else 'catalogue','baseline'))
competitions['UEFA.Supercup']=('UEFA','cup','supercup')
competitions['RUS.SecondLeague.2022']=('RUS','archive','historical')
issues = {v['requestedClub'] for v in refs['review']}
links = defaultdict(list)
def add(i,path,sha,url,rights,kind,**kwargs):
    assert i in clubs or i in competitions, i
    assert not url or url.startswith(('https://','http://'))
    if kind!='external':
        assert digest(root/path)==sha, path
    links[i].append(dict(id=i,path=path,sha256=sha,url=url,rights=rights,kind=kind,**kwargs))
for i,(url,sha,ledger) in read(here.parent/'crest-sources.json').items():
    add(i,'club-data/c0-18/crests/'+i+'.'+profiles[i]['crest'],sha,url,'unverified','baseline',ledger=ledger)
for c,f in competition_files.items():
    path='public/competition-logos/'+f
    add(c,path,digest(root/path),refs['competitions'].get(f),'unverified','baseline')
for f,v in refs['external'].items():
    for i in v['targets']:
        add(i,f,v['file_sha256'],v['url'],v.get('rights','unverified'),'external',page=v['page'],packSha256=v['webp'],role=v['type'])
files=set()
for v in read(here/'sources.json'):
    i=v['id']
    assert i not in links and v['sha256'] not in files and v['url'].startswith('https://')
    assert i in competitions or clubs[i][1]==v['name'],i
    files.add(v['sha256'])
    add(i,'research/uefa-east/logos/assets/'+v['sha256']+'.webp',sha=v['sha256'],kind='commons',**{k:x for k,x in v.items() if k not in ('id','sha256')})
assert not files.intersection(v['sha256'] for group in links.values() for v in group if v['kind']!='commons')
assert files=={p.stem for p in (here/'assets').glob('*')}
assets=[v for i in sorted(links) for v in links[i]]
assert not files.intersection(v.get('packSha256') for v in assets)
dump('assets.jsonl',assets)
if '--prepare' in sys.argv:
    sys.exit()
pixels=read(here/'pixels.json')
assert set(pixels)=={v['sha256'] for v in assets if v['kind']!='external'}
owners=defaultdict(set)
for v in assets:
    if v['id'] in clubs and v['kind']!='external':
        owners[pixels[v['sha256']]].add(v['id'])
def family(i):
    return families.get(i,{}).get('parent') or i
for group in owners.values():
    if len(set(map(family,group)))>1:
        issues.update(group)
# An integration review authorizes only the selected bytes for this ID.
for i,v in refs['selection'].items():
    assert clubs[i][0]==v['association']
    if v['selected']==links[i][0]['sha256'] and v['selected'] in v['candidates']:
        issues.discard(i)
approved=read(here/'parent-links.json')
proposals=read(here/'parent-review.json')
for i,dates in proposals.items():
    for d,p in dates.items():
        assert (d,i) in seen and (d,p) in seen and i!=p
        assert clubs[i][0]==clubs[p][0] and i not in refs['holds']
        assert i not in refs['parents'] and not links[i] and links[p]
alternates=read(here/'alias-review.json')
for i,dates in alternates.items():
    for d,p in dates.items():
        assert (d,i) in seen and (d,p) not in seen and p in dated
        assert clubs[i][0]==clubs[p][0] and i not in refs['holds']
        assert not links[i] and links[p] and not parents.get((d,i))
def lookup(i):
    if not links[i]:
        return 'missing',None
    v=links[i][0]
    if i in issues or v.get('review') in ('identity','historical'):
        return 'hold',v['sha256']
    if v.get('role')=='organizer':
        return 'organizer',v['sha256']
    return v['kind'],v['sha256']
out=[]
for d,a,t,c,i,n,role in sorted(rows):
    status,sha=lookup(i)
    parent=parents.get((d,i)) or families.get(i,{}).get('parent')
    inferred=approved.get(i,{}).get(d) or proposals.get(i,{}).get(d)
    central=refs['parents'].get(i)
    if central and (parent or inferred):
        assert (parent or inferred)==central
    if status=='missing' and i not in refs['holds'] and (parent or inferred or central):
        p=parent or inferred or central
        if p in clubs and clubs[p][0]==a and (lookup(p)[0] in ('baseline','commons') or (inferred and lookup(p)[0]=='external')):
            sha=lookup(p)[1]
            status='parent' if parent or central else 'parentCandidate'
            parent=p
    alt=alternates.get(i,{}).get(d)
    if alt:
        assert status=='missing' and lookup(alt)[0]=='baseline'
        status,sha='aliasCandidate',lookup(alt)[1]
    out.append(dict(start=d,association=a,tier=t,code=c,id=i,name=n,role=role,status=status,sha256=sha,parent=parent))
    if alt:
        out[-1]['alternateId']=alt
assert len({(v['start'],v['id']) for v in out})==len(out)
# Federation team images in the linked standings provide discovery evidence only.
tables={(r['start'],r['code']):r['source'] for r in divisions
        if r['source'].startswith('https://adatbank.mlsz.hu/league/')}
for v in out:
    key=(v['start'],v['code'])
    if key in tables and v['status']=='missing':
        v['lookupPage']=tables[key]
missing={v['id'] for v in out if v['status'] in ('missing','aliasCandidate','parentCandidate')}
leads=list(map(json.loads,(here/'discovery.jsonl').open()))
assert len({r['id'] for r in leads})==len(leads)
for r in leads:
    assert r['id'] in clubs and r['status']=='discovery-only'
    if r['id'] not in missing:
        assert lookup(r['id'])[0]=='external'
    assert r['url'].startswith('https://') and len(r['gitBlob'])==40
for v in out:
    if v['id'] in refs['holds']:
        v['integrationHold']=refs['holds'][v['id']]
        assert v['status']=='missing'
dump('clubs.jsonl',out)
comps=[]
for c,(a,t,r) in sorted(competitions.items()):
    status,sha=lookup(c)
    comps.append(dict(association=a,tier=t,id=c,role=r,status=status,sha256=sha))
dump('competitions.jsonl',comps)
import io
buf=io.StringIO()
writer=csv.writer(buf,lineterminator='\n')
cols='baseline commons parent parentCandidate aliasCandidate hold external organizer missing'.split()
writer.writerow(['scope','start','association','tier','total',*cols,'unresolvedArtwork','rightsPending'])
for kind,records in [('club',out),('competition',comps)]:
    counts=defaultdict(Counter)
    for v in records:
        counts[v.get('start',''),v['association'],v['tier']][v['status']]+=1
        if v['sha256']:
            assert any(x['sha256']==v['sha256'] for x in links[v['id']]+links[v.get('parent')]+links[v.get('alternateId')])
    for key,z in sorted(counts.items()):
        assert set(z)<=set(cols)
        writer.writerow([kind,*key,z.total(),*[z[k] for k in cols],sum(z[k] for k in cols[3:]),z.total()-z['missing']])
    print(kind,len(records),Counter(v['status'] for v in records))
emit('coverage.csv',buf.getvalue())
