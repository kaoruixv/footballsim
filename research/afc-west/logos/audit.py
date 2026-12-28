"""Build or verify the private AFC West logo index without querying remote sites."""
import argparse
import csv
from collections import defaultdict, Counter
import hashlib
import io
import json
from pathlib import Path
import struct
import subprocess
import zlib

here = Path(__file__).resolve().parent
root = here.parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('--write', action='store_true')
parser.add_argument('--integration', action='store_true', help='also check the pinned Git objects')
args = parser.parse_args()
if not __debug__:
    raise RuntimeError('Run without -O')


def read(path):
    return json.loads((here / path).read_text(encoding='utf-8'))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def output(name, data):
    path = here / name
    if args.write:
        path.write_bytes(data.encode())
    assert path.read_bytes() == data.encode(), name


def table(name, rows):
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(rows[0]), lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
    output(name, buf.getvalue())


def check_png(raw, record):
    assert raw.startswith(b'\x89PNG\r\n\x1a\n')
    assert struct.unpack('>II', raw[16:24]) == (record['width'], record['height'])
    assert 0 < min(record['width'], record['height']) <= max(record['width'], record['height']) <= 200
    offset, compressed = 8, bytearray()
    while offset < len(raw):
        n = int.from_bytes(raw[offset:offset+4], 'big')
        chunk = raw[offset+4:offset+8+n]
        offset += 12+n
        assert zlib.crc32(chunk) == int.from_bytes(raw[offset-4:offset], 'big')
        if chunk[:4] == b'IDAT':
            compressed.extend(chunk[4:])
    assert chunk == b'IEND' and offset == len(raw) and zlib.decompress(compressed)


r = read('../regional.json')
catalogue = read('catalogue.json')
commons = read('commons.json')
profiles = read('profiles.json')
integration = read('integration.json')
venues = read('venue-evidence.json')
clubs = {c['club_id']: c for c in r['clubs']}
assert len(clubs) == len(r['clubs']) == 686
assert profiles.keys() <= clubs.keys() and catalogue['profileHolds'].keys() <= profiles.keys()
assert len({p[1].split('/')[-2] for p in profiles.values()}) == len(profiles)
assert len({v['club_id'] for v in venues}) == len(venues)
for v in venues:
    key = v['club_id']
    assert key not in catalogue['profileHolds'] and v['source'] == profiles[key][1]
    assert v['venue'] and v['capacity'] > 0

rows = {}
buckets = defaultdict(set)


def add(key, association, name, kind, tier='', role=''):
    assert key not in rows, key
    rows[key] = dict(association=association, name=name, kind=kind, tiers=[], release=False)
    if tier:
        rows[key]['tiers'].append(tier)
    if kind != 'club':
        buckets[association, 'competition', tier or '-', role or kind].add(key)


for key, c in clubs.items():
    a = c['association_code']
    add(key, a, c['canonical_name'], 'club')
    row = rows[key]
    row['club_kind'] = c['club_kind']
    row['sources'] = [r['sources'][s]['url'] for s in c['crest_leads']]
    if c.get('parent_id'):
        parent = c['parent_id']
        assert clubs[parent]['association_code'] == a and parent != key
        row['parent_review'] = parent
    if key in profiles:
        label, url, source = profiles[key]
        assert source in r['sources'] and url.startswith('https://globalsportsarchive.com/en/soccer/team/')
        row['profile'] = dict(label=label, url=url, listing=r['sources'][source]['url'],
                              hold=catalogue['profileHolds'].get(key))

for g in r['groups']:
    key, a, tier, role = (g[k] for k in ('competition_id', 'association', 'tier', 'role'))
    if key not in rows:
        add(key, a, g['name'], 'division', tier, role)
        rows[key]['sources'] = []
    assert rows[key]['association'] == a and rows[key]['tiers'] == [tier]
    rows[key]['sources'] = sorted(set(rows[key]['sources']) | {r['sources'][s]['url'] for s in g['sources']})
    for member in g['club_ids']:
        assert clubs[member]['association_code'] == a
        buckets[a, 'club', tier, role].add(member)
        row = rows[member]
        row['tiers'] = sorted(set(row['tiers']) | {tier})
        editions = row.setdefault('divisions', {}).setdefault(key, [])
        if g['edition'] not in editions:
            editions.append(g['edition'])

for key in clubs:
    if not rows[key]['tiers']:
        buckets[rows[key]['association'], 'club', '-', 'exception'].add(key)
for a, rules in r['competitions'].items():
    for field, suffix in [('cup', 'Cup'), ('superCup', 'Supercup')]:
        key = a + '.' + suffix
        add(key, a, rules[field], field)
        rows[key]['context'] = rules['references']
for key, (a, kind, name, url) in catalogue['additional'].items():
    add(key, a, name, kind)
    rows[key]['sources'] = [url]

baseline = list((root / 'club-data/c0-18/crests').glob('*.*'))
logos = read('../../../src/data/competitionLogos.json')
assert baseline and logos
assert not ({p.stem for p in baseline} & clubs.keys())
assert not (logos.keys() & rows.keys())
assert not ({p.stem for p in (root/'public/competition-logos').glob('*.*')} & rows.keys())
assert commons.keys() | integration['assets'].keys() <= rows.keys()
if args.integration:
    pinned = subprocess.check_output(
        ['git', 'show', integration['commit']+':research/afc-west/regional.json'], cwd=root)
    assert pinned == (here/'../regional.json').read_bytes()
seen, paths = set(), set()
for key, row in rows.items():
    state, note = 'missing', 'No verified asset'
    if key in commons:
        item = commons[key]
        assert item['source'].startswith('https://commons.wikimedia.org/') and item['credit']
        row['commons'] = item
        note = item['review']
        if 'asset' in item:
            assert item['asset'] == f'assets/{key}.png' and key not in integration['assets']
            paths.add(item['asset'])
            data = (here/item['asset']).read_bytes()
            check_png(data, item)
            assert len(data) == item['size'] and digest(data) == item['sha256'] not in seen
            seen.add(item['sha256'])
            state = 'local'
            if key == 'uafa_club':
                state, note = 'historical', '2018 wordmark only'
    if key in integration['assets']:
        ref = integration['assets'][key]
        assert ref['file_sha256'] not in seen and Path(ref['path']).stem == ('uae_t1-fa' if key == 'uae_t1' else key)
        seen.add(ref['file_sha256'])
        if args.integration:
            data = subprocess.check_output(['git', 'show', integration['commit']+':'+ref['path']], cwd=root)
            assert digest(data) == ref['file_sha256']
        row['integration'] = ref
        state, note = 'external', 'Preserve existing asset pending rights and edition review'
        if key == 'uae_t1':
            state, note = 'mismatch', 'League organizer emblem only'
        if key == 'qat_t1':
            note = 'Weak secondary provenance. Check edition and original rights holder.'
    if note == 'No verified asset' and row.get('profile', {}).get('hold'):
        note = 'Profile held pending identity or availability check'
    row.update(state=state, review=note)
assert paths == {str(p.relative_to(here)) for p in (here/'assets').iterdir()}
for row in rows.values():
    if 'parent_review' in row:
        assert rows[row['parent_review']]['state'] == 'missing', 'Review parent branding before reuse'

coverage, gaps = [], []
for (a, kind, tier, role), keys in sorted(buckets.items(), key=lambda x: str(x[0])):
    counts = Counter(rows[k]['state'] for k in keys)
    coverage.append(dict(association=a, kind=kind, tier=tier, role=role, entities=len(keys),
                         local=counts['local'], external=counts['external'],
                         unresolved=len(keys)-counts['local']-counts['external'], cleared=0))
for key, row in sorted(rows.items()):
    if row['state'] not in ('local', 'external'):
        gaps.append(dict(association=row['association'], tier='/'.join(map(str,row['tiers'])),
                         kind=row['kind'], id=key, name=row['name'], reason=row['review']))
table('coverage.csv', coverage)
table('gaps.csv', sorted(gaps, key=lambda x: (x['association'], x['kind'], x['tier'], x['name'])))
manifest = dict(schema='afc-west-logo-review-v1', as_of='2026-12-27',
                regional_sha256=digest((here/'../regional.json').read_bytes()),
                integration_commit=integration['commit'], terms=read('terms.json'),
                catalogue='catalogue.json', baseline_crests=len(baseline), baseline_logos=len(logos),
                entities=rows)
assert all(x['declared'] in manifest['terms']['declarations'] for x in commons.values())
output('manifest.json', json.dumps(manifest, ensure_ascii=False, sort_keys=True, indent=1)+'\n')
for kind, keys in [('clubs', clubs), ('competitions', rows.keys()-clubs.keys())]:
    print(kind, len(keys), dict(Counter(rows[k]['state'] for k in keys)))
print(len(paths), 'files,', len(gaps), 'gaps,', len(venues), 'venue observations')
