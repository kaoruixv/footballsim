"""Paired resampling by edition (or calendar year for the worldwide sample)."""
import collections,json,random,sys,pathlib
root=pathlib.Path(sys.argv[1])
variants=['baseline','classic','neutral','calibrated']
rows={v:[json.loads(l) for l in (root/(v+'.jsonl')).read_text().splitlines()] for v in variants}
base=rows['baseline']
assert all([r['i'] for r in run]==[r['i'] for r in base] for run in rows.values())
def mean(x):return sum(x)/len(x)
def delta(idx,v,stat):
    groups=collections.defaultdict(list)
    for i in idx:
        r=base[i]
        groups[r.get('edition',r['year'])].append(rows[v][i][stat]-r[stat])
    units=[(sum(x),len(x)) for x in groups.values()]
    rand=random.Random(301483)
    diffs=[]
    for _ in range(2000):
        sample=rand.choices(units,k=len(units))
        diffs.append(sum(t for t,n in sample)/sum(n for t,n in sample))
    diffs.sort()
    return ('%.4f to %.4f'%(diffs[50],diffs[1949])) if len(units)>1 else 'single year'
def show(label,idx):
    if not idx:return
    print('\n###',label,'·',len(idx),'fixtures\n')
    print('| Model | Brier | Δ 95% | Log loss | Δ 95% | Draw | Goals | 0–0 | 1–1 | 5+ | Upset | Host win | Net Elo |')
    print('|---|'+'---:|'*12)
    for v in variants:
        rr=[rows[v][i] for i in idx]
        score=[m for m in rr if m['scores']]
        def fmt(ls):return '%.4f'%mean(ls) if ls else '—'
        def residual(pool,pred,obs):return fmt([pred(m)-obs(m) for m in pool])
        result=[v,fmt([r['brier'] for r in rr]),delta(idx,v,'brier') if v!='baseline' else '—',
          fmt([r['loss'] for r in rr]),delta(idx,v,'loss') if v!='baseline' else '—',
          residual(rr,lambda m:m['p'][1],lambda m:m['y']==1),
          residual(score,lambda m:m['goals'],lambda m:m['hg']+m['ag']),
          residual(score,lambda m:m['nil'],lambda m:m['hg']+m['ag']==0),
          residual(score,lambda m:m['one'],lambda m:m['hg']==m['ag']==1),
          residual(score,lambda m:m['tail'],lambda m:m['hg']+m['ag']>=5),
          residual([m for m in rr if abs(m['gap'])>=150],lambda m:m['p'][2 if m['gap']>0 else 0],lambda m:m['y']==(2 if m['gap']>0 else 0)),
          residual([m for m in rr if m['hostSide']!=1],lambda m:m['p'][m['hostSide']],lambda m:m['hostSide']==m['y']),
          fmt([m['drift'] for m in rr])]
        print('| '+' | '.join(result)+' |')
print('# Paired validation · Beta 0.7.30\n')
print('Each fixture uses '+(sys.argv[2] if len(sys.argv)>2 else '64')+' trials per variant. Lower Brier and log loss are better. Intervals compare each model with Beta 0.7.29 using 2,000 paired resamples of years or qualifying editions. Brier includes a Monte Carlo bias correction. Probabilities use half-count smoothing. Columns from Draw through Host win give predicted minus observed values in probability units or goals per game. Upsets are outright wins by teams trailing by at least 150 raw Elo. Net Elo measures mean combined change per fixture. Score residuals exclude World Cup knockouts and 1954 World Cup groups. The South American sample has only three editions, so its intervals are indicative.\n')
world=[i for i,r in enumerate(base) if 'edition' not in r]
show('Worldwide',world)
show('South American qualifying',[i for i,r in enumerate(base) if 'edition' in r])
for name,fn in [('Region',lambda m:m['region']),('City',lambda m:'matched' if m['city'] else 'proxy'),('Gap',lambda m:'300+' if abs(m['gap'])>=300 else 'under 300'),('Era',lambda m:str(m['year']//10*10))]:
    for k in sorted(set(fn(base[i]) for i in world)):show(name+' '+k,[i for i in world if fn(base[i])==k])
