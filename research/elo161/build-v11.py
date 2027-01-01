"""Build the immutable, sparse V11 rating overlay and peer audit from pinned V10 inputs."""
import collections as C, hashlib, json, pathlib, statistics as S, sys
root=pathlib.Path(__file__).resolve().parents[2]; src=root/'src/engine/club'; research=root/'research/elo161'
read=lambda p:json.loads(p.read_bytes())
input=read(research/'v11-input.json');v10=read(src/'eloSnapshotsV10.json');anchors={**read(src/'eloGlobalV9.json'),**read(src/'eloRatingsV8.json')}; assert set(v10)==set(anchors)
base={i:[v[0],*anchors[i],v[1]] for i,v in v10.items()};result={i:v.copy() for i,v in base.items()};groups=C.defaultdict(list)
for i,x in input['cohorts'].items():
 for j,g in enumerate(x['groups']):
  if g and base[i][j+1] is not None:groups[g,j].append(i)
medians={k:S.median(base[i][k[1]+1] for i in ids) for k,ids in groups.items()}
round2=lambda x:round(x,2)
clamp=lambda x,lo,hi:max(lo,min(hi,x))
for (g,j),ids in groups.items():
 if g not in input['targets']:continue
 target=input['targets'][g][j]; med=medians[g,j]; ix=(0,1) if j==0 else (2,3); ai=j+1
 for i in ids:
  initial=base[i][ai];gap=initial-med
  # CRO July priors were implausibly compressed into near-identical upper anchors
  # and a few very low values. Bound the inherited deviation; elsewhere retain rank.
  adjusted=target+clamp(gap*.55,-100,100) if g=='CRO.2' and j==1 else target+gap
  if g=='NZL.1':
   # All old regional priors were tied. 2025 final-table points inform Jan 2026
   # onward; July 2025 remains a retrospective estimate, not a historical observation.
   obs=input['observations'].get(i,{})
   if 'nz25' in obs:
    p,n=obs['nz25']; adjusted=target+clamp(95*(p/n-1.45),-125,125)
    if input['cohorts'][i]['name']=='Auckland City FC':adjusted=max(adjusted,1380)
  shift=adjusted-initial
  for k in ix:
   # Do not backdate the 2025 final-table ranking to July 2025.
   if base[i][k] is not None:result[i][k]=round2(base[i][k]+(target-med if g=='NZL.1' and k==0 else shift))
# A bounded December performance adjustment for cohorts with full table observations.
# Points-per-game is supporting evidence, not a fabricated fixture replay. The
# 2026 Jan/July anchors never consume year-end 2026 results.
for i,o in input['observations'].items():
 g=input['cohorts'][i]['groups'][1]
 if result[i][3] is None:continue
 if 'nz26' in o:
  p,n=o['nz26']; level=1260+clamp(105*(p/n-1.45),-145,145)
  if input['cohorts'][i]['name']=='Auckland City FC':level=max(level,1380)
  result[i][3]=round2(.40*result[i][3]+.60*level)
 elif 'cro26' in o:
  p,n=o['cro26'];level=input['targets'][g][1]+clamp(105*(p/n-1.45),-115,115)
  result[i][3]=round2(.40*result[i][3]+.60*level)
# Explicitly approved 41 review proposals (including the seven independently
# resolved source holds) take precedence over cohort prior estimates.
for i,x in input['manual'].items():
 assert i in base and all(v is not None for v in base[i]);result[i]=x['ratings']
changed={i:v for i,v in sorted(result.items()) if v!=base[i]}
assert len(input['manual'])==41 and sum(x.get('hold_resolved',False) for x in input['manual'].values())==7
for i,v in changed.items():
 assert len(v)==4 and all((a is None)==(b is None) and (a is None or 350<=b<=2400) for a,b in zip(base[i],v))
assert set(changed)<=set(input['cohorts'])|set(input['manual'])
# A sparse four-date row never adds a missing rating or an unverified identity.
out=src/'eloSnapshotsV11.json'; out.write_text(json.dumps(changed,sort_keys=True,separators=(',',':'))+'\n')
summary=[]
for (g,j),ids in sorted(groups.items()):
 a=j+1; adjacent=0 if j==0 else 3
 before=S.median(base[i][a] for i in ids);after=S.median(result[i][a] for i in ids)
 old=[base[i][adjacent] for i in ids if base[i][adjacent] is not None];new=[result[i][adjacent] for i in ids if result[i][adjacent] is not None]
 summary.append({'group':g,'anchor':'2026-01-01' if j==0 else '2026-07-01','rated':len(ids),'changed':sum(base[i][a]!=result[i][a] for i in ids),'median_before':before,'median_after':after,'outer_median_before':S.median(old) if old else None,'outer_median_after':S.median(new) if new else None,'range_before':[min(base[i][a] for i in ids),max(base[i][a] for i in ids)],'range_after':[min(result[i][a] for i in ids),max(result[i][a] for i in ids)],'target':input['targets'].get(g,[None,None])[j]})
report={'baseline':input['baseline'],'inputs_sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [research/'v11-input.json',src/'eloSnapshotsV10.json',src/'eloRatingsV8.json',src/'eloGlobalV9.json']},'overlay_sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'registry_ids':len(base),'changed_ids':len(changed),'manual_ids':len(input['manual']),'verified_holds':7,'cohort_only_ids':len(set(changed)-set(input['manual'])),'changed_per_date':[sum(base[i][j]!=v[j] for i,v in changed.items()) for j in range(4)],'cohorts':summary,'manual':{i:{'name':x['name'],'before':base[i],'after':result[i],'verified_hold':x.get('hold_resolved',False)} for i,x in input['manual'].items()},'notes':'Cohort translations preserve prior rank except bounded CRO.2 normalisation and dated NZ/CRO table evidence. Causal simulation settlement unchanged; manual estimates are not observed Elo. No membership/fixture changes or missing-rating imputation.'}
(research/'v11-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print('changed',report['changed_ids'],'cohort-only',report['cohort_only_ids'],'per date',report['changed_per_date']);print('\n'.join(f"{s['group']} {s['anchor']}: {s['rated']} {s['median_before']} -> {s['median_after']}" for s in summary if s['target'] is not None))
