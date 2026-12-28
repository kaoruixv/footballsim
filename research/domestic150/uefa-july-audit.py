"""Audit the requested July depth against a supplied verified I1 snapshot.
No retrospective-only entry is activated by this script.
Usage: python3 research/domestic150/uefa-july-audit.py /path/to/I1.sqlite
"""
import csv
import sqlite3
import sys
from pathlib import Path

targets = {host: (3,) for host in 'AUT AZE BIH BUL CRO CZE HUN KOS MDA NIR SVK'.split()}
targets.update({host: (4,) for host in 'ITA FRA NED'.split()})
targets.update({host: (3,4) for host in 'ALB CYP'.split()})
db = sqlite3.connect(f'{Path(sys.argv[1]).resolve().as_uri()}?mode=ro', uri=True)
db.row_factory = sqlite3.Row
pinned = sqlite3.connect(Path(__file__).resolve().parents[1]/'db150/FootballSim-1.5.0.sqlite')
sql = '''select m.club_id,c.name,c.association from uncontested m join club c on c.id=m.club_id
where m.start='2026-07-01' and m.competition=? and m.edition=? and m.subgroup=? order by m.club_id'''
out = csv.writer(sys.stdout,lineterminator='\n')
out.writerow(['association','tier','competition','edition','group','clubs','cutoff_dated','role','logo','decision'])
for host,tiers in sorted(targets.items()):
    for tier in tiers:
        fields=db.execute('''select competition,edition,subgroup,role,count(*) n,sum(dated) d from uncontested
        where start='2026-07-01' and host=? and tier=? group by 1,2,3,4 order by 1,2,3,4''',(host,str(tier))).fetchall()
        for f in fields:
            code=f['competition']
            if code in ('NIR.3','CRO.3'):
                key=(code,f['edition'],f['subgroup'])
                assert [tuple(r) for r in db.execute(sql,key)]==pinned.execute(sql,key).fetchall()
                assert f['n']==(12 if code=='NIR.3' else 16)
                decision='restored-reviewed'
            else:
                decision='hold-cutoff-or-format'
            logo=db.execute('select path from competition_logo where code=?',(code,)).fetchone()
            out.writerow([host,tier,code,f['edition'],f['subgroup'],f['n'],f['d'],f['role'],logo[0] if logo else '',decision])
