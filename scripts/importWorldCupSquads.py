"""Adapt Fjelstul's CC BY-SA 4.0 men's World Cup squad observations.
Usage: python3 scripts/importWorldCupSquads.py /path/to/worldcup/data-csv
"""
import csv, collections, pathlib, re, sys, unicodedata
root=pathlib.Path(__file__).resolve().parents[1]
src=root/'src/data'
def read(path): return list(csv.DictReader(path.open()))
def norm(name): return ''.join(c for c in unicodedata.normalize('NFKD',name.casefold()) if c.isalnum())
codes={}
for file in (src/'nations').glob('*.ts'):
    if file.name=='historical.ts': continue
    for id,code in re.findall(r"mkNation\('([^']+)',\s*'[^']+',\s*'([^']+)'",file.read_text()): codes[code]=id
codes.update({'DEU':'germany','CSK':'czechoslovakia','DDR':'east_germany','SUN':'ussr','YUG':'yugoslavia','SCG':'serbia_montenegro','IDN':'dutch_east_indies','COD':'zaire','BGR':'bulgaria','CHE':'switzerland','DNK':'denmark','DZA':'algeria','HRV':'croatia','IRL':'ireland','NLD':'netherlands','PRT':'portugal','PRY':'paraguay','ROU':'romania','SAU':'saudi_arabia','SLV':'el_salvador','SVK':'slovakia','SVN':'slovenia','URY':'uruguay','TTO':'trinidad_tobago','ZAF':'south_africa','ARE':'uae','CRI':'costa_rica','HND':'honduras','GRC':'greece','HTI':'haiti','NGA':'nigeria','TUN':'tunisia','JPN':'japan','CZE':'czechia','CHN':'china','KOR':'south_korea','PRK':'north_korea','TUR':'turkey'})
existing=read(src/'player_database.csv')
curated={(p['nationId'],norm(p['name'])) for p in existing if not p['id'].startswith('db_')}
elo={r['id']:r for r in read(src/'elo_history.csv')}
data=collections.defaultdict(list)
for row in read(pathlib.Path(sys.argv[1])/'squads.csv'):
    if "Men's" not in row['tournament_name']: continue
    nation='west_germany' if row['team_name']=='West Germany' else codes.get(row['team_code']) or next((i for i,e in elo.items() if e['name']==row['team_name']),None)
    if not nation:
        raise ValueError((row['team_code'],row['team_name'],nation))
    name=' '.join(x for x in [row['given_name'],row['family_name']] if x and x!='not applicable')
    if (nation,norm(name)) in curated: continue
    y=int(row['tournament_id'].split('-')[1])
    data[nation,row['player_id'],name].append((y,row['position_code']))
out=[]
for (nation,pid,name),obs in sorted(data.items()):
    obs=sorted(set(obs))
    spells=[]
    for item in obs:
        if spells and item[0]-spells[-1][-1][0]<=4: spells[-1].append(item)
        else: spells.append([item])
    for spell in spells:
        first,last=spell[0][0],spell[-1][0]
        pos=collections.Counter(p for _,p in spell).most_common(1)[0][0]
        if pos not in ('GK','DF','MF','FW'): continue
        anchor=elo.get(nation) or elo.get({'zaire':'dr_congo','dutch_east_indies':'indonesia','west_germany':'germany','east_germany':'germany','ussr':'russia','yugoslavia':'serbia','serbia_montenegro':'serbia','czechoslovakia':'czechia'}.get(nation,''))
        val=round(sum(int(anchor[str(y)]) for y,_ in spell)/len(spell)) if anchor else 1650
        rating=max(50,min(86,round(53+(val-1000)*31/1100)+2))
        out.append([f'wc_{nation}_{pid}_{first}',name,nation,pos,first-2,last+1,rating,'|'.join(str(y) for y,_ in spell)])
with (src/'historical/worldCupSquadPlayers.csv').open('w',newline='') as f:
    w=csv.writer(f,lineterminator='\n');w.writerow(['id','name','nationId','position','eraStart','eraEnd','rating','observedYears']);w.writerows(out)
print(len(out),'spells across',len({r[2] for r in out}),'associations')
