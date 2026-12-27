#!/bin/bash
# Test only the dated membership delta against the private database snapshot.
set -euo pipefail
cd "$(dirname "$0")/../.."
ref=88cf9287d7fe4f2b6b8ba94a588aa20c0bda75c2
stage=$(mktemp -d "${TMPDIR:-/tmp}/east-import.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
git archive "$ref" research club-data/c0-18 src/engine/club src/data/competitionLogos.json \
    public/competition-logos public/THIRD-PARTY-NOTICES.txt | tar -xf - -C "$stage"
cp research/uefa-east/{members.jsonl,divisions.jsonl,coverage.csv} "$stage/research/uefa-east/"
gitdir=$(git rev-parse --absolute-git-dir)
cd "$stage"
python3 -B research/db150/build.py >build.log || { tail -15 build.log; exit 1; }
python3 -B research/db150/validate.py
GIT_DIR="$gitdir" python3 -B research/db150/logos/validate.py
python3 - <<'PY'
import json, sqlite3
from pathlib import Path
root=Path('research')
db=sqlite3.connect('file:research/db150/FootballSim-1.5.0.sqlite?mode=ro',uri=True)
rows=list(map(json.loads,(root/'uefa-east/members.jsonl').open()))
observed={ref:(raw,code,status) for ref,raw,code,status in db.execute(
    "select ref,raw_id,competition,status from observation where ref like 'uefa-east:%'")}
placed=set(db.execute("""select e.ref,e.start from evidence_rows e
    join membership m using(start,club_id,competition) where e.ref like 'uefa-east:%'"""))
assert len(rows)==len(observed)
for j,row in enumerate(rows):
    key='uefa-east:'+str(j)
    assert observed[key][:2]==(row['id'],row['code'])
    assert ((key,row['start']) in placed)==(row['identity']!='review-collision'),key
print('PASS',len(rows),'observations,',len(placed),'placed,',len(rows)-len(placed),'identity holds')
PY
