"""Compile the CAF follow-up against the frozen 975278e2 integration index."""
from pathlib import Path
import collections,hashlib,json,re,unicodedata,uuid
P=Path(__file__).resolve().parent
def read(f):
    return json.loads((P/f).read_text())
def write(f,v):
    (P/f).write_text(json.dumps(v,ensure_ascii=False,indent=1)+'\n')
def norm(s):
    s=unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()
    return re.sub(r'\b(?:football club|fc)\b|\W','',s)
d=read('followup.json')
p=read('caf.json')
tiers=collections.defaultdict(set)
clubs={i:(v['association_code'],v['canonical_name']) for i,v in p['clubs'].items()}
for r in p['memberships']:
    tiers[r['club_id']].add(str(r['tier']))
for i,c,name,t in read('integration-index.json'):
    assert clubs.setdefault(i,(c,name))[0]==c
    tiers[i].add(str(t))
names={(c,n):i for i,(c,n) in clubs.items()}
lookup={norm(n):i for i,(c,n) in clubs.items() if c=='RSA'}
aliases={'Mpheni Defenders':'Mpheni Home Defenders','Selwana White Vultures':'White Vultures',
'Makotopong Bahumi FC':'Makotoponmg Bahumi','Mokopane Pj Stars FC':'Mokopane PJ Stars United',
'Gosebo United FC':'Gosebe United','Ramatlaohle Mogalakwena United FC':'Ramatlahohle Mohalakwena United',
'Msinga United FC':'Masinga United','Durban Knights FC':'KwaMashu Durban Knights',
'Barcelona FC':'Barceloma','Kgositlile FC':'Kgositile FC','Witbank City Lads FC':'Whitbank City Lads',
'Saints FC':'Kimberley Saints','Bizana Pondo City FC':'Buzana Pondo City','Central University of FS':'Central University of Free State',
'Camdeboo Football Academy Development':'Camdeboo Football Academy','Mangaung Unite':'Mangaung United'}
new={}
links={}
held=[]
for pool in d['pools']:
    for n in pool['clubs']:
        # Preserve both homonyms under distinct labels in the 1.5.0 name crosswalk.
        scoped={('KZN-B','Ditlou FC'):'Ditlou FC (KwaZulu-Natal)',
                ('FS-B','FC Spartans'):'FC Spartans (Bloemfontein)'}.get((pool['g'],n))
        if scoped:
            pool['clubs'][pool['clubs'].index(n)]=scoped
            n=scoped
        i=lookup.get(norm(aliases.get(n,n)))
        if not i:
            key='RSA:'+n
            seed='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),key))
            i=hashlib.sha256(('footballsim-global-v1:'+seed).encode()).hexdigest()[:20]
            assert i not in clubs
            new[i]=dict(seed_id=seed,canonical_name=n,association_code='RSA',source=pool['url'])
            clubs[i]=('RSA',n)
        assert i not in links.values() and 'RSA|'+n not in links
        links['RSA|'+n]=i
        tiers[i].add('3')
d['pools'].append(dict(c='rsa_t3',t=3,g='KZN-B',edition='2025/26',starts='JAN',
    role='feeder',clubs=['Ditlou FC (KwaZulu-Natal)'],
    url='https://isolezwe.co.za/ezemidlalo/ezinye-ezemidlalo/2025-10-15-umpangase-udalula-izinhloso-zomsinga-ngesicoco-seligi-yemotsepe/',
    note='KZN team confirmed independently of Limpopo side; supersedes RSA row 300 hold'))
held.append(dict(group='NW-A',edition='2025/26',label='Lerumo Lions',
    reason='Disputed Mantserre Young Lions status transfer. Do not duplicate the senior club.',
    source='https://www.sabcsport.com/soccer/news/young-lions-stranded-as-safa-north-west-continues-to-fixture-former-club-lerumo-lions'))
venues=[]
for c,rows,src in [('ALG',d['stadiums'],d['stadiumSource']),('MAR',d['ma2'],d['maSource'])]:
    ids=[x['club_id'] for x in p['memberships'] if x['competition_id']==c.lower()+'_t2']
    bylabel={norm(clubs[i][1]):i for i in ids}
    for j,r in enumerate(rows):
        if c=='MAR':
            i=ids[[5,10,4,6,13,1,9,16,15,12,7,3,14,11,8,2][j]-1]
        else:
            i=bylabel[norm({'JS Djidjel':'JS Djijel','JS El Biar':'JSM El Biar','JS Tixeraïne':'IRB Tixeraine'}.get(r[0],r[0]))]
        venues.append(dict(club_id=i,listed_as=r[0],stadium=r[-2],capacity=int(r[-1].replace(',','')),edition='2025/26',source=src))
points={}
for c,n,rank,v in [('RSA','Mamelodi Sundowns',1,73),('EGY','Al Ahly SC',2,66),('TUN','Espérance de Tunis',3,58),
 ('MAR','RS Berkane',4,57),('ALG','USM Alger',5,52),('EGY','Zamalek',6,49),('EGY','Pyramids FC',7,48),
 ('MAR','AS FAR',8,41),('SDN','Al Hilal SC',9,39),('ALG','CR Belouizdad',10,38),('RSA','Orlando Pirates',19,20),
 ('RSA','Stellenbosch FC',24,14.5),('RSA','Marumo Gallants',37,6),('RSA','Kaizer Chiefs',38,5)]:
    points[names[c,n]]=dict(rank=rank,points=v,source=d['rankSource'])
delta=dict(integration='975278e2',new_clubs=new,additions=d['pools'],addition_ids=links,
    reviewed_spellings=aliases,held=held,venues=venues,caf_ranking_2026=points)
independent={}
for rank,(name,score) in enumerate(d['independent'],1):
    i,=[i for i in p['clubs'] if clubs[i][1]==name]
    independent[i]=dict(rank=rank,points=score,period_end='2026-10-31',source=d['independentSource'])
delta['homonyms']={
 'Ditlou FC (KwaZulu-Natal)':['https://inqaku.com/club/view?clubid=31631','https://ditloufc.com/'],
 'FC Spartans (Bloemfontein)':['https://www.localgymsandfitness.com/ZA/Bloemfontein/103646712060957/FC-Spartans',
 'https://www.citizen.co.za/sedibeng-ster/sport/sport-sport/2026/11/06/cosmos-and-spartans-set-for-a-saturday-showdown/']}
delta['isfhs_2026']=independent
assert len(set(links.values()))==170 and len(new)==39 and len(held)==1
assert len({r['club_id'] for r in venues})==48 and all(r['capacity']>0 for r in venues)
assert not {r['club_id'] for r in venues}&{r['club_id'] for r in p['stadiums']}
assert len(points)==14 and len(independent)==20
write('regional-delta.json',delta)

base=P.parents[1]
legacy={f.stem:f for f in (base/'club-data/c0-18/crests').iterdir() if f.is_file()}
competition_files=read('../../src/data/competitionLogos.json')
sources=read('competition-pages.json')
integrated=read('integration-assets.json')
assets={}
hashes=set()
for record in d['logos']:
    i=record['club_id']
    file=P/record['file']
    assert i in clubs and i==file.stem and i not in assets and i not in legacy
    assert norm(record['name'])==norm(clubs[i][1])
    data=file.read_bytes()
    assert data.startswith(b'\x89PNG\r\n\x1a\n') or (data.startswith(b'\xff\xd8') and data.endswith(b'\xff\xd9'))
    digest=hashlib.sha256(data).hexdigest()
    assert digest==record['sha256'] and digest not in hashes
    hashes.add(digest)
    assets[i]=record
assert {x['file'] for x in assets.values()}=={str(x.relative_to(P)) for x in (P/'logos').iterdir()}
parents={i:r['parent_id'] for i,r in p['clubs'].items() if 'parent_id' in r}
parents[names['RSA','Orlando Pirates B']]=names['RSA','Orlando Pirates']
audit={}
counts=collections.defaultdict(collections.Counter)
for i,(c,name) in sorted(clubs.items()):
    parent=parents.get(i)
    if parent:
        assert clubs[parent][0]==c and parent not in parents
    status=('existing' if i in legacy or i in integrated else 'staged' if i in assets else
            'inherit' if parent in assets or parent in legacy or parent in integrated else 'parent_missing' if parent else 'missing')
    buckets=sorted(tiers[i] or ['continental'])
    audit[i]=[c,name,buckets,status,parent,p['crest_discovery_pages'].get(i)]
    for t in buckets:
        counts[c+':'+t][status]+=1
competitions={}
def register(key,c,n,t,source):
    assert key not in competitions
    status='existing' if key in competition_files or key in integrated else 'missing'
    if key in integrated and integrated[key]['type']=='organizer':
        status='organizer_only'
    competitions[key]=[c,n,t,status,source]
    counts[c+':'+t][status]+=1
for c,r in p['competitions'].items():
    for tier,n in enumerate(r['levels'],1):
        ids={m['competition_id'] for m in p['memberships'] if m['tier']==tier and clubs[m['club_id']][0]==c}
        key=ids.pop() if ids else c.lower()+'_t'+str(tier)
        assert not ids
        register(key,c,n,'league',sources.get(c+'|'+n,p['sources'][c][0]))
    cups=list(r['cups'])
    if c+'|Super Cup' in sources and 'Super Cup' not in cups:
        cups.append('Super Cup')
    if c=='CIV': cups.append('Super Coupe Félix Houphouët-Boigny')
    for n in cups:
        kind='supercup' if any(w in n for w in ['Super','Shield']) else 'cup'
        key=c.lower()+'_'+('supercup' if kind=='supercup' else 'cup' if n==cups[0] else re.sub(r'\W+','_',n.lower()))
        register(key,c,n,kind,sources.get(c+'|'+n))
for key,n in [('caf_cl','CAF Champions League'),('caf_cc','CAF Confederation Cup'),
              ('caf_supercup','CAF Super Cup'),('caf_afl','African Football League')]:
    register(key,'CAF',n,'continental_competition','https://www.cafonline.com/terms-of-service')
write('logo-manifest.json',dict(accessed='2026-12-27',assets=assets,integration_refs='integration-assets.json',alternate_sources=d['alternate_sources'],
    permissions={'CC-BY-SA-4.0':'https://creativecommons.org/licenses/by-sa/4.0/',
                 'CC0-1.0':'https://creativecommons.org/publicdomain/zero/1.0/',
                 'PD-textlogo':'Commons simple-logo claim; jurisdiction dependent'},
    usage='Downloaded previews as served, potentially rasterized or recompressed. Retain credits and source links. Share adaptations under the applicable licence. Trademark and uploader authority review pending. Private staging only.',
    club_columns=['association','name','tiers','status','parent_id','discovery_page'],clubs=audit,
    competition_columns=['association','name','kind','status','discovery_or_rights_page'],competitions=competitions,
    gaps_by_association_and_tier=counts))
print('Audit',len(audit),len(competitions),collections.Counter(x[3] for x in audit.values()))
