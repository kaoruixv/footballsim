"""Stage the private C0.2 research build for local use. Never copy raw inputs."""
import csv
import json
import re
import sys
from pathlib import Path
from datetime import date

root = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1]) if len(sys.argv) > 1 else root.parent / 'club-c0-2' / 'build'
out = root / 'public' / 'clubs' / 'c0-2'


def read(path):
    return json.loads((src / path).read_text(encoding='utf8'))


def write(path, value):
    target = out / path
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':'), sort_keys=True), encoding='utf8')


def records(name):
    with (src / name).open(encoding='utf-8-sig', newline='') as file:
        return list(csv.DictReader(file))


def check(ok, where):
    if not ok:
        raise ValueError(f'Invalid or out-of-period C0.2 data in {where}')


associations = {r['code']: r['association'] for r in records('coverage.csv')}
check(len(associations) == 55, 'coverage')
estimates = records('estimated-elo.csv')
for start in ('2026-01-01', '2026-07-01'):
    index = read(f'{start}/index.json')
    check(index['start'] == start and not index['productionEnabled'], start)
    ratings = {r['club']: int(r['estimatedElo']) for r in estimates if r['start'] == start}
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
            check(date.fromisoformat(result['date']) < date.fromisoformat(start), path)
        for game in pack.get('scheduled', []):
            check(set(game) <= {'home', 'away', 'date', 'round'} and game['date'] >= start, path)
        for club in clubs:
            check(re.fullmatch('[a-f0-9]{20}', club) and clubs[club]['id'] == club, path)
            observed = f'{start}/detail/{club}.json'
            if club not in details and (src / observed).is_file():
                data = read(observed)
                check(data['asOf'] == start and data['club'] == club and not data['registrationVerified']
                      and all(p['lastSeen'] < start for p in data['evidence']), observed)
                write(observed, data)
                details.add(club)
        pack['details'] = sorted(details.intersection(clubs))
        pack['estimates'] = {k: ratings[k] for k in clubs if k in ratings and clubs[k]['elo'] is None}
        if pack['tier'] == 1 and not code.startswith(('ENG.', 'SWE.')):
            for ident, club in clubs.items():
                reserve[ident] = dict(club, estimate=ratings[ident]) if ident in ratings else club
        write(path, pack)
        entries[code] = {k: entry[k] for k in (*fields[:-1], 'teams', 'results', 'ties', 'elo')}
    write(f'{start}/reserve.json', dict(start=start, clubs=list(reserve.values())))
    write(f'{start}/index.json', dict(start=start, associations=associations, competitions=list(entries.values())))
    print(start, len(entries), 'competitions,', len(details), 'detail files')
