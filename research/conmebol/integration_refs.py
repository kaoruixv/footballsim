"""Refresh references only from the reviewed 1.5.0 worktree. Never copy artwork."""
from pathlib import Path
import hashlib
import json
import sqlite3
import subprocess
import sys

root = Path(__file__).resolve().parent
base = Path(sys.argv[1]).resolve()
rev = '88cf9287d7fe4f2b6b8ba94a588aa20c0bda75c2'
if subprocess.check_output(['git','rev-parse','HEAD'],cwd=base,text=True).strip()!=rev:
    sys.exit('Wrong 1.5.0 revision')
db = sqlite3.connect((base/'research/db150/FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True)
db.row_factory=sqlite3.Row
inventory=json.loads((root/'logo-manifest.json').read_text())
refs={}
for kind,sql in [
    ('clubs','select club_id as id, owner, name, association, method, review, artwork.* from crest join club on club.id=crest.club_id join artwork using(path)'),
    ('competitions','select code as id, kind as method, artwork.* from competition_logo join artwork using(path)')]:
    for row in db.execute(sql):
        uid=row['id']
        current=inventory[kind].get(uid)
        if not current or current['status'] in ('direct','parent','older'):
            continue
        if kind=='clubs' and (row['association']!=current['association'] or row['review']):
            continue
        data=(base/row['path']).read_bytes()
        if hashlib.sha256(data).hexdigest()!=row['sha256'] or not row['url'] or not row['rights']:
            sys.exit('Missing or inconsistent source for '+uid)
        refs[uid]={k:row[k] for k in row.keys() if k not in ('webp','webp_bytes','pixels','review')}
result={'revision':rev,'references':dict(sorted(refs.items()))}
(root/'integration-refs.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
print(len(refs),'checked references')
