"""Whole-edition pre-event forecasts independent of 2026 ratings and membership."""
import random
from math import log
from statistics import mean
from results import edition, expect, fit

def metrics(test):
    return dict(n=len(test), mse=mean((y-p)**2 for y,p,_ in test),
                log_loss=mean(-y*log(p)-(1-y)*log(1-p) for y,p,_ in test),
                equal_strength_mse=mean((y-base)**2 for y,p,base in test),
                bias=mean(y-p for y,p,_ in test))

def registry_at(data,cutoff):
    # Same prior as registry.ts. No current European ratings in historical folds.
    def available(r):
        return r['status']=='confirmed' and r['known_by'] and r['known_by']<str(cutoff)
    codes = {'afc_cl','afc_acle','caf_cl','concacaf_cc','conmebol_lib','ofc_cl','ofc_pro'}
    titles = [r['champion_club_id'] for r in data['champions'] if available(r) and r['competition_id'] in codes]
    entrants = {r['club_id'] for r in data['qualifications'] if available(r)
                and r['target_competition_id']=='fifa_cwc' and r['target_edition']=='2025'}
    if not titles and not entrants:
        return {}
    return {c['club_id']:1450+min(180,45*titles.count(c['club_id']))+75*(c['club_id'] in entrants)
            for c in data['clubs']}

def comparison(folds):
    rows = sum(folds.values(),[])
    rng = random.Random(142)
    differences = []
    for _ in range(1000):
        sample = sum(rng.choices(list(folds.values()),k=len(folds)),[])
        differences.append(mean((y-p)**2-(y-base)**2 for y,p,base in sample))
    differences.sort()
    return dict(editions=len(folds),n=len(rows),model=mean((y-p)**2 for y,p,b in rows),
                control=mean((y-b)**2 for y,p,b in rows),mseDifference95=[differences[24],differences[974]])

def evaluate(games, region, r6):
    events = list(dict.fromkeys(edition(d) for d,*_ in games))
    results, folds, pooled, registry = {}, {}, {}, {}
    previous = {}
    for event in events[1:]:
        cutoff = min(d for d,*_ in games if edition(d)==event)
        past = [g for g in games if g[0]<cutoff and (cutoff-g[0]).days<=1826]
        trained = sorted(set(edition(d) for d,*_ in past))
        assert event not in trained
        forecast = fit(past,cutoff,region,trained,predict_unseen=True)
        group = fit(past,cutoff,region,trained,predict_unseen=True,pooled=True)
        old_fit = fit(past,cutoff,region,trained,predict_unseen=True,regional_scale=140)
        legacy = registry_at(r6,cutoff)
        for data,control in [(pooled,group),(registry,legacy),(previous,old_fit)]:
            matched = [(y,expect(forecast[a]-forecast[b]+h),expect(control[a]-control[b]+h))
                       for d,a,b,y,h in games if edition(d)==event and region[a]!=region[b]
                       and a in control and b in control]
            if matched:
                data[event] = matched
        test = [(y,expect(forecast[a]-forecast[b]+h),expect(h),region[a]!=region[b])
                for d,a,b,y,h in games if edition(d)==event]
        results[event] = dict(cutoff=str(cutoff),training=trained,**metrics([row[:3] for row in test]))
        folds[event] = [row[:3] for row in test if row[3]]
    rows = sum(folds.values(),[])
    results['previousScale'] = comparison(previous)
    results['pooledControl'] = comparison(pooled)
    results['R6Control'] = comparison(registry) if registry else {"n":0}
    results['crossConfederation'] = dict(editions=len(folds),**metrics(rows),
        mseDifference95=comparison(folds)['mseDifference95'],
        reliability=[dict(n=len(bin_),predicted=mean(p for y,p,b in bin_),actual=mean(y for y,p,b in bin_))
                     for k in range(10) if (bin_:=[r for r in rows if int(10*r[1])==k])])
    return results
