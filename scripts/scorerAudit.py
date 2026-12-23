"""Cross-check pre-2010 names with martj42 international_results/goalscorers.csv.
Use all associations to include both non-UEFA and non-EU European countries.
Scoring evidence cannot establish complete career dates. Keep it out of the model.
"""
import csv,collections,sys
from worldCupAssociations import src,norm

def read(path):
    with open(path) as f:return list(csv.DictReader(f))

associations=read(src/'elo_history.csv')
regions={p['id']:p['confederation'] for p in associations}
names={norm(name):p['id'] for p in associations for name in (p['id'],p['name'].split(' (')[0])}
names.update({norm(k):v for k,v in {'Korea Republic':'south_korea','Iran':'iran','Republic of Ireland':'ireland','Northern Ireland':'n_ireland',
    'United States':'usa','Ivory Coast':'ivory_coast','Trinidad and Tobago':'trinidad_tobago','Bosnia and Herzegovina':'bosnia','Chinese Taipei':'chinese_taipei',
    'United Arab Emirates':'uae','DR Congo':'dr_congo','Czech Republic':'czechia','China PR':'china',
    'German DR':'east_germany','Taiwan':'chinese_taipei','Saint Vincent and the Grenadines':'st_vincent',
    'Saint Kitts and Nevis':'st_kitts','Antigua and Barbuda':'antigua_barbuda','British Virgin Islands':'british_virgin',
    'Turks and Caicos Islands':'turks_caicos','São Tomé and Príncipe':'sao_tome','United States Virgin Islands':'us_virgin',
    'Central African Republic':'central_african_rep'}.items()})
regions.update(ussr='UEFA',west_germany='UEFA',east_germany='UEFA',yugoslavia='UEFA',czechoslovakia='UEFA',serbia_montenegro='UEFA')
players=collections.defaultdict(list)
for filename in ['player_database.csv','historical/worldCupSquadPlayers.csv','historical/extraSquadPlayers.csv']:
    for p in read(src/filename):
        if not p['id'].startswith('db_'):players[p['nationId'],norm(p['name'])].append(p)
counts=collections.defaultdict(collections.Counter)
seen=set()
with open(sys.argv[2],'w') as f:
    write=csv.writer(f).writerow
    write(['Region','Association','Year','Scorer','Comparison','Candidates'])
    for row in read(sys.argv[1]):
        y=int(row['date'][:4])
        if y>=2010 or row['own_goal']!='FALSE' or row['scorer'] in ('','NA'):continue
        side=row['team']
        n=names.get(norm(side))
        if side=='Germany' and 1949<=y<1990:n='west_germany'
        if side=='Russia' and 1923<=y<1992:n='ussr'
        if side=='Serbia' and y<1992:n='yugoslavia'
        elif side=='Serbia' and y<=2005:n='serbia_montenegro'
        if side=='Czech Republic' and y<1993:n='czechoslovakia'
        key=(n or side,y,norm(row['scorer']))
        if key in seen:continue
        seen.add(key)
        group=regions.get(n,'unmapped')
        pool=players[n,key[-1]]
        valid=[p for p in pool if int(p['eraStart'])<=y<=int(p['eraEnd'])]
        status='unmapped' if not n else 'unmatched spelling or absent' if not pool else 'outside window' if not valid else 'ambiguous' if len(valid)>1 else 'name and year agree'
        counts[group][status]+=1
        write([group,n or side,y,row['scorer'],status,' '.join(p['id'] for p in valid or pool)])
for group in sorted(counts):print(group,sum(counts[group].values()),dict(counts[group]))
