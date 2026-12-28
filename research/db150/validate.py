"""Independent checks against original data. Run after build.py."""
import csv
import json
import sqlite3
from collections import Counter
from pathlib import Path

out = Path(__file__).resolve().parent
root = out.parent.parent
db = sqlite3.connect((out / 'FootballSim-1.5.0.sqlite').as_uri() + '?mode=ro', uri=True)

def scalar(sql, *args):
    return db.execute(sql, args).fetchone()[0]

def read(name):
    return json.loads((out.parent / (name + '.json')).read_text())

def entries(name):
    return sum(1 for _ in (out.parent / (name + '.jsonl')).open())

assert __debug__
assert scalar('PRAGMA integrity_check') == 'ok'
assert not list(db.execute('PRAGMA foreign_key_check'))
ids = dict(db.execute('SELECT * FROM identity'))
assert all(ids[k] == k for k in ids.values())
assert set(read('global-clubs/id-crosswalk').values()) <= ids.keys()
for ref, provenance in db.execute('SELECT ref,provenance FROM observation'):
    assert json.loads(provenance), ref
assert not scalar("SELECT count(*) FROM evidence_rows JOIN held USING(raw_id)")
assert not scalar("""SELECT count(*) FROM evidence_rows WHERE role='archive' OR
    status IN ('withdrawn','expelled','excluded','annulled') OR edition IN ('2025','2027')""")
assert scalar('SELECT sum(reports) FROM membership') == scalar('SELECT count(*) FROM snapshot')
assert scalar('SELECT count(*) FROM observation') == scalar('SELECT count(DISTINCT ref) FROM observation')
assert scalar('SELECT count(*) FROM alias WHERE source=?','west/aliases.json') == len(read('west/aliases'))
for key,n in {
    'west':len(read('west/west')['memberships']),
    'uefa-east':entries('uefa-east/members'),
    'concacaf':entries('concacaf/memberships'),
    'afc-east':len(read('afc-east/region')['memberships']),
    'afc-west':len(read('afc-west/regional')['memberships']),
    'caf':len(read('caf/caf')['memberships']),
    'conmebol':len(read('conmebol/archive')['memberships']),
    'conmebol-history':len(read('conmebol/archive')['historical_memberships']),
    'ofc':len(read('global-clubs/ofc/delta')['memberships']),
    'associate':len(read('global-clubs/ofc/context')['associate_memberships']),
    'prior':len(read('global-clubs/ofc/context')['prior_memberships']),
    'R6':442
}.items():
    assert scalar('SELECT count(*) FROM observation WHERE ref GLOB ?',key+':*') == n, key

dates = ['2026-01-01','2026-07-01']
for start in dates:
    base = root/'club-data/c0-18'/start
    expected = {(p.stem,i) for p in (base/'core').glob('*.json') if p.stem.split('.')[1].isdigit()
                for i in json.loads(p.read_text())['clubs']}
    expected.update(('reserve',r['id']) for r in json.loads((base/'reserve.json').read_text())['clubs'])
    actual = set(db.execute("SELECT competition,raw_id FROM evidence_rows WHERE start=? AND ref LIKE ?",(start,start+':club-data/%')))
    assert actual == expected
    for code,size in [('ofc_pro',8),('aus_aleague',12),('ENG.1',20),('mls',30)]:
        assert scalar('SELECT count(*) FROM membership WHERE start=? AND competition=?',start,code)==size
    assert not scalar("SELECT count(*) FROM membership WHERE host='BRA' AND tier='5'")
    assert not scalar("SELECT count(*) FROM membership WHERE host='AUS' AND role='feeder'")
    assert not scalar("SELECT count(*) FROM membership WHERE competition LIKE 'UEFA.%' OR competition IN ('ENG.FA','ENG.EFL')")
    wrong = ['2026/27','2026-27','2026A',dates[1]] if start==dates[0] else ['2025/26','2025-26','2026C',dates[0]]
    assert not scalar('SELECT count(*) FROM membership WHERE start=? AND edition IN (?,?,?,?)',start,*wrong)
assert ids['e4f0a743bc84f515cd0b']==ids['e37e95e4210285f3aade']!=ids['1d26ec956306f11a5f7b']
assert not scalar("SELECT count(*) FROM dated_membership JOIN overlap USING(start,club_id)")
# July evidence must come from the expansion, never the previous January CAF field.
assert not scalar("SELECT count(*) FROM evidence_rows WHERE host='EGY' AND start=? AND ref LIKE 'caf:%'",dates[1])
assert not scalar("SELECT count(*) FROM dated_membership WHERE host='EGY' AND start=?",dates[1])
assert not scalar("SELECT count(*) FROM evidence_rows WHERE status='superseded'")
assert dict(db.execute("SELECT host,count(*) FROM observation WHERE status='superseded' GROUP BY host"))=={'CRC':2,'COD':2}
for start in dates:
    assert scalar("""SELECT count(DISTINCT competition||'/'||subgroup) FROM evidence_rows
                     WHERE ref LIKE 'west:%' AND role='feeder' AND start=?""",start)==183
    assert scalar("SELECT count(*) FROM membership WHERE competition='gum_lagu' AND start=?",start)==7
caf_fields={'ALG':[16,32,96],'TUN':[16,28,56],'EGY':[20,20,69],'MAR':[16,16,16],
            'RSA':[16,16,204],'ANG':[16,23],'CIV':[16,28],'COD':[26,45],'NGA':[20,34],
            'GHA':[18,48],'TAN':[16,16],'ZAM':[20,20],'SEN':[16,16],'SDN':[26,0]}
for host,fields in caf_fields.items():
    for tier,n in enumerate(fields,1):
        role='feeder' if tier==len(fields) else 'league'
        assert scalar("""SELECT count(DISTINCT club_id) FROM membership
                         WHERE host=? AND start=? AND role=? AND tier=?""",host,dates[1],role,str(tier))==n,host
for start,n in zip(dates,[197,204]):
    assert scalar("SELECT count(DISTINCT club_id) FROM membership WHERE host='RSA' AND tier='3' AND start=?",start)==n
    for host,tier,n in [('ENG',8,176),('ITA',4,162),('BRA',1,20),('BRA',2,20),('BRA',3,20),('BRA',4,96)]:
        role='feeder' if host=='BRA' and tier>2 else 'league'
        assert scalar("SELECT count(DISTINCT club_id) FROM membership WHERE host=? AND start=? AND tier=? AND role=?",
                      host,start,str(tier),role)==n,(host,tier)
assert not scalar("SELECT count(*) FROM membership WHERE host='BRA' AND role='league' AND tier NOT IN ('1','2')")
assert not scalar("SELECT count(*) FROM membership WHERE competition IN ('png_lfa','png_pmsa','sol_auki')")
south=read('conmebol/supplement')
assert scalar("SELECT count(*) FROM observation WHERE ref LIKE 'south-extra:%'")==len(south['feeder_evidence'])
assert not scalar("SELECT count(*) FROM evidence_rows WHERE status='unconfirmed'")
assert scalar("SELECT count(*) FROM observation WHERE ref LIKE 'south-extra:%' AND status='unconfirmed'")==49
assert scalar("SELECT count(*) FROM observation WHERE ref LIKE 'pacific-extra:%'")==len(read('global-clubs/ofc/supplement')['memberships'])
delta=read('caf/regional-delta')
links=read('db150/addition-ids') | delta['addition_ids']
expected={}
mapped=set()
for j,r in enumerate(read('db150/additions')+delta['additions']):
    assert r['url'].startswith('https://') and r['note']
    a='BOL' if r['c']=='conmebol_bol3' else r['c'][:3].upper()
    assert len(set(r['clubs']))==len(r['clubs'])
    for pos,name in enumerate(r['clubs']):
        ref=f'additions:{j}:{pos}'
        expected[ref]=(links[a+'|'+name],r['c'],r['edition'],r['url'])
        if r['role']=='archive' or (r['c']=='cod_t2' and name in ('AC Butras','FC MK')):
            continue
        for date,tag in zip(dates,['JAN','JUL']):
            if r['starts'] in (tag,'BOTH'):
                mapped.add((date,ref))
actual={ref:(i,c,e,json.loads(p)['url']) for ref,i,c,e,p in db.execute(
    "SELECT ref,raw_id,competition,edition,provenance FROM observation WHERE ref LIKE 'additions:%'")}
assert actual==expected
assert set(db.execute("SELECT start,ref FROM snapshot WHERE ref LIKE 'additions:%'"))==mapped
assert not scalar("SELECT count(*) FROM evidence_rows WHERE ref LIKE 'additions:%' AND (evidence<>'retrospective' OR known_by IS NOT NULL)")
audit=list(csv.DictReader((out/'associations.csv').open()))
assert len(audit)==222 and {r['host'] for r in audit}==set(read('db150/index')['associations'])
assert not scalar("SELECT count(*) FROM coverage WHERE host<>'OFC' AND host NOT IN (SELECT host FROM association)")
for r in audit:
    for s,tag in zip(dates,['jan','jul']):
        assert (int(r[tag]),int(r[tag+'_feeders']))==db.execute("""
            SELECT count(DISTINCT club_id),count(DISTINCT CASE WHEN role='feeder' THEN club_id END)
            FROM evidence_rows WHERE host=? AND start=? AND role NOT IN ('pool','playoff')""",(r['host'],s)).fetchone()
counts = Counter()
seen = set()
for a,t,r,s,i in db.execute("SELECT DISTINCT host,coalesce(tier,''),role,start,club_id FROM membership WHERE role NOT IN ('pool','playoff')"):
    counts[a,t,r,s] += 1
for row in csv.DictReader((out/'coverage.csv').open()):
    k = tuple(row[x] for x in ('host','tier','role','start'))
    assert k not in seen and counts[k]==int(row['clubs']), k
    seen.add(k)
assert counts.keys() <= seen
assert all((*k[:3],s) in seen for k in seen for s in dates)
# Independently verify that every adjudicated membership preserves its source row.
decisions=read('db150/membership-decisions')
assert scalar('SELECT count(*) FROM membership_decision')==len(decisions)
for r in decisions:
    args=(r['start'],r['club_id'],r['exclude'])
    assert not scalar('SELECT count(*) FROM membership WHERE start=? AND club_id=? AND competition=?',*args),r
    assert scalar('SELECT count(*) FROM observation JOIN identity USING(raw_id) WHERE club_id=? AND competition=?',r['club_id'],r['exclude'])
    assert scalar('SELECT count(*) FROM membership WHERE start=? AND club_id=? AND competition=?',r['start'],r['club_id'],r['retain'])
assert not scalar('SELECT count(*) FROM overlap')
identity_review=read('db150/identity-decisions')
for i,r in identity_review['redirects'].items():
    assert ids[i]==r['target'] and ids[r['target']]==r['target']
    assert not scalar('SELECT count(*) FROM held WHERE raw_id=?',i)
for i,r in identity_review['reserves'].items():
    assert ids[i]==i and ids[r['parent']]==r['parent'] and i!=r['parent']
    assert scalar('SELECT count(*) FROM identity_resolution WHERE raw_id=? AND disposition=?',i,'reserve-no-promotion')==1
for r in identity_review['distinct']:
    for i in r['ids']:
        assert ids[i]==i and not scalar('SELECT count(*) FROM held WHERE raw_id=?',i)
        assert scalar('SELECT count(*) FROM identity_resolution WHERE raw_id=?',i)==1
print('PASS regional row counts, baseline IDs, integrity, snapshot separation, special pathways and',len(seen),'coverage rows')
