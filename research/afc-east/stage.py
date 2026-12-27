"""Verify a staged R6 import in an isolated tree. Optional destination must be new."""
import argparse
import csv
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]

def require(value, message):
    if not value:
        raise ValueError(message)

def stage(dest):
    subprocess.run([sys.executable, HERE/'build.py', '--check'], check=True)
    region = json.loads((HERE/'region.json').read_text())
    db = json.loads((ROOT/'src/engine/club/global/database.json').read_text())
    seed = dest/'research/global-clubs'
    shutil.copytree(HERE.parent/'global-clubs', seed)
    def append(name, items):
        path = seed/(name+'.csv')
        with path.open() as inp:
            fields = next(csv.reader(inp))
        with path.open('a', newline='') as out:
            writer = csv.DictWriter(out, fieldnames=fields, lineterminator='\n')
            for item in items:
                writer.writerow(item)

    # Guest national selections, development and reserve squads must never
    # silently enter the R6 senior-only pool. Keep them in the regional overlay.
    selected = {c['club_id']:c for c in region['clubs']
                if c['identity_status'] in ('candidate','r6')
                and c['club_kind'] in ('senior','senior_candidate')}
    rows = [r for r in region['memberships'] if r['club_id'] in selected and
            r['status']=='listed' and r['action']=='stage']
    require(len(rows)==sum(r['action']=='stage' for r in region['memberships']),'stage policy')
    sources = region['sources']
    append('sources', (dict(source_id=sid, publisher=urlsplit(r['url']).netloc,
            reuse_status='REVIEW_BEFORE_PUBLIC_REDISTRIBUTION', **r)
            for sid,r in sources.items()))
    codes = {a['association_code'] for a in db['associations']}
    added = []
    facts = defaultdict(set)
    for r in rows:
        facts[r['club_id']].update(r['source_ids'])
    for cid,c in selected.items():
        if c['identity_status']=='r6' or not facts[cid]:
            continue
        code = c['association_code']
        if code not in codes:
            append('associations',[dict(association_code=code,confederation_id=c['confederation_id'],
                                       crosswalk_status='requires_repository_audit')])
            codes.add(code)
        added.append(dict(club_id=c['seed_id'],canonical_name=c['canonical_name'],
                     association_code=code,confederation_id=c['confederation_id'],
                     club_kind='senior_candidate',identity_status='candidate_crosswalk_required',
                     evidence_ids=';'.join(sorted(facts[cid])),rating_status='not_sourced'))
    append('clubs',added)
    append('competition_memberships', (dict(club_id=selected[r['club_id']]['seed_id'],
           competition_id=r['competition_id'],edition=r['edition'],entry_stage='membership',
           source_ids=';'.join(r['source_ids']),known_by=r['known_by'],
           cutoff_basis=r['cutoff_basis'],evidence_status='regional_review') for r in rows))
    names={(selected[r['club_id']]['seed_id'],r['source_name']):r['source_ids'][0] for r in rows
           if r['source_name']!=selected[r['club_id']]['canonical_name']}
    known={(r['club_id'],r['alias']) for r in csv.DictReader((seed/'aliases.csv').open())}
    append('aliases',(dict(club_id=club,alias=n,source_id=sid,scope='association_scoped',
                           status='review_before_existing_registry_merge')
                      for (club,n),sid in names.items() if (club,n) not in known))
    groups=defaultdict(list)
    for r in rows:
        groups[r['competition_id'],r['edition']].append(r)
    append('coverage',(dict(competition_id=k[0],edition=k[1],entry_stage='membership',
           rows=len(v),coverage_status='regional_subset',evidence_status='regional_review',
           source_ids=';'.join(sorted({sid for r in v for sid in r['source_ids']})))
           for k,v in groups.items()))
    for folder in ['src/data/nations','club-data/c0-18']:
        (dest/folder).parent.mkdir(parents=True,exist_ok=True)
        (dest/folder).symlink_to(ROOT/folder, target_is_directory=True)
    (dest/'scripts').mkdir()
    (dest/'src/engine/club/global').mkdir(parents=True)
    script=dest/'scripts/importGlobalClubs.py'
    shutil.copyfile(ROOT/'scripts/importGlobalClubs.py',script)
    subprocess.run([sys.executable,script],cwd=dest,check=True)
    staged=json.loads((dest/'src/engine/club/global/database.json').read_text())
    mapping={c['seed_id']:c['club_id'] for c in staged['clubs']}
    require(len(mapping)==len(db['clubs'])+len(added),'club count')
    require(all(mapping[c['seed_id']]==c['club_id'] for c in db['clubs']),'changed original ID')
    require(all(mapping[selected[cid]['seed_id']]==cid for cid in facts if facts[cid]),'ID drift')
    require(staged['qualifications']==db['qualifications'],'R6 qualification drift')
    require(staged['memberships'][:len(db['memberships'])]==db['memberships'],'R6 history drift')
    require(len(staged['memberships'])==len(db['memberships'])+len(rows),'membership count')
    print(f'PASS dry import: +{len(added)} candidates, +{len(rows)} memberships')
    return seed

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--export',type=Path,help='new standalone R6 research seed directory')
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        seed=stage(Path(tmp))
        if args.export:
            shutil.copytree(seed,args.export)
