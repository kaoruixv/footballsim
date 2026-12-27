"""Offline coverage and identity regressions for the two research windows."""
from pathlib import Path
from collections import Counter
from stage import require, stage
import tempfile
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
    'jpn_regional':(80,81),'kor_kleague1':(12,12),'kor_kleague2':(14,17),
    'kor_k3':(15,14),'kor_k4':(11,13),'chn_csl':(16,16),'chn_one':(16,16),
    'chn_two':(24,24),'chn_cmal':(71,80),'tha_t1':(16,16),'tha_t2':(18,18),
    'tha_t3':(68,69),'mas_super':(13,12),'mas_a1':(16,14),'mas_a2':(21,17),
    'idn_super':(18,18),'idn_championship':(20,20),'idn_nusantara':(24,24),
    'vie_v1':(14,14),'vie_v2':(12,14),'vie_second':(14,14),'aus_aleague':(12,12),
    'aus_npl':(94,99),'ind_isl':(14,14),'ind_ifl':(10,11),'sgp_spl':(8,8),
    'hkg_premier':(10,11),'hkg_first':(14,14),'phi_pfl':(11,10)}
for comp,counts in targets.items():
    actual=tuple(sizes[k] for k in sorted(sizes) if k[0]==comp)
    require(actual==counts,(comp,actual))
require(sizes['kor_k5','2026']==98 and sizes['kor_k5_championship','2025']==16,'K5')
require(len([r for r in coverage['coverage'] if r['competition_id']=='kor_k5'])==16,'regions')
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
