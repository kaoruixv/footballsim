"""Regulation results only. Roberto Di Maggio, RSSSF (private research).
https://rsssf.org/tablesf/fifa-wcc2023.html
https://rsssf.org/tablesf/fifa-icc2024.html
https://rsssf.org/tablesf/fifa-wcc2025.html
Rows are ordered as published. Last column is venue adjustment in Elo.
"""
from datetime import date
from math import log
from collections import Counter

teams = dict(zip(
    'ahly miami pal porto paris atletico bot sea bayern auck boca ben che la fla esp river ura mon inter flu dort uls mam city wyd ain juv real hil pac sal itt leon'.split(),
    '70f403 3e00b6 0ffb07 f35c78 d05bc3 6a675c e408a3 78347d 0aed9b 7d0333 9a16e2 20f8b6 4c439c af1fe3 9f3264 500532 07d860 eedf2b 5b80e3 bfbd1d 501599 8d0ca8 e1b5f1 80a8b1 6423c1 cb2a9b a98172 8d1c3e b1f244 e0f984 0dc5c6 214da9 1832fc c404e0'.split(), strict=True))
records = """
231212 itt auck 3-0 45
231215 leon ura 0-1
231215 itt ahly 1-3 45
231218 flu ahly 2-0
231219 ura city 0-3
231222 ura ahly 2-4
231222 city flu 4-0
240922 ain auck 6-2 45
241029 ahly ain 3-0 45
241211 bot pac 0-3
241214 pac ahly 0-0
241218 real pac 3-0
250614 ahly miami 0-0
250615 pal porto 0-0
250619 pal ahly 2-0
250619 miami porto 2-1
250623 miami pal 2-2
250623 porto ahly 4-4
250615 paris atletico 4-0
250615 bot sea 2-1
250619 sea atletico 1-3
250619 paris bot 0-1
250623 sea paris 0-2
250623 atletico bot 1-0
250615 bayern auck 10-0
250616 boca ben 2-2
250620 ben auck 6-0
250620 bayern boca 2-1
250624 auck boca 1-1
250624 ben bayern 1-0
250616 che la 2-0
250616 fla esp 2-0
250620 fla che 3-1
250620 la esp 0-1
250624 la fla 1-1
250624 esp che 0-3
250617 river ura 3-1
250617 mon inter 1-1
250621 inter ura 2-1
250621 river mon 0-0
250625 inter river 2-0
250625 ura mon 0-4
250617 flu dort 0-0
250617 uls mam 0-1
250621 mam dort 3-4
250621 flu uls 4-2
250625 dort uls 1-0
250625 mam flu 0-0
250618 city wyd 2-0
250618 ain juv 0-5
250622 juv wyd 4-1
250622 city ain 6-0
250626 city juv 5-2
250626 wyd ain 1-2
250618 real hil 1-1
250618 pac sal 1-2
250622 real pac 3-1
250622 sal hil 0-0
250626 hil pac 2-0
250626 sal real 0-3
"""

def matches(ids):
    keys = {}
    for name, prefix in teams.items():
        keys[name], = [i for i in ids if i.startswith(prefix)]
    rows = []
    for line in records.strip().splitlines():
        d, a, b, score, *edge = line.split()
        x, y = map(int, score.split('-'))
        rows.append((date.fromisoformat('20'+d[:2]+'-'+d[2:4]+'-'+d[4:]),
                     keys[a], keys[b], .5 if x == y else float(x > y), int(edge[0]) if edge else 0))
    assert len({(d, frozenset([a,b])) for d,a,b,*_ in rows}) == len(rows) == 60
    return rows

def expect(gap):
    return 1 / (1 + 10 ** (-gap / 400))

def fit(rows, cutoff, region, draws=(2023,2024,2025)):
    # Estimate relative entrant strengths. No modern UEFA ratings in historical likelihood.
    counts = Counter(draws)
    games = [(a,b,y,h,.5*counts[d.year]*2**(-(cutoff-d).days/730))
             for d,a,b,y,h in rows if d < cutoff and counts[d.year]]
    clubs = {i for a,b,*_ in games for i in (a,b)}
    # Gaussian random effects for edition participants by confederation and individual.
    z = dict.fromkeys(sorted(clubs | {region[i] for i in clubs}), 0.)
    for _ in range(36):
        g = {i:-v/(120 if i in clubs else 140)**2 for i,v in z.items()}
        for a,b,y,h,w in games:
            ra, rb = region[a], region[b]
            step = w*(y-expect(z[a]-z[b]+z[ra]-z[rb]+h))*log(10)/400
            g[a] += step
            g[b] -= step
            g[ra] += step
            g[rb] -= step
        for i in z:
            z[i] += 3400*g[i]
    return {i:z[i]+z[region[i]] for i in clubs}
