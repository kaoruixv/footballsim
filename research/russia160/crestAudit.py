"""Frozen 1.5.2 feeder and Russian candidate crest audit; no asset import.
Run from work/160-russia, before adding Russian expansion fields. The runtime
feeder scope is the baseline domesticExpansion/newZealand explicit feeder rules;
I1 includes many unactivated and undated candidate fields and is reported apart.
"""
import collections, csv, hashlib, json, sqlite3, unicodedata
from functools import lru_cache
from pathlib import Path

root = Path.cwd()
out = root/'research/russia160'
starts = ('2026-01-01','2026-07-01')
def load(p): return json.loads((root/p).read_text())
conn = sqlite3.connect(f'file:{root}/research/db150/FootballSim-1.5.0.sqlite?mode=ro', uri=True)
conn.row_factory = sqlite3.Row
aliases = load('src/data/clubCrestAliases.json')
reserves = load('src/engine/club/reserveIdentities.json')
held = {Path(r['target']).name for r in load('research/artwork152/local-preview-manifest.json') if r['kind']=='club' and not r['publicationCleared']}
crests = root/'club-data/c0-18/crests'
source_rows = {r['club_id']:dict(r) for r in conn.execute('''select c.*,a.sha256,a.rights,a.url,a.label from crest c left join artwork a on a.path=c.path''')}
club_rows = {r['id']:dict(r) for r in conn.execute('select * from club')}

@lru_cache(None)
def sha(p):
    p = Path(p)
    return hashlib.sha256(p.read_bytes()).hexdigest() if p.is_file() and p.stat().st_size else None

def valid_file(name):
    if not name or Path(name).name != name or Path(name).suffix not in ('.png','.svg'): return False
    p = crests/name
    return p.is_file() and p.stat().st_size>0

def renderer(club):
    if club.get('identityReview') or club.get('profile',{}).get('identityReview'):
        return 'identity-review',''
    cid = club['id']
    ext = club.get('crest') or club.get('profile',{}).get('crest')
    reserve = reserves.get(cid,{})
    for kind,name in [('explicit',f'{cid}.{ext}' if ext else None),('alias',aliases.get(cid)),('reserve-parent',f"{reserve.get('parent')}.{reserve.get('crest')}" if reserve.get('parent') and reserve.get('crest') else None)]:
        if valid_file(name): return ('publication-held' if name in held else 'bundled-existing'),name
    return 'unmapped',''

def source_for(cid):
    s = source_rows.get(cid,{})
    p = s.get('path') or ''
    matches = bool(p and s.get('sha256') and sha(str(root/p))==s['sha256'])
    review = s.get('review') or ''
    method = s.get('method') or 'no-I1-record'
    in_bundle = bool(p and (root/p).parent == crests and valid_file(Path(p).name))
    source_held = bool(in_bundle and Path(p).name in held)
    rights = s.get('rights') or ''
    licence_lead = any(k in rights.lower() for k in ('pd-textlogo','pd-simple','commons_simple','cc-by','cc by','cc0'))
    if review: status = 'identity/source review hold'
    elif matches and in_bundle and method in ('direct','alias','parent') and not source_held:
        status = 'existing bundled exact checksum; reuse review only'
    elif matches and in_bundle and source_held: status = 'publication-held bundled bytes'
    elif matches and licence_lead: status = 'local licence lead; edition and rights review required'
    elif matches: status = 'private source / unverified publication rights'
    elif p: status = 'source bytes or checksum unavailable'
    else: status = 'no exact artwork source'
    return {'source_status':status,'source_method':method,'source_owner':s.get('owner') or '', 'source_path':p,'source_hash':s.get('sha256') or '', 'source_hash_matches':matches,'source_rights':rights,'source_url':s.get('url') or '', 'source_review':review}

membership = collections.defaultdict(list)
for r in conn.execute('''select * from membership where role in ('feeder','pool','amateur') or (host='RUS' and tier in ('3','4','5'))'''):
    membership[r['club_id']].append(dict(r))

baseline = load('src/engine/club/domesticExpansion.json')
nz = load('src/engine/club/newZealand.json')['fields']
scopes = collections.defaultdict(dict)
roles = collections.defaultdict(set)
for a in starts:
    for code,field in {**baseline[a],**nz[a]}.items():
        if field.get('rule',{}).get('feederOnly'):
            for club in field['clubs']:
                scopes[('runtime_feeder',a)][club['id']]=club
                roles[(club['id'],a)].add(code)
    cup = load(f'src/engine/club/russianCup-{a}.json')
    for cid in cup['rules']['pool']:
        assert cid in cup['clubs'], (a,cid)
        scopes[('russia_cup_pool',a)][cid]=cup['clubs'][cid]
    for cid,club in cup['clubs'].items(): scopes[('russia_cup_all',a)][cid]=club
    for cid,memberships in membership.items():
        club = club_rows[cid]
        for m in memberships:
            if m['start'] != a: continue
            if m['role'] in ('feeder','pool','amateur'):
                scopes[('I1_feeder_pool_amateur',a)][cid]=club
            if m['host']=='RUS' and m['tier'] in ('3','4','5'):
                # Assess this proposed generated club without inferring a direct
                # profile crest that the expansion constructor will not provide.
                scopes[(f"russia_I1_tier{m['tier']}",a)][cid]=club
                scopes[('russia_I1_tier3to5',a)][cid]=club
                roles[(cid,a)].add(m['competition'])

summary = {}
all_rows = {}
for (scope,a), clubs in sorted(scopes.items()):
    counts = collections.Counter(renderer(c)[0] for c in clubs.values())
    assert sum(counts.values())==len(clubs)
    summary.setdefault(scope,{})[a]={'total':len(clubs),'bundled_existing':counts['bundled-existing'],'publication_held':counts['publication-held'], 'unmapped':counts['unmapped'],'identity_review':counts['identity-review']}
    for cid,c in clubs.items():
        kind,path = renderer(c)
        row=all_rows.setdefault((cid,a),{'club_id':cid,'association':c.get('association',''),'name':c.get('name',''),'start':a,'scopes':set(),'runtime_fields':roles[(cid,a)], 'renderer_status':kind,'renderer_path':path})
        row['scopes'].add(scope)
        # Prefer actual field/pool instance for that scope; count the above summaries separately.
        if scope=='runtime_feeder': row['renderer_status'],row['renderer_path']=kind,path
        if scope.startswith('russia_cup_'): row['cup_renderer_status'],row['cup_renderer_path']=kind,path

hold_summary = collections.Counter()
rows = []
for (cid,a),r in all_rows.items():
    m=[m for m in membership[cid] if m['start']==a]
    r['I1_dated']=int(any(m['dated'] for m in m))
    r['I1_roles']=';'.join(sorted({m['role'] for m in m}))
    r['I1_tiers']=';'.join(sorted({m['tier'] or '' for m in m}))
    r['I1_fields']=';'.join(sorted({m['competition'] for m in m}))
    r.update(source_for(cid))
    if r['renderer_status'] in ('unmapped','identity-review'):
        hold_summary[r['source_status']]+=1
    r['priority'] = '1-russia tier3/4 or cup' if r['scopes'] & {'russia_I1_tier3','russia_I1_tier4','russia_cup_pool'} else '2-runtime feeder' if 'runtime_feeder' in r['scopes'] else '3-russia tier5' if 'russia_I1_tier5' in r['scopes'] else '4-dated I1 feeder' if r['I1_dated'] else '5-other I1 feeder or pool'
    r['runtime_fields']=';'.join(sorted(r['runtime_fields']))
    r['scopes']=';'.join(sorted(r['scopes']))
    rows.append(r)
rows.sort(key=lambda r:(r['priority'],r['association'],r['name'],r['club_id'],r['start']))
cols=['priority','club_id','association','name','start','scopes','runtime_fields','I1_dated','I1_roles','I1_tiers','I1_fields','renderer_status','renderer_path','cup_renderer_status','cup_renderer_path','source_status','source_method','source_owner','source_path','source_hash','source_hash_matches','source_rights','source_url','source_review']
# Store only the actionable Russia/runtime rows and locally available source
# leads; the much larger unactivated I1 scope stays reproducible in summary.
priority_rows=[r for r in rows if r['priority'][0] in '123' or (r['renderer_status'] in ('unmapped','identity-review') and r['source_hash_matches'])]
with (out/'crestQueue.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=cols); writer.writeheader(); writer.writerows(priority_rows)
# Existing exact runtime assets only; this list still does not grant publication rights.
reuse=[r for r in rows if r['renderer_status']=='unmapped' and r['source_status']=='existing bundled exact checksum; reuse review only']
with (out/'crestReuseCandidates.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=cols); writer.writeheader(); writer.writerows(reuse)
# The older cup pool uses its own stable IDs. Association/name agreement is
# only a candidate, not an approved identity merge or artwork mapping.
def norm(name):
    return ''.join(ch for ch in unicodedata.normalize('NFKD',name.casefold()) if ch.isalnum())
russian_names=collections.defaultdict(list)
for r in club_rows.values():
    if r['association']=='RUS': russian_names[norm(r['name'])].append(r)
cp={cid:club for a in starts for cid,club in scopes[('russia_cup_pool',a)].items()}
crosswalk=[]
for cid,club in sorted(cp.items(),key=lambda item:item[1]['name']):
    names=russian_names[norm(club['name'])]
    exact=[r for r in names if cid==r['id']]
    matches=exact or names or [None]
    for match in matches:
        canonical=match['id'] if match else ''
        candidate_membership=membership[canonical] if canonical else []
        fields=';'.join(sorted({f"{m['start']}:{m['competition']}:{m['tier'] or ''}:{m['role']}" for m in candidate_membership}))
        status='exact existing ID' if exact else 'unique same-association normalized name, identity review required' if len(names)==1 else 'ambiguous name, hold' if names else 'no exact-name lead'
        crosswalk.append({'cup_id':cid,'cup_name':club['name'],'match_status':status,'I1_candidate_id':canonical,'I1_candidate_name':match['name'] if match else '', 'I1_candidate_fields':fields,**source_for(canonical)})
with (out/'crestCupIdentityLeads.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=list(crosswalk[0]));writer.writeheader();writer.writerows(crosswalk)
summary['cup_pool_identity_leads']=dict(collections.Counter(r['match_status'] for r in crosswalk))
summary['compact_priority_queue_rows']=len(priority_rows)
summary['unmapped_source_status_club_anchors']=dict(hold_summary)
summary['bundled_reuse_candidate_club_anchors']=len(reuse)
summary['bundled_reuse_candidate_distinct_ids']=len({r['club_id'] for r in reuse})
(out/'crestSummary.json').write_text(json.dumps(summary,indent=2,sort_keys=True)+'\n')
print(json.dumps(summary,indent=2,sort_keys=True))
