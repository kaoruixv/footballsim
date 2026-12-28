"""Reconcile the independent stadium batch with the newer maintenance importer."""
import csv,json,pathlib,subprocess
root=pathlib.Path(__file__).resolve().parents[2]; directory=root/'research/stadium152'
base=root/'club-data/profiles'
scope=json.loads((directory/'opening-scope.json').read_text())['clubs']
verified=json.loads((base/'verified-grounds.json').read_text())['venues']
previous={}; current={}
for path in sorted((base/'records').glob('*.json')):
    current.update(json.loads(path.read_text()))
    old=subprocess.check_output(['git','show','f6f1375a:'+str(path.relative_to(root))],cwd=root)
    previous.update(json.loads(old))
assert len(previous)==6402 and previous.keys()<=current.keys()
for id,old in previous.items():
    c=current[id]
    for k,v in old.items():
        assert (c[k][:len(v)] if k in ('regionalGrounds','reportedGrounds') else c[k])==v,(id,k)
assert json.loads((base/'verified-grounds.json').read_text())==json.loads(subprocess.check_output(['git','show','f6f1375a:club-data/profiles/verified-grounds.json'],cwd=root))
def fields(c):
    references=[*c.get('regionalGrounds',[]),*c.get('providerGrounds',[]),*[verified[r['venue']] for r in c.get('grounds',[])]]
    return {'name':bool(references or c.get('groundObservation')),
            'capacity':any(r.get('capacity') for r in references),
            'groundLocation':any(r.get('city') or r.get('listedLocation') for r in references),
            'coordinates':any(r.get('coordinates') for r in references),
            'reportedOnly':bool(c.get('reportedGrounds')) and not(references or c.get('groundObservation'))}
def counts(ids,records):
    f=[fields(records.get(i,{})) for i in ids]
    return {'clubs':len(ids),'profiles':sum(i in records for i in ids),**{k:sum(r[k] for r in f) for k in ('name','capacity','groundLocation','coordinates','reportedOnly')}}
scopes={}
for start in ('2026-01-01','2026-07-01','union'):
    group={}
    for role in ('playable','feederOnly','globalPool'):
        if start=='union':ids={cid for cid,c in scope.items() if c['priority']==role}
        else:ids={cid for cid,c in scope.items() if role in c['anchors'].get(start,[])}
        group[role]={'maintenance':counts(ids,previous),'combined':counts(ids,current)}
    scopes[start]=group
report={'base':'f6f1375a','sourceCommit':'1a4144b5','preservedProfiles':len(previous),'profiles':len(current),'scopes':scopes}
(directory/'integration-coverage.json').write_text(json.dumps(report,indent=2)+'\n')
with (directory/'integration-residual.csv').open('w') as f:
    fields_out=['id','association','name','priority','missing','reportedOnly','identityHold']
    w=csv.DictWriter(f,fieldnames=fields_out,lineterminator='\n');w.writeheader()
    for id,c in sorted(scope.items(),key=lambda kv:(kv[1]['priority']!='playable',kv[1]['priority']!='feederOnly',kv[1]['association'],kv[1]['name'])):
        g=fields(current.get(id,{}));missing=[k for k in ('name','capacity','groundLocation','coordinates') if not g[k]]
        if missing:w.writerow({'id':id,'association':c['association'],'name':c['name'],'priority':c['priority'],'missing':';'.join(missing),'reportedOnly':g['reportedOnly'],'identityHold':any(c[k] for k in ('identityReview','identityConflict','nameConflict'))})
print(json.dumps(report,indent=2))
