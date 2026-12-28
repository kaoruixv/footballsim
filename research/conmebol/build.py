"""Build an offline archive sidecar. No engine imports or live access decisions."""
import sys
if not __debug__:
    sys.exit("Validation requires Python assertions")
import csv, json, hashlib, uuid, re, collections, pathlib, os
P=pathlib.Path(__file__).resolve().parent
os.chdir(P)
def read(name):
    return list(csv.DictReader(open(name+'.tsv',encoding='utf8'),delimiter='\t'))
def dump(name,x):
    pathlib.Path(name+'.json').write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
base=json.load(open('../../src/engine/club/global/database.json'))
sources=json.load(open('sources.json'))
assert all(v.startswith('https://') and ' ' not in v for v in sources.values())
old={(x['association_code'],x['canonical_name']):x['club_id'] for x in base['clubs'] if x['confederation_id']=='CONMEBOL'}
assert len(old)==92
used={x['club_id'] for x in base['clubs']}
alias={
'BRA1':{'Santos':'Santos FC'},'BRA2':{'Sport':'Sport Recife'},
'BRA-AM':{'Nacional Futebol Clube (Amazonas)':'Nacional'},
'BRA-MG':{'Athletic Club':'Athletic','Democrata-GV':'Democrata GV'},
'BRA-SP':{'Botafogo':'Botafogo-SP','Santos':'Santos FC'},
'BRA-PE':{'Sport':'Sport Recife'},
'BRA-RJ':dict(zip(["Bangu Atlético Clube","Boavista Sport Club","Botafogo de Futebol e Regatas","Clube de Regatas do Flamengo","Fluminense Football Club","Madureira Esporte Clube","Maricá Futebol Clube","Nova Iguaçu Futebol Clube","Associação Atlética Portuguesa","Sampaio Corrêa Futebol e Esporte","Club de Regatas Vasco da Gama","Volta Redonda Futebol Clube"],
'Bangu;Boavista;Botafogo;Flamengo;Fluminense;Madureira;Maricá;Nova Iguaçu;Portuguesa-RJ;Sampaio Corrêa-RJ;Vasco da Gama;Volta Redonda'.split(';'))),
'ARG1':dict(zip("Central Córdoba (SdE);Estudiantes (LP);Gimnasia y Esgrima (LP);Newell's Old Boys;Racing;Sarmiento (J);Talleres (C);Unión".split(';'),
'Central Córdoba (Santiago del Estero);Estudiantes de La Plata;Gimnasia La Plata;Newell’s Old Boys;Racing Club;Sarmiento;Talleres;Unión de Santa Fe'.split(';'))),
'ARG2':{'San Martín (SJ)':'San Martín de San Juan','Racing':'Racing (Córdoba)'},
'ARG4f':{'Atlético Escobar Fútbol Club':'Atlético Escobar','Club Atlético Tucumán Central':'Tucumán Central','Fundación Amigos por el Deporte':'FADEP','Club Atlético Defensores de Vilelas':'Defensores de Vilelas'},
'COL1':{'Santa Fe':'Independiente Santa Fe','Junior':'Junior FC'},
'URU1':{'Juventud':'Juventud de Las Piedras','Liverpool':'Liverpool FC (Montevideo)'},
'PER1':{'Cusco':'Cusco FC'},'CHI1':{"O'Higgins":'O’Higgins','Universidad Católica':'Universidad Católica (Chile)'},
'ECU1':{'Barcelona':'Barcelona SC','Universidad Católica':'Universidad Católica (Ecuador)'}}
rows=read('field')
clubs={}
members=[]
lookup={}
lock=pathlib.Path('ids.json')
fixed=json.load(lock.open()) if lock.exists() else {}
ids={}
for x in rows:
    a,c,n=x['code'],x['comp'],x['name']
    assert n and n!='---' and all(k in sources for k in x['source'].split('+'))
    name=alias.get(c,{}).get(n,n)
    if a=='BRA' and (a,name) in old and x['state'] != {'Botafogo':'RJ','Fluminense':'RJ','Vitória':'BA'}.get(name,x['state']):
        name+=' ('+x['state']+')'
    if c in ('ARG3f','ARG3m','ARG4m','ARG4f') and name not in alias['ARG4f'].values():
        name+=' ('+x['city']+')'
    if (c,n)==('COL3','Tigres F. C.'):
        name+=' (Primera C)'
    if c=='COL3' and n in ('Academia F. C.','Flamengo F. C.'):
        name+=' ('+x['group']+')'
    if a=='BRA' and (a,name) not in old and not name.endswith('('+x['state']+')'):
        name+=' ('+x['state']+')'
    key=a+':'+name
    candidate='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),key))
    uid=fixed.get(key,old.get((a,name),hashlib.sha256(('footballsim-global-v1:'+candidate).encode()).hexdigest()[:20]))
    assert re.fullmatch('[0-9a-f]{20}',uid) and (uid not in used or old.get((a,name))==uid)
    ids[key]=uid
    reserve=n.endswith((' II',' "B"')) or n=='Independiente Juniors'
    clubs.setdefault(uid,dict(club_id=uid,association_code=a,canonical_name=name,confederation_id='CONMEBOL',club_kind='reserve' if reserve else 'senior',strength_rating=None))
    lookup[c,n]=uid
    status=x['route'] if c=='COL3' and x['route'] else 'withdrawn' if (c,n)==('PER2','San Marcos') else 'listed'
    members.append(dict(club_id=uid,competition_id=c,edition='2025-26' if c=='ARG4f' else '2026',source_name=n,
        sources=x['source'].split('+'),status=status,**{k:v for k,v in x.items() if v and k in ('city','venue','group','region','state','route') and (c!='COL3' or k=='group')}))
assert len(ids)==len(set(ids.values())) and set(old.values())<=clubs.keys(),set(old.values())-clubs.keys()

assert len({(m['competition_id'],m['club_id']) for m in members})==len(members)
def top(a,n):
    return lookup.get((a+'1',n)) or lookup.get((a+'1',{'Estudiantes':'Estudiantes (LP)'}.get(n)))
entries=[]
for x in read('entries'):
    uid=top(x['code'],x['n'])
    assert uid,x
    entries.append(dict(club_id=uid,edition='2026',competition_id=x['id'],stage=x['stage'],qualification=x['q'],source=x['id']))
assert len({(x['competition_id'],x['club_id']) for x in entries})==len(entries)==91
for e in entries:
    clubs[e['club_id']]['crest_directory']='cr' if e['competition_id']=='lib' else 'csud'
rank=[]
countries=dict(zip('Argentina Bolivia Brasil Chile Colombia Ecuador Paraguay Perú Uruguay Venezuela'.split(),'ARG BOL BRA CHI COL ECU PAR PER URU VEN'.split()))
for r in read('ranking'):
    a=countries.get(r['c'])
    if not a:continue
    n=r['n']
    n={'Barcelona de Guayaquil':'Barcelona','Fortaleza EC':'Fortaleza','Universitario de Deportes':'Universitario','Club Guaraní':'Guaraní','Talleres de Córdoba':'Talleres (C)','Caracas FC':'Caracas','Colón Santa Fe':'Colón','Central Córdoba':'Central Córdoba (SdE)','Defensor Sporting Club':'Defensor Sporting','Racing Club (Montevideo)':'Racing','Bucaramanga':'Atlético Bucaramanga','Arsenal de Sarandí':'Arsenal','Nacional (Asunción)':'Nacional','Unión Santa Fe':'Unión'}.get(n,n)
    uid=lookup.get((a+'1',n)) or old.get((a,n)) or lookup.get((a+'2',n)) or (lookup.get(('ARG3m',n)) if n=='Arsenal' and a=='ARG' else None)
    if uid:
        rank.append(dict(club_id=uid,source_name=r['n'],position=int(r['pos']),points=float(r['v']),source='sRKx',as_of='2025-12-15'))

assert len(rank)==len({x['club_id'] for x in rank})
counts=collections.Counter(x['competition_id'] for x in members)

assert {m['club_id'] for m in base['memberships'] if m['competition_id']=='conmebol_lib' and m['entry_stage']=='final_initial_entry_field'}=={e['club_id'] for e in entries if e['competition_id']=='lib'}


# Never join historical homonyms by name alone across associations or Brazilian states.
hist=[]
pending=[]
for x in read('history'):
    c,n=x['comp'],x['name']
    a=c[:3]
    assert x['source'] in sources
    n={'Envigado':'Envigado F. C.','Tembetary':'Atlético Tembetary','General Caballero (JLM)':'General Caballero JLM',
       'Guaraní (Fram)':'Guaraní de Fram','Sportivo San Lorenzo':'San Lorenzo','Santa Cruz de Natal':'Santa Cruz',
       'Imbabura':'Imbabura SC','União':'União Atlético'}.get(n,n)
    if (c,n,x['city'])==('ARG2','Estudiantes','Río Cuarto'): n='Estudiantes (RC)'
    if (c,n)==('COL1','La Equidad'): n='Internacional de Bogotá'
    if (c,n)==('ECU2','Atlético Vinotinto'): n='Atlético Rojiblanco'
    if (c,n)==('BRA4','Boavista'): n='Boavista Sport Club'
    if (c,n,x['city'])==('ARG2','Gimnasia y Esgrima','Mendoza'): n='Gimnasia y Esgrima (M)'
    if (c,n,x['city'])==('ARG2','San Martín','Tucumán'): n='San Martín (T)'
    options={lookup[y['comp'],n] for y in rows if y['code']==a and y['name']==n and y['state']==x['state']}
    uid=lookup.get((c,n)) if a!='BRA' else None
    if not uid and len(options)==1:uid=next(iter(options))
    if not uid:
        # Preserve the old sporting entity independently of any later licence sale.
        name=x['name']+(' ('+x['state']+')' if x['state'] else '')
        key=a+':'+name
        assert key not in ids and (a,name) not in old
        candidate='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),key))
        uid=fixed.get(key,hashlib.sha256(('footballsim-global-v1:'+candidate).encode()).hexdigest()[:20])
        assert uid not in used and uid not in clubs
        ids[key]=uid
        clubs[uid]=dict(club_id=uid,association_code=a,canonical_name=name,confederation_id='CONMEBOL',
                        club_kind='senior',strength_rating=None,historical_only=True)
        pending.append(dict(x,club_id=uid))
    hist.append(dict(club_id=uid,competition_id=c,edition='2025',source_name=x['name'],sources=[x['source']]+([c] if x['name'] in ("La Equidad","Atlético Vinotinto") else [])))

# Explicit Federal A links distinguish the two Gimnasias and Sarmientos.
for row in read('arg-results'):
    if row['comp']=='ARG3f' and row['club_id']:
        assert clubs[row['club_id']]['association_code']=='ARG'
        hist.append(dict(club_id=row['club_id'],competition_id='ARG3f',edition='2025',
                         source_name=row['source_name'],sources=['rssarg']))
assert len(hist)==len({x['club_id'] for x in hist})

assert not {x['club_id'] for x in hist}.intersection(m['club_id'] for m in base['memberships'] if m['competition_id'] in ('arg_lpf','bra_seriea') and m['edition']=='2025')
expected=dict(BRA1=20,BRA2=20,BRA3=20,BRA4=96,ARG1=30,ARG2=36,ARG3m=22,ARG3f=37,ARG4m=28,ARG4f=332,
    CHI1=16,CHI2=16,CHI3=14,COL1=20,COL2=16,URU1=16,URU2=14,URU3=29,ECU1=16,ECU2=12,ECU3=48,
    PAR1=12,PAR2=16,PAR3m=17,PAR3f=14,PER1=18,PER2=18,PER3=37,BOL1=16,BOL2=69,VEN1=14,VEN2=17)
names={"BRA-AC":"Campeonato Acreano","BRA-AL":"Campeonato Alagoano","BRA-AP":"Campeonato Amapaense","BRA-AM":"Campeonato Amazonense","BRA-BA":"Campeonato Baiano","BRA-CE":"Campeonato Cearense","BRA-DF":"Campeonato Brasiliense","BRA-ES":"Campeonato Capixaba","BRA-GO":"Campeonato Goiano","BRA-MA":"Campeonato Maranhense","BRA-MT":"Campeonato Mato-Grossense","BRA-MS":"Campeonato Sul-Mato-Grossense","BRA-MG":"Campeonato Mineiro","BRA-PA":"Campeonato Paraense","BRA-PB":"Campeonato Paraibano","BRA-PR":"Campeonato Paranaense","BRA-PE":"Campeonato Pernambucano","BRA-PI":"Campeonato Piauiense","BRA-RJ":"Campeonato Carioca","BRA-RN":"Campeonato Potiguar","BRA-RS":"Campeonato Gaúcho","BRA-RO":"Campeonato Rondoniense","BRA-RR":"Campeonato Roraimense","BRA-SC":"Campeonato Catarinense","BRA-SP":"Campeonato Paulista","BRA-SE":"Campeonato Sergipano","BRA-TO":"Campeonato Tocantinense"}
for k,num in zip(names,[8,8,8,8,10,10,10,10,12,8,10,10,12,12,10,12,8,8,12,8,12,7,9,12,16,10,8],strict=True):
    expected[k]=num
structure=read('structure')
for x in structure:
    assert all(s in sources for s in x['sources'].split())
    for item in x['competitions'].split('|'):
        suffix,title=item.split(' ',1)
        names[x['code']+suffix]=title
assert set(names)==set(counts)==set(expected)|{'COL3','VEN3'}
def groups(c,k='group'):
    return collections.Counter(m[k] for m in members if m['competition_id']==c and m.get(k))
for c,ns in dict(BRA4=[6]*16,ARG1=[15]*2,ARG2=[18]*2,ARG3f=[10,9,9,9],ARG4m=[14]*2,CHI3=[7]*2,URU2=[7]*2,URU3=[10,10,9],ECU3=[6]*8,PAR3f=[4,4,3,3],PER2=[9,9],PER3=[9,10,9,9],BOL2=[4]*6,VEN2=[8,9]).items():
    assert sorted(groups(c).values())==sorted(ns),(c,groups(c))
assert len(groups('ARG4f'))==91 and sum(groups('ARG4f').values())==332
assert sorted(groups('BOL2','region').values())==[3]*3+[4]*15
assert len(groups('BRA4','state'))==27
assert len(groups('COL3'))==27 and counts['COL3']==221
assert groups('COL3','status')=={'listed':196,'endorsed_entry':1,'withdrawn':16,'expelled':8}
for c,n in expected.items():
    assert n==counts[c],(c,n,counts[c])
assert all(x['route'] for x in members if x['competition_id'] in ('BRA4','BOL2'))
for m in members:
    c=m['competition_id']
    u=m['club_id']
    assert clubs[u]['association_code']==c[:3]
    m['promotion_eligibility']='unverified'
    if m['status']!='listed': m['promotion_eligibility']='hold'
    if c=='COL3':
        detail={'Tigres F. C.':('endorsed_club','Monarca F. C.'),'Kanto League':('registered_as','Deportivo Federico Valencia'),
            'Cóndor F. C.':('registered_as','Unión Magdalena Bogotá'),'Uniautonóma F. C.':('registered_as','Ilusión Naranja Barranquilla'),
            'Lyon F. C.':('affiliate_of','Alianza'),'Inter de Bogotá':('affiliate_of','Once Caldas')}.get(m['source_name'])
        if detail:m[detail[0]]=detail[1]
    if c=='ECU2' and m['source_name'] in ('Independiente Juniors','Vinotinto Ecuador'):
        m['promotion_eligibility']='blocked_at_season_end'
    if c.startswith('BRA-'):
        national=[x['competition_id'] for x in members if x['club_id']==u and x['competition_id'] in ('BRA1','BRA2','BRA3','BRA4')]
        m['national_overlap']=national
        m['promotion_eligibility']='parallel_competition'
    if clubs[u]['club_kind']=='reserve':
        parent=re.sub(' II$| "B"$','',m['source_name'])
        if parent=='Independiente Juniors': parent='Independiente del Valle'
        pid=lookup.get((c[:3]+'1',parent)) or lookup.get((c[:3]+'2',parent))
        assert pid and u!=pid
        clubs[u]['parent_id']=pid
for u in clubs:
    cs=[m['competition_id'] for m in members if m['club_id']==u and not m['competition_id'].startswith('BRA-')]
    assert len(cs)<2 or sorted(cs)==['ARG3f','ARG4f'],cs
def registry(c):
    return {'ARG1':'arg_lpf','BRA1':'bra_seriea','lib':'conmebol_lib','sud':'conmebol_sud'}.get(c,'conmebol_'+c.lower().replace('-','_state_'))
catalog={}
for c,n in names.items():
    field=[m for m in members if m['competition_id']==c]
    catalog[registry(c)]=dict(name=n,key=c,edition=field[0]['edition'],rows=counts[c],expected=expected.get(c),
        scope='state' if '-' in c else 'amateur' if c in ('VEN3','COL3') else 'feeder' if c in ('ARG4f','ARG4m','CHI3','URU3','ECU3','PAR3m','PAR3f','PER3') else 'national',
        field_check='partial' if c=='VEN3' else 'conflicting totals' if c=='COL3' else 'count matched',
        sources=sorted(set(s for m in field for s in m['sources'])),groups=groups(c),statuses=groups(c,'status'),
        stadium_rows=sum(bool(x.get('venue')) for x in field))
for x in members+hist+entries:
    x['competition_id']=registry(x['competition_id'])
assert len(catalog)==61 and len({x['club_id'] for x in entries})==91
audit=dict(r6_clubs=len(old),r6_memberships=sum(m['club_id'] in old.values() for m in base['memberships']),
    r6_qualifications=sum(q.get('club_id') in old.values() for q in base['qualifications']),
    clubs=len(clubs),new_ids=len(clubs)-len(old),memberships=len(members),linked_2025=len(hist),historical_only=len(pending),
    archived_access=len(entries),rankings=len(rank),venue_rows=sum(bool(x.get('venue')) for x in members),
    reserve_links=sum('parent_id' in x for x in clubs.values()))
audit['historical_fields']=collections.Counter(x['competition_id'] for x in hist)
audit['venue_clubs']=len({m['club_id'] for m in members if m.get('venue')})
audit['bolivia_feed']=collections.Counter(m['region'] for m in members if m['competition_id']==registry('BOL2'))
data=dict(schema='conmebol-research-v1',archive_only=True,as_of='2026-12-27',sources=sources,clubs=list(clubs.values()),competitions=catalog,
    memberships=members,historical_memberships=hist,qualification_evidence=entries,conmebol_ranking=rank,structure=structure)
assert fixed==ids or (set(fixed.items())<=set(ids.items()) and '--extend-lock' in sys.argv)
assert len(set(ids.values()))==len(ids)==len(clubs)
if ids!=fixed:dump('ids',ids)
dump('archive',data)
dump('manifest',dict(audit=audit,competitions=catalog,historical_only=pending,complete=False,
    limitations=['VEN3 partial, COL3 field discrepancy','Brazilian state and Bolivian feeder rows are evidence of participation only',
    'Ecuador provincial evidence tracked separately','No snapshot cutoff or future licences inferred','No crest rights or observed Elo']))
print("PASS", {k:v for k,v in audit.items() if isinstance(v,int)})
