"""Refresh factual 2026 regular-season scores from locally supplied CSVs.

Run from repository root with python3 scripts/importStartResults.py CSV_DIRECTORY.
Input filenames are {season}-{division}.csv from
https://football-data.co.uk/mmz4281/{season}/{division}.csv, e.g.
https://football-data.co.uk/mmz4281/2627/E0.csv (checked 2026-12-29).
The source index at https://football-data.co.uk/data.php describes private use.
Only local match dates, mapped team IDs and full-time goals enter the calendar.
No odds, commentary, future fixtures, or unsourced results are imported.
"""

import csv
import json
from pathlib import Path
import re
import sys
import unicodedata
from collections import Counter
from datetime import datetime


# Only regular seasons with one home match per opponent. Exclude divisions
# with split phases, repeated pairings, playoffs and nonstandard schedules.
DIVISIONS = dict(
    E0='ENG.1', E1='ENG.2', E2='ENG.3', E3='ENG.4', EC='ENG.5',
    D1='GER.1', D2='GER.2', SP1='ESP.1', SP2='ESP.2', I1='ITA.1',
    I2='ITA.2', F1='FRA.1', F2='FRA.2', N1='NED.1', P1='POR.1', T1='TUR.1',
)
SEASONS = {'2526': '2026-01-01', '2627': '2026-07-01'}


# These names are resolved inside each division and season only.
ALIASES = {
    "Nott'm Forest": 'Forest', 'Lincoln':'Lincoln City', 'Exeter':'Exeter City',
    'Stevenage':'Stevenage FC', 'Milton Keynes Dons':'MK Dons', 'Accrington':'Accrington Stanl',
    'Barnet':'Barnet FC', 'Bristol Rvs':'Bristol Rovers', 'Crawley Town':'Crawley',
    'York':'York City', 'Rochdale':'Rochdale AFC', 'Sutton':'Sutton United', 'Fylde':'AFC Fylde',
    'Hornchurch':'AFC Hornchurch', 'Kidderminster':'Kidderminster Harriers FC',
    'Bayern Munich':'Bayern München', 'Ein Frankfurt':'Frankfurt', 'FC Koln':'Köln',
    "M'gladbach":'Gladbach', 'Schalke 04':'Schalke', 'Greuther Furth':'Fürth',
    'Kaiserslautern':'Lautern', 'Ath Bilbao':'Athletic Club', 'Ath Madrid':'Atlético',
    'Espanol':'Espanyol', 'Sociedad':'Real Sociedad', 'Vallecano':'Rayo Vallecano',
    'La Coruna':'Depor', 'Andorra':'FC Andorra', 'Ceuta':'CA Ceuta',
    'Sociedad B':'Real Sociedad B', 'Sp Gijon':'Gijon', 'Celta B':'RC Celta B',
    'Inter':'Internazionale', 'St Etienne':'Saint-Etienne', 'For Sittard':'Sittard',
    'AVS':'AVS Futebol', 'Estrela':'Estrela Amadora', 'Sp Braga':'Braga',
    'Sp Lisbon':'Sporting', 'Buyuksehyr':'Başakşehir', 'Goztep':'Göztepe', 'Amedspor':'Amed SK',
}


def normalize(name):
    name = unicodedata.normalize("NFD", name.lower().replace("ı", "i").replace("ø", "o"))
    return re.sub('[^a-z0-9]', '', name)


def resolve_clubs(clubs, rows):
    names = {row[key] for row in rows for key in ('HomeTeam', 'AwayTeam')}
    mapping = {}
    for name in sorted(names):
        candidates = set()
        for club_id, club in clubs.items():
            labels = {normalize(club.get(k) or '') for k in ('name', 'eloLabel', 'shortName')}
            if normalize(name) in labels or normalize(ALIASES.get(name, name)) in labels:
                candidates.add(club_id)
        if len(candidates) != 1:
            raise ValueError(f'Unresolved or ambiguous club: {name} {candidates}')
        mapping[name] = candidates.pop()
    if len(mapping) != len(clubs) or set(mapping.values()) != set(clubs):
        raise ValueError('League membership does not match the game catalogue')
    return mapping


def season_results(pack, file):
    with file.open(encoding='utf-8-sig', newline='') as source:
        rows = [r for r in csv.DictReader(source) if r.get('FTHG') and r.get('FTAG')]
    mapping = resolve_clubs(pack['clubs'], rows)
    # Check the earlier part of the season against the already shipped scores.
    previous = {(r['home'], r['away']): (r['hg'], r['ag']) for r in pack['results']}
    pairs = Counter(map(tuple, pack['remainingPairs']))
    scores = []
    for row in rows:
        day = datetime.strptime(row['Date'], '%d/%m/%Y').date().isoformat()
        pair = mapping[row['HomeTeam']], mapping[row['AwayTeam']]
        score = int(row['FTHG']), int(row['FTAG'])
        if day < pack['start']:
            if previous.pop(pair, None) != score:
                raise ValueError(f'{file.name}: opening results disagree at {day} {pair}')
        elif day < '2027-01-01':
            if pairs.pop(pair, None) != 1 or min(score) < 0:
                raise ValueError(f'{file.name}: unexpected result at {day} {pair}')
            scores.append([day, *pair, *score])
    if previous:
        raise ValueError(f'{file.name}: missing earlier matches {len(previous)}')
    return sorted(scores)


def main(directory):
    results = {}
    for division, code in DIVISIONS.items():
        for season, anchor in SEASONS.items():
            file = directory / f'{season}-{division}.csv'
            pack = json.loads((Path('club-data/c0-18') / anchor / 'core' / (code+'.json')).read_text())
            key = code + '/' + pack['season']
            scores = season_results(pack, file)
            results[key] = scores
            print(key, len(scores), scores[0][0], scores[-1][0])
    output = Path('src/engine/club/startResults.json')
    output.write_text(json.dumps(results, separators=(',', ':')) + '\n')
    print(len(results), 'league seasons,', sum(map(len, results.values())), 'scores')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
