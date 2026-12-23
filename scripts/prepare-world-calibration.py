"""Rebuild the offline sample: python3 scripts/prepare-world-calibration.py results.csv matches.csv"""
import csv
import hashlib
import json
import sys
import unicodedata
from collections import defaultdict, Counter
from pathlib import Path

root = Path(__file__).resolve().parents[1]
def key(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', s.lower()) if c.isascii() and c.isalnum())

ratings = list(csv.DictReader((root/'src/data/elo_history.csv').open()))
names = {key(label): r['id'] for r in ratings for label in [r['name'].split(' (')[0], r['id']]}
names.update({key(k): v for k,v in {'German DR':'east_germany','Soviet Union':'ussr','Taiwan':'chinese_taipei',
    'United States of America':'usa','Ivory Coast':'ivory_coast','Côte d’Ivoire':'ivory_coast',
    'IR Iran':'iran','Korea Republic':'south_korea','Korea DPR':'north_korea','Czech Republic':'czechia',
    'Bosnia and Herzegovina':'bosnia','Zaire':'dr_congo','Serbia and Montenegro':'serbia_montenegro',
    'Trinidad and Tobago':'trinidad_tobago','England':'england','Republic of Ireland':'ireland','Northern Ireland':'n_ireland'}.items()})
regions = {r['id']: r['confederation'] for r in ratings}
def team(s, date):
    if s == 'Israel' and date < '1948': return 'mandatory_palestine'
    if s == 'Czechoslovakia' and date < '1918': return 'bohemia'
    if s == 'Russia' and date < '1992': return 'ussr' if date >= '1923' else None
    if s in ('Germany','West Germany') and '1949' <= date < '1990-10-03': return 'west_germany'
    if s in ('Serbia','Yugoslavia') and '1992' <= date < '2006-06-05': return 'serbia_montenegro'
    if s == 'Northern Ireland' and date < '1922': return 'ireland_united'
    return names.get(key(s))

qualifiers = {'FIFA World Cup':'WORLD_CUP','UEFA Euro':'EUROS','AFC Asian Cup':'ASIAN_CUP',
    'African Cup of Nations':'AFCON','Oceania Nations Cup':'OFC_CUP','Gold Cup':'GOLD_CUP',
    'CONCACAF Championship':'GOLD_CUP','Copa América':'COPA_AMERICA','Arab Cup':'ARAB_CUP',
    'AFF Championship':'AFF_CUP','ASEAN Championship':'AFF_CUP','EAFF Championship':'EAFF_CUP',
    'COSAFA Cup':'COSAFA_CUP'}
stages = {'final':'FINAL','semi-final':'SF','semi-finals':'SF','quarter-final':'QF','quarter-finals':'QF',
          'round of 16':'R16','third-place match':'THIRD'}
rows = []
def add(date,h,a,host,city,kind,comp,stage,hg,ag,et):
    if not '1905' <= date < '2026' or not all(x in regions for x in (h,a,host)) or h==a: return
    rows.append([date,h,a,host,city,kind,comp,stage,int(hg),int(ag),int(et)])

# Openers in editions with a group phase. Require BOTH teams to be making
# their first appearance, so later knockout scores cannot enter as group results.
openers={'UEFA Euro':('EUROS',1980),'African Cup of Nations':('AFCON',1968),
         'AFC Asian Cup':('ASIAN_CUP',1980),'Gold Cup':('GOLD_CUP',1991),
         'Copa América':('COPA_AMERICA',1916),'Oceania Nations Cup':('OFC_CUP',1998),
         'Confederations Cup':('CONFED_CUP',1997)}
appeared=defaultdict(set)
for m in csv.DictReader(open(sys.argv[1])):
    date=m['date']; tour=m['tournament']
    if not m['home_score'].isdigit() or not m['away_score'].isdigit(): continue
    h,a,host=[team(m[k],date) for k in ('home_team','away_team','country')]
    if tour=='Friendly': kind,comp,stage='Friendly','FRIENDLY','GROUP'
    elif tour=='British Home Championship': kind,comp,stage='Regional league','BRITISH_HOME','GROUP'
    elif tour.endswith(' qualification') and tour[:-14] in qualifiers:
        comp=qualifiers[tour[:-14]]; kind='World qualifier' if comp=='WORLD_CUP' else 'Continental qualifier'; stage='QUAL'
    elif tour in openers and int(date[:4])>=openers[tour][1]:
        comp,stage=openers[tour][0],'GROUP'
        kind='Final tournament opener'
        seen=appeared[tour,date[:4]]
        debut=m['home_team'] not in seen and m['away_team'] not in seen
        seen.update([m['home_team'],m['away_team']])
        if not debut: continue
    else: continue
    hg,ag=m['home_score'],m['away_score']; city=m['city']
    if (date,h,a)==('1997-10-12','peru','chile'): h,a,host,city,hg,ag='chile','peru','chile','Santiago','4','0'
    if (date,h,a)==('2016-09-01','bolivia','peru'): hg,ag=2,0
    if (date,h,a)==('2016-09-06','chile','bolivia'): hg,ag=0,0
    if (m['neutral']=='TRUE') != (host not in (h,a)): continue
    add(date,h,a,host,city,kind,comp,stage,hg,ag,False)

for m in csv.DictReader(open(sys.argv[2])):
    if "Men's" not in m['tournament_name']: continue
    date=m['match_date']; h,a,host=[team(m[k],date) for k in ('home_team_name','away_team_name','country_name')]
    stage=stages.get(m['stage_name'],'GROUP')
    assert stage!='GROUP' or m['stage_name'] in ('group stage','second group stage','final round')
    add(date,h,a,host,m['city_name'],'World Cup group' if stage=='GROUP' else 'World Cup knockout',
        'WORLD_CUP',stage,m['home_team_score'],m['away_team_score'],m['extra_time']=='1' or m['penalty_shootout']=='1')

# Outcome-independent stratification keeps early, neutral, smaller-region and cross-region fixtures represented.
cells=defaultdict(list); finals=[]
counts=Counter(tuple(r[:3]) for r in rows)
for row in sorted(rows):
    if counts[tuple(row[:3])]>1: continue
    date,h,a,host,city,kind,*_=row
    if kind.startswith('World Cup '): finals.append(row); continue
    def region(i):
        if i=='australia' and date<'2006': return 'OFC'
        if i=='israel' and date<'1991': return 'AFC' if date<'1975' else 'OFC'
        if i=='kazakhstan' and date<'2002': return 'AFC'
        return regions[i]
    cell=(int(date[:3]),region(h),kind,host not in (h,a),region(h)!=region(a))
    cells[cell].append(row)
def priority(row):
    # Freeze the original sampling key so the classifier change cannot move a
    # fixture into or out of a held-out decade or change its simulation seed.
    legacy_key = row[:8]
    if row[5] == 'Friendly': legacy_key[6] = 'WORLD_CUP'
    return hashlib.sha256('|'.join(legacy_key).encode()).digest()
selected=sorted(finals+[r for group in cells.values() for r in sorted(group,key=priority)[:18]])
assert len(set((r[0],r[1],r[2]) for r in selected))==len(selected)
out=root/'scripts/fixtures/calibration-world.jsonl'
out.write_text(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in selected))
print(len(rows),'eligible;',len(selected),'selected;',len(finals),'World Cup matches')
