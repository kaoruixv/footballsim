"""Validate the offline CONCACAF staging pack and optionally export named records."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re
import sys

sys.dont_write_bytecode = True
from logo_audit import audit

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
FIELDS = 'competition_id edition group club_id entry_name source status ground affiliate'.split()
CUPS = {'leagues', 'us_open', 'can_champ', 'crc_cup', 'slv_cup', 'central', 'caribbean', 'usl_cup'}


def read(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8'))


def lines(name):
    return [json.loads(x) for x in (ROOT / name).read_text(encoding='utf-8').splitlines()]


def require(ok, detail):
    if not ok:
        raise ValueError(detail)


def reconcile_performance(extra, sources):
    data = read('reconciliation.json')
    expected = {i for (i,k,e),row in extra.items() if row['goal_balance_review']}
    totals = defaultdict(Counter)
    for i,label,p,w,d,l,gf,ga,pts,src in data['performance']:
        k,e = {192:('pan2','2026A'),194:('tri2','2025-26')}[src]
        row = extra[i,k,e]
        require(i in expected and str(src) in sources and p==w+d+l and pts==3*w+d
                and min(w,d,l,gf,ga)>=0 and label, i)
        expected.remove(i)
        totals[k].update(p=p,w=w,l=l,gf=gf,ga=ga)
        row['original_observation'] = row.copy()
        row.update(published_name=label,played=p,wins=w,draws=d,losses=l,points=pts,
                   goals_for=gf,goals_against=ga,goal_balance_review=False,source=str(src),
                   basis='partial_table', snapshot='2026-06-30' if src==194 else None)
    require(not expected and all(t['w']==t['l'] and t['gf']==t['ga'] and t['p']==n
                                for k,n in [('pan2',188),('tri2',170)] for t in [totals[k]]),
            ('replacement standings', totals))
    require({(x['group'],x['source']) for x in data['division_winners']}=={('1',195),('2',196)},
            'Tier II winners')
    for x in data['division_winners']:
        r = extra[x['club_id'],x['competition_id'],x['edition']]
        require(r['group']==x['group'] and str(x['source']) in sources, x)


def reconcile(stages, roster, sources):
    # Preserve raw publications, including all their imbalances, for independent audit.
    data = read('reconciliation.json')
    require(data['slv2_source']==190 and data['crc3_source']==109 and '190' in sources, 'reconciliation sources')
    moves = data['hon3_to_hon2']
    require(len(moves)==4 and {x['region'] for x in moves}=={'Norte','Sur','Centro','Occidente'}, moves)
    for move in moves:
        i = move['club_id']
        earlier, later = roster[i,'hon3','2025-26'], roster[i,'hon2','2026A']
        require(earlier['group']==move['region'] and earlier['source']==str(move['evidence'])
                and later['source']==str(move['entry']), move)
    for change in data['registration_history']:
        require(str(change['source']) in sources and change['event'],change)
        if 'later_id' in change:
            require((change['club_id'],'slv2','2026C') in roster and
                    (change['later_id'],'slv_asc','2026-27') in roster, change)
        else:
            require((change['club_id'],'hon2','2026A') in roster, change)
    alternatives = {}
    for i, label, played, pts, w, d, l, gf, ga in data['slv2_rows']:
        require(i not in alternatives and played==w+d+l==14 and pts==w*3+d and min(w,d,l,gf,ga)>=0, i)
        alternatives[i] = [label,played,w,d,l,gf,ga,pts]
    sums = [sum(col) for col in list(zip(*alternatives.values()))[1:]]
    require(sums[:6]==[196,63,70,63,233,233], sums)
    pairs, stats = Counter(), defaultdict(Counter)
    for a,b,x,y in data['crc3_group_c']:
        require(a!=b and min(x,y)>=0 and all(roster[i,'crc3','2026C']['group']=='C' for i in (a,b)), (a,b))
        pairs[tuple(sorted((a,b)))] += 1
        for i,f,g in ((a,x,y),(b,y,x)):
            stats[i].update(w=int(f>g),d=int(f==g),l=int(f<g),gf=f,ga=g)
    require(len(pairs)==15 and set(pairs.values())=={2}, pairs)
    first = data['crc3_group_e_rounds_1_to_3']
    require(len(first)==9 and len({tuple(sorted((a,b))) for a,b,x,y in first})==9, 'Group E pairs')
    for offset in range(0,9,3):
        seen = set()
        for a,b,x,y in first[offset:offset+3]:
            require(min(x,y)>=0 and all(roster[i,'crc3','2026C']['group']=='E' for i in (a,b)), (a,b))
            seen.update((a,b))
            for i,f,g in ((a,x,y),(b,y,x)):
                stats[i].update(w=int(f>g),d=int(f==g),l=int(f<g),gf=f,ga=g)
        require(len(seen)==6, 'Group E matchday')
    venues = data['crc3_home_venues']
    require(len(venues)==30 and all(roster[i,'crc3','2026C']['ground'] in v and
            sum(v.values())<=10 and all(n>0 for n in v.values()) for i,v in venues.items()), 'home venue evidence')
    flags = set(data['slv2_label_conflicts'])
    require(len(flags)==1 and flags <= alternatives.keys(), flags)
    for row in stages.values():
        if not row['review_required']:
            continue
        i = row['club_id']
        if row['competition_id']=='slv2':
            label,p,w,d,l,gf,ga,pts = alternatives.pop(i)
            src, basis = '190', 'combined_groups'
        elif i in stats:
            t = stats.pop(i)
            w,d,l,gf,ga = (t[k] for k in ('w','d','l','gf','ga'))
            label,p,pts = row['published_name'],w+d+l,3*w+d
            src,basis = '109','rounds_1_to_3' if p==3 else 'match_totals'
        else:
            continue
        row['original_observation'] = row.copy()
        row.update(review_required=i in flags, identity_review=i in flags, basis=basis,
                   published_name=label, played=p, wins=w, draws=d, losses=l, goals_for=gf,
                   goals_against=ga, published_points=pts if src=='190' else None,
                   performance_points=pts, source=src)
    require(not alternatives and not stats and {x['club_id'] for x in stages.values() if x['review_required']}==flags,
            'unmatched reconciliation')


def validate_supplement(clubs, ids, roster, sources, manifest, records):
    index = read('association-index.json')
    associations = index['associations']
    require(len(associations)==41 and str(index['source']) in sources, 'association directory')
    archive = read('cup-history.json')
    all_clubs = dict(clubs)
    for club in archive['clubs']:
        i = club['club_id']
        require(i not in ids and i not in all_clubs and club['association_code'] in associations
                and str(club['source']) in sources and i==hashlib.sha256(
                    ('footballsim-global-v1:'+club['seed_id']).encode()).hexdigest()[:20], club)
        all_clubs[i] = club
    counts, seen, cups = Counter(), set(), []
    for row in archive['entries']:
        k, e, group, i, name, src, status = row
        require(i in all_clubs and (k,e,i) not in seen and str(src) in sources and
                status in ('listed','withdrawn') and group and name, row)
        seen.add((k,e,i))
        counts[k,e] += 1
        cups.append(dict(zip(archive['fields'],row)))
    require(archive['archive_only'] and counts=={('us_open','2025'):96,('can_champ','2025'):15,
            ('leagues','2025'):36,('central','2025'):20,('caribbean','2025'):10,
            ('cfu_shield','2025'):24,('cfu_shield','2026'):22}, counts)
    require({r['entry_name'] for r in cups if r['status']=='withdrawn'}==
            {'AS Capoise','All Saints United','Baltimore SC'}, 'Shield withdrawal')
    require(all(i in {x[2] for x in seen} for i in all_clubs.keys()-clubs.keys()), 'archive orphan')
    seen.update((r['competition_id'],r['edition'],r['club_id']) for r in records if r['status']=='cup')
    for year, shield in archive['shield'].items():
        qualifiers = shield['caribbean_cup_qualifiers']
        require(len(set(qualifiers))==2 and all(('cfu_shield',year,i) in seen and
                ('caribbean',year,i) in seen for i in qualifiers), shield)
    for code, item in associations.items():
        require(sorted({i for _,_,i in seen if all_clubs[i]['association_code']==code})==
                item['cup_club_ids'], code)
    for item in index['tier_two_final_points']:
        require((item['club_id'],'tri2','2025-26') in roster and str(item['source']) in sources, item)

    islands = read('island-history.json')
    require(islands['archive_only'], 'island archive')
    for club in islands['clubs']:
        i = club['club_id']
        require(i not in ids and i not in all_clubs and club['association_code'] in associations
                and str(club['source']) in sources and i==hashlib.sha256(
                    ('footballsim-global-v1:'+club['seed_id']).encode()).hexdigest()[:20], club)
        all_clubs[i] = club
    unique, goals = set(), Counter()
    for r in islands['tables']:
        k, i = r['competition_id'], r['club_id']
        key = k, r['stage'], i
        w,d,l = r['wins'], r['draws'], r['losses']
        points = 4*w+2*d+l if k in ('mtq_r1','glp_r1') else 3*w+d
        require(key not in unique and all_clubs[i]['association_code']==k[:3].upper()
                and str(r['source']) in sources and r['known_by'] is None and w+d+l==r['played']
                and r['points']==points+r['point_adjustment'] and r['point_adjustment'] in (0,-1),r)
        unique.add(key)
        goals[k,r['stage']] += r['goals_for']-r['goals_against']
    require(not any(goals.values()) and len(unique)==76 and len({k[2] for k in unique})==70,
            ('island standings', goals))
    stages, totals, adjustments = {}, defaultdict(lambda:[0,0,0,0]), {}
    for row in lines('season-tables.jsonl'):
        i,k,e,t,n,g,w,d,l,gf,ga,pts,bonus,sw,sl,src = row
        key = i,k,e,t
        require(key not in stages and (i,k,e) in roster and str(src) in sources and n and
                all(type(x) is int and x>=0 for x in (g,w,d,l,gf,ga,bonus,sw,sl)) and
                g==w+d+l+sw+sl and (k=='mlsnp' or not (sw or sl)) and
                (not bonus or k in ('mx_a','mx_b','mx_pp')), row)
        adj = pts-(3*w+d+bonus+2*sw+sl)
        if adj:
            require((k,e,adj)==('gua3','2026C',-3), row)
            adjustments[n] = adj
        pool = roster[i,k,e]['group'] if k in ('crc3','slv2') else ''
        total = totals[k,e,t,pool]
        for j,x in enumerate((w-l,gf-ga,sw-sl,d)):
            total[j] += x
        stages[key] = dict(club_id=i,competition_id=k,edition=e,stage=t,published_name=n,
                           played=g,wins=w,draws=d,losses=l,goals_for=gf,goals_against=ga,
                           published_points=pts,bonus_points=bonus,point_adjustment=adj,
                           shootout_wins=sw,shootout_losses=sl,source=str(src),known_by=None,
                           review_required=k=='slv2' or (k=='crc3' and pool in ('C','E')))
    require(set(adjustments)=={'CD San Jorge','Santa Cruz AV','CSD Jutiapa','Deportivo Palencia'},
            'Guatemalan disciplinary deductions')
    for k,e,t,pool in totals:
        expected = {i for i,system,edition in roster if (system,edition)==(k,e)}
        require({i for i,system,edition,phase in stages if (system,edition,phase)==(k,e,t)}==expected,
                (k,e,t))
    imbalances = {(k,pool):(w,g,s,d%2) for (k,e,t,pool),(w,g,s,d) in totals.items() if w or g or s or d%2}
    require(imbalances=={('slv2','A'):(0,-2,0,1),('slv2','B'):(1,2,0,1),
                         ('crc3','C'):(2,3,0,0),('crc3','E'):(0,1,0,0)},imbalances)
    reconcile(stages, roster, sources)
    leads = [dict(zip(('club_id','system','label','page','image_url'),r)) for r in lines('crest-sources.jsonl')]
    rated = {r[0] for f in ('season-tables','performance','tdp-records') for r in lines(f+'.jsonl')}
    coverage = dict(island_table_rows=len(unique), island_clubs=len(islands['clubs']),
                    season_table_rows=len(stages), deductions=len(adjustments), cup_entries=len(cups),
                    archive_only_clubs=len(archive['clubs']),crest_leads=len(leads),
                    competition_leads=len(index['competition_leads']), distinct_clubs_with_performance=len(rated))
    require(coverage==manifest['supplement'],coverage)
    print('PASS',coverage)
    return dict(island_history=islands, season_tables=list(stages.values()),cup_history={**archive,'entries':cups},
                crest_sources=leads,association_index=index)


def validate():
    db = read('../../src/engine/club/global/database.json')
    sources = read('sources.json')
    manifest = read('coverage.json')
    rules = read('competitions.json')
    require(all(url.startswith('https://') for url in sources.values()), 'source URL')
    old = {c['club_id']: c for c in db['clubs']}
    original = {i for i, c in old.items() if c['confederation_id'].lower() == 'concacaf'}
    national = (REPO / 'src/data/nations/concacaf.ts').read_text()
    ids = set(old)
    for p in (REPO / 'club-data/c0-18').glob('20*/core/*.json'):
        ids.update(json.loads(p.read_text())['clubs'])
    for p in (REPO / 'club-data/c0-18').glob('20*/reserve.json'):
        ids.update(c['id'] for c in json.loads(p.read_text())['clubs'])
    shared = read('integration-ids.json')
    require(len(shared) == len(set(shared.values())) == 3, 'integration crosswalk')
    clubs, names, seeds = {}, set(), set()
    for c in lines('clubs.jsonl'):
        cid, code, seed = c['club_id'], c['association_code'], c['seed_id']
        label = code, c['canonical_name'].casefold()
        require(re.fullmatch('[0-9a-f]{20}', cid) and cid not in clubs and
                label not in names and seed not in seeds and f"'{code}'" in national, c)
        if c['source'] == 'R6':
            require(cid in original and all(old[cid][k] == c[k] for k in c if k != 'source'), c)
        else:
            linked = shared.get(code + '|' + c['canonical_name'])
            expected = hashlib.sha256(('footballsim-global-v1:' + seed).encode()).hexdigest()[:20]
            require(cid not in ids and str(c['source']) in sources and
                    (cid == linked and seed == 'db150:' + cid if linked else
                     cid == expected and not seed.startswith('db150:')), c)
        clubs[cid] = c
        names.add(label)
        seeds.add(seed)
    require(len(original) == 66 and original <= clubs.keys(), 'missing R6 clubs')
    require(set(shared.values()) <= clubs.keys(), 'missing integration club')
    archive = []
    seen, active, records = set(), set(), []
    fields = defaultdict(Counter)
    by_comp = defaultdict(set)
    for row in lines('memberships.jsonl'):
        comp, season, group, cid, name, src, status, ground, affiliate = row
        ref = comp + '/' + season
        require(ref in manifest['fields'] and comp in rules['systems'], ref)
        require(cid in clubs and str(src) in sources and (ref, cid) not in seen, row)
        require(name.strip() and name.casefold() not in ('tbd','pendiente','h2h') and
                ground not in ('TBA','TBD','^','') and ('cup' == status) == (comp in CUPS), row)
        seen.add((ref, cid))
        record = dict(zip(FIELDS, row))
        record['source'] = str(src)
        record['automatic_promotion'] = False
        record['known_by'] = None
        if status == 'superseded':
            require(ref == 'crc3/2026-27' and name in ('Municipal Puntarenas','Academia Poetas F.C.'), row)
            archive.append(record)
            continue
        fields[ref][group] += 1
        by_comp[comp].add(cid)
        records.append(record)
        if comp not in CUPS:
            # JFF Championship ends before the new JPL campaign.
            periods = {'2025-26': 'J', '2026C': 'J', '2026A': 'S',
                       '2026-27': 'S', '2026': 'J' if comp == 'jam2' else 'JS'}[season]
            for period in periods:
                require((period, cid) not in active, ('parallel league assignment', row))
                active.add((period, cid))
    require({r['club_id'] for r in records} == clubs.keys(), 'orphan club')
    require(set(fields) == set(manifest['fields']), 'missing competition edition')
    for ref, groups in fields.items():
        require(groups == manifest['fields'][ref]['groups'], ref)
    require(by_comp['usl_cup'] == by_comp['usl_1'] | by_comp['usl_c'], 'USL Cup field')
    require(len(by_comp['mlsnp'] & by_comp['us_open']) == 2 and
            not any(r['club_id'] in by_comp['us_open'] for r in records
                    if r['competition_id'] == 'mlsnp' and r['status'] == 'affiliate'), 'affiliate cup access')
    require(all(clubs[i]['association_code']=='CAN' for i in by_comp['can_champ']), 'Canada Cup')
    require(Counter(r['edition'] for r in records if r['status']=='reserve_no_promotion') ==
            {'2025-26':61, '2026-27':72}, 'TDP reserve ledger')
    tri = {clubs[i]['canonical_name']:i for i in by_comp['tri1']}
    reserves = [r for r in records if r['competition_id']=='tri2' and r['status']=='reserve']
    require(len({r['affiliate'] for r in reserves})==5 and '191' in sources, 'Tier II parent evidence')
    for row in reserves:
        row.update(parent_club_id=tri[row['affiliate']], parent_source='191')
    mls = {r['entry_name']: r['club_id'] for r in records if r['competition_id']=='mls'}
    affiliates = [r for r in records if r['competition_id']=='mlsnp' and r['status']=='affiliate']
    for row in affiliates:
        row['parent_club_id'] = mls[row['affiliate']]
        require(clubs[row['parent_club_id']]['association_code'] ==
                clubs[row['club_id']]['association_code'], row)
    require(len({r['parent_club_id'] for r in affiliates}) == len(affiliates) == 27, 'MLS parents')
    require(len(records)==1852 and len(archive)==2 and len(fields)==71, 'unexpected total')
    counts = dict(clubs=len(clubs), reused=len(original), ranked=len(lines('ratings.jsonl')),
                  domestic_league_rows=sum(r['status']!='cup' for r in records + archive),
                  cup_rows=sum(r['status']=='cup' for r in records),
                  with_ground=len({r['club_id'] for r in records if r['ground']}))
    require(counts==manifest['counts'], counts)
    require(not rules['automatic_movement'], 'no automatic pathways in staging data')
    for src in [s for f in manifest['fields'].values() for s in f['sources']] + list(
            rules['crest_directories'].values()) + rules['access_sources']:
        require(str(src) in sources, src)
    ratings = {}
    for cid, name, points in lines('ratings.jsonl'):
        require(cid in clubs and cid not in ratings and type(points) is int and points>0, name)
        ratings[cid] = dict(club_id=cid, published_name=name, points=points, source='65',
                            as_of='2025-12-08', system='Concacaf Club Rankings')
    require(len(ratings)==146 and '65' in sources, 'CCR')
    roster = {(r['club_id'],r['competition_id'],r['edition']):r for r in records}
    observations, history, performance = {}, {}, {}
    for cid, comp, season, venue, cap, city, src in lines('grounds.jsonl'):
        key = (cid, comp, season)
        require(key not in observations and roster[key]['ground']==venue and venue and
                (cap is None or type(cap) is int and cap>0) and str(src) in sources, key)
        observations[key] = dict(club_id=cid, competition_id=comp, edition=season, ground=venue,
                                 capacity=cap, location=city, source=str(src))
    for cid, name, points, date, src in lines('ranking-history.jsonl'):
        require(cid in clubs and (cid,date) not in history and type(points) is int and points>0
                and str(src) in sources and date=={128:'2026-12-20',129:'2026-06-05'}[src], name)
        history[cid,date] = dict(club_id=cid, published_name=name, points=points, as_of=date,
                                 system='Concacaf Club Rankings', source=str(src))
    for cid, src, group, played, w, d, l, gf, ga in lines('tdp-records.jsonl'):
        key = cid, 'tdp', {9:'2025-26',14:'2026-27'}[src]
        require(key not in performance and roster[key]['group']==str(group) and played==w+d+l
                and all(type(x) is int and x>=0 for x in (played,w,d,l,gf,ga)), key)
        performance[key] = dict(club_id=cid, competition_id='tdp', edition=key[2], group=str(group),
                                played=played, wins=w, draws=d, losses=l, goals_for=gf,
                                goals_against=ga, source=str(src), known_by=None)
    require(performance.keys()=={k for k in roster if k[1]=='tdp'}, 'TDP performance coverage')
    tables = {
        ('jam1','2025-26'):151, ('jam2','2026'):151, ('dom2','2025-26'):153,
        ('tri1','2025-26'):155, ('tri2','2025-26'):64, ('crc3','2026-27'):131,
        ('pan2','2026A'):61,
    }
    # Sources 64 and 61 report these exact goal imbalances. Quarantine their goal data.
    review = {('tri2','2'):-1, ('pan2','Oeste'):-2}
    extra, goals, wins = {}, Counter(), Counter()
    for cid, comp, season, group, name, played, w, d, l, gf, ga, points, src in lines('performance.jsonl'):
        key = cid, comp, season
        require(key not in extra and roster[key]['group']==group and str(src) in sources
                and tables[comp, season]==src and name.strip() and played==w+d+l and points==3*w+d
                and all(type(x) is int and x>=0 for x in (played,w,d,l,gf,ga,points)), key)
        # Liga PROM includes inter-group matches. Other tables balance within groups.
        pool = comp, group.split('-')[0] if comp=='pan2' else group
        goals[pool] += gf-ga
        wins[pool] += w-l
        extra[key] = dict(club_id=cid, competition_id=comp, edition=season, group=group,
                          published_name=name, played=played, wins=w, draws=d, losses=l,
                          goals_for=gf, goals_against=ga, points=points, source=str(src),
                          known_by=None, goal_balance_review=pool in review)
    require(extra.keys()=={k for k in roster if k[1:] in tables}, 'missing team table row')
    require(not any(wins.values()) and {k:v for k,v in goals.items() if v}==review,
            ('standings imbalance', wins, goals))
    reconcile_performance(extra,sources)
    evidence = dict(grounds=len(observations), capacities=sum(bool(v['capacity']) for v in observations.values()),
                    CCR_June=sum(date=='2026-06-05' for _,date in history),
                    CCR_December=sum(date=='2026-12-20' for _,date in history),
                    tdp_performance=len(performance), performance_rows=len(extra))
    require(evidence==manifest['additionalEvidence'], evidence)
    supplement = validate_supplement(clubs, ids, roster, sources, manifest, records)
    logos = audit()
    require(logos==read('logo-coverage.json'), 'logo coverage')
    quals = [r for r in db['qualifications'] if r['target_competition_id']=='concacaf_cc'
             and r['target_edition'] in ('2026','2027')]
    for edition in ['2026','2027']:
        q = [r for r in quals if r['target_edition']==edition]
        require(len({r['club_id'] for r in q})==27 and all(r['club_id'] in original for r in q)
                and Counter(r['entry_stage'] for r in q)=={'round_one':22,'round_of_16':5}, edition)
    for date in ['2026-01-01','2026-07-01']:
        visible = [q for q in quals if q['known_by'] <= date]
        require(len(visible)==27 and {q['target_edition'] for q in visible}=={'2026'}, date)
    routes = Counter()
    for q in quals:
        if q['target_edition']=='2027':
            comp = next((comp for prefix,comp in rules['routes'].items()
                         if q['qualification_route'].startswith(prefix)), None)
            require(comp and q['club_id'] in by_comp[comp], q)
            routes[comp] += 1
    require(routes == rules['access_2027'], routes)
    for filename, digest in manifest['sha256'].items():
        require(hashlib.sha256((ROOT / filename).read_bytes()).hexdigest()==digest, filename)
    print(f'PASS {len(clubs)} clubs, {len(records)} memberships, {len(fields)} fields, '
          f'{len(ratings)} rankings, {len(quals)} inherited qualifications')
    print('PASS', evidence, logos['clubs'], logos['competitions'])
    changes = read('reconciliation.json')
    return dict(**supplement, performance_observations=list(extra.values()),
                division_winners=changes['division_winners'], registration_history=changes['registration_history'],
                hon3_to_hon2=changes['hon3_to_hon2'],
                integration_artwork=read('integration-artwork.json'),
                superseded=archive, ground_observations=list(observations.values()),
                ranking_history=list(history.values()), tdp_records=list(performance.values()),
                logo_manifest=read('logo-manifest.json'), logo_coverage=logos,
                schema='concacaf-research-v1', clubs=list(clubs.values()), memberships=records,
                rankings=list(ratings.values()), rules=rules, sources=sources,
                coverage=manifest, inherited_qualification_ids=[q['qualification_id'] for q in quals])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--export', type=Path)
    args = parser.parse_args()
    pack = validate()
    if args.export:
        with args.export.open('x', encoding='utf-8') as out:
            json.dump(pack, out, ensure_ascii=False, indent=2)
            out.write('\n')
