"""Import public-domain OpenFootball results for new 2026 starts.

From the repo root: python3 scripts/europeLeagueImport.py CACHE_DIRECTORY --download
Then rerun without --download to rebuild offline. --audit compares the resulting
public rows to the separate local file, never using that file to supply results.

Sources (README License sections explicitly dedicate datasets to the public domain):
  https://github.com/openfootball/football.json#license
  https://github.com/openfootball/england#license
Use only completed regular-season matches. The JSON snapshot reaches September
20, the English Premier League text file October 12. New source revisions need
a new audit before use. This edition excludes 46 date disputes (listed below).
"""

import argparse
from collections import Counter
from datetime import datetime
import json
from pathlib import Path
import re
import unicodedata
from urllib.request import urlopen


REVISIONS = {
    'football.json': 'd2e7f3a19cc33c927bc094a6206e6251475cfa20',
    'england': 'cfb3b0c1c229263591b0cf8d6f95b5d8657d0c8d',
}
DIVISIONS = {
    'en.1':'ENG.1', 'en.2':'ENG.2', 'es.1':'ESP.1', 'fr.1':'FRA.1',
    'de.1':'GER.1', 'it.1':'ITA.1', 'it.2':'ITA.2', 'nl.1':'NED.1', 'pt.1':'POR.1',
}
ANCHORS = {'2025-26':'2026-01-01', '2026-27':'2026-07-01'}
ENGLAND = {
    '2025-26/3-league1.txt':'ENG.3',
    '2026-27/1-premierleague.txt':'ENG.1',
    '2026-27/2-championship.txt':'ENG.2',
}
OUTPUT = Path('src/engine/club/publicLeagueScores.json')

# Explicit per-catalogue aliases. Every mapped name must resolve to one ID and
# the whole division must map bijectively, including newly promoted teams.
ALIASES = {
    'Bolton Wanderers':'Bolton','Bradford City':'Bradford','Burton Albion':'Burton',
    'Cardiff City':'Cardiff','Doncaster Rovers':'Doncaster','Huddersfield Town':'Huddersfield',
    'Luton Town':'Luton','Mansfield Town':'Mansfield','Northampton Town':'Northampton',
    'Peterborough United':'Peterboro','Plymouth Argyle':'Plymouth','Rotherham United':'Rotherham',
    'Stockport County':'Stockport','Wigan Athletic':'Wigan','Wycombe Wanderers':'Wycombe',

    'Club Atlético de Madrid':'Atlético','RC Celta de Vigo':'Celta','RCD Espanyol de Barcelona':'Espanyol',
    'Rayo Vallecano de Madrid':'Rayo Vallecano','Real Betis Balompié':'Betis','Real Madrid CF':'Real Madrid',
    'Real Sociedad de Fútbol':'Real Sociedad','RC Deportivo La Coruña':'Depor','Real Racing Club de Santander':'Santander',
    'AS Monaco FC':'Monaco','Paris Saint-Germain FC':'Paris SG','RC Strasbourg Alsace':'Strasbourg',
    'Racing Club de Lens':'Lens','Stade Rennais FC 1901':'Rennes','1. FC Heidenheim 1846':'Heidenheim',
    'Borussia Mönchengladbach':'Gladbach','FC Bayern München':'Bayern München','FC St. Pauli 1910':'St Pauli',
    'SV Werder Bremen':'Werder','SV 07 Elversberg':'Elversberg','AC Pisa 1909':'Pisa','Atalanta BC':'Atalanta',
    'Bologna FC 1909':'Bologna','Hellas Verona FC':'Verona','Juventus FC':'Juventus','Parma Calcio 1913':'Parma',
    'AC Reggiana 1919':'Reggiana','Delfino Pescara':'Pescara','Mantova 1911 SSD':'Mantova','SSC Bari':'Bari',
    'US Avellino':'Avellino','AFC Ajax':'Ajax',"FC Twente '65":'Twente','NEC':'Nijmegen',
    'SBV Excelsior':'Excelsior','Telstar 1963':'Telstar','SC Cambuur-Leeuwarden':'Cambuur',
    'AVS':'AVS Futebol','CD Nacional':'Nacional','Casa Pia AC':'Casa Pia','GD Estoril Praia':'Estoril',
    'Sport Lisboa e Benfica':'Benfica','Sporting Clube de Braga':'Braga','Sporting Clube de Portugal':'Sporting',
    'Vitória Guimarães':'Guimaraes','Académico de Viseu FC':'Ac Viseu',
}

# Exclude unconfirmed dates, even where both sources agree on the score.
# Keys use the public source's nominal match date and home club within a
# regular round, where no team has two home games on the same day.
DATE_DISPUTES = {
    'ENG.3': {
        '2026-01-10': ['Burton Albion'],
        '2026-01-24': ['Lincoln City'],
        '2026-01-27': ['Port Vale FC'],
    },
    'ITA.2': {
        '2026-01-10': ['Mantova 1911 SSD', 'Calcio Padova'],
        '2026-01-17': ['Palermo FC', 'Delfino Pescara', 'Sampdoria'],
        '2026-01-24': ['Carrarese Calcio', 'FC Südtirol'],
        '2026-01-31': ['SSC Bari', 'Calcio Padova', 'AC Reggiana 1919'],
        '2026-02-07': ['Cesena FC', 'AC Monza'],
        '2026-02-10': ['US Avellino', 'Empoli FC'],
        '2026-02-14': ['US Avellino', 'SSC Bari', 'Empoli FC', 'AC Monza', 'Spezia Calcio'],
        '2026-02-21': ['Frosinone Calcio', 'Juve Stabia', 'AC Reggiana 1919'],
        '2026-02-28': ['US Catanzaro', 'Mantova 1911 SSD', 'AC Monza', 'Delfino Pescara', 'Sampdoria'],
        '2026-03-03': ['SSC Bari', 'Carrarese Calcio', 'Frosinone Calcio', 'Juve Stabia', 'Palermo FC'],
        '2026-03-07': ['Carrarese Calcio', 'US Catanzaro', 'Frosinone Calcio', 'Mantova 1911 SSD', 'Delfino Pescara'],
        '2026-03-14': ['Virtus Entella', 'Modena FC'],
        '2026-03-17': ['US Avellino', 'Carrarese Calcio', 'Frosinone Calcio', 'Delfino Pescara'],
    },
}


def normalize(name):
    folded = unicodedata.normalize("NFD", name.lower().replace("ı", "i").replace("ø", "o"))
    return re.sub('[^a-z0-9]', '', folded)


def identify(pack, rows):
    clubs = pack['clubs']
    teams = {r[key] for r in rows for key in ('team1', 'team2')}
    result = {}
    for name in sorted(teams):
        expected = normalize(ALIASES.get(name, name))
        matches = [cid for cid, club in clubs.items()
                   if expected in [normalize(club.get(k) or '') for k in ('eloLabel', 'name', 'shortName')]]
        if len(matches) != 1:
            raise ValueError(f'Unresolved or ambiguous club: {name}')
        result[name] = matches[0]
    if len(result) != len(clubs) or set(result.values()) != set(clubs):
        raise ValueError('League membership differs from the club catalogue')
    return result


def english_games(source, season):
    # OpenFootball TXT puts a date above each group and the full-time score
    # after the two team names. Ignore future pairings without a full-time score.
    date = None
    for line in source.splitlines():
        line = re.sub(r'^\d\d:\d\d\s+', '', line.strip())
        if re.fullmatch(r'[A-Z][a-z]+ [A-Z][a-z]+ \d+(?: \d{4})?', line):
            weekday, month, day, *year = line.split()
            month = datetime.strptime(month, '%b').month
            expected = int(season[:4]) + int(month < 7)
            if year and int(year[0]) != expected:
                raise ValueError(line)
            value = datetime(expected, month, int(day))
            if value.strftime('%a') != weekday:
                raise ValueError(line)
            date = value.date().isoformat()
        match = re.fullmatch(r'(.+?)\s+v\s+(.+?)\s+(\d+)-(\d+)(?: \(\d+-\d+\))?', line)
        if match:
            home, away, hg, ag = match.groups()
            yield {'team1': home, 'team2': away, 'date': date, 'score': {'ft': [int(hg), int(ag)]}}


def sources(directory, download):
    def read(repo, path):
        file = directory / (repo + '-' + path.replace('/', '-'))
        if download:
            url = f'https://raw.githubusercontent.com/openfootball/{repo}/{REVISIONS[repo]}/{path}'
            with urlopen(url, timeout=30) as response:
                file.write_bytes(response.read())
        return file.read_text(encoding='utf-8')

    for source, code in DIVISIONS.items():
        for season in ANCHORS:
            if source == 'it.2' and season == '2026-27':
                continue
            rows = json.loads(read('football.json', f'{season}/{source}.json'))['matches']
            yield code, season, [r for r in rows if r['round'] != 'Playoffs']
    for path, code in ENGLAND.items():
        season = path.split('/')[0]
        yield code, season, list(english_games(read('england', path), season))


def collect(directory, download):
    results = {}
    disputed = 0
    for code, season, rows in sources(directory, download):
        anchor = ANCHORS[season]
        pack = json.loads((Path('club-data/c0-18') / anchor / 'core' / (code+'.json')).read_text())
        if pack['season'] != season or pack['competition'] != code:
            raise ValueError('Incorrect club pack')
        mapping = identify(pack, rows)
        remaining = Counter(map(tuple, pack['remainingPairs']))
        scores = results.setdefault(code + '/' + season, {})
        for row in rows:
            date = row['date']
            score = row.get('score')
            if not (anchor <= date <= '2026-12-28' and isinstance(score, dict) and 'ft' in score):
                continue
            if row['team1'] in DATE_DISPUTES.get(code, {}).get(date, []):
                disputed += 1
                continue
            home, away = mapping[row['team1']], mapping[row['team2']]
            goals = score['ft']
            if remaining[home,away] != 1 or len(goals) != 2 or any(type(g) != int or g < 0 for g in goals):
                raise ValueError(f'Invalid regular-season score {code} {date}')
            fact = [date, home, away, *goals]
            if scores.setdefault((home, away), fact) != fact:
                raise ValueError(f'Conflicting public results {code} {date}')
    if disputed != 46:
        raise ValueError('Score file revisions have changed')
    return {key: sorted(pairs.values()) for key, pairs in sorted(results.items())}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--download', action='store_true', help='Fetch the pinned OpenFootball revisions')
    parser.add_argument('--audit', action='store_true', help='Compare coverage without writing any files to the project')
    args = parser.parse_args()
    args.directory.mkdir(exist_ok=True, parents=True)
    scores = collect(args.directory, args.download)
    print(sum(map(len, scores.values())), 'public results across', len(scores), 'league seasons')
    for key, rows in scores.items():
        print(key, len(rows), rows[0][0], rows[-1][0])
    if args.audit:
        if json.loads(OUTPUT.read_text()) != scores:
            raise ValueError('Public results file differs from source import')
        # Never backfill any row from the separate private calendar.
        local = json.loads(OUTPUT.with_name('startResults.json').read_text())
        for key, rows in scores.items():
            missing = set(map(tuple, rows)) - set(map(tuple, local.get(key, [])))
            if missing:
                raise ValueError(f'{key}: {len(missing)} discrepancies to review')
        print('All public rows matched. Remaining local-only scores:', sum(map(len, local.values())) - sum(map(len, scores.values())))
    else:
        OUTPUT.write_text(json.dumps(scores, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    main()
