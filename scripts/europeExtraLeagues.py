"""Refresh the private-use UEFA regular-season scores from locally supplied CSVs.

Run at repo root: python3 scripts/europeExtraLeagues.py INPUT_DIRECTORY [--check]
Pass Football-Data's /new/{id}.csv files as {id}.csv and /mmz4281/{season}/{id}.csv
as {season}-{id}.csv. open-matchday results_2627.csv files use open-{code}.csv,
e.g. open-CZE.1.csv and open-WAL.2.csv for the Welsh north division.
See europeExtraLeagues.md for provenance, terms and coverage.
"""

import argparse
import csv
from datetime import datetime
import json
from pathlib import Path

from importStartResults import normalize


MAIN = {'B1':'BEL.1', 'G1':'GRE.1'}
EXTRA = {
    'POL':'POL.1', 'DNK':'DEN.1', 'AUT':'AUT.1', 'NOR':'NOR.1', 'SWE':'SWE.1',
    'ROU':'ROU.1', 'FIN':'FIN.1', 'RUS':'RUS.1',
}
OPEN = {
    'CYP.1':'first-division', 'CZE.1':'chance-liga', 'GER.3':'3-liga', 'NED.2':'eerste-divisie',
    'POL.2':'division-1', 'POL.3':'division-2', 'RUS.1':'premier-liga', 'SVK.1':'nike-liga',
    'UKR.1':'premier-league', 'WAL.1':'cymru-premier', 'WAL.2.cymru-north':'cymru-north',
    'WAL.2.cymru-south':'cymru-south',
}
# The first date after each regular phase. Championship, placement, relegation
# and European qualification matches can repeat regular home/away pairings.
CUTOFF = {
    'BEL.1/2025-26':'2026-03-23', 'GRE.1/2025-26':'2026-03-23',
    'DEN.1/2025-26':'2026-03-02', 'AUT.1/2025-26':'2026-03-09',
    'FIN.1/2026':'2026-09-01',
}
# Aliases are scoped to a single competition and snapshot during resolution.
ALIASES = {
    'Widzew Lodz':'Widzew Łódź','Wisla Plock':'Wisła Płock',
    'Chrobry Glogow':'Chrobry Głogów','LKS Lodz':'ŁKS Łódź',
    'AEK Larnaca':'Larnaca','Apollon':'Apollon Lemesos','Karmiotissa':'Karmiotissa Pole',
    'Krasava':'FC Krasava ENY Dig. Ipsona','Ol. Nicosia':'Olympiakos Nicos','Omonia 29th May':'Omonia 29is Maio','Pafos':'Paphos',
    'Liberec':'Slovan Liberec','Ostrava':'Banik Ostrava','Plzen':'Viktoria Plzeň','Slavia Prague':'Slavia Praha',
    'Sparta Prague':'Sparta Praha','Jahn Regensburg':'Regensburg','SG Sonnenhof Großaspach':'SG Großaspach',
    'TSG 1899 Hoffenheim II':'Hoffenheim II','Almere City':'Almere','Legnica':'Miedz Legnica','Puszcza':'Puszcza Niepołom',
    'Leczna':'Gornik Leczna','Sandecja Nowy S.':'Sandecja Nowy Sacz','Tychy':'GKS Tychy',
    'Dun. Streda':'FC DAC 1904','Komarno':'KFC Komárno','Kosice':'FC Košice','Michalovce':'MFK Zemplín Michalovce',
    'Podbrezova':'FK Železiarne Podbrezová','Skalica':'MFK Skalica','Slovan Bratislava':'Slovan','Trencin':'AS Trenčín',
    'Dyn. Kyiv':'Dynamo Kyiv','Karpaty Lviv':'Karpaty','Livyi Bereg':'Livyi Bereh','Shakhtar Donetsk':'Shakhtar',
    'Veres-Rivne':'Veres','Airbus':'AUK Broughton FC','Barry':'Barry Town AFC','Briton Ferry':'Briton Ferry Llansawel AFC',
    'Caernarfon':'Caernarfon Town','Cardiff Metropolitan':'Cardiff Metropolitan University FC','Connahs Q.':'Connahs Quay',
    'Flint':'Flint Town United FC','Llandudno':'Llandudno FC','Penybont':'Penybont FC','TNS':'The New Saints',
    'Bala':'Bala Town FC','Newtown':'Newtown AFC','Porthmadog':'Porthmadog FC','Rhyl':'Rhyl FC',
    'Aberystwyth':'Aberystwyth Town FC','Afan Lido':'Afan Lido FC','Llanelli':'Llanelli AFC',

    'St. Gilloise':'St Gillis','Waregem':'Zulte Waregem','Beveren':'Waasland-Beveren','Lommel SK':'Lommel',
    'Kifisia':'AE Kifisias','Larisa':'AE Lárissa','OFI Crete':'OFI','Volos NFC':'NFC Volos','Kalamata':'PS Kalamata',
    'Cracovia':'KS Cracovia','Lech Poznan':'Lech','Termalica B-B.':'Nieciecza','Zaglebie':'Lubin','Slask Wroclaw':'Slask',
    'FC Copenhagen':'FC Kobenhavn','Fredericia':'FC Fredericia',
    'Austria Vienna':'Austria Wien','SK Rapid':'Rapid Wien','Salzburg':'RB Salzburg','Tirol':'Wattens','A. Lustenau':'Lustenau',
    'KFUM Oslo':'Kfum','FC Arges':'Arges Pitesti','FC Rapid Bucuresti':'Rapid Bucuresti','FCSB':'Steaua',
    'Farul Constanta':'Farul','Otelul':'Oţelul Galaţi','Petrolul':'Petrolul Ploiest','Univ. Craiova':'Craiova',
    'Sepsi Sf. Gheorghe':'Sepsi','Corvinul':'Corvinul Hunedoa',
    'Gnistan':'IF Gnistan','HJK':'HJK Helsinki','Ilves':'Ilves Tampere','Jaro':'FF Jaro','KuPS':'Kuopio',
    'SJK':'Seinajoki','TPS':'TPS Turku','VPS':'Vaasa',
    'CSKA Moscow':'CSKA Moskva','Dynamo Makhachkala':'Makhachkala','Dynamo Moscow':'Dynamo Moskva','FK Rostov':'Rostov',
    'Krasnodar':'FC Krasnodar','Krylya Sovetov':'Kryliya Sovetov','Lokomotiv Moscow':'Lok Moskva','Pari NN':'Nizhny Novgorod',
    'Sochi':'FK Sochi','Spartak Moscow':'Spartak Moskva',
}
OUTPUT = Path('src/engine/club/extraLeagueScores.json')


def read_scores(path, feed):
    with path.open(encoding='utf-8-sig', errors='replace', newline='') as source:
        for row in csv.DictReader(source):
            if feed == 'open':
                fields = ['date', 'home', 'away', 'ft_home', 'ft_away']
            elif feed == 'main':
                fields = ['Date', 'HomeTeam', 'AwayTeam', 'FTHG', 'FTAG']
            else:
                fields = ['Date', 'Home', 'Away', 'HG', 'AG']
            date, home, away, hg, ag = [row[key] for key in fields]
            if not date or not hg or not ag:
                continue
            fmt = '%Y-%m-%d' if feed == 'open' else '%d/%m/%Y'
            day = datetime.strptime(date, fmt).date().isoformat()
            if '2026-01-01' <= day <= '2026-12-28':
                yield day, home, away, int(hg), int(ag)


def club_ids(pack, rows):
    names = {r[k] for r in rows for k in (1, 2)}
    mapping = {}
    for name in sorted(names):
        label = 'Aris Limassol' if name == 'Aris' and pack['competition'] == 'CYP.1' else ALIASES.get(name, name)
        matches = [cid for cid, club in pack['clubs'].items()
                   if normalize(label) in [normalize(club.get(k) or '') for k in ('name', 'eloLabel', 'shortName')]]
        if len(matches) != 1:
            raise ValueError(f'Unresolved or ambiguous club: {name} {matches}')
        mapping[name] = matches[0]
    if len(mapping) != len(pack['clubs']) or set(mapping.values()) != set(pack['clubs']):
        raise ValueError(f'League membership differs from {pack["competition"]}')
    return mapping


def batches(directory):
    january = '2026-01-01'
    july = '2026-07-01'
    for source, code in {**MAIN, **EXTRA}.items():
        for season, start, end in [('2526', january, july), ('2627', july, '2027-01-01')]:
            # Summer opening results are already in calendarResults.json. The
            # Romanian January core omits prior results needed for a full table.
            if start == january and code in ('SWE.1', 'NOR.1', 'FIN.1', 'ROU.1'):
                continue
            if source in MAIN:
                data = read_scores(directory / f'{season}-{source}.csv', 'main')
            else:
                data = read_scores(directory / f'{source}.csv', 'extra')
            yield code, start, [r for r in data if start <= r[0] < end]
    for code in OPEN:
        source = {'WAL.2.cymru-north':'WAL.2', 'WAL.2.cymru-south':'WAL.3'}.get(code, code)
        yield code, july, list(read_scores(directory / f'open-{source}.csv', 'open'))


def collect(directory):
    results = {}
    for code, anchor, rows in batches(directory):
        pack = json.loads((Path('club-data/c0-18') / anchor / 'core' / (code+'.json')).read_text())
        key = code + '/' + pack['season']
        if pack['competition'] != code or pack['start'] != anchor or pack.get('scheduled'):
            raise ValueError(f'Unexpected opening calendar for {key}')
        regular = [r for r in rows if r[0] < CUTOFF.get(key, '2027-01-01')]
        mapping = club_ids(pack, regular)
        scores = results.setdefault(key, {})
        for date, home, away, hg, ag in regular:
            pair = mapping[home], mapping[away]
            result = [date, *pair, hg, ag]
            if date < anchor or home == away or not (0 <= hg <= 99 and 0 <= ag <= 99):
                raise ValueError(f'Invalid result {code} {date}')
            if scores.setdefault(pair, result) != result:
                raise ValueError(f'Repeated pairing {key} {date}')
        games = [(r['date'], r['home'], r['away']) for r in pack['results']]
        games.extend((d, h, a) for d, h, a, hg, ag in scores.values())
        if len(set((h, a) for d, h, a in games)) != len(games):
            raise ValueError(f'Opening pair collision {key}')
        if len({(d, c) for d, h, a in games for c in (h, a)}) != 2 * len(games):
            raise ValueError(f'Double booking {key}')
        if pack['season'] in ('2025-26', '2026'):
            size = len(pack['clubs'])
            if len(games) != size * (size - 1):
                raise ValueError(f'Incomplete regular phase {key}: {len(games)}')
    return {key: sorted(pairs.values()) for key, pairs in sorted(results.items())}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    scores = collect(args.directory)
    for key, rows in scores.items():
        print(key, len(rows), rows[0][0], rows[-1][0])
    print(len(scores), 'competition seasons,', sum(map(len, scores.values())), 'results')
    if args.check:
        if scores != json.loads(OUTPUT.read_text()):
            raise ValueError('Stored results differ from the input sources')
    else:
        OUTPUT.write_text(json.dumps(scores, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    main()
