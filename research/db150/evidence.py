"""Read-only research evidence. Locators are zero-based, relative to research/."""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def index(db):
    def read(name):
        return json.loads((ROOT/name).read_text())

    def lines(name):
        for line in (ROOT/name).read_text().splitlines():
            yield json.loads(line)

    db.executescript("""
        CREATE TABLE reference(raw_id TEXT REFERENCES identity, category TEXT, locator TEXT,
            edition TEXT, source TEXT, detail TEXT, PRIMARY KEY(raw_id,category,locator));
        CREATE VIEW club_evidence AS
            SELECT club_id, reference.* FROM reference JOIN identity USING(raw_id);
        CREATE VIEW venue_evidence AS
            SELECT *, coalesce(json_extract(detail,'$.ground'),json_extract(detail,'$.stadium'),
                     json_extract(detail,'$.venue')) ground,
                   coalesce(json_extract(detail,'$.locality'),json_extract(detail,'$.location'),
                     json_extract(detail,'$.city')) locality,json_extract(detail,'$.city') city,
                   json_extract(detail,'$.capacity') capacity,
                   json_extract(detail,'$.latitude') latitude,json_extract(detail,'$.longitude') longitude
            FROM club_evidence WHERE category='venue';
        CREATE VIEW strength_evidence AS
            SELECT *, coalesce(json_extract(detail,'$.system'),json_extract(detail,'$.provider')) provider,
                   coalesce(json_extract(detail,'$.date'),json_extract(detail,'$.as_of'),
                     json_extract(detail,'$.observed'),json_extract(detail,'$.period_end')) observed,
                   coalesce(json_extract(detail,'$.known_by'),json_extract(detail,'$.published')) known_by,
                   'research only' disposition
            FROM club_evidence WHERE category IN ('rating','ranking','results');
        CREATE VIEW rating_review AS
            SELECT start,s.*,
                   CASE WHEN date(observed) IS NULL OR observed<>date(observed) THEN 'imprecise period'
                        WHEN observed>start THEN 'later observation'
                        WHEN date(known_by)>start THEN 'later evidence'
                        WHEN date(known_by) IS NULL THEN 'publication date unverified'
                        ELSE 'review cutoff and permission' END timing
            FROM strength_evidence s CROSS JOIN (SELECT DISTINCT start FROM snapshot)
            WHERE category='rating';
    """)
    keys = dict(db.execute('SELECT * FROM identity'))

    def add(i, category, locator, row, source=None, edition=None):
        assert i in keys, (i,locator)
        if isinstance(source,list):
            source=source[0]
        if isinstance(source,dict):
            source=source['url']
        if category in ('rating','ranking','results'):
            assert source and source.startswith('http'), (locator,source)
        db.execute('INSERT INTO reference VALUES(?,?,?,?,?,?)',
                   (i,category,locator,edition or row.get('edition'),source,
                    json.dumps(row,ensure_ascii=False,sort_keys=True)))

    def records(path, field, category, lookup, id_key='club_id'):
        data=read(path)
        for j,r in enumerate(data[field] if field else data):
            add(r[id_key],category,f'{path}#{field}/{j}',r,lookup(r))

    west=read('west/west.json')
    for j,r in enumerate(west['memberships']):
        date,code=r['group'].split('/')
        source=west['groups'][r['group']]['source']
        loc=f'west/west.json#memberships/{j}'
        for field in ('venueObservation','seasonGround','venueReference'):
            value=r.get(field)
            if value:
                if isinstance(value,list):
                    value=dict(ground=value[0],locality=value[1],basis='reference')
                add(r['id'],'venue',loc+'/'+field,value,value.get('url') or value.get('source') or source,date)
        if r.get('eligibility') or r.get('regionalAssociation') or r.get('federationRegistration'):
            add(r['id'],'access',loc,r,source,date)
    for name,category in [('rating-supplement','rating'),('licence-supplement','licence'),('decisions','licence')]:
        for i,dates in read('west/'+name+'.json').items():
            for start,r in dates.items():
                loc=f'west/{name}.json#{i}/{start}'
                if category=='rating':
                    for provider,obs in r.items():
                        add(i,category,loc+'/'+provider,dict(obs,system=provider),obs['url'],start)
                else:
                    add(i,category,loc,r,r.get('sources') or r.get('url'),start)
    # Competition research is season-scoped. Do not use licences as
    # placement proofs or as permission to promote a future winner.
    opening=read('db150/uefa-draws.json')
    for ident,r in opening['licences'].items():
        assert r['known_by']<opening['start'] and r['source'].startswith('https://')
        assert db.execute('SELECT 1 FROM uncontested WHERE start=? AND competition=? AND club_id=?',
                          (opening['start'],r['competition'],ident)).fetchone()
        add(ident,'licence','db150/uefa-draws.json#licences/'+ident,r,r['source'],'2026/27')

    for i,r in west['clubs'].items():
        if r['family'].get('parent') or r['family'].get('parentByDate'):
            add(i,'affiliation','west/west.json#clubs/'+i+'/family',r['family'])
    divisions={(r['start'],r['code']):r for r in lines('uefa-east/divisions.jsonl')}
    for j,r in enumerate(lines('uefa-east/members.jsonl')):
        link=divisions[r['start'],r['code']]['source']
        loc='uefa-east/members.jsonl#'+str(j)
        if r.get('groundObservation'):
            add(r['id'],'venue',loc,dict(ground=r['groundObservation']),link,r['start'])
        add(r['id'],'access',loc,r,link,r['start'])
        if r.get('family') and r['family'].get('parent'):
            add(r['id'],'affiliation',loc,r['family'],link,r['start'])

    for path,fields in [('afc-east/region.json',{'venues':'venue','rating_observations':'rating','performance':'results'}),
                        ('afc-west/regional.json',{'grounds':'venue','licences':'licence','rating_evidence':'rating'})]:
        urls=read(path)['sources']
        for field,category in fields.items():
            records(path,field,category,lambda r:urls[r['source_id']])
    for j,r in enumerate(read('afc-west/regional.json')['transitions']):
        add(r['club_id'],'access',f'afc-west/regional.json#transitions/{j}',r,urls[r['evidence'][0]])
    east_urls=read('afc-east/region.json')['evidence']['references']
    for name in ('feeder_qualifications','feeder_outcomes'):
        for j,r in enumerate(read('afc-east/region.json')[name]):
            add(r['club_id'],'access',f'afc-east/region.json#{name}/{j}',r,
                east_urls[r['rule'] if 'rule' in r else r['references'][0]])
    records('afc-west/logos/venue-evidence.json','','venue',lambda r:r['source'])
    caf=read('caf/caf.json')
    urls=caf['sources'] | read('caf/profiles.json')['sources']
    records('caf/caf.json','stadiums','venue',lambda r:urls[r['source']])
    records('caf/regional-delta.json','venues','venue',lambda r:r['source'])
    for name,field in [('caf/caf.json','caf_ranking_2025'),('caf/regional-delta.json','caf_ranking_2026'),
                       ('caf/regional-delta.json','isfhs_2026')]:
        for i,r in read(name)[field].items():
            add(i,'ranking',name+'#'+field+'/'+i,dict(r,system=field),urls.get(r['source'],r['source']))

    urls=read('concacaf/sources.json')
    for j,(c,e,g,i,name,k,status,ground,affiliate,*_) in enumerate(lines('concacaf/memberships.jsonl')):
        loc=f'concacaf/memberships.jsonl#{j}'
        if ground:
            add(i,'venue',loc,dict(ground=ground,competition=c),urls[str(k)],e)
        if affiliate or status!='listed':
            add(i,'access',loc,dict(competition=c,status=status,affiliate=affiliate),urls[str(k)],e)
    for j,(i,name,points) in enumerate(lines('concacaf/ratings.jsonl')):
        add(i,'ranking',f'concacaf/ratings.jsonl#{j}',dict(name=name,points=points,
            as_of='2025-12-08',system='Concacaf Club Ranking',references=[65,76]),urls['65'])
    for j,(i,c,e,ground,capacity,place,k) in enumerate(lines('concacaf/grounds.jsonl')):
        add(i,'venue',f'concacaf/grounds.jsonl#{j}',dict(ground=ground,location=place,
            capacity=capacity,competition=c),urls[str(k)],e)
    for j,(i,name,points,date,k) in enumerate(lines('concacaf/ranking-history.jsonl')):
        add(i,'ranking',f'concacaf/ranking-history.jsonl#{j}',dict(name=name,points=points,
            as_of=date),urls[str(k)])
    for j,(i,c,e,g,name,p,w,d,l,gf,ga,points,k) in enumerate(lines('concacaf/performance.jsonl')):
        add(i,'results',f'concacaf/performance.jsonl#{j}',dict(name=name,competition=c,group=g,
            played=p,wins=w,draws=d,losses=l,goals_for=gf,goals_against=ga,points=points),urls[str(k)],e)

    for j,(i,k,group,p,w,d,l,gf,ga) in enumerate(lines('concacaf/tdp-records.jsonl')):
        add(i,'results',f'concacaf/tdp-records.jsonl#{j}',dict(competition='tdp',group=group,
            played=p,wins=w,draws=d,losses=l,goals_for=gf,goals_against=ga),urls[str(k)],
            {9:'2025-26',14:'2026-27'}[k])
    for j,row in enumerate(lines('concacaf/season-tables.jsonl')):
        i,c,e,g,name,p,w,d,l,gf,ga,pts,bonus,sw,sl,k=row
        add(i,'results',f'concacaf/season-tables.jsonl#{j}',dict(competition=c,stage=g,name=name,
            played=p,wins=w,draws=d,losses=l,goals_for=gf,goals_against=ga,points=pts,
            bonus=bonus,shootout_wins=sw,shootout_losses=sl),urls[str(k)],e)
    path='conmebol/archive.json'
    archive=read(path)
    urls=archive['sources'] | read('conmebol/supplement-sources.json')
    for j,r in enumerate(archive['memberships']):
        loc=f'{path}#memberships/{j}'
        source=urls[r['sources'][0]]
        if r.get('venue') or r.get('city'):
            add(r['club_id'],'venue',loc,r,source)
        add(r['club_id'],'access',loc,r,source)
    records(path,'conmebol_ranking','ranking',lambda r:urls[r['source']])
    for field in ('state_venues','venues','rankings'):
        records('conmebol/supplement.json',field,'ranking' if field=='rankings' else 'venue',
                lambda r:urls[r['source']])

    records('conmebol/supplement.json','results_2025','results',lambda r:urls[r['source']])
    urls={r['source_id']:r['url'] for r in read('global-clubs/ofc/delta.json')['sources']}
    with (ROOT/'global-clubs/sources.csv').open() as f:
        urls.update({r['source_id']:r['url'] for r in csv.DictReader(f)})
    urls.update(read('global-clubs/ofc/supplement.json')['sources'])
    for name in ('context','supplement'):
        for field,category in [('grounds','venue'),('ratings','rating')]:
            records('global-clubs/ofc/'+name+'.json',field,category,lambda r:urls[r['source_id']])
    records('global-clubs/ofc/context.json','reserves','affiliation',lambda r:urls[r['source_ids'].split(';')[0]])
    records('global-clubs/ofc/context.json','routes','access',lambda r:urls[r['source_ids'].split(';')[0]])
    # Stable IDs from the frozen baseline. A directory listing is not a dated home assignment.
    profiles = ROOT.parent/'club-data/profiles'
    catalogue = json.loads((profiles/'verified-grounds.json').read_text())['venues']
    for p in sorted((profiles/'records').glob('*.json')):
        for i, r in json.loads(p.read_text()).items():
            assert r['id']==i
            loc='../club-data/profiles/records/'+p.name+'#'+i
            for key in ('city','founded','groundObservation'):
                if not r.get(key):
                    continue
                citation=next((v for v in r.get('identityEvidence',[]) if v['field']==key),
                              r.get('identitySource'))
                field={'groundObservation':'ground'}.get(key,key)
                add(i,'identity' if key=='founded' else 'venue',loc+'/'+key,
                    {field:r[key],'citation':citation,'basis':'profile reference'},citation['url'])
            for field in ('providerGrounds','grounds'):
                for j,record in enumerate(r.get(field,[])):
                    obs=record if field=='providerGrounds' else catalogue[record['venue']]
                    detail=dict(record,ground=obs['name'],location=obs.get('city'),
                                capacity=obs.get('capacity'),coordinateSource=obs.get('coordinateSource'),
                                capacitySource=obs.get('capacitySource'),basis=field)
                    if obs.get('coordinates'):
                        detail['latitude'],detail['longitude']=obs['coordinates']
                    add(i,'venue',f'{loc}/{field}/{j}',detail,obs['source'])
    path='db150/geography/clubProfileObservations.json'
    for j,batch in enumerate(read(path)['batches']):
        for i,row in batch['clubs'].items():
            ground=row.get('ground',{})
            obs=dict(city=row.get('city'),name=row['name'],ground=ground.get('name'),
                     location=ground.get('city'),capacity=ground.get('capacity'),
                     coordinateSource=ground.get('coordinateSource'),competition=batch['competition'],
                     section=batch['section'])
            if ground.get('coordinates'):
                obs['latitude'],obs['longitude']=ground['coordinates']
            if ground or row.get('city'):
                add(i,'venue',f'{path}#batches/{j}/clubs/{i}',obs,batch['source'],batch.get('snapshot'))
    for i,area in read('db150/geography/areaByClub.json').items():
        add(i,'travel_area','db150/geography/areaByClub.json#'+i,dict(area=area,basis='estimate'))
    db.execute('CREATE INDEX by_category ON reference(category,raw_id)')
