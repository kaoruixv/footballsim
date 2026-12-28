"""Opening forecasts only. RSSSF England 2011/12–2024/25, see README."""
from collections import defaultdict
from statistics import NormalDist, mean
from backtest import comparison, metrics
from results import expect

def strengths(table, games, base, shrink=12):
    assert len(table)==games//2+1==len({r[0] for r in table})
    assert all(w+d+l==games for _,w,d,l in table)
    assert sum(w-l for _,w,d,l in table)==0 and sum(d for _,w,d,l in table)%2==0
    values = [3*w+d for _,w,d,l in table]
    out = {}
    for (name,*_),v in zip(table,values):
        rank = (sum(x<v for x in values)+values.count(v)/2)/len(values)
        out[name] = base+70*NormalDist().inv_cdf(max(.05,min(.95,rank)))*games/(games+shrink)
    return out

def promotion_test(data):
    splits = defaultdict(dict)
    ledger = []
    history = []
    def correction(route,year):
        # Fixed 120 Elo prior. Only earlier seasons against incumbents.
        train = [(gap,y) for season,path,gap,y in history
                 if year-5<=season<year and path==route]
        lo,hi = -400,400
        for _ in range(40):
            delta = (lo+hi)/2
            score = sum(y-expect(gap+delta) for gap,y in train)
            if score > delta*400/(2.302585093*120**2):
                lo = delta
            else:
                hi = delta
        return (lo+hi)/2
    for year,r in sorted(data.items()):
        promoted = r['promoted']
        assert promoted[:2]==[row[0] for row in r['second'][:2]]
        assert promoted[2] in {row[0] for row in r['second'][2:6]}
        def estimate(shrink):
            ratings = strengths(r['previous'],38,0,shrink)
            lower = strengths(r['second'],46,-114,shrink)
            assert not ratings.keys() & lower.keys()
            return ratings | {i:lower[i] for i in promoted}
        ratings,raw = estimate(12),estimate(0)
        assert r['matches']==sorted(r['matches'],key=lambda row:row[0])
        adjust = {route:correction(route,int(year)) for route in ('playoff','automatic')}
        seen = set()
        counts = dict.fromkeys(promoted,0)
        for day,h,a,result in r['matches']:
            assert day.startswith(str(int(year)-1)+'-') and result in (-1,0,1)
            assert (h,a) not in seen and h!=a
            seen.add((h,a))
            eligible = [i for i in (h,a) if i in counts and counts[i]<10]
            # Count both exposures but only one outcome per fixture. When
            # two promoted clubs meet, orient to the home club if eligible.
            for i in eligible:
                counts[i]+=1
            i = eligible[0]
            j = a if i==h else h
            route = 'playoff' if i==promoted[2] else 'automatic'
            edge = 45 if i==h else -45
            y = (1+result*(1 if i==h else -1))/2
            p = expect(ratings[i]-ratings[j]+edge)
            bare = expect(raw[i]-raw[j]+edge)
            tier = expect(-114*(j not in counts)+edge)
            gap = ratings[i]-ratings[j]+edge
            opponent = adjust['playoff' if j==promoted[2] else 'automatic'] if j in counts else 0
            candidate = expect(gap+adjust[route]-opponent)
            if j not in counts:
                history.append((int(year),route,gap,y))
            ledger.append([year,day,i,j,route,edge,y,p,tier,bare,candidate])
            if int(year)<2016:
                continue
            for group in ['all',route]:
                splits[group].setdefault(year,[]).append((y,candidate,expect(edge),tier,bare,p))
        assert set(counts.values())=={10}
    report = {}
    for group,folds in splits.items():
        rows = sum(folds.values(),[])
        stats = metrics([v[:3] for v in rows])
        for idx,key in [(2,'equal'),(3,'tierOnly'),(4,'unshrunk'),(5,'carry')]:
            stats[key] = comparison({k:[(v[0],v[1],v[idx]) for v in vs] for k,vs in folds.items()})
        stats['carryBias'] = mean(v[0]-v[5] for v in rows)
        stats['equalSeasonMSE'] = mean(mean((v[0]-v[1])**2 for v in vs) for vs in folds.values())
        stats['reliability'] = [dict(n=len(b),predicted=mean(v[1] for v in b),actual=mean(v[0] for v in b))
            for j in range(10) if (b:=[v for v in rows if int(v[1]*10)==j])]
        report[group] = stats
    return report,ledger
