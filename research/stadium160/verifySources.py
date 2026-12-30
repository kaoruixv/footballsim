"""Optional provenance replay in a repository with the pinned regional commits."""
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[2]
data = json.loads((root / 'research/stadium160/observations.json').read_text())
sources = {}
for file, pin in data['sourceFiles'].items():
    locator = pin['commit'] + ':' + file
    content = subprocess.check_output(['git', 'show', locator], cwd=root)
    assert hashlib.sha256(content).hexdigest() == pin['sha256'], locator
    sources[locator] = list(csv.DictReader(io.StringIO(content.decode())))


def locate(locator):
    path, ref = locator.split('#row=')
    row = sources[path][int(ref.split(';')[0]) - 2]
    return path, ref, row


assert not ({r['ground']['referenceLocator'].split(';')[0] for r in data['observations']}
            & {r['locator'] for r in data['holds']})
for observation in data['observations']:
    ground = observation['ground']
    path, ref, row = locate(ground['referenceLocator'])
    source = next(s for s in sources[path.rsplit('/', 1)[0] + '/sources.csv']
                  if s.get('key', s.get('source')) == row['source'])
    assert row['club_id'] == observation['id']
    assert row.get('club_name', row.get('club')) == observation['clubName']
    assert row.get('ground', row.get('assigned_site')) == ground['name']
    assert source['url'] == ground['source']
    assert row.get('known_by', row.get('publication')) == ground.get('referenceDate', '')
    if ground.get('capacity'):
        assert int(row['reported_capacity']) == ground['capacity']
        assert ground['capacitySource'] == source['url']
    if ground.get('listedLocation'):
        assert row['town'] == ground['listedLocation']
    if observation['target'] == 'reportedGrounds':
        assert row['scope'] == 'observed_site_only'
    else:
        assert row['scope'] != 'observed_site_only'
    if '; source PDF page ' in ref:
        assert ref.split('; source PDF page ')[1] in (row['directory_page'], row['earlier_page'])
for hold in data['holds']:
    _, _, row = locate(hold['locator'])
    assert row['club_id'] == hold['id']
    assert row.get('ground', row.get('assigned_site')) == hold['ground']
print(f"PASS {len(data['observations'])} observations, {len(data['holds'])} holds, {len(sources)} source hashes")
