"""Import reviewed UEFA playable crest evidence, preserving exact stable IDs and holds.
Run from any directory. Defaults to dry-run; --apply appends accepted rows incrementally.
"""
import csv,gzip,hashlib,json,pathlib,re,struct,sys,zlib,shutil
P=pathlib.Path(__file__).resolve().parent; ROOT=P.parents[1]
UEFA=set('ALB AND ARM AUT AZE BEL BIH BLR BUL CRO CYP CZE DEN ENG ESP EST FIN FRA FRO GEO GER GIB GRE HUN IRL ISL ISR ITA KAZ KOS LIE LTU LUX LVA MDA MKD MLT MNE NED NIR NOR POL POR ROU RUS SCO SMR SRB SUI SVK SVN SWE TUR UKR WAL'.split())
def read(p):return json.loads(p.read_text())
def save(p,o):p.write_text(json.dumps(o,ensure_ascii=False,indent=2)+'\n')
def sha(b):return hashlib.sha256(b).hexdigest()
def png(b):
 assert b[:8]==b'\x89PNG\r\n\x1a\n'; w,h=struct.unpack('>II',b[16:24]);assert 48<=min(w,h)<=max(w,h)<=2000,(w,h)
 pos=8;data=[];end=False
 while pos+12<=len(b):
  n=struct.unpack('>I',b[pos:pos+4])[0];tag=b[pos+4:pos+8];raw=b[pos+8:pos+8+n]
  assert pos+12+n<=len(b) and zlib.crc32(tag+raw)&0xffffffff==struct.unpack('>I',b[pos+8+n:pos+12+n])[0]
  if tag==b'IDAT':data.append(raw)
  pos+=n+12
  if tag==b'IEND':end=True;break
 assert end and pos==len(b) and zlib.decompress(b''.join(data));return [w,h]
ap=ROOT/'src/data/clubCrestAliases.json';mp=ROOT/'research/artwork152/local-preview-manifest.json';rp=ROOT/'src/club/release.json'; aliases=read(ap);preview=read(mp);release=read(rp)
existing={x['id']:x for x in preview if x['kind']=='club'}
with gzip.open(P/'baseline-missing.csv.gz','rt') as f:raw=list(csv.DictReader(f))
rows={}
for x in raw:
 if x['category']=='playable' and x['knownParticipant']=='true' and x['code'].split('.')[0] in UEFA:rows.setdefault(x['id'],[]).append(x)
hard={x['id'] for p in (ROOT/'research/artwork152').glob('*/explicit-private-holds.json') for x in read(p)}
hard|={x['id'] for x in raw if x['identityReview']=='true'}
blocked={x['sha256'] for x in preview if not x.get('publicationCleared') and not x.get('reviewAdvisory')}
accepted_path=P/'accepted.json'; accepted=read(accepted_path) if accepted_path.exists() else [];done={r['id'] for r in accepted}
folders=[x for x in sys.argv[1:] if not x.startswith('--')] or ['balkans','east','west','south']
new=[];skips=[];seen=set()
for folder in folders:
 for manifest in ('manifest.json','alias-candidates.json'):
  f=P/folder/manifest
  if not f.exists():continue
  for r in read(f):
   i=r['id']; old=existing.get(i)
   if i in done:continue
   why=None
   if i in hard or i not in rows or i in aliases or i in seen:why='held identity, non-UEFA/non-playable, duplicate or already mapped'
   elif r['name'] not in {x['name'] for x in rows[i]}:why='name differs from opening evidence'
   elif old:
    # Only independently sourced, different bytes may supersede the generic local preview hold.
    # Explicit source limitations and old held bytes are never imported.
    v=old['rights'].lower().strip()
    if not (r.get('newIndependentSource') and r['sha256']!=old['sha256'] and v.startswith('identifying mark only, private local preview, copyright/trademark/territory and dated-mark review required') and not any(t in v for t in ('noncommercial','non-commercial','no public distribution','all rights reserved','explicitly restricted'))):why='existing manifest hold not independently resolved'
   if r['sha256'] in blocked:why='source hash belongs to existing quarantine'
   if why:skips.append({'id':i,'reason':why});continue
   assert all(r.get(k) for k in ('source','sourcePage','author','rights','identityEvidence')),i
   src=(ROOT/r['path']).resolve(); b=src.read_bytes();assert sha(b)==r['sha256'],i
   if manifest=='alias-candidates.json':
    alias=r['alias'];assert re.fullmatch(r'[0-9a-f]{20}\.(png|svg)',alias),alias
    target=f'club-data/c0-18/crests/{alias}';assert src==(ROOT/target).resolve();assert alias in aliases.values();dims=r.get('dimensions')
   else:
    assert src.is_relative_to(P.resolve());dims=png(b);alias=i+'.png';target=f'club-data/c0-18/crests/{alias}';assert not (ROOT/target).exists()
   item=dict(r,kind='club',target=target,alias=alias,dimensions=dims,publicationCleared=False,reviewAdvisory=True,datedScopes=sorted({x['start']+':'+x['code'] for x in rows[i]}))
   if old:item['supersededHold']=old
   new.append(item);seen.add(i)
print('Validated',len(new),'new UEFA playable aliases;',len(skips),'skipped;',len(accepted),'already accepted');print(json.dumps(skips,indent=2))
if '--apply' not in sys.argv:sys.exit(0)
if not new:sys.exit(0)
for r in new:
 if r['path']!=r['target']:shutil.copyfile(ROOT/r['path'],ROOT/r['target'])
 aliases[r['id']]=r['alias']; n={k:r[k] for k in ('id','kind','target','sha256','source','author','rights','publicationCleared','reviewAdvisory')}
 old=existing.get(r['id']);
 if old:preview[preview.index(old)]=n
 else:preview.append(n)
save(ap,dict(sorted(aliases.items())));save(mp,preview)
h=hashlib.sha256()
for f in sorted((ROOT/'club-data/c0-18/crests').iterdir()):h.update(f.name.encode());h.update(b'\0');h.update(hashlib.sha256(f.read_bytes()).digest())
release['sha256']['crests']=h.hexdigest();save(rp,release)
notice=ROOT/'public/THIRD-PARTY-NOTICES.txt'
with notice.open('a') as f:
 f.write('\n1.6.0 additional UEFA playable club identification artwork (provenance and unresolved rights review advisory):\n\n')
 for r in new:f.write(f"{r['id']} — {r['name']} — {r['author']} — {r['rights']}\n{r['sourcePage']}\n{r['source']}\n{r['identityEvidence']}\n\n")
notice.write_text(notice.read_text().rstrip()+'\n');save(accepted_path,accepted+new)
