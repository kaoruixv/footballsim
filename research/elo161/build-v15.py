"""Owner-authorized manual V15 edits over immutable V14."""
import csv,collections,gzip,hashlib,io,json,pathlib
from decimal import Decimal
root=pathlib.Path(__file__).resolve().parents[2]
src=root/'src/engine/club'; research=root/'research/elo161'
def read(p): return json.loads(p.read_bytes())
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def write(p,x): p.write_text(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
def dec(x): return None if x is None or x=='' else Decimal(str(x))
dates=['2025-07-01','2026-01-01','2026-07-01','2027-01-01']
columns=['elo_2025_07','elo_2026_01','elo_2026_07','elo_2027_01']
v13=read(src/'eloSnapshotsV13.json');v14=read(src/'eloSnapshotsV14.json')
v14audit=read(research/'v14-audit.json')
assert sha(src/'eloSnapshotsV14.json')==v14audit['overlay_sha256']
assert sha(src/'eloSnapshotsV13.json')==v14audit['baseline_sha256']
def csv_gzip(p,encoding):
 raw=gzip.decompress(p.read_bytes())
 return raw,list(csv.DictReader(io.StringIO(raw.decode(encoding))))
phase_raw,phase=csv_gzip(research/'v14-phase3.csv.gz','utf-8')
assert hashlib.sha256(phase_raw).hexdigest()==v14audit['source_sha256']
owner_raw,owner=csv_gzip(research/'v15-owner.csv.gz','utf-8-sig')
assert len(owner)==len(phase)==len({r['club_id'] for r in owner})==16049
assert {r['club_id'] for r in owner}=={r['club_id'] for r in phase}
submitted={r['club_id']:r for r in owner}
metadata={'club_id':'club_id','club_name':'club_name','association':'association','league_2026_01':'league_jan','league_2026_07':'league_jul','tier_2026_01':'tier_jan','tier_2026_07':'tier_jul'}
assert set(owner[0])==set(metadata)|set(columns)
out={};accepted=[];counts=[0]*4;nulls=0
for r in phase:
 i=r['club_id'];s=submitted[i]
 assert all(r[k]==s[j] for j,k in metadata.items())
 before=[];after=[]
 for k,d in enumerate(dates):
  value=dec(r[d+'_v12'])
  for overlay in (v13,v14):
   if overlay.get(i,[None]*4)[k] is not None:value=dec(overlay[i][k])
  proposed=dec(s[columns[k]])
  assert (value is None)==(proposed is None)
  nulls+=value is None
  before.append(value);after.append(proposed)
  if value==proposed:continue
  assert proposed.is_finite() and 350<=proposed<=2400 and proposed==proposed.quantize(Decimal('.01'))
  assert abs(proposed-value)<=80
  out.setdefault(i,[None]*4)[k]=float(proposed);counts[k]+=1
  accepted.append({'club_id':i,'club_name':s['club_name'],'association':s['association'],'date':d,'previous':float(value),'revised':float(proposed)})
 for a,b,c,d in zip(before,before[1:],after,after[1:]):
  if None not in (a,b,c,d):assert abs(c-d)<=max(100,abs(a-b)),(i,before,after)
assert len(out)==71 and counts==[2,7,19,65] and nulls==8120
target=src/'eloSnapshotsV15.json';write(target,out)
write(research/'v15-audit.json',{'source_sha256':hashlib.sha256(owner_raw).hexdigest(),'baseline_sha256':sha(src/'eloSnapshotsV14.json'),'overlay_sha256':sha(target),'registry_ids':16049,'unrated_cells':nulls,'changed_ids':len(out),'changed_per_date':counts,'accepted':accepted,'policy':'Owner manual amendments supersede earlier model/owner priors for edited snapshot cells only; old policies and raw evidence retained.'})
print('V15',len(out),'clubs',counts)
