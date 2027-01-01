"""Reproduce the audited V13 sparse performance overlay; old policies are unchanged."""
import collections,csv,hashlib,json,pathlib,re
from decimal import Decimal
root=pathlib.Path(__file__).resolve().parents[2]
src=root/'src/engine/club'; research=root/'research/elo161'
def load(p): return json.loads(p.read_bytes())
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def write(p,x): p.write_text(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
def read(p):
 with p.open(newline='') as f: return list(csv.DictReader(f))
dates=['2025-07-01','2026-01-01','2026-07-01','2027-01-01']
v10=load(src/'eloSnapshotsV10.json');v11=load(src/'eloSnapshotsV11.json');v12=load(src/'eloSnapshotsV12.json')
v8=load(src/'eloRatingsV8.json');anchors={**load(src/'eloGlobalV9.json'),**v8}
manual=load(research/'v11-input.json')['manual']
assert set(v10)==set(anchors) and len(anchors)==16049
submitted=read(research/'v13-submitted.csv');audited=read(research/'v13-row-audit.csv')
key=lambda x:(x['club_id'],x['snapshot_date'])
assert len(submitted)==len(audited)==4055 and len(set(map(key,submitted)))==4055
decisions={key(x):x for x in audited}; assert set(decisions)==set(map(key,submitted))
rows={}; counts=[0]*4; reasons=collections.Counter(); assocs=collections.Counter(); cohorts=collections.defaultdict(list); accepted=[]; registry_cohorts=collections.defaultdict(list); registry_sizes={}; registry_hashes=set()
for x in submitted:
 i,date=key(x);d=decisions[i,date];j=dates.index(date)
 assert i in anchors and i not in v8 and i not in manual
 prior=v12.get(i,v11.get(i,[v10[i][0],*anchors[i],v10[i][1]]))[j]
 assert prior is not None and Decimal(str(prior))==Decimal(x['previous_elo'])
 delta=Decimal(x['revised_elo'])-Decimal(x['previous_elo'])
 m=re.search(r'delta ([+-]?\d+(?:\.\d+)?) Elo',x['reason'])
 assert m and abs(Decimal(m[1])-delta)<=Decimal('.01')
 assert abs(delta)<=35 and x['evidence_date']<date and 350<=float(x['revised_elo'])<=2400
 if d['decision']!='accept':
  assert d['decision']=='hold' and d['reason'];reasons['hold']+=1;continue
 assert d['verified_source'] and d['reason'] and 'support.google.com' not in x['evidence_url']
 assert d['phase3_status']=='baseline prior' and float(d['phase3_delta'])==0 and d['identity_match']=='yes'
 assert d['membership_match'] in ('yes','dated evidence')
 g=d['cohort_key'];size=int(d['cohort_size']);assert size>0
 assert registry_sizes.setdefault(g,size)==size
 registry_hashes.add(d['registry_sha256']);registry_cohorts[g].append(float(delta))
 rows.setdefault(i,[None]*4)[j]=float(x['revised_elo'])
 counts[j]+=1;assocs[x['association']]+=1;reasons['accept']+=1
 cohorts[(date,x['association'],x['league_code'])].append(float(delta))
 accepted.append({'club_id':i,'date':date,'previous':float(prior),'revised':float(x['revised_elo'])})
# Reject new extreme adjacent-snapshot jumps; do not normalize accepted values.
for i,values in rows.items():
 before=v12.get(i,v11.get(i,[v10[i][0],*anchors[i],v10[i][1]]))
 after=[a if b is None else b for a,b in zip(before,values)]
 for a,b,c,d in zip(before,before[1:],after,after[1:]):
  if a is not None and b is not None:
   assert abs(c-d)<=max(100,abs(a-b))+1e-8,(i,before,after)
assert len(registry_hashes)==1
means={g:sum(vs)/registry_sizes[g] for g,vs in registry_cohorts.items()}
assert all(len(registry_cohorts[g])<=registry_sizes[g] and abs(m)<=5+1e-8 for g,m in means.items())
out=src/'eloSnapshotsV13.json';write(out,rows)
audit={'registry_ids':len(anchors),'rows':len(submitted),'decisions':dict(reasons),'changed_ids':len(rows),'changed_per_date':counts,'associations':dict(assocs),'source_sha256':sha(research/'v13-submitted.csv'),'audit_sha256':sha(research/'v13-row-audit.csv'),'overlay_sha256':sha(out),'baseline_sha256':sha(src/'eloSnapshotsV12.json'),'accepted':accepted,'registry_sha256':next(iter(registry_hashes)),'max_abs_registered_cohort_mean_delta':max(map(abs,means.values())),'registered_cohort_mean_delta':{g:round(m,6) for g,m in means.items()},'cohort_subset_mean_delta':{'|'.join(k):round(sum(v)/len(v),2) for k,v in cohorts.items()},'notes':'Provisional bounded performance differentiation; audited source stats, not independently observed Elo. Held source/identity/date/membership conflicts remain V12. Existing policies unchanged.'}
write(research/'v13-audit.json',audit)
print('V13',reasons,len(rows),counts,len(assocs),'associations')
