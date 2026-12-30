"""Offline baseline and two-anchor audit. Run from repository root after import."""
import collections
import csv
import io
import json
from pathlib import Path
import subprocess
import sys
import tarfile

base = Path('research/stadium160/residual')
priority = 'e83b369b39b0fe4ee0b1a12ce6a8712d696e518b:research/priority160/playable-priority.csv'
baseline = '3a7566fb05a054f0766491e309b280df37c67dd0'

def git(*args):
    return subprocess.check_output(['git', *args])

with tarfile.open(fileobj=io.BytesIO(git('archive', baseline, 'club-data/profiles/records'))) as archive:
    before = {k: v for entry in archive if entry.isfile()
              for k, v in json.load(archive.extractfile(entry)).items()}
after = {k: v for file in Path('club-data/profiles/records').glob('*.json')
         for k, v in json.loads(file.read_text()).items()}
scoped = set(json.loads((base/'russian-profile-ids.json').read_text()))
sources = json.loads((base/'cup-profile-ids.json').read_text())
cup_ids = {key for keys in sources.values() for key in keys}
assert len(cup_ids) == sum(map(len, sources.values()))
assert scoped.isdisjoint(cup_ids) and scoped | cup_ids == after.keys() - before.keys()
paths = ['src/engine/club/'+source.split('#')[0] for source in sources]
# The verified cup lead replaced SSU M17's provisional ID with the existing senior ID.
# Permit only the exact independently tested replacement register; all other source registers stay pinned.
ssu_path = 'src/engine/club/cafNational160.json'
ssu_cup_payload = '112b43a6'
assert Path(ssu_path).read_bytes() == git('show', ssu_cup_payload+':'+ssu_path)
assert not git('diff', '--name-only', baseline, '--', *(p for p in paths if p != ssu_path)), 'Rerun the roster review after changes'
provisional_ssu = '933271493f340eeafaa9'
canonical_ssu = 'e7bbc266db85500b600b'
assert provisional_ssu not in before and provisional_ssu not in after
assert before[canonical_ssu] == {'id': canonical_ssu, 'name': 'Soweto Super United M-17', 'association': 'RSA'}
for key in cup_ids:
    before[key] = {k: after[key][k] for k in ('id', 'name', 'association')}
members = json.loads(git('show', baseline+':src/engine/club/russianDivisionB.json'))
for anchor in sorted(members):
    for field in members[anchor].values():
        for club in field['clubs']:
            if club['id'] in scoped:
                before.setdefault(club['id'], {k: club[k] for k in ('id', 'name', 'association')})
assert before.keys() == after.keys()
queue = list(csv.DictReader(io.StringIO(git('show', priority).decode())))
names = collections.defaultdict(set)
for row in queue:
    if row['id'] == provisional_ssu:
        assert (row['name'], row['codes']) == ('SSU M17 FC', 'RSA.Cup')
        row.update(id=canonical_ssu, name='Soweto Super United M-17', association='RSA')
    names[row['id']].add(row['name'])
for key in cup_ids | scoped:
    if key == '5bc326b8afd0480c4496':
        assert names[key] == {'Zenit-2 Saint Petersburg', 'Zenit-2 St. Petersburg'}
    else:
        assert names[key] == {after[key]['name']}, (key, names[key])
top = {r['id'] for r in queue if r['tier'] == '1'}
missing = {r['id'] for r in queue if r['stadiumEvidenceMissing'] == 'True'
           and not before.get(r['id'], {}).get('regionalGrounds')}
assert (len(missing), len(missing & top)) == (2147, 40)
kinds = {}
followup = base/'followup'
for path in sorted(base.glob('*.csv')) + sorted(followup.glob('*.csv')):
    for line, row in enumerate(csv.DictReader(path.open(encoding='utf-8')), 2):
        key = row['id']
        if key == provisional_ssu:
            assert (path.name, line, row['club'], row['association'], row['kind'], row['knownBy']) == ('southcup.csv', 37, 'SSU M17 FC', 'RSA', 'fixture', '2026-02-10')
            key = canonical_ssu
        if path.parent == followup:
            assert kinds.get(key) in ('hold', 'fixture', 'shared') and row['kind'] in ('home', 'historical'), key
        else:
            assert key in missing and key not in kinds, key
        kind = kinds[key] = row['kind']
        if kind == 'hold':
            continue
        target = 'reportedGrounds' if kind in ('shared', 'fixture') else 'regionalGrounds'
        ground = after[key][target][-1]
        assert ground['referenceLocator'] == f'{path}#row={line}'
        assert ground['name'] == row['name'] and ground['source'] == row['url']
        assert ground.get('listedLocation', '') == row['city']
        assert ground.get('referenceDate', '') == row['knownBy']
        assert ground['referenceEdition'] == row['edition'] and ground['referenceScope'].endswith(row['note'])
        assert ground.get('capacity', 0) == int(row['capacity'] or 0)
        assert ground.get('capacitySource', '') == row['capacitySource']
        if row['latitude']:
            assert ground['coordinates'] == [float(row['latitude']), float(row['longitude'])]
            assert ground['coordinateSource'] == row['url']
        old = before[key]
        before[key] = {**old, target: old.get(target, []) + [ground]}
assert before == after, 'Unexpected profile change outside the reviewed additions'
for key, hold in json.loads((base/'unprofiled.json').read_text()).items():
    assert key not in after and key not in kinds
    assert hold['club'] == ' | '.join(sorted(names[key]))
    assert hold['reason'] and (hold['source'].startswith('https://') or Path(hold['source']).is_file())
    kinds[key] = 'hold'
assert missing == kinds.keys(), 'Every initial gap needs an explicit disposition'
assert all(kinds[key] in ('home', 'historical', 'fixture', 'shared') for key in scoped | cup_ids)
remaining = missing - {i for i, kind in kinds.items() if kind in ('home', 'historical')}
if sys.argv[1:] == ['--remaining']:
    rows = collections.defaultdict(list)
    for row in queue:
        if row['id'] in remaining:
            rows[row['id']].append(row)
    assert rows.keys() == remaining
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['id', 'name', 'association', 'codes', 'anchor', 'topFlight', 'reason'])
    for key in sorted(remaining, key=lambda k: (k not in top, rows[k][0]['codes'], k)):
        entries = rows[key]
        reason = kinds[key]
        if key not in after:
            reason = 'missingProfile'
        elif any(row['identityHold'] == 'True' for row in entries):
            reason = 'identityReview'
        values = [' | '.join(sorted({row[name] for row in entries})) for name in
                  ('name', 'association', 'codes', 'anchor')]
        writer.writerow([key, *values, key in top, reason])
    sys.exit(0)
assert len(sys.argv) == 1
print('PASS exact append-only replay on', len(after), 'IDs')
for ids in [missing & top, missing]:
    print(len(ids), dict(collections.Counter(kinds.get(i, 'unresolved') for i in sorted(ids))),
          'stadium gaps remaining', len(remaining & ids))
