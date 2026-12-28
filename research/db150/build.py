"""Build offline research views. No engine or save dependencies."""
import csv, json, sqlite3, unicodedata, re
from collections import defaultdict, Counter
from pathlib import Path
from logos.audit import audit
from logos import staging
import evidence
import openings
import priority
import pathways
from tempfile import TemporaryDirectory
from urllib.parse import quote

OUT = Path(__file__).resolve().parent
R = OUT.parent
ROOT = R.parent
J, L = dates = ('2026-01-01', '2026-07-01')
db = sqlite3.connect(':memory:')
db.executescript("""
PRAGMA foreign_keys=ON;
CREATE TABLE club(id TEXT PRIMARY KEY, association TEXT, name TEXT);
CREATE TABLE identity(raw_id TEXT PRIMARY KEY, club_id TEXT REFERENCES club);
CREATE TABLE alias(raw_id TEXT REFERENCES identity, label TEXT, source TEXT, PRIMARY KEY(raw_id,label,source));
CREATE TABLE observation(ref TEXT PRIMARY KEY, raw_id TEXT REFERENCES identity, host TEXT, tier TEXT,
 role TEXT, competition TEXT, edition TEXT, subgroup TEXT, status TEXT, evidence TEXT, known_by TEXT, provenance TEXT);
CREATE TABLE snapshot(start TEXT, ref TEXT REFERENCES observation, PRIMARY KEY(start,ref));
CREATE INDEX by_ref ON snapshot(ref);
CREATE INDEX by_club ON observation(raw_id);
CREATE VIEW evidence_rows AS SELECT start,coalesce(team,club_id) club_id,host,tier,role,competition,edition,subgroup,
 status,evidence,known_by,ref,raw_id,provenance FROM snapshot JOIN observation USING(ref) JOIN identity USING(raw_id) LEFT JOIN squad_assignment USING(ref);
""")
openings.register(db)
def read(p):
    return json.loads((R/p).read_text())
def lines(p):
    return list(map(json.loads,(R/p).read_text().splitlines()))
def rows(p):
    with (R/p).open() as f:
        return list(csv.DictReader(f))

west = read('west/west.json')
redirect = {i:c['continuityId'] for i,c in west['clubs'].items() if i!=c['continuityId']}
redirect['e4f0a743bc84f515cd0b']='e37e95e4210285f3aade'
seed = read('global-clubs/id-crosswalk.json')
ids, labels, holds = {}, set(), set()
def club(i,a,n,src):
    assert i and a and n
    if i in ids:
        assert ids[i][0]==a or (src.startswith(('west','uefa-east')) and ids[i][1]==n),(i,a,n,ids[i])
    ids.setdefault(i,(a,n))
    labels.add((i,n,src))

def observe(ref,i,a,t,role,c,e,g,status,src,starts,known=None,basis='retrospective',name=None):
    assert i in ids and src and a and c, (ref,i,src)
    if name:
        labels.add((i,name,ref))
    if i in holds or status in ('withdrawn','expelled','annulled','excluded','review-collision'):
        starts=()
    db.execute('INSERT INTO observation VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
               (ref,i,a,t,role,c,e,g,status,basis,known,json.dumps(src,ensure_ascii=False)))
    db.executemany('INSERT INTO snapshot VALUES(?,?)',[(s,ref) for s in starts])

def season(e):
    return {'2025/26':[J],'2025-26':[J],'2026C':[J],'2025-12/2026-01':[J],
            '2026/27':[L],'2026-27':[L],'2026A':[L],'2026':dates,'2026-spring':[J]}.get(e,())

# Register baseline first. Preserve original pack and reserve references separately.
base=[]
for s in dates:
    root=ROOT/'club-data/c0-18'/s
    for p in sorted((root/'core').glob('*.json'))+[root/'reserve.json']:
        src=str(p.relative_to(ROOT))
        clubs=read(p)['clubs']
        for r in clubs.values() if isinstance(clubs,dict) else clubs:
            i=r['id']
            club(i,r['association'],r['name'],src)
            base.append((s,p.stem,i,src))
for r in rows('global-clubs/clubs.csv'):
    club(seed[r['club_id']],r['association_code'],r['canonical_name'],'global-clubs/clubs.csv')
for r in rows('global-clubs/aliases.csv'):
    labels.add((seed[r['club_id']],r['alias'],'global-clubs/aliases.csv:'+r['source_id']))
for i,r in west['clubs'].items():
    club(i,r['country'],r['name'],'west/west.json')
for i,n in read('db150/retired.json').items():
    club(i,'POR',n,'841ff2ca:research/west/west.json')
    holds.add(i)
east=lines('uefa-east/members.jsonl')
for r in east:
    club(r['id'],r['code'][:3],r['name'],'uefa-east/members.jsonl')
ae=read('afc-east/region.json')
aw=read('afc-west/regional.json')
caf=read('caf/caf.json')
sa=read('conmebol/archive.json')
oc=read('global-clubs/ofc/delta.json')
ctx=read('global-clubs/ofc/context.json')
na=lines('concacaf/clubs.jsonl')
for src,clubs in [('afc-east',ae['clubs']),('afc-west',aw['clubs']),
                  ('caf',[dict(r,club_id=i) for i,r in caf['clubs'].items()]),
                  ('conmebol',sa['clubs']),('global-clubs/ofc',oc['clubs']+ctx['associate_clubs']),('concacaf',na)]:
    for r in clubs:
        i=r['club_id']
        club(i,r['association_code'],r['canonical_name'],src)
        if r.get('action')=='stage' or r.get('identity_status') in ('hold','unmapped_nation'):
            holds.add(i)
        for n in r.get('aliases',[]):
            labels.add((i,n,src))
for d,src in [(aw,'afc-west'),(oc,'global-clubs/ofc')]:
    for r in d['aliases']:
        labels.add((r['club_id'],r['alias'],src))
# Unexpanded R3 pools outside the two European target sets.
p=ROOT/'src/engine/club/feederMembers.json'
r3=read(p)
extra=[]
for s,c,names in [(J,'NIR.3',['Rosario YC','St James Swifts']),(L,'NIR.3',r3['conference']),
                  (J,'WAL.3.north',r3['wales'][0]),(J,'WAL.3.south',r3['wales'][1])]:
    for n in names:
        i='r3-'+c+'-'+quote(n,safe="-_.!~*'()")
        club(i,c[:3],n,'feederMembers.json')
        extra.append((s,c,i,str(p.relative_to(ROOT))))
# Explicit R3 legacy keys and one-to-one transfers between starts.
for r in east:
    old=r.get('legacyId')
    if old and old!=r['id']:
        assert old not in ids or redirect.get(old)==r['id']
        club(old,r['code'][:3],r['name'],'uefa-east/legacy')
        redirect[old]=r['id']
baseline_ids={i for s,c,i,_ in base}
seen=defaultdict(set)
for s,c,i,_ in base+extra:
    seen[i].add(s)
for r in east:
    seen[r['id']].add(r['start'])
def norm(n):
    return ' '.join(unicodedata.normalize('NFC',n).casefold().split())
byname=defaultdict(list)
for i,(a,n) in ids.items():
    if i not in redirect:
        byname[a,norm(n)].append(i)
for (a,n),pair in byname.items():
    if a not in ('WAL','NIR','ROU','GRE') or len(pair)!=2:
        continue
    i,k=pair
    if not (i.startswith('r3-') or k.startswith('r3-')) or not seen[i] or not seen[k] or seen[i]&seen[k]:
        continue
    # Prefer baseline pack IDs, then R3 over provisional, then January.
    keep,old=sorted(pair,key=lambda x:(x not in baseline_ids,not x.startswith('r3-'),J not in seen[x]))
    redirect[old]=keep
for key,n in read('west/aliases.json').items():
    a,label=key.split('|',1)
    matches={redirect.get(i,i) for i in byname[a[:3],norm(n)]}
    if len(matches)!=1:
        matches={redirect.get(m['id'],m['id']) for m in west['memberships']
                 if m['label']==label and m['group'].split('/')[1].startswith(a)}
    assert len(matches)==1,(key,n,matches)
    labels.add((next(iter(matches)),label,'west/aliases.json'))

# Frozen association-scoped crosswalk. No fuzzy matching at import time.
rsa=read('caf/regional-delta.json')
south_delta=read('conmebol/supplement.json')
pacific_delta=read('global-clubs/ofc/supplement.json')
for i,r in rsa['new_clubs'].items():
    club(i,r['association_code'],r['canonical_name'],'caf/regional-delta.json')
prior_additions=set(read('db150/addition-ids.json').values())
for batch,src in [(south_delta,'conmebol/supplement.json'),(pacific_delta,'global-clubs/ofc/supplement.json')]:
    for r in batch['clubs']:
        i=r['club_id']
        if r.get('identity_review_required'):
            # Preserve the older observation if this was already a db150 key.
            if i not in ids and i not in prior_additions:
                holds.add(i)
        club(i,r['association_code'],r['canonical_name'],src)
for r in south_delta['integration_review']:
    assert r['raw_id']==r['regional_id'] and r['raw_id'] in ids
for i,k in pacific_delta['integration_ids'].items():
    assert redirect[i]==k
# Both records cite the same 2026 Guam Lagu table, field and spelling.
assert ids['86876a00918e191436a7']==('GUM','Tigers FC')
redirect['86876a00918e191436a7']='64a540a6c777d5972c20'

additional=read('db150/additions.json')+rsa['additions']
links=read('db150/addition-ids.json')
for key,i in rsa['addition_ids'].items():
    assert links.setdefault(key,i)==i

def host(row):
    return 'BOL' if row['c']=='conmebol_bol3' else row['c'][:3].upper()

for j,row in enumerate(additional):
    a=host(row)
    for label in row['clubs']:
        i=links[a+'|'+label]
        source='db150/additions.json#'+str(j)
        if j>=len(additional)-len(rsa['additions']):
            source='caf/regional-delta.json#additions/'+str(j-len(additional)+len(rsa['additions']))
        club(i,a,label,source)
        if i not in byname[a,norm(label)] and ids[i][1]==label:
            byname[a,norm(label)].append(i)

# The July pack labels the modern entrant with a defunct predecessor's name.
tasmania='c71abb7cb66162cd1f26'
assert redirect['r3-GER.5-SV%20Tasmania%20Berlin']==tasmania
ids[tasmania]=('GER','SV Tasmania Berlin')
labels.add((tasmania,'SV Tasmania Berlin','https://www.nofv-online.de/index.php/regionalliga-nordost.html'))

identity_decisions=read('db150/identity-decisions.json')
for i,r in identity_decisions['redirects'].items():
    k=r['target']
    assert ids[i][0]==ids[k][0] and i not in redirect
    if r.get('release_held'):
        assert i in holds and k in holds and r['sources']
        holds.difference_update((i,k))
    else:
        assert ids[i]==ids[k]
    redirect[i]=k
confirmed_reserves=identity_decisions['reserves']
for i,r in confirmed_reserves.items():
    records=[m for m in east if m['id']==i]
    assert records and all(m.get('family',{}).get('parent')==r['parent'] and
                           m.get('eligibility')=='reserve' and m.get('promotion') is False and
                           m.get('exclusionSource')==r['source'] for m in records)
    assert i!=r['parent'] and ids[i][0]==ids[r['parent']][0]
distinct_pairs=set()
distinct_ids=set()
for r in identity_decisions['distinct']:
    first,second=r['ids']
    assert ids[first]==ids[second] and first not in redirect and second not in redirect
    assert r['sources'] and all(u.startswith('https://') for u in r['sources'])
    distinct_pairs.add(frozenset(r['ids']))
    distinct_ids.update(r['ids'])
    for i,label in zip(r['ids'],r['labels']):
        labels.add((i,label,'db150/identity-decisions.json'))
squads=read('db150/denmark-squads.json')
for row in squads:
    senior,lower=row['senior'],row['regional']
    assert ids[row['national']]==ids[lower] and ids[senior][0]=='DEN'
    distinct_pairs.add(frozenset((lower,row['national'])))
    labels.add((lower,row['name']+' II','db150/denmark-squads.json'))
assert not set(redirect.values()) & redirect.keys()
db.executemany('INSERT INTO club VALUES(?,?,?)',[(i,a,n) for i,(a,n) in ids.items() if i not in redirect])
db.executemany('INSERT INTO identity VALUES(?,?)',[(i,redirect.get(i,i)) for i in ids])
db.execute('CREATE TABLE identity_resolution(raw_id TEXT PRIMARY KEY REFERENCES identity, related_id TEXT REFERENCES identity, disposition TEXT, evidence TEXT)')
for i,r in identity_decisions['redirects'].items():
    db.execute('INSERT INTO identity_resolution VALUES(?,?,?,?)',(i,r['target'],'academy-alias-review' if r.get('eligibility') else 'alias',json.dumps(r)))
for i,r in confirmed_reserves.items():
    db.execute('INSERT INTO identity_resolution VALUES(?,?,?,?)',(i,r['parent'],'reserve-no-promotion',json.dumps(r)))
for r in identity_decisions['distinct']:
    a,b=r['ids']
    for i,k in [(a,b),(b,a)]:
        disposition='reserve-eligibility-review' if i==r.get('reserve') else 'distinct'
        db.execute('INSERT INTO identity_resolution VALUES(?,?,?,?)',(i,k,disposition,json.dumps(r)))
for s,c,i,src in base+extra:
    pool=c=='reserve'
    if not pool and not c.split('.')[1].isdigit():
        continue
    observe(s+':'+src+'#'+i,i,ids[i][0] if pool else c[:3],None if pool else c.split('.')[1],
            'pool' if pool else 'feeder' if 'feederMembers' in src else 'league',
            c,s,'','baseline',src,[s],s,'baseline')
for j,m in enumerate(west['memberships']):
    s,c=m['group'].split('/')
    d=west['groups'][m['group']]
    observe('west:'+str(j),m['id'],d['policy'],d['tier'],d['role'],c,s,'',d['evidence'],
            d['source'] or d['origin'],[s],basis=d['evidence'],name=m['label'])
div={(d['start'],d['code']):d for d in lines('uefa-east/divisions.jsonl')}
for j,m in enumerate(east):
    s,c=m['start'],m['code']
    d=div[s,c]
    observe('uefa-east:'+str(j),m['id'],d['association'],d['tier'],d['role'],c,s,'',
            'review-collision' if m['identity']=='review-collision' and m['id'] not in confirmed_reserves and m['id'] not in distinct_ids else d['status'],
            d['source'] or d['origin'],[s],basis=d['evidence'])

openings.recover(db,squads)

def regional(key,d,meta):
    for j,m in enumerate(d['memberships']):
        i,c,e=m['club_id'],m['competition_id'],m['edition']
        a,t,role=meta(m)
        status=m.get('status',m.get('evidence_status','historical'))
        sources=m.get('source_ids') or m.get('sources') or [m['source']]
        if isinstance(sources,str):
            sources=sources.split(';')
        src=[d['sources'][k] for k in sources]
        starts=season(e) if role!='archive' else ()
        if c=='tkm_t2' and m.get('group')=='final':
            role='playoff'
        if c in ('jpn_vision1','jpn_vision23','jpn_jfl_cup'):
            starts=[J]
        observe(key+':'+str(j),i,a,t,role,'aus_aleague' if c=='aus_aleague_men' else c,
                e,m.get('group',''),status,src,starts,m.get('known_by'),m.get('cutoff_basis','retrospective'),
                m.get('source_name') or m.get('name'))
        if m.get('local_name'):
            labels.add((i,m['local_name'],key+':'+str(j)))

tiers={r['id']:r['t'] for r in lines('afc-east/editions.jsonl')}
targets=read('afc-east/boundaries.json')['phase1']
def asia(m):
    c=m['competition_id']
    a,t=c[:3].upper(),tiers[c]
    role='feeder' if t==targets.get(a,{'feeder':2})['feeder'] and t else 'league'
    if c in ('jpn_vision1','jpn_vision23','jpn_jfl_cup','bhu_qualifier'):
        role='transition'
    if c in ('sgp_sfl1','aus_npl'):
        role='parallel'
    if c=='jpn_regional_cl':
        role='playoff'
    if c=='kor_k5_championship':
        role='archive'
    return a,t,role
regional('afc-east',ae,asia)
groups={(r['competition_id'],r['edition'],r['group']):(r['association'],r['tier'],r['role']) for r in aw['groups']}
regional('afc-west',aw,lambda m:groups[m['competition_id'],m['edition'],m['group']])
regional('caf',caf,lambda m:(m['competition_id'][:3].upper(),m['tier'],'league' if m['role']=='simulated' else 'feeder'))
def south(m):
    d=sa['competitions'][m['competition_id']]
    k=d['key']
    if d['scope']=='state':
        return 'BRA',None,'state'
    if k in ('BRA3','BRA4'):
        return 'BRA',int(k[3]),'feeder'
    return k[:3],int(k[3]),{'national':'league','amateur':'amateur','feeder':'feeder'}[d['scope']]
regional('conmebol',sa,south)
regional('conmebol-history',dict(sa,memberships=sa['historical_memberships']),south)
sources={r['source_id']:r['url'] for r in rows('global-clubs/sources.csv')+oc['sources']}
# Keep inherited R6 evidence independently searchable, even for overlapping fields.
for j,r in enumerate(rows('global-clubs/competition_memberships.csv')):
    i=seed[r['club_id']]
    observe('R6:'+str(j),i,ids[i][0],None,'archive',r['competition_id'],r['edition'],
            r['entry_stage'],r['evidence_status'],[sources[k] for k in r['source_ids'].split(';')],
            (),r['known_by'] or None,r['cutoff_basis'])

def pacific(m):
    c=m['competition_id']
    a=c[:3].upper()
    if c in 'ncl_cup fij_fact fij_bog fij_idc_super ofc_cl png_ncc'.split():
        return a,None,'archive'
    if c=='ofc_pro':
        return a,None,'professional'
    if c.startswith(('kir_','tuv_')):
        return a,None,'associate'
    if c=='fij_senior_final': return a,2,'playoff'
    if c in 'nzl_central nzl_northern nzl_southern van_pv_premier van_pv_super ncl_interiles'.split():
        return a,None,'regional'
    if c in 'nzl_cl2 nzl_cpl nzl_spl nzl_nrfl nzl_nelson fij_vanua fij_viti fij_senior_final ncl_sud ncl_nord ncl_lifou ncl_mare ncl_ouvea tah_l2 tah_moorea'.split():
        return a,None if a=='NZL' or c=='tah_moorea' else 2,'feeder'
    return a,1,'league'
for tag,ms in [('ofc',oc['memberships']),('prior',ctx['prior_memberships']),('associate',ctx['associate_memberships'])]:
    regional(tag,dict(memberships=ms,sources=sources),pacific)

# Local cups, provincial qualifiers and pathway evidence never create playable tiers.
for j,m in enumerate(south_delta['feeder_evidence']):
    i,c=m['club_id'],m['competition_id']
    host_code=c[9:12].upper()
    role={'BRA':'state','ECU':'qualifier','BOL':'feeder'}[host_code]
    held=i in south_delta['identity_holds']
    observe('south-extra:'+str(j),i,host_code,None if role=='state' else 3,role,c,m['edition'],
            m['group'],'unconfirmed' if held else 'reported',
            dict(url=south_delta['sources'][m['source']],eligibility=m['eligibility'],region=m['region']),
            () if held else season(m['edition']),name=m['source_name'])

for key,url in pacific_delta['sources'].items():
    assert sources.setdefault(key,url)==url
for j,m in enumerate(pacific_delta['memberships']):
    c,e=m['competition_id'],m['edition']
    role=m['role']
    if c in ('png_lfa','png_pmsa','sol_auki'):
        role='archive'
    if c=='tah_l2':
        role='playoff'
    observe('pacific-extra:'+str(j),m['club_id'],c[:3].upper(),m['local_tier'],role,c,e,
            m['entry_stage'],'reported',[sources[k] for k in m['source_ids'].split(';')],
            () if role=='archive' else season(e),m['known_by'],m['cutoff_basis'])

urls=read('concacaf/sources.json')
def north(c,e):
    if c in ('mls','usl_c','usl_1','mlsnp'):
        return 'USA',dict(mls=1,usl_c=2,usl_1=3,mlsnp=3)[c],'parallel'
    if c in 'cpl on1 on2 on3 qc qc2 qc3 ab bc pr'.split():
        return 'CAN',1 if c=='cpl' else None,'league' if c=='cpl' else 'parallel'
    if c in 'mex_ligamx mx_exp mx_pp mx_a mx_b tdp'.split():
        t=dict(mex_ligamx=1,mx_exp=2,mx_pp=3,mx_a=3,mx_b=3,tdp=4)[c]
        return 'MEX',t,'feeder' if c=='tdp' else 'league'
    if c=='slv_asc':
        return 'SLV',2,'league'
    if re.fullmatch('[a-z]{3}[123]',c):
        a,t=c[:3].upper(),int(c[-1])
        return a,t,'feeder' if t==(2 if a in ('TRI','JAM','DOM') else 3) else 'league'
    return 'CONCACAF',None,'archive'
for j,(c,e,g,i,n,k,status,*_) in enumerate(lines('concacaf/memberships.jsonl')):
    a,t,role=north(c,e)
    if c=='crc3' and e=='2026-27' and i in ('a3f294d2eebdd0f2c561','89fc6a5b12b90b0f08d1'):
        status='superseded'
    observe('concacaf:'+str(j),i,a,t,role,c,e,g,status,urls[str(k)],season(e) if role!='archive' and status!='superseded' else (),name=n)

for j,row in enumerate(additional):
    a=host(row)
    starts={'JUL':[L],'JAN':[J],'BOTH':dates}[row['starts']]
    for pos,label in enumerate(row['clubs']):
        i=links[a+'|'+label]
        # August list predates first-division reinstatements. Retain the conflicting evidence.
        inactive=(row['c']=='cod_t2' and label in ('AC Butras','FC MK'))
        status='superseded' if inactive else 'reported'
        mapped=() if inactive or row['role']=='archive' else starts
        observe(f'additions:{j}:{pos}',i,a,row['t'],row['role'],row['c'],row['edition'],
                row['g'],status,dict(url=row['url'],note=row['note'],accessed='2026-12-27'),
                mapped,name=label)
# FMF drew 16 teams in June. Real Succes withdrew on July 15, after the anchor.
# Retain the later 15-team observation alongside this opening evidence.
draws=read('db150/uefa-draws.json')
moldova=draws['groups']['MDA.3']
real='5d81be83dd034791ba9d'
assert real in moldova['ids'] and draws['start']==L
assert not db.execute('SELECT 1 FROM evidence_rows WHERE start=? AND club_id=?',(L,real)).fetchone()
observe('fmf:opening:real-succes',real,'MDA',3,'league','MDA.3','2026/27','','reported',
        moldova['sources'][0],[L],moldova['known'],'dated_source')
# Preserve source observations, exclude only the stale placement at the selected start.
membership_decisions=read('db150/membership-decisions.json')
db.execute('CREATE TABLE membership_decision(start TEXT, club_id TEXT REFERENCES club, excluded TEXT, retained TEXT, transition_date TEXT, sources TEXT, note TEXT, PRIMARY KEY(start,club_id,excluded))')
for r in membership_decisions:
    s,i,c,k=r['start'],r['club_id'],r['exclude'],r['retain']
    assert db.execute('SELECT count(*) FROM evidence_rows WHERE start=? AND club_id=? AND competition=?',(s,i,k)).fetchone()[0]
    refs=db.execute('SELECT ref FROM evidence_rows WHERE start=? AND club_id=? AND competition=?',(s,i,c)).fetchall()
    assert refs
    db.executemany('DELETE FROM snapshot WHERE start=? AND ref=?',[(s,ref) for ref, in refs])
    db.execute('INSERT INTO membership_decision VALUES(?,?,?,?,?,?,?)',(s,i,c,k,r['transition_date'],json.dumps(r['sources']),r['note']))
openings.corroborate(db)
priority.corroborate(db)
db.executemany('INSERT INTO alias VALUES(?,?,?)',sorted(labels))
db.executescript("""
CREATE TABLE seed_id(seed TEXT PRIMARY KEY, raw_id TEXT REFERENCES identity);
CREATE TABLE membership AS
 SELECT start,club_id,host,tier,role,competition,edition,subgroup,count(*) AS reports,
 max(CASE WHEN evidence='baseline' THEN 1 ELSE 0 END) baseline,
 max(CASE WHEN known_by<>'' AND known_by<=start AND evidence IN ('baseline','dated_source','conservative_historical_bound')
 OR EXISTS(SELECT 1 FROM placement_proof p WHERE p.start=evidence_rows.start AND p.ref=evidence_rows.ref)
 THEN 1 ELSE 0 END) dated
 FROM evidence_rows GROUP BY start,club_id,host,tier,role,competition,edition,subgroup;
CREATE UNIQUE INDEX placement ON membership(start,club_id,competition,edition,subgroup);
CREATE VIEW uncontested AS
 SELECT m.* FROM membership m WHERE NOT EXISTS
 (SELECT 1 FROM overlap o WHERE o.start=m.start AND o.club_id=m.club_id);
CREATE VIEW dated_membership AS SELECT * FROM uncontested WHERE dated=1;
CREATE TABLE overlap AS SELECT start,host,club_id,group_concat(DISTINCT competition) competitions
 FROM membership WHERE role IN ('league','feeder') AND competition!='conmebol_bol3' AND NOT (competition='tah_l2' AND subgroup='Phase 2') GROUP BY start,host,club_id
 HAVING count(DISTINCT competition)>1;
CREATE INDEX conflict_lookup ON overlap(start,club_id);
CREATE TABLE held(raw_id TEXT PRIMARY KEY REFERENCES identity, reason TEXT);
CREATE TABLE review(association TEXT, label TEXT, candidates TEXT);
CREATE TABLE gap(source TEXT,details TEXT);
CREATE TABLE field_review(competition TEXT, edition TEXT, note TEXT, source TEXT);

""")
db.executemany('INSERT INTO field_review VALUES(?,?,?,?)',read('db150/review-notes.json'))
for d in [ae,aw,oc,pacific_delta,dict(clubs=[dict(r,club_id=i) for i,r in rsa['new_clubs'].items()]),dict(clubs=na),dict(clubs=ctx['associate_clubs']),
          dict(clubs=[dict(r,club_id=i) for i,r in caf['clubs'].items()])]:
    for r in d['clubs']:
        if r.get('seed_id'):
            assert seed.setdefault(r['seed_id'],r['club_id'])==r['club_id']
db.executemany('INSERT INTO seed_id VALUES(?,?)',sorted(seed.items()))
db.executemany('INSERT INTO held VALUES(?,?)',[(i,'retired West placement' if i.startswith('west-') else 'identity or registry hold') for i in sorted(holds)])
db.execute("INSERT INTO held SELECT DISTINCT raw_id,status FROM observation WHERE status='review-collision'")
for (a,n),candidates in sorted(byname.items()):
    keys=sorted({redirect.get(i,i) for i in candidates})
    if len(keys)>1 and frozenset(keys) not in distinct_pairs and not (len(keys)==2 and any(i in confirmed_reserves and confirmed_reserves[i]['parent'] in keys for i in keys)):
        db.execute('INSERT INTO review VALUES(?,?,?)',(a,n,'|'.join(keys)))
for p,k in [('afc-east/boundaries','gaps'),('afc-west/coverage','gaps'),('caf/coverage','unresolved'),
            ('conmebol/manifest','limitations'),('concacaf/coverage','gaps'),('global-clubs/ofc/manifest','gaps'),
            ('west/manifest','outstanding'),('uefa-east/coverage','')]:
    data=read(p+'.json')[k] if k else rows(p+'.csv')
    if isinstance(data,dict):
        data=[a+' '+v for a,v in data.items()]
    for item in data:
        db.execute('INSERT INTO gap VALUES(?,?)',(p,item if isinstance(item,str) else json.dumps(item)))

def export(name,sql):
    cur=db.execute(sql)
    with (OUT/(name+'.csv')).open('w',newline='') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow([r[0] for r in cur.description])
        w.writerows(cur)
export('pool_counts',"SELECT host,start,count(DISTINCT club_id) clubs FROM membership WHERE role='pool' GROUP BY host,start ORDER BY host,start")
export('overlap','SELECT * FROM overlap ORDER BY start,host,club_id')
export('review','SELECT * FROM review ORDER BY association,label')
export('crosswalk','SELECT * FROM identity WHERE raw_id<>club_id ORDER BY raw_id')
export('gaps','SELECT * FROM gap ORDER BY source,details')
db.executescript("""
CREATE TABLE coverage AS
 WITH levels AS (SELECT DISTINCT host,coalesce(tier,'') tier,role FROM observation WHERE role NOT IN ('archive','pool','playoff')
),
 starts AS (SELECT DISTINCT start FROM snapshot)
 SELECT host,tier,role,start,count(DISTINCT club_id) clubs,count(DISTINCT competition||'/'||coalesce(subgroup,'')) fields,
 count(DISTINCT CASE WHEN dated THEN club_id END) dated_clubs
 FROM levels CROSS JOIN starts LEFT JOIN
 (SELECT start,host,role,club_id,competition,subgroup,dated,coalesce(tier,'') AS tier FROM membership) m
 USING(host,tier,role,start)
 GROUP BY host,tier,role,start;
""")
export('coverage','SELECT * FROM coverage ORDER BY host,tier,role,start')
# Keep the discovery index independent of the set of observed leagues.
index=read('db150/index.json')
db.execute('CREATE TABLE association(host TEXT PRIMARY KEY,label TEXT,region TEXT,source TEXT,accessed TEXT)')
db.executemany('INSERT INTO association VALUES(?,?,?,?,?)',
               [(a,n,r,index['source'],index['accessed']) for a,(n,r) in index['associations'].items()])
notes={
    'LIE':'Clubs use the Swiss system', 'ASA':'No assigned 2026 field', 'NMI':'Registry hold', 'PRK':'No verified July field',
    'NIR':'July tier 3 classified as feeder', 'JPN':'January transition then regular leagues',
    'AFG':'July only', 'MNG':'Interim tournament only in July', 'SGP':'Parallel system',
    'SDN':'December qualifying draw cannot establish either start',
    'COD':'Provisional draw after two reinstatements', 'RSA':'Partial provinces and unresolved combined name',
    'EGY':'Check regional group completeness', 'SLV':'Check restructured feeder system',
    'CRC':'Two replacements applied. Group D needs confirmation', 'HON':'Partial January regional evidence',
    'TRI':'Await new second tier list', 'DOM':'U23 coverage unresolved',
    'BOL':'Four departmental fields and partial Tarija', 'ECU':'Provincial rosters incomplete',
    'VEN':'Amateur coverage incomplete', 'COL':'Amateur coverage incomplete',
    'BRA':'State fields, no national tier 5', 'TKM':'Incomplete zones. Final round separate',
    'YEM':'January tournament only for tier 2', 'TAH':'Eight phase two places unresolved',
    'VAN':'Regional opening cup archived separately', 'KIR':'Associate reference', 'TUV':'Associate reference',
    **dict.fromkeys(['QAT','PNG','SOL'],'Feeder pathway unconfirmed'),
    **dict.fromkeys(['AUS','USA','CAN'],'Separate systems. Do not infer automatic promotion')
}
db.execute('CREATE TABLE audit(host TEXT PRIMARY KEY REFERENCES association,jan INTEGER,jan_feeders INTEGER,jan_empty TEXT,jul INTEGER,jul_feeders INTEGER,jul_empty TEXT,review TEXT)')
for a in index['associations']:
    values=[]
    for start in dates:
        values.extend(db.execute("""SELECT count(DISTINCT club_id),
            count(DISTINCT CASE WHEN role='feeder' THEN club_id END)
            FROM membership WHERE host=? AND start=? AND role NOT IN ('pool','playoff')""",(a,start)).fetchone())
        values.append('|'.join(f'{r} {t}'.strip() for r,t in db.execute(
            'SELECT role,tier FROM coverage WHERE host=? AND start=? AND clubs=0 ORDER BY role,tier',(a,start))))
    note=notes.get(a,'')
    if not values[0] and not values[3] and not note:
        note='Index only. No mapped domestic roster'
    db.execute('INSERT INTO audit VALUES(?,?,?,?,?,?,?,?)',(a,*values,note))
export('associations','SELECT region,label,audit.* FROM association JOIN audit USING(host) ORDER BY region,label')

def count(sql):
    return db.execute(sql).fetchone()[0]
summary={t:count('SELECT count(*) FROM '+t) for t in ['identity','club','observation','membership','review','held','overlap']}
for s in dates:
    summary[s]=dict(zip(('hosts','clubs','feeders','dated'),db.execute("""
        SELECT count(DISTINCT host),count(DISTINCT club_id),
        count(DISTINCT CASE WHEN role='feeder' THEN club_id END),
        count(DISTINCT CASE WHEN dated THEN club_id END)
        FROM membership WHERE start=? AND role NOT IN ('pool','playoff')""",(s,)).fetchone()))
audit(db)
staging.index(db)
summary['private_art']=dict(zip(('originals','existing_webp','bytes'),db.execute(
    'SELECT count(*),count(existing_webp),sum(bytes) FROM private_art').fetchone()))
export('private-art',"""SELECT sha256,entity,club_id,kind,status,manifest,locator,path,url,terms,existing_webp
    FROM private_candidates ORDER BY manifest,locator""")
evidence.index(db)
for group in squads:
    for entry in group['placements']:
        if entry['team']==group['senior']:
            continue
        loc='db150/denmark-squads.json#'+entry['start']+'/'+entry['competition']
        db.execute('INSERT INTO reference VALUES(?,?,?,?,?,?)',
                   (entry['team'],'affiliation',loc,entry['start'],group['sources'][0],
                    json.dumps(dict(parent=group['senior'],eligibility='review',sources=group['sources']))))
export('rating-review',"""SELECT start,provider,timing,count(*) reports,count(DISTINCT club_id) clubs
    FROM rating_review GROUP BY start,provider,timing ORDER BY start,provider,timing""")
pathways.index(db)
export('pathways','SELECT * FROM pathway ORDER BY host,locator')
export('fields','SELECT * FROM boundary_review ORDER BY host,start,tier,role,competition')
summary['evidence']={k:[n,c] for k,n,c in db.execute("""
    SELECT category,count(*),count(DISTINCT club_id) FROM club_evidence
    GROUP BY category ORDER BY category""")}
db.executescript("""
CREATE VIEW profile_flags AS
 SELECT club_id,max(ground IS NOT NULL) ground,max(city IS NOT NULL) city,
        max(locality IS NOT NULL) locality,max(capacity IS NOT NULL) capacity,
        max(latitude IS NOT NULL AND longitude IS NOT NULL) coordinates
 FROM venue_evidence GROUP BY club_id;
CREATE VIEW evidence_flags AS
 SELECT club_id,max(category='rating') rating,max(category IN ('ranking','results')) strength,
        max(category='affiliation') affiliation,max(category='licence' AND locator NOT LIKE 'db150/uefa-draws.json#%') licence,
        max(category='travel_area') travel_area
 FROM club_evidence GROUP BY club_id;
CREATE VIEW uefa_licence_review AS
 SELECT m.start,m.competition,e.club_id,e.edition,e.source,e.detail
 FROM club_evidence e JOIN uncontested m ON m.club_id=e.club_id
    AND m.competition=json_extract(e.detail,'$.competition')
    AND m.start='2026-07-01' AND json_extract(e.detail,'$.known_by')<m.start
 WHERE e.category='licence' AND e.locator LIKE 'db150/uefa-draws.json#licences/%';
CREATE VIEW art_flags AS
 SELECT club_id,1 staged FROM private_candidates WHERE club_id IS NOT NULL GROUP BY club_id;
CREATE VIEW roster_audit AS
 SELECT host,start,m.club_id,max(m.dated) dated,max(m.role='feeder') feeder,
        max(o.club_id IS NOT NULL) conflict
 FROM membership m LEFT JOIN overlap o USING(host,start,club_id)
 WHERE m.role NOT IN ('pool','playoff') GROUP BY host,start,m.club_id;
""")
export('handoff',"""SELECT a.region,a.label,a.host,d.start,count(r.club_id) clubs,
    coalesce(sum(feeder),0) feeders,coalesce(sum(dated),0) dated,coalesce(sum(conflict),0) conflicts,
    coalesce(sum(ground),0) grounds,coalesce(sum(city),0) cities,coalesce(sum(locality),0) locations,coalesce(sum(capacity),0) capacities,
    coalesce(sum(coordinates),0) coordinates,coalesce(sum(travel_area),0) travel_areas,coalesce(sum(affiliation),0) affiliation_records,
    coalesce(sum(licence OR u.club_id IS NOT NULL),0) licence_records,coalesce(sum(rating),0) rating_records,coalesce(sum(strength),0) other_strength,
    count(c.path) crest_links, count(r.club_id)-count(c.path) crest_gaps,
    count(CASE WHEN c.path IS NULL THEN staged END) private_gap_leads,
    CASE WHEN count(r.club_id)=0 THEN 'unmapped'
         WHEN sum(conflict)>0 THEN 'conflict'
         WHEN sum(dated)<count(*) THEN 'retrospective or mixed'
         ELSE 'dated evidence' END evidence, audit.review
 FROM association a JOIN audit USING(host) CROSS JOIN (SELECT DISTINCT start FROM snapshot) d
 LEFT JOIN roster_audit r ON r.host=a.host AND r.start=d.start
 LEFT JOIN profile_flags USING(club_id) LEFT JOIN evidence_flags USING(club_id)
 LEFT JOIN (SELECT DISTINCT start,club_id FROM uefa_licence_review) u USING(start,club_id)
 LEFT JOIN art_flags USING(club_id) LEFT JOIN crest c USING(club_id) GROUP BY a.host,d.start ORDER BY a.region,a.label,d.start""")
priority.reports(db)
assert not db.execute('PRAGMA foreign_key_check').fetchall()
assert count('PRAGMA integrity_check')=='ok'
db.commit()
with TemporaryDirectory(dir=OUT) as tmp:
    path = Path(tmp)/'FootballSim-1.5.0.sqlite'
    target = sqlite3.connect(path)
    db.backup(target)
    target.close()
    path.replace(OUT/path.name)
(OUT/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
print(summary)
