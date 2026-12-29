"""Stable exact identity joins for completed standings. No activation of held records."""
import csv,sqlite3
from pathlib import Path
here=Path(__file__).parent
db=sqlite3.connect(here.parent/'db150'/'FootballSim-1.5.0.sqlite')
ids={name:id for id,name in db.execute("select id,name from club where association='RUS'")}
def table(code,phase,end,url,rows):
    for rank,row in enumerate(rows.strip().splitlines(),1):
        name,stats=row.split('|'); games,w,d,l,gf,ga,pts=map(int,stats.split())
        assert games==w+d+l and pts==3*w+d,(name,stats)
        yield dict(competition=code,phase=phase,completed=end,rank=rank,id=ids.get(name,''),name=name,played=games,won=w,drawn=d,lost=l,gf=gf,ga=ga,points=pts,source=url,status='historical-observation' if name in ids else 'hold-identity')
base='https://wildstat.ru/p/2007/ch/RUS_3_2025_2026_'
rows=[]
rows+=table('RUS.3.gold','autumn','2025-11-16',base+'1G',"""
Veles Moscow|18 9 6 3 26 12 33
Volgar Astrakhan|18 9 5 4 18 11 32
FC Tekstilshchik Ivanovo|18 8 6 4 24 16 30
Mashuk-KMV Pyatigorsk|18 8 6 4 20 17 30
Sibir Novosibirsk|18 7 3 8 26 18 24
Leningradets Leningrad Oblast|18 7 3 8 22 25 24
Tyumen|18 6 5 7 31 26 23
Dynamo Kirov|18 5 5 8 20 24 20
Alania Vladikavkaz|18 5 2 11 19 30 17
Dynamo-2 Moscow|18 1 9 8 9 36 12
""")
rows+=table('RUS.3.silver','autumn','2025-10-18',base+'1S',"""
Rodina-2 Moscow|14 7 4 3 18 12 25
Kaluga|14 7 3 4 20 14 24
Torpedo Miass|14 4 8 2 14 12 20
Irtysh Omsk|14 4 7 3 15 13 19
Kuban Krasnodar|14 4 6 4 14 14 18
Dynamo Vladivostok|14 5 2 7 13 16 17
Avangard Kursk|14 3 4 7 14 23 13
Murom|14 2 6 6 13 17 12
""")
rows+=table('RUS.3.gold','spring','2026-06-13',base+'2G',"""
Leningradets Leningrad Oblast|18 10 4 4 23 23 34
FC Tekstilshchik Ivanovo|18 10 2 6 29 18 32
Sibir Novosibirsk|18 9 5 4 28 20 32
Veles Moscow|18 8 4 6 20 12 28
Mashuk-KMV Pyatigorsk|18 5 11 2 20 13 26
Volgar Astrakhan|18 6 6 6 21 19 24
Kaluga|18 5 5 8 17 20 20
Rodina-2 Moscow|18 4 7 7 20 23 19
Torpedo Miass|18 3 7 8 13 23 16
Irtysh Omsk|18 1 7 10 11 31 10
""")
rows+=table('RUS.3.silver','spring','2026-06-14',base+'2S',"""
Dynamo Bryansk|18 11 3 4 23 19 36
Dynamo Kirov|18 8 9 1 31 16 33
Alania Vladikavkaz|18 7 5 6 23 22 26
Amkar Perm|18 6 6 6 30 26 24
Dynamo Vladivostok|18 6 6 6 21 20 24
Zenit-2 St. Petersburg|18 6 4 8 33 37 22
Dynamo-2 Moscow|18 5 7 6 29 36 22
Tyumen|18 5 5 8 25 25 20
Dynamo Stavropol|18 5 3 10 20 26 18
Kuban Krasnodar|18 4 6 8 17 25 18
""")
for group in {('RUS.3.gold','autumn'),('RUS.3.silver','autumn'),('RUS.3.gold','spring'),('RUS.3.silver','spring')}:
    a=[r for r in rows if (r['competition'],r['phase'])==group]
    assert all(r['id'] for r in a)
    assert sum(r['won'] for r in a)==sum(r['lost'] for r in a)
    assert sum(r['gf'] for r in a)==sum(r['ga'] for r in a)
    assert len({r['id'] for r in a})==len(a)
with (here/'membership-next-t3-standings.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
print('Verified',len(rows),'T3 exact standing observations with complete ID joins and balanced totals')
