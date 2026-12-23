"""Stage the private C0.3 research build for local use. Never copy raw inputs."""
import csv
import hashlib
import json
import re
import sys
import tempfile
from pathlib import Path
from datetime import date

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / 'src/club/release.json').read_text())
version = manifest['version']
if not re.fullmatch('c[0-9]+-[0-9]+', version):
    raise ValueError('Invalid release name')
src = Path(sys.argv[1]) if len(sys.argv) > 1 else root.parent / f'club-{version}' / 'build'
release = root / 'public' / 'clubs' / version
release.parent.mkdir(parents=True, exist_ok=True)
stage = tempfile.TemporaryDirectory(dir=release.parent)
out = Path(stage.name) / release.name


def unique(pairs):
    result = {}
    for key, value in pairs:
        check(key not in result, f'duplicate key {key}')
        result[key] = value
    return result


def read(path):
    return json.loads((src / path).read_text(encoding='utf8'), object_pairs_hook=unique)


def write(path, value):
    target = out / path
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_text(json.dumps(value, allow_nan=False, ensure_ascii=False, separators=(',', ':'), sort_keys=True), encoding='utf8')


def records(name):
    with (src / name).open(encoding='utf-8-sig', newline='') as file:
        return list(csv.DictReader(file))


def check(ok, where):
    if not ok:
        raise ValueError(f'Invalid or out-of-period C0.3 data in {where}')


def before(day, cutoff):
    return date.fromisoformat(day) < date.fromisoformat(cutoff)


def fingerprint(folder):
    digest = hashlib.sha256()
    for path in sorted(p for p in folder.rglob('*') if p.is_file()):
        digest.update(path.relative_to(folder).as_posix().encode('utf8') + b'\0')
        digest.update(hashlib.sha256(path.read_bytes()).digest())
    return digest.hexdigest()


def squads(start, clubs):
    players, available = set(), {}
    for path in sorted((src / start / 'roster-references').glob('*.json')):
        data = read(path)
        club = path.stem
        check(club in clubs and data['club'] == club and data['start'] == start
              and data['registrationVerifiedAtStart'] is False, path)
        # Undated FM lists are deliberately excluded, even for clubs with no dated rows.
        groups = {}
        for key, fields in [('seniorRegistrations', ('player', 'homegrown')),
                            ('gameDatabase', ('id', 'player', 'positions', 'nationality', 'birthDate'))]:
            rows = data[key]
            if not rows:
                continue
            day = rows[0]['observedDate']
            check(before(day, start) and len({r['source'] for r in rows}) == 1, path)
            seen = set()
            for r in rows:
                check(r['player'].strip() and r['observedDate'] == day, path)
                if key == 'gameDatabase':
                    check(r['id'].isdigit() and r['id'] not in players and before(r['birthDate'], day), path)
                    players.add(r['id'])
                else:
                    check(r['rawName'] not in seen and isinstance(r['homegrown'], bool), path)
                    seen.add(r['rawName'])
            groups[key] = dict(date=day, source=rows[0]['source'],
                               players=[{k:r[k] for k in fields} for r in rows])
        if groups:
            write(f'{start}/squad/{club}.json', dict(start=start, club=club, **groups))
            available[club] = 'senior' if 'seniorRegistrations' in groups else 'reference'
    print(start, len(available), 'dated squads,', len(players), 'FC26 players')
    return available


crests = unique((r['club'], r) for r in records('crest-assets.csv'))
review = {r[k] for r in records('crest-identity-review.csv') for k in ('requestedClub', 'linkedClub')}
copied = set()


def profile(row, start, squad):
    club = row['club']
    native = row['elofootballNative']
    check((native is None and not row['elofootballDate'] and row['datedScaleEstimate'] is None)
          or (native is not None and before(row['elofootballDate'], start)), club)
    info = {k:row[k] for k in ('elofootballDate', 'elofootballNative', 'datedScaleEstimate',
                              'seasonScaleEstimate', 'simulationSeed', 'seedMethod') if row[k] is not None}
    if squad:
        info['squad'] = squad
    if club in review:
        info['identityReview'] = True
    elif row['crest']:
        asset = crests[club]
        ext = asset['format']
        check(ext in ('svg','png') and row['crest'] == asset['file'] == f'input/crest-files/{club}.{ext}', club)
        if club not in copied:
            content = (src.parent / asset['file']).read_bytes()
            check(len(content) == int(asset['bytes']) and hashlib.sha256(content).hexdigest() == asset['sha256'], club)
            target = out / 'crests' / f'{club}.{ext}'
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
            copied.add(club)
        info['crest'] = ext
    return info


associations = unique((r['code'], r['association']) for r in records('coverage.csv'))
check(len(associations) == 55, 'coverage')
estimates = records('estimated-elo.csv')
for start in ('2026-01-01', '2026-07-01'):
    index = read(f'{start}/index.json')
    check(index['start'] == start and not index['productionEnabled'], start)
    enrichment = read(f'{start}/club-enrichment.json')
    check(enrichment['start'] == start and not enrichment['productionEnabled'], start)
    rows = unique((r['club'], r) for r in enrichment['clubs'])
    available = squads(start, rows)
    seasonal = unique((r['club'], int(r['estimatedElo'])) for r in estimates if r['start'] == start)
    ratings, members, result_ids = {}, set(), set()
    for ident, row in rows.items():
        check(re.fullmatch('[a-f0-9]{20}', ident) and seasonal.get(ident) == row['seasonScaleEstimate'], ident)
        if row['providerRating'] is None:
            for key in ('datedScaleEstimate', 'seasonScaleEstimate', 'simulationSeed'):
                if row[key] is not None:
                    ratings[ident] = row[key]
                    break
    entries, details, reserve = {}, set(), {}
    for entry in index['competitions']:
        code = entry['competition']
        check(re.fullmatch(r'[A-Z]{3,4}(?:\.[\w-]+)+', code) and code not in entries, code)
        path = f'{start}/core/{code}.json'
        pack = read(path)
        fields = ('competition', 'season', 'status', 'title', 'tier', 'start')
        check(all(entry[k] == pack[k] for k in fields) and entry['file'] == path
              and pack['start'] == start and pack['releaseReady'] is False, path)
        clubs = pack['clubs']
        check(len(clubs) == entry['teams'] and len(pack['results']) == entry['results'], path)
        for result in pack['results']:
            check(before(result['date'], start) and result['id'] not in result_ids
                  and result['home'] in clubs and result['away'] in clubs and result['home'] != result['away'], path)
            result_ids.add(result['id'])
        for game in pack.get('scheduled', []):
            check(set(game) <= {'home', 'away', 'date', 'round'} and not before(game['date'], start)
                  and game['home'] in clubs and game['away'] in clubs and game['home'] != game['away'], path)
        for club in clubs:
            check(re.fullmatch('[a-f0-9]{20}', club) and clubs[club]['id'] == club, path)
            row = rows[club]
            check(all(clubs[club].get(k) == row[v] for k,v in [('name','name'), ('elo','providerRating'),
                  ('eloDate','providerDate'), ('eloSource','providerSource')]), path)
            members.add(club)
            clubs[club]['profile'] = profile(row, start, available.get(club))
            observed = f'{start}/detail/{club}.json'
            if club not in details and (src / observed).is_file():
                data = read(observed)
                check(data['asOf'] == start and data['club'] == club and not data['registrationVerified']
                      and all(before(p['lastSeen'], start) for p in data['evidence']), observed)
                write(observed, data)
                details.add(club)
        pack['details'] = sorted(details.intersection(clubs))
        pack['estimates'] = {k: ratings[k] for k in clubs if k in ratings and clubs[k]['elo'] is None}
        if pack['tier'] == 1 and not code.startswith(('ENG.', 'SWE.')):
            for ident, club in clubs.items():
                reserve[ident] = dict(club, estimate=ratings[ident]) if ident in ratings else club
        write(path, pack)
        entries[code] = {k: entry[k] for k in (*fields[:-1], 'teams', 'results', 'ties', 'elo')}
    check(members == rows.keys() and seasonal.keys() <= members, start)
    check(details == {f.stem for f in (src/start/'detail').glob('*.json')}, start)
    write(f'{start}/reserve.json', dict(start=start, clubs=list(reserve.values())))
    write(f'{start}/index.json', dict(start=start, associations=associations, competitions=list(entries.values())))
    print(start, len(entries), 'competitions,', len(details), 'detail files')

# Pin the complete reviewed output, including club/player joins and omitted files.
actual = {d.name: fingerprint(d) for d in sorted(out.iterdir())}
if actual != manifest['sha256']:
    raise ValueError('Release differs from reviewed manifest: ' + json.dumps(actual))

# Only replace an earlier generated release after both dates validate.
backup = Path(stage.name) / 'previous'
if release.exists():
    release.rename(backup)
try:
    out.rename(release)
except OSError:
    if backup.exists():
        backup.rename(release)
    raise
stage.cleanup()
print(len(copied), 'local crests')
