"""Stage the private club research build for local use. Never copy raw inputs."""
import csv
import sqlite3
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
src = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root.parent / f'club-{version}' / 'club-c0' / 'build'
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
        raise ValueError(f'Invalid or out-of-period {version} data in {where}')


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
badges = unique((r['club_id'], r) for r in records('c05-badge.csv'))
db = sqlite3.connect((src / 'club-c0.sqlite3').as_uri() + '?mode=ro', uri=True)
db.row_factory = sqlite3.Row
new_badges = unique((a['club_id'], a) for a in db.execute('SELECT * FROM c06_badge'))
check(not badges.keys() & new_badges.keys(), 'duplicate badge IDs')
badges.update(new_badges)
copied = set()


def evidence(start, clubs):
    result, seen = {}, set()
    def add(club, player, day, source, **extra):
        check(club in clubs and before(day, start) and player.strip(), (club, day))
        result.setdefault(club, []).append(dict(player=player, lastSeen=day, position=None,
                                                source=source, **extra))

    for a in db.execute('''SELECT * FROM c05_history WHERE start=? AND edition_status='member'
                           ORDER BY club_id,tm_player''', (start,)):
        ident = a['tm_player']
        check(ident.isdigit() and ident not in seen and a['decision']=='latest', ident)
        seen.add(ident)
        add(a['club_id'], a['player'], a['played_on'], 'Transfermarkt', providerId=ident,
            matchId=a['game_id'], laterMove=bool(a['later_move_reference']))
        result[a['club_id']][-1]['position'] = a['position']
    for a in db.execute('SELECT * FROM c05_efl WHERE start=? ORDER BY club_id,category,entry_no', (start,)):
        add(a['club_id'], a['player'], a['issued'],
            'EFL senior list' if a['category']=='senior' else 'EFL U21 contract')
    for a in db.execute('''SELECT * FROM c05_official WHERE start=? AND kind!='discipline_only'
                           ORDER BY club_id,evidence_date,player''', (start,)):
        add(a['club_id'], a['player'], a['evidence_date'], 'Match report')
    print(start, len(seen), 'dated domestic player observations')
    return result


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
    elif club in badges and not row['crest']:
        if club not in copied:
            content = (src.parent / ('c06/badges' if club in new_badges else 'c05/evidence/badges') / (club+'.png')).read_bytes()
            check(hashlib.sha256(content).hexdigest() == badges[club]['sha256'], club)
            target = out / 'crests' / (club+'.png')
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
            copied.add(club)
        info['crest'] = 'png'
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
    observations = evidence(start, rows)
    additions = unique((a['club_id'], a) for a in records('c05-clubelo.csv') if a['start']==start)
    strength = unique((a['club_id'], a) for a in db.execute('SELECT club_id,clubelo_close,ef_date,ef_rating AS ef_post,estimate AS estimated_clubelo FROM c06_strength WHERE start=?', (start,)))
    for club, a in strength.items():
        row = rows[club]
        if a['ef_post'] is not None:
            check(before(a['ef_date'], start), club)
            row.update(elofootballDate=a['ef_date'], elofootballNative=a['ef_post'],
                       datedScaleEstimate=a['estimated_clubelo'] if row['providerRating'] is None else None)
        if club in additions:
            check(before(additions[club]['observed_date'], start) and int(additions[club]['elo'])==a['clubelo_close'], club)
            row.update(datedScaleEstimate=None, seasonScaleEstimate=None, simulationSeed=None, seedMethod=None)
    available = squads(start, rows)
    seasonal = unique((r['club'], int(r['estimatedElo'])) for r in estimates if r['start'] == start)
    ratings, members, result_ids = {}, set(), set()
    for ident, row in rows.items():
        check(re.fullmatch('[a-f0-9]{20}', ident) and (ident in additions or seasonal.get(ident) == row['seasonScaleEstimate']), ident)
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
            # Two July packs use a competition-specific display name for the same ID.
            aliases = {('ARM.2','7777ed98f77c33fa22ad'): ('FC Avshar/Ararat','Araks (Ararat)'),
                       ('AZE.2','6dcee64debd99f818dea'): ('Gäncäbasar (Gäncä)','FC Cäbrayıl')}
            names = (clubs[club]['name'], row['name'])
            if names[0] != names[1]:
                check(start == '2026-07-01' and aliases.get((code, club)) == names, path)
                review.add(club)
            check(all(clubs[club].get(k) == row[v] for k,v in [ ('elo','providerRating'),
                  ('eloDate','providerDate'), ('eloSource','providerSource')]), path)
            if club in additions:
                item = additions[club]
                clubs[club].update(elo=int(item['elo']), eloDate=item['observed_date'],
                                   eloSource='clubelo_previous_close', eloLabel=item['label'], eloMarker='')
            members.add(club)
            clubs[club]['profile'] = profile(row, start, available.get(club))
            observed = f'{start}/detail/{club}.json'
            if club not in details and ((src / observed).is_file() or club in observations):
                data = read(observed) if (src / observed).is_file() else dict(
                    asOf=start, club=club, registrationVerified=False, evidence=[])
                data['evidence'].extend(observations.get(club, []))
                check(data['asOf'] == start and data['club'] == club and not data['registrationVerified']
                      and all(before(p['lastSeen'], start) for p in data['evidence']), observed)
                write(observed, data)
                details.add(club)
        pack['details'] = sorted(details.intersection(clubs))
        pack['estimates'] = {k: ratings[k] for k in clubs if k in ratings and clubs[k]['elo'] is None}
        if pack['tier'] == 1 and not code.startswith(('ENG.', 'SWE.')):
            for ident, club in clubs.items():
                reserve[ident] = dict(club, estimate=ratings[ident]) if ident in ratings else club
        entry['elo'] = sum(c['elo'] is not None for c in clubs.values())
        write(path, pack)
        entries[code] = {k: entry[k] for k in (*fields[:-1], 'teams', 'results', 'ties', 'elo')}
    check(members == rows.keys() and seasonal.keys() <= members, start)
    check(details == {f.stem for f in (src/start/'detail').glob('*.json')} | set(observations), start)
    write(f'{start}/reserve.json', dict(start=start, clubs=list(reserve.values())))
    write(f'{start}/index.json', dict(start=start, associations=associations, competitions=list(entries.values())))
    print(start, len(entries), 'competitions,', len(details), 'detail files')

# A saved preview can still need earlier background packs or UEFA reserves.
# Keep those inputs separate from new starts and exclude duplicate media.
legacy_folders = {'c0-2': 'club-integration', 'c0-3': 'club-c3a', 'c0-4': 'combined-qa',
                  'c0-5': 'verified-c05', 'c0-6': 'qa-cycle6', 'c0-7': 'qa-cycle7'}
for legacy, expected in manifest['legacy'].items():
    folder = legacy_folders[legacy]
    base = root.parent / folder / 'public' / 'clubs' / legacy
    if len(sys.argv) > 2:
        base = Path(sys.argv[2]) / legacy
    if not base.exists():
        # Re-use a previously verified legacy cache on subsequent imports.
        base = release / 'legacy' / legacy
    if not base.exists():
        raise FileNotFoundError(f'Provide a prepared {legacy} directory for legacy saves. See C07-INTEGRATION-QA.md.')
    for start in ('2026-01-01', '2026-07-01'):
        source = base / start
        if legacy == 'c0-7':
            # C0.7 saves also retain their catalogue and on-demand player evidence.
            paths = sorted(p for p in source.rglob('*.json') if p.is_file())
        else:
            paths = [source / 'reserve.json', *sorted((source / 'core').glob('*.json'))]
        for path in paths:
            target = out / 'legacy' / legacy / path.relative_to(base)
            target.parent.mkdir(exist_ok=True, parents=True)
            target.write_bytes(path.read_bytes())
    check(fingerprint(out / 'legacy' / legacy) == expected, legacy)

# Pin the complete reviewed output, including club/player joins and omitted files.
actual = {d.name: fingerprint(d) for d in sorted(out.iterdir()) if d.name != 'legacy'}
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
