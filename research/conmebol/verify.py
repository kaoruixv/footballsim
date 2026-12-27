"""Independent import and reproducibility checks on the checked-in research package."""
import collections
import csv
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import shutil

if not __debug__:
    sys.exit("Validation requires Python assertions")
root = Path(__file__).resolve().parent
baseline = root.parents[1]
database = Path("src/engine/club/global/database.json")
with tempfile.TemporaryDirectory() as tmp:
    dest = Path(tmp) / "research/conmebol"
    dest.mkdir(parents=True)
    (Path(tmp) / database).parent.mkdir(parents=True)
    shutil.copyfile(baseline / database, Path(tmp) / database)
    for file in [*root.glob("*.tsv"), root / "build.py", root / "ids.json", root / "sources.json"]:
        shutil.copyfile(file, dest / file.name)
    subprocess.run([sys.executable, str(dest / "build.py")], check=True)
    for name in ("archive.json", "manifest.json", "ids.json"):
        assert (dest / name).read_bytes() == (root / name).read_bytes(), name

data = json.loads((root / "archive.json").read_text())
manifest = json.loads((root / "manifest.json").read_text())
assert data["archive_only"] and not manifest["complete"]
clubs = {x["club_id"]: x for x in data["clubs"]}
assert len(clubs) == len(data["clubs"])
europe = set()
for file in (baseline / "club-data/c0-18").glob("20*/core/*.json"):
    europe.update(json.loads(file.read_text())["clubs"])
for file in (baseline / "club-data/c0-18").glob("20*/reserve.json"):
    europe.update(x["id"] for x in json.loads(file.read_text())["clubs"])
assert europe and europe.isdisjoint(clubs)
catalog = data["competitions"]
assert catalog == manifest["competitions"]
for row in data["memberships"] + data["historical_memberships"]:
    assert row["club_id"] in clubs and row["competition_id"] in catalog
    assert set(row["sources"]) <= data["sources"].keys()
    assert row.get("venue") not in {"No posee", "Sin nombre", "^", "---"}
    assert clubs[row["club_id"]]["association_code"] == catalog[row["competition_id"]]["key"][:3]
for row in data["conmebol_ranking"] + data["qualification_evidence"]:
    assert row["club_id"] in clubs and row["source"] in data["sources"]
for club in clubs.values():
    assert club["strength_rating"] is None
    if club.get("parent_id"):
        parent = clubs[club["parent_id"]]
        assert parent["association_code"] == club["association_code"] and parent["club_kind"] == "senior"
    if club.get("crest_directory"):
        assert club["crest_directory"] in data["sources"]
stages = collections.Counter((e["competition_id"], e["stage"]) for e in data["qualification_evidence"])
assert stages == {("conmebol_lib", "First stage"): 6, ("conmebol_lib", "Second stage"): 13,
                  ("conmebol_lib", "Group stage"): 28, ("conmebol_sud", "First stage"): 32,
                  ("conmebol_sud", "Group stage"): 12}
assert sum(x["scope"] == "state" for x in catalog.values()) == 27
assert not any(x["key"] == "BRA5" for x in catalog.values())
assert all(not x.get("historical_only") for x in (clubs[m["club_id"]] for m in data["memberships"]))
print("PASS reproducible import, references, stages and collision check against", len(europe), "European IDs")

subprocess.run([sys.executable, str(root / 'expand.py'), '--check'], check=True)
extra = json.loads((root / 'supplement.json').read_text())
logos = json.loads((root / 'logo-manifest.json').read_text())
new = {c['club_id'] for c in extra['clubs']}
global_ids = {c['club_id'] for c in json.loads((baseline / database).read_text())['clubs']}
assert len(new) == len(extra['clubs']) and new.isdisjoint(global_ids | europe | set(clubs))
assert set(logos['clubs']) == set(clubs) | new
assert all(c['strength_rating'] is None for c in extra['clubs'])
refs = collections.Counter()
for row in extra['feeder_evidence']:
    uid = row['club_id']
    assert row['eligibility'] == 'unverified'
    assert row['competition_id'] in logos['competitions']
    refs[logos['clubs'][uid]['association']] += 1
assert refs == {'BRA': 84, 'ECU': 224, 'BOL': 86}
assert len({r['raw_id'] for r in extra['integration_review']}) == 58
assert all(r['regional_id'] in logos['clubs'] for r in extra['integration_review'])
for r in extra['venues'] + extra['rankings']:
    assert logos['clubs'][r['club_id']]['association'] == 'BRA' and r['source'] in extra['sources']
ranking = extra['rankings'] + extra['unmatched_ranking']
assert len(ranking) == len({(r['state'],r.get('source_name',r.get('name'))) for r in ranking}) == 235
for r in ranking:
    position = 1 + sum(int(t['points']) > int(r['points']) for t in ranking)
    assert position == int(r.get('position', r.get('rank'))), r
for uid, row in (logos['clubs'] | logos['competitions']).items():
    if row['status'] == 'parent':
        assert row['asset_id'] == clubs[uid]['parent_id'] and row['asset_id'] in logos['assets']
    elif row['status'] in ('linked','linked_parent'):
        ref=logos['integration']['references'][uid]
        assert ref.get('owner',uid)==row['asset_id'] and uid not in logos['assets']
    elif row['status'] == 'missing':
        assert not row['asset_id'] and uid not in logos['assets']
    else:
        assert uid == row['asset_id'] == logos['assets'][uid]['id']
assert set(extra['identity_holds']) == {x['club_id'] for x in extra['feeder_evidence'] if x['evidence']=='integration_only'}
assert new.intersection(extra['identity_holds']) == {c['club_id'] for c in extra['clubs'] if c.get('identity_review_required')}

# Cross-table checks independent of the builders.
all_clubs = clubs | {c['club_id']: c for c in extra['clubs']}
assert set(logos['clubs']) == set(all_clubs)
assert collections.Counter(x['region'] for x in extra['feeder_evidence']) == extra['region_counts']
assert len({x['competition_id'] for x in extra['feeder_evidence'] if x['competition_id'].startswith('conmebol_ecu3_')}) == 22
assert {x['source'] for x in extra['feeder_evidence'] if x['region']=='Tarija'} == {'tar26'}
for row in extra['match_venues']:
    assert all_clubs[row['club_id']]['association_code']=='ECU' and row['venue']
for row in extra['state_venues']:
    assert any(x['club_id']==row['club_id'] and x['competition_id']==row['competition_id'] for x in data['memberships'])
arg = extra['results_2025']
assert collections.Counter(x['competition_id'] for x in arg) == {'conmebol_arg2':36,'conmebol_arg3m':21,
                                                    'conmebol_arg4m':27,'conmebol_arg3f':38}
for comp,n in collections.Counter(x['competition_id'] for x in arg).items():
    assert sorted(x['position'] for x in arg if x['competition_id']==comp)==list(range(1,n+1))
assert [(x['source_name'],x['points_difference']) for x in arg if x['points_difference']] == [('Club Atlético Talleres',-3)]
assert all(x['points_difference']==0 for x in extra['colombia_review_only']['group_entries'])
integ=logos['integration']['references']
assert not set(x['sha256'] for x in integ.values()).intersection(x['sha256'] for x in logos['assets'].values())
for row in integ.values():
    assert row['path'].startswith(('research/db150/logos/new/','public/competition-logos/'))
    assert '..' not in Path(row['path']).parts
    assert row['url'].startswith('https://') and row['source']
with (root/'logo-gaps.csv').open() as stream:
    rows=list(csv.DictReader(stream))
for kind,key in [('club','clubs'),('competition','competitions')]:
    catalogue=logos[key]
    subset=[r for r in rows if r['kind']==kind]
    assert sum(int(r['entities']) for r in subset)==len(catalogue)
    assert sum(int(r['unresolved']) for r in subset)==sum(c['status'] in ('older','missing') for c in catalogue.values())
print('PASS regional fields, venue links, table arithmetic, reference paths and gap totals')
assert set(logos['historical_variants']) == {'conmebol_sud'}
for code in ('conmebol_lib','conmebol_sud','conmebol_recopa'):
    assert logos['competitions'][code]['status']=='direct'
assert len({v['sha256'] for v in logos['assets'].values()} |
           {v['sha256'] for v in logos['historical_variants'].values()}) == logos['counts']['files']
print('PASS supplement, coverage, asset integrity, continental marks, parent and R6 identity checks')
