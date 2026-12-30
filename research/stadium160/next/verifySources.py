"""Replay exact pinned CSV joins and local web evidence (does not re-fetch URLs)."""
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[3]
base = root / 'research/stadium160/next'
data = json.loads((base / 'observations.json').read_text())
sources = {'research/stadium160/next/'+name: list(csv.DictReader((base/name).open())) for name in ('web-evidence.csv','topflight-web-evidence.csv') if (base/name).exists()}
for file, pin in data['sourceFiles'].items():
    locator = pin['commit'] + ':' + file
    body = subprocess.check_output(['git', 'show', locator], cwd=root)
    assert hashlib.sha256(body).hexdigest() == pin['sha256']
    sources[locator] = list(csv.DictReader(io.StringIO(body.decode())))

def locate(locator):
    path, ref = locator.split('#row=')
    return path, sources[path][int(ref) - 2]

def value(row, *keys):
    return next((row[k] for k in keys if k in row), None)

assert not ({r['ground']['referenceLocator'] for r in data['observations']} & {r['locator'] for r in data['holds']})
for r in data['observations']:
    g = r['ground']
    path, row = locate(g['referenceLocator'])
    assert value(row, 'club_id', 'id') == r['id']
    assert value(row, 'club_name', 'clubName', 'name') == r['clubName']
    name = value(row, 'venue_name', 'venue', 'ground')
    if not name and path.endswith('web-evidence.csv'):name = row['name']
    assert name == g['name']
    url = value(row, 'source_url', 'source', 'url')
    scope = value(row, 'evidence_scope', 'scope', 'hold', 'note') or ''
    assert g['source'] == url or g['source'] in scope
    if g.get('capacity'):
        assert int(row['capacity']) == g['capacity']
        assert g['capacitySource'] == url or g['capacitySource'] in scope
    if g.get('coordinates'):
        assert g['coordinates'] == [float(row['latitude']), float(row['longitude'])]
        assert g['coordinateSource'] == g['source']
    if g.get('referenceDate'):
        assert g['referenceDate'] in (row.get('by'),row.get('reference_period'),row.get('knownBy')) or g['referenceDate']=='2026-05-09' and '2026 May 9' in scope
    if r['target']=='reportedGrounds':assert 'home fixture' in scope and 'reported site only' in g['referenceScope']
    if 'disposition' in row:assert row['disposition']=='candidate_reference'
for r in data['holds']:
    path,row=locate(r['locator'])
    assert value(row,'club_id','id')==r['id']
    assert value(row,'venue_name','venue','ground','name')==r['ground']
    if path.endswith('topflight-web-evidence.csv'):assert row['disposition']=='hold'
print(f"PASS {len(data['observations'])} observations; {len(data['holds'])} holds; {len(data['sourceFiles'])} pinned hashes and local web evidence")
