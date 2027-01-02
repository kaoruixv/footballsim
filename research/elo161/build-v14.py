"""Reconcile the approved Phase 3 model against immutable V13; preserve all old policies."""
import collections,csv,gzip,hashlib,io,json,pathlib
from decimal import Decimal
root=pathlib.Path(__file__).resolve().parents[2]
src=root/'src/engine/club'; research=root/'research/elo161'
def read(p): return json.loads(p.read_bytes())
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def write(p,x): p.write_text(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
def decimal(x): return None if x is None or x=='' else Decimal(str(x))
dates=['2025-07-01','2026-01-01','2026-07-01','2027-01-01']
v10,v11,v12,v13,v8,g=[read(src/(n+'.json')) for n in ('eloSnapshotsV10','eloSnapshotsV11','eloSnapshotsV12','eloSnapshotsV13','eloRatingsV8','eloGlobalV9')]
manual=read(research/'v11-input.json')['manual']
source=research/'v14-phase3.csv.gz'; raw=gzip.decompress(source.read_bytes())
rows=list(csv.DictReader(io.StringIO(raw.decode())))
assert len(rows)==len({r['club_id'] for r in rows})==len(v10)==16049
assert {r['club_id'] for r in rows}==set(v10)
out={}; accepted=[]; held=[]; proposed=0; nulls=0; counts=[0]*4
for r in rows:
 i=r['club_id']; base=v12.get(i,v11.get(i,[v10[i][0],*(v8[i] if i in v8 else g[i]),v10[i][1]]))
 before=[decimal(b if b is not None else a) for a,b in zip(base,v13.get(i,[None]*4))]
 after=before[:]; changes=[]
 for k,d in enumerate(dates):
  a,b=decimal(r[d+'_v12']),decimal(r[d+'_proposed'])
  assert a==decimal(base[k]),(i,d,a,base[k])
  assert (a is None)==(b is None)
  nulls+=a is None
  if a==b: continue
  proposed+=1
  assert i not in v8 and i not in manual and before[k]==a
  assert a is not None and 350<=b<=2400 and r[d+'_source'] and r[d+'_reason']
  after[k]=b
  changes.append((k,d,a,b))
 if not changes: continue
 # Reconcile the independent snapshots against actual V13, not its V12 parent.
 conflict=any(None not in (a,b,c,d) and abs(c-d)>max(100,abs(a-b)) for a,b,c,d in zip(before,before[1:],after,after[1:]))
 if conflict:
  held.extend({'club_id':i,'club_name':r['club_name'],'date':d,'previous':float(a),'proposed':float(b),'reason':'combined V13/V14 adjacent-snapshot movement guard'} for _,d,a,b in changes)
  continue
 out[i]=[None]*4
 for k,d,a,b in changes:
  out[i][k]=float(b);counts[k]+=1
  accepted.append({'club_id':i,'date':d,'previous':float(a),'revised':float(b)})
assert proposed==3309 and nulls==8120 and len(accepted)+len(held)==proposed
target=src/'eloSnapshotsV14.json';write(target,out)
write(research/'v14-audit.json',{'source_commit':'9ca68849','source_sha256':hashlib.sha256(raw).hexdigest(),'baseline_sha256':sha(src/'eloSnapshotsV13.json'),'overlay_sha256':sha(target),'registry_ids':len(rows),'unrated_cells':nulls,'proposed_cells':proposed,'changed_ids':len(out),'changed_per_date':counts,'accepted':accepted,'held':held})
print('V14:',len(out),'clubs;',counts,'cells;',len(held),'held')
