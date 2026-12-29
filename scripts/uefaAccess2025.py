"""Rebuild the 2025 access list and June draws after importUefaSeason.py.

Resolve Q2 participants back to Q1 slots, so a different result transfers
the in-game winner/loser. The runtime draw contains no historical scores.
"""
import json
from pathlib import Path

engine = Path('src/engine/club')
base = Path('club-data/c0-18/2026-01-01')
ledger = json.loads((engine / 'uefaQualifying2025.json').read_text())
packs = {code: json.loads((base / 'core' / f'UEFA.{code}.json').read_text())
         for code in ('cl', 'el', 'co')}
catalogue = {club['id']: club for club in json.loads((base / 'reserve.json').read_text())['clubs']}
for file in sorted((base / 'core').glob('*.json')):
    for club, data in json.loads(file.read_text()).get('clubs', {}).items():
        if club not in catalogue or catalogue[club]['elo'] is None:
            catalogue[club] = data

ties = {code: [] for code in packs}
entries = {}
seen = set()
outcomes = {}
paths = {'C': 'champions', 'M': 'main', 'L': 'league'}


def entrants(code, stage, clubs):
    direct = sorted(set(clubs) - seen)
    seen.update(clubs)
    if stage not in ('Q1', 'Q2', 'Q2C', 'Q2L', 'Q2M') and direct:
        slot = {'league': 'direct', 'Q3L': 'Q3L', 'Q3M': 'Q3M',
                'PO-C': 'PC', 'PO-M': 'PM', 'PO': 'P'}[stage]
        entries[code + '.' + slot] = direct


def slot(team):
    return outcomes.get(team, {'club': team})


for prefix in ('Q1', 'Q2', 'Q3', 'PO'):
    for code in packs:
        for stage, rows in ledger['UEFA.' + code + '/2025-26'].items():
            if not stage.startswith(prefix):
                continue
            entrants(code, stage, [row[1] for row in rows])
            if prefix not in ('Q1', 'Q2'):
                continue
            for first, last in zip(rows[::2], rows[1::2]):
                _, home, away, hg, ag = first
                assert last[1:3] == [away, home]
                ref = f'{code}.{prefix}.{len(ties[code])+1:02}'
                a, b = last[5].get('kicks', [0, 0]) if len(last) > 5 else (0, 0)
                margin = hg + last[4] - ag - last[3]
                assert bool(margin) != bool(a - b)
                winner, loser = (home, away) if (margin or b-a) > 0 else (away, home)
                ties[code].append(dict(id=ref, first=slot(home), second=slot(away),
                                       path=paths.get(stage[-1], 'champions' if code == 'cl' else 'main'),
                                       round=int(prefix[1])))
                if prefix == 'Q1':
                    outcomes[winner] = dict(tie=ref, take='winner')
                    outcomes[loser] = dict(tie=ref, take='loser')

for code, pack in packs.items():
    entrants(code, 'league', list(pack['clubs']))
assert len(seen) == 236
assert sum(map(len, ties.values())) == 119
keys = ('id', 'name', 'association', 'elo', 'eloDate', 'eloSource', 'eloMarker', 'estimate')
clubs = [{k: catalogue[id][k] for k in keys if k in catalogue[id]}
         for id in sorted(seen) if all(id not in p['clubs'] for p in packs.values())]
print(len(clubs), 'additional clubs', {k: len(v) for k, v in entries.items()})
(engine / 'uefaAccess2025.json').write_text(json.dumps(dict(clubs=clubs, ties=ties, entries=entries),
                                                       separators=(',', ':'), ensure_ascii=False)+'\n')
