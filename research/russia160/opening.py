"""January sporting projections and database-only regional candidate pools."""
import csv
from collections import defaultdict
from pathlib import Path
from urllib.parse import unquote

HERE = Path(__file__).parent
JAN = '2026-01-01'
REGIONS = {
    'золотое кольцо': ('golden-ring', 'Golden Ring'),
    'сибирь': ('siberia', 'Siberia — Gold'),
    'урал и западная сибирь': ('ural-west-siberia', 'Ural and West Siberia'),
    'москва': ('moscow','Moscow'),
    'московская область': ('moscow-region','Moscow Region'),
    'приволжье': ('volga','Volga'),
    'санкт-петербург': ('petersburg','Saint Petersburg'),
    'северо-запад': ('north-west','North West'),
    'юфо/скфо': ('south','South and North Caucasus'),
    'центр 1': ('central-1','Centre 1'),
    'центр 2': ('central-2','Centre 2'),
}


def records(file):
    with (HERE/file).open() as f:
        yield from csv.DictReader(f)


def strength(rows):
    estimates = {}
    for r in csv.DictReader((HERE.parent/'elo150/openings.csv').open()):
        if r['start']==JAN and r['id'] in rows:
            estimates[r['id']] = int(r['estimate'])
    assert rows.keys()==estimates.keys()
    return estimates


def make_field(code, title, members, sources, note):
    tier = int(code.split('.')[1])
    ids = {c['id']:c for c in members}
    assert len(members)==len(ids)>=2 and all(ids)
    rule = dict(calendar='winter' if tier==3 else 'summer', size=len(ids), provisional=True)
    if tier==5:
        rule.update(feederOnly=True)
    elif tier==4:
        rule.update(legs=2,order=['headPoints','headGd','headGoals','won','gd','gf'])
        if code=='RUS.4.4':
            rule['split']=dict(sizes=[6,len(ids)-6],legs=2,carry='full')
    else:
        rule.update(legs=2,opens='07-18',closes='06-05',order=['headPoints','headGd','headGoals','won','gd','gf'])
    return dict(code=code,title=title,associationName='Russia',season='2025-26' if tier==3 else '2026',
                tier=tier,rule=rule,clubs=[dict(id=i,name=r['name'],association='RUS') for i,r in ids.items()],
                priors=strength(ids),sources=sorted(sources),note=note)


def assemble(rows, july):
    jan = {}
    autumn = [r for r in records('membership-next-t3-standings.csv') if r['phase']=='autumn']
    assert len(autumn)==18 and all(r['completed']<JAN for r in autumn)
    route = [r for r in rows if r['start']==JAN and r['code'].startswith('RUS.3.')]
    assert len(route)==20 and all(r['known_by']<JAN for r in route)
    # Omit later retrospective fixture proposals from the projection evidence.
    refs = {r['source_urls'].split(' | ')[0] for r in route}
    refs.add('https://www.rfs.ru/subject/1/documents/preview?documentId=1520#page=16')
    for section in ('gold','silver'):
        code='RUS.3.'+section
        members=[r for r in route if r['code']==code]
        assert len(members)==10
        field=make_field(code,july[code]['title'],members,refs,
            'January sporting projection pending licences. Completed 2025 autumn table preserved. Only spring matches simulated.')
        field['autumn']=[dict(club=r['id'], rank=int(r['rank']), played=int(r['played']), won=int(r['won']),
            drawn=int(r['drawn']), lost=int(r['lost']), gf=int(r['gf']), ga=int(r['ga']), points=int(r['points']))
            for r in autumn if r['competition']==code]
        field['sources']+=sorted({r['source'] for r in autumn if r['competition']==code})
        jan[code]=field

    prior = list(records('membership-next-2025-fields.csv'))
    promoted={r['stable_id'] for r in prior if r['status']=='conditional-T3'}
    assert promoted=={r['id'] for r in route if r['status']=='hold-licence'}
    for group in '1234':
        code='RUS.4.'+group
        pool=[r for r in prior if r['group']==group and r['stable_id'] and r['status']!='conditional-T3']
        members=[dict(id=r['stable_id'],name=r['prior_year_club']) for r in pool]
        # The two sporting exits are documented in November. Regional allocation
        # and continued professional registration are simulation assumptions.
        for r in autumn:
            if r['competition']=='RUS.3.silver' and int(r['rank'])=={'2':8,'3':7}.get(group):
                members.append(r)
        jan[code]=make_field(code,july[code]['title'],members,refs|{r['source'] for r in pool},
            'January simulation projection from identified 2025 participants and two Silver exits. '
            'Retained bottom clubs pending admissions. Unmatched identities excluded. No confirmed 2026 registration or results implied.')

    for anchor,fields in ((JAN,jan),('2026-07-01',july)):
        used={c['id'] for f in fields.values() for c in f['clubs']}
        assert len(used)==sum(len(f['clubs']) for f in fields.values())
        pools=defaultdict(list)
        for r in rows:
            if r['start']==anchor and r['code'].startswith('RUS.5.') and r['id'] not in used:
                pools[unquote(r['code'].split('.',2)[2])].append(r)
        for region,members in pools.items():
            slug,title=REGIONS[region]
            code='RUS.5.'+slug
            if code in fields:
                continue
            fields[code]=make_field(code,'Third League — '+title,members,set(),
                'Candidate directory only. Regional registration and professional eligibility are unverified. Excluded from admission draws.')
            fields[code]['candidatesOnly']=True
        ids=[c['id'] for f in fields.values() for c in f['clubs']]
        assert len(set(ids))==len(ids) and len(fields)==17
    return jan
