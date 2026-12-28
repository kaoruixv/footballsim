"""Season shapes and unordered sporting pools. Never import final domestic ranks."""
from collections import Counter,defaultdict
from pathlib import Path
import json
root=Path(__file__).resolve().parents[2]
from i1 import snapshot
db=snapshot()
base=root/'src/engine/club/global'
clubs={i:(a,n) for i,a,n in db.execute('select id,association,name from club')}
africa=json.loads((root/'research/caf/caf.json').read_text())
asia=json.loads((base/'opening.json').read_text())
# Official 2027/28 allocation, direct and indirect slots before titleholder adjustments.
west='KSA UAE IRN QAT UZB JOR IRQ BHR OMA KUW TKM TJK KGZ LBN IND BAN SYR MDV BHU PLE NEP AFG SRI YEM PAK'.split()
east='JPN KOR THA CHN AUS MAS SGP VIE CAM IDN HKG PHI TPE MYA MNG PRK LAO MAC BRU TLS GUM NMI'.split()
def slots(zone):
    rows=[[3,2,1,0,0,0],[3,1,1,0,0,0],[3,0,1,0,0,0],[2,0,1,0,0,0],[1,1,1,0,0,0],[1,0,1,0,0,0],[0,1,1,0,0,0]]
    rows+=[[0,0,1,1,0,0]]*3
    for i in range(10,len(zone)):
        direct=int(zone==west and i<13)
        rows.append([0,0,0,int(i<12),direct,1-direct])
    return dict(zip(zone,rows))
allocation={'West':slots(west),'East':slots(east)}
shape={}
for k,code,w,d1,d2 in [('elite27','AFC.elite',18,14,14),('two27','AFC.two',16,12,13),('challenge27','AFC.challenge',15,5,3)]:
    a=[clubs[i][0] for i in asia[k]]
    shape[code]={'West':a[:d1],'West preliminary':a[d1:w],'East':a[w:w+d2],'East preliminary':a[w+d2:]}
archive=defaultdict(set)
caf={}
for code,target in [('CAF.cl','caf_cl'),('CAF.cc','caf_cc')]:
    rows=[r for r in africa['continental_entries'] if r['competition_id']==target]
    caf[code]=dict(Counter(clubs[r['club_id']][0] for r in rows if r['edition']=='2026/27'))
    for r in rows:
        i=r['club_id']
        if i in clubs:archive[clubs[i][0]].add(i)
assert [sum(q.values()) for q in caf.values()]==[61,56]
output={}
for start in ['2026-01-01','2026-07-01']:
    output[start]={}
    for region,hosts in [('CAF',sorted(archive)),('AFC',west+east)]:
        pools={}
        fallback=[]
        for a in hosts:
            ids=[i for i, in db.execute("select distinct club_id from uncontested where host=? and tier=1 and start=? order by club_id",(a,start)) if clubs[i][0]==a and 'reserve' not in clubs[i][1].lower()]
            if region=='CAF' and not ids:
                ids=sorted(archive[a])
                fallback.append(a)
            if ids:pools[a]=ids
        catalogue={i:clubs[i] for ids in pools.values() for i in ids}
        if region=='CAF':
            for a in set().union(*caf.values()):assert len(pools[a])>=sum(q.get(a,0) for q in caf.values()),a
        output[start][region]=dict(pools=pools,clubs=catalogue,nominationPools=fallback)
west_data=json.loads((root/'research/afc-west/regional.json').read_text())
licences={}
for row in west_data['licences']:
    assert row['edition']=='2026/27' and row['source_id']=='afcLicences'
    i=row['club_id']
    licences.setdefault(clubs[i][0],{})[i]=row['category']
assert sum(map(len,licences.values()))==131
for row in Path(__file__).with_name('east-licences.tsv').read_text().splitlines():
    a,category,name,i=row.split('\t')
    assert clubs[i][0]==a and i not in licences.setdefault(a,{})
    licences[a][i]=category
assert sum(map(len,licences.values()))==257
admissions={r['club_id']:r['competition_id'] for r in africa['continental_entries'] if r['edition']=='2026/27'}
assert len(admissions)==117
rank={i:r['rank'] for i,r in africa['caf_ranking_2025'].items()}
(base/'regional.json').write_text(json.dumps(dict(fields=output,admissions=admissions,licences=licences,allocation=allocation,shape=shape,caf=caf,rank=rank),ensure_ascii=False,separators=(',',':'))+'\n')
