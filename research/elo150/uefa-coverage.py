"""Reconcile the I3 field ledger with the private I2 snapshot. No admission changes."""
import csv
import json
from pathlib import Path
from subprocess import check_output
from collections import Counter, defaultdict
from snapshot import snapshot

root = Path(__file__).parent
i3 = '2db4920d019c6e73b68215dbb7a3b230a4fb7ddc'
ledger = check_output(['git','show',i3+':research/domestic150/uefa-july-audit.csv'],text=True)
fields = json.loads((root/'uefa-fields.json').read_text())
with (root/'openings.csv').open() as f:
    openings = {(r['start'],r['id']):r for r in csv.DictReader(f)}
db,_ = snapshot()
by_field = defaultdict(set)
for start,code,edition,group,kind,i in db.execute('select start,competition,edition,subgroup,role,club_id from uncontested'):
    by_field[start,code,edition,group,kind].add(i)

totals = defaultdict(Counter)
with (root/'uefa-coverage.csv').open('w') as f:
    writer = csv.writer(f,lineterminator='\n')
    labels = ['locked','form','prior','staged']
    writer.writerow(['start','competition','edition','group','i1_role','role','decision',*labels,'staged_ids'])
    for row in csv.DictReader(ledger.splitlines()):
        start,code,edition,group,role,decision = (row[k] for k in
            ('start','competition','edition','group','requested_role','decision'))
        ids = by_field[start,code,edition,group,row['i1_role']]
        assert len(ids)==int(row['clubs']),(row,len(ids))
        if decision.startswith('restored'):
            active = set(fields[start][code]['ids'])
            assert active==ids|({'5d81be83dd034791ba9d'} if code=='MDA.3' else set())
            ids = active
        counts,missing = Counter(),[]
        for i in sorted(ids):
            r = openings[start,i]
            method = r['method']
            assert method!='withheld'
            if method=='staged':
                missing.append(i)
            counts[method if method in ('locked','staged') else 'form' if int(r['tableGames']) else 'prior']+=1
        if not decision.startswith('hold'):
            assert not missing and len(ids)==int(row['runtime_clubs']),code
        writer.writerow([start,code,edition,group,row['i1_role'],role,decision,*[counts[k] for k in labels],'|'.join(missing)])
        totals[start,decision].update(counts)
for key,counts in totals.items():
    print(*key,sum(counts.values()),dict(counts))
