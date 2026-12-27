"""Offline import smoke test against R6, without writing to its database."""
import hashlib
import json
from pathlib import Path
import sqlite3

if not __debug__:
    raise RuntimeError('Assertions must be enabled')

root = Path(__file__).resolve().parent
manifest = json.loads((root/'coverage.json').read_text())
raw = (root/'regional.json').read_bytes()
base = (root/'../../src/engine/club/global/database.json').read_bytes()
assert hashlib.sha256(raw).hexdigest() == manifest['payload_sha256']
assert hashlib.sha256(base).hexdigest() == manifest['database_sha256']
pack, db = json.loads(raw), json.loads(base)
con = sqlite3.connect(':memory:')
con.executescript("""
PRAGMA foreign_keys=ON;
CREATE TABLE club(id TEXT PRIMARY KEY,seed TEXT NOT NULL UNIQUE,code TEXT,name TEXT,UNIQUE(code,name));
CREATE TABLE member(id TEXT REFERENCES club, comp TEXT, edition TEXT, stage TEXT, PRIMARY KEY(id,comp,edition,stage));
""")
for source in (db,pack):
    for c in source['clubs']:
        row = tuple(c[k] for k in ('club_id','seed_id','association_code','canonical_name'))
        if c.get('operation') == 'reference':
            assert con.execute('select * from club where id=?',row[:1]).fetchone()==row
        else:
            con.execute('insert into club values (?,?,?,?)',row)
    for m in source['memberships']:
        row = tuple(m[k] for k in ('club_id','competition_id','edition','entry_stage'))
        if m.get('operation') == 'reference':
            assert con.execute('select * from member where id=? and comp=? and edition=? and stage=?',row).fetchone()==row
        else:
            con.execute('insert into member values (?,?,?,?)',row)
for group in pack['groups']:
    for cid in group['club_ids']:
        assert con.execute('select 1 from member where id=? and comp=? and edition=?',
                           (cid,group['competition_id'],group['edition'])).fetchone()
assert not con.execute('pragma foreign_key_check').fetchall()
assert con.execute('select count(*) from club').fetchone()[0] == len(db['clubs'])+manifest['new_ids']
assert con.execute('select count(*) from member').fetchone()[0] == len(db['memberships'])+manifest['memberships']-manifest['references']
for entry in pack['exceptions']:
    assert not con.execute('select 1 from member where id=? and comp=? and edition=?',
                           (entry.get('club_id'),entry['competition_id'],entry['edition'])).fetchone()
assert len({m['club_id'] for m in pack['memberships'] if m['competition_id']=='tkm_t2'})==18
assert len({v['club_id'] for v in pack['licences']})==131
assert all(not e['usable_at_2026_starts'] for e in pack['rating_evidence'])
assert not any(m['competition_id']=='qat_t3' for m in pack['memberships'])
assert not any(m['promotion_eligible'] for m in pack['memberships'] if m['eligibility_review']=='reserve_academy_or_affiliation')
print('PASS in-memory import, baseline and payload checksums, exceptions, eligibility and foreign keys')
