"""Check the I5 identity lock or rebuild it against the pinned regional archive."""
import hashlib,json,re,subprocess,sys,uuid,unicodedata
from pathlib import Path
root=Path(__file__).resolve().parents[2]
base=root/'src/engine/club/global'
file=Path(__file__).with_name('identities.json')
from i1 import snapshot
db=snapshot()
known={i:(a,n) for i,a,n in db.execute('select id,association,name from club')}
def key(s):
    s=re.sub(r'\b(fc|cf|afc|sc|ac|as|football|club|sporting|sports|association|cd|cs|de|del|the|sv|fk|united)\b','',s.casefold())
    return ''.join(c for c in unicodedata.normalize('NFKD',s.casefold()) if c.isalnum())
aliases={(known[i][0],key(n)) for i,n in db.execute('select raw_id,label from alias') if i in known}
aliases.update((a,key(n)) for a,n in known.values())
def identifier(a,n):
    seed='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),a+':'+n))
    return seed,hashlib.sha256(('footballsim-global-v1:'+seed).encode()).hexdigest()[:20]
if '--refresh' in sys.argv:
    def read(path):return json.loads(subprocess.check_output(['git','show',path],cwd=root))
    archive=read('78d8390d:research/concacaf/cup-history.json')['clubs']
    regional={(c['association_code'],c['canonical_name']):c['club_id'] for c in archive}
    names={'St Paul’s United FC':'St. Paul’s United','Helenites SC':'Helenites','SWA Sharks FC':'SWA Sharks',
        'Weymouth Wales FC':'Weymouth Wales','Slingerz Football Club':'Slingerz FC','Roaring Lions FC':'Roaring Lions',
        'La Cleary':'La Clery','Elite Sports Club':'Elite SC','North Leeward Predators FC':'North Leeward Predators',
        'Virgin Gorda United Club':'Virgin Gorda United','Juventus FC Cayes':'Juventus des Cayes',
        'Transvaal':'SV Transvaal','Managua FC':'Managua'}
    data=read('65e81902:src/engine/club/global/opening.json')['additions']
    ids=set(data)
    data.update(read('65e81902:src/engine/club/global/january.json')['clubs'])
    lock={}
    for old,(a,label) in sorted(data.items()):
        if old in known:continue
        a='SXM' if a=='SMA' else a
        name=names.get(label,label)
        seed,i=identifier(a,name)
        match=regional.get((a,name))
        if match:assert match==i
        evidence='shield' if old in ids else dict(HAI='ha',BLZ='bl',NCA='ni',SUR='su',CUW='cu')[a]
        lock[old]=dict(id=i,seed=seed,association=a,name=name,alias=label,evidence=evidence,regional=bool(match))
    file.write_text(json.dumps(lock,ensure_ascii=False,indent=2)+'\n')
lock=json.loads(file.read_text())
assert len(lock)==len({v['id'] for v in lock.values()})==55
for old,c in lock.items():
    a,n=c['association'],c['name']
    assert identifier(a,n)==(c['seed'],c['id'])
    assert c['id'] not in known and (a,key(n)) not in aliases and (a,key(c['alias'])) not in aliases,(a,n)
    assert c['evidence'] in json.loads(file.with_name('sources.json').read_text())
if '--refresh' in sys.argv:
    path=base/'opening.json'
    text=path.read_text()
    for old,c in lock.items():
        if old not in text:continue
        raw=json.loads(text)['additions'][old]
        text=text.replace(old,c['id']).replace(json.dumps(raw,ensure_ascii=False,indent=2).replace('\n','\n  '),json.dumps([c['association'],c['name']],ensure_ascii=False,indent=2).replace('\n','\n  '))
    path.write_text(text)
else:
    allclubs={}
    for source,k in [('opening','additions'),('january','clubs')]:
        text=(base/(source+'.json')).read_text()
        assert not any(old in text for old in lock)
        allclubs.update(json.loads(text)[k])
    for c in lock.values():assert allclubs[c['id']]==[c['association'],c['name']],c
print('PASS',len(lock),'stable R6 keys;',sum(c['regional'] for c in lock.values()),'regional matches')
