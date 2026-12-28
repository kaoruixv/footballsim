"""Dated strength evidence. Never creates an entry, promotion or licence."""
from collections import defaultdict
import csv
from pathlib import Path
from statistics import NormalDist

base = Path(__file__).parent
JAN, JUL = '2026-01-01', '2026-07-01'
# The active pool used for Elo. Do not give a second strength to a historical entrant.
transitions = {('ARG',JAN):'conmebol_arg4f', ('YEM',JAN):'yem_t2',
               ('JAM',JUL):'jam1', ('MDV',JUL):'mdv_dpl', ('VIE',JUL):'vie_v2'}

def adjudicate(db):
    choices = {}
    conflicts = []
    for start,host,i in db.execute('select start,host,club_id from overlap order by start,host,club_id'):
        code = transitions[host,start]
        row, = db.execute('select competition from membership where start=? and club_id=? and competition=?',
                          (start,i,code))
        choices[start,i] = code
        conflicts.append([start,i,code,'edition sequence'])
    for start,i,code in db.execute("select distinct start,club_id,retained from membership_decision"):
        assert (start,i) not in choices or choices[start,i]==code
        choices[start,i]=code
    separate = set()
    for ids, in db.execute("select candidates from review where association='GRE' order by candidates"):
        # Same literal label in different local unions. Never collapse the club IDs.
        unions = set()
        for i in ids.split('|'):
            rows = list(db.execute('select start,competition from membership where club_id=? order by start',(i,)))
            union, = {code.split('.')[2].split('%20')[0] for s,code in rows}
            assert union not in unions and all(code.startswith('GRE.4.') for s,code in rows)
            unions.add(union)
            separate.add(i)
            conflicts.extend([s,i,code,'separate union '+union] for s,code in rows)
    with (base/'resolutions.csv').open('w',newline='') as f:
        w = csv.writer(f,lineterminator='\n')
        w.writerow(['start','id','competition','basis'])
        w.writerows(conflicts)
    return choices, separate

def evidence(db,allocations,asia):
    # Each entry retains the exact raw source pointer. A prior is not a claim
    # about the destination group at the next opening.
    obs = {r['ref']:r for r in db.execute('select o.*,club_id from observation o join identity using(raw_id)')}
    participation = set(allocations['participation'])
    fa = set(allocations['fa26'])
    assert len(fa)==293 and len(participation)==2004
    facts = {}
    def record(r,known,basis):
        facts[r['ref']] = (known,basis,r)
    for ref,r in obs.items():
        host,code,season = r['host'],r['competition'],r['edition']
        if season==JAN and ((code.startswith('GRE.3.') and 'R3-GAMMA' in r['provenance'])
                            or (code.startswith('ROU.3.') and 'R3-ADMISSIONS' in r['provenance'])):
            record(r,'2025-12-31','R3-draw')
        if season==JAN and code.startswith('NOR.4.') and '2026_Norwegian_Third_Division' in r['provenance']:
            record(r,'2025-12-31','NFF')
        if ref in participation:
            assert season==JAN and r['role']=='feeder'
            record(r,'2026-06-30','prior-table')
        if ref in fa:
            assert code.startswith('ENG.9.') and season==JUL
            record(r,'2026-05-14','FA26')
        if code.startswith(('SWE.4.','SWE.5.')) and 'svenskfotboll.se' in r['provenance']:
            record(r,'2025-12-19','SvFF')
        elif code.startswith('TUR.5.') and season==JAN and '64506332cbef43709e9193780d8e0e8c' in r['provenance']:
            record(r,'2025-10-11','TFF')
        elif code.startswith('NED.6.') and 'bestand/29529' in r['provenance']:
            record(r,'2025-12-31','KNVB')
        elif host=='ENG' and code.startswith('ENG.9.') and season==JAN and ref in participation:
            record(r,'2025-12-31','FA25')
        elif host=='ARG' and code=='conmebol_arg4f' and season=='2025-26':
            record(r,'2025-12-31','AFA')
        elif code=='yem_t2' and r['subgroup'] and r['raw_id'] in {
                '72a860871f90c2cf24bd','a24ad5306911864b2992','d15bb9210d8887c06454','f5653d1aaafa8aee9cf7'}:
            record(r,'2025-11-26','YEM')
        elif host=='ROU' and r['role']=='feeder' and season==JAN and 'Liga_IV' in r['provenance']:
            record(r,'2026-06-27','ROU')
        elif code=='tdp' and season=='2025-26':
            record(r,'2026-05-29','TDP')
        elif season=='2025' and code.startswith('conmebol_') and r['status']=='historical':
            record(r,'2025-12-31','CONMEBOL25')
        elif code=='jam2' and season=='2026' and '2026/02/07' in r['provenance']:
            record(r,'2026-02-07','JFF')
        if (host,JUL) in transitions and code==transitions[host,JUL] and season in ('2026-27','2026/27'):
            if db.execute('select 1 from membership_decision where start=? and club_id=? and retained=? and transition_date<?',(JUL,r['club_id'],code,JUL)).fetchone() or db.execute('select 1 from overlap where start=? and club_id=?',(JUL,r['club_id'])).fetchone():
                record(r,{'JAM':'2026-05-31','MDV':'2026-06-25','VIE':'2026-06-16'}[host],host)

    tables = defaultdict(list)
    # Participant lists, not final standings. Keep these independent of
    # June results even when the same team also has a complete WDL panel.
    for ref in (base/'entrants.txt').read_text().splitlines():
        r = obs[ref]
        assert r['edition']==JAN and r['competition'].startswith(('GER.6.','ITA.5.'))
        record(r,'2025-12-31','entrants')
    with (base/'brazil.csv').open() as f:
        for row in csv.DictReader(f):
            r = obs[row['ref']]
            assert r['edition']=='2025' and r['host']=='BRA'
            assert db.execute('select name from club where id=?',(r['club_id'],)).fetchone()[0]==row['name']
            record(r,'2025-12-31','BRA25')
            tables[r['competition'],''].append((r,*[int(row[k]) for k in ['played','wins','draws','losses']]))
    with (base/'wdl.csv').open() as f:
        for row in csv.DictReader(f):
            r = obs[row['ref']]
            assert r['edition']==JAN and r['role'] in ('league','feeder')
            tables[r['competition'],''].append((r,*[int(row[k]) for k in ['played','wins','draws','losses']]))
            if r['ref'] not in facts:
                record(r,'2026-06-30','prior-table')

    index = {(r['raw_id'],r['competition'],r['subgroup']):r for r in obs.values()
             if r['ref'].startswith('afc-east:') and r['edition']=='2025'}
    for row in asia['performance']:
        if row['edition']!='2025':
            continue
        code,group = row['competition_id'],row['group']
        r = index[row['club_id'],code,group]
        assert asia['sources'][row['source_id']]['url'] in r['provenance']
        record(r,'2025-12-31','AFC25')
        tables[code,group].append((r,*[row[k] for k in ['played','wins','draws','losses']]))

    with (base/'first-round.csv').open() as f:
        for row in csv.DictReader(f):
            r = obs[row['ref']]
            assert r['host'] in ('POL','CRO','HUN') and r['edition']==JAN
            assert '2025-01-01'<=row['firstMatch']<JAN
            record(r,row['firstMatch'],'match')
    points = {}
    for (code,group),rows in tables.items():
        if len(rows)<6:
            continue  # retain participation only in small groups
        assert len({r['club_id'] for r,*_ in rows})==len(rows)>=6, (code,group,len(rows))
        assert all(w+d+l==p and min(w,d,l)>=0 for r,p,w,d,l in rows)
        assert sum(w-l for r,p,w,d,l in rows)==0 and sum(d for r,p,w,d,l in rows)%2==0
        ppg = [(3*w+d)/p for r,p,w,d,l in rows]
        for (r,p,*_),v in zip(rows,ppg):
            rank = (sum(x<v for x in ppg)+ppg.count(v)/2)/len(ppg)
            z = NormalDist().inv_cdf(max(.05,min(.95,rank)))
            points[r['ref']] = (p,z*p/(p+12),'2025-12-31' if r['edition']=='2025' else '2026-06-30')
    return facts,points

def prior_evidence(start,facts,points,choices):
    possible = defaultdict(list)
    for ref,(known,source,r) in facts.items():
        if known>=start:
            continue
        i = r['club_id']
        if (start,i) in choices and choices[start,i]!=r['competition']:
            continue
        played,z,available = points.get(ref,(0,0,''))
        # Only completed standings precede the cutoff. Future WDL cannot
        # affect the choice between competing historical observations.
        if available>=start:
            played,z = 0,0
        possible[i].append((known,played,ref,z))
    return {i:(facts[ref][2],known,played,z,facts[ref][1])
            for i,rows in possible.items() for known,played,ref,z in [max(rows)]}

def continental(rows,start):
    # Only group/league-phase regulation matches, no administrative scores.
    games = defaultdict(list)
    seen = set()
    for code,section in rows.items():
        assert code in ('lg','sg','ag','cl','conf','elite')
        for j,(day,home,away,hg,ag) in enumerate(section['rows']):
            if day>=start or (day,home)==('2026-05-07','3cc7ceaa8aa5b4a61ea0'):
                continue
            key = day,frozenset((home,away))
            assert key not in seen and home!=away
            seen.add(key)
            score = .5 if hg==ag else float(hg>ag)
            # Prior-neutral opponents. Apply the project home edge symmetrically.
            residual = score - 1/(1+10**(-45/400))
            ref = f'{code}:{j}'
            games[home].append((day,ref,residual))
            games[away].append((day,ref,-residual))
    return games

def domestic_form(data,start):
    result = {}
    for key,section in data.items():
        date,code = key.split()
        if date!=start:
            continue
        rows = section['table']
        assert section['source'].startswith('https://') and len(rows)>=6
        expected = {'PNG.1':{9},'FIJ.1':{11},'NCL.1':{9},'SOL.1':{10,11}}.get(code,{2*(len(rows)-1)})
        assert {w+d+l for i,w,d,l in rows}==expected
        assert all(min(w,d,l)>=0 for i,w,d,l in rows)
        assert sum(w-l for i,w,d,l in rows)==0 and sum(d for i,w,d,l in rows)%2==0
        scores = [(3*w+d)/(w+d+l) for i,w,d,l in rows]
        for (i,w,d,l),v in zip(rows,scores):
            games = w+d+l
            if i is None:
                continue  # no verified opening ID. Retain only as percentile denominator
            rank = (sum(x<v for x in scores)+scores.count(v)/2)/len(scores)
            assert i not in result
            result[i] = (games,NormalDist().inv_cdf(max(.05,min(.95,rank)))*games/(games+12),code)
    return result
