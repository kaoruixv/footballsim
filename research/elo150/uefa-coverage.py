"""Reconcile the I3 field ledger with the private I2 snapshot. No admission changes."""
import csv
import json
from pathlib import Path
from subprocess import check_output
from collections import Counter, defaultdict
from snapshot import snapshot
from pack import staged_peers, opening_club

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
conditional = []
peers = staged_peers()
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
                key=(start,i,code,group)
                assert key in peers and peers[key]==int(r['estimate'])
                # This audit lists a conditional estimate, not a membership grant.
                # The importer must still obtain real pre-cutoff evidence.
                club={'id':i}
                for known,source in [('', ''),('2026-07-02','test-source')]:
                    try:
                        opening_club(peers,club,start=start,competition=code,group=group,known_by=known,source=source)
                    except ValueError:
                        pass
                    else:
                        raise AssertionError('Missing/late evidence accepted')
                conditional.append([start,code,group,i,role,peers[key],'prior-only','require-independent-dated-admission'])
            counts[method if method in ('locked','staged') else 'form' if int(r['tableGames']) else 'prior']+=1
        if not decision.startswith('hold'):
            assert not missing and len(ids)==int(row['runtime_clubs']),code
        writer.writerow([start,code,edition,group,row['i1_role'],role,decision,*[counts[k] for k in labels],'|'.join(missing)])
        totals[start,decision].update(counts)
with (root/'uefa-conditional.csv').open('w') as f:
    writer=csv.writer(f,lineterminator='\n')
    writer.writerow(['start','competition','group','id','role','estimate','confidence','activation'])
    writer.writerows(conditional)
assert len(conditional)==sum(c['staged'] for c in totals.values())
print(len(conditional),'conditional estimates, excluded from runtime')
for key,counts in totals.items():
    print(*key,sum(counts.values()),dict(counts))
