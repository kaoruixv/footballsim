"""Rebind positional source references from I1 88cf9287 to the integrated DB.
Run once against the original evidence files and extracted original SQLite file.
"""
import csv, json, sqlite3, sys
from collections import defaultdict
from pathlib import Path
root = Path(__file__).parent
keys = 'raw_id,host,tier,role,competition,edition,subgroup,provenance'
old = sqlite3.connect(sys.argv[1])
new = sqlite3.connect('research/db150/FootballSim-1.5.0.sqlite')
source = dict((r[0],r[1:]) for r in old.execute(f'select ref,{keys} from observation'))
target = defaultdict(list)
for ref,*key in new.execute(f'select ref,{keys} from observation'):
    target[tuple(key)].append(ref)
changes = {}
def bind(ref):
    key = source[ref]
    candidates = target[key]
    if not candidates and key[1:5]==('BRA','3','league','conmebol_bra3'):
        candidates = target[key[:3]+('feeder',)+key[4:]]
    assert len(candidates)==1,(ref,key,candidates)
    dest, = candidates
    changes[ref] = dest
    return dest
# Build all replacements before modifying any inputs.
alloc = json.loads((root/'allocations.json').read_text())
alloc = {k:[bind(x) for x in v] for k,v in alloc.items()}
entrants = [bind(x) for x in (root/'entrants.txt').read_text().splitlines()]
tables = {}
for name in ['brazil.csv','wdl.csv','first-round.csv']:
    with (root/name).open() as f:
        reader = csv.DictReader(f)
        tables[name] = reader.fieldnames, [dict(r,ref=bind(r['ref'])) for r in reader]
(root/'allocations.json').write_text(json.dumps(alloc,separators=(',',':'))+'\n')
(root/'entrants.txt').write_text('\n'.join(entrants)+'\n')
for name,(fields,rows) in tables.items():
    with (root/name).open('w',newline='') as f:
        w=csv.DictWriter(f,fields,lineterminator='\n')
        w.writeheader(); w.writerows(rows)
with (root/'ref-rebind.csv').open('w',newline='') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['old_ref','new_ref'])
    w.writerows(sorted(changes.items()))
print(len(changes),'distinct source refs verified')
