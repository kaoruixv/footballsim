"""Compare regional staging to exact private integration inputs without changing them."""
import collections, csv, hashlib, io, json, sqlite3, subprocess, sys, tempfile
from pathlib import Path

base = Path(__file__).resolve().parent
dbrev = '88cf9287d7fe4f2b6b8ba94a588aa20c0bda75c2'
elorev = 'f8a79ae870185e617e38fa26f934da7c11be42de'
def blob(path, rev=dbrev):
    return subprocess.check_output(['git','show',rev+':'+path],cwd=base)
def dbfile(name):
    return blob('research/db150/'+name)
def ledger(name):
    return json.loads(dbfile('logos/'+name+'.json'))
def sha(data):
    return hashlib.sha256(data).hexdigest()
def emit(p,text):
    if '--check' in sys.argv:
        assert (base/p).read_bytes()==text.encode(),p
    else:
        (base/p).write_text(text)
def write(p,v):
    emit(p,json.dumps(v,ensure_ascii=False,sort_keys=True,indent=1)+'\n')

members = list(map(json.loads,(base/'members.jsonl').open()))
ids = {r['id'] for r in members}
comps = {r['id'] for r in map(json.loads,(base/'logos/competitions.jsonl').open())}
aliases = dict(list(csv.reader(dbfile('crosswalk.csv').decode().splitlines()))[1:])
with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp)/'db.sqlite'
    p.write_bytes(dbfile('FootballSim-1.5.0.sqlite'))
    db=sqlite3.connect('file:'+str(p)+'?mode=ro',uri=True)
    dates=set(db.execute('select start,club_id,competition from membership'))
    clubs={i:(a,n) for i,a,n in db.execute('select * from club')}
    crest={i:(path,method,owner,review) for i,path,method,owner,review in db.execute('select * from crest') if i in ids}
    codes={i:(path,kind) for i,path,kind in db.execute('select * from competition_logo') if i in comps}
    db.close()
ratings={}
for r in csv.DictReader(blob('research/elo150/openings.csv',elorev).decode().splitlines()):
    if r['region']=='UEFA East' and r['competition']:
        key=r['start'],r['id'],r['competition']
        assert key in dates and key not in ratings,(key,r["group"],key in ratings,[x for x in dates if x[1]==key[1]])
        ratings[key]=r['method'],r['confidence']
target=io.StringIO()
writer=csv.writer(target,lineterminator='\n')
writer.writerow(['start','code','id','integrationId','status','eloMethod','confidence'])
stats=collections.Counter()
unique=set()
for r in members:
    i,d,c=r['id'],r['start'],r['code']
    j=aliases.get(i,i)
    if j in clubs:
        assert clubs[j][0]==c[:3]
    key=d,j,c
    assert (d,j) not in unique
    unique.add((d,j))
    status='linked' if key in dates else 'placement-review' if j in clubs else 'absent'
    stats[status]+=1
    writer.writerow([d,c,i,j,status,*ratings.get(key,('',''))])
emit('integration.csv',target.getvalue())
print(stats)
refs=json.loads((base/'logos/references.json').read_text())
assets=ledger('assets')
additions=ledger('additions')
decisions=ledger('decisions')
resolved={r['club_id']:r for r in csv.DictReader(dbfile('logos/resolved.csv').decode().splitlines())}
selection={}
holds={}
parents={}
external=collections.defaultdict(list)
commons={v['id']:v['sha256'] for v in json.loads((base/'logos/sources.json').read_text())}
for i,(path,method,owner,review) in crest.items():
    if review:
        holds[i]=review
    if method=='parent':
        assert owner in ids and clubs[owner][0]==clubs[i][0]
        parents[i]=owner
    if method!='direct':
        continue
    if path in additions and i not in commons:
        assert additions[path]['id']==i
        external[path].append(i)
    if i in resolved:
        v=decisions[i]
        assert v['selected']==assets[path][0]==resolved[i]['selected_sha256']
        assert clubs[i][0]==v['association'] and not review
        selection[i]=v
    if i in commons:
        assert additions[path]['evidence']['sha256']==commons[i]
for c,(path,kind) in codes.items():
    if path in additions:
        assert additions[path]['type']==kind
        external[path].append(c)
refs['external']={}
for path,targets in external.items():
    r=additions[path]
    assert sha(blob(path))==assets[path][0]==r['file_sha256']
    refs['external'][path]=dict(r,targets=sorted(targets),webp=assets[path][3])
refs.update(database=dbrev,elo=elorev,holds=holds,parents=parents,selection=selection)
write('logos/references.json',refs)
print(len(holds),len(selection),len(parents),len(external))
