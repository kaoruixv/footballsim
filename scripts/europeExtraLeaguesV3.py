"""Private v3 UEFA domestic fixtures. Run from repository root with Python 3.

    python3 -B scripts/europeExtraLeaguesV3.py CSV_DIRECTORY [--check]

Use the Football-Data snapshot and dated club and league web pages described in
europeExtraLeagues.md. Output includes replacements for documented corrections. V2 regular seasons stay immutable.
"""

import argparse
from collections import Counter
from datetime import datetime
import json
from pathlib import Path
import re

from europeExtraLeagues import CUTOFF, MAIN, club_ids, read_scores


ENGINE = Path('src/engine/club')
ANCHORS = ('2026-01-01', '2026-07-01')
REPEATED = {'SC0':'SCO.1', 'SC1':'SCO.2', 'SC2':'SCO.3', 'SC3':'SCO.4',
            'SWZ':'SUI.1', 'IRL':'IRL.1'}
POST_SPLIT = {
    # (source file, first possible split day, sizes and meetings per pair)
    'AUT.1': ('AUT', '2026-03-09', [(6, 2), (6, 2)]),
    'BEL.1': ('B1', '2026-03-23', [(6, 2), (6, 2), (4, 2)]),
    'DEN.1': ('DNK', '2026-03-02', [(6, 2), (6, 2)]),
    'GRE.1': ('G1', '2026-03-23', [(4, 2), (4, 2), (6, 2)]),
    'SCO.1': ('SC0', '2026-04-19', [(6, 1), (6, 1)]),
    'SUI.1': ('SWZ', '2026-04-19', [(6, 1), (6, 1)]),
    'FIN.1': ('FIN', '2026-09-01', [(6, 2), (6, 1)]),
}
LOCAL_NAMES = {
    'Ayr':'Ayr United', 'Inverness C':'Inverness Caledonian Thistle',
    'Servette':'Servette FC', 'Zurich':'Zuerich', 'Bohemians':'Bohemians Dublin',
    'Drogheda':'Drogheda United FC', 'Dundalk':'Dundalk FC', 'Galway':'Galway United FC',
    'Shamrock Rovers':'Shamrock', 'Sligo Rovers':'Sligo Rovers FC', 'Waterford':'Waterford FC',
}


def opening(code, anchor):
    path = Path('club-data/c0-18') / anchor / 'core' / (code+'.json')
    pack = json.loads(path.read_text())
    if pack['competition'] != code or pack['start'] != anchor or pack.get('scheduled'):
        raise ValueError(f'Unexpected calendar for {code} at {anchor}')
    return pack


def source(directory, feed, anchor):
    if feed in MAIN or feed.startswith('SC'):
        season = '2526' if anchor == ANCHORS[0] else '2627'
        return read_scores(directory / f'{season}-{feed}.csv', 'main')
    return read_scores(directory / f'{feed}.csv', 'extra')


def resolved(pack, rows):
    renamed = [(date, LOCAL_NAMES.get(home, home), LOCAL_NAMES.get(away, away), hg, ag)
               for date, home, away, hg, ag in rows]
    mapping = club_ids(pack, renamed)
    return sorted([[date, mapping[home], mapping[away], hg, ag]
                   for date, home, away, hg, ag in renamed])


def opening_games(pack):
    return [[r['date'], r['home'], r['away'], r['hg'], r['ag']] for r in pack['results'] if r['counts']]


def check_games(key, matches):
    bookings = set()
    for date, home, away, hg, ag in matches:
        if home == away or not (0 <= hg <= 99 and 0 <= ag <= 99):
            raise ValueError(f'{key}: invalid match on {date}')
        for club in home, away:
            if (date, club) in bookings:
                raise ValueError(f'{key}: club booked twice on {date}')
            bookings.add((date, club))


def repeated(directory):
    ledger = {}
    for feed, code in REPEATED.items():
        legs = 3 if code in ('SCO.1', 'SUI.1') else 4
        for anchor in ANCHORS:
            pack = opening(code, anchor)
            key = code + '/' + pack['season']
            if code == 'IRL.1':
                # Exclude the promotion playoff against UCD on November 7.
                until = '2026-11-01' if anchor == ANCHORS[1] else ANCHORS[1]
            elif anchor == ANCHORS[0]:
                until = POST_SPLIT[code][1] if code in POST_SPLIT else ANCHORS[1]
            else:
                until = '2027-01-01'
            rows = [r for r in source(directory, feed, anchor) if anchor <= r[0] < until]
            new = resolved(pack, rows)
            if code == 'IRL.1' and anchor == ANCHORS[0]:
                if new != sorted(opening_games(opening(code, ANCHORS[1]))):
                    raise ValueError('Irish first half differs from the July snapshot')
            ledger.setdefault(key, []).extend(new)
            games = opening_games(pack) + new
            check_games(key, games)
            pairings = Counter(tuple(sorted(game[1:3])) for game in games)
            venues = Counter(tuple(game[1:3]) for game in games)
            if max(pairings.values()) > legs or max(venues.values()) > 2:
                raise ValueError(f'{key}: invalid home-and-away quota')
            if (anchor == ANCHORS[0]) == (code != 'IRL.1'):
                size = len(pack['clubs'])
                if len(games) != legs * size * (size - 1) // 2:
                    raise ValueError(f'{key}: incomplete regular season')
    return ledger


def czech_phase(directory, year, stage):
    # Chance Liga uses season end years. Read only the selected schedule,
    # excluding the separate live scoreboard and unplayed fixtures.
    pack = opening('CZE.1', ANCHORS[year-2026])
    teams = {c['name']: k for k,c in pack['clubs'].items()}
    aliases = {'1.FC Slovácko':'1. FC Slovácko', 'Bohemians Praha 1905':'FC Bohemians 1905 Praha',
               'FC Viktoria Plzeň':'Viktoria Plzeň'}
    page = (directory/f'cz-{year}-{stage}.html').read_text().split('schedule__content')[-1]
    matches = []
    for row in page.split('class="game"')[1:]:
        score = re.search(r'class="score"><a [^>]+>(\d+):(\d+)</a>', row)
        if not score:
            continue
        names = re.findall(r'class="team [^"]+">\s*<a [^>]+>\s*<span class="hidden-xs">([^<]+)',row)
        date = datetime.strptime(re.search(r'(\d\d/\d\d/\d{4})',row)[1],'%d/%m/%Y').date().isoformat()
        home,away = [teams[aliases.get(name,name)] for name in names]
        matches.append([date,home,away,*map(int,score.groups())])
    if len(matches) != {(2026,'all'):240, (2026,2):15, (2026,4):15, (2027,1):142}[year,stage]:
        raise ValueError(f'Unexpected Czech source revision {year}/{stage}')
    check_games('CZE.1',matches)
    return sorted(matches)


def czech_results(directory, previous, regular, splits):
    for year, stage, key in [(2026,'all','CZE.1/2025-26'),(2027,1,'CZE.1/2026-27')]:
        opening_rows = opening_games(opening('CZE.1',ANCHORS[year-2026])) + previous.get(key,[])
        actual = czech_phase(directory,year,stage)
        if not all(row in actual for row in opening_rows):
            raise ValueError(f'{key}: disagreement with earlier scores')
        regular[key] = [row for row in actual if row not in opening_rows]
    # The middle four play knockout ties outside the two round-robin groups.
    splits['CZE.1/2025-26'] = sorted(czech_phase(directory,2026,2)+czech_phase(directory,2026,4))


# Russian-language team labels in the original calendar. No fuzzy matching.
RUSSIAN_CLUBS = {
    'Акрон': '3070282eedbbf5cd3f7a',
    'Ахмат': 'e2c0a4537fde0592f2a0',
    'Балтика': '79b4e4b04d5d0575bf69',
    'Динамо Махачкала': 'd57e7870624952b99c97',
    'Динамо Москва': '8588537a95842e76b54a',
    'Зенит': '6b2d78d61899b45f632c',
    'Краснодар': '20c6167e9f1b2d1395b0',
    'Крылья Советов': '78bc0ebdf5263d54786b',
    'Локомотив': '97eb4678123859ba439d',
    'Оренбург': '97d60c0f85a5da2a2630',
    'Родина Москва': '69f279875aa326562e88',
    'Ростов': 'cc8510611e074a2f73b0',
    'Рубин': 'bf98bc631d661fac3798',
    'Спартак': 'a337f8b29ad5b7afaf02',
    'Факел': '0e63e039b5db6eb5870f',
    'ЦСКА': 'c884a24daefd0523aefa',
}


def russian_season(source, prior):
    # The published calendar embeds completed SportsEvent facts as JSON-LD.
    pack = opening('RUS.1', ANCHORS[1])
    if set(RUSSIAN_CLUBS.values()) != set(pack['clubs']):
        raise ValueError('Russian club membership changed')
    games = []
    for script in re.findall(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>',
                             source.read_text(), re.S):
        calendar = json.loads(script)
        for event in calendar.get('itemListElement', []):
            game = event.get('item')
            if not isinstance(game, dict) or game.get('@type') != 'SportsEvent':
                continue
            fields = {r['name']: r['value'] for r in game.get('additionalProperty', [])}
            day = game['startDate'][:10]
            if fields.get('matchStatus') != 'Матч окончен' or not ANCHORS[1] <= day <= '2026-12-28':
                continue
            home = RUSSIAN_CLUBS[game['homeTeam']['name']]
            away = RUSSIAN_CLUBS[game['awayTeam']['name']]
            games.append([day, home, away, fields['homeTeamScore'], fields['awayTeamScore']])
    check_games('RUS.1/2026-27', games)
    if len(games) != 136 or len({tuple(g[1:3]) for g in games}) != 136:
        raise ValueError('Expected 17 Russian rounds')
    if set(Counter(cid for g in games for cid in g[1:3]).values()) != {17}:
        raise ValueError('Unbalanced opening schedule')
    current = {(home, away): [d, hg, ag] for d, home, away, hg, ag in games}
    corrections = []
    for day, h, a, hg, ag in prior:
        actual = current[h, a]
        if actual != [day, hg, ag]:
            corrections.append(actual)
    # These two results were independently verified with the club's own
    # match reports. Do not silently accept any new conflict on refresh.
    if sorted(corrections) != [['2026-08-23', 3, 1], ['2026-12-06', 1, 3]]:
        raise ValueError('Unexpected Russian calendar disagreement')
    return sorted(games)


# Names printed in the Ukrainian Premier League's own matchday calendar.
UPL_NAMES = {
    'Буковина': "Bukovyna",
    'Верес': "NK Veres Rivne",
    'Динамо': "FC Dynamo Kyiv",
    'Епіцентр': "Epitsentr",
    'Зоря': "FK Zorya Luhansk",
    'Карпати': "FC Karpaty Lviv",
    'Колос': "Kolos Kovalivka",
    'Кривбас': "FC Kryvbas Kryvyi Rih",
    'Кудрівка': "Kudrivka",
    'ЛНЗ': "LNZ Cherkasy",
    'Лівий Берег': "Livyi Bereh Kyiv",
    'Оболонь': "FC Obolon Kyiv",
    'Полісся': "Polissya Zhytomyr",
    'Харків': "FC Kharkiv",
    'Чорноморець': "Ch. Odesa",
    'Шахтар': "FC Shakhtar Donetsk",
    'Металіст 1925': "Metalist'25",
    'Олександрія': "Olexandrija",
    'Полтава': "Poltava",
    'Рух': "Ruch",
}


def ukrainian_season(file, anchor, prior):
    pack = opening('UKR.1', anchor)
    matches = []
    for section in file.read_text().split('<div class="tour-date">')[1:]:
        date = section.split('</div>')[0]
        if not re.fullmatch(r'\d\d\.\d\d\.\d{4}', date):
            continue
        day = datetime.strptime(date, '%d.%m.%Y').date().isoformat()
        for game in section.split('<div class="tour-match">')[1:]:
            # Scheduled or suspended pairings have a dash instead of a score.
            block = game.split('<div class="resualt">')[1].split('</div>')[0]
            score = re.search(r'<a [^>]+>\s*(\d+)\s*:\s*(\d+)\s*</a>', block)
            if not score or day > '2026-12-28':
                continue
            names = re.findall(r'<div class="team (?:first|second)-team">\s*<div class="logo">.*?</div>\s*([^<]+?)\s*</div>', game)
            home, away = [UPL_NAMES[name] for name in names[:2]]
            matches.append([day, home, away, *map(int, score.groups())])
    rows = resolved(pack, matches)
    check_games('UKR.1', rows)
    by_pair = {(h, a): [d, hg, ag] for d, h, a, hg, ag in rows}
    if len(by_pair) != len(rows):
        raise ValueError('Duplicate Ukrainian pairing')
    if anchor == ANCHORS[0]:
        if len(rows) != 240 or sorted(opening_games(pack)) != [r for r in rows if r[0] < anchor]:
            raise ValueError('Ukrainian season disagrees with the January snapshot')
    else:
        # The November 21 interruption was an interim score, not a result.
        unmatched = [r for r in prior if by_pair.get(tuple(r[1:3])) != [r[0], *r[3:]]]
        if len(rows) != 123 or unmatched != [['2026-11-21', 'ea749e39a22807090052', '810d54617fe8561b4ece', 0, 1]]:
            raise ValueError('Unexpected Ukrainian calendar disagreement')
    return [r for r in rows if r[0] >= anchor]


def check_split(key, pack, regular, splits, phases):
    # Require each split group to equal the corresponding part of the actual
    # table. Where teams tie on points at the boundary, require a manual audit.
    points = Counter()
    for date, home, away, hg, ag in regular:
        points[home] += 3 if hg > ag else int(hg == ag)
        points[away] += 3 if ag > hg else int(hg == ag)
    if set(points) != set(pack['clubs']):
        raise ValueError(f'{key}: incomplete table')
    check_games(key, regular + splits)
    ranking = [club for club, total in points.most_common()]
    if min(r[0] for r in splits) <= max(r[0] for r in regular):
        raise ValueError(f'{key}: phase overlap')
    offset = 0
    for size, legs in phases:
        group = set(ranking[offset:offset+size])
        offset += size
        if offset < len(ranking) and points[ranking[offset-1]] == points[ranking[offset]]:
            raise ValueError(f'{key}: tied clubs across group boundary')
        games = [(home, away) for d, home, away, hg, ag in splits if home in group or away in group]
        if len(set(games)) != len(games) or any(h not in group or a not in group for h,a in games):
            raise ValueError(f'{key}: overlapping split groups or repeated home fixture')
        pairs = Counter(tuple(sorted(game)) for game in games)
        if len(pairs) != size * (size - 1) // 2 or set(pairs.values()) != {legs}:
            raise ValueError(f'{key}: incomplete split phase')
    if offset != len(ranking):
        raise ValueError(f'{key}: uncovered clubs')


def split_scores(directory, regular):
    results = {}
    for code, (feed, start, phases) in POST_SPLIT.items():
        anchor = ANCHORS[1] if code == 'FIN.1' else ANCHORS[0]
        pack = opening(code, anchor)
        key = code + '/' + pack['season']
        if CUTOFF.get(key, start) != start:
            raise ValueError(f'Inconsistent phase boundary {key}')
        until = '2026-11-09' if code == 'FIN.1' else ANCHORS[1]
        rows = [r for r in source(directory, feed, anchor) if start <= r[0] < until]
        if code == 'FIN.1':
            # The two Jaro–PK-35 promotion/relegation legs overlap the top group.
            rows = [r for r in rows if 'PK-35' not in r[1:3]]
        if code == 'BEL.1':
            # Verified by the home club, see the provenance note.
            rows.append(('2026-05-03', 'Dender', 'RAAL La Louviere', 2, 1))
        results[key] = resolved(pack, rows)
        check_split(key, pack, opening_games(pack) + regular[key], results[key], phases)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    prior = json.loads((ENGINE / 'extraLeagueScores.json').read_text())
    regular = repeated(args.directory)
    key = 'RUS.1/2026-27'
    regular[key] = russian_season(args.directory / 'rus-rounds.html', prior[key])
    # Rayo–Athletic was suspended after kickoff and finished on December 9.
    # Only the completion date may reveal the final result to the game.
    key = 'ESP.1/2026-27'
    old = json.loads((ENGINE / 'startResults.json').read_text())[key]
    correction = ['2026-12-09', 'd0526a0e5e78f5c686e7', '3684f39506774935461a', 0, 5]
    if ['2026-10-10', *correction[1:]] not in old:
        raise ValueError('Unexpected original date for Rayo–Athletic')
    regular[key] = [correction]
    regular['UKR.1/2025-26'] = ukrainian_season(
        args.directory / 'ukr-428-calendar.html', ANCHORS[0], [])
    key = 'UKR.1/2026-27'
    regular[key] = ukrainian_season(args.directory / 'ukr-scores.html', ANCHORS[1], prior[key])
    split = split_scores(args.directory, {**prior, **regular})
    czech_results(args.directory, prior, regular, split)
    for filename, rows in [('extraLeagueScoresV3.json', regular), ('splitLeagueScoresV3.json', split)]:
        path = ENGINE / filename
        if args.check:
            if json.loads(path.read_text()) != rows:
                raise ValueError(f'Inconsistent score import for {filename}')
        else:
            path.write_text(json.dumps(rows, sort_keys=True, separators=(',', ':')) + '\n')
        print(filename, len(rows), 'seasons', sum(map(len, rows.values())), 'scores')


if __name__ == '__main__':
    main()
