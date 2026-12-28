"""Historical participation for strength only. Never alter admission, identity or dates in db150."""
import csv
import json
from collections import defaultdict
from datetime import date
from pathlib import Path
from statistics import NormalDist

root = Path(__file__).parent
EARLY,LATE = '2025-12-31','2026-06-30'
# A dated participant list and its eventual table have separate cutoffs.
editions = {
    'winter': ('2025/26','2025-26','2026-01-01'),
    'past': ('2025',),
    'previous': ('2025/26','2025-26','2026-01-01'),
    'spring': ('2026','2026C','2025/26','2025-26','2026-01-01'),
    'played': ('2026-01-01',),
    'round': ('2026-01-01',),
    'schedule': ('2026-01-01',),
    'opening-register': ('2026-01-01',)
}

def scores(items):
    assert len(items)>=6 and sum(w-l for _,w,d,l in items)==0
    assert sum(d for _,w,d,l in items)%2==0
    assert all(min(w,d,l)>=0 and w+d+l>0 for _,w,d,l in items)
    values = [(3*w+d)/(w+d+l) for _,w,d,l in items]
    for (ref,w,d,l),v in zip(items,values):
        if ref is None:
            continue
        p = (sum(x<v for x in values)+values.count(v)/2)/len(values)
        yield ref,(w+d+l,NormalDist().inv_cdf(max(.05,min(.95,p)))*(w+d+l)/(w+d+l+12),LATE)

def registers(db,read,inputs,asia):
    sources = read(root/'registers.json')
    norway = read(root/'norway.json')
    obs = {r['ref']:r for r in db.execute('select o.*,coalesce(team,club_id) club_id from observation o join identity using(raw_id) left join squad_assignment using(ref)')}
    facts,points = {},{}
    inputs.extend([root/'registers.py',root/'registers.csv',root/'panels.csv'])
    with (root/'registers.csv').open() as f:
        for entry in csv.DictReader(f):
            ref = entry['ref']
            r = obs[ref]
            src = sources[entry['source']]
            kind = src['kind']
            assert ref not in facts and entry['club']==r['club_id'] and (kind=='played' or int(entry['line'])>0)
            assert r['edition'] in editions[kind] and src['url'].startswith('https://')
            url = src.get('base',src['url'])
            assert url in json.dumps(json.loads(r['provenance']),ensure_ascii=False),ref
            if kind=='opening-register':
                assert r['host']=='ROU' and src['citation']>0
            if kind in ('schedule','round'):
                assert (r['host']=='ESP' and '2025' in src['url']) or (r['host']=='GER' and '2526' in src['url'])
            bound = LATE if kind in ('spring','previous') else EARLY
            if kind=='played':
                bound = src['date']
                assert date.fromisoformat(bound).year==2025 and r['host'] in ('GRE','POR')
            facts[ref] = (bound,'register-'+kind,r)
    # Season participation is a coarse historical tier prior only. Keep the
    # exact I1 observation alongside the independent calendar or draw.
    for key,section in read(root/'seasons.json').items():
        code,edition = key.split()
        bound = section['bound']
        assert section['sources'] and all(url.startswith('https://') for url in section['sources'])
        assert bound <= LATE and (edition!='2026' or bound==LATE)
        for ref in section['refs']:
            r = obs[ref]
            assert (r['competition'],r['edition'])==(code,edition)
            assert 'https://' in r['provenance'] and r['role'] in ('league','feeder','parallel')
            if ref not in facts or bound<facts[ref][0]:
                facts[ref]=(bound,'season-prior',r)
    tables = defaultdict(list)
    with (root/'panels.csv').open() as f:
        for entry in csv.DictReader(f):
            ref = entry['ref']
            r = facts[ref][2]
            w,d,l = (int(entry[k]) for k in ['wins','draws','losses'])
            assert w+d+l==int(entry['played'])
            tables[r['competition'],r['subgroup']].append((ref,w,d,l))
    for table in tables.values():
        assert all(w+d+l==2*(len(table)-1) for _,w,d,l in table)
        points.update(scores(table))
    for key,section in norway.items():
        assert section['url'].endswith('fiksId='+key)
        table = []
        for ref,name,day,w,d,l in section['table']:
            if ref:
                r = obs[ref]
                assert ref not in facts and r['host']=='NOR' and r['competition']==section['code']
                assert EARLY<day<=LATE
                facts[ref]=(day,'NFF-match',r)
            table.append((ref,w,d,l))
        points.update(scores(table))
    # Use only completed regular stages of reviewed AFC East editions.
    # Unmatched rows stay in the denominator, never as new club identities.
    by_key = {(r['raw_id'],r['competition'],r['subgroup']):ref for ref,(_,_,r) in facts.items()
              if r['edition']=='2025/26' and ref.startswith('afc-east:')}
    asian = defaultdict(list)
    for row in asia['performance']:
        code,group = row['competition_id'],row['group']
        if row['edition']!='2025/26' or code in ('tha_t1','tha_t2','mdv_dpl'):
            continue
        ref = by_key.get((row['club_id'],code,group))
        if ref:
            assert asia['sources'][row['source_id']]['url'] in obs[ref]['provenance']
        asian[code,group].append((ref,row['wins'],row['draws'],row['losses']))
    for table in asian.values():
        if len(table)>=6:
            points.update(scores(table))
    return facts,points
