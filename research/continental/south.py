"""Freeze roster IDs and the last ranking available at both anchors. No results."""
import json, sqlite3
from pathlib import Path

root = Path(__file__).resolve().parents[2]
db = sqlite3.connect(f'file:{root}/research/db150/FootballSim-1.5.0.sqlite?mode=ro', uri=True)
archive = json.loads((root/'research/conmebol/archive.json').read_text())
ranking = {r['club_id']:r['position'] for r in archive['conmebol_ranking'] if r['as_of']=='2025-12-15'}
assert len(ranking)==185
clubs, pools = {}, {}
for host, n in zip('ARG BRA BOL CHI COL ECU PAR PER URU VEN'.split(),(30,20,16,16,20,16,12,18,16,14)):
    fields = []
    for start in ('2026-01-01','2026-07-01'):
        rows = db.execute("""SELECT id,association,name FROM uncontested JOIN club ON id=club_id
        WHERE start=? AND host=? AND tier=1 ORDER BY id""",(start,host)).fetchall()
        assert len(rows)==n and all(a==host for _,a,_ in rows)
        fields.append([i for i,_,_ in rows])
        clubs.update({i:(a,name) for i,a,name in rows})
    assert fields[0]==fields[1]
    pools[host]=fields[0]
out = root/'src/engine/club/global/south.json'
out.write_text(json.dumps(dict(clubs=clubs,pools=pools,ranking=ranking),ensure_ascii=False,indent=2)+'\n')
