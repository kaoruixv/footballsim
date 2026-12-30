"""One-way import of separately reviewed crest candidates onto pinned integration stage.
Defaults to validation only. --apply changes aliases, fixtures' crest digest and provenance;
no simulation or membership changes. Explicit source/identity/quarantine exclusions retained.
"""
import csv,gzip,hashlib,json,pathlib,re,struct,sys,zlib,shutil,sqlite3
BASE=pathlib.Path(__file__).resolve().parent
ROOT=BASE.parents[1]
assert len(sys.argv)>1 and sys.argv[1] in ("caf","caf2","afc-ofc","afc-ofc2","americas","americas2","americas3","americas4","mexico"), "Specify confederation batch: caf, afc-ofc, or americas"
P=BASE.with_name(BASE.name+"-"+sys.argv[1])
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
qp=ROOT/'research/artwork152/superseded-club-crest-quarantine.json'
superseded=read(qp) if qp.exists() else []
existing={x['id']:x for x in preview if x['kind']=='club'}
with gzip.open(BASE/'baseline-missing.csv.gz','rt') as f:raw=list(csv.DictReader(f))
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
        if id in seen or id in hard or id not in rows or id in aliases or not any(x['category']=='playable' for x in rows[id]):
            skipped.append({'id':id,'reason':'duplicate, explicit hold, not an actual baseline missing participant, or already mapped'});continue
        if r['name'] not in {x['name'] for x in rows[id]}:
            skipped.append({'id':id,'reason':'name differs from runtime opening evidence'});continue
        # A narrowly source-specific prior restriction is never erased. A new VPF
        # official file can replace only the unrelated football-logos.cc bytes;
        # the previous exact hash remains quarantined in the permanent ledger.
        independent=bool(old and sys.argv[1] in ('afc-ofc','afc-ofc2') and folder=='world' and r.get('supersedesSha256')==old['sha256'] and r['sha256']!=old['sha256'] and r.get('sourceSha256')!=old['sha256'] and r.get('supersedesSource')==old['source'] and 'football-logos.cc' in old['rights'].lower() and 'noncommercial research only' in old['rights'].lower() and not old.get('publicationCleared') and not old.get('reviewAdvisory') and r['sourcePage'].startswith('https://vpf.vn/') and r['source'].startswith('https://drive.google.com/') and r['identityEvidence'])
        if old and not independent and not (folder=='recovered' and r.get('priorReview') and old['sha256']==r['sha256'] and prior_eligible(old) and not old.get('reviewAdvisory')):
            skipped.append({'id':id,'reason':'existing manifest hold not eligible for restoration'});continue
        b=src.read_bytes();assert sha(b)==r['sha256'];dimensions=png(b)
        if r.get('sourcePath'):
            original=(ROOT/r['sourcePath']).resolve();assert original.is_relative_to(P.resolve())
            ob=original.read_bytes();assert sha(ob)==r['sourceSha256'] and len(ob)==r['sourceBytes']
            if r.get('sourceFormat')=='PDF-compatible vector':
                assert sys.argv[1]=='afc-ofc2' and ob.startswith(b'%PDF-') and original.suffix in ('.pdf','.ai') and r['sourcePage'].startswith('https://vpf.vn/') and r['source'].startswith('https://drive.google.com/') and 'renderPDF.swift' in r['transformation']
            else:
                assert ob[:8]==b'\x89PNG\r\n\x1a\n' and list(struct.unpack('>II',ob[16:24]))==r['sourceDimensions']
            assert dimensions==r['dimensions'] and len(b)==r['bytes'] and r['transformation']
        assert not (ROOT/'club-data/c0-18/crests'/f'{id}.png').exists()
        candidates.append(dict(r,kind='club',target=f'club-data/c0-18/crests/{id}.png',dimensions=dimensions,publicationCleared=False,reviewAdvisory=True,datedScopes=sorted({x['start']+':'+x['code'] for x in rows[id]}),**({'supersededQuarantine':old} if independent else {})))
        seen.add(id)
# Never reuse the bytes of another remaining quarantined entry.
blocked={r['sha256'] for r in preview if not r.get('publicationCleared') and not r.get('reviewAdvisory') and r['id'] not in seen}
blocked|={r['old']['sha256'] for r in superseded}
blocked|={r['supersededQuarantine']['sha256'] for r in candidates if r.get('supersededQuarantine')}
keep=[]
for r in candidates:
    if r['sha256'] in blocked or r.get('sourceSha256') in blocked:skipped.append({'id':r['id'],'reason':'image hash belongs to a remaining explicit quarantine'})
    else:keep.append(r)
candidates=keep
# Independently documented reserve-parent mappings use the exact already-bundled
# senior mark; never duplicate bytes or make a current parent identity visible in
# a legacy save. These are mappings, not newly obtained files.
reserve=P/'reserve-aliases.json'
if reserve.exists():
    assert sys.argv[1] in ('afc-ofc','afc-ofc2')
    db=sqlite3.connect(ROOT/'research/db150/FootballSim-1.5.0.sqlite')
    for r in read(reserve):
        id=r['id'];parent=r['parentStableId'];filename=r['parentFilename'];src=ROOT/r['path'];old=existing.get(parent)
        assert id not in seen and id not in hard and id not in aliases and id not in existing
        assert id in rows and all(x['name']==r['name'] for x in rows[id]) and any(x['category']=='playable' for x in rows[id])
        assert filename==parent+'.png' and r['path']=='club-data/c0-18/crests/'+filename and aliases[parent]==filename
        assert old and old['target']==r['path'] and old['sha256']==r['sha256'] and (old.get('reviewAdvisory') or old.get('publicationCleared'))
        assert r['sha256'] not in blocked and sha(src.read_bytes())==r['sha256']
        if sys.argv[1]=='afc-ofc':
            assert old['source']==r['source']
            assert db.execute('select method,owner from crest where club_id=?',(id,)).fetchone()==('parent',parent)
            assert db.execute('select association from club where id=?',(id,)).fetchone()==('NZL',) and db.execute('select association from club where id=?',(parent,)).fetchone()==('NZL',)
        else:
            # Both separately named, dated official VPF original media files are
            # byte-identical. Reuse the already imported senior derivative.
            assert (id,parent)==('c2be32a8e60db01efe27','6f9a3bbed4ca3e9daab0')
            prior=next(x for x in read(BASE.with_name(BASE.name+'-afc-ofc')/'world/manifest.json') if x['id']==parent)
            original=(ROOT/r['sourcePath']).resolve();assert original.is_relative_to(P.resolve())
            assert sha(original.read_bytes())==r['sourceSha256']==prior['sourceSha256'] and prior['sha256']==r['sha256'] and prior['source']==old['source']
            assert r['sourcePage'].startswith('https://vpf.vn/') and r['source'].startswith('https://drive.google.com/') and r['source']!=old['source']
            assert r['sourceSha256'] not in blocked
            assert db.execute('select association from club where id=?',(id,)).fetchone()==('VIE',) and db.execute('select association from club where id=?',(parent,)).fetchone()==('VIE',)
        assert all(r.get(k) for k in ('source','sourcePage','author','rights','identityEvidence'))
        candidates.append(dict(r,kind='club',target=r['path'],dimensions=png(src.read_bytes()),publicationCleared=False,reviewAdvisory=True,datedScopes=sorted({x['start']+':'+x['code'] for x in rows[id]}),mappingOnly=True))
        seen.add(id)
    db.close()
assert len({r['id'] for r in candidates})==len(candidates)
save(P/'import-plan.json',candidates);save(P/'import-skips.json',skipped)
print('Validated',len(candidates),'unique candidate aliases;',len(skipped),'skipped;',sum(any(x['category']=='playable' for x in rows[r['id']]) for r in candidates),'playable IDs')
if '--apply' not in sys.argv:sys.exit(0)
for r in candidates:
    if not r.get('mappingOnly'):shutil.copyfile(ROOT/r['path'],ROOT/r['target'])
    aliases[r['id']]=pathlib.Path(r['target']).name
    n={k:r[k] for k in ('id','kind','target','sha256','source','author','rights','publicationCleared','reviewAdvisory')}
    old=existing.get(r['id'])
    if r.get('supersededQuarantine'):
        assert old==r['supersededQuarantine'] and not any(x['old']['id']==r['id'] for x in superseded)
        superseded.append({'old':old,'replacementSha256':r['sha256'],'replacementSource':r['source'],'replacementSourcePage':r['sourcePage']})
    if old:preview[preview.index(old)]=n
    else:preview.append(n)
save(ap,dict(sorted(aliases.items())));save(mp,preview)
if superseded:save(qp,superseded)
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
