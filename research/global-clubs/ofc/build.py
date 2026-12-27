"""Build a regional staging package without writing to R6."""
from pathlib import Path
from urllib.parse import urlparse
from hashlib import sha256
import json, uuid, sys, re

here = Path(__file__).resolve().parent
base = here.parents[2] / 'src/engine/club/global/database.json'
db = json.loads(base.read_text())
raw = json.loads((here/'evidence.json').read_text())
date = '2026-12-27'
digest = lambda s: sha256(s.encode()).hexdigest()
key = lambda s: 'oce_' + s
sources = {}
for k,(url,author) in raw['sources'].items():
    domain = urlparse(url).netloc
    assert domain and url.startswith('https://')
    kind = ('secondary' if any(v in domain for v in
        ('rsssf','wikipedia','archive','clubelo','marlborough','friendsoffootball','thenational')) else 'official')
    sources[key(k)] = dict(source_id=key(k),publisher=domain,url=url,published_at='',
        accessed_at=date,source_kind=kind,reuse_status='REVIEW_BEFORE_PUBLIC_REDISTRIBUTION',note=author)
assert not set(sources).intersection(s['source_id'] for s in db['sources'])
baseline = {c['club_id']:c for c in db['clubs']}
rows = [m for m in db['memberships'] if m['competition_id'] in ('ofc_pro','ofc_cl')]
clubs = {c['canonical_name']:c for c in baseline.values() if c['confederation_id']=='OFC'
         or c['canonical_name']=='South Melbourne FC'}
assert len(clubs)==21 and len(rows)==24
original=set(clubs)
def ids(names):
    return [clubs[n]['club_id'] for n in names]
def ref(name):
    return clubs[name]['club_id']
def add(code,name,source):
    if name in clubs:
        assert clubs[name]['association_code']==code
        return
    seed='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),code+':'+name))
    cid=digest('footballsim-global-v1:'+seed)[:20]
    assert cid not in baseline
    kind='reserve' if name.endswith((' Reserves',' U20')) else 'senior'
    clubs[name]=dict(club_id=cid,seed_id=seed,canonical_name=name,association_code=code,
        confederation_id='OFC',club_kind=kind,identity_status='candidate_crosswalk_required',
        evidence_ids=source,strength_rating='',rating_system='',rating_as_of='',rating_source_id='',
        rating_status='not_sourced')
grounds=[]
def ground(n,g,loc,s,basis='listed_ground'):
    grounds.append(dict(club_id=ref(n),ground=g,location=loc,source_id=key(s),basis=basis))
feeders={'nzl_nrfl':'nzl_northern','nzl_cl2':'nzl_central','nzl_cpl':'nzl_southern',
    'nzl_spl':'nzl_southern','nzl_nelson':'nzl_southern','fij_viti':'fij_senior_final',
    'fij_vanua':'fij_senior_final','fij_senior_final':'fij_premier','ncl_sud':'ncl_super',
    'ncl_nord':'ncl_super','ncl_lifou':'ncl_interiles','ncl_mare':'ncl_interiles',
    'ncl_ouvea':'ncl_interiles','ncl_interiles':'ncl_super','van_pv_premier':'van_pv_super',
    'tah_l2':'tah_l1','kir_kiff_2':'kir_kiff_1'}
def role(i):
    if i=='ofc_pro': return 'professional_licensed'
    if i=='ofc_cl': return 'continental_amateur'
    if i.startswith('aus_'): return 'professional_cross_border'
    if i in feeders: return 'feeder_or_playoff'
    if i in ('nzl_northern','nzl_central','nzl_southern'): return 'regional_qualifier'
    if i in ('van_pv_super','tah_moorea'): return 'regional_league'
    if i in ('ncl_cup','fij_fact','fij_bog','fij_idc_super','png_ncc'): return 'domestic_cup'
    return 'domestic_championship'
coverage=[]
for i,y,st in [('ofc_pro','2026','final_entry_field'),('ofc_cl','2025','group_stage'),('ofc_cl','2026','group_stage')]:
    coverage.append([i,y,st,8,'R6'])
for pool in raw['pools']:
    i,y=pool['id'],pool['edition']
    st=pool.get('stage','membership')
    src=';'.join(map(key,pool['src'].split()))
    assert len(pool['teams'])==pool['count']
    scope={'aus_aleague_men':'NZ entrants only','ncl_cup':'semifinalists only',
           'nzl_nelson':'fixture-derived','tuv_a':'associate only'}.get(i,'listed field')
    if i=='ofc_cl' and y=='2027' and st=='group_stage': scope='seven direct, qualifier pending'
    if i.startswith('kir_'): scope='associate only'
    coverage.append([i,y,st,pool['count'],scope])
    for entry in pool['teams']:
        name=entry[0] if isinstance(entry,list) else entry
        if i.startswith('ofc_'):
            assert name in clubs, name
        else:
            add('NZL' if i.startswith('aus_') else i[:3].upper(),name,src)
        if isinstance(entry,list): ground(name,*entry[1:],pool['src'].split()[0])
        known={'oc of':'2025-12-17','h27':'2026-12-15','nz8 spl a0':'2026-11-04',
               'au':'2025-12-31','cl25':'2025-12-31','a0 nzf':'2026-09-09'}.get(pool['src'],date)
        if y=='2025': known='2025-12-31'
        if pool['src']=='a0 nzf26': known='2026-03-31'
        known={
            ('tah_l1','2025/26'):'2025-09-20',('van_pv_super','2025/26'):'2025-10-11',
            ('van_pv_premier','2025/26'):'2025-10-11',('ncl_super','2026'):'2026-05-09',
            ('fij_premier','2026'):'2026-02-22',('sol_s','2026'):'2026-04-25',
            ('png_psl','2026'):'2026-05-31',('van_vff_cl','2026'):'2026-06-30',
            ('asa_ffas','2025'):'2025-12-31'}.get((i,y),known)
        rows.append(dict(club_id=ref(name),competition_id=i,edition=y,entry_stage=st,
            source_ids=src,known_by=known,cutoff_basis='conservative_historical_bound',
            evidence_status=sources[src.split(';')[0]]['source_kind']))
for n,g in [('Ba FC','4R Stadium, Govind Park'),('Labasa','Subrail Park'),('Lautoka','Churchill Park'),
            ('Tailevu Naitasiri','Ratu Cakobau Park'),('Navua','Uprising Sports Ground')]:
    ground(n,g,'Fiji','fic','round_one_host')
ground('PNG Hekari FC','PNG Football Stadium','Port Moresby','pg2')
reserves=[]
for name,c in clubs.items():
    if c['club_kind']=='reserve':
        parent=re.sub(' (Reserves|U20)$','',name)
        automatic=parent in ('Wellington Phoenix','Auckland FC')
        reserves.append(dict(club_id=ref(name),parent_id=ref(parent),automatic_nz_championship_2026=automatic,
            restriction='no_grand_final_or_relegation_2026' if automatic else
            'no_southern_promotion' if parent in ('Northern','Dunedin City Royals','Cashmere Technical',
            'Christchurch United','Ferrymead Bays','Selwyn United','Nomads United') else 'review',
            source_ids=c['evidence_ids']))
def field(i,y='2026',stage='membership'):
    return [m['club_id'] for m in rows if (m['competition_id'],m['edition'],m['entry_stage'])==(i,y,stage)]
manifest=[]
for i,y,stage,n,scope in coverage:
    participants=field(i,y,stage)
    assert len(participants)==len(set(participants))==n,(i,n)
    manifest.append(dict(competition_id=i,edition=y,entry_stage=stage,rows=n,scope=scope,
                         competition_type=role(i),pathway_target=feeders.get(i)))
assert sum(x['rows'] for x in manifest)==len(rows)
pro=field('ofc_pro','2026','final_entry_field')
assert set(pro)==set(field('ofc_pro','2027','final_entry_field'))
assert set(field('ofc_cl','2026','qualifying')) & set(field('ofc_cl','2026','group_stage'))=={ref('Tupapa Maraerenga FC')}
regional=sum([field('nzl_'+v) for v in ('northern','central','southern')],[])
assert len(set(regional))==32 and set(field('nzl_championship'))<=set(regional)
assert set(field('tah_l2','2025/26'))<=set(field('tah_l1','2026/27'))
assert len(set(ids(clubs)))==len(clubs)
assert set(ids(clubs))=={m['club_id'] for m in rows}
assert ref('PNG Hekari FC') in pro and ref('PNG Hekari FC') in field('png_psl')
assert ref('Hekari United FC')!=ref('PNG Hekari FC')
assert len(reserves)==15
assert len(set(regional+sum((field(i) for i in feeders if i.startswith('nzl_')),[])))==79
assert set(field('tah_l1','2025/26')).isdisjoint(field('tah_moorea','2025/26'))
assert ref('AS Mira') in field('tah_moorea','2026/27')
assert not set(field('ncl_mare')) & set(field('ncl_super'))
assert all(set(m)==set(db['memberships'][0]) for m in rows)
assert all(set(c)==set(db['clubs'][0]) for c in clubs.values())
all_sources={s['source_id']:s for s in db['sources']}
all_sources.update(sources)
for row in rows+list(clubs.values()):
    for sid in row.get('source_ids',row.get('evidence_ids')).split(';'):
        assert sid in all_sources
        sources[sid]=all_sources[sid]
ratings=[dict(club_id=ref(n),value=v,system='ClubElo beta',observed=date,source_id=key('elo'),
              display_suffix='p' if v in (208,-25) else '') for n,v in {
    'Auckland City FC':1388,'AS Pirae':1230,'Rewa FC':1073,'Ifira Black Bird FC':1062,
    'Central Coast FC':921,'Tupapa Maraerenga FC':333,'Vaipuna SC':208,'Royal Puma FC':-25,
    'AS Tiga Sport':1089}.items()]
crests=[dict(club_id=c,source_id=key('p'),rights='review_only') for c in pro]
rules=[
 ('kir_kiff_1','ak2','2026 KIFF split after first round into eight and six, with promotion from League 2.'),
 ('ofc_pro','pro pro2','2027 licensed entry under 3.2. Article 7.3 limits FIFA representation to OFC territory clubs. If the Australian entrant wins, use highest-finishing eligible club.'),
 ('ofc_cl','oc oc3 of h27','2026 and 2027 have seven direct places plus one preliminary winner. No FIFA berth from 2026. Tupapa advanced in 2026.'),
 ('nzl_championship','nzf a0','2026 Northern 4, Central 3, Southern 2 plus both automatic reserves. Top two eligible clubs play the final. Wellington Olympic won.'),
 ('nzl_national','spl nz8 a0','2027 winter competition uses rankings and a three-team playoff won by Western Springs. Do not carry forward 2026 championship places.'),
 ('nzl_southern','an2 asd n6 nel','Historical Canterbury and Nelson pathway to a playoff against Southern Premier representative. Reserve restrictions and declined places apply. Recheck 2027 allocations.'),
 ('nzl_northern','a0 an1','Manukau United and Melville United came up from NRFL for 2026. Manurewa and West Coast Rangers moved down.'),
 ('nzl_central','a0 an3','FC Western replaced North Wellington for 2026 via Central League 2.'),
 ('fij_premier','a1 f2','District teams. Bottom Tailevu Naitasiri down. Senior zone winners contested final, Seaqaqa promoted. Ba won league, IDC, FACT and Battle of the Giants.'),
 ('tah_l1','a2 ath','4/2/1 points. 2025/26 split after nine games. Tahiti U19 joined title phase only, U16 withdrew. In 2026/27 Moorea separate, all five Tahiti L2 clubs admitted, Mataiea excluded and results annulled.'),
 ('ncl_super','a3 nc','4/2/1 points. Mont-Dore down. Frégate Nakety and FC Belep Mont-Dore promoted with inter-islands winner Qanono. Horizon Patho won cup.'),
 ('sol_s','sol a4','Ten compliant entrants. Juniper Tree and Waneagu United excluded for unpaid fees. No inferred Honiara promotion.'),
 ('png_psl','a6 pg2 pg3','22 games per team without top-four playoff. National Club Championship is a separate cup won by Sobou. PNG Hekari competes in both PSL and Pro League.'),
 ('van_vff_cl','a5','Eight association representatives. Two pools then semifinals and final. Galaxy beat Classic. Port Vila is one association.'),
 ('van_pv_super','a5','Mauriki down, Tafea up. Naka and Erakor Golden Star remained after playoff.')
]
rules=[dict(competition_id=i,source_ids=';'.join(map(key,s.split())),note=n) for i,s,n in rules]
assert all(s in sources for r in rules for s in r['source_ids'].split(';'))
exceptions=[]
for i,y,status,names,s in [
    ('ncl_nord','2026','withdrawn_or_excluded',['Vook Olympique'],'a3'),
    ('ncl_sud','2026','withdrawn_or_excluded',['Mouli Sports','CMO La Foa'],'a3'),
    ('tah_l1','2026/27','annulled',['AS Mataiea'],'ath'),
    ('tah_l1','2025/26','title_phase_only_nonclub',['Tahiti U19'],'a2'),
    ('tah_l1','2025/26','withdrawn_nonclub',['Tahiti U16'],'a2'),
    ('sol_s','2026','excluded',['FC Juniper Tree','Waneagu United FC'],'sol')]:
    for name in names:
        assert name not in clubs or ref(name) not in field(i,y)
        exceptions.append(dict(competition_id=i,edition=y,name=name,status=status,source_id=key(s)))
aliases=[dict(club_id=ref(n),alias=a,source_id=key(s),scope='association_scoped',status='review_before_existing_registry_merge')
    for n,a,s in [('Agmark FC Morobe Wawens','FC Morobe Wawens','ab6'),('Waneagu United FC','Waneagu United','ab4'),('Ghupo Wantoks FC','Ghupo FC','sol'),('Southern United','Southern United FC','sol'),
    ('AS Tiga Sport','Tiga Sports','a3'),('AS Qanono','Qanono Sports','nc'),('Mopu FC','Hagen United','a6'),
    ('Auckland City FC','Auckland City','a0'),('Rewa FC','Rewa','a1'),('Ba FC','Ba','a1')]]
groups={'A':ids(['Ba FC','AS Magenta','Galaxy FC']),'B':ids(['Wellington Olympic','AS Tefana','Green Shield FC','Gulf Komara FC'])}
assert set(sum(groups.values(),[]))==set(field('ofc_cl','2027','group_stage'))
existing_codes={a['association_code'] for a in db['associations']}
associate=field('tuv_a')+field('kir_kiff_1')+field('kir_kiff_2')
new_codes=sorted({c['association_code'] for c in clubs.values()}-existing_codes-{'TUV','KIR'})
associations=[dict(association_code=c,confederation_id='OFC',registry_id='',crosswalk_status='requires_repository_audit') for c in new_codes]
new=[c for n,c in clubs.items() if n not in original and c['club_id'] not in associate]
current=[m for m in rows if m not in db['memberships'] and m['club_id'] not in associate]
assert all(m['club_id'] in set(baseline)|set(c['club_id'] for c in new) for m in current)
assert len({(m['club_id'],m['competition_id'],m['edition'],m['entry_stage']) for m in rows})==len(rows)
assert len({c['seed_id'] for c in new+db['clubs']})==len(new)+len(db['clubs'])
delta=dict(associations=associations,clubs=new,memberships=current,aliases=aliases,
    sources=[s for k,s in sources.items() if k.startswith('oce_')])
report=dict(base_sha256=sha256(base.read_bytes()).hexdigest(),as_of=date,reused_clubs=len(original),
    new_clubs=len(new),new_memberships=len(current),reference_only_associates=len(associate),
    grounds=len(grounds),reserves=len(reserves),ratings=len(ratings),crest_references=len(crests),
    gaps=['SOL and PNG direct second-tier promotion not established.',
          'VAN regional depth beyond Port Vila limited to seven other association representatives.',
          'ASA domestic season 2025 only. KIR and TUV outside R6 nation registry.',
          'NZ feeder placements subject to 2027 restructure. Nelson field inferred from fixtures.',
          'No universal licensing, stadium or crest clearance. Ratings undated and unsuitable for historical seeding.',
          '2027 OFC qualifying winner pending. Domestic cups and earlier continental seasons selective.'],
    coverage=manifest)
# Observed transitions are not evergreen licensing decisions.
advances={
    'fij_viti':['Tavua'],'fij_vanua':['Seaqaqa'],'fij_senior_final':['Seaqaqa'],
    'ncl_lifou':['AS Qanono'],'ncl_mare':['ES Wacaélé'],'ncl_ouvea':['Inter Bounatcha'],
    'ncl_interiles':['AS Qanono'],'ncl_nord':['Frégate Nakety'],'ncl_sud':['FC Belep Mont-Dore'],
    'van_pv_premier':['Tafea FC']}
blocked={r['club_id'] for r in reserves if r['restriction']=='no_southern_promotion'}
routes=[]
for m in rows:
    i=m['competition_id']
    if i not in feeders:
        continue
    cid=m['club_id']
    state='unverified'
    src=m['source_ids']
    if cid in blocked:
        state='reserve_ineligible'
    elif i=='tah_l2':
        state='admitted_by_restructure'
        src+=';oce_ath'
    elif cid in ids(advances.get(i,[])):
        state='advanced'
        if i.startswith('fij_'): src+=';oce_f2'
    elif i in advances:
        state='did_not_advance'
    routes.append(dict(club_id=cid,competition_id=i,edition=m['edition'],target=feeders[i],
                       outcome=state,source_ids=src))
assert all(set(ids(names))<=set(field(i,'2025/26' if i.startswith('van_') else '2026'))
           for i,names in advances.items())
evidence=dict(routes=routes,grounds=grounds,reserves=reserves,ratings=ratings,crests=crests,rules=rules,exceptions=exceptions,
    ofc_cl_2027=dict(groups=groups,remaining_slot='A',source_id=key('h27')),
    vff_2026_representatives=dict(zip(['Luganville','Port Vila','Penama','Tafea','Malampa','Torba','Sanma','Shefa'],field('van_vff_cl'))),
    professional_fifa_exclusion=ref('South Melbourne FC'),
    continuity=dict(historical=ref('Hekari United FC'),current=ref('PNG Hekari FC'),source_id=key('pg2')),
    references=[clubs[n] for n in sorted(original)],prior_memberships=rows[:24],
    associate_clubs=[c for c in clubs.values() if c['club_id'] in associate],associate_memberships=[m for m in rows if m['club_id'] in associate])
for file,obj in [('delta',delta),('manifest',report),('context',evidence)]:
    path=here/(file+'.json')
    data=json.dumps(obj,ensure_ascii=False,indent=2)+'\n'
    if '--check' in sys.argv:
        assert path.read_text()==data,path
    else:
        path.write_text(data)
print({k:v for k,v in report.items() if k not in ('coverage','gaps')})
