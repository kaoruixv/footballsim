"""Rebuild private validation ledgers from the frozen opening and outcome data."""
import csv
import hashlib
import json
from pathlib import Path
from masks import evaluate_masks, paired_errors
from promotion import promotion_test

root = Path(__file__).parent
def write(file,header,rows):
    with (root/file).open('w',newline='') as f:
        w = csv.writer(f,lineterminator='\n')
        w.writerow(header.split())
        w.writerows(rows)

def run():
    exceptions = Path('ELO-V8-EXCEPTIONS.json')
    origin = Path('src/engine/club/eloRatingsV2.json')
    edited = {v['id'] for v in json.loads(exceptions.read_text())}
    with (root/'openings.csv').open() as f:
        masks,rows = evaluate_masks(list(csv.DictReader(f)),edited,json.loads(origin.read_text()))
    changes = paired_errors(rows)
    write('masked.csv','start panel fold id family host tier actual prediction radius calibrationN origin calibrationTier legacy',rows)
    promotions,rows = promotion_test(json.loads((root/'promotion.json').read_text()))
    write('movers.csv','seasonEnd date mover opponent route edge actual carry tierOnly unshrunk candidate',rows)
    assert len(rows)==370 and promotions['all']['n']==283
    assert promotions['automatic']['n']+promotions['playoff']['n']==283
    inputs = [exceptions,origin,root/'snapshot.py',root/'audit.json']+[root/f for f in ('openings.csv','promotion.json','promotion.py','masks.py','tiers.py',
                                             'diagnostics.py','backtest.py','results.py')]
    report = dict(masks=masks,leagueComparison=changes,promotions=promotions,
                  sha256={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs})
    (root/'diagnostics.json').write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
    for k,v in masks.items():
        if k.endswith(' all'):
            print(k,v)
    print('Promotion forecasts',promotions['all']['n'],'games')

if __name__=='__main__':
    run()
