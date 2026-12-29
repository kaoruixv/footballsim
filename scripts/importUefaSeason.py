"""Reproduce the fixture ledger using Python 3 + beautifulsoup4 and lxml.

From the repo root: python3 scripts/importUefaSeason.py CACHE [--check]
Pass --download to cache the listed English Wikipedia revisions. No HTML ships.
See public/THIRD-PARTY-NOTICES.txt for attribution and changes to the underlying data.
"""
import json
import re
import sys
import subprocess
from collections import defaultdict
from datetime import date
from pathlib import Path
from bs4 import BeautifulSoup

cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True, parents=True)
root = Path('src/engine/club')
index = json.loads(Path('scripts/uefaTeams.json').read_text())
stages = {
    'First qualifying round':'Q1', 'Second qualifying round':'Q2',
    'Third qualifying round':'Q3', 'Play-off round':'PO',
    'Knockout phase play-offs':'knockout-playoff', 'Round of 16':'R16',
    'Quarter-finals':'QF', 'Semi-finals':'SF', 'Final':'final', 'Matches':'league',
}

def side(box, field):
    return index['teams'][year+'/'+box.select_one(field).get_text(' ',strip=True)]

def score(text):
    return list(map(int,re.findall(r'\d+',text)))

def parse(box):
    section=box.find_previous('h2').get_text(strip=True)
    group=box.find_previous('h3').get_text(strip=True)
    stage=stages[section]
    if stage in ('Q2','Q3','PO') and 'Path' in group:
        stage+=('-' if stage=='PO' else '')+group[0]
    home=side(box,'.fhome')
    away=side(box,'.faway')
    assert home!=away
    day=date.fromisoformat(re.search(r'\d{4}-\d\d-\d\d',box.select_one('time').get_text()).group()).isoformat()
    raw=box.select_one('.fscore').get_text(strip=True)
    goals=score(raw)
    assert len(goals)==2 or not goals and day>'2026-12-29'
    details={}
    if 'a.e.t.' in raw:
        regulation=[]
        for column in ('.fhgoal','.fagoal'):
            minutes=re.findall(r"(?<![\d+])(\d{1,3})(?:\+\d+)?['’′]",box.select_one(column).get_text(strip=True))
            regulation.append(sum(int(m)<=90 for m in minutes))
        details['regulation']=regulation
        rows=box.select('tr')
        if len(rows)>=4 and 'penalties' in rows[2].get_text().lower():
            kicks=score(rows[3].select_one('th').get_text())
            assert len(kicks)==2 and kicks[0]!=kicks[1]
            details['kicks']=kicks
    match=[day,home,away,*goals]
    if stage=='league':
        match.insert(3,int(group.split()[-1]))
    elif details:
        match.append(details)
    return stage,match

def verify_table(lines, doc):
    table=next(x for x in doc.select('table') if 'Pts' in x.get_text())
    actual=defaultdict(lambda:[0]*7)
    for day,home,away,md,*goals in lines:
        if not goals:
            continue
        hg,ag=goals
        for club,x,y in [(home,hg,ag),(away,ag,hg)]:
            for i,n in enumerate([1,int(x>y),int(x==y),int(x<y),x,y,3*int(x>y)+int(x==y)]):
                actual[club][i]+=n
    published=[]
    for row in table.select('tr')[1:]:
        cells=row.find_all(['td','th'],recursive=False)
        if not cells or not cells[0].get_text(strip=True).isdigit():
            continue
        name=next(a.get_text(strip=True) for a in cells[1].select('a') if a.get_text(strip=True))
        club=index['teams'][year+'/'+name]
        figures=[int(cells[i].get_text(strip=True).split('[')[0]) for i in [2,3,4,5,6,7,9]]
        assert actual[club]==figures,(name,actual[club],figures)
        published.append([club,*figures])
    assert len({r[0] for r in published})==len(actual)==36
    return published

def verify_qualifying_summary(box, first, second):
    # The paragraph below the return fixture independently identifies the
    # aggregate winner and, when needed, the shootout result.
    home,away=second[3]+first[4],second[4]+first[3]
    figures=[max(home,away),min(home,away)]
    if home==away:
        home,away=second[5]['kicks']
        figures.extend([max(home,away),min(home,away)])
    winner=box.select_one('.fhome' if home>away else '.faway').get_text(' ',strip=True)
    summary=box.find_next('p').get_text(' ',strip=True)
    assert winner+' won' in summary and score(summary.replace(winner,''))==figures,summary


records={}
qualifying={}
tables={}
for article,revision in index['pages'].items():
    file=cache/(article+'.html')
    if not file.exists() and '--download' in sys.argv:
        subprocess.run(['curl','-fsSL','--max-time','60','https://en.wikipedia.org/w/index.php?oldid='+revision,'-o',str(file)],check=True)
    raw=file.read_text()
    assert revision in re.findall(r'oldid=(\d+)',raw)
    doc=BeautifulSoup(raw,'lxml')
    year=article[2:6]
    key='UEFA.'+article[:2]+'/'+year+'-'+str(int(year)-1999)
    ledger=qualifying if year=='2025' and not article.endswith(('le','kn')) else records
    rounds=ledger.setdefault(key,{})
    for box in doc.select('.footballbox'):
        stage,match=parse(box)
        games=rounds.setdefault(stage,[])
        games.append(match)
        if ledger is qualifying and len(games)%2==0:
            verify_qualifying_summary(box,games[-2],match)
    if article.endswith('le'):
        tables[key]=verify_table(rounds['league'],doc)

assert {key:sum(map(len,stages.values())) for key,stages in qualifying.items()}=={
    'UEFA.cl/2025-26':92, 'UEFA.el/2025-26':82, 'UEFA.co/2025-26':256
}
# Check leg dates, return venues, extra time and penalties in both ledgers.
for key,stages in list(records.items())+list(qualifying.items()):
    code,season=key.split('/')
    for stage,rows in stages.items():
        if stage=='league':
            assert len(rows)==(108 if code=='UEFA.co' else 144)
            assert len({(r[1],r[2]) for r in rows})==len(rows)
            if season=='2025-26':
                src=Path('club-data/c0-18/2026-01-01/core')/(code+'.json')
                prior=json.loads(src.read_text())['results']
                expected={(r['date'],r['home'],r['away'],r['hg'],r['ag'],r['round']) for r in prior}
                assert expected=={(d,h,a,x,y,n)for d,h,a,n,x,y in rows if d<'2026-01-01'}
            continue
        if stage=='final':
            assert len(rows)==1
            continue
        assert len(rows)%2==0
        for first,second in zip(rows[::2],rows[1::2]):
            assert first[1:3]==second[2:0:-1] and first[0]<second[0] and len(first)==5
            details=second[5] if len(second)>5 else {}
            x,y=details.get('regulation',second[3:5])
            assert (x+first[4]==y+first[3])==('regulation' in details)
            assert (second[3]+first[4]==second[4]+first[3])==('kicks' in details)
    print(key,len(stages.get('league',[])),sum(len(g) for g in stages.values()))

for path,rows in [(root/'uefaResults.json',records),(root/'uefaQualifying2025.json',qualifying),(Path('scripts/uefaStandings.json'),tables)]:
    if '--check' in sys.argv:
        assert json.loads(path.read_text())==rows,path
    else:
        path.write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
