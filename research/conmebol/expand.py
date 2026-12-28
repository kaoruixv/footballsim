"""Offline 1.5.0 additions. Keep parallel state cups outside the league tables."""
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import uuid
import unicodedata
from collections import Counter, defaultdict

if not __debug__:
    sys.exit('Assertions must be enabled')
os.chdir(Path(__file__).resolve().parent)

def read(name):
    return json.loads(Path(name+'.json').read_text(encoding='utf-8'))

def table(name):
    return list(csv.DictReader(Path(name+'.tsv').open(encoding='utf-8'), delimiter='\t'))

def emit(name, data):
    out = json.dumps(data, ensure_ascii=False, indent=2)+'\n'
    target = Path(name+'.json')
    if '--check' in sys.argv:
        assert target.read_bytes() == out.encode(), name
    else:
        target.write_text(out, encoding='utf-8')

def sha(data):
    return hashlib.sha256(data).hexdigest()

a = read('archive')
sources = read('supplement-sources')
clubs = {x['club_id']: x for x in a['clubs']}
baseline = set(clubs)
br, names = {}, {}
for m in a['memberships']:
    u = m['club_id']
    code = clubs[u]['association_code']
    if m.get('state'):
        br[m['state'], m['source_name']] = u
    if code in ('ECU','BOL'):
        names[code, m['source_name']] = u
for u,c in clubs.items():
    if c.get('historical_only'):
        names[c['association_code'],c['canonical_name']] = u
        if c['association_code']=='BRA':
            br[c['canonical_name'][-3:-1], c['canonical_name'][:-5]] = u

# Same spelling in a different federation never suffices.
br_alias = {
    'RJ':{'Portuguesa':'Portuguesa-RJ','Sampaio Corrêa':'Sampaio Corrêa-RJ',
          'Bangu':'Bangu Atlético Clube','Boavista':'Boavista Sport Club'},
    'GO':{'Agro':'ABECAT','Atlético':'Atlético Goianiense'},
    'MG':{'Betim Futebol':'Betim','Atlético':'Atlético Mineiro','América':'América Mineiro'},
    'BA':{'Atlético':'Atlético de Alagoinhas','Barcelona':'Barcelona de Ilhéus'},
    'RN':{'América':'América de Natal','Potiguar':'Potiguar Mossoró'},
    'SP':{'São Bernardo FC':'São Bernardo','Botafogo':'Botafogo-SP'},
    'PE':{'Decisão Goiana':'Decisão'},'RO':{'Gazin Porto Velho':'Porto Velho'},
    'MT':{'Operário VG':'CEOV','Operário':'CEOV','União':'União Rondonópolis'},
    'AL':{'Cruzeiro':'Cruzeiro de Arapiraca','Murici':'Murici SC'},
    'PR':{'Operário':'Operário Ferroviário','Athletico':'Athletico Paranaense','Sãojoseense':'São Joseense'},
    'PB':{'Botafogo':'Botafogo-PB'},'ES':{'Rio Branco VN':'Rio Branco-VN'},
    'RS':{'Brasil':'Brasil de Pelotas'},'CE':{'Atlético':'Atlético Cearense'},'TO':{'União':'União Atlético'}}
def brazil(s,n):
    n = n.removesuffix('-'+s)
    return br.get((s,br_alias.get(s,{}).get(n,n))) or br.get((s,n+'-'+s))

ecu_alias = {'CD Alianza':'C.D. Alianza','Sagrado Corazón':'Sagrado Corazón FC',
             'FC Insutec':'Insutec FC','CD Patria':'Club Patria','Rio Aguarico FC':'Río Aguarico FC',
             'Montufar FC':'Señor Montúfar','Sociedad Deportivo Quito':'Deportivo Quito','Club Real Puerto Quito':'Real Puerto Quito',
             'Club Deportivo Espoli':'C.D. Espoli','Astillero Fútbol Club':'Astillero FC',
             'Milagro Fútbol Club':'Milagro FC','Búhos ULVR Fútbol Club':'Búhos ULVR FC',
             'Club Sport Patria':'C.S. Patria','Pelileo Sporting Club':'Pelileo SC',
             'Santa Fe Sporting Club':'Santa Fe SC','Grecia':'C.D. Grecia','La Castellana':'La Castellana FC',
             'CD La Unión':'C.D. La Unión','11 de Mayo':'11 de Mayo FC','Aviced':'Aviced FC'}
state_cups = dict(SP='Copa Paulista',RJ='Copa Rio',SC='Copa Santa Catarina',SE='Copa Lotese',
                  RS='Copa FGF',ES='Copa Espírito Santo',AL='Copa Alagoas')
feeds, crosswalk, locks = [], [], {}
pinned = read('extra-ids') if Path('extra-ids.json').exists() else {}
for row in table('feeder-evidence'):
    field,n,g = row['field'],row['name'],row['group']
    code = field[:3]
    region = g if code=='BOL' else field[4:]
    integration = row['integration_id']
    assert row['source'] in sources
    if code=='BRA':
        uid = brazil(region,n)
        comp = 'conmebol_bra_cup_'+region.lower()
    elif code=='ECU':
        uid = names.get((code,ecu_alias.get(n,n)))
        comp = 'conmebol_ecu3_'+unicodedata.normalize('NFD',region).encode('ascii','ignore').decode().lower().replace(' ','_')
    else:
        uid = names.get((code,n))
        comp = 'conmebol_bol3'
    if not uid:
        key = f'{code}:{n} ({region})'
        seed = uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'), key)
        uid = integration or pinned.get(key) or sha(('footballsim-global-v1:gc_'+str(seed)).encode())[:20]
        assert uid not in clubs and re.fullmatch('[a-f0-9]{20}',uid)
        locks[key] = uid
        clubs[uid] = dict(club_id=uid, canonical_name=n, association_code=code, region=region,
                          confederation_id='CONMEBOL', strength_rating=None,
                          club_kind='youth' if n.endswith(' Juvenil') else 'senior')
        if code=='BRA':
            br[region,n]=uid
    if code=='BOL' and region=='Tarija':
        row['source']='tar26'
    if code=='BOL' and region=='Cochabamba' and n in ('Jorge Wilstermann','Tiquipaya F. C.','Olympic'):
        row['source']='afc37' if n=='Olympic' else 'afc26'
    if integration:
        crosswalk.append(dict(raw_id=integration, regional_id=uid, label=row['integration_name'],
                              status='shared' if integration==uid else 'review_before_link'))
    feeds.append(dict(club_id=uid, competition_id=comp, edition='2026', region=region, group=g,
                      source_name=n, source=row['source'], city=row['city'] or None,
                      venue=row['ground'] or None, evidence='integration_only' if row['source'].startswith('db150_') else 'reported',
                      eligibility='unverified'))
assert len(feeds)==len({(x['competition_id'],x['club_id']) for x in feeds})==394
assert len(crosswalk)==58
assert locks==pinned or ('--extend-lock' in sys.argv and pinned.items()<=locks.items())
emit('extra-ids',locks)
venues, ratings, unmatched = [], [], []
for x in table('serie-d-venues'):
    u = brazil(x['state'],x['name'])
    assert u and x['ground'] and int(x['capacity'])>0,x
    venues.append(dict(club_id=u, venue=x['ground'], capacity=int(x['capacity']), city=x['city'],
                       state=x['state'], source_name=x['name'], source='brs', edition='2026'))
assert len(venues)==96
assert {x['club_id'] for x in venues}=={m['club_id'] for m in a['memberships'] if m['competition_id']=='conmebol_bra4'}
for i,x in enumerate(sorted(table('cbf-ranking'),key=lambda t:int(t['rank'])),1):
    uid=brazil(x['state'],x['name'])
    if not uid:
        unmatched.append(x)
        continue
    ratings.append(dict(club_id=uid, position=int(x['rank']), points=int(x['points']), source_name=x['name'],
                        state=x['state'], system='CBF RNC 2026', as_of='2025-12-23', source='rnc'))
assert len(ratings)==len({x['club_id'] for x in ratings})
assert len(ratings)+len(unmatched)==235
# Keep match venues and state competition venues distinct from primary grounds.
state_venues=[]
state_lookup={(x['state'],x['source_name']):x['club_id'] for x in a['memberships']
              if x['competition_id'].startswith('conmebol_bra_state_')}
for x in table('state-venues'):
    u=state_lookup[x['state'],x['name']]
    assert 0<int(x['capacity'])<=120000 and x['venue'] and 'state'+x['state'] in sources
    state_venues.append(dict(club_id=u,competition_id='conmebol_bra_state_'+x['state'].lower(),
                             edition='2026',venue=x['venue'],capacity=int(x['capacity']),source='state'+x['state']))
assert len(state_venues)==len({v['club_id'] for v in state_venues})==137

def form(x):
    line={k:int(x[k]) for k in ('played','wins','draws','losses','gf','ga','points')}
    assert line['played']==line['wins']+line['draws']+line['losses']
    assert min(line.values())>=0
    line['points_difference']=line['points']-3*line['wins']-line['draws']
    return line

# Fifth-tier visitors played a two-leg tie only, outside regular membership.
playoff_only=dict(source='rssarg',competition_id='conmebol_arg4m',edition='2025',
                  source_name='Club Deportivo Metalúrgico Asociación Civil',played=2,wins=1,
                  draws=0,losses=1,gf=2,ga=4,points=3,stage='reclassification only')
historical={(x['competition_id'],x['source_name']):x['club_id'] for x in a['historical_memberships']}
arg=[]
for x in table('arg-results'):
    comp='conmebol_'+x['comp'].lower()
    u=x['club_id'] or historical[comp,x['source_name']]
    assert any(h['club_id']==u and h['competition_id']==comp for h in a['historical_memberships'])
    arg.append(dict(club_id=u,competition_id=comp,edition='2025',source='rssarg',
                    source_name=x['source_name'],position=int(x['position']),**form(x)))
assert len(arg)==len({x['club_id'] for x in arg})==122
assert sum(x['points_difference']!=0 for x in arg)==1
prov={(x['region'],x['source_name']):x for x in feeds if x['competition_id'].startswith('conmebol_ecu3_')}
for comp in {x['competition_id'] for x in arg}:
    group=[x for x in arg+[playoff_only] if x['competition_id']==comp]
    assert sum(r['wins']-r['losses'] for r in group)==sum(r['gf']-r['ga'] for r in group)==0
local=[]
events=[]
for x in table('ecu-results'):
    e=prov[x['province'],x['name']]
    assert x['group']==e['group'] and int(x['gf'])-int(x['ga'])==int(x['gd'])
    local.append(dict(club_id=e['club_id'],competition_id=e['competition_id'],group=e['group'],
                      edition='2026',source=e['source'],**form(x)))
    if x['venue']:
        assert x['event'].startswith('https://graderiolocal.com/event/') and x['date'].endswith('2026')
        events.append(dict(club_id=e['club_id'],venue=x['venue'],source_url=x['event'],date_label=x['date']))
assert len(local)==len({x['club_id'] for x in local})==92
for row in local:
    group=[x for x in local if (x['competition_id'],x['group'])==(row['competition_id'],row['group'])]
    row['unbalanced_group']=any(sum(x[k]-x[v] for x in group) for k,v in [('wins','losses'),('gf','ga')])
for x in table('ecu-match-venues'):
    e=prov[x['province'],x['name']]
    assert x['event'].startswith('https://graderiolocal.com/event/') and x['date'].endswith('2026')
    events.append(dict(club_id=e['club_id'],venue=x['venue'],source_url=x['event'],date_label=x['date']))
assert len(events)==len({v['club_id'] for v in events})==107

# Keep all group totals in review. Source also lists a city without a group.
field_by_id={x['club_id']:x for x in a['memberships'] if x['competition_id']=='conmebol_col3'}
col=[]
for x in table('col-results'):
    member=field_by_id[x['club_id']]
    assert member['source_name']==x['name'] and member['group'].endswith(' Grupo '+x['group'])
    col.append(dict(club_id=x['club_id'],group=int(x['group']),status=member['status'],
                    source_name=x['city_entry'],department=x['region'],city=x['city'],link=x['link'],**form(x)))
assert len(field_by_id)==len(col)==len({x['club_id'] for x in col})==221
mismatches={}
for i in range(1,28):
    group=[r for r in col if r['group']==i]
    assert group
    delta=[sum(r[k]-r[v] for r in group) for k,v in [('wins','losses'),('gf','ga')]]
    if any(delta):
        mismatches[str(i)]=dict(wins_minus_losses=delta[0],gf_minus_ga=delta[1])
assert set(mismatches)=={'2','3','4','14','20','24'}
colombia=dict(competition_id='conmebol_col3',edition='2026',source_url=a['sources']['COL3'],
              reported_participants=219,directory_rows=222,group_entries=col,
              directory_only=[dict(name='Real Barrancabermeja',department='Santander',city='Barrancabermeja')],
              group_discrepancies=mismatches)


extra=[c for u,c in clubs.items() if u not in baseline]
held = {x['club_id'] for x in feeds if x['evidence']=='integration_only'}
for c in extra:
    if c['club_id'] in held:
        c['identity_review_required'] = True
emit('supplement',dict(archive_only=True, sources=sources, clubs=extra, feeder_evidence=feeds,
                       identity_holds=sorted(held),
                       state_venues=state_venues,match_venues=events,
                       colombia_review_only=colombia,results_2025=arg,playoff_only=[playoff_only],provincial_tables_review_only=local,
                       field_counts=Counter(x['competition_id'] for x in feeds),
                       region_counts=Counter(x['region'] for x in feeds),
                       integration_review=crosswalk, venues=venues, rankings=ratings,
                       unmatched_ranking=unmatched))
print(len(clubs),'identities,',len(extra),'additional,',len(ratings),'RNC,',len(venues),'venues')

# Catalogue entries identify artwork targets only. No rule or edition activation.
import struct
import zlib
import io

catalog = {}
tiers = defaultdict(set)
def register(uid, code, level, name, urls):
    assert uid not in catalog
    catalog[uid] = dict(association=code, level=level, name=name, references=urls)

for uid,c in a['competitions'].items():
    key=c['key']
    level='state' if '-' in key else 'T'+key[3:]
    register(uid,key[:3],level,c['name'],[a['sources'][k] for k in c['sources']])
for m in a['memberships']:
    tiers[m['club_id']].add(catalog[m['competition_id']]['level'])
for uid in sorted({x['competition_id'] for x in feeds}):
    field=[x for x in feeds if x['competition_id']==uid]
    region=field[0]['region']
    code=clubs[field[0]['club_id']]['association_code']
    name={'BRA':state_cups.get(region),'BOL':'Departmental Primera A pools','ECU':'Segunda Categoría de '+region}[code]
    level={'BRA':'state cup','ECU':'T3 provincial','BOL':'T3 departmental'}[code]
    register(uid,code,level,name,sorted({sources[x['source']] for x in field}))
    for x in field:
        assert clubs[x['club_id']]['association_code']==code
        tiers[x['club_id']].add(level)

leads=read('competition-leads')
supers=dict(ARG='Supercopa Argentina',BRA='Supercopa Rei',CHI='Supercopa de Chile',
            COL='Superliga de Colombia',ECU='Supercopa Ecuador',PAR='Supercopa Paraguay',
            PER='Supercopa Peruana',URU='Supercopa Uruguaya',BOL='Supercopa (2027 proposal)')
for c in a['structure']:
    code=c['code']
    prefix='conmebol_'+code.lower()
    key='cPER2' if code=='PER' else 'c'+code
    register(prefix+'_cup',code,'cup',c['cup'].split(' (')[0],[a['sources'][key]] if key in a['sources'] else [])
    if code in supers:
        register(prefix+'_supercup',code,'supercup research',supers[code],[leads[code]] if code in leads else [])
register('conmebol_per_copa_peru','PER','cup pathway','Copa Perú',[a['sources']['cPER']])
for key,name in [('lib','Libertadores'),('sud','Sudamericana'),('recopa','Recopa Sudamericana')]:
    register('conmebol_'+key,'CONMEBOL','continental',name,[a['sources'][key]] if key in a['sources'] else [])

def dimensions(data):
    assert data[:8]==b'\x89PNG\r\n\x1a\n'
    pos=8
    compressed=bytearray()
    while pos<len(data):
        n,tag=struct.unpack_from('>I4s',data,pos)
        body=data[pos+8:pos+8+n]
        assert zlib.crc32(tag+body)==struct.unpack_from('>I',data,pos+8+n)[0]
        pos+=n+12
        if tag==b'IHDR':
            w,h=struct.unpack_from('>II',body)
            assert 16<=min(w,h)<=max(w,h)<=4096 and body[8:]==bytes([8,6,0,0,0])
        if tag==b'IDAT':
            compressed.extend(body)
        if tag==b'IEND':
            break
    assert pos==len(data) and tag==b'IEND'
    raw=zlib.decompress(compressed)
    assert len(raw)==(4*w+1)*h and max(raw[::4*w+1])<=4
    return [w,h]

root=Path('../..')
existing={p.stem for p in (root/'club-data/c0-18/crests').iterdir() if p.suffix.lower() in ('.svg','.png','.webp','.jpg','.jpeg')}
league=json.loads((root/'src/data/competitionLogos.json').read_text())
assert existing and league and existing.isdisjoint(clubs) and set(league).isdisjoint(catalog)
assets={}
historical_art={}
reject=[]
paths=set()
for item in read('logo-sources'):
    uid=item['id']
    assert uid in clubs or uid in catalog,uid
    assert item['page'].startswith('https://commons.wikimedia.org/wiki/File:')
    assert item['download'].startswith(('https://thumb.wikimedia.org/','https://upload.wikimedia.org/'))
    if 'rejected' in item:
        reject.append(item)
        continue
    path='logos/'+item['sha256']+'.png'
    data=Path(path).read_bytes()
    assert sha(data)==item['sha256'] and path not in paths
    assert item['black_pct']<100 and item['transparent_pct']<100
    paths.add(path)
    target=historical_art if item['variant']=='historical sponsor' else assets
    assert uid not in target
    target[uid]=dict(**item,file=path,pixels=dimensions(data),rights='commons_simple',retrieved='2026-12-27')
assert paths=={str(p) for p in Path('logos').glob('*.png')}
integration=read('integration-refs')
references=integration['references']
for uid,ref in references.items():
    assert uid==ref['id'] and uid not in assets and ref['url'] and ref['rights']
    assert re.fullmatch('[0-9a-f]{64}',ref['sha256'])
    if uid in clubs:
        assert clubs[uid]['association_code']==ref['association']
        if ref['method']=='parent':
            assert ref['owner']==clubs[uid]['parent_id']
            assert references[ref['owner']]['sha256']==ref['sha256']
        else:
            assert ref['owner']==uid and ref['label']==clubs[uid]['canonical_name'],uid
    else:
        assert uid in catalog and ref['method']=='league'
gap=defaultdict(Counter)
def audit(uid,kind,code,level,parent=None):
    if uid in assets:
        status='direct' if assets[uid]['variant']=='candidate' else 'older'
    elif uid in references:
        status='linked_parent' if references[uid]['method']=='parent' else 'linked'
    elif parent in assets:
        status='parent'
    else:
        status='missing'
    gap[code,kind,level][status]+=1
    asset_id=uid if uid in assets else None
    if uid in references:
        asset_id=references[uid].get('owner',uid)
    elif status=='parent':
        asset_id=parent
    return dict(status=status,asset_id=asset_id)

index={}
for uid,c in clubs.items():
    parent=c.get('parent_id') if c['canonical_name'].endswith((' II',' "B"')) else None
    if parent:
        assert clubs[parent]['association_code']==c['association_code']
    levels=sorted(tiers[uid]) or ['history only']
    code=c['association_code']
    index[uid]=dict(name=c['canonical_name'],association=code,levels=levels,
                    **audit(uid,'club',code,levels[0],parent))
for uid,c in catalog.items():
    c.update(audit(uid,'competition',c['association'],c['level']))
out=io.StringIO()
writer=csv.writer(out,lineterminator='\n')
writer.writerow(['association','kind','primary_level','entities','direct','parent','linked','linked_parent','older_only','missing','unresolved'])
for k,v in sorted(gap.items()):
    writer.writerow([*k,sum(v.values()),v['direct'],v['parent'],v['linked'],v['linked_parent'],v['older'],v['missing'],v['missing']+v['older']])
target=Path('logo-gaps.csv')
if '--check' in sys.argv:
    assert target.read_bytes()==out.getvalue().encode()
else:
    target.write_bytes(out.getvalue().encode())
counts=dict(clubs=len(clubs),memberships=len(a['memberships']),supplement_rows=len(feeds),
            integration_only=sum(x['evidence']=='integration_only' for x in feeds),
            venue_clubs=len({x['club_id'] for x in a['memberships']+feeds+venues+state_venues if x.get('venue')}),
            including_match_venues=len({x['club_id'] for x in a['memberships']+feeds+venues+state_venues+events if x.get('venue')}),
            ranking_or_results=len({x['club_id'] for x in a['conmebol_ranking']+ratings+arg}),
            ranked_clubs=len({x['club_id'] for x in a['conmebol_ranking']+ratings}),
            existing_crest_ids=len(existing),existing_competition_keys=len(league),
            files=len(paths),bytes=sum(Path(p).stat().st_size for p in paths),
            club_logos=Counter(c['status'] for c in index.values()),
            competition_logos=Counter(c['status'] for c in catalog.values()))
emit('logo-manifest',dict(archive_only=True,complete=False,counts=counts,
     rights=dict(commons_simple='Commons simple geometry/text public domain assessment. Preview PNG via web retrieval. Check jurisdiction, trademark, sponsorship, edition and display quality before redistribution. No publication clearance.'),
     assets=assets,historical_variants=historical_art,integration=integration,rejected=reject,clubs=index,competitions=catalog))
print(counts)
