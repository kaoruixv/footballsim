"""Apply the owner-approved v8 proposal, reviewed exceptions and explicit balance corrections."""
import csv, hashlib, json, math, sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
proposal=Path(sys.argv[1])
assert hashlib.sha256(proposal.read_bytes()).hexdigest()=='2da26d50f2ae8cb49e4eb8055b5664c7fd2ee571fc51b091a1acc525defdf1b3','Unexpected proposal version'
source=root/'src/engine/club'
v6=json.loads((source/'eloRatingsV6.json').read_text())
v7={**v6,**json.loads((source/'eloRatingsV7.json').read_text())}
dates=['2026-01-01','2026-07-01']
with proposal.open(encoding='utf-8-sig',newline='') as f:rows=list(csv.DictReader(f))
assert len(rows)==len(v7)==4152 and {r['club_id'] for r in rows}==set(v7)
# All names below are exact, unique names from the reviewed list; matches include both dates.
exceptions=[
 'FC Blau-Weiß Linz','Qarabağ FK','Club Brugge','Baranavicy','PFC Botev Plovdiv','Aris Limassol FC',
 'AC Sparta Praha','FC Hradec Králové','1. FC Slovácko','Aalborg BK','FC Midtjylland','AFC Bournemouth',
 'Tottenham Hotspur FC','Newcastle United FC','Portsmouth FC','Bradford City AFC','Sheffield Wednesday FC',
 'Rochdale AFC','Crewe Alexandra FC','Rayo Vallecano','Girona FC','Real Racing Santander','Granada CF',
 'AJ Auxerre','FC Metz','Amiens SC','RB Leipzig','1. FSV Mainz 05','Hertha BSC','FC St. Pauli','Fortuna Düsseldorf',
 "Saint Joseph's FC",'College Europa FC','Gyirmót FC Győr','Beitar Jerusalem FC','FC Südtirol',
 'US Catanzaro','Genoa CFC','FK Shkëndija 79','Sparta Rotterdam','Widzew Łódź','PFC CSKA Moskva','Dynamo Moskva',
 'FC Lausanne','FC Košice','Malmö FF','IFK Göteborg','FC Dynamo Kyiv','Wrexham AFC'
]
# Values are opening simulation estimates; retain the proposal on dates marked None.
overrides={
 'FK Dukla Praha':(1413,1388), # +25 both, rather than nerf Zlin
 'Chelsea FC':(1870,None), # modestly undo the Jan 1854 nerf; July proposal retained
 'Manchester United FC':(None,1840),
 'Coventry City FC':(None,1760), # keep Jan +25; above Sunderland July 1753
 'Ipswich Town FC':(None,1700),
 'Hull City AFC':(None,1685),
 'Crystal Palace FC':(1800,1730),
 'Leicester City FC':(None,1568), # further relegation-related July nerf
 'Yeovil Town FC':(1267,1255),
 'Atlético Madrid':(None,1918),
 'RC Lens':(1809,None),
 'SC Bastia':(1472,None),
 'TSG 1899 Hoffenheim':(1731,1735),
 'Hansa Rostock':(1563,1575),
}
def compact(n):return int(n) if n.is_integer() else n
values={};audit=[];matched=set()
for r in rows:
 id=r['club_id'];name=r['club_name']
 assert [float(r['v7_original_elo_'+d]) for d in dates]==v7[id],id
 old=[float(r['owner_input_elo_'+d]) for d in dates]
 new=[float(r['elo_'+d]) for d in dates]
 if name in exceptions:
  assert name not in matched,name;matched.add(name);new=old.copy()
  reason='owner exception: keep reviewed input'
 elif name in overrides:
  assert name not in matched,name;matched.add(name)
  new=[float(v) if v is not None else new[i] for i,v in enumerate(overrides[name])]
  reason='owner requested adjustment'
 else:reason='approved performance proposal'
 assert all(math.isfinite(v) and 500<=v<=2300 for v in new),name
 values[id]=[compact(v) for v in new]
 if name in exceptions or name in overrides:
  audit.append({'club':name,'id':id,'owner_input':old,'proposal':[float(r['elo_'+d]) for d in dates],'approved':values[id],'reason':reason})
assert matched==set(exceptions)|set(overrides)
assert values['0de04a28441a0b55d92c'][1]>values['68d17c4fe6a9b8a3d3a0'][1]
assert values['7675657a08058bfbef22'][1]>values['43490ce67075bb9ba7c0'][1]
(source/'eloRatingsV8.json').write_text(json.dumps(dict(sorted(values.items())),ensure_ascii=False,separators=(',',':'))+'\n')
(root/'ELO-V8-EXCEPTIONS.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
print('Imported',len(values),'clubs,',len(exceptions),'exceptions,',len(overrides),'explicit adjustments')
print('Changed versus v7',sum(v!=v7[id] for id,v in values.items()),'clubs;',sum(a!=b for id,v in values.items() for a,b in zip(v,v7[id])),'cells')
