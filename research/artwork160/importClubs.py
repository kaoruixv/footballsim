"""One-way import of separately reviewed crest candidates onto pinned integration stage.
Defaults to validation only. --apply changes aliases, fixtures' crest digest and provenance;
no simulation or membership changes. Explicit source/identity/quarantine exclusions retained.
"""
import csv,gzip,hashlib,json,pathlib,re,struct,sys,zlib,shutil
P=pathlib.Path(__file__).resolve().parent
ROOT=P.parents[1]
def read(p):return json.loads(p.read_text())
def save(p,obj):p.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def sha(b):return hashlib.sha256(b).hexdigest()
def png(b):
    assert b[:8]==b'\x89PNG\r\n\x1a\n'
    w,h=struct.unpack('>II',b[16:24]);assert 48<=min(w,h)<=max(w,h)<=2000,(w,h)
    pos=8;data=[];end=False
    while pos+12<=len(b):
        n=struct.unpack('>I',b[pos:pos+4])[0];tag=b[pos+4:pos+8];raw=b[pos+8:pos+8+n]
        assert pos+12+n<=len(b) and zlib.crc32(tag+raw)&0xffffffff==struct.unpack('>I',b[pos+8+n:pos+12+n])[0]
        if tag==b'IDAT':data.append(raw)
        pos+=n+12
        if tag==b'IEND':end=True;break
    assert end and pos==len(b) and zlib.decompress(b''.join(data))
    return [w,h]
ap=ROOT/'src/data/clubCrestAliases.json';mp=ROOT/'research/artwork152/local-preview-manifest.json';rp=ROOT/'src/club/release.json'
aliases=read(ap);preview=read(mp);release=read(rp)
existing={x['id']:x for x in preview if x['kind']=='club'}
with gzip.open(P/'baseline-missing.csv.gz','rt') as f:raw=list(csv.DictReader(f))
rows={}
for x in raw:rows.setdefault(x['id'],[]).append(x)
hard={x['id'] for p in (ROOT/'research/artwork152').glob('*/explicit-private-holds.json') for x in read(p)}
hard|={x['id'] for x in raw if x['identityReview']=='true'}
def prior_eligible(old):
    s=old['source'].lower();v=old['rights'].lower()
    return (('wikimedia.org/' in s and ('pd-textlogo' in v or v.startswith(('commons_simple','cc0-1.0','cc-by-sa-4.0','creative commons attribution-sharealike')))) or v.startswith(('official club/league identification artwork','official scottish lowland football league club artwork','official football authority source','official identification artwork'))) and not any(t in v for t in ('authority outstanding','authority confirmation','all rights reserved','noncommercial','no public distribution','public distribution prohibited','not separately licensed','explicitly restricted','specifically for','not software redistribution'))
candidates=[];skipped=[];seen=set()
for folder in ['recovered','uefa','world']:
    p=P/folder/'manifest.json'
    if not p.exists():continue
    for r in read(p):
        id=r['id'];old=existing.get(id);src=(ROOT/r['path']).resolve()
        assert src.is_relative_to(P.resolve()),src
        assert all(r.get(k) for k in ('source','sourcePage','author','rights','identityEvidence')),id
        if id in seen or id in hard or id not in rows or id in aliases:
            skipped.append({'id':id,'reason':'duplicate, explicit hold, not an actual baseline missing participant, or already mapped'});continue
        if r['name'] not in {x['name'] for x in rows[id]}:
            skipped.append({'id':id,'reason':'name differs from runtime opening evidence'});continue
        if old and not (folder=='recovered' and r.get('priorReview') and old['sha256']==r['sha256'] and prior_eligible(old) and not old.get('reviewAdvisory')):
            skipped.append({'id':id,'reason':'existing manifest hold not eligible for restoration'});continue
        b=src.read_bytes();assert sha(b)==r['sha256'];dimensions=png(b)
        assert not (ROOT/'club-data/c0-18/crests'/f'{id}.png').exists()
        candidates.append(dict(r,kind='club',target=f'club-data/c0-18/crests/{id}.png',dimensions=dimensions,publicationCleared=False,reviewAdvisory=True,datedScopes=sorted({x['start']+':'+x['code'] for x in rows[id]})))
        seen.add(id)
# Never reuse the bytes of another remaining quarantined entry.
blocked={r['sha256'] for r in preview if not r.get('publicationCleared') and not r.get('reviewAdvisory') and r['id'] not in seen}
keep=[]
for r in candidates:
    if r['sha256'] in blocked:skipped.append({'id':r['id'],'reason':'image hash belongs to a remaining explicit quarantine'})
    else:keep.append(r)
candidates=keep
assert len({r['id'] for r in candidates})==len(candidates)
save(P/'import-plan.json',candidates);save(P/'import-skips.json',skipped)
print('Validated',len(candidates),'unique candidate aliases;',len(skipped),'skipped;',sum(any(x['category']=='playable' for x in rows[r['id']]) for r in candidates),'playable IDs')
if '--apply' not in sys.argv:sys.exit(0)
for r in candidates:
    shutil.copyfile(ROOT/r['path'],ROOT/r['target']);aliases[r['id']]=pathlib.Path(r['target']).name
    n={k:r[k] for k in ('id','kind','target','sha256','source','author','rights','publicationCleared','reviewAdvisory')}
    old=existing.get(r['id'])
    if old:preview[preview.index(old)]=n
    else:preview.append(n)
save(ap,dict(sorted(aliases.items())));save(mp,preview)
h=hashlib.sha256()
for f in sorted((ROOT/'club-data/c0-18/crests').iterdir()):
    h.update(f.name.encode());h.update(b'\0');h.update(hashlib.sha256(f.read_bytes()).digest())
release['sha256']['crests']=h.hexdigest();save(rp,release)
notice=ROOT/'public/THIRD-PARTY-NOTICES.txt'
with notice.open('a') as f:
    f.write('\n1.6.0 additional club identification artwork (provenance and unresolved rights review advisory):\n\n')
    for r in candidates:
        f.write(f"{r['id']} — {r['name']} — {r['author']} — {r['rights']}\n{r['sourcePage']}\n{r['source']}\n{r['identityEvidence']}\n\n")
notice.write_text(notice.read_text().rstrip()+'\n')
print('Applied',len(candidates),'aliases, total',len(aliases))
