"""Out-of-fold opening diagnostics only. Neither anchor trains the other."""
from collections import Counter, defaultdict
from hashlib import sha256
import sqlite3
from math import ceil
from statistics import mean, median

def fold(key):
    return int(sha256(('142/'+key).encode()).hexdigest(),16)%5

def evaluate_masks(rows,edited,origin):
    db = sqlite3.connect('file:research/db150/FootballSim-1.5.0.sqlite?mode=ro',uri=True)
    baseline = set(db.execute('select start,club_id,host,tier from membership where baseline=1'))
    db.close()
    report,ledger = {},[]
    for start in sorted({r['start'] for r in rows}):
        anchors = {r['id']:r for r in rows if r['start']==start and r['method']=='locked'
                   and r['tier'] and r['id'] not in edited}
        def pool(i):
            return anchors[i]['host'],int(anchors[i]['tier'])
        def rating(i):
            return float(anchors[i]['estimate'])
        def root(i):
            visited = set()
            while i in anchors and anchors[i]['parent']:
                assert i not in visited
                visited.add(i)
                i = anchors[i]['parent']
            return i
        parent = {i:root(i) for i in anchors}
        counts = Counter((pool(i),rating(i)) for i in anchors)
        # Exclude repeated labels from scoring and calibration. Keep the
        # actual unedited prior training population, including ties.
        unique = {i for i in anchors if counts[pool(i),rating(i)]==1}
        for mode in ['club','family','league','feeder']:
            def group(i):
                return parent[i] if mode in ('club','family') else '/'.join(map(str,pool(i)))
            def target(i):
                r = anchors[i]
                if mode=='feeder':
                    return r['role']=='feeder'
                if r['role']!='league':
                    return False
                if mode=='league':
                    return True
                return bool(r['kind'])==(mode=='family')
            results = defaultdict(list)
            results['all'] = []
            results['originally-sourced'] = []
            for outer in range(5):
                test = sorted(i for i in unique if target(i) and fold(group(i))==outer)
                excluded = {parent[i] for i in test}
                calibration = {(outer+1)%5}
                if mode=='family':
                    calibration.update({(outer+2)%5,(outer+3)%5})
                cal = sorted(i for i in unique if target(i) and fold(group(i)) in calibration
                             and parent[i] not in excluded)
                excluded.update(parent[i] for i in cal)
                train = sorted(i for i in anchors if parent[i] not in excluded
                               and (start,i,anchors[i]['host'],anchors[i]['tier']) in baseline
                               and (mode=='family' or fold(group(i)) not in calibration | {outer}))
                assert not excluded.intersection(parent[i] for i in train)
                peers = defaultdict(list)
                for i in train:
                    peers[pool(i)].append(rating(i))
                centres = {k:median(v) for k,v in peers.items() if len(v)>=6}
                gaps = [centres[h,t-1]-v for (h,t),v in centres.items()
                        if (h,t-1) in centres and centres[h,t-1]>v]
                def predict(i):
                    h,t = pool(i)
                    base = max((b for host,b in centres if host==h and b<=t),default=None)
                    if base is None:
                        return None  # no supported local reference
                    gap = centres.get((h,base-1),0)-centres[h,base]
                    step = min(180,max(65,gap)) if gap>0 else round(median(gaps))
                    return round(max(500,centres[h,base]-(t-base)*step))
                calibration_errors = defaultdict(list)
                for i in cal:
                    prediction = predict(i)
                    if prediction is not None:
                        for key in ('all',anchors[i]['tier']):
                            calibration_errors[key].append(abs(rating(i)-prediction))
                for i in test:
                    point = predict(i)
                    r = anchors[i]
                    key = r['tier'] if len(calibration_errors[r['tier']])>=50 else 'all'
                    errors = sorted(calibration_errors[key])
                    radius = errors[ceil(.9*(len(errors)+1))-1] if len(errors)>=50 else None
                    label = 'originally-estimated' if origin[i][2+int(start=='2026-07-01')] else 'originally-sourced'
                    ledger.append([start,mode,outer,i,parent[i],r['host'],r['tier'],rating(i),point,radius,len(errors),label,key])
                    results[label].append((rating(i),point,radius))
                    for key in ['all',r['tier']]:
                        results[key].append((rating(i),point,radius))
            for key,vs in sorted(results.items()):
                err = [abs(y-p) for y,p,_ in vs if p is not None]
                covered = [abs(y-p)<=w for y,p,w in vs if p is not None and w is not None]
                report[start+' '+mode+' '+key] = dict(eligible=len(vs),n=len(err),
                    mae=mean(err) if err else None, intervalN=len(covered),
                    coverage=mean(covered) if covered else None,
                    absErrorQuantiles=[sorted(err)[int(q*(len(err)-1))] for q in (.1,.5,.9)] if err else [])
    return report,ledger
