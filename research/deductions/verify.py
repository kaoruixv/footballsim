"""Offline sanction checks. Add --siblings to verify the exact regional worktrees."""
from collections import Counter
import csv
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
root = here.parents[1]
def read(path):
    return json.loads(path.read_text())
def table(name):
    with (here/name).open() as f:
        return list(csv.DictReader(f, delimiter='\t'))

def verify_events(events):
    seen = set()
    for d in events:
        key = (d.get('start'), d['competition'], d.get('season', d.get('edition')), d['club'], d['knownBy'])
        assert key not in seen, key
        seen.add(key)
        assert type(d['delta']) is int and d['delta'] < 0
        assert d['sources'] and all(s.startswith('https://') for s in d['sources'])
        if d['knownBy']:
            assert date.fromisoformat(d['knownBy']) < date.fromisoformat(d.get('start','2026-07-01')), key
        else:
            assert d['status']=='hold for dated decision'

core = read(root/'src/club/openingDeductions.json')
verify_events(core)
manifest = {(r['start'],r['competition']):r for r in table('core.tsv')}
matched = 0
clubs = set()
for path in sorted((root/'club-data/c0-18').glob('2026-*/core/*.json')):
    p = read(path)
    if not p['tier']:
        continue
    key = p['start'], p['competition']
    m = manifest.pop(key)
    assert m['season']==p['season'] and int(m['clubs'])==len(p['clubs'])
    changes = [d for d in core if (d['start'],d['competition'])==key]
    assert all(d['season']==p['season'] for d in changes)
    matched += len(changes)
    totals = Counter()
    for d in p.get('deductions',[])+changes:
        totals[d['club']] += d['delta']
        clubs.add((*key,d['club']))
    for club,row in p.get('standings',{}).items():
        assert row['points']==3*row['won']+row['drawn']+row['adjustment']
        assert row['adjustment']==sum(d['delta'] for d in p.get('deductions',[]) if d['club']==club)
    assert m['known adjustments']==(' | '.join(p['clubs'][i]['name']+' '+str(v) for i,v in totals.items()) or 'unresolved'), key
    assert int(m['decisions'])==len(changes)+len(p.get('deductions',[]))
assert not manifest and matched==len(core)
print('Core', len(table('core.tsv')), 'league snapshots,',len(clubs),'club-season adjustments')

staged = read(here/'expansion.json')
verify_events(staged)
assert sum(d['delta'] for d in staged if d['name']=='Meizhou Hakka')==-9
assert all(d['status']!='staged' for d in staged if d.get('goalsDelta') or d['stage']!='league')
def group(r):
    return r["region"],r["competition"],r.get("edition",r.get("edition_or_start")),r["group"]
groups = table('regional.tsv')
counts = Counter(group(d) for d in staged)
assert sum(int(r['decisions']) for r in groups)==len(staged)
for r in groups:
    assert int(r['decisions'])==counts[group(r)]
for region,meta in read(here/'inputs.json').items():
    rows = [r for r in groups if r['region']==region]
    assert sum(int(r['rows']) for r in rows)==meta['membership_rows']
    assert len(rows)==meta['groups']
    if '--siblings' not in sys.argv:
        continue
    path = root.parent/('expansion-'+region)/meta['path']
    assert sha256(path.read_bytes()).hexdigest()==meta['sha256'],f'Recheck changed input {path}'
    source = [json.loads(line) for line in path.read_text().splitlines()] if path.suffix=='.jsonl' else read(path)['memberships']
    def identity(r):
        if region=='uefa-west':
            start,code = r['group'].split('/',1)
            return code,start,'',r['id']
        if region=='uefa-east':
            return r['code'],r['start'],'',r['id']
        if region=='concacaf':
            return tuple(r[:4])
        return r['competition_id'],r['edition'],r.get('group',''),r['club_id']
    index = Counter(map(identity,source))
    for d in staged:
        if d['region']==region:
            assert index[(*group(d)[1:],d['club'])]==1,d
print('Expansion',len(groups),'groups,', len(staged),'events',dict(Counter(d['status'] for d in staged)))
screen=table('screen.tsv')
assert len(set(r['url'] for r in screen))==len(screen)
print('Discovery',len(screen),'URLs,',sum('hit' in (r['result'],r['second_result']) for r in screen),'candidate pages')
