"""Audit and produce seed-neutral dated Elo estimates from the reviewed fixture union.
Usage: python3 agent-c-replay.py META FIXTURES OUTPUT AUDIT
The two 2026 anchor snapshots never change; proposals without independent evidence
are not imported. July 2025 is retrospective, not an observed historical rating.
"""
import collections as C, hashlib, json, math, pathlib, statistics, sys
meta_path, fixtures_path, out_path, audit_path = map(pathlib.Path,sys.argv[1:])
m=json.loads(meta_path.read_bytes()); ledger=json.loads(fixtures_path.read_bytes())
fixtures=ledger['fixtures']; ids=set(m); seen=set(); days=set()
for f in fixtures:
    assert '2025-07-01'<=f['date']<'2026-01-01' or '2026-07-01'<=f['date']<'2027-01-01'
    assert f['home']!=f['away'] and {f['home'],f['away']}<=ids
    assert all(type(f[k]) is int and f[k]>=0 for k in ['hg','ag'])
    key=(f['date'],f['home'],f['away']); assert key not in seen; seen.add(key)
    for i in [f['home'],f['away']]:
        key=(f['date'],i); assert key not in days; days.add(key)

def rnd(x): return math.floor(x+0.5)
def round2(x): return rnd(x*100)/100

def replay(prior, games):
    delta=C.Counter(); residual=C.Counter(); played=C.Counter(); groups=C.defaultdict(set)
    for f in games:
        h,a=f['home'],f['away']; assert h in prior and a in prior
        home,away=prior[h],prior[a]; actual=1 if f['hg']>f['ag'] else 0 if f['hg']<f['ag'] else .5
        # The engine keys European adjustments by competition, not the ledger's kind label.
        european=f['competition'].startswith('UEFA.')
        r=actual-1/(1+10**((away-home-(0 if f['neutral'] else 45))/400))
        raw=(1500 if european else 1000)*r; winner=home if raw>=0 else away
        change=rnd(raw*max(.65,1-max(0,winner-1930)/600))
        winner_id=h if change>0 else a
        bonus=rnd(abs(change)*.15) if european and m[winner_id]['registry']!='v9' else 0
        delta[h]+=change+(bonus if change>0 else 0);delta[a]+=-change+(bonus if change<0 else 0)
        residual[h]+=r;residual[a]-=r;played[h]+=1;played[a]+=1
        if f['kind']=='domestic' and not european: groups[f['competition']].update((h,a))
    means={code:statistics.mean(prior[i] for i in group) for code,group in groups.items()}
    targets={i:means[code] for code,group in sorted(groups.items(),reverse=True) for i in group}
    out=prior.copy()
    for i,n in played.items():
        before=prior[i];after=before+delta[i]/100
        if m[i]['registry']!='v9':
            gap=before-after;anchor=math.copysign(min(5,max(0,abs(gap)-100)*.025),gap)
            pull=max(-5,min(5,(targets[i]-after)*.015)) if i in targets else 0
            surprise=residual[i]/n; swing=math.copysign(min(15,90*max(0,abs(surprise)-.05)*n/(n+8)),surprise)
            after=max(350,min(2400,after+anchor+pull+round2(swing)))
        out[i]=round2(after)
    return out,played

jan={i:x['anchor_jan'] for i,x in m.items() if x['anchor_jan'] is not None};jul={i:x['anchor_jul'] for i,x in m.items() if x['anchor_jul'] is not None}
g25=[g for g in fixtures if g['date'][:4]=='2025'];g26=[g for g in fixtures if g['date'][:4]=='2026']; prior=jan.copy()
for iteration in range(100):
    result,p25=replay(prior,g25); err=max(abs(jan[i]-result[i]) for i in p25)
    if err<=.03: break
    for i in p25: prior[i]=round2(max(350,min(2400,prior[i]+.75*(jan[i]-result[i]))))
result,p25=replay(prior,g25); post,p26=replay(jul,g26)
# Numerical residuals are retained as explicit holds, never concealed by forcing equality.
residuals={i:round2(result[i]-jan[i]) for i in p25 if abs(result[i]-jan[i])>.05}
# Output only existing anchors; no imputed/unknown identities gain a fabricated rating.
rows={i:[prior.get(i),post.get(i)] for i in sorted(jan.keys()|jul.keys())}
for i,v in rows.items():
    assert len(v)==2 and all(n is None or math.isfinite(n) for n in v)
    if i in jan and i not in p25: assert v[0]==jan[i]
    if i in jul and i not in p26: assert v[1]==jul[i]
    if i in residuals: v[0]=jan[i]
assert all(i in jan or i in jul for i in rows)
out_path.write_text(json.dumps(rows,sort_keys=True,separators=(',',':'))+'\n')
stat={}
for n,g,p,k,anchors in [('2025',g25,p25,'proposal_a',jan),('2026',g26,p26,'proposal_b',jul)]:
    changed=[(i,x[k]) for i,x in m.items() if x[k] and x[k]['original'] is not None and x[k]['revised'] is not None and x[k]['original']!=x[k]['revised']]
    col=0 if n=='2025' else 1
    stat[n]={'matches':len(g),'clubs_played':len(p),'ratings':len(anchors),'carry_forward':len(anchors)-len(p),'source_kind_corrections':sum(f['kind']!='uefa' and f['competition'].startswith('UEFA.') for f in g),'agent_revisions_held':len(changed),'agent_revisions_without_current_games':sum(i not in p for i,_ in changed),'locked_without_games':sum(i not in p and m[i]['v8_locked'] for i,_ in changed),'large_rating_changes':sum(abs(rows[i][col]-anchors[i])>=80 for i in p),'max_abs_rating_change':max(abs(rows[i][col]-anchors[i]) for i in p)}
audit={'inputs':{str(p.name):hashlib.sha256(p.read_bytes()).hexdigest() for p in (meta_path,fixtures_path)},'baseline':ledger['metadata']['currentBaseline'],'fixture_exclusions':ledger['metadata']['exclusionCounts'],'snapshot_sha256':hashlib.sha256(out_path.read_bytes()).hexdigest(),'registry_rows':len(rows),'stats':stat,'backsolve_iterations':iteration+1,'backsolve_hold_residuals':residuals,'policy':'Seed-neutral replay: deterministic V9 expected transfer/damping, European bonus by competition, expansion paired transfers, mean pull from verified domestic participants, expected swing amplitude 1. Retrospective July 2025 estimates use Jan 2026 anchors, never labelled observed; January 2027 updates July 2026 anchors. Unsourced proposals held, not overwritten. No played-match signal means exact carry-forward.'}
# Cross-snapshot identity and tier audit (all four dates use the same stable ID).
common=[i for i,v in rows.items() if all(x is not None for x in [*v,m[i]['anchor_jan'],m[i]['anchor_jul']])]
audit['cross_snapshot']={'both_rated':len(common),'retrospective_all_four_span_at_least_200':sum(abs(rows[i][1]-rows[i][0])>=200 for i in common),'association_tier_stable':sum(m[i]['tier_jan']==m[i]['tier_jul'] and m[i]['tier_jan'] is not None for i in common),'unresolved_named_or_identity_holds':sum('unresolved_identity' in x['holds'] for x in m.values()),'july_2025_imputations_held':sum('agent_a_future_prior_imputation' in x['holds'] for x in m.values()),'new_json_prior_rows_held':sum('agent_a_staged_prior_only' in x['holds'] for x in m.values()),'missing_july_prior':sum(v[1] is None for v in rows.values()),'missing_january_prior':sum(v[0] is None for v in rows.values())}
for key,idx,anchor,tier in [('2025',0,'anchor_jan','tier_jan'),('2026',1,'anchor_jul','tier_jul')]:
    groups=C.defaultdict(list)
    for i,v in rows.items():
        if v[idx] is not None and m[i][tier] is not None and m[i].get('association'):groups[(m[i]['association'],m[i][tier])].append(i)
    stat[key]['league_tier_median_examples']={f'{assoc}.{t}':{'n':len(ids),'anchor_median':round(statistics.median(m[i][anchor] for i in ids),2),'snapshot_median':round(statistics.median(rows[i][idx] for i in ids),2)} for (assoc,t),ids in sorted(groups.items()) if assoc in ('ENG','ESP','GER','ITA','FRA','BRA','ARG') and len(ids)>=10}
    stat[key]['largest_changes']=[{'id':i,'name':m[i]['name'],'delta':round(v[idx]-m[i][anchor],2)} for i,v in sorted(((i,v) for i,v in rows.items() if v[idx] is not None),key=lambda q:abs(q[1][idx]-m[q[0]][anchor]),reverse=True)[:15]]
audit_path.write_text(json.dumps(audit,indent=2)+'\n');print(json.dumps(audit,indent=2)[:5000])
