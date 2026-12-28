"""Rebuild from adjacent verified worktrees, without editing upstream data."""
import csv, hashlib, json, sqlite3, sys
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[1]
work = root.parent
db = sqlite3.connect(f'file:{work}/150-database-cloud/research/db150/FootballSim-1.5.0.sqlite?mode=ro', uri=True)
ratings = {(r['start'],r['id']):r for r in csv.DictReader((work/'150-elo/research/elo150/openings.csv').open())}
archive = json.loads((work/'expansion-conmebol/research/conmebol/archive.json').read_text())
opening = json.loads((here/'south-opening.json').read_text())
# Matrices use the row index in each Apertura table. Never assign dates
# to undated results. Check each row before using it to orient the return leg.
for host,games in json.loads((here/'south-pairs.json').read_text()).items():
    rows=opening['carry'][host]
    assert len({tuple(sorted((h,a))) for h,a,*_ in games})==len(games)
    for i,(_,p,w,d,l,gf,ga,pts) in enumerate(rows):
        scores=[(x,y) if h==i else (y,x) for h,a,x,y in games if i in (h,a)]
        assert (len(scores),sum(x>y for x,y in scores),sum(x==y for x,y in scores),
                sum(x for x,y in scores),sum(y for x,y in scores))==(p,w,d,gf,ga)
starts = ['2026-01-01','2026-07-01']
fields = {}
for host,sizes in dict(ARG=(30,36),COL=(20,16),CHI=(16,16),URU=(16,14),ECU=(16,12),PAR=(12,16),PER=(18,17),BOL=(16,69),VEN=(14,17)).items():
    for tier,size in enumerate(sizes,1):
        code = f'{host}.{tier}'
        field = fields[code] = dict(clubs={},estimates={},results=[])
        for start in starts:
            clubs = {i:dict(name=n,group=g) for i,n,g in db.execute('select id,name,subgroup from membership join club on id=club_id where host=? and tier=? and start=? order by id',(host,str(tier),start))}
            assert len(clubs)==size and (not field['clubs'] or field['clubs']==clubs)
            field['clubs']=clubs
            archived={m['club_id'] for m in archive['memberships'] if ('bol1' if code=='BOL.2' else host+str(tier)) in m['sources']}
            assert clubs.keys() <= archived and len(archived)==size+(code=='PER.2')
            estimates=field['estimates'][start]={}
            for i in clubs:
                r=ratings[start,i]
                assert r['host']==host and r['tier']==str(tier)
                if r['method']!='staged': estimates[i]=int(r['estimate'])
            assert tier==2 or len(estimates)==size
        if tier==2: continue
        if host in opening['carry']:
            rows=opening['carry'][host]
            assert len(rows)==size and {r[0] for r in rows}==clubs.keys() and opening['champions'][host] in clubs
            for i,p,w,d,l,g,a,pts in rows: assert p==w+d+l
        for date,h,a,hg,ag in opening['res'].get(host,[]):
            assert h in clubs and a in clubs and starts[0]<=date<starts[1]
            uid=hashlib.sha256((code+date+h+a).encode()).hexdigest()[:20]
            field['results'].append(dict(id=uid,date=date,home=h,away=a,hg=hg,ag=ag,counts=True))
out=root/'src/engine/club/south.json'
data=json.dumps(fields,ensure_ascii=False,separators=(',',':'))+'\n'
if '--check' in sys.argv: assert data==out.read_text()
else: out.write_text(data)
print([(s,sum(len(f['estimates'][s]) for f in fields.values())) for s in starts])
