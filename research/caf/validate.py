"""Exercise the unmodified R6 importer with a private set of additive CSVs."""
import csv
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

P=Path(__file__).resolve().parent
ROOT=P.parents[1]
if not __debug__:
    raise RuntimeError('Assertions required')
def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def check(tmp):
    pack=read(P/'caf.json')
    manifest=read(P/'coverage.json')
    assert hashlib.sha256((P/'caf.json').read_bytes()).hexdigest()==manifest['sha256']
    clubs=pack['clubs']
    dst=Path('src/engine/club/global/database.json')
    old=read(ROOT/dst)
    seed=tmp/'research/global-clubs'
    shutil.copytree(ROOT/'research/global-clubs',seed)
    (tmp/'scripts').mkdir()
    shutil.copyfile(ROOT/'scripts/importGlobalClubs.py',tmp/'scripts/importGlobalClubs.py')
    (tmp/dst.parent).mkdir(parents=True)
    (tmp/'src/data').symlink_to(ROOT/'src/data',target_is_directory=True)
    (tmp/'club-data').symlink_to(ROOT/'club-data',target_is_directory=True)
    def append(table,rows):
        path=seed/(table+'.csv')
        with path.open(encoding='utf8') as f:
            header=next(csv.reader(f))
        with path.open('a',encoding='utf8',newline='') as f:
            csv.DictWriter(f,fieldnames=header,lineterminator='\n').writerows(rows)

    def sid(s):
        return 'caf_exp_'+s
    append('sources',[dict(source_id=sid(k),publisher=r[1],url=r[0],accessed_at=pack['accessed'],
        source_kind='official' if r[1] in ('CAF','FTF','Ditlou FC','PSL') else 'secondary',
        reuse_status='REVIEW_BEFORE_PUBLIC_REDISTRIBUTION',note='Retrospective CAF research')
        for k,r in pack['sources'].items()])
    assert all(r['association_code'] in pack['associations'].values() for r in clubs.values())
    for key in ('caf_ranking_2025','crest_discovery_pages'):
        assert pack[key].keys()<=clubs.keys()
    for section in ('memberships','continental_entries','stadiums'):
        assert all(r['club_id'] in clubs and r['source'] in pack['sources'] for r in pack[section])
    accepted={cid:r for cid,r in clubs.items() if r['action']!='stage'}
    assert {r['association_code'] for r in clubs.values() if r['action']=='stage'}=={'ZAN'}
    existing={x['association_code'] for x in old['associations']}
    append('associations',[dict(association_code=c,confederation_id='CAF',crosswalk_status='requires_repository_audit')
        for c in sorted({r['association_code'] for r in accepted.values()}-existing)])
    append('clubs',[dict(club_id=r['seed_id'],canonical_name=r['canonical_name'],association_code=r['association_code'],
        confederation_id='CAF',club_kind=r['club_kind'],identity_status='candidate_crosswalk_required',
        evidence_ids=';'.join(map(sid,r['sources'])),rating_status='not_sourced')
        for r in accepted.values() if r['action']=='insert'])
    known={(r['club_id'],r['alias']) for r in old['aliases']}
    append('aliases',[dict(club_id=r['seed_id'],alias=a,source_id=sid(r['alias_sources'][a]),
        scope='association_scoped',status='review_before_existing_registry_merge')
        for cid,r in accepted.items() for a in r['aliases'] if (cid,a) not in known])
    seen={(x['club_id'],x['competition_id'],x['edition']) for x in old['memberships']}
    additions=[]
    for x in pack['memberships']+pack['continental_entries']:
        cid=x['club_id']
        key=(cid,x['competition_id'],x['edition'])
        if cid not in accepted or key in seen or x.get('status') in ('scheduled','provisional'):
            continue
        seen.add(key)
        additions.append(dict(club_id=accepted[cid]['seed_id'],competition_id=x['competition_id'],edition=x['edition'],
            entry_stage='entry' if 'reported_route' in x else 'membership',source_ids=sid(x['source']),
            known_by=pack['accessed'],cutoff_basis='conservative_historical_bound',evidence_status='needs_official_confirmation'))
    append('competition_memberships',additions)
    subprocess.run([sys.executable,'-B','scripts/importGlobalClubs.py'],cwd=tmp,check=True)
    result=read(tmp/dst)
    merged={r['club_id']:r for r in result['clubs']}
    assert len(merged)==len(result['clubs'])==len(old['clubs'])+manifest['identities']['insert']
    assert all(merged[r['club_id']]==r for r in old['clubs'])
    assert all(merged[i]['seed_id']==r['seed_id'] and merged[i]['canonical_name']==r['canonical_name']
               for i,r in accepted.items())
    for key in ('qualifications','champions','uefa'):
        assert result[key]==old[key]
    crosswalk={v['seed_id']:i for i,v in accepted.items()}
    assert result['memberships']==old['memberships']+[
        dict(r,club_id=crosswalk[r['club_id']]) for r in additions]
    print(f"PASS {len(additions)} additive memberships, {len(accepted)} CAF IDs; R6 history unchanged")

with tempfile.TemporaryDirectory(prefix='caf-r6-') as tmp:
    check(Path(tmp))
