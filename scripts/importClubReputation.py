#!/usr/bin/env python3
"""Import only derived numerical estimates from the pinned offline handoff (stdin CSV)."""
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import sys

SOURCE_COMMIT = 'c12cb4f982f1bacedc21d50ed3820faed50f1214'
SOURCE_SHA256 = 'c48fa32b62ed0372c93061a08a45fa5c138553e01ecb5dfa69213e7fd09b531c'
ANCHORS = ('2026-01-01', '2026-07-01')
COUNT = 20351
root = Path(__file__).resolve().parents[1] / 'club-data/profiles/reputation'

raw = sys.stdin.buffer.read()
assert hashlib.sha256(raw).hexdigest() == SOURCE_SHA256, 'Unexpected reputation snapshot'
shards = {}
ids = {date: set() for date in ANCHORS}
for row in csv.DictReader(io.StringIO(raw.decode('utf-8'))):
    date, club = row['anchor'], row['club_id']
    assert date in ANCHORS and row['known_by'] == date and club not in ids[date]
    ids[date].add(club)
    domestic, worldwide = int(row['domestic']), int(row['worldwide'])
    assert 0 <= domestic <= 10000 and 0 <= worldwide <= 10000
    assert row['confidence'] in ('high', 'medium', 'low')
    assert row['status'] in ('current', 'carry', 'historical', 'unknown')
    prefix = club[:2] if re.fullmatch('[a-f0-9]{20}', club) else 'other'
    # No source observations, source URLs, inferred memberships or proprietary ratings.
    shards.setdefault(prefix, {}).setdefault(date, {})[club] = [
        domestic, worldwide, row['confidence'], row['status'], 'prior_only' in row['flags'].split('|')]
assert ids[ANCHORS[0]] == ids[ANCHORS[1]] and len(ids[ANCHORS[0]]) == COUNT
root.mkdir(parents=True, exist_ok=True)
def write(name, data):
    raw = (json.dumps(data, ensure_ascii=True, sort_keys=True, separators=(',', ':')) + '\n').encode()
    (root / name).write_bytes(raw)
    return hashlib.sha256(raw).hexdigest()
files = {f'{prefix}.json': write(f'{prefix}.json', values) for prefix, values in sorted(shards.items())}
write('manifest.json', {
    'schema': 1, 'sourceCommit': SOURCE_COMMIT, 'sourceSha256': SOURCE_SHA256,
    'anchors': {date: COUNT for date in ANCHORS}, 'scale': 10000,
    'rowFields': ['domestic', 'worldwide', 'confidence', 'membershipStatus', 'priorOnly'],
    'files': files,
})
assert set(p.name for p in root.iterdir()) == set(files) | {'manifest.json'}
print(f'Imported {COUNT} estimates per anchor in {len(files)} shards.')
