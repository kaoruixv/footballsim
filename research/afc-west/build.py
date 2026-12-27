"""Build a standalone R6-compatible overlay. Never write the runtime database."""
import csv
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path
import re
import sys
import uuid

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = '7d6f040e7082b99aa8d408fa73085753cd652aa0'
NS = uuid.UUID('e4597a68-7ac0-4c76-a86f-b08b68c88b71')
if not __debug__:
    raise RuntimeError("Run without -O so that all assertions are active")


def read(name):
    return json.loads((HERE / (name + '.json')).read_text(encoding='utf8'))


def emit(name, data, pretty=False):
    path = HERE / (name + '.json')
    content = json.dumps(data, ensure_ascii=False, sort_keys=True,
                         indent=2 if pretty else None, separators=None if pretty else (',', ':')) + '\n'
    if '--write' in sys.argv:
        path.write_text(content, encoding='utf8')
    else:
        assert path.read_text(encoding='utf8') == content, f'stale {name}'


db = read('../../src/engine/club/global/database')
rules, sources, aliases = map(read, ('competitions', 'sources', 'aliases'))
assert len(rules) == 16
for src in sources.values():
    assert re.fullmatch(r'https://\S+', src['url']), src
    if 'rsssf.org' in src['url']:
        assert src['author']
nations = ''.join(p.read_text() for p in (ROOT/'src/data/nations').glob('*.ts'))
for code, rule in rules.items():
    assert f"'{code}'" in nations
    assert len(rule['access']) == 6 and all(type(n) is int and n >= 0 for n in rule['access'])
    assert rule['references'] and all(u.startswith('https://') for u in rule['references'])
base = {(c['association_code'], c['canonical_name']): c for c in db['clubs']}
original = {v['club_id'] for (c, n), v in base.items() if c in rules}
assert len(original) == 55
occupied = {c['club_id'] for c in db['clubs']}
for p in (ROOT/'club-data/c0-18').glob('20*/core/*.json'):
    occupied.update(json.loads(p.read_text())['clubs'])
for p in (ROOT/'club-data/c0-18').glob('20*/reserve.json'):
    occupied.update(c['id'] for c in json.loads(p.read_text())['clubs'])

clubs, ids, members, groups, held = {}, {}, [], [], []
seen, evidence, crest = set(), {}, {}
b_teams = {'NextGen (Al Rayyan)': 'Al-Rayyan', 'Etihad Al Gharafa': 'Al-Gharrafa',
           'Al Shamal Future': 'Shamal', 'United FC B': 'Dubai United',
           'Gulf United FC B': 'Gulf United', 'Forte Virtus FC B': 'Forte Virtus FC',
           'Zob Ahan B': 'Zob-Ahan (Isfahan)', 'Esteghlal B': 'Esteghlal (Tehran)',
           'Nasaf Farm (Qarshi)': 'Nasaf (Qarshi)', 'Bunyodkor Farm (Toshkent)': 'Bunyodkor (Toshkent)',
           'Paxtakor Farm (Toshkent)': 'Paxtakor (Toshkent)', 'Lokomotiv Farm (Toshkent)': 'Lokomotiv (Toshkent)',
           'Navbahor Farm (Namagan)': 'Navbahor (Namangan)'}


def canonical(c, n):
    return aliases.get(c, {}).get(n, n)


def club_id(c, n):
    return ids[c, canonical(c, n)]


def register(c, n, refs):
    name = canonical(c, n)
    key = c, name
    if key not in ids:
        old = base.get(key)
        seed = old['seed_id'] if old else 'gc_' + str(uuid.uuid5(NS, c + ':' + name))
        cid = old['club_id'] if old else hashlib.sha256(('footballsim-global-v1:' + seed).encode()).hexdigest()[:20]
        assert cid not in clubs and (old or cid not in occupied)
        ids[key] = cid
        kind = 'senior'
        if name in b_teams or ' Farm' in name:
            kind = 'reserve'
        elif re.search(r' (V?FA|BFK)\b', name):
            kind = 'academy'
        elif name in ('Köpetdag (Ashgabat zone)', 'Foolad Novin Ahvaz', 'Sepahan Novin Isfahan', 'Rakhsh Khodro Tabriz'):
            kind = 'affiliation_review'
        clubs[cid] = dict(club_id=cid, seed_id=seed, association_code=c, canonical_name=name,
                          confederation_id='AFC', club_kind=kind, operation='reference' if old else 'insert',
                          strength_rating=None, rating_status='not_sourced_at_anchor')
        evidence[cid] = set()
    cid = ids[key]
    evidence[cid].update(refs)
    return cid


# Independent field-size checks in tier order, including withdrawals and guest entries.
expected = {
    'KSA': [[18,18,32,40],[18,18,32,40]], 'IRN': [[16,18,28],[18,16,28]],
    'IRQ': [[20,20,20],[20,20,20]], 'UAE': [[14,15,14],[14,15,16]],
    'QAT': [[12,8],[12,12]], 'UZB': [[16,6,30],[16,14,29]],
    'BHR': [[12,12],[12,12]], 'KUW': [[10,8],[12,7]], 'OMA': [[14,8],[14,9]],
    'JOR': [[10,14],[10,12]], 'LBN': [[12,12],[12,12]], 'TJK': [[12,14],[12,16]],
    'TKM': [[8],[8,21]], 'KGZ': [[14,20],[16,12]], 'SYR': [[16,28],[14,40]],
    'YEM': [[0,20],[14]]
}
counts = Counter()
for row in csv.reader((HERE/'rosters.psv').open(encoding='utf8'), delimiter='|'):
    c, season, tier, group, provenance, size, *names = row
    tier = int(tier)
    refs = provenance.split(';')
    assert set(refs) <= sources.keys() and len(names) == len(set(names)) == int(size)
    label = rules[c]['tiers'][tier-1]
    comp = 'ksa_pro' if (c,tier) == ('KSA',1) else f'{c.lower()}_t{tier}'
    if (c,season,tier) == ('QAT','2026/27',2):
        comp, label = 'qat_qsl2', 'QSL 2'
    role = 'feeder' if tier == len(rules[c]['tiers']) and c != 'QAT' else 'league'
    counts[c,season,tier] += len(names)
    groups.append(dict(association=c, competition_id=comp, name=label, edition=season, tier=tier,
                       group=group, role=role, entries=len(names), sources=refs.copy()))
    for name in names:
        record = dict(competition_id=comp, edition=season, group=group, name=name, sources=refs.copy())
        if name == 'Qatar U23':
            held.append(dict(record, reason='national_guest'))
            continue
        cid = register(c, name, refs)
        record.update(club_id=cid)
        if name in ('التلال عدن','وحدة عدن','الشعلة عدن'):
            held.append(dict(record, reason='draw_only_absent'))
            continue
        if name == 'Liwa Saida':
            record.update(registration_label='Chabab SC Ghazieh', licence_transfer='reported')
        if name == 'Kara Gostar Shabestar FC':
            record.update(previous_slot_holder=club_id('IRN','Mes Sungun Azerbaijan'))
        if name == 'Chabab SC Ghazieh' and season == '2026/27':
            record.update(previous_slot_holder=club_id('LBN','Al-Mabarra'))
        if c == 'TKM' and group == 'final' and name in ('Zehin','Nesil','Naýbaşy'):
            matched = next(m for m in members if m['club_id']==cid and m['edition']==season)
            matched['also_finalist'] = True
            matched['sources'].extend(refs)
            continue
        assert (cid, season) not in seen, record
        seen.add((cid, season))
        status = {('Al-Bourj','2025/26'):'withdrawn', ('FC Norak','2026'):'excluded',
                  ('TerDU (Termiz)','2026'):'expelled', ('Watan (Lebap)','2026'):'withdrawn'}.get(
                      (name,season),'participant')
        if refs[0] in ('iq3','syJan','irqa','sy2x','iran3'):
            status = 'draw'
        if refs[0] == 'iq273':
            status = 'reported_changes'
        if c == 'TKM' and group == 'final':
            status = 'final_round_only'
        record.update(entry_stage='membership', evidence_status=status, known_by='2026-12-27',
                      cutoff_basis='retrospective_only', promotion_eligible=None,
                      operation='reference' if comp=='ksa_pro' and season=='2025/26' else 'insert')
        members.append(record)
        if 'globalsportsarchive.com' in sources[refs[0]]['url']:
            crest.setdefault(cid, []).append(refs[0])
        if comp=='qat_t1' and season=='2026/27':
            crest.setdefault(cid, []).append('sponsor')

for c, sizes in expected.items():
    years = sorted({s for code,s,t in counts if c==code})
    assert len(years)==2
    for y, nums in zip(years,sizes):
        assert [counts[c,y,i+1] for i in range(len(nums))] == nums, (c,y)
assert len(members)+len(held)+3 == sum(counts.values())
assert sum(counts.values()) == sum(sum(x) for v in expected.values() for x in v)
assert original <= clubs.keys()
assert {m['club_id'] for m in members if m['operation']=='reference'} == {
    r['club_id'] for r in db['memberships'] if r['competition_id']=='ksa_pro' and r['edition']=='2025/26'}
assert len(held)==4
for (c,n), cid in ids.items():
    club = clubs[cid]
    club['evidence_ids'] = sorted(evidence[cid])
    club['crest_leads'] = sorted(set(crest.get(cid, [])))
    if n in b_teams:
        club['parent_id'] = club_id(c, b_teams[n])
        assert club['parent_id'] != cid
for c, names in aliases.items():
    for n in names:
        assert (c,n) not in ids and club_id(c,n) in clubs
grounds = [dict(club_id=club_id(c,n), location=city, venue=v, capacity=cap, source_id=k,
                scope='training' if c=='LBN' else 'listed_venue')
           for c,n,city,v,cap,k in read('grounds')]
assert all(v['source_id'] in sources and v['venue'] and (v['capacity'] is None or v['capacity']>0) for v in grounds)

licences = []
for c, category, label, n in csv.reader((HERE/'licences.psv').open(encoding='utf8'), delimiter='|'):
    assert category in ('ACGL','ACLE_ACL2')
    licences.append(dict(club_id=club_id(c,n), category=category, source_label=label,
                         source_id='afcLicences', edition='2026/27'))
assert len(licences) == len({row['club_id'] for row in licences}) == 131
assert not any(clubs[v['club_id']]['association_code']=='YEM' for v in licences)
clubs[club_id('KSA','Al Hilal SFC')]['crest_leads'].append('kslogos')
assert all(set(x['crest_leads']) <= sources.keys() for x in clubs.values())
ratings = [dict(club_id=club_id('KSA',name), system='ClubElo', as_of='2026-12-25',
                source_id='eloextra', value=value, usable_at_2026_starts=False)
           for name,value in [('Al Hilal SFC',1748),('Al Nassr FC',1706),('Al Qadsiah FC',1658),
                              ('Al Ahli Saudi FC',1653),('Al Ittihad Club',1565)]]
access = dict(edition='2026/27', allocation_date='2026-05-04', sources=['a2','lic','lic2','afcLicences','karma'],
              columns=['ACLE_direct','ACLE_preliminary','ACL2_direct','ACL2_preliminary','ACGL_direct','ACGL_preliminary'],
              rules=['Apply approved association nomination criteria for the preceding domestic season.',
                     'League winner normally heads the ranking, subject to Article 7.1.3 exceptions.',
                     'Top half uses opening field size. Domestic cup winners are exempt from that cutoff.',
                     'Require a valid licence, sporting merit and integrity review. Take highest eligible competition only.',
                     'Slots precede reallocation. A licence alone neither qualifies a club nor records a domestic licence.'])
regional_venues = [dict(name=n,city=city,capacity=cap,source_id='venueBHR',association='BHR')
                   for n,city,cap in [('Bahrain National Stadium','Riffa',24000),
                                      ('Khalifa Sports City Stadium','Isa Town',15000),
                                      ('Al Ahli Stadium','Manama',2500),('Al Muharraq Stadium','Arad',10000)]]
for c,name,venue,city in [
    ('UAE','Sharjah FC','Sharjah Stadium','Sharjah'),
    ('KSA','Al Ahli Saudi FC','Prince Abdullah Al Faisal Sports City Stadium','Jeddah'),
    ('KSA','Al Hilal SFC','Kingdom Arena','Riyadh'),('IRQ','Al Shorta','Al Zawraa Stadium','Baghdad'),
    ('QAT','Al Sadd SC','Jassim Bin Hamad Stadium','Doha'),('QAT','Al Gharafa SC','Thani Bin Jassim Stadium','Al Rayyan')]:
    grounds.append(dict(club_id=club_id(c,name), venue=venue, location=city, capacity=None,
                        scope='scheduled_ACLE_2025_26_MD8',source_id='stad'))
assert sum(sum(r['access']) for r in rules.values()) == 38
# Restrict retrospective records to the research pack.
baseline = {}
for key in ('memberships','qualifications','champions'):
    baseline[key] = [v for v in db[key] if v.get('club_id', v.get('champion_club_id')) in original]
snapshots = {}
for date in ('2026-01-01','2026-07-01'):
    snapshots[date] = {k:sum(bool(x.get('known_by')) and x['known_by']<=date for x in rows)
                       for k,rows in baseline.items()}
    snapshots[date]['new_retroactive_rows'] = sum(m['known_by']<=date for m in members)
    assert not snapshots[date]['new_retroactive_rows']

# Membership changes show admissions and exits. Their cause is not necessarily promotion.
history = defaultdict(list)
tier_lookup = {(g['competition_id'],g['edition']):g['tier'] for g in groups}
for row in members:
    history[row['club_id']].append(row)
    row['eligibility_review'] = 'domestic_rules_and_licensing'
    if row['evidence_status'] in ('excluded','expelled','withdrawn'):
        row.update(promotion_eligible=False, eligibility_review='competition_exit')
    elif clubs[row['club_id']]['club_kind']!='senior':
        row['eligibility_review'] = 'reserve_academy_or_affiliation'
    elif row.get('licence_transfer') or row.get('previous_slot_holder'):
        row['eligibility_review'] = 'registration_transfer'
    elif row['competition_id']=='tkm_t2':
        row['eligibility_review'] = 'pathway_unverified'
    elif row['evidence_status'] in ('draw','reported_changes'):
        row['eligibility_review'] = 'confirm_admission'
transitions = []
for cid, records in history.items():
    records.sort(key=lambda m:m['edition'])
    for a,b in zip(records,records[1:]):
        before,after = [tier_lookup[r['competition_id'],r['edition']] for r in (a,b)]
        if before!=after:
            transitions.append(dict(club_id=cid, from_competition=a['competition_id'], from_edition=a['edition'],
                                    to_competition=b['competition_id'], to_edition=b['edition'],
                                    evidence=sorted(set(a['sources']+b['sources']))))
per_assoc = {}
for c in sorted(rules):
    keys = {k for k,v in clubs.items() if v['association_code']==c}
    report = dict(phase=1 if c in ('KSA','QAT','UAE','IRN','IRQ','UZB') else 2,
                  identities=len(keys), r6=len(keys & original),
                  venues=len({x['club_id'] for x in grounds} & keys),
                  crest_leads=sum(bool(clubs[k]['crest_leads']) for k in keys),
                  licensed=len({x['club_id'] for x in licences} & keys),
                  ratings_after_starts=len({x['club_id'] for x in ratings} & keys), fields=[])
    for (code,y,t),num in sorted(counts.items()):
        if code != c or not num:
            continue
        field = [g for g in groups if (g['association'],g['edition'],g['tier'])==(c,y,t)]
        comp = field[0]['competition_id']
        accepted = [m for m in members if m['edition']==y and m['competition_id']==comp]
        report['fields'].append(dict(edition=y, competition=comp, tier=t, role=field[0]['role'],
                                     groups=len(field), listed=num, repeated_stages=3 if c=='TKM' and t==2 else 0,
                                     held=sum(x['edition']==y and x['competition_id']==comp for x in held),
                                     evidence=dict(Counter(m['evidence_status'] for m in accepted))))
    per_assoc[c] = report

def digest(name):
    return hashlib.sha256((HERE/name).read_bytes()).hexdigest()


crosswalk = {v['seed_id']:v['club_id'] for v in clubs.values()}
assert len(crosswalk)==len(ids)
assert len(set(crosswalk.values()))==len(ids)
assert all(len(set(r['sources']))==len(r['sources']) for r in members)
assert all(set(r['sources']) <= sources.keys() for r in members)
assert all(not r.get('previous_slot_holder') or r['previous_slot_holder'] in clubs for r in members)
assert len([r for r in members if r.get('also_finalist') or r['group']=='final']) == 5
assert len([r for r in members if r['competition_id']=='yem_t2']) == 17
assert len([r for r in members if r['competition_id']=='qat_qsl2']) == 11
assert all(r['source_id'] in sources for r in licences+grounds+ratings+regional_venues)
assert len({(c,n.casefold()) for c,n in ids}) == len(ids)
for g in groups:
    g['club_ids'] = [m['club_id'] for m in members if m['competition_id']==g['competition_id']
                     and m['edition']==g['edition'] and (m['group']==g['group'] or
                     (g['group']=='final' and m.get('also_finalist')))]
    assert len(set(g['club_ids'])) == len(g['club_ids'])
    assert len(g['club_ids']) + sum(m['competition_id']==g['competition_id'] and
        m['edition']==g['edition'] and m['group']==g['group'] for m in held) == g['entries']

assert all(row['club_id'] in clubs for row in members)
assert all(row['sources'] and set(row['sources']) <= sources.keys() for row in groups)
assert all(m['promotion_eligible'] is not True for m in members)
assert not any(g['association']=='QAT' and g['role']=='feeder' for g in groups)
regional = dict(schema='afc-west-1', baseline=BASE, as_of='2026-12-27', use='research_staging',
                access=access, transitions=transitions, competitions=rules, groups=groups, sources=sources,
                aliases=[dict(association_code=c, alias=n, club_id=club_id(c,n)) for c,values in aliases.items() for n in values],
                clubs=list(clubs.values()), memberships=members, exceptions=held, grounds=grounds,
                licences=licences, rating_evidence=ratings, shared_venues=regional_venues)
emit('regional',regional)
manifest = dict(baseline=BASE, database_sha256=digest('../../src/engine/club/global/database.json'),
                payload_sha256=digest('regional.json'), associations=per_assoc, r6_dated_rows=snapshots,
                r6_audit={k:len(v) for k,v in baseline.items()}, identities=len(clubs),
                new_ids=len(clubs)-len(original), reused_ids=len(original),
                references=sum(m['operation']=='reference' for m in members),
                tier_changes=len(transitions), memberships=len(members), held=len(held), groups=len(groups),
                listed_clubs_with_venues=len({v['club_id'] for v in grounds}),
                club_crest_leads=sum(bool(v['crest_leads']) for v in clubs.values()),
                licences=len(licences), anchor_elo=0, promotion_eligibility='not certified',
                gaps=['Turkmen regional pools outside Lebap and Ashgabat. Only finalists known for Mary and Dashoguz.',
                      'Qatar has no verified tier-three promotion route',
                      'Domestic eligibility, venue and crest coverage incomplete',
                      'Historical editions do not certify Jan/Jul availability'])
emit('coverage',manifest,True)
print('PASS', {k:v for k,v in manifest.items() if isinstance(v,int)})
