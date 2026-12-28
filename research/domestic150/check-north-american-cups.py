"""Read-only audit of frozen cup fields against I1 and the regional source."""
import collections
import json
import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parents[2]
fields = json.loads((root / 'src/engine/club/northAmericanCups.json').read_text())
records = [json.loads(line) for line in (root / 'research/concacaf/memberships.jsonl').read_text().splitlines()]
db = sqlite3.connect(root / 'research/db150/FootballSim-1.5.0.sqlite')
for code, source in [('USA.Cup', 'us_open'), ('CAN.Cup', 'can_champ'), ('USA.USLCup', 'usl_cup')]:
    field = fields[code]
    ids = {c['id'] for c in field['clubs']}
    assert ids == {r[3] for r in records if r[0] == source and r[1] == '2026'}
    assert len(ids) == len(field['clubs'])
    for c in field['clubs']:
        assert db.execute('select name, association from club where id=?', (c['id'],)).fetchone() == (c['name'], c['association'])
        assert c['association'] == code.split('.')[0]
    games = field['games']
    assert len({g['id'] for g in games}) == len(games)
    assert all(g['home'] in ids and g['away'] in ids and g['home'] != g['away'] for g in games)
    assert all(('hg' in g) == (g['date'] < '2026-07-01') for g in games)
    for g in games:
        if 'hg' in g:
            assert (g['hg'] == g['ag']) == ('kicks' in g)
    if code == 'USA.USLCup':
        assert set(collections.Counter(g['home'] for g in games).values()) == {2}
        assert set(collections.Counter(g['away'] for g in games).values()) == {2}
        assert len(games) == 84
    print(code, len(ids), len(games), sum('hg' in g for g in games), 'PASS')
