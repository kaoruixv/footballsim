"""Validate the offline CONCACAF staging pack and optionally export named records."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re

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
    clubs, names, seeds = {}, set(), set()
    for c in lines('clubs.jsonl'):
        cid, code, seed = c['club_id'], c['association_code'], c['seed_id']
        label = code, c['canonical_name'].casefold()
        require(re.fullmatch('[0-9a-f]{20}', cid) and cid not in clubs and
                label not in names and seed not in seeds and f"'{code}'" in national, c)
        if c['source'] == 'R6':
            require(cid in original and all(old[cid][k] == c[k] for k in c if k != 'source'), c)
        else:
            require(cid not in ids and str(c['source']) in sources and cid ==
                    hashlib.sha256(('footballsim-global-v1:' + seed).encode()).hexdigest()[:20], c)
        clubs[cid] = c
        names.add(label)
        seeds.add(seed)
    require(len(original) == 66 and original <= clubs.keys(), 'missing R6 clubs')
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
        fields[ref][group] += 1
        by_comp[comp].add(cid)
        record = dict(zip(FIELDS, row))
        record['source'] = str(src)
        record['automatic_promotion'] = False
        record['known_by'] = None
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
    mls = {r['entry_name']: r['club_id'] for r in records if r['competition_id']=='mls'}
    affiliates = [r for r in records if r['competition_id']=='mlsnp' and r['status']=='affiliate']
    for row in affiliates:
        row['parent_club_id'] = mls[row['affiliate']]
        require(clubs[row['parent_club_id']]['association_code'] ==
                clubs[row['club_id']]['association_code'], row)
    require(len({r['parent_club_id'] for r in affiliates}) == len(affiliates) == 27, 'MLS parents')
    require(len(records)==1836 and len(fields)==71, 'unexpected total')
    counts = dict(clubs=len(clubs), reused=len(original), ranked=len(lines('ratings.jsonl')),
                  domestic_league_rows=sum(r['status']!='cup' for r in records),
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
    return dict(schema='concacaf-research-v1', clubs=list(clubs.values()), memberships=records,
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
