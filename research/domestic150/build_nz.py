"""Generate NZL runtime packs from the pinned I1 and OFC source evidence."""
from pathlib import Path
import sqlite3,json,sys,hashlib,uuid,collections
here=Path(__file__).resolve().parent
root=here.parents[1]
db=sqlite3.connect(f"file:{root}/research/db150/FootballSim-1.5.0.sqlite?mode=ro",uri=True)
db.row_factory=sqlite3.Row
sources=['https://www.nzfootball.co.nz/newsarticle/162811','https://www.nzfootball.co.nz/newsarticle/163883','https://www.nzfootball.co.nz/newsarticle/168426','https://www.nzfootball.co.nz/newsarticle/168440','https://en.wikipedia.org/wiki/2027_New_Zealand_National_League','https://rsssf.org/tablesn/nz2022.html','https://rsssf.org/tablesn/nz2023.html']
codes={'Northern':('nzl_northern','NZL.2.north',12),'Central':('nzl_central','NZL.2.central',10),'Southern':('nzl_southern','NZL.2.south',10)}
feeder_sources={'nzl_nrfl':['https://en.wikipedia.org/wiki/NRFL_Championship'],'nzl_cl2':['https://en.wikipedia.org/wiki/Central_League_2_%28New_Zealand%29'],'nzl_cpl':['https://en.wikipedia.org/wiki/Canterbury_Premiership_League','https://www.friendsoffootballnz.com/2026/04/02/new-world-premiership-24/','https://www.friendsoffootballnz.com/2025/09/12/promotion-play-offs-to-decide-wholl-go-up-to-next-seasons-southern-league/'],'nzl_spl':['https://en.wikipedia.org/wiki/Southern_Premier_League_%28New_Zealand%29','https://www.southernfootball.co.nz/competitions-1/comps-hide/federation-premierships'],'nzl_nelson':['https://www.sporty.co.nz/fcnelson/','https://marlboroughapp.co.nz/news/articles/6a791eb98fa48d4568327cfa']}
compare=None
if '--compare' in sys.argv:
    compare=sqlite3.connect(f"file:{Path(sys.argv[sys.argv.index('--compare')+1]).resolve()}?mode=ro",uri=True)
    compare.row_factory=sqlite3.Row
fields={}
lookup={}
for start in ['2026-01-01','2026-07-01']:
    f={}
    for label,(src,code,n) in {**codes,'NRFL Championship':('nzl_nrfl','NZL.3.north',12),'Central League 2':('nzl_cl2','NZL.3.central',10),'Canterbury Premiership':('nzl_cpl','NZL.3.canterbury',10),'Southern Premier League':('nzl_spl','NZL.3.otago',9),'Nelson League':('nzl_nelson','NZL.3.nelson',6)}.items():
        clubs=[dict(x) for x in db.execute("select id,name,association from uncontested join club on id=club_id where start=? and competition=? and host='NZL' order by id",(start,src))]
        if compare:
            assert clubs==[dict(x) for x in compare.execute("select id,name,association from uncontested join club on id=club_id where start=? and competition=? and host='NZL' order by id",(start,src))]
        assert len(clubs)==n and all(c['association']=='NZL' for c in clubs)
        lookup.update({c['name']:c for c in clubs})
        upper=label in codes
        f[code]=dict(code=code,title=label+' League' if upper else label,associationName='New Zealand',tier=2 if upper else 3,season='2026',clubs=clubs,
            sources=sources[:2] if upper else feeder_sources[src],note='2026 registered field published after January; January selection is a retrospective membership projection. Lower-tier memberships remain research; opening results absent.' if start.endswith('01-01') else 'July opening membership; lower-tier results unavailable.',rule=dict(calendar='summer',size=n,legs=2,opens='03-28' if label=='Central' else '03-21',closes='08-29',provisional=True))
        if start.endswith('07-01') and upper:
            results=[]
            for line in (here/'nz-opening.tsv').read_text().splitlines():
                g,date,h,a,hg,ag,url=line.split('\t')
                if g!=label:continue
                assert date<start
                results.append(dict(id=hashlib.sha256(f'{code}/{date}/{h}/{a}'.encode()).hexdigest()[:20],date=date,home=lookup[h]['id'],away=lookup[a]['id'],hg=int(hg),ag=int(ag),counts=True))
                if url not in f[code]['sources']:f[code]['sources'].append(url)
            assert len(results)=={'Northern':89,'Central':59,'Southern':60}[label]
            assert max(collections.Counter(tuple(sorted([g['home'],g['away']])) for g in results).values())<=2
            f[code]['results']=results
    region=[c for code in f if code.startswith('NZL.2.') for c in f[code]['clubs']]
    f['NZL.1']=dict(code='NZL.1',title='National League Championship',associationName='New Zealand',tier=1,season='2026',clubs=region,sources=sources,note='Candidate field from regional leagues. 2026 qualifiers are decided by simulation. 2027 weighted transition is prospective.',rule=dict(calendar='summer',size=11,legs=1,opens='09-26',closes='12-05',provisional=True))
    # The R16 source contains one club outside the loaded leagues. Follow the same
    # regional UUID namespace and stable hash, checking the I1 alias/name registry.
    name='South Auckland Rangers'
    assert not (compare or db).execute("select id from club where association='NZL' and name like '%South Auckland%'").fetchone()
    seed='gc_'+str(uuid.uuid5(uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71'),'NZL:'+name))
    lookup[name]=dict(id=hashlib.sha256(('footballsim-global-v1:'+seed).encode()).hexdigest()[:20],name=name,association='NZL')
    pairs=[['Auckland United','Cambridge'],['Auckland City FC','Takapuna'],['Fencibles United',name],['Melville United','Hibiscus Coast'],['Island Bay United','Miramar Rangers'],['Petone','Napier City Rovers'],['Dunedin City Royals','Cashmere Technical'],['Nelson Suburbs','Northern']]
    cup=[c for c in lookup.values() if not any(t in c['name'] for t in ['Reserves','U20']) or c['name'] in ['Auckland FC Reserves','Wellington Phoenix Reserves']]
    f['NZL.Cup']=dict(code='NZL.Cup',title='Chatham Cup',associationName='New Zealand',tier=None,season='2026',clubs=sorted(cup,key=lambda c:c['id']),sources=['https://www.nzfootball.co.nz/newsarticle/166980','https://www.nzfootball.co.nz/newsarticle/165169','https://www.nzfootball.co.nz/newsarticle/166427'],note='July draw confirmed June 17; earlier rounds omitted. Future cup draws from available senior entrants; preliminary rounds and region restrictions provisional.')
    fields[start]=f
# Position coefficients before 2026 only. Missing seasons count zero.
historical={
'Auckland City FC':[12,12,12,9],'Birkenhead United':[11,5,9,11],'Auckland United':[10,10,8,10],'Eastern Suburbs':[3,11,10,8],'Western Springs':[7,8,11,12],'East Coast Bays':[0,0,4,7],'Bay Olympic':[5,3,7,5],'Tauranga City':[0,0,6,6],'Fencibles United':[0,0,0,3],'Melville United':[9,4,2,0],'Manukau United':[6,1,0,0],
'Wellington Olympic':[10,10,10,10],'Napier City Rovers':[7,8,8,6],'Miramar Rangers':[9,4,7,9],'Western Suburbs':[2,6,9,8],'Waterside Karori':[6,5,5,4],'Petone':[5,7,4,2],'Island Bay United':[0,0,3,5],'Upper Hutt City':[0,0,0,3],'FC Western':[0,0,0,0],
'Cashmere Technical':[9,9,10,8],'Coastal Spirit':[5,8,9,10],'Christchurch United':[10,10,8,9],'Ferrymead Bays':[6,6,6,5],'Nelson Suburbs':[8,5,7,7],'Nomads United':[4,4,5,6],'Dunedin City Royals':[7,7,4,4],'Selwyn United':[2,2,3,1],'Northern':[0,0,0,0],'Wānaka':[0,0,0,3]}
out=dict(fields=fields,history={lookup[n]['id']:sum(a*b for a,b in zip(v,[10,15,20,25])) for n,v in historical.items()},reserve=[lookup[n]['id'] for n in ['Auckland FC Reserves','Wellington Phoenix Reserves']],cupDraw=[[lookup[n]['id'] for n in p] for p in pairs],newCupIdentity=dict(seed_id=seed,club_id=lookup[name]['id'],name=name))
path=root/'src/engine/club/newZealand.json'
s=json.dumps(out,ensure_ascii=False,indent=2,sort_keys=True)+'\n'
if '--check' in sys.argv:assert path.read_text()==s
else:path.write_text(s)
print('PASS NZ fields, 208 July results and source IDs')
