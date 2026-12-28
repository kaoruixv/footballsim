"""Rebuild the private West logo index. Never change the runtime mapping."""
from collections import Counter, defaultdict
from pathlib import Path
import base64, struct, csv, hashlib, io, json, re, sys
from xml.etree import ElementTree

here = Path(__file__).resolve().parent
root = here.parents[2]
def read(name):
    return json.loads((here/name).read_text())

def emit(name, data):
    if '--check' in sys.argv:
        assert (here/name).read_bytes() == data.encode(), name
    else:
        (here/name).write_text(data)

data = read('../west.json')
clubs = data['clubs']
sources = read('sources.json')
direct = read('direct.json')
reviews = read('review.json')
competitions = read('competitions.json')
rules = read('rights.json')
assert rules['publicRelease'] is False
assert set(direct) <= clubs.keys()
for sha, src in sources.items():
    path = root/src['path']
    b = path.read_bytes()
    assert len(b)==src['bytes'] and hashlib.sha256(b).hexdigest()==sha
    assert src['url'].startswith(('http://','https://')) and src['restriction']
    if src.get('gitBlob'):
        assert hashlib.sha1(b'blob '+str(len(b)).encode()+bytes([0])+b).hexdigest()==src['gitBlob']
        assert b'football-logos.cc' in b
        svg=ElementTree.fromstring(b)
        assert svg.tag.endswith('}svg')
        assert not re.search(rb'<!entity|<script|<foreignobject|@import|url\(\s*[^#]',b,re.I)
        for node in svg.iter():
            for k,v in node.attrib.items():
                assert not k.lower().startswith('on')
                if k.endswith('href') and not v.startswith('#'):
                    assert node.tag.endswith('}image') and v.startswith('data:image/png;base64,')
                    img=base64.b64decode(''.join(v.split(',',1)[1].split()),validate=True)
                    assert img.startswith(bytes.fromhex('89504e470d0a1a0a')) and img[12:16]==b'IHDR'
                    assert all(0 < n <= 4096 for n in struct.unpack('>II',img[16:24]))
assert {p.name for p in (here/'assets').glob('*')} == {
    Path(s['path']).name for s in sources.values() if s['path'].startswith('research/west/logos/assets/')}
by_identity=defaultdict(set)
by_art=defaultdict(set)
for i,sha in direct.items():
    assert sha in sources
    key=clubs[i]['continuityId']
    by_identity[key].add(sha)
    f=clubs[i]['family']
    parent=f.get('parent')
    if f.get('kind') in ('B','C','youth') and parent in clubs:
        by_art[sha].add(clubs[parent]['continuityId'])
    else:
        by_art[sha].add(key)
# Approve only the visually inspected files for these two dated IDs.
# A changed hash, a new owner or an independent hold requires fresh review.
decisions=read('trophy-pairs.json')
identities=read('../cups/identities.json')['clubs']
preferred={}
assert len(decisions)==53
for name,pair in decisions.items():
    identity=identities[name]
    key=identity['january']
    assert pair['prefer'] in ('january','july') and pair['reason'].strip()
    assert all(url.startswith('https://') for url in pair.get('references',[]))
    assert by_identity[key]=={pair['january'],pair['july']} and len(by_identity[key])==2
    for field,date in [('january','2026-01-01'),('july','2026-07-01')]:
        i=identity[field]
        assert data['returnIndex'][key][date]['id']==i and clubs[i]['continuityId']==key
        assert direct[i]==pair[field] and by_art[direct[i]]=={key}
        assert i not in reviews and i not in preferred
        preferred[i]=(name,pair[pair['prefer']])
assert len(preferred)==106
for i,club in clubs.items():
    key=club['continuityId']
    if i in preferred:
        continue
    if len(by_identity[key])>1:
        reviews[i]='conflicting-art'
    elif any(len(by_art[h])>1 for h in by_identity[key]):
        reviews[i]='shared-art'
blocked={clubs[i]['continuityId'] for i in reviews}
rows={}
for i,c in clubs.items():
    key=c['continuityId']
    f=c['family']
    owner=None
    h=direct.get(i)
    method='direct' if h else 'missing'
    if not h and key not in blocked and by_identity[key]:
        h,=by_identity[key]
        method='continuity'
    if not h and key not in blocked and f.get('kind') in ('B','C','youth') and f.get('parent') in clubs:
        p=clubs[f['parent']]['continuityId']
        if p not in blocked and len(by_identity[p])==1 and all(
                d in data['returnIndex'][p] for d in c['placements']):
            owner=p
            h,=by_identity[p]
            method='parent'
    row=rows[i]=dict(method=method,asset=h)
    if i in preferred:
        row['pairReview'],row['preferredAsset']=preferred[i]
        assert method=='direct' and key not in blocked
    if owner:row['parent']=owner
    if key in blocked:row['review']=reviews.get(i,'identity-review')
    if h and sources[h].get('gitBlob'):row['review']='check artwork and edition'
    if not h and c.get('crestReference'):
        row['heldBaselineReference']=c['crestReference']
        row.setdefault('review','unconfirmed parent artwork')
    if not h and c.get('crestSource'):row['leadOnly']=c['crestSource']['url']
    if i in rules['discoveryOnly']:row['leadOnly']=rules['discoveryOnly'][i][0]
for group,details in data['groups'].items():
    code=group.split('/')[1]
    competitions.setdefault(code,dict(kind='missing')).update(role=details['role'],tier=details['tier'])
for r in csv.DictReader((root/'research/R3-COMPETITION-AUDIT.csv').open()):
    if r['association'] not in set(data['policies'])|{'UEFA'}:continue
    code=r['competition']
    v=competitions.setdefault(code,dict(kind='missing'))
    if r['anchor_or_status']=='archive-lead':v['role']='archive'
    v.setdefault('role','continental' if code.startswith('UEFA.') else 'cup')
for code,v in competitions.items():
    for prefix,(url,note) in rules['discoveryOnly'].items():
        if code==prefix or code.startswith(prefix+'.'):v['discoveryOnly']=url
    if v.get('asset'):assert v['asset'] in sources
    if v['kind'] in ('event','organizer'):v['review']='not a dedicated competition crest'
assert set(sources)==set(direct.values())|{v['asset'] for v in competitions.values() if v.get('asset')}
for code,name in read('../../../src/data/competitionLogos.json').items():
    if code.split('.')[0] in set(data['policies'])|{'UEFA'}:
        assert sources[competitions[code]['asset']]['path']=='public/competition-logos/'+name
counts=defaultdict(Counter)
gaps=io.StringIO()
writer=csv.writer(gaps,lineterminator='\n')
writer.writerow(['association','tier','snapshot','division','id','name','issue'])
for m in data['memberships']:
    g=m['group']
    day,code=g.split('/')
    c,t,*_=code.split('.')
    i=m['id']
    v=rows[i]
    stats=counts[c,int(t),day]
    stats[v['method']]+=1
    if v.get('review') and v['asset']:stats['review']+=1
    if not v['asset'] or v.get('review'):
        writer.writerow([c,t,day,code,i,clubs[i]['name'],v.get('review','missing')])
coverage=io.StringIO()
w=csv.writer(coverage,lineterminator='\n')
w.writerow(['association','tier','snapshot','total','direct','continuity','parent','missing','mapped_needs_review','groups_without_logo'])
for (c,t,day),s in sorted(counts.items()):
    missing=sum(v['kind']=='missing' for k,v in competitions.items() if k.startswith(c+'.') and v.get('tier')==t and day+'/'+k in data['groups'])
    w.writerow([c,t,day,sum(s[k] for k in ('direct','continuity','parent','missing')),s['direct'],s['continuity'],s['parent'],s['missing'],s['review'],missing])
assert sum(s[k] for s in counts.values() for k in ('direct','continuity','parent','missing'))==len(data['memberships'])
summary=dict(clubs=Counter(x['method'] for x in rows.values()),competitions=Counter(v['kind'] for v in competitions.values()),
             mappedReview=sum(bool(r['asset'] and r.get('review')) for r in rows.values()),
             reviewedTrophyPairs=len(decisions),
             assets=len(sources),addedFiles=len(list((here/'assets').glob('*'))),
             clubDownloads=sum('gitBlob' in s for s in sources.values()),publiclyCleared=0)
cgaps=io.StringIO()
cw=csv.writer(cgaps,lineterminator='\n')
cw.writerow(['association','tier','competition','role','status','source_lead'])
for code,v in sorted(competitions.items()):
    if v['kind'] in ('missing','organizer','event'):
        cw.writerow([code.split('.')[0],v.get('tier',''),code,v['role'],v['kind'],v.get('discoveryOnly','')])
emit('competition-gaps.csv',cgaps.getvalue())
manifest=dict(schema=1,regionalData=read('../manifest.json')['importSha256'],rights=rules,summary=summary,clubs=rows,competitions=competitions,assets=sources)
emit('manifest.json',json.dumps(manifest,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
emit('coverage.csv',coverage.getvalue())
emit('gaps.csv',gaps.getvalue())
print(json.dumps(summary))
