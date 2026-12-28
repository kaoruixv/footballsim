"""Regulation results only. Roberto Di Maggio, RSSSF (private research).
https://rsssf.org/tablesf/fifa-wcc{2017,2018,2019,2020,2021,2022,2023}.html
https://rsssf.org/tablesf/fifa-icc2025.html
https://rsssf.org/tablesf/fifa-icc2024.html
https://rsssf.org/tablesf/fifa-wcc2025.html
2018 Team Wellington lacks an ID. 2020 forfeit excluded. Last column is venue adjustment in Elo.
"""
from datetime import date
from math import log
from collections import Counter

teams = dict(zip(
    'ahly miami pal porto paris atletico bot sea bayern auck boca ben che la fla esp river ura mon inter flu dort uls mam city wyd ain juv real hil pac sal itt leon'.split(),
    '70f403 3e00b6 0ffb07 f35c78 d05bc3 6a675c e408a3 78347d 0aed9b 7d0333 9a16e2 20f8b6 4c439c af1fe3 9f3264 500532 07d860 eedf2b 5b80e3 bfbd1d 501599 8d0ca8 e1b5f1 80a8b1 6423c1 cb2a9b a98172 8d1c3e b1f244 e0f984 0dc5c6 214da9 1832fc c404e0'.split(), strict=True))
teams.update(dict(zip('jaz gre kas gua sadd hie liv tig duh pir pyr ahli cruz'.split(),
    '9b935e 6b0c55 f43733 361ff5 8eceed 33894f ec6ca3 cd9164 75f9cf 9dc9a2 e0a399 c768be cd8a78'.split(), strict=True)))
records = """
171206 jaz auck 1-0 45
171209 pac wyd 0-0
171209 jaz ura 1-0 45
171212 gre pac 0-0
171213 jaz real 1-2 45
171212 ura wyd 3-2
171216 jaz pac 1-4 45
171216 gre real 0-1
181215 kas gua 3-2
181215 ain esp 3-0 45
181218 ain river 2-2 45
181219 kas real 1-3
181218 esp gua 1-1
181222 kas river 0-4
181222 ain real 1-4 45
191211 sadd hie 1-1 45
191214 hil esp 1-0
191214 sadd mon 2-3 45
191217 fla hil 3-1
191218 mon liv 1-2
191217 sadd esp 2-6 45
191221 mon hil 2-2
191221 liv fla 0-0
210204 tig uls 2-1
210204 duh ahly 0-1 45
210207 pal tig 0-1
210208 ahly bayern 0-2
210207 uls duh 1-3 -45
210211 ahly pal 0-0
210211 bayern tig 1-0
220203 jaz pir 4-1 45
220205 ahly mon 1-0
220206 jaz hil 1-6 45
220208 pal ahly 2-0
220209 hil che 0-1
220209 jaz mon 1-3 45
220212 hil ahly 0-4
220212 che pal 1-1
230201 ahly auck 3-0
230204 wyd hil 1-1 45
230204 sea ahly 0-1
230207 fla hil 2-3
230208 ahly real 1-4
230211 fla ahly 4-2
230211 hil real 3-5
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
250628 pal bot 0-0
250628 ben che 1-1
250629 paris miami 4-0
250629 fla bayern 2-4
250630 inter flu 0-2
250630 city hil 2-2
250701 real juv 1-0
250701 dort mon 2-1
250704 flu hil 2-1
250704 pal che 1-2
250705 paris bayern 2-0
250705 real dort 3-2
250708 flu che 0-2
250709 paris real 4-0
250713 paris che 0-3
250914 pyr auck 3-0 45
250923 ahli pyr 1-3 45
251210 cruz fla 1-2
251213 fla pyr 2-0
251217 paris fla 1-1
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
    assert len({(d, frozenset([a,b])) for d,a,b,*_ in rows}) == len(rows) == 125
    return rows

def expect(gap):
    return 1 / (1 + 10 ** (-gap / 400))

def edition(d):
    # FIFA edition, not calendar year. The 2022 and 2023 events both ran in 2023.
    if d.year in [2021,2022,2023] and d.month==2:
        return 'CWC'+str(d.year-1)
    return ('ICC' if d.year==2024 or (d.year==2025 and d.month>=9) else 'CWC')+str(d.year)

def fit(rows, cutoff, region, draws, *, predict_unseen=False, pooled=False, regional_scale=180):
    # Estimate relative entrant strengths. No modern UEFA ratings in historical likelihood.
    counts = Counter(draws)
    games = [(a,b,y,h,.5*counts[edition(d)]*2**(-(cutoff-d).days/730))
             for d,a,b,y,h in rows if d < cutoff and counts[edition(d)]]
    clubs = {i for a,b,*_ in games for i in (a,b)}
    # Gaussian random effects for edition participants by confederation and individual.
    z = dict.fromkeys(sorted(clubs | {region[i] for i in clubs}), 0.)
    # Bound the step even when an entire 63-game event is sampled repeatedly.
    step_size = min(3400, 1/(1/120**2 + (log(10)/400)**2*sum(g[-1] for g in games)))
    for _ in range(80):
        g = {i:-v/(120 if i in clubs else regional_scale)**2 for i,v in z.items()}
        for a,b,y,h,w in games:
            ra, rb = region[a], region[b]
            step = w*(y-expect(z[a]-z[b]+z[ra]-z[rb]+h))*log(10)/400
            if not pooled:
                g[a] += step
                g[b] -= step
            g[ra] += step
            g[rb] -= step
        for i in z:
            z[i] += step_size*g[i]
    return {i:z.get(i,0)+z.get(region[i],0) for i in (region if predict_unseen else clubs)}
