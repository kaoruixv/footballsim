"""Rebuild domestic cup scores from dated, referenced match tables.

Run python3 scripts/importEuropeanCups.py CACHE_DIRECTORY [--check]
with beautifulsoup4. Validate the original v2 archive before writing the v3
supplement and coverage report. The latter lists unresolved ties within the
inspected stages only, with date, home club, away club and reason. A missing
club ID means that this season's catalogue had no unambiguous loaded match.
The source selector is the English Wikipedia season article listed below,
whose match boxes link to individual match reports (BBC Sport, EFL, La Liga,
Lega Serie A, DFB and others). Source articles are CC BY-SA; this importer
extracts only individual factual dates, participants and numerical results.
Raw source pages stay in the local cache. No forecasts, reports or player data
are written to the game. Results are restricted to matches before 2027-01-01.
"""
import json
import re
import subprocess
import sys
import unicodedata
from datetime import datetime
from pathlib import Path

from bs4 import BeautifulSoup

CUPS = {
    'FA_Cup': 'ENG.FA', 'EFL_Cup': 'ENG.EFL', 'Copa_del_Rey': 'ESP.Cup',
    'Coppa_Italia': 'ITA.Cup', 'Coupe_de_France': 'FRA.Cup', 'DFB-Pokal': 'GER.Cup',
    'KNVB_Cup': 'NED.Cup', 'Belgian_Cup': 'BEL.Cup', 'Austrian_Cup': 'AUT.Cup',
    'Swiss_Cup': 'SUI.Cup', 'Polish_Cup': 'POL.Cup', 'Scottish_Cup': 'SCO.Cup',
    'Taça_de_Portugal': 'POR.Cup',
}
# Pinned revisions for independent verification, 2026-12-29. For example
# https://en.wikipedia.org/w/index.php?oldid=1393714618 for 2025–26 FA Cup.
# Match reporters and the respective article authors are credited at source.
# The factual score extract excludes prose, logos and other source assets.
REVISIONS = {
    'FA_Cup': (1393714618,1393717731), 'EFL_Cup': (1393110930,1393110935),
    'Copa_del_Rey': (1393113147,1393724776), 'Coppa_Italia': (1393110925,1393114764),
    'Coupe_de_France': (1393112231,1393016691), 'DFB-Pokal': (1393112404,1393114327),
    'KNVB_Cup': (1393113997,1393115102), 'Belgian_Cup': (1393112237,1393114762),
    'Austrian_Cup': (1393112255,1393114789), 'Swiss_Cup': (1393112249,1393115143),
    'Polish_Cup': (1393112861,1393114840), 'Scottish_Cup': (1393113668,1393114724),
    'Taça_de_Portugal': (1393114125,1393114917),
}
# Offsets in the pinned match tables. Restrict available knockout fields
# to stages represented by the game. A nonstandard round with byes can
# contribute match history without being a complete elimination bracket.
def extra_rounds(code, year):
    if code == 'ESP.Cup':
        return [(20,56,'R112'),(76,28,'R56')]
    if code == 'NED.Cup':
        return [(52,26,'R58'),(78,16,'R32')] + ([(94,8,'R16')] if year==26 else [])
    if code == 'AUT.Cup':
        return [(0,32,'R64'),(32,16,'R32'),(48,8,'R16')]
    if code == 'SUI.Cup':
        return [(0,16,'R32')] + ([(16,8,'R16')] if year==26 else [])
    if code == 'BEL.Cup':
        return [(16,16,'R32'),(32,8,'R16')]
    if code == 'POL.Cup':
        start = 36 if year==25 else 37
        return [(start,16,'R32')] + ([(53,8,'R16')] if year==26 else [])
    if code == 'SCO.Cup':
        return [(84 if year==25 else 85,20,'R40')] + ([(104,16,'R32')] if year==25 else [])
    return []


def portugal(page):
    # This edition uses one row per tie and one date header per matchday.
    for table in page.select('table.wikitable'):
        if not table.get_text(' ',strip=True).startswith('Team 1 Score Team 2'):
            continue
        heading = table.find_previous('h2').get_text(' ',strip=True)
        if heading not in ('Third round','Fourth round','Fifth round'):
            continue
        for row in table.select('tr')[1:]:
            cells = row.find_all(['td','th'],recursive=False)
            if len(cells)==1:
                date = datetime.strptime(cells[0].get_text(' ',strip=True), '%d %B %Y').date().isoformat()
                continue
            if len(cells)<3 or date>='2027-01-01':
                continue
            score=cells[1].get_text(' ',strip=True)
            numbers=re.findall(r'(\d+)[–−-](\d+)',score)
            if not numbers:
                continue
            hg,ag=map(int,numbers[0])
            details={}
            if len(numbers)>1:
                details['kicks']=list(map(int,numbers[1]))
            if 'a.e.t.' in score:
                # These five fixtures each had one 90-minute draw. Keep
                # only full-time scores when the drawn score is unknown.
                details['unresolved90']=True
            yield date,team(cells[0]),team(cells[2]),hg,ag,details


# Additional domestic editions. Links follow the same oldid convention.
NEW_CUPS = {
    'Czech_Cup': ('CZE.Cup',1393114048,1393115020),
    'Croatian_Football_Cup': ('CRO.Cup',1393112332,1393114999),
    'Danish_Cup': ('DEN.Cup',1393112266,None),
    'Turkish_Cup': ('TUR.Cup',1393112869,1393436918),
    'Greek_Football_Cup': ('GRE.Cup',1393112336,None),
    'Serbian_Cup': ('SRB.Cup',1393114039,None),
}

CACHE = Path(sys.argv[1])
CACHE.mkdir(exist_ok=True, parents=True)
ALIASES = {
    'Inter':'FC Internazionale Milano', 'Inter Milan':'FC Internazionale Milano',
    'Athletic Bilbao':'Athletic Club Bilbao', 'Deportivo La Coruña':'RCD La Coruña',
    'Deportivo A Coruña':'RCD La Coruña','Racing Santander':'Real Racing Santander',
    'Europa':'CE Europa (Barcelona)', 'Gimnástica Torrelavega':'Torrelavega', 'Jaén':'Real Jaén CF',
    'Reus FCR':'Reus','Bayer Leverkusen':'Bayer 04 Leverkusen','Bayern Munich':'Bayern München',
    'Borussia Mönchengladbach':'Bor. Mönchengladbach','TSG Hoffenheim':'TSG 1899 Hoffenheim',
    'SC Paderborn':'SC Paderborn 07','1. FC Schweinfurt':'1. FC Schweinfurt 05',
    'Greuther Fürth':'SpVgg Greuther Fürth', 'Jahn Regensburg':'SSV Jahn Regensburg',
    'Sonnenhof Großaspach':'SG Großaspach','VSG Altglienicke':'Altglienicke',
    '1860 Munich':'TSV 1860 München', 'Feignies':'Feignies Aulnoye', 'Saint-Maur':'Lusitanos Saint-Maur',
    'FC Versailles 78':'Versailles 78', 'SSV Jeddeloh':'Jeddeloh','De Treffers':'De Treffers (Groesbeek)',
    'NEC':'NEC Nijmegen','Union SG':'Saint-Gilloise','Dender EH':'FCV Dender EH',
    'Red Bull Salzburg':'FC RB Salzburg','Grasshopper Club':'Grasshoppers Zürich',
    'Lausanne Ouchy':'Stade Lausanne-Ouchy','Neuchâtel Xamax':'Xamax Neuchâtel',
    'Lech Poznań':'KKS Lech Poznań','The Spartans':'FC Spartans','AVS':'AVS Futebol',
    'Stal Rzeszów':'S. Rzeszow', 'Olimpia Grudziądz':'Ol. Grudziadz', 'Roda JC':'Roda JC Kerkrade',
    'Hoek':'HSV Hoek', 'Brühl (PL)':'Brühl', 'Sokół Kleczew':'Kleczew',

    'OH Leuven':'Oud-Heverlee Leuven','Beerschot':'K. Beerschot VA','SK Beveren':'KSK Beveren',
    'Sint-Truiden':'Sint-Truidense VV', 'Polonia Warsaw':'KSP Polonia Warszawa',
    'Dover Athletic':'Dover','Harborough Town':'Harborough','Wimborne Town':'Wimborne',
    'Worcester City':'Worcester','Lausanne-Sport':'FC Lausanne','Śląsk Wrocław':'WKS Śląsk Wrocław',
    'Aviron Bayonnais FC':'Bayonne',

}


def normalize(name):
    name = unicodedata.normalize('NFD', name.casefold().replace('ø', 'o'))
    return re.sub('[^a-z0-9]', '', name)


def catalogue(country, year):
    anchor = '2026-01-01' if year == 25 else '2026-07-01'
    root = Path('club-data/c0-18') / anchor
    clubs = {}
    for file in sorted((root / 'core').glob(country + '.*.json')):
        clubs.update(json.loads(file.read_text())['clubs'])
    for club in json.loads((root / 'reserve.json').read_text())['clubs']:
        if club['association'] == country:
            clubs.setdefault(club['id'], club)
    labels = {}
    for key, club in clubs.items():
        name = club['name']
        short = re.sub(r'^(?:AFC|FC|CF|CD|AC|AS|SS|US|RC|UD|SD|SC|AD|CA|RCD|FCM|UD|VfL|SV|TSV|VfB|1\. FC|1\. FSV) ', '', name)
        short = re.sub(r' (?:FC|CF|AFC|SC|Calcio|AC|FK|CF|SAD|SSC|UD|CD|[0-9]{4})$', '', short)
        for label in (name, short, club.get('eloLabel'), club.get('shortName')):
            if label:
                labels.setdefault(normalize(label), set()).add(key)
    return clubs, labels


def source(cup, year, revision=None):
    revision = revision or REVISIONS[cup][year-25]
    url = f'https://en.wikipedia.org/w/index.php?oldid={revision}'
    path = CACHE / f'{year}{cup}.html'
    if not path.exists():
        subprocess.run(['curl', '-fsSL', url, '-o', str(path)], check=True)
    body = path.read_bytes()
    assert f'oldid={revision}'.encode() in body or f'"wgRevisionId":{revision}'.encode() in body, path
    return BeautifulSoup(body, 'html.parser')


def team(cell):
    return re.sub(r'\s*\([IVX\d]+\)$', '', re.sub(r'^\(\d+\) ', '', cell.get_text(' ', strip=True)))


def matches(page,cup_name):
    for box in page.select('table.vevent, .footballbox'):
        cells = box.find('tr').find_all(['td', 'th'], recursive=False)
        if 'footballbox' in box.get('class', []):
            date = box.select_one('time').get_text(' ', strip=True)
            home, score, away = cells[:3]
        else:
            date, home, score, away, _ = cells
            date = date.get_text(' ', strip=True)
        score = score.get_text(' ', strip=True)
        if not re.match(r'^\d+[–−-]\d+', score):
            continue
        try:
            date = datetime.strptime(' '.join(date.split()[:3]), '%d %B %Y').date().isoformat()
        except ValueError:
            assert 'w/o' in score
            continue
        if date >= '2027-01-01':
            continue
        values = re.findall(r'(\d+)[–−-](\d+)', score)
        assert values
        hg, ag = map(int, values[0])
        meta = {}
        if len(values) > 1 and 'agg.' not in score:
            meta['kicks'] = list(map(int, values[1]))
        elif 'Penalties' in box.get_text():
            shootout = box.select('tr')[-1].get_text(' ', strip=True)
            pair = re.search(r'(\d+)[–−-](\d+)', shootout)
            if pair:
                meta['kicks'] = list(map(int,pair.groups()))
        if 'a.e.t.' in score:
            if cup_name in ('AUT.Cup','SUI.Cup'):
                # Booking minutes also appear in these tables; use the known
                # 90-minute score only after checking the goals individually.
                overrides = {('2026-03-18','SV Ried'):[1,1],
                             ('2026-02-03','Grasshopper Club'):[3,3],
                             ('2026-05-01','LASK'):[2,2],
                             ('2026-10-27','FK Austria Wien'):[0,0],
                             ('2026-10-28','FC Wacker Innsbruck'):[1,1],
                             ('2026-10-28','LASK'):[3,3],
                             ('2025-12-03','Rapperswil-Jona'):[1,1]}
                regulation=overrides.get((date,team(home)))
            elif 'footballbox' in box.get('class',[]):
                regulation=[1,1] if cup_name in ('POR.Cup','BEL.Cup') else [hg,ag]
            else:
                goals = box.select('tr')[1].find_all(['td', 'th'], recursive=False)
                def extra(cell):
                    return sum(int(minute)>90 for minute in re.findall(r"(\d+)(?:\+\d+)?['′]", cell.get_text(' ',strip=True)))
                regulation=[hg-extra(goals[1]), ag-extra(goals[-2])]
            if regulation:
                meta['regulation']=regulation
        yield date, team(home), team(away), hg, ag, meta
# All keys denote the number of clubs in this round of a single-elimination
# draw. Byes and two-legged semifinals are specified explicitly.
def rounds(cup, year, rows):
    if cup == 'ENG.EFL':
        return [(0,2,'PRE'),(2,35,'R1'),(37,23,'last-64'),(60,16,'last-32'),(76,8,'last-16'),
                (84,4,'QF'),(88,4,'SF'),(92,1,'final')]
    if cup == 'ENG.FA':
        return [(0,40,'R1'),(40,20,'R2'),(60,32,'last-64'),(92,16,'last-32'),
                (108,8,'last-16'),(116,4,'QF'),(120,2,'SF'),(122,1,'final')]
    if cup == 'ITA.Cup':
        return [(0,4,'PRE'),(4,16,'R32'),(20,8,'R24'),(28,8,'R16'),(36,4,'QF'),(40,4,'SF'),(44,1,'final')]
    if cup=='ESP.Cup':
        return [(104,16,'R32'),(120,8,'R16'),(128,4,'QF'),(132,4,'SF'),(136,1,'final')]
    if cup=='GER.Cup':
        return [(0,32,'R64'),(32,16,'R32'),(48,8,'R16'),(56,4,'QF'),(60,2,'SF'),(62,1,'final')]
    if cup=='FRA.Cup':
        start=17 if year==25 else 138
        return [(start,32,'R64'),(start+32,16,'R32'),(start+48,8,'R16'),(start+56,4,'QF'),(start+60,2,'SF'),(start+62,1,'final')]
    if year==25:
        qf={'SCO.Cup':124,'SUI.Cup':24,'NED.Cup':102,'POL.Cup':60,'AUT.Cup':56,'BEL.Cup':40,'POR.Cup':0}[cup]
        sf=4 if cup in ('BEL.Cup','POR.Cup') else 2
        return ([] if cup in ('AUT.Cup','BEL.Cup','POR.Cup') else [(qf-8,8,'R16')])+[(qf,4,'QF'),(qf+4,sf,'SF'),(qf+4+sf,1,'final')]
    return []


def identify(name, clubs, labels):
    candidates = labels.get(normalize(name),set())
    if len(candidates)!=1 or name in ALIASES:
        resolved = {key for key,club in clubs.items() if club['name']==ALIASES.get(name)}
        if resolved:
            candidates=resolved
    return next(iter(candidates)) if len(candidates)==1 else None

def export(cup, year):
    code = CUPS[cup]
    clubs, labels = catalogue(code[:3], year)
    data = list(matches(source(cup, year),code))
    results = []
    for offset, size, stage in rounds(code,year,data):
        if offset<0:
            continue
        games = data[offset:offset+size]
        for date, home, away, hg, ag, extra in games:
            home_id = identify(home, clubs, labels)
            away_id = identify(away, clubs, labels)
            if not home_id or not away_id:
                continue
            assert home_id != away_id and date[:4] in (f'20{year}', f'20{year+1}')
            meta = {'stage':stage, **extra}
            if len(games)<size:
                meta['partial']=True
            if 'regulation' in meta:
                x,y = meta['regulation']
                assert x==y and 0<=x<=hg and 0<=y<=ag, (code,date,home,away,meta)
            if 'kicks' in meta:
                assert meta['kicks'][0]!=meta['kicks'][1] and hg==ag, (code,date,home,away,meta)
            assert hg!=ag or 'kicks' in meta or stage=='SF', (code,date,home,away)
            results.append([date,home_id,away_id,hg,ag,meta])
    return results


# Standalone finals and semifinals tied to the game's published fields.
# Revision links use the same oldid URL as REVISIONS. All listed reports are
# for the 2026 edition, including the January 2026 Spanish Super Cup.
SHIELDS = {
    'ENG.Shield': ('FA_Community_Shield', 1378940825, [
        ('2026-08-16','Arsenal','Manchester City',3,0),
    ]),
    'GER.Supercup': ('Franz_Beckenbauer_Supercup', 1376402801, [
        ('2026-08-22','Borussia Dortmund','Bayern Munich',1,2),
    ]),
    'NED.Supercup': ('Johan_Cruyff_Shield', 1393241734, [
        ('2026-08-02','PSV Eindhoven','AZ',0,4),
    ]),
    'FRA.Supercup': ('Trophée_des_Champions', 1389377326, [
        ('2026-08-16','Lens','Paris Saint-Germain',1,0),
    ]),
    'ESP.Supercup': ('Supercopa_de_España', 1388631181, [
        ('2026-01-07','Barcelona','Athletic Bilbao',5,0),
        ('2026-01-08','Atlético Madrid','Real Madrid',1,2),
        ('2026-01-11','Barcelona','Real Madrid',3,2),
    ]),
}


def shields():
    for code,(cup, revision, facts) in SHIELDS.items():
        year = 25 if code == 'ESP.Supercup' else 26
        clubs, labels = catalogue(code[:3], year)
        boxes = source(cup, 26, revision).select('.footballbox')
        assert len(boxes) == len(facts)
        results = []
        for box, (date, home, away, hg, ag) in zip(boxes, facts):
            a, score, b = box.find('tr').find_all(['th', 'td'], recursive=False)
            assert team(a) == home and team(b) == away
            assert score.get_text(strip=True) == f'{hg}–{ag}'
            assert datetime.fromisoformat(date).strftime('%-d %B %Y') in box.get_text(' ', strip=True)
            ids = [identify(n, clubs, labels) for n in (home,away)]
            assert all(ids) and ids[0]!=ids[1]
            results.append([date,*ids,hg,ag,{'stage':'final' if len(results)==len(facts)-1 else 'SF'}])
        yield f'{code}/20{year}-{year+1}',results


def czech_table(page):
    # This edition uses one row per tie and one date header per matchday.
    for table in page.select('table.wikitable'):
        heading=table.find_previous('h2').get_text(' ',strip=True)
        if heading not in ('Third round','Fourth round'):
            continue
        for row in table.select('tr')[1:]:
            cells=row.find_all(['td','th'],recursive=False)
            if len(cells)==1:
                date=datetime.strptime(cells[0].get_text(' ',strip=True),'%d %B %Y').date().isoformat()
                continue
            if len(cells)!=3:
                continue
            score=cells[1].get_text(' ',strip=True)
            numbers=re.findall(r'(\d+)[–−-](\d+)',score)
            if not numbers:
                continue
            hg,ag=map(int,numbers[0])
            details={}
            if len(numbers)>1:
                details['kicks']=list(map(int,numbers[1]))
            if 'a.e.t.' in score:
                # FK Pardubice v Banik must have been drawn at 90 minutes,
                # but the full-time total alone doesn't identify the draw.
                if (hg,ag) in ((1,2),(1,3)):
                    details['regulation']=[1,1]
                else:
                    details['unresolved90']=True
            yield date,team(cells[0]),team(cells[2]),hg,ag,details


def croatia(page):
    # The 2025 autumn tables only publish the round window. Import the
    # individually dated ties only, then keep the usual stable-ID filter.
    for table in page.select('table.wikitable'):
        if table.find_previous('h2').get_text(' ',strip=True)!='Round of 16':
            continue
        for row in table.select('tr')[1:]:
            cells=row.find_all(['td','th'],recursive=False)
            if len(cells)!=5:
                continue
            date=datetime.strptime(cells[1].get_text(' ',strip=True),'%d %B %Y').date().isoformat()
            score=cells[3].get_text(' ',strip=True)
            numbers=re.findall(r'(\d+)[–−-](\d+)',score)
            if not numbers:
                continue
            hg,ag=map(int,numbers[0])
            meta={}
            if len(numbers)>1:
                meta['kicks']=list(map(int,numbers[1]))
            if 'a.e.t.'in score:
                meta['unresolved90']=True
            yield date,team(cells[2]),team(cells[4]),hg,ag,meta


def new_tables(cup,year,code):
    page=source(cup,year,NEW_CUPS[cup][year-24])
    if code=='CZE.Cup':
        rows=list(czech_table(page))
        assert len(rows)==24, (code,year,len(rows))
        rows.extend(matches(page,code))
        return rows, [(0,16,'R32'),(16,8,'R16'),(24,4,'QF'),(28,2,'SF'),(30,1,'final')]
    if code=='CRO.Cup'and year==26:
        return list(croatia(page)),[(0,8,'R16')]
    rows=list(matches(page,code))
    if code=='CRO.Cup':
        return rows,[(0,2,'SF'),(2,1,'final')]
    if code=='DEN.Cup':
        return rows,[(72,16,'R32'),(88,8,'R16'),(96,8,'QF'),(104,4,'SF'),(108,1,'final')]
    if code=='GRE.Cup':
        return rows,[(55,4,'QF'),(59,4,'SF'),(63,1,'final')]
    if code=='SRB.Cup':
        return rows,[(4,15,'R32'),(19,8,'R16'),(27,4,'QF'),(31,2,'SF'),(33,1,'final')]
    if code=='TUR.Cup':
        return (rows,[(179,4,'QF'),(183,2,'SF'),(185,1,'final')]) if year==25 else (rows,[(106,16,'R32'),(122,8,'R16')])
    raise ValueError(code)


# Official match reports and dated summaries for 90-minute scores. Each
# tuple pins date and both sides, the score after extra time, the regulation
# goals per side (a draw), and the URL carrying the scoring chronology.
REGULATION = {
    ('2025-10-29','Poblense','Sabadell'): (1,2,1,
        'https://www.bdfutbol.com/p/p.php?id=505490'),
    ('2025-10-29','Sant Andreu','Teruel'): (2,1,1,
        'https://www.uesantandreu.cat/noticies/una-obra-epica-2-1'),
    ('2026-10-14','União de Santarém','Gil Vicente'): (2,3,2,
        'https://ominho.pt/gil-vicente-salva-se-no-prolongamento-e-elimina-equipa-do-terceiro-escalao-na-taca-de-portugal/'),
    ('2026-10-18','Belenenses','Arouca'): (3,4,3,
        'https://www.rtp.pt/noticias/futebol-nacional/taca-de-portugal-arouca-elimina-belenenses-no-prolongamento_d1772558'),
    ('2026-10-18','Tondela','Alverca'): (2,0,0,
        'https://www.rtp.pt/noticias/futebol-nacional/alverca-afastado-pelo-tondela-com-golos-no-prolongamento_d1772510'),
    ('2026-10-18','Mafra','Santa Clara'): (3,2,2,
        'https://www.rtp.pt/noticias/taca-de-portugal/santa-clara-eliminado-pelo-mafra-no-prolongamento_d1772511'),
    ('2026-11-22','União de Leiria','Leça'): (4,2,2,
        'https://lecafutebolclube.com/prolongamento-travou-leca-em-leiria/'),
    ('2025-10-01','FK Třinec','FC Hradec Králové'): (3,4,3,
        'https://www.fotbal.cz/facr/mol-cup-2025-2026-hradec-kralove-zdolal-trinec-a-stal-se-poslednim-ucastnikem-osmifinale/a22999'),
    ('2025-11-05','FK Pardubice','Baník Ostrava'): (3,4,3,
        'https://www.molcup.cz/clanek/669-ctvrtfinale-mol-cupu-si-zahraji-banik-ostrava-a-mlada-boleslav'),
    ('2026-09-09','1. SK Prostějov','SK Sigma Olomouc'): (2,2,1,
        'https://sigmafotbal.cz/cz/zapas/3566'),
    ('2026-11-14','Rudeš','Segesta'): (2,3,2,
        'https://sport.hrt.hr/hrvatski-nogomet/segesta-nakon-osijeka-izbacila-i-rudes--13010096'),
    ('2025-09-17','Lyseng','Roskilde'): (4,3,2,
        'https://superstats.dk/pokal/program?runde=3&season=2025%2F2026'),
    ('2025-10-30','Nordsjælland','Brøndby'): (4,2,2,
        'https://fcn.dk/nyheder/2025/oktober/highlights-fcn-bif'),
}


def supplement(cup, year, legacy, missing):
    """Keep the original ledger byte-compatible. Add newly mapped ties to v3."""
    code = CUPS[cup] if cup in CUPS else NEW_CUPS[cup][0]
    edition = f'{code}/20{year}-{year+1}'
    clubs, labels = catalogue(code[:3], year)
    if cup in NEW_CUPS:
        data,stages=new_tables(cup,year,code)
    else:
        data = list(portugal(source(cup,year)) if code=='POR.Cup' and year==26
                    else matches(source(cup, year),code))
        stages = extra_rounds(code,year)
    if code == 'POR.Cup':
        stages = [(0,28,'R56'),(28,16,'R32'),(44,8,'R16')] if year==26 else []
    # Repeat partial fields to collect ties that gained a stable alias.
    if code in ('GER.Cup','FRA.Cup'):
        stages.extend(rounds(code,year,data))
    if code == 'ESP.Cup' and year==26:
        # Four teams have January Supercopa commitments, so get byes to the last 32.
        assert data[76][0].startswith('2026-12-01')
    existing={(date,home,away,meta['stage']):(hg,ag,meta)
              for date,home,away,hg,ag,meta in legacy.get(edition,[])}
    output=[]
    for offset, size, stage in stages:
        games=data[offset:offset+size]
        for date, home, away, hg, ag, extra in games:
            home_id=identify(home,clubs,labels)
            away_id=identify(away,clubs,labels)
            def note(reason):
                missing.setdefault(edition,[]).append([stage,date,home,away,reason])
            if not home_id or not away_id:
                note('both IDs' if not home_id and not away_id else 'home ID' if not home_id else 'away ID')
                continue
            if (date,home_id,away_id,stage) in existing:
                assert existing[date,home_id,away_id,stage][:2] == (hg,ag)
                continue
            if (date,home)==('2026-04-25','PAOK'):
                extra['regulation']=[2,2]
            split=REGULATION.get((date,home,away))
            if split:
                assert split[:2]==(hg,ag)
                extra.pop('unresolved90',None)
                extra['regulation']=[split[2],split[2]]
            elif extra.get('unresolved90'):
                note('unverified regulation score')
                continue
            assert home_id!=away_id and date[:4]in(f'20{year}',f'20{year+1}')
            assert hg!=ag or 'kicks' in extra or stage=='SF' or (code=='DEN.Cup' and stage=='QF'), (code,date,home,away,extra)
            if 'regulation'in extra:
                x,y=extra['regulation']
                assert x==y and 0<=x<=hg and 0<=y<=ag, (code,date,home,away,extra)
            if 'kicks'in extra:
                assert extra['kicks'][0]!=extra['kicks'][1] and hg==ag, (code,date,home,away,extra)
            output.append([date,home_id,away_id,hg,ag,{'stage':stage,**extra}])
    return output


if __name__ == '__main__':
    data = {}
    for cup,code in CUPS.items():
        for year in (25,26):
            rows = export(cup,year)
            if rows:
                print(code,year,len(rows))
                data[f'{code}/20{year}-{year+1}'] = rows
    data.update(shields())
    assert json.loads(Path('src/engine/club/europeanCupResults.json').read_text()) == data
    # New alias approvals belong to the supplement, never to the v2 replay.
    ALIASES.update({
        'Znicz Pruszków':'Pruszkow', 'Śląsk Wrocław II':'Slask Wroclaw II',
        'FC Hertha Wels':'WSPG Wels', 'FC Red Bull Salzburg':'FC RB Salzburg',
        'Schwarz-Weiß Bregenz':'SW Bregenz','SC Austria Lustenau':'Austria Lustenau',
        'Floridsdorfer AC':'Floridsdorfer', 'Kapfenberger SV':'Kapfenberger',
        'Patro Eisden Maasmechelen':'Patro Eisden', 'Eupen':'KAS Eupen', 'Beveren':'KSK Beveren',
        'Cracovia':'KS Cracovia', 'Legia Warsaw':'Legia Warszawa',
        'Gimnástica Segoviana':'G. Segoviana', 'Ciudad de Lucena':'Lucena',
        'AFC':'Amsterdamsche FC', 'BFC Dynamo':'BFC Dynamo Berlin',
        'Admira Wacker':'FC Admira Wacker Mödling',
        'Bohemians 1905':'FC Bohemians 1905 Praha', 'FC Silon Táborsko':'FC Táborsko',
        'FK VIAGEM Ústí nad Labem':'FK Ústí nad Labem',
        'FC Sellier & Bellot Vlašim':'Vlasim','1. SK Prostějov':'Prostejov',
        'Hajduk Split':'HNK Hajduk Split','Lokomotiva':'NK Lokomotiva Zagreb',
        'Vukovar 1991':'HNK Vukovar 1991', 'Varaždin':'NK Varaždin',
        'Borac 1926':'Borac 1926 (Čačak)',
        'Radnički 1923':'FK Radnički 1923', 'Voždovac':'Voždovac (Beograd)',
        'Javor Matis':'Javor (Ivanjica)', 'Trayal':'Trajal (Kruševac)',
        'Napredak Kruševac':'FK Napredak', 'Čukarički':'FK Čukarički',
        'Železničar Pančevo':'FK Železničar Pančevo',
        'Kasımpaşa':'Kasımpaşa İstanbul','Amedspor':'Amed Sportif Faaliyetler',
        'AC Sparta Prague':'AC Sparta Praha','SK Slavia Prague':'SK Slavia Praha',
        'FK Dukla Prague':'FK Dukla Praha', 'FC Viktoria Plzeň':'Viktoria Plzeň',
        'Copenhagen':'FC København', 'AGF':'AGF Aarhus', 'OB':'Odense BK',
        'Brønshøj':'Brønshøj BK', 'Lyseng':'IF Lyseng','Gorica':'HNK Gorica',
        'Olympiacos':'Olympiacos Piraeus FC','Red Star':'Red Star Belgrade',
        'Vojvodina':'FK Vojvodina', 'Borac Čačak':'Borac 1926 (Čačak)',
        'Dubočica':'GFK Dubočica (Leskovac)', 'Novi Pazar':'FK Novi Pazar',
        'RFK Grafičar':'Grafičar (Beograd)', 'Trayal Kruševac':'Trajal (Kruševac)',
         'SKU Amstetten':'SK Union Amstetten',
        'Schaffhausen':'FC Schaffhausen', 'Olympic Charleroi':'R. Olympic Club Charleroi',
        'Nîmes':'Nîmes Olympique', 'FC Bourg-Péronnas':'Bourg-en-Bresse Péronnas',
        'Académico de Viseu':'Académico Viseu',
    })
    more = {}
    missing = {}
    for cup in [*CUPS,*NEW_CUPS]:
        code=CUPS.get(cup) or NEW_CUPS[cup][0]
        for year in (25,26):
            if cup in NEW_CUPS and NEW_CUPS[cup][year-24] is None:
                continue
            rows=supplement(cup,year,data,missing)
            if rows:
                more[f'{code}/20{year}-{year+1}']=rows
                print('new',code,year,len(rows))
    for target, payload in [('src/engine/club/europeanCupSupplement.json',more),
                            ('scripts/importEuropeanCups.coverage.json',missing)]:
        path=Path(target)
        if '--check' in sys.argv:
            assert json.loads(path.read_text()) == payload
        else:
            body=',\n'.join('  '+json.dumps(k)+':['+',\n    '.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in v)+']' for k,v in payload.items())
            path.write_text('{\n'+body+'\n}\n')
    print('Additional results:',sum(len(v)for v in more.values()))
    print('Unresolved ties:',sum(len(v)for v in missing.values()))
