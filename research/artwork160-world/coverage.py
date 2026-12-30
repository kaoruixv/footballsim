"""Both-anchor runtime audit; count distinct known playable IDs, not appearances.
Run competitionCrestAudit.mjs first. Out-of-scope associations must be unchanged.
"""
import collections,csv,gzip,io,json,pathlib
P=pathlib.Path(__file__).resolve().parent
R=P.parents[1]
def read(p):
    with (gzip.open(p,'rt') if p.suffix=='.gz' else p.open()) as f:return list(csv.DictReader(f))
def write_gz(p,rows):
    s=io.StringIO(newline='');w=csv.DictWriter(s,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
    with gzip.GzipFile(p,'wb',mtime=0) as f:f.write(s.getvalue().encode())
base=read(P/'baseline-missing.csv.gz')
after=[x for x in read(R/'research/artwork152/competition-crest-missing.csv') if x['knownParticipant']=='true' and x['covered']=='false' and x['category'] in ('playable','feederOnly')]
conf={x['association_code']:x['confederation_id'] for x in read(R/'research/global-clubs/associations.csv')}
# The global research manifest omits GHA; it is a CAF member. Continental codes
# do not use country prefixes and are separately present in the runtime audit.
conf.update({'GHA':'CAF','AFC':'AFC','CAF':'CAF','CCAF':'CONCACAF','CONM':'CONMEBOL','OFC':'OFC'})
regions=('CAF','AFC','OFC','CONCACAF','CONMEBOL')
def region(x):return conf.get(x['code'].split('.')[0],'UEFA/other')
key=lambda x:(x['start'],x['code'],x['id'],x['category'])
old={key(x) for x in base};new={key(x) for x in after};assert new<=old,sorted(new-old)[:10]
tiers={(x['start'],x['code']):x['tier'] for x in read(P/'baseline-coverage.csv.gz')}
assert all(region(x) in regions for x in base if key(x) in old-new), 'out-of-scope removal'
def ids(rows,category='playable',area=None,top=False):
    return {x['id'] for x in rows if x['category']==category and (area is None or region(x)==area) and (not top or tiers[x['start'],x['code']]=='1')}
plans=[]
for folder in sorted(R.glob('research/artwork160-world-*')):
    p=folder/'import-plan.json'
    if p.exists():plans.extend(json.loads(p.read_text()))
accepted={x['id'] for x in plans}
assert len(accepted)==len(plans)
assert accepted<=ids(base), 'only playable IDs may be imported'
assert {k[2] for k in old-new}==accepted,'removed rows and accepted stable IDs differ'
assert not accepted&ids(after),'accepted crest still missing'
summary={}
for label,area in [(r,r) for r in regions]+[('UEFA/other','UEFA/other'),('global',None)]:
    summary[label]={'playableBefore':len(ids(base,area=area)),'playableAfter':len(ids(after,area=area)),'topFlightBefore':len(ids(base,area=area,top=True)),'topFlightAfter':len(ids(after,area=area,top=True))}
world=set().union(*(ids(base,area=r) for r in regions)); worldAfter=set().union(*(ids(after,area=r) for r in regions)); wt=set().union(*(ids(base,area=r,top=True) for r in regions)); wta=set().union(*(ids(after,area=r,top=True) for r in regions));summary['nonUEFA']={'playableBefore':len(world),'playableAfter':len(worldAfter),'topFlightBefore':len(wt),'topFlightAfter':len(wta)}
report={'baseline':'26ebe877','scope':summary,'knownMissingRowsBefore':len(old),'knownMissingRowsAfter':len(new),'removedRows':len(old-new),'newRows':len(new-old),'acceptedIds':sorted(accepted),'feederDistinctBefore':len(ids(base,'feederOnly')),'feederDistinctAfter':len(ids(after,'feederOnly'))}
(P/'coverage-delta.json').write_text(json.dumps(report,indent=2)+'\n');write_gz(P/'remaining-missing.csv.gz',after)
print(json.dumps(report,indent=2))
