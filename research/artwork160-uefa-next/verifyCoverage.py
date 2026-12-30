"""Reconcile actual runtime opening coverage after artwork import; never count guessed entrants."""
import csv,gzip,json,pathlib,collections
P=pathlib.Path(__file__).resolve().parent
R=P.parents[1]
def load(path):
    f=gzip.open(path,'rt') if str(path).endswith('.gz') else path.open()
    with f:return list(csv.DictReader(f))
before=load(P/'baseline-missing.csv.gz')
after=[r for r in load(R/'research/artwork152/competition-crest-missing.csv') if r['knownParticipant']=='true' and r['covered']=='false' and r['category'] in ('playable','feederOnly')]
plan=json.loads((P/'accepted.json').read_text())
key=lambda r:(r['start'],r['code'],r['id'],r['category'])
old={key(r) for r in before};new={key(r) for r in after}
assert new<=old,sorted(new-old)[:10]
fixed=old-new
assert {k[2] for k in fixed}=={r['id'] for r in plan},(len(fixed),len(plan))
for r in plan:
    assert not any(k[2]==r['id'] for k in new),r['id']
for cat in ('playable','feederOnly'):
    a={r['id'] for r in before if r['category']==cat};b={r['id'] for r in after if r['category']==cat}
    print(cat,'unique missing IDs',len(a),'->',len(b),'(reduced by',len(a-b),')')
    print(cat,'opening missing rows',sum(k[3]==cat for k in old),'->',sum(k[3]==cat for k in new))
with gzip.GzipFile(P/'remaining-missing.csv.gz','wb',mtime=0) as g:
    import io
    buf=io.StringIO(newline='');w=csv.DictWriter(buf,fieldnames=list(after[0]),lineterminator='\n');w.writeheader();w.writerows(after);g.write(buf.getvalue().encode())
report={cat:{'beforeUnique':len({r['id'] for r in before if r['category']==cat}),'afterUnique':len({r['id'] for r in after if r['category']==cat}),'beforeRows':sum(k[3]==cat for k in old),'afterRows':sum(k[3]==cat for k in new)} for cat in ('playable','feederOnly')}
uefa=set('ALB AND ARM AUT AZE BEL BIH BLR BUL CRO CYP CZE DEN ENG ESP EST FIN FRA FRO GEO GER GIB GRE HUN IRL ISL ISR ITA KAZ KOS LIE LTU LUX LVA MDA MKD MLT MNE NED NIR NOR POL POR ROU RUS SCO SMR SRB SUI SVK SVN SWE TUR UKR WAL'.split())
def eligible(r):return r['category']=='playable' and r['code'].split('.')[0] in uefa
def top(r):return eligible(r) and r['code'].split('.')[1]=='1'
for label,fn in [('UEFAPlayable',eligible),('UEFATopFlight',top)]:
    a={r['id'] for r in before if fn(r)};b={r['id'] for r in after if fn(r)};report[label]={'beforeUnique':len(a),'afterUnique':len(b)};print(label,len(a),'->',len(b))
assert {r['id'] for r in before if r['category']=='playable' and not eligible(r)}=={r['id'] for r in after if r['category']=='playable' and not eligible(r)}
(P/'coverage-delta.json').write_text(json.dumps(report,indent=2)+'\n')
print(f'Actual runtime audit resolved {len(fixed)} recorded missing opening appearances, no regressions.')
