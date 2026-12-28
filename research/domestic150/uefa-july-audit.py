"""Revised depth audit. Read only; distinguish registration, admission and runtime.
Usage: python3 research/domestic150/uefa-july-audit.py /path/to/I1.sqlite
"""
import csv
import json
import sqlite3
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
targets = {host: {3: 'playable'} for host in 'AUT BIH BUL CZE HUN SVK CRO NIR'.split()}
targets['BIH'][2] = 'playable'
targets['CZE'][4] = 'feeder'
targets.update({host: {4: 'playable', 5: 'feeder'} for host in 'ITA FRA NED'.split()})
targets.update({host: {1: 'playable', 2: 'playable', 3: 'feeder'} for host in 'ALB CYP AZE KOS MDA'.split()})
db = sqlite3.connect(f'{Path(sys.argv[1]).resolve().as_uri()}?mode=ro', uri=True)
db.row_factory = sqlite3.Row
pinned = sqlite3.connect(f'{(root/"research/db150/FootballSim-1.5.0.sqlite").as_uri()}?mode=ro', uri=True)
reviewed = json.loads((root/'src/engine/club/domesticExpansion.json').read_text())
sql = '''select m.club_id,c.name,c.association from uncontested m join club c on c.id=m.club_id
where m.start=? and m.competition=? and m.edition=? and m.subgroup=? order by m.club_id'''
out = csv.writer(sys.stdout,lineterminator='\n')
out.writerow(['start','association','tier','competition','edition','group','clubs','runtime_clubs','cutoff_dated','i1_role','requested_role','logo','decision'])
for start in ('2026-01-01','2026-07-01'):
    for host,tiers in sorted(targets.items()):
        for tier,role in sorted(tiers.items()):
            fields=db.execute('''select competition,edition,subgroup,role,count(*) n,sum(dated) d,sum(baseline) b from uncontested
            where start=? and host=? and tier=? group by 1,2,3,4 order by 1,2,3,4''',(start,host,str(tier))).fetchall()
            for f in fields:
                code=f['competition']
                key=(start,code,f['edition'],f['subgroup'])
                rows=[tuple(r) for r in db.execute(sql,key)]
                runtime=0
                if code in reviewed[start]:
                    assert rows==pinned.execute(sql,key).fetchall()
                    observed={r[0] for r in rows}
                    active={c['id'] for c in reviewed[start][code]['clubs']}
                    assert active==observed|({'5d81be83dd034791ba9d'} if code=='MDA.3' else set())
                    runtime=len(active)
                    decision='restored-feeder-only' if reviewed[start][code]['rule'].get('feederOnly') else 'restored-reviewed'
                elif f['b']==f['n']:
                    assert rows==pinned.execute(sql,key).fetchall()
                    decision='preserve-existing-baseline'
                    runtime=f['n']
                elif code=='MDA.3' and start=='2026-07-01':
                    decision='hold-i1-withdrawal-cutoff-correction'
                elif role=='feeder':
                    decision='hold-feeder-route-review' if f['d']==f['n'] else 'hold-feeder-cutoff-and-route'
                else:
                    decision='hold-cutoff-or-format'
                logo=db.execute('select path from competition_logo where code=?',(code,)).fetchone()
                out.writerow([start,host,tier,code,f['edition'],f['subgroup'],f['n'],runtime,f['d'],f['role'],role,logo[0] if logo else '',decision])
