"""Export the UEFA subset to stdout for a standalone integration checkout."""
import csv
import json
import subprocess
import sys
from pathlib import Path

root = Path(__file__).parent
engine = Path('src/engine/club')
locks = json.loads((engine/'eloRatingsV8.json').read_text())
live = json.loads((engine/'eloGlobalV9.json').read_text())
west = '98527baefb878e358b1171607856e6b5c77583ab'
trophy = json.loads(subprocess.check_output(['git','show',west+':research/west/cups/trophy.json']))
subset = {}
starts = ['2026-01-01','2026-07-01']
with (root/'openings.csv').open() as f:
    for row in csv.DictReader(f):
        i = row['id']
        col = starts.index(row['start'])
        rating = live.get(i,[None,None])[col]
        if rating is None or not row['region'].startswith('UEFA'):
            continue
        assert i not in locks and row['method'] not in ('staged','withheld')
        assert rating==int(row['estimate'])
        subset.setdefault(i,[None,None])[col] = rating

fields = json.loads((root/'uefa-fields.json').read_text())
for col,start in enumerate(starts):
    def covered(i):
        return i in locks and locks[i][col] is not None or i in subset and subset[i][col] is not None

    core = Path('club-data/c0-18')/start/'core'
    clubs = {i for p in core.glob('*.json') for i in json.loads(p.read_bytes())['clubs']}
    assert clubs and all(map(covered,clubs)), sorted(i for i in clubs if not covered(i))[:5]
    restored = [i for field in fields[start].values() for i in field['ids']]
    assert len(set(restored))==len(restored)==[0,174][col] and all(map(covered,restored))
    # Check the research entrant list separately. It does not activate a cup.
    cup = trophy['snapshots'][start]
    entrants = {c['clubId'] for c in cup['entrants']}
    assert len(entrants)==len(cup['entrants'])==336 and all(map(covered,entrants))
    if col==0:
        ties = cup['round4HomeAwayClubIds']
        teams = {i for pair in ties for i in pair}
        assert len(ties)==16 and all(len(pair)==2 for pair in ties)
        assert len(teams)==32 and teams<=entrants
    print(start,len(clubs),'core',len(restored),'restored',len(entrants),'FA Trophy',
          sum(v[col] is not None for v in subset.values()),'UEFA estimates',file=sys.stderr)
print(json.dumps(subset,sort_keys=True,separators=(',',':')))
