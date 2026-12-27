"""Rebuild offline research tables. No runtime imports or changes."""
from pathlib import Path
import json
import re
import sys
from collections import defaultdict, Counter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]


def read(path):
    return json.loads((HERE / path).read_text())


def emit(file, data):
    value = json.dumps(data, ensure_ascii=False, indent=1) + '\n'
    if '--check' in sys.argv:
        assert (HERE / file).read_text() == value, file
    else:
        (HERE / file).write_text(value)


def key(name):
    return re.sub('[^a-z0-9]', '', re.sub(' a?fc$', '', name.lower()).replace('&', 'and'))


def trophy():
    west = read('../west.json')
    fa = read('fa.json')
    aliases = {key(k): key(v) for k, v in read('aliases.json').items()}
    snapshots = {}
    history = defaultdict(list)
    for month, date in [('jan', '2026-01-01'), ('jul', '2026-07-01')]:
        src = fa[month]
        members = {}
        index = defaultdict(set)
        for m in west['memberships']:
            start, group = m['group'].split('/')
            if start != date or not re.match(r'ENG\.[5-8]\b', group):
                continue
            cid = m['id']
            assert cid not in members
            members[cid] = group
            for name in [m['label'], west['clubs'][cid]['name']]:
                index[key(name)].add(cid)
        rows = {}
        for name in src['accepted']:
            k = key(name)
            ids = index[k] or index[aliases.get(k)]
            assert len(ids) == 1 and k not in rows, (name, ids)
            cid, = ids
            row = dict(name=name, membershipId=cid, clubId=west["clubs"][cid]["continuityId"], division=members[cid])
            rows[k] = row
            history[k].append(row)
        assert len(rows) == len(members) == 336
        assert {r['membershipId'] for r in rows.values()} == set(members)
        assert len({r['clubId'] for r in rows.values()}) == 336
        snapshot = snapshots[date] = {'entrants': list(rows.values())}
        if month == 'jan':
            ties = [[rows[key(n)]['clubId'] for n in pair] for pair in src['R4']]
            assert len(ties) == 16 and all(len(p) == 2 for p in ties)
            assert len(set(sum(ties, []))) == 32
            snapshot['round4HomeAwayClubIds'] = ties
        else:
            for stage, tier, count in [('R3', 5, 24), ('R2', 6, 48), ('Q3', 7, 88)]:
                assert len(src[stage]) == count
                for name in src[stage]:
                    row = rows[key(name)]
                    assert 'entry' not in row and row['division'].split('.')[1] == str(tier), row
                    row['entry'] = stage
            for row in rows.values():
                if 'entry' not in row:
                    assert row['division'].startswith('ENG.8.')
                    row['entry'] = 'P-or-Q1'
            assert Counter(r['entry'] for r in rows.values())['P-or-Q1'] == 176
            assert src['drawExcluded']['publication'] > date
            assert list(src['roundDates'].values()) == sorted(src['roundDates'].values())
    # Check the frozen review against actual dated memberships, not just name similarity.
    decisions = read('identities.json')['clubs']
    assert len(decisions) == 71
    previous = read('../continuity.json')
    assert {k for k, rows in history.items()
            if len({previous.get(r['membershipId'], r['membershipId']) for r in rows}) > 1} == {
                k for k, d in decisions.items() if d['january'] != d['july']
                and not d['from'].startswith('ENG.9.')}
    for k, d in decisions.items():
        assert key(d['allocationName']) == k or (
            k == 'stanwayrovers' and d['allocationName'] == 'Stanway Rovers Community')
        rows = history[k]
        expected = [d['july']] if k == 'nuneatontown' else [d['january'], d['july']]
        assert [r['membershipId'] for r in rows] == expected
        assert {r['clubId'] for r in rows} == {d['january']}
        if 'displayName' in d:
            assert west['clubs'][d['july']]['identityNote']['displayName'] == d['displayName']
            assert key(d['displayName']) == k and d['source'].startswith('https://')
    assert all(len({r['clubId'] for r in rows}) == 1 for rows in history.values())
    labels = defaultdict(set)
    for k, rows in history.items():
        labels[rows[0]['clubId']].add(k)
    assert {i: sorted(names) for i, names in labels.items() if len(names) > 1} == {
        i: sorted(map(key, v['labels'])) for i, v in fa['sameClubLabels'].items()}
    # Derive the undrawn preliminary split without selecting any participants.
    sizes = fa['jul']['fieldSizes']
    assert list(sizes) == list(fa['jul']['roundDates'])
    assert sizes['P'] + sizes['Q1'] - sizes['P']//2 == 176
    prior = None
    for stage, count in sizes.items():
        if prior is not None and stage != 'Q1':
            assert count == prior//2 + len(fa['jul'].get(stage, []))
        assert count % 2 == 0
        prior = count
    assert prior == 2 and sum(sizes.values())//2 == 335
    assert fa['jan']['published'] < '2026-01-01' < fa['jan']['R4Scheduled']
    rules = fa['commonRules']
    assert rules['eligible']['firstTeamOnly'] and rules['eligible']['steps'] == [1, 2, 3, 4]
    assert rules['draw']['legs'] == 1 and rules['drawnMatch'] == 'penalties'
    exception = rules['finalException']
    assert exception['bothClubsAgree'] and exception['faApprovalRequired']
    assert exception['notifyFAWithinHoursAfterBothSemis'] == 48
    assert exception['extraTimeMinutes'] == [15, 15] and exception['stillLevel'] == 'penalties'
    print('FA Trophy 336 + 336, 16 ties, 160 exemptions, 71 resolved identities')
    emit('trophy.json', dict(competition='ENG.FATrophy', snapshots=snapshots, reviewClubIds={}))


def inventory():
    registry = read('../../FootballSim-UEFA-Competition-Registry.json')
    logos = read('../logos/manifest.json')['competitions']
    rules = (ROOT / 'src/engine/club/registryRules.ts').read_text()
    builders = set(re.findall(r"^  '([^']+)':", rules.split('export const registryCompetitions')[1].split('\n}')[0], re.M))
    contracts = {x['code'] for x in registry['priorityRuleContracts']}
    countries = {p['association']: {} for p in registry['associationProfiles']}

    def add(code):
        return countries[code.split('.')[0]].setdefault(code, {})

    for x in registry['baselineCatalogueRows']:
        if x['type'] == 'cup':
            add(x['competition']).setdefault('catalogue', []).append(x['start'])
    for x in registry['additionalCompetitionCandidates']:
        code = x['proposalId']
        if code != 'ENG.FAVase':
            add(code).update(title=x['title'], registryStatus=x['status'], category=x['type'])
    for code in builders:
        add(code)['registryBuilder'] = True
    regional = read('regional.json')
    for code, details in regional.items():
        assert all(s.startswith('https://') for s in details['sources'])
        add(code).update(regionalEvidence=True, title=details['title'])
    add('ENG.FATrophy')['evidence'] = 'fa.json'
    assert len(set(regional['GER.StateCups']['regions'])) == 21
    for group in countries.values():
        for code, row in group.items():
            if code in contracts:
                row['ruleContract'] = True
            if code in logos:
                row['westLogoKind'] = logos[code]['kind']
    assert len(countries) == 55 and len(builders) == 8
    assert 'ENG.FAVase' not in countries['ENG']
    print('Associations', len(countries), 'inventory', sum(map(len, countries.values())))
    emit('inventory.json', countries)


if __name__ == '__main__':
    trophy()
    inventory()
