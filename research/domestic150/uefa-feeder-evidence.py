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
    original=pinned.execute(query,args).fetchall()
    if code=='MDA.3':
        assert len(original)==15 and len(rows)==16
        assert [r for r in rows if r[0]!='5d81be83dd034791ba9d']==original
    else:
        assert rows==original
    return rows

out = csv.writer(sys.stdout,lineterminator='\n')
out.writerow(['start','competition','stable_id','name','evidence','known_by','source','runtime_decision','i2_coverage','scope'])
def emit(code,rows,evidence,known,source,decision,*,scope="membership"):
    assert known < start and source.startswith("https://")
    for ident,name,association in rows:
        assert association==code.split('.')[0]
        rating = ('v8' if ident in maps[0] and maps[0][ident][1] is not None else
                  'v9' if ident in maps[1] and maps[1][ident][1] is not None else
                  openings.get((start,ident),'missing'))
        out.writerow([start,code,ident,name,evidence,known,source,decision,rating,scope])

reviewed = json.loads((root/'src/engine/club/domesticExpansion.json').read_text())[start]
for code in ('CZE.3.a','CZE.3.b','CZE.3.msfl','CRO.3','NIR.3','SVK.3.zapad','SVK.3.stred','SVK.3.vychod'):
    f = reviewed[code]
    rows = field(code)
    assert {r[0] for r in rows}=={c['id'] for c in f['clubs']}
    assert len(rows)==db.execute('select count(*) from dated_membership where start=? and competition=?',(start,code)).fetchone()[0]
    if code.startswith('SVK.3.'):
        decision='playable; no exchange pending admission and regional placement'
    else:
        decision='playable; no direct continental berth'
    emit(code,rows,'complete reviewed field',f['knownBy'],f['sources'][0],decision)

# Complete Bohemian and Moravian groups with individually dated draws.
for code in ('CZE.4.a','CZE.4.b','CZE.4.c','CZE.4.d','CZE.4.e','CZE.4.f'):
    f=reviewed[code]
    rows=field(code)
    assert {r[0] for r in rows}=={c['id'] for c in f['clubs']}
    assert len(rows)==db.execute('select count(*) from dated_membership where start=? and competition=?',(start,code)).fetchone()[0]
    emit(code,rows,'complete reviewed feeder field',f['knownBy'],f['sources'][0],
         'database-only; reciprocal route and reserve eligibility pending')

# I1 now includes Real Succes at the draw and retains its existing identity.
moldova = field('MDA.3')
assert {r[0] for r in moldova}=={c['id'] for c in reviewed['MDA.3']['clubs']}
known = {'Atletic (Strășeni)','Atletico (Bălți)','CF Edineț','CMF Cahul','Constructorul (Leova)',
         'EFA Visoca','FC Chișinău','FC Congaz','FC Țarigrad','Locomotiva (Ocnița)','Maiac (Chirsova)',
         'Olimp (Comrat)','Sheriff-2 (Tiraspol)','Speranța (Drochia)','Steaua Nordului (Izvoare)'}
assert {r[1] for r in moldova}==known|{"Real Succes (Chișinău)"}
real = db.execute('select id,name,association from club where id=?',('5d81be83dd034791ba9d',)).fetchall()
assert real==pinned.execute('select id,name,association from club where id=?',('5d81be83dd034791ba9d',)).fetchall()
assert real==[('5d81be83dd034791ba9d','Real Succes (Chișinău)','MDA')]
emit('MDA.3',moldova,'FMF confirmed opening draw','2026-06-17',
     'https://fmf.md/noutate/17788/liga-2-a-fost-stabilit-programul-meciurilor-editia-202627?lang=ro',
     'database-only; upper exchange and eligibility pending')

def licence(code,rows,evidence,known,source,decision):
    emit(code,rows,evidence,known,source,decision,scope='licence')

# AFFA licensing is not membership and not a license for the higher tier.
# Explicitly record only names whose identity and July candidate placement match.
aze = field('AZE.3')
first = {'FC Şirvan','Gäncläri (Ağstafa)','Kür-Araz (İmişli)','Marafon','Sheki City','Zəngəzur'}
assert len([r for r in aze if r[1] in first])==6
licence('AZE.3',[r for r in aze if r[1] in first],'Tier 3 licence','2026-05-08',
     'https://www.affa.az/index.php/news/lisenziya-komissiyasnn-iclas-keirilib/80732','staged; not confirmed admission or Tier 2 licence')
licence('AZE.3',[r for r in aze if r[1]=='FC Ağdaş'],'Tier 3 licence on appeal','2026-05-21',
     'https://www.affa.az/index.php/news/affa-nn-apellyasiya-komitsinin-qrar/80815','staged; not confirmed admission or Tier 2 licence')

# AFFA section 4 and note 1. These I Liqa decisions also cover II Liqa.
higher = [r for r in aze if r[1] in {'FC Şämkir','Dinamo (Bakı)','Qaradağ (Lökbatan)'}]
assert len(higher)==3
licence('AZE.3',higher,'Tier 2 licence includes lower divisions (art. 14)','2026-05-08',
     'https://www.affa.az/index.php/news/lisenziya-komissiyasnn-iclas-keirilib/80732',
     'candidate only; admission and sporting promotion pending')

# Admission for the opening season cannot pre-authorize next summer.
east = field('AUT.3.ost')
for name,decision,day,link in [
    ('SV Horn','Tier 2 admission granted','2026-04-08',
     'senat-5-urteile-des-lizenz-und-zulassungsverfahrens-fuer-die-saison-2025-26-2'),
    ('SV Oberwart','Tier 2 admission refused, no protest filed','2026-04-21',
     'protestkomitee-lizenz-und-zulassungsverfahren-2026-27')]:
    match=[r for r in east if r[1]==name]
    assert len(match)==1
    licence('AUT.3.ost',match,decision,day,'https://www.oefbl.at/de/news/artikel/'+link,
         '2026/27 only; no inferred group or subsequent promotion')


# First-instance decisions for the *destination* division. Record under July
# candidate IDs without dating admission, assuming a group or awarding promotion.
nb2='https://www.kisalfold.hu/helyi-sport/2026/04/dontott-az-mlsz-mit-gondol-milyen-licencet-kapott-az-eto-es-a-gyirmot'
for region,names in [
    ('ne',{'BACSÓ BETON-CIGÁND SE','DEAC'}),
    ('nw',{'OPUS TIGÁZ TATABÁNYA'}),
    ('se',{'Monor SE','III. KER. TVE','BÉKÉSCSABA 1912 ELŐRE','ESMTK'}),
    ('sw',{'Kaposvári Rákóczi FC','PMFC','Budafoki MTE'})]:
    code='HUN.3.'+region
    # Compare only the named applicants. A licence makes no claim about
    # the rest of the group (including the additional NW candidate in I1).
    licensed=[r for r in db.execute(query,(start,code)) if r[1] in names]
    assert licensed==[r for r in pinned.execute(query,(start,code)) if r[1] in names]
    assert len(licensed)==len(names)
    licence(code,licensed,'NB II first-instance licence for 2026/27','2026-04-24',nb2,
         'candidate only; NB III admission and next-season licence pending')

# An unsuccessful appeal for tier 2 explains one incoming club in the East.
# The decision is confined to the application season.
kosice=[r for r in field('SVK.3.vychod') if r[1]=='Slávia TU Košice']
assert len(kosice)==1
licence('SVK.3.vychod',kosice,'Tier 2 licence refusal upheld for 2026/27','2026-05-29',
     'https://futbalsfz.sk/uradna-sprava-sfz-c-46-zo-dna-29-5-2026/',
     'confirmed in East; next-season licence requires fresh review')
leotar=[r for r in field('BIH.2.rs') if r[1]=='Leotar Trebinje']
assert len(leotar)==1
licence('BIH.2.rs',leotar,'Tier 1 licence refused at first instance for 2026/27','2026-06-22',
     'https://www.nfsbih.ba/vijesti/odrzana-sjednica-prvostepene-komisije-za-licenciranje-klubova-3/',
     'candidate only; appeal and entity field pending')
