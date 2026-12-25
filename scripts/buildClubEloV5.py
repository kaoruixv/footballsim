"""Build the versioned simulation-only correction from reviewed C0.18 evidence."""
import csv, json, re, statistics, sys
from pathlib import Path
root=Path(sys.argv[1])
reviewed=Path(sys.argv[2])
edited=Path(sys.argv[3])
output=Path(sys.argv[4])
def rows(p):
    return {r['club_id']:r for r in csv.DictReader(p.open(encoding='utf-8-sig'))}
base,user=rows(reviewed),rows(edited)
table=json.loads(Path('src/engine/club/eloRatingsV2.json').read_text())
dates=['2026-01-01','2026-07-01']
overrides={}
audit=[]
enrichment=[{c['club']:c for c in json.loads((root/d/'club-enrichment.json').read_text())['clubs']} for d in dates]
def tier(r,d):
    m=re.search(r'\b[A-Z]{3}\.(\d+)(?:\.|;|$)',r['competitions_'+d])
    return int(m[1]) if m else None
def put(id,n,value,reason):
    overrides.setdefault(id,[None,None])[n]=value
    audit.append([dates[n],user[id]['club_name'],table[id][n],value,reason])
for n,d in enumerate(dates):
    es=enrichment[n]
    slope,offset=[(.70125082,357.184),(.67914439,397.7647)][n]
    groups={}
    anchors={}
    ppg={}
    for pack in (root/d/'core').glob('*.json'):
        if not re.match(r'^[A-Z]{3}\.\d+(?:\.|$)',pack.stem):continue
        data=json.loads(pack.read_text())
        for m in data['results']:
            if not m.get('counts') or m['date']>=d:continue
            for id,gf,ga in [(m['home'],m['hg'],m['ag']),(m['away'],m['ag'],m['hg'])]:
                v=ppg.setdefault(id,[0,0]);v[0]+=3 if gf>ga else 1 if gf==ga else 0;v[1]+=1
    for id,r in user.items():
        if id not in table:continue
        e=es.get(id,{})
        if e.get('providerMarker')=='p':continue
        k=(r['association'],tier(r,d))
        if k[1]:groups.setdefault(k,[]).append(table[id][n])
        if e.get('providerSource')=='clubelo_previous_close' and e.get('elofootballNative') is not None:
            anchors.setdefault(k[0],[]).append(e['providerRating']-slope*e['elofootballNative'])
    for id,e in es.items():
        if e['providerMarker']!='p' or id not in table:continue
        r=user[id]; col='elo_'+d
        if r[col]!=base[id][col]:
            audit.append([d,r['club_name'],table[id][n],table[id][n],'manual edit preserved']);continue
        country=r['association']; t=tier(r,d)
        if t is None:t=tier(r,dates[1-n])
        pool=groups.get((country,t),[])
        if not pool:pool=groups.get((country,1),[])
        if not pool:raise ValueError((id,country,t))
        mid=statistics.median(pool)
        native=e['elofootballNative']
        other=enrichment[1-n].get(id,{})
        if native is not None:
            local=anchors.get(country,[])
            value=slope*native+(statistics.median(local) if len(local)>=5 else offset)
            reason='independent native rating rescaled'
        elif other.get('providerMarker')!='p' and other.get('providerRating') is not None:
            value=table[id][1-n];reason='non-provisional other snapshot'
        else:
            pts,games=ppg.get(id,(0,0))
            # Tier prior, with bounded performance adjustment where standings evidence exists.
            value=mid+max(-100,min(100,(pts/games-1.35)*85)) if games>=5 else mid+(int(id[:8],16)%71-35)
            reason='tier median with available results'
        lo,hi=mid-120,mid+(220 if t==1 else 120)
        higher=groups.get((country,t-1),[]) if t and t>1 else []
        if higher:hi=min(hi,statistics.median(higher)+60)
        value=round(max(lo,min(hi,value)))
        put(id,n,value,reason)
# Explicit gameplay revisions requested by the owner; preserve the source observations.
for id,values in {'357d49f61aea78290e30':[1870,1840],'ceff73f466a65f331460':[1800,1760]}.items():
    for n,value in enumerate(values):put(id,n,value,'owner-requested balance')
output.write_text(json.dumps(dict(sorted(overrides.items())),indent=2)+'\n')
with output.with_suffix('.csv').open('w') as f:
    w=csv.writer(f);w.writerow(['date','club','previous','revised','reason']);w.writerows(audit)
print('\n'.join(map(str,audit)))
