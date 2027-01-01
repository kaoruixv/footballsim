import pathlib,json,csv,re,hashlib,collections,math
p=pathlib.Path.home()/'Downloads'; base=pathlib.Path.cwd()/'work/161-integration'; src=base/'src/engine/club'; hashes={}
def load(path):
    f=path.read_bytes(); hashes[str(path.relative_to(base)) if path.is_relative_to(base) else path.name]=hashlib.sha256(f).hexdigest(); return json.loads(f)
def read_csv(path):
    f=path.read_bytes(); hashes[path.name]=hashlib.sha256(f).hexdigest(); return {r['club_id']:r for r in csv.DictReader(f.decode('utf-8-sig').splitlines())}
def n(x):
    try: f=float(x); return f if math.isfinite(f) else None
    except (ValueError,TypeError): return None
j=load(p/'05_elo_research.json');v8=load(src/'eloRatingsV8.json');v9=load(src/'eloGlobalV9.json');a=read_csv(p/'elo_2025_07_01_calibrated.csv'); b=read_csv(p/'footballsim_161_elo_2027_01_01_calibrated.csv');pa=read_csv(p/'elo_2025_07_01_precomputed.csv');pb=read_csv(p/'elo_2027_01_01_precomputed.csv');q={r[0]:r for r in j['clubs']};u={r[0]:r for r in j['unresolved_identity_rows_not_research_targets']}; allq={**u,**q}; reg={**v9,**v8}; starts=['2026-01-01','2026-07-01']; membership=collections.defaultdict(lambda:collections.defaultdict(list)); identities=collections.defaultdict(list)
def add(start,code,tier,clubs,source,kind):
    for c in clubs:
        if not isinstance(c,dict) or not c.get('id'):continue
        i=c['id']; identities[i].append((c.get('name'),c.get('association'),source));
        if tier is not None and re.match(r'^[A-Z]{3}\.[1-9]\d*(?:\.|$)',code):
            membership[i][start].append({'competition':code,'tier':tier,'kind':kind,'source':source,'elo':n(c.get('elo')),'eloDate':c.get('eloDate'),'estimate':n(c.get('estimate'))})
for st in starts:
    for pth in sorted((base/'club-data/c0-18'/st/'core').glob('*.json')):
        o=load(pth); cs=o.get('clubs') or {}; add(st,o.get('competition',''),o.get('tier'),cs.values() if isinstance(cs,dict) else cs,str(pth.relative_to(base)),'core-pack')
# Exact source expansion merge order mirrors domesticExpansion.ts.
fields={st:{} for st in starts}
def merge(path,sub=None):
    o=load(path); o=o[sub] if sub else o
    for st in starts:
        for k,v in o.get(st,{}).items():fields[st][k]=(v,str(path.relative_to(base)))
merge(src/'domesticExpansion.json');merge(src/'newZealand.json','fields');merge(src/'russianDivisionB.json');merge(base/'research/americas161/mex-col-ecu/mexico-fields.json');merge(src/'americasChlUryPerPools161.json');merge(src/'americasMexColEcuPools161.json');
for pth,sub in [(src/'americasArgentinaFeeder161.json','fields'),(src/'brazilFeeder.json',None),(src/'americasBrazilD161.json',None)]:
    o=load(pth); o=o[sub] if sub else {o['code']:o}
    for st in starts:
        for k,v in o.items():fields[st][k]=(v,str(pth.relative_to(base)))
for nme in ['depthWestFranceSpain','depthWestFranceFeeders','depthWestNetherlandsFeeders','depthWestPortugal','depthWestPortugalFeeders','depthWestSpainFeeders','depthWestItalyFeeders','depthWestAustria','depthWestAustriaPools','depthWestBelgium','depthWestItalyAustria','depthWestBeneluxPortugal']:
    merge(src/(nme+'.json'))
for st in starts:
    for code,(v,source) in fields[st].items():
        tier=v.get('tier'); cs=v.get('clubs') or []; priors=v.get('priors') or {}; cs=[{**c,'estimate':c.get('estimate',priors.get(c['id']))} for c in cs]; kind='expansion-feeder' if v.get('rule',{}).get('feederOnly') and code!='BRA.3' else 'expansion-pack'; add(st,code,tier,cs,source,kind)
def select_record(lst):
    # If current core and expansion supply overlapping code/role retain alternatives;
    # prefer playable exact dated members over feeder records, then lowest tier.
    order={'core-pack':0,'expansion-pack':1,'expansion-feeder':2,'playable-league':3,'database-only':4,'feeder':5}
    if not lst:return None
    return sorted(lst,key=lambda x:(order.get(x['kind'],6),x['tier'] if x['tier'] is not None else 99,x['competition']))[0]
def tag(i,st):
    e=allq.get(i,[None]*8+[{}])[8].get(st,[])
    if not e:return None
    return dict(zip(j['research_evidence_columns'],e))
def proposal(row,which):
    if not row:return None
    keys={'original':'original_elo','revised':'revised_elo','delta':'elo_delta' if which=='A' else 'revision_delta'}
    return {**{k:n(row.get(v)) for k,v in keys.items()}, 'confidence':row.get('confidence'),'adjustment_type':row.get('provenance_type' if which=='A' else 'adjustment_type'),'reason':row.get('adjustment_reason'),'evidence':row.get('supporting_evidence'),'outlier_flag':row.get('outlier_flag'),'competition':row.get('competition_2025_26' if which=='A' else 'competition'),'tier':n(row.get('tier'))}
meta={}
for i in sorted(set(reg)|set(allq)|set(a)|set(b)|set(membership)|set(identities)):
    row=allq.get(i); ident=identities.get(i,[]); names=[x[0] for x in ident if x[0]]; assoc=[x[1] for x in ident if x[1]]
    nm=next(iter(names),None) or (row[1] if row else None) or a.get(i,{}).get('club_name') or b.get(i,{}).get('club_name') or None
    ac=next(iter(assoc),None) or a.get(i,{}).get('association') or b.get(i,{}).get('association') or None
    if not ac and row and row[6]:ac=row[6][0][1][:3] if re.match(r'^[A-Z]{3}\.',row[6][0][1]) else None
    m={}; alternate={}
    for st in starts:
        local=membership[i].get(st,[]); queue=[]
        for st2,code,kind in row[6] if row else []:
            if st!=st2: continue
            mt=re.match(r'^[A-Z]{3}\.(\d+)(?:\.|$)',code)
            if mt:queue.append({'competition':code,'tier':int(mt.group(1)),'kind':kind,'source':'05_elo_research.json'})
        alternate[st]=local if local else queue; m[st]=select_record(alternate[st])
    x=reg.get(i,[None,None]); ja=tag(i,starts[0]); ju=tag(i,starts[1]); held=[]
    if i in u:held.append('unresolved_identity')
    if i not in reg and i in allq:held.append('not_in_v8_v9_registry')
    if nm is None:held.append('missing_name')
    if len(set(assoc))>1:held.append('association_conflict')
    if not any(m[st] and m[st]['source']!='05_elo_research.json' for st in starts):held.append('no_current_exact_league_membership')
    if i in v8:held.append('v8_anchor_lock')
    if i not in reg and i in q:held.append('agent_a_staged_prior_only')
    if ju and ju.get('confidence')=='prior-only' and ju.get('method')=='dated':held.append('dated_prior_no_subjective_adjustment')
    prA=proposal(a.get(i),'A');prB=proposal(b.get(i),'B')
    if prA and prA['adjustment_type'] in ['subjective_estimate','json_staged_prior']:held.append('agent_a_future_prior_imputation')
    if prA and prA['adjustment_type']=='calibrated_2025_07_01':held.append('agent_a_revision_missing_independent_date_source')
    if prB and prB['adjustment_type']=='evidence_plus_calibration':held.append('agent_b_stale_replay_proposal')
    if prB and prB['adjustment_type']=='subjective_prior_recalibration' and (i in v8 or not ju or [ju.get('confidence'),ju.get('method')] not in [['prior-only','evidence'],['prior-only','registry']]):held.append('agent_b_ineligible_subjective_adjustment')
    pa1=pa.get(i,{});pb1=pb.get(i,{})
    meta[i]={'name':nm,'association':ac,'priority':row[2] if row else None,'v8_locked':i in v8,'registry':('v8' if i in v8 else 'v9' if i in v9 else 'none'),'anchor_jan':x[0],'anchor_jul':x[1], 'anchor_status_jan':ja,'anchor_status_jul':ju,'competition_jan':m[starts[0]]['competition'] if m[starts[0]] else None,'tier_jan':m[starts[0]]['tier'] if m[starts[0]] else None,'competition_jul':m[starts[1]]['competition'] if m[starts[1]] else None,'tier_jul':m[starts[1]]['tier'] if m[starts[1]] else None,'membership_jan':m[starts[0]],'membership_jul':m[starts[1]],'membership_alternatives':alternate,'proposal_a':prA,'proposal_b':prB,'old_played_a':n(pa1.get('played_h2_2025')),'old_played_b':n(pb1.get('played_h2')),'holds':held}
path=pathlib.Path('/tmp/fs161-elo-meta.json');path.write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':'))+'\n'); hp=pathlib.Path('/tmp/fs161-elo-meta-hashes.json'); hp.write_text(json.dumps(hashes,indent=2)+'\n'); print('metadata',len(meta),'registry',len(reg),'hash',hashlib.sha256(path.read_bytes()).hexdigest(),'sources',len(hashes)); print('145 staged extras',sum('agent_a_staged_prior_only' in x['holds'] for x in meta.values()),'current membership',sum('agent_a_staged_prior_only' in x['holds'] and 'no_current_exact_league_membership' not in x['holds'] for x in meta.values()));print('anchor unresolved',sum('unresolved_identity' in x['holds'] for x in meta.values())); print('agent csv hashes',[(k,v) for k,v in hashes.items() if k.endswith('.csv') or k=='05_elo_research.json'])
