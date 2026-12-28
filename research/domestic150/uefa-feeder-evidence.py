"""Cutoff reviewed research for I1/I2 handoff; never imported by the engine."""
import csv
import json
import sqlite3
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[2]
db = sqlite3.connect(f'{Path(sys.argv[1]).resolve().as_uri()}?mode=ro', uri=True)
pinned = sqlite3.connect(f'{(root/"research/db150/FootballSim-1.5.0.sqlite").as_uri()}?mode=ro', uri=True)
elo = Path(sys.argv[2])
maps = [json.loads((elo/'src/engine/club'/name).read_text()) for name in ('eloRatingsV8.json','eloGlobalV9.json')]
with (elo/'research/elo150/openings.csv').open() as f:
    openings = {(r['start'],r['id']):r['method'] for r in csv.DictReader(f)}
start = '2026-07-01'
query = '''select c.id,c.name,c.association from uncontested m join club c on c.id=m.club_id
where m.start=? and m.competition=? order by c.id'''
def field(code):
    args = (start,code)
    rows = db.execute(query,args).fetchall()
    assert rows==pinned.execute(query,args).fetchall()
    return rows

out = csv.writer(sys.stdout,lineterminator='\n')
out.writerow(['start','competition','stable_id','name','evidence','known_by','source','runtime_decision','i2_coverage'])
def emit(code,rows,evidence,known,source,decision):
    for ident,name,association in rows:
        assert association==code.split('.')[0]
        rating = ('v8' if ident in maps[0] and maps[0][ident][1] is not None else
                  'v9' if ident in maps[1] and maps[1][ident][1] is not None else
                  openings.get((start,ident),'missing'))
        out.writerow([start,code,ident,name,evidence,known,source,decision,rating])

reviewed = json.loads((root/'src/engine/club/domesticExpansion.json').read_text())[start]
for code in ('CZE.3.a','CZE.3.b','CZE.3.msfl','CRO.3','NIR.3'):
    f = reviewed[code]
    rows = field(code)
    assert {r[0] for r in rows}=={c['id'] for c in f['clubs']}
    emit(code,rows,'complete reviewed field',f['knownBy'],f['sources'][0],'playable; no direct continental berth')

# June 18 FAČR draw, three complete Bohemian feeder groups.
for code in ('CZE.4.a','CZE.4.b','CZE.4.c'):
    f=reviewed[code]
    rows=field(code)
    assert {r[0] for r in rows}=={c['id'] for c in f['clubs']}
    emit(code,rows,'complete reviewed feeder field',f['knownBy'],f['sources'][0],
         'database-only; no automatic exchange until Moravian allocation and licences verified')

# FMF June 17 confirmed all 16. Real Succes is present in the I1 identity
# catalogue, but omitted in July membership because it withdrew July 15.
moldova = field('MDA.3')
assert len(moldova)==15
known = {'Atletic (Strășeni)','Atletico (Bălți)','CF Edineț','CMF Cahul','Constructorul (Leova)',
         'EFA Visoca','FC Chișinău','FC Congaz','FC Țarigrad','Locomotiva (Ocnița)','Maiac (Chirsova)',
         'Olimp (Comrat)','Sheriff-2 (Tiraspol)','Speranța (Drochia)','Steaua Nordului (Izvoare)'}
assert {r[1] for r in moldova}==known
real = db.execute('select id,name,association from club where id=?',('5d81be83dd034791ba9d',)).fetchall()
assert real==pinned.execute('select id,name,association from club where id=?',('5d81be83dd034791ba9d',)).fetchall()
assert real==[('5d81be83dd034791ba9d','Real Succes (Chișinău)','MDA')]
emit('MDA.3',sorted(moldova+real),'FMF confirmed opening draw','2026-06-17',
     'https://fmf.md/noutate/17788/liga-2-a-fost-stabilit-programul-meciurilor-editia-202627?lang=ro',
     'database-only; I1 cutoff correction and upper exchange/eligibility pending')

# AFFA licensing is not membership and not a license for the higher tier.
# Explicitly record only names whose identity and July candidate placement match.
aze = field('AZE.3')
first = {'FC Şirvan','Gäncläri (Ağstafa)','Kür-Araz (İmişli)','Marafon','Sheki City','Zəngəzur'}
assert len([r for r in aze if r[1] in first])==6
emit('AZE.3',[r for r in aze if r[1] in first],'Tier 3 licence','2026-05-08',
     'https://www.affa.az/index.php/news/lisenziya-komissiyasnn-iclas-keirilib/80732','staged; not confirmed admission or Tier 2 licence')
emit('AZE.3',[r for r in aze if r[1]=='FC Ağdaş'],'Tier 3 licence on appeal','2026-05-21',
     'https://www.affa.az/index.php/news/affa-nn-apellyasiya-komitsinin-qrar/80815','staged; not confirmed admission or Tier 2 licence')
