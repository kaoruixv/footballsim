"""Reconcile men's WC observations from the pinned Fjelstul data-csv checkout. See docs/match-laws.md."""
import csv, collections, pathlib, re, sys, json
from worldCupAssociations import norm,codes,src
folder=pathlib.Path(sys.argv[1])
def read(p):
    with p.open() as f: return list(csv.DictReader(f))
ratings={r['id']:r for r in read(src/'elo_history.csv')}
rows=read(src/'player_database.csv')+read(src/'historical/worldCupSquadPlayers.csv')+read(src/'historical/extraSquadPlayers.csv')
assert len(rows)==len(set(r['id'] for r in rows))
birth={p['player_id']:p['birth_date'] for p in read(folder/'players.csv') if re.fullmatch(r'\d{4}-\d\d-\d\d',p['birth_date'])}
def men(file):return [r for r in read(folder/file) if "Men's" in r['tournament_name']]
played=collections.defaultdict(list)
for r in men('player_appearances.csv'):
    played[r['player_id']].append((int(r['tournament_id'][-4:]),r['match_id'],r['starter']))
short={(r['player_id'],r['match_id']) for r in men('substitutions.csv') if r['going_off']=='1' and int(r['minute_regulation'])<90}
byname=collections.defaultdict(list)
for p in rows:
    if not p['id'].startswith('db_'):byname[p['nationId'],norm(p['name'])].append(p)
def region(n):
    return ratings.get(n,{}).get('confederation',{'dutch_east_indies':'AFC','zaire':'CAF'}.get(n,'UEFA'))
obs=collections.defaultdict(list)
issues=[]; counts=collections.Counter()
for r in men('squads.csv'):
    y=int(r['tournament_id'][-4:])
    nation='west_germany' if r['team_name']=='West Germany' else codes.get(r['team_code']) or next(i for i,e in ratings.items() if e['name']==r['team_name'])
    pid=r['player_id']
    name=' '.join(s for s in [r['given_name'],r['family_name']] if s and s!='not applicable')
    matches=[p for p in byname[nation,norm(name)] if int(p['eraStart'])<=y<=int(p['eraEnd']) and (not p['id'].startswith('wc_') or '_'+pid+'_' in p['id'])]
    # A squad listing can precede a senior debut or follow the final cap.
    if not matches and y<2010:
        candidates=byname[nation,norm(name)]
        if len(candidates)==1 and candidates[0]['id'] in {'fcls_fra_abbes','fcls_yug_jerkovic','esp_distefano','fhist_ussr_yashin','cls_ita_tardelli','ger_kahn','ned_vandersar'}:
            matches=candidates
    if len(matches)==1:obs[matches[0]['id']].append((pid,y,r['position_code']))
    if y<2010:
        k=region(nation)
        counts[k,'observations']+=1
        status='missing' if not matches else 'ambiguous' if len(matches)>1 else 'position' if matches[0]['position']!=r['position_code'] else 'aligned'
        counts[k,status]+=1
        if status!='aligned':issues.append([k,nation,y,pid,name,status,r['position_code'],' '.join(p['id'] for p in matches)])
evidence={}
for id,years in sorted(obs.items()):
    ids=set(o[0] for o in years)
    if len(ids)!=1:continue
    pid=years[0][0]
    barred=[]
    for year in (1984,1988):
        prior=[a for a in played[pid] if a[0]<year]
        if year==1988 and len(prior)==1 and (prior[0][2]=='0' or (pid,prior[0][1]) in short):continue
        if prior:barred.append(year)
    evidence[id]=[pid,birth.get(pid),{y:pos for _,y,pos in years},barred]
# Preserve the original curated Brazilian ID for new events and old offsets.
evidence['bra_ronaldo']=evidence['fcls_bra_ronaldo']
# Smith went to the 2026 World Cup without adding a cap. Source in docs/database-coverage.md.
evidence['wc_new_zealand_P-84524_2010'][2][2026]='DF'
out=src/'historical/playerEvidence.json'
out.write_text(json.dumps(evidence,separators=(',',':'))+'\n')
print(len(rows),'unique records,',len(evidence),'links,',sum(bool(e[1]) for e in evidence.values()),'birth dates')
for k in sorted(set(k for k,_ in counts)):print(k,{label:n for (c,label),n in counts.items() if c==k})
if len(sys.argv)>2:
    with open(sys.argv[2],'w') as f:
        w=csv.writer(f);w.writerow(['region','association','year','sourceId','name','review','sourcePosition','gameIds']);w.writerows(issues)
