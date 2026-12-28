"""Keep additional local pathways separate from db150's default T1 mapping."""
import json, uuid, hashlib, sys, csv, io, zlib, struct
from pathlib import Path
from collections import defaultdict, Counter
here=Path(__file__).resolve().parent
root=here.parents[2]
def read(name):
    return json.loads((here/name).read_text())
def emit(name,obj):
    value=obj if isinstance(obj,str) else json.dumps(obj,ensure_ascii=False,indent=2)+'\n'
    if '--check' in sys.argv:
        assert (here/name).read_text()==value,name
    else:
        (here/name).write_text(value)
def sha(data):
    return hashlib.sha256(data).hexdigest()
ctx=read('context.json')
delta=read('delta.json')
raw=read('supplement-input.json')
clubs={c['canonical_name']:c for c in ctx['references']+ctx['associate_clubs']+delta['clubs']}
base_ids={c['club_id'] for c in clubs.values()}
sources={s['source_id']:s['url'] for s in delta['sources']+json.loads(
    (root/'src/engine/club/global/database.json').read_text())['sources']}
for k,(url,_) in raw['sources'].items():
    assert 'oce_'+k not in sources
    sources['oce_'+k]=url
def ref(n):
    return clubs[n]['club_id']
def src(k):
    assert sources['oce_'+k].startswith('https://')
    return 'oce_'+k
def register(n,code,s):
    if n in clubs:
        assert clubs[n]['association_code']==code
        return
    seed='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),code+':'+n))
    cid=sha(('footballsim-global-v1:'+seed).encode())[:20]
    if n=='AS Teva i Uta':
        cid='af50507e2bb57ad4dce0'  # db150 addition-ids.json
        seed=None
    clubs[n]=dict(club_id=cid,seed_id=seed,canonical_name=n,association_code=code,
        confederation_id='OFC',evidence_ids=s,club_kind='squad' if n.startswith('AS Samine ') else 'senior')
members=[]
for g in raw['groups']:
    assert len(g['teams'])==len(set(g['teams']))
    assert not g['advanced'] or g['advanced'] in g['teams']
    for n in g['teams']:
        register(n,g['id'][:3].upper(),src(g['src']))
        members.append(dict(club_id=ref(n),competition_id=g['id'],edition=g['edition'],
             entry_stage=g['scope'],role=g['role'],local_tier=g['tier'],source_ids=src(g['src']),
             known_by='2026-12-27',cutoff_basis='retrospective',pathway=g['to'],target_options=g.get('target_options',[]),
             promoted=True if g['advanced']==n else None))
new=[c for c in clubs.values() if c['club_id'] not in base_ids]
assert len(clubs)==len(set(map(ref,clubs)))
assert len({(m['competition_id'],m['edition'],m['club_id']) for m in members})==len(members)
assert {m['club_id'] for m in members if m['promoted']}==set(map(ref,['Lakotau FC','Mauwia FC','Tanauta']))
assert all(m['pathway'] is None for m in members if m['role']=='regional')
assert not set(map(ref,raw['groups'][0]['teams'])) & set(map(ref,raw['groups'][1]['teams']))
venues=[]
for names,ground,loc,key,basis in raw['venues']:
    for name in names.split('|'):
        venues.append(dict(club_id=ref(name),ground=ground,location=loc,basis=basis,source_id=src(key),
            capacity=10000 if key=='stad3' else None))
ratings=[dict(club_id=ref(name),value=v,system=system,as_of=date,source_id=src(k))
    for name,system,date,v,k in raw['ratings']]
assert len({(x['club_id'],x['system']) for x in ratings})==len(ratings)
assert all(x['value']>0 for x in ratings)
report=dict(as_of='2026-12-27',sources={src(k):v[0] for k,v in raw['sources'].items()},
    clubs=[c for c in new if c['seed_id']],existing_in_db150=[c for c in new if not c['seed_id']],
    integration_ids={ref('Wellington Phoenix'):'e37e95e4210285f3aade'},
    memberships=members,grounds=venues,ratings=ratings,
    rights={'FootballDatabase':'CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/ (selected points linked to regional IDs)',
            'the KA continental points':'Research observations only. Check redistribution terms. Do not substitute for Elo.'},
    exclusions=[dict(competition_id='tah_raiatea',team='AS Tamarii Tainuu',reason='withdrew',source_id=src('a2')),
                dict(competition_id='tah_marquesas_north',team='AS Tamarii Hitikau',reason='annulled',source_id=src('a2'))])
emit('supplement.json',report)

# Full inventory. A given ID can occur in several different competitions.
base=delta['memberships']+ctx['prior_memberships']+ctx['associate_memberships']
all_rows=base+members
roles={x['competition_id']:x['competition_type'] for x in read('manifest.json')['coverage']}
roles.update({g['id']:g['role'] for g in raw['groups']})
roles['tah_l2']='feeder'
roles['tuv_independence']='archive'
assert all(not m['pathway'] or m['pathway'] in roles for m in members)
assert all(set(m['target_options'])<=roles.keys() for m in members)
assert len({(v['club_id'],v['ground'],v['source_id']) for v in venues})==len(venues)
assert all(v['ground'] and v['basis'] for v in venues)
def band(i):
    if i in ('ofc_pro','aus_aleague_men'): return 'professional'
    if i=='ofc_cl': return 'continental'
    if i.startswith('van_pv_l1_'): return 'Port Vila T3'
    if i.startswith('van_pv_l2'): return 'Port Vila T4'
    if i in ('van_pv_super','van_pv_opening'): return 'Port Vila T1' if i.endswith('super') else 'cup'
    if i=='van_pv_premier': return 'Port Vila T2'
    if i=='kir_kiff_2': return 'split L2'
    if i=='tah_moorea': return 'Moorea'
    if i.startswith('nzl_') and roles[i]=='feeder_or_playoff':return 'regional feeder'
    if roles[i] in ('feeder_or_playoff','feeder'):return 'T2'
    if roles[i] in ('regional','regional_qualifier'):return 'regional'
    if roles[i] in ('domestic_cup','archive','super_cup'):return 'cup'
    return 'T1'
comp_by_id=defaultdict(set)
source_by_id=defaultdict(set)
for m in all_rows:
    comp_by_id[m['club_id']].add(m['competition_id'])
    source_by_id[m['competition_id']].update(m['source_ids'].split(';'))
assert set(comp_by_id)==set(map(ref,clubs))
parents={r['club_id']:r['parent_id'] for r in ctx['reserves']}
assert len(parents)==15 and not set(parents)&set(parents.values())
inventory=list((root/'club-data/c0-18/crests').glob('*.*'))
competition_map=json.loads((root/'src/data/competitionLogos.json').read_text())
existing={p.stem:p for p in inventory}
existing_comps={p.lower() for p in competition_map}
assert not set(comp_by_id)&existing.keys()
assert not set(roles)&existing_comps
assert 'OFC_CUP' in competition_map
assert (root/'public/competition-logos'/competition_map['OFC_CUP']).is_file()
def check_png(data):
    assert data.startswith(b'\x89PNG\r\n\x1a\n')
    pos=8
    stream=b''
    while pos<len(data):
        count=struct.unpack_from('>I',data,pos)[0]
        chunk=data[pos+4:pos+8+count]
        assert zlib.crc32(chunk)==struct.unpack_from('>I',data,pos+8+count)[0]
        if chunk[:4]==b'IHDR':
            w,h,bits,color,_,_,interlace=struct.unpack('>IIBBBBB',chunk[4:])
            assert bits==8 and color==6 and not interlace and 0<max(w,h)<=192
        if chunk[:4]==b'IDAT': stream+=chunk[4:]
        pos+=count+12
    assert pos==len(data) and chunk[:4]==b'IEND'
    pixels=zlib.decompress(stream)
    assert len(pixels)==(w*4+1)*h and any(pixels)
    return [w,h]
assets={}
for a in raw['logos']:
    name=a['name']
    target=ref(name) if name in clubs else name
    assert target in roles or target in comp_by_id
    assert a['url'].startswith('https://upload.wikimedia.org/') and a['page'].startswith('https://commons.wikimedia.org/')
    data=(here/a['file']).read_bytes()
    assert sha(data)==a['sha256']
    assert target not in assets
    assets[target]=dict(a,dimensions=check_png(data),id=target,
        license_url={'PD-textlogo':'https://commons.wikimedia.org/wiki/Template:PD-textlogo',
        'CC0-1.0':'https://creativecommons.org/publicdomain/zero/1.0/',
        'CC-BY-SA-1.0':'https://creativecommons.org/licenses/by-sa/1.0/'}[a['license']],
        changes='PNG web rendition, proportionally reduced to 192px maximum where needed',
        restriction='No endorsement. Trademark rights remain. Preserve credit and applicable licence. Check local rights before distribution.')
assert {a['file'] for a in assets.values()}=={str(p.relative_to(here)) for p in (here/'assets').glob('*')}
assert len({a['sha256'] for a in assets.values()})==len({a['url'] for a in assets.values()})==len(assets)
assert not {sha(p.read_bytes()) for p in inventory if p.suffix=='.png'} & {a['sha256'] for a in assets.values()}
# Integration-only pointers. Do not copy the separate database worktree's artwork.
holds={
 ref('Auckland FC'):dict(reason='deletion nomination',url='https://commons.wikimedia.org/wiki/File:Auckland_FC_logo.svg'),
 ref('Auckland United'):dict(reason='deletion nomination',url='https://commons.wikimedia.org/wiki/File:Auckland_United_FC_Logo.svg'),
 'nzl_chatham':dict(reason='obsolete ISPS Handa sponsor. Current draw uses Delivereasy',
                    url='https://commons.wikimedia.org/wiki/File:ISPS_Handa_Chatham_Cup_text_logo.jpg')}
links=raw['integration']['rows']
private_parents=set()
for row in links:
    target='aus_aleague_men' if row['id']=='aus_aleague' else row['id']
    assert target not in holds and target not in assets
    if 'name' in row:
        assert ref(row['name'])==target
        if row['method']=='parent':
            assert parents[target]==row['owner']
            assert any(t['id']==row['owner'] and t['sha256']==row['sha256'] for t in links)
            private_parents.add(target)
        else:
            assert row['owner']==target
    else:
        assert target in roles
    holds[target]=dict(row,reason=row['rights'])
assert len(private_parents)==4 and len({r['sha256'] for r in links})==10
assert not {r['sha256'] for r in links}&{r['sha256'] for r in assets.values()}
audit=[]
for name,c in sorted(clubs.items()):
    cid=ref(name)
    comps=sorted(comp_by_id[cid])
    parent=parents.get(cid)
    # Reference parents only. Distinct badges and usage permission need checking.
    status='sourced' if cid in assets else 'hold' if cid in holds else 'missing'
    urls=[]
    if 'ofc_pro' in comps: urls.append(sources[src('p')])
    if c['association_code']=='TAH': urls.append(sources[src('tr')])
    if cid in holds: urls.append(holds[cid]['url'])
    if cid in assets: urls.append(assets[cid]['page'])
    audit.append(dict(id=cid,name=name,association=c['association_code'],competitions=comps,
        bands=sorted({band(i) for i in comps}),status=status,candidate_urls=urls,
        parent_id=parent,parent_fallback='private_link_only' if cid in private_parents else 'pending_parent_rights_and_badge_check' if parent else None))
compaudit=[]
for i in sorted(roles):
    refs=sorted({sources[k] for k in source_by_id[i]})
    if i in assets:refs.append(assets[i]['page'])
    if i in holds:refs.append(holds[i]['url'])
    compaudit.append(dict(id=i,association=i[:3].upper(),band=band(i),role=roles[i],
        status='historical_only' if i in assets else 'hold' if i in holds else 'missing',
        evidence_urls=refs))
assert all(a['status']!='sourced' for a in audit if a['id'] in parents.values())
assert all(a['id'] in comp_by_id or a['id'] in roles for a in assets.values())
assert all(a['evidence_urls'] for a in compaudit)
assert len(audit)==343 and len(new)==48 and len(members)==90 and len(assets)==7
stats=dict(clubs=len(audit),competitions=len(compaudit),crests=sum(a['status']=='sourced' for a in audit),
   unresolved_clubs=sum(a['status']!='sourced' for a in audit),historical_marks=2,
   unresolved_current_competition_marks=sum(a['id']!='tuv_independence' for a in compaudit),
   r6_crest_files=len(inventory),baseline_competition_keys=len(competition_map),
   matching_baseline_club_ids=0,matching_baseline_competition_keys=0,
   parent_links=len(parents),active_parent_fallbacks=0,private_parent_fallbacks=len(private_parents),
   private_direct_crests=sum(r.get('method')=='direct' for r in links),
   private_competition_marks=sum('name' not in r for r in links),
   bytes=sum((here/a['file']).stat().st_size for a in assets.values()),
   ground_references=len(venues+ctx['grounds']),clubs_with_ground_references=len({g['club_id'] for g in venues+ctx['grounds']}),
   rating_observations=len(ratings+ctx['ratings']),rated_clubs=len({r['club_id'] for r in ratings+ctx['ratings']}))
emit('logo-manifest.json',dict(as_of='2026-12-27',summary=stats,
    integration_commit=raw['integration']['commit'],baseline_note='OFC_CUP is a national competition. Never assign to ofc_cl or ofc_pro.',
    assets=list(assets.values()),holds=holds,clubs=audit,competitions=compaudit))
def csvout(name,header,rows):
    buf=io.StringIO()
    out=csv.writer(buf,lineterminator='\n')
    out.writerow(header)
    out.writerows(rows)
    emit(name,buf.getvalue())
counts=defaultdict(Counter)
gaps=[]
for a in audit:
    for tier in a['bands']:
        counts[a['association'],tier][a['status']]+=1
        if a['status']!='sourced':
            gaps.append([a['association'],tier,'club',a['id'],a['name'],a['status'],a['parent_id']])
for a in compaudit:
    if a['id']=='tuv_independence':continue
    counts[a['association'],a['band']]['competition']+=1
    gaps.append([a['association'],a['band'],'competition',a['id'],a['id'],a['status'],None])
csvout('logo-gaps.csv',['association','band','entity','id','name','status','parent_id'],sorted(gaps))
csvout('logo-coverage.csv',['association','band','sourced_clubs','unresolved_clubs','unresolved_competitions'],
    [[a,t,c['sourced'],c['missing']+c['hold'],c['competition']] for (a,t),c in sorted(counts.items())])
assert {x[3] for x in gaps if x[2]=='club'}==set(comp_by_id)-set(assets)
assert len({x[3] for x in gaps if x[2]=='competition'})==stats['unresolved_current_competition_marks']
print(stats)
