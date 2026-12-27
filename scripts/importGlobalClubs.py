"""Import the immutable R6 research seed; do not re-mint IDs on rename."""
import csv, hashlib, json, pathlib, re, uuid, runpy
ROOT=pathlib.Path(__file__).resolve().parents[1]
SEED=ROOT/'research/global-clubs'
OUT=ROOT/'src/engine/club/global/database.json'
def rows(name):
    return list(csv.DictReader((SEED/(name+'.csv')).open(encoding='utf-8')))
def write(path,value):
    path.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
existing={}
for p in sorted((ROOT/'club-data/c0-18').glob('20*/core/*.json')):
    existing.update(json.loads(p.read_text())['clubs'])
for p in sorted((ROOT/'club-data/c0-18').glob('20*/reserve.json')):
    existing.update((c['id'],c) for c in json.loads(p.read_text())['clubs'])
nations=''.join(p.read_text() for p in (ROOT/'src/data/nations').glob('*.ts'))
codes=set(re.findall(r"mkNation\('[^']+',\s*'[^']+',\s*'([^']+)'",nations))
clubs=rows('clubs')
associations=rows('associations')
batches=runpy.run_path(str(SEED/'expansion.py'))['BATCHES']
extra=[]
for sid,publisher,url,date,competition,edition,stage,conf,entries in batches:
    for row in entries:
        code,name,*rest=row
        c=next((c for c in clubs if c['association_code']==code and c['canonical_name']==name),None)
        if c is None:
            affiliation='AFC' if code=='AUS' else conf
            c=dict(club_id='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),code+':'+name)),
                canonical_name=name,association_code=code,confederation_id=affiliation,club_kind='senior',identity_status='candidate_crosswalk_required',
                evidence_ids=sid,strength_rating='',rating_system='',rating_as_of='',rating_source_id='',rating_status='not_sourced')
            clubs.append(c)
            if not any(a['association_code']==code for a in associations):
                associations.append(dict(association_code=code,confederation_id=affiliation,registry_id='',crosswalk_status='requires_repository_audit'))
        group=rest[0] if rest else ''
        route=rest[1] if len(rest)>1 else 'confirmed competition entry'
        entry_stage=rest[2] if len(rest)>2 else stage
        extra.append(dict(qualification_id='r6_'+sid+'_'+c['club_id'],club_id=c['club_id'],target_competition_id=competition,target_edition=edition,
            qualification_route=route,upstream_competition_edition='',entry_stage=entry_stage,group=group,status='confirmed',known_by=date,
            cutoff_basis='dated_or_retrospective_event',source_ids=sid))

mapping_path=SEED/'id-crosswalk.json'
mapping=json.loads(mapping_path.read_text()) if mapping_path.exists() else {}
for c in clubs:
    key=c['club_id']; code=c['association_code']
    assert code in codes
    matches=[v for v in existing.values() if v['association']==code and v['name'].casefold()==c['canonical_name'].casefold()]
    assert len(matches)<=1
    if key not in mapping:
        mapping[key]=matches[0]['id'] if matches else hashlib.sha256(('footballsim-global-v1:'+key).encode()).hexdigest()[:20]
    if mapping[key] in existing:
        assert matches and matches[0]['id']==mapping[key], (c,mapping[key])
assert len(set(mapping.values()))==len(mapping)==len(clubs)
assert all(re.fullmatch('[a-f0-9]{20}',v) for v in mapping.values())
write(mapping_path,mapping)
sources=rows('sources')
def source(key,publisher,url,at):
    sources.append(dict(source_id=key,publisher=publisher,url=url,published_at=at,accessed_at='2026-12-27',source_kind='official',reuse_status='REVIEW_BEFORE_PUBLIC_REDISTRIBUTION',note='R6 verification'))
source('afcplayoff_e','AFC','https://www.the-afc.com/en/club/afc_champions_league_elite.html/news/ps-chengdu-rongcheng-fc-chn-3-0-bangkok-united-tha','2025-08-12')
source('afcplayoff_w','AFC','https://www.the-afc.com/en/club/afc_champions_league_elite.html/news/ps-al-duhail-sc-qat-3-2-foolad-mobarakeh-sepahan-fc-irn','2025-08-13')
source('fifa_groups25','FIFA','https://www.fifa.com/en/tournaments/mens/club-world-cup/usa-2025/articles/teams-dates-venue-groups-draw-matches-tickets','')
source('fifa_psg29','FIFA','https://www.fifa.com/fr/tournaments/mens/fifa-club-world-cup/articles/champion-uefa-2025-qualification-mondial-clubs-2029','2025-05-31')
source('fifa_cwc_final25','FIFA','https://www.fifa.com/en/articles/chelsea-paris-saint-germain-highlights-match-report','2025-07-13')
source('uefa_final26','UEFA','https://www.uefa.com/uefachampionsleague/news/02a5-20c02e59f219-15e92acdc717-1000--/','2026-05-30')
source('afc_rules27','AFC','https://assets.the-afc.com/downloads/tournament-regulations/AFC-Champions-League-Elite-2026-27-Competition-Regulations---Feb12upd.pdf','2026-02-12')
source('fifa_ic_history','FIFA','https://www.fifa.com/en/tournaments/mens/intercontinentalcup/2026/articles/teams-dates-venues-history','2026-12-09')
source('fifa_ic24','FIFA','https://www.fifa.com/en/tournaments/mens/intercontinentalcup/2024','')
source('fifa_ic25','FIFA','https://www.fifa.com/en/tournaments/mens/intercontinentalcup/2025/articles/intercontinental-cup-2025-everything-you-need-to-know','')
for sid,publisher,url,date,*_ in batches:source(sid,publisher,url,date)
q=rows('qualification_records')+extra
for name,sourceid,date in [('Chengdu Rongcheng FC','afcplayoff_e','2025-08-12'),('Al Duhail SC','afcplayoff_w','2025-08-13')]:
    c=next(c for c in clubs if c['canonical_name']==name)
    q.append(dict(qualification_id='r6_'+sourceid,club_id=c['club_id'],target_competition_id='afc_acle',target_edition='2025/26',qualification_route='preliminary_winner',upstream_competition_edition='afc_acle:2025/26',entry_stage='league_stage_direct',group='',status='confirmed',known_by=date,cutoff_basis='dated_or_retrospective_event',source_ids=sourceid))
def remap(r):
    r=dict(r)
    for k in ('club_id','champion_club_id','related_club_id'):
        if r.get(k):r[k]=mapping[r[k]]
    return r
# Existing senior UEFA IDs are preserved exactly; checked against both anchors.
uefa_names=['FC Porto','Paris Saint-Germain','Atlético Madrid','Bayern München','SL Benfica','Chelsea FC','FC Internazionale Milano','Borussia Dortmund','Manchester City FC','Juventus','Real Madrid','FC RB Salzburg']
uefa={}
for n in uefa_names:
    match=[v for v in existing.values() if v['name']==n]
    assert len(match)==1,(n,match)
    uefa[n]=match[0]['id']
sources_by_id={s['source_id']:s for s in sources}
assert len(sources_by_id)==len(sources)
all_rows=[*clubs,*q,*rows('competition_memberships'),*rows('champion_history'),*rows('aliases'),*rows('identity_review')]
for r in all_rows:
    for k in ('club_id','champion_club_id','related_club_id'):
        if r.get(k):assert r[k] in mapping
    for k in ('source_ids','evidence_ids','source_id','rating_source_id'):
        for sid in r.get(k,'').split(';'):
            if sid:assert sid in sources_by_id,(k,sid)
assert len({r['qualification_id'] for r in q})==len(q)
data=dict(version='global-v1',clubs=[dict(remap(c),seed_id=c['club_id']) for c in clubs],
    qualifications=[remap(x) for x in q],memberships=[remap(x) for x in rows('competition_memberships')],
    champions=[remap(x) for x in rows('champion_history')],aliases=[remap(x) for x in rows('aliases')],
    identityReview=[remap(x) for x in rows('identity_review')],sources=sources,associations=associations,
    uefa=uefa,coverage=rows('coverage'))
write(OUT,data)
print(f"{len(clubs)} global IDs; {len(q)} qualification records; {len(sources)} sources; {len(existing)} existing IDs audited")
