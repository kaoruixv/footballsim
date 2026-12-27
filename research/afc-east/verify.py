"""Offline coverage and identity regressions for the two research windows."""
from pathlib import Path
from collections import Counter
from stage import require, stage
import subprocess, sys, tempfile
import json

here = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    stage(Path(tmp))
data=json.loads((here/'region.json').read_text())
coverage=json.loads((here/'coverage.json').read_text())
rows=data['memberships']
sizes=Counter((r['competition_id'],r['edition']) for r in rows if r['status']=='listed')
targets={
    'jpn_j1':(20,20),'jpn_j2':(20,20),'jpn_j3':(20,20),'jpn_jfl':(16,16),
    'jpn_regional':(80,81),'jpn_regional_cl':(12,12),
    'kor_k5':(94,98),'kor_k5_championship':(16,16),
    'kor_kleague1':(12,12),'kor_kleague2':(14,17),
    'kor_k3':(15,14),'kor_k4':(11,13),'chn_csl':(16,16),'chn_one':(16,16),
    'chn_two':(24,24),'chn_cmal':(71,80),'tha_t1':(16,16),'tha_t2':(18,18),
    'tha_t3':(68,69),'mas_super':(13,12),'mas_a1':(16,14),'mas_a2':(21,17),
    'idn_super':(18,18),'idn_championship':(20,20),'idn_nusantara':(24,24),
    'vie_v1':(14,14),'vie_v2':(12,14),'vie_second':(14,14),'aus_aleague':(12,12),
    'aus_npl':(94,99),'ind_isl':(14,14),'ind_ifl':(10,11),'sgp_spl':(8,8),
    'gum_lagu':(7,7),'cam_cl2':(5,),'lao_l2':(54,),
    'hkg_premier':(10,11),'hkg_first':(14,14),'phi_pfl':(11,10)}
for comp,counts in targets.items():
    actual=tuple(sizes[k] for k in sorted(sizes) if k[0]==comp)
    require(actual==counts,(comp,actual))
regions={'hokkaido','tohoku','kanto','hokushinetsu','tokai','kansai','chugoku','shikoku','kyushu'}
korea=set('강원 경기 경남 경북 광주 대구 대전 부산 서울 울산 인천 전남 전북 충북'.split())
routes=data['feeder_qualifications']
require(len(routes)==56 and len(data['feeder_outcomes'])==8,'feeder records')
for year in ('2025','2026'):
    earlier=year=='2025'
    groups=korea|({'세종/충남'} if earlier else {'세종','충남'})
    for league,expected in [('kor_k5',groups),('jpn_regional',regions)]:
        entries=[r for r in rows if r['competition_id']==league and r['edition']==year]
        counts=Counter(r['group'] for r in entries)
        if league=='kor_k5':
            require(counts=={g:8 if g=='서울' or (earlier and g=='전북') else 6 for g in groups},counts)
        else:
            require(counts=={g:10 if g in ('kanto','tohoku','kyushu','chugoku') else
                             9 if g=='tokai' and not earlier else 8 for g in regions},counts)
        japan=league=='jpn_regional'
        target='jpn_regional_cl' if japan else 'kor_k5_championship'
        field=[r for r in routes if r['edition']==year and r['competition_id']==target]
        require(Counter(r['group'] for r in field)=={g:4 for g in ('ABC' if japan else 'ABCD')},target)
        require(all(r['rule'] in data['evidence']['references'] for r in field),'qualification evidence')
        direct=[r['region'] for r in field if r['route'] in ('regional_representative','regional_winner')]
        require(len(direct)==len(expected) and set(direct)==expected,(year,league,direct))
        if not japan and earlier:
            require([r['region'] for r in field if r['route']=='regional_runner_up']==['인천'],'Incheon')
        if japan:
            require(sum(r['route']=='rotating_runner_up' for r in field)==int(not earlier),'rotation')
        finals=[r for r in data['feeder_outcomes'] if r['competition_id']==target and r['edition']==year]
        require({r['rank'] for r in finals}=={1,2} and
                all(set(r['references'])<=set(data['evidence']['references']) for r in finals),target)
        if japan:
            require(sum(r['via_playoff'] for r in finals)==int(earlier),'JFL change')
            if earlier:
                promoted={r['club_id'] for r in finals}
                require(promoted<={r['club_id'] for r in rows if r['competition_id']=='jpn_jfl'
                                    and r['edition']=='2026/27'},'JFL continuity')
        else:
            require(all('admitted_to' not in r for r in finals),'K5 must not promote to K4')
print('PASS regional fields, championship participants, routes and edition-specific JFL admission')
for year in ['2025','2026']:
    require({r['group'] for r in rows if r['competition_id']=='aus_npl' and r['edition']==year}
            ==set(coverage['boundaries']['phase1']['AUS']['parallel']),'NPL')
require(coverage['boundaries']['phase1']['AUS']['feeder'] is None,'false feeder')
clubs={r['club_id']:r for r in data['clubs']}
def identity(comp,name):
    match={r['club_id'] for r in rows if r['competition_id']==comp and r['source_name']==name}
    require(len(match)==1,name)
    return clubs[match.pop()]
for comp,name,association in [('aus_aleague','Auckland FC','NZL'),('aus_aleague','Wellington Phoenix','NZL'),
                              ('mas_super','DPMM','BRU'),('chn_cmal','澳门U23','MAC')]:
    require(identity(comp,name)['association_code']==association,name)
for a,b,c,d,same in [
    ('vie_second','Kon Tum','vie_second','Quang Ngai',True),
    ('vie_second','Hoai Duc','vie_second','Mekong Can Tho',False),
    ('vie_second','Hanoi FC B','vie_v2','Thai Nguyen',False),
    ('vie_v2','PVF-CAND B','vie_v2','Hung Yen',False),
    ('jpn_j1','Albirex Niigata','sgp_spl','Albirex Niigata (S)',False),
    ('chn_cmal','厦门壹零贰陆','chn_two','Xiamen Feilu',True),
    ('kor_k3','Paju Citizen','kor_kleague2','Paju Frontier',True),
    ('mas_super','Kelantan The Real Warriors','mas_super','Kelantan Red Warrior',False)]:
    require((identity(a,b)==identity(c,d))==same,(b,d))
require(all(r['known_by']>'2026-07-01' for r in rows if r['action']!='reference'),'cutoff')
require(all(r['source'] in data['evidence']['references'] for r in data['nominations']),'sources')
require(coverage['referenced']==48 and len(data['nominations'])==50,'R6 coverage')
require(all(c['strength_rating'] is None for c in clubs.values()),'unobserved ratings')
print('PASS edition sizes, boundaries, guest associations, continuity, transfers, evidence and cutoffs')
require(identity('gum_lagu','Tumon Typhoon')==identity('gum_lagu','Tumon FC'),'Tumon continuity')
require(len({r['group'] for r in rows if r['competition_id']=='lao_l2'})==8,'LFF regions')
require(sum(r['competition_id']=='sgp_sfl1' and r['edition']=='2026/27' for r in rows)==8,'SFL1')
require(all(r['role']=='parallel' for r in coverage['coverage'] if r['competition_id']=='sgp_sfl1'),'SFL1 pathway')
require(len({r['club_id'] for r in data['rating_observations']})==coverage['observed_ratings']==95,'points')
require(all(r['source_id'] in data['sources'] and r['club_id'] in clubs and
            '2026-07-01'<r['as_of']<=r['known_by'] for r in data['rating_observations']),'rating dates')
require(sum(v.get('latitude') is not None for v in data['venues'])==137,'geocodes')
require(all(v['edition'] or (v['competition_id'] is None and v['basis']=='undated_club_reference')
            for v in data['venues']),'undated venue used in edition')
require(len(json.loads((here/'id-lock.json').read_text()))==len(clubs),'unlocked identity')
subprocess.run([sys.executable,str(here/'logos.py'),'--check'],check=True)
