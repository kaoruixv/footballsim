"""Combine both verified I1 conference fields into one closed MLS competition."""
import hashlib
from pathlib import Path
DIVISIONS={
 'Northeast':['CF Montréal','New England Revolution','New York City FC','Philadelphia Union','New York Red Bulls','Toronto FC'],
 'Southeast':['Atlanta United','Charlotte FC','DC United','Inter Miami CF','Nashville SC','Orlando City SC'],
 'Central':['Chicago Fire FC','FC Cincinnati','Columbus Crew','Sporting Kansas City','Minnesota United FC','St Louis City SC'],
 'Southwest':['Austin FC','FC Dallas','Houston Dynamo FC','Los Angeles FC','LA Galaxy','San Diego FC'],
 'Northwest':['Colorado Rapids','Portland Timbers','Real Salt Lake','Seattle Sounders FC','San Jose Earthquakes','Vancouver Whitecaps FC']
}
SOURCES=['https://www.mlssoccer.com/news/mls-announces-2026-regular-season-schedule','https://www.mlssoccer.com/about/competition-guidelines','https://www.mlssoccer.com/news/major-league-soccer-announces-audi-2026-mls-cup-playoffs-schedule','https://www.mlssoccer.com/2027mlssprintseason/faq','https://www.mlssoccer.com/news/mls-announces-new-competition-format-for-the-2027-28-mls-season','https://www.mlssoccer.com/2027-28-mls-regular-season/faq']
def field(db,start):
    clubs=[dict(c) for c in db.execute("""SELECT c.id,c.name,c.association,m.subgroup FROM uncontested m JOIN club c ON c.id=m.club_id
      WHERE m.start=? AND m.host='USA' AND m.competition='mls' AND m.edition='2026' ORDER BY c.id""",(start,))]
    names={c['name']:c['id'] for c in clubs}
    assert len(clubs)==len(names)==30 and set(names)==set(sum(DIVISIONS.values(),[]))
    assert {c['name'] for c in clubs if c['association']=='CAN'}=={'CF Montréal','Toronto FC','Vancouver Whitecaps FC'}
    assert all(c['association'] in ('CAN','USA') for c in clubs)
    groups={g:[c['id'] for c in clubs if c['subgroup']==g] for g in ('East','West')}
    assert all(len(g)==15 for g in groups.values())
    for c in clubs: del c['subgroup']
    results=[]; scheduled=[]
    for line in (Path(__file__).parent/'mls-2026.tsv').read_text().splitlines():
        if line.startswith('#'): continue
        date,home,away,hg,ag=line.split('\t')
        pair=dict(date=date,home=names[home],away=names[away])
        if date<start:
            assert hg and ag
            results.append(dict(**pair,id=hashlib.sha256(f"USA.1/{date}/{home}/{away}".encode()).hexdigest()[:20],hg=int(hg),ag=int(ag),counts=True))
        else:
            scheduled.append(pair)
    allgames=results+scheduled
    assert len(allgames)==len({(g['home'],g['away']) for g in allgames})==510
    for c in clubs:
        id=c['id']; group=next(g for g in groups.values() if id in g)
        home=[g for g in allgames if g['home']==id]; away=[g for g in allgames if g['away']==id]
        assert len(home)==len(away)==17
        assert sum(g['away'] in group for g in home)==sum(g['home'] in group for g in away)==14
    assert len(results)==(218 if start=='2026-07-01' else 0)
    return dict(results=results,fixtures=scheduled,code='USA.1',title='Major League Soccer',associationName='United States',season='2026',tier=1,sourceCompetition='mls',clubs=clubs,
      rule=dict(calendar='summer',size=30,championship='mls',opens='02-21',closes='11-07',order=['won','gd','gf'],provisional=True),
      conferences=groups,divisions={g:[names[n] for n in ns] for g,ns in DIVISIONS.items()},sources=SOURCES+['https://footypulse.org/leagues/united-states/major-league-soccer/results'],
      note='MLS is closed. League-wide Shield and MLS Cup are distinct. Official edition formats; 2026 regular pairings sourced retrospectively with pre-July scores only; fixture dates are nominal Copenhagen display dates and projected for simulation. Later seasons use generated pairings and dates. Finer disciplinary/home/away tiebreakers and future playoff aggregate-tie and hosting procedures provisional.')
