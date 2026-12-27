"""Compile an offline, non-mutating regional overlay for the pinned global-v1 registry."""
from pathlib import Path
import hashlib, json, re, uuid
from collections import Counter, defaultdict
if not __debug__:
    raise RuntimeError('Assertions required')
P = Path(__file__).resolve().parent
ROOT = P.parents[1]
def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def write(name, value):
    (P/name).write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n', encoding='utf8')

e = read(P/'evidence.json')
profiles = read(P/'profiles.json')
e['sources'].update(profiles['sources'])
e['venues'] += profiles['venues']
db = read(ROOT/'src/engine/club/global/database.json')
base = {(r['association_code'],r['canonical_name']):r for r in db['clubs'] if r['confederation_id']=='CAF'}
assert len(base)==69
codes = set(re.findall(r"mkNation\('[^']+',\s*'[^']+',\s*'([^']+)'", ''.join(p.read_text() for p in (ROOT/'src/data/nations').glob('*.ts'))))
assert set(e['countries'].values())-codes == {'ZAN'}
# Reviewed source spellings, scoped to association. Never use fuzzy matches for ID creation.
labels = {
 'EGY': "Zamalek|Pyramids FC|Al Ahly SC|Ceramica Cleopatra|Al Masry|Smouha|ENPPI|Wadi Degla|ZED FC|El Gouna|National Bank of Egypt|Petrojet|Modern Sport|Tala’ea El Gaish|Al Ittihad Alexandria|Ghazl El Mahalla|Al Mokawloon Al Arab|Haras El Hodoud|Kahrabaa Ismailia|Pharco|Ismaily",
 'MAR': "Maghreb Fès|RS Berkane|Raja Casablanca|AS FAR|Wydad AC|Difaâ El Jadida|Ittihad Tanger|FUS Rabat|Kawkab Marrakech|COD Meknès|Renaissance Zemamra|Hassania Agadir|Union Touarga|Olympique Dcheira|US Yacoub Mansour|Olympique Safi",
 'RSA': "Orlando Pirates|Mamelodi Sundowns|Kaizer Chiefs|AmaZulu|Sekhukhune United|Golden Arrows|Polokwane City|Durban City|Stellenbosch FC|Siwelele FC|Richards Bay FC|TS Galaxy|Chippa United|Marumo Gallants|Magesi FC|Orbit College FC"
}
rename = {(c,n):v for c,s in labels.items() for n,v in zip(
    [x[3] for x in e['tables'] if x[:2]==[c,1]],s.split('|'),strict=True)}
rename.update({('COD',22):'FC Saint-Éloi Lupopo',('NGA',603):'Rivers United',
 ('ANG',465):'Wiliete SC',('ZAM',14):'Power Dynamos',('SDN',459):'Al Hilal SC',
 ('TAN',15):'Young Africans',('ALG',27):'MB Rouissat'})
# Keys reference immutable rows of this evidence snapshot, not future standings.
joins = {
 'EGY':{'Al Ahly':19,'Pyramids':18}, 'MAR':{'MAS Fes':12,'Raja':14,'Olympic Safi':29},
 'RSA':{'Stellenbosch':22}, 'ANG':{'Wiliete':465,'Primeiro de Agosto':466,'Kabuscorp':468},
 'TUN':{'US Monastir':17,'Étoile du Sahel':19,'Sfaxien':15,'Zarzis':18},
 'TAN':{'Simba':16,'Azam':17}, 'COD':{'Aigles du Congo':475,'AS Maniema Union':474,'AS Simba':24,'TP Mazembe':21,'Virunga':1059},
 'SDN':{'Al Hilal':459,'Al Merrikh':458,'Al Ahli Madani':130,'Al Zamala':346,'Hilal Alsahil':460},
 'CIV':{'ASEC Mimosas':14,'San Pédro':15,'San Pedro':15,'AFAD Djékanou':16,'AF Amadou Diallo':16,"Stade d'Abidjan":19,'Korhogo':22},
 'NGA':{'Rangers International':602,'Shooting Stars':604,'Abia Warriors':608,'Kwara United':617,'Remo Stars':619,'El-Kanemi Warriors':620},
 'GHA':{'Medeama':14,'Asante Kotoko':21,'Nations':30},'ZAM':{'ZESCO United':23,'Red Arrows':15},'SEN':{'Diambars':475}
}
other = {('GUI','Horoya'):'Horoya AC',('TOG','ASCK'):'ASC Kara',('SEY','Foresters'):'Foresters Mont Fleuri',('SOM','Mogadishu City Club'):'Mogadishu City'}
clubs, members, entries, venues, review = {}, [], [], [], []
locked = read(P/'ids.json') if (P/'ids.json').exists() else {}
ids, refs, counts = {}, {}, defaultdict(Counter)
by_name = {}
def club(c,name,alias,src):
    k=c+':'+name
    if k not in ids:
        old=base.get((c,name))
        seed=old['seed_id'] if old else locked.get(k,'gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),k)))
        cid=old['club_id'] if old else hashlib.sha256(('footballsim-global-v1:'+seed).encode()).hexdigest()[:20]
        assert cid not in clubs and locked.get(k,seed)==seed
        ids[k]=seed
        by_name[k]=cid
        clubs[cid]=dict(seed_id=seed,association_code=c,canonical_name=name,confederation_id='CAF',
            action='reuse' if old else 'stage' if c=='ZAN' else 'insert',
            club_kind='reserve' if c=='SDN' and ' II ' in name else 'senior',aliases=[],alias_sources={},sources=[])
    cid=by_name[k]
    row=clubs[cid]
    if src not in row['sources']: row['sources'].append(src)
    if alias!=name and alias not in row['aliases']:
        row['aliases'].append(alias)
        row['alias_sources'][alias]=src
    return cid

primary={'EGY','ALG','MAR','TUN','RSA'}
for c,t,g,n,name,outcome,rank,*extra in e['tables']:
    src=extra[0] if extra else c
    key=(c,n)
    bucket=counts[c+str(t)+':'+g]
    bucket['listed']+=1
    reason=None
    if key in {('RSA',300),('RSA',393)}: reason='same name across pools'
    if outcome in ('withdraw','withdrew','expelled','excluded','ambiguous','possible withdrawal'): reason=outcome
    if key==('RSA',339): rename[key]='Ditlou FC'
    if reason:
        review.append(dict(association=c,tier=t,group=g,name=name,reason=reason,source=src,row=n))
        bucket['held']+=1
        continue
    canonical=rename.get(key,name) if src==c else name
    cid=club(c,canonical,name,src)
    if src==c: refs[key]=cid
    if key==('RSA',339): clubs[cid]['sources'].append('dit')
    if (c=='RSA' and g=='NC-B' and rank==1) or (c=='TAN' and t==1 and rank==15):
        rank=None  # duplicated positions in the published table
    if c in labels and t==1: assert clubs[cid]['action']=='reuse'
    comp={'EGY':'egy_premier','MAR':'mar_botola','RSA':'rsa_premiership'}.get(c) if t==1 else None
    edition=('2026' if t==1 else '2026-12 qualifying') if c=='SDN' else '2025/26'
    status='scheduled' if src=='sud' else 'provisional' if (c,t)==('COD',2) or src=='ma' else 'reported'
    bucket[status]+=1
    members.append(dict(club_id=cid,competition_id=comp or f'{c.lower()}_t{t}',edition=edition,
        tier=t,group=g,role='feeder' if t==(3 if c in primary else 2) else 'simulated',
        status=status,table_position=rank,table_note=outcome or None,source=src,row=n))
for c,n,alias,venue,cap in e['venues']:
    cid=refs[c,n]
    assert club(c,clubs[cid]['canonical_name'],alias,'w'+c)==cid and cap>0
    venues.append(dict(club_id=cid,stadium=venue,capacity=cap,edition='2025/26',source='w'+c))
for c,src,n,name,route in e['entrants']:
    canonical=other.get((c,name),name)
    if name in joins.get(c,{}): canonical=clubs[refs[c,joins[c][name]]]['canonical_name']
    if c in {m[0] for m in e['tables']}: assert c+':'+canonical in ids,(c,name)
    cid=club(c,canonical,name,src)
    entries.append(dict(club_id=cid,competition_id='caf_'+src[:2].lower(),
        edition='2026/27' if src.endswith('27') else '2025/26',reported_route=route,source=src,row=n))
assert set(base)=={(v['association_code'],v['canonical_name']) for v in clubs.values() if v['action']=='reuse'}
assert len({(x['club_id'],x['edition']) for x in entries})==237
assert len({x['club_id'] for x in venues})==172
assert len({(x['club_id'],x['group']=='Elite') for x in members})==len(members)
assert len(members)+len(review)==1094
assert Counter(x['source'] for x in entries)=={'CL':62,'CC':58,'cl27':61,'cc27':56}
assert not set(locked)-set(ids)
print(len(clubs),len(members),len(entries),len(review))
# Keep sporting evidence separate from simulation ratings and from access entitlements.
points={}
for key,label,rank,value in read(P/'points.json'):
    c=key[:3]
    if ':' in key:
        cid=next(i for i,r in clubs.items() if r['association_code']==c and
            r['canonical_name']==key[4:].replace('_',' '))
    else:
        cid=refs[c,int(key[3:])]
    assert cid not in points
    points[cid]=dict(published_name=label,rank=rank,points=value,source='rank')
pages=read(P/'club-pages.json')
leads={}
for cid,row in clubs.items():
    for name in [row['canonical_name'],*row['aliases']]:
        if name in pages:
            leads[cid]=pages[name]
            break
leads[refs['RSA',16]]=e['sources']['cr'][0]
leads[refs['RSA',339]]=e['sources']['dit'][0]
for src,ref,alias in [('CIV',547,'Yakro FC'),('TAN',19,'Tabora United'),('SEN',483,'Etoile Lusitana')]:
    club(src,clubs[refs[src,ref]]['canonical_name'],alias,src)
for n,parent in [(22,459),(238,458)]:
    clubs[refs['SDN',n]]['parent_id']=refs['SDN',parent]
print('points',len(points),'venues',len(venues),'crest leads',len(leads))
rules=read(P/'competitions.json')
assert set(rules)=={x[0] for x in e['tables']}
assert all(set(r['sources'])<=e['sources'].keys() for r in rules.values())
assert len(points)==68 and len(leads)==len(set(leads.values()))
assert all(x.startswith('https://') and not re.search(r'\s',x) for x in leads.values())
assert all(r['source'] in e['sources'] and r['club_id'] in clubs for r in members+entries+venues)
assert not {x['club_id'] for x in db['clubs']} & {i for i,v in clubs.items() if v['action']!='reuse'}
assert all(any(x['club_id']==q['club_id'] and x['edition']==q['target_edition'] and
               x['competition_id']=='caf_cl' for x in entries)
           for q in db['qualifications'] if q['target_competition_id']=='caf_cl')
for c,n,alias in [('TAN',563,'Tanesco FC'),('TAN',571,'Kiluvya FC')]:
    club(c,clubs[refs[c,n]]['canonical_name'],alias,c)
seen={}
for cid,r in clubs.items():
    for label in [r['canonical_name'],*r['aliases']]:
        key=(r['association_code'],re.sub(r'[^\w]','',label.casefold()))
        assert key[1] and seen.setdefault(key,cid)==cid,(label,cid)
assert len(clubs)==1185 and len(members)==1082 and len(review)==12
assert sum(x['role']=='feeder' for x in members)>600
assert len({(x['competition_id'],x['group'],x['table_position']) for x in members
            if x['table_position']})==sum(bool(x['table_position']) for x in members)
assert all('�' not in str(x) for x in (members,entries,clubs,venues))
pack=dict(schema='caf-research-1',base='global-v1',accessed='2026-12-27',
          scope='retrospective only; no automatic save inclusion or licensing assumptions',
          sources=e['sources'],associations=e['countries'],clubs=clubs,competitions=rules,
          memberships=members,continental_entries=entries,stadiums=venues,
          caf_ranking_2025=points,crest_discovery_pages=leads)
write('ids.json',ids)
# Write compact records one per line for diff and streaming review.
with (P/'caf.json').open('w',encoding='utf8') as f:
    def dump(x):
        return json.dumps(x,ensure_ascii=False,separators=(',',':'))
    f.write('{\n')
    fields=[]
    for key,value in pack.items():
        if isinstance(value,dict):
            body='{\n'+',\n'.join(dump(k)+':'+dump(v) for k,v in value.items())+'\n}'
        elif isinstance(value,list):
            body='[\n'+',\n'.join(map(dump,value))+'\n]'
        else:
            body=dump(value)
        fields.append(dump(key)+':'+body)
    f.write(',\n'.join(fields)+'\n}\n')
assert read(P/'caf.json')==pack
write('coverage.json',dict(base='7d6f040e7082b99aa8d408fa73085753cd652aa0',
    sha256=hashlib.sha256((P/'caf.json').read_bytes()).hexdigest(),identities=Counter(x['action'] for x in clubs.values()),
    domestic_rows=len(members),continental_rows=Counter(x['source'] for x in entries),
    extra_regional_clubs=len({x['club_id'] for x in entries if clubs[x['club_id']]['association_code'] not in rules}),
    caf_ranking_2025=len(points),stadiums=len(venues),crest_pages=len(leads),
    unresolved={c:r.get('gap',r.get('exceptions')) for c,r in rules.items() if 'gap' in r or 'exceptions' in r},
    pools=counts,held=review,club_counts={c:{
        'unique':len({x['club_id'] for x in members if clubs[x['club_id']]['association_code']==c}),
        'by_tier':Counter(x['tier'] for x in members if clubs[x['club_id']]['association_code']==c)
    } for c in rules}))
