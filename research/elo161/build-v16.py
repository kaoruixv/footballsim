"""Owner-requested pyramid-wide simulation prior normalization, immutable over V15."""
import collections,csv,gzip,hashlib,json,pathlib,statistics
root=pathlib.Path(__file__).resolve().parents[2]
src=root/'src/engine/club'; research=root/'research/elo161'
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p): return json.loads(p.read_bytes())
def write(p,x): p.write_text(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
def rows(p):
    with gzip.open(p,'rt',encoding='utf-8-sig',newline='') as f: return list(csv.DictReader(f))
# Structural judgement: four-date consistent, tier-tapered, not new observed Elo.
offsets=dict(SCO=50,GRE=45,CZE=40,AUT=45,NED=65,SRB=80,FIN=35,BLR=45,ALB=40,BUL=40,
    TUR=-45,MAR=-45,COL=-45,TUN=-55,QAT=-75,JPN=-35,MEX=-40,USA=-50,BOL=-60,SDN=-35,
    JOR=-70,IRQ=-50,MAS=-90,PAR=-35,SGP=-140,THA=-45)
up_taper=(1,.8,.65,.5,.4,.35); down_taper=(1,.9,.8,.75,.7,.7)
ned=(65,75,65,55,45,35)
dates=['2025-07-01','2026-01-01','2026-07-01','2027-01-01']
cols=['elo_2025_07','elo_2026_01','elo_2026_07','elo_2027_01']
owner=research/'v15-owner.csv.gz'; phase=research/'v14-phase3.csv.gz'
baseline=src/'eloSnapshotsV15.json'; previous=load(baseline)
audit15=load(research/'v15-audit.json')
assert sha(baseline)==audit15['overlay_sha256']
assert hashlib.sha256(gzip.decompress(owner.read_bytes())).hexdigest()==audit15['source_sha256']
data=rows(owner); evidence={r['club_id']:r for r in rows(phase)}
assert len(data)==len(evidence)==16049
def values(r): return [float(r[c]) if r[c] else None for c in cols]
def tiers(r):
    a,b=(int(r[k]) if r[k].isdigit() and int(r[k])>0 else None for k in ('tier_2026_01','tier_2026_07'))
    return [a or b or 4,a or b or 4,b or a or 4,b or a or 4]
def key(r,j): return (r['association'],tiers(r)[j],j)
groups=collections.defaultdict(list)
for r in data:
    for j,v in enumerate(values(r)):
        if v is not None: groups[key(r,j)].append(v)
medians={k:statistics.median(v) for k,v in groups.items()}
out={}; counts=[0]*4; held=collections.Counter(); changed=collections.Counter(); after=collections.defaultdict(list)
for r in data:
    i=r['club_id']; a=r['association']; vs=values(r); ts=tiers(r); delta=0
    if a in offsets and any(v is not None for v in vs):
        if i in previous:
            # Keep exact V15 owner edits and the rest of that club's time series.
            held[a]+=1
        else:
            e=evidence[i]
            # One shift per club across all dates keeps promotion/form changes intact.
            first=next(j for j,v in enumerate(vs) if v is not None)
            tier=min(6,max(1,ts[first]))
            base=ned[tier-1] if a=='NED' else offsets[a]*(up_taper if offsets[a]>0 else down_taper)[tier-1]
            rel=vs[first]-medians[key(r,first)]
            # Elite observations anchor the stronger tail. Lower-rated clubs get the
            # full correction; identical priors are not artificially differentiated.
            factor=1-.30*max(0,min(1,rel/240))
            if e['opening_method_'+('jan' if first<2 else 'jul')]=='dated':
                factor*=.8
            delta=round(base*factor,2)
            delta=max(350-min(v for v in vs if v is not None),min(delta,2400-max(v for v in vs if v is not None)))
            if delta:
                changed[a]+=1; out[i]=[None if v is None else round(v+delta,2) for v in vs]
    result=out.get(i,vs)
    for j,(u,v) in enumerate(zip(vs,result)):
        assert (u is None)==(v is None)
        if v is not None:
            after[key(r,j)].append(v)
            if u!=v: counts[j]+=1
    for j in range(3):
        if None not in (vs[j],vs[j+1],result[j],result[j+1]):
            assert abs(result[j+1]-result[j])<=abs(vs[j+1]-vs[j])+1e-7
    if i in out: assert a in offsets and i not in previous and all((v-u)*offsets[a]>0 for u,v in zip(vs,result) if u is not None)
summary=[]
for (a,t,j),before in sorted(groups.items()):
    if a not in offsets: continue
    new=after[a,t,j]; assert len(before)==len(new)
    summary.append(dict(association=a,tier=t,date=dates[j],count=len(before),before=round(statistics.median(before),2),after=round(statistics.median(new),2)))
# A meaningful cohort must not acquire a new adjacent-tier inversion.
by_key={(r['association'],r['tier'],r['date']):r for r in summary}
for (a,t,date),upper in by_key.items():
    lower=by_key.get((a,t+1,date))
    if lower and min(upper['count'],lower['count'])>=5 and upper['before']>=lower['before']:
        assert upper['after']>=lower['after'],(upper,lower)
assert set(changed)==set(offsets)
assert sum(v is None for r in data for v in values(r))==8120
for a in offsets:
    for row in summary:
        if row['association']==a and row['tier']==1:
            assert (row['after']-row['before'])*offsets[a]>0,(a,row)
target=src/'eloSnapshotsV16.json';write(target,out)
write(research/'v16-audit.json',dict(baseline_sha256=sha(baseline),source_sha256=sha(owner),evidence_sha256=sha(phase),overlay_sha256=sha(target),registry_ids=len(data),unrated_cells=8120,changed_ids=len(out),changed_per_date=counts,offsets=offsets,changed_by_association=dict(changed),owner_clubs_held=dict(held),cohorts=summary,policy='Owner-requested simulation-only pyramid correction; historical source values and V15 owner club series intact; constant club-specific offset derived at earliest rated date, tier taper, elite and dated-evidence attenuation; unknown tier uses counterpart or T4.'))
print('V16',len(out),'clubs',counts,'owner clubs held',sum(held.values()))
