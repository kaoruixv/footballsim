"""Import the complete owner-reviewed two-date CSV as a versioned simulation overlay."""
import csv,json,math,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
base=json.loads((root/'src/engine/club/eloRatingsV2.json').read_text())
dates=['2026-01-01','2026-07-01']
with Path(sys.argv[1]).open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
assert len(rows)==len(base)==4152
assert set(r['club_id'] for r in rows)==set(base)
values={}
for r in rows:
    v=[float(r['elo_'+d]) for d in dates]
    assert all(math.isfinite(x) and 500<=x<=2300 for x in v),(r['club_name'],v)
    values[r['club_id']]=[int(x) if x.is_integer() else x for x in v]
(root/'src/engine/club/eloRatingsV6.json').write_text(json.dumps(dict(sorted(values.items())),ensure_ascii=False,separators=(',',':'))+'\n')
print('Imported',len(values),'clubs /',len(values)*2,'ratings')
