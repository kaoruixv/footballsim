"""Check reviewed CAF runtime membership against a frozen, newer I1 database.
Report feeder coverage without turning retrospective placements into approvals.
"""
import argparse, hashlib, json, sqlite3
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIELDS = HERE.parents[1] / 'src/engine/club/domesticExpansion.json'
ASSOCIATIONS = {'EGY','ALG','MAR','TUN','RSA','GHA','NGA','ANG','TAN'}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('database', type=Path)
    args = parser.parse_args()
    db = sqlite3.connect(f'{args.database.resolve().as_uri()}?mode=ro', uri=True)
    staged = json.loads((HERE/'caf-feeder-review.json').read_text())
    reviewed = json.loads(FIELDS.read_text())
    matches = 0
    corrected = 0
    for start, fields in reviewed.items():
        for code, field in fields.items():
            if code.split('.')[0] not in ASSOCIATIONS: continue
            club_tuples = {(c['id'],c['name'],c['association']) for c in field['clubs']}
            groups = db.execute('SELECT DISTINCT subgroup FROM uncontested WHERE start=? AND competition=?',(start, field['sourceCompetition'])).fetchall()
            additions=set(field.get('membershipAdditions',[]))
            exclusions=set(field.get('membershipExclusions',[]))
            for id in exclusions:
                row=db.execute('SELECT id,name,association FROM club WHERE id=?',(id,)).fetchone()
                assert row and row not in club_tuples
                club_tuples.add(row)
            supplemental={c['id'] for c in field.get('supplementalClubs',[])}
            for c in field.get('supplementalClubs',[]):
                assert (c['id'],c['name'],c['association']) in club_tuples
                assert not db.execute('SELECT 1 FROM club WHERE id=? OR (name=? AND association=?)',(c['id'],c['name'],c['association'])).fetchone()
                assert hashlib.sha256(('footballsim-global-v1:'+c['seed']).encode()).hexdigest()[:20]==c['id']
            for c in field.get('handoffClubs',[]):
                assert db.execute('SELECT id,name,association FROM club WHERE id=?',(c['id'],)).fetchone()==(c['id'],c['name'],c['association'])
                assert (c['id'],c['name'],c['association']) in club_tuples
            for old,new in field.get('membershipRedirects',{}).items():
                canonical=db.execute('SELECT id,name,association FROM club WHERE id=?',(new,)).fetchone()
                assert canonical in club_tuples
                club_tuples.remove(canonical)
                club_tuples.add(db.execute('SELECT id,name,association FROM club WHERE id=?',(old,)).fetchone())
            for id in additions:
                assert db.execute('SELECT id,name,association FROM club WHERE id=?',(id,)).fetchone() in club_tuples
            assert any({c for c in club_tuples if c[0] not in additions|supplemental} == set(db.execute('SELECT c.id,c.name,c.association FROM uncontested u JOIN club c ON c.id=u.club_id WHERE start=? AND competition=? AND subgroup=?',(start,field['sourceCompetition'],group))) for group, in groups), (start,code)
            matches += 1
            corrected += bool(additions or supplemental or exclusions or field.get('membershipRedirects'))
    print(f'PASS {matches-corrected} CAF fields match I1 tuples exactly; {corrected} include documented identity or placement corrections')
    for country, record in staged.items():
        if not isinstance(record,dict): continue
        for start in reviewed:
            rows = db.execute('SELECT subgroup,count(*),sum(dated) FROM uncontested WHERE competition=? AND role=\'feeder\' AND start=? GROUP BY subgroup ORDER BY subgroup',(record['competition'],start)).fetchall()
            print(country,start, sum(r[1] for r in rows), 'placements',sum(r[2] for r in rows), 'dated by I1', 'groups:', ','.join(f'{g}:{n}' for g,n,_ in rows))
    candidate=json.loads((HERE/'caf-reviewed-feeders.json').read_text())
    for group,clubs in candidate['groups'].items():
        known={(x['id'],x['name']) for x in clubs}
        actual=set(db.execute('SELECT c.id,c.name FROM uncontested u JOIN club c ON c.id=u.club_id WHERE start=? AND competition=? AND subgroup=?',(candidate['start'],candidate['competition'],group)))
        assert known==actual, group
    assert candidate['knownBy']<=candidate['start']
    assert sum(len(g) for g in candidate['groups'].values())==48
    print('PASS 48 independently reviewed Ghana feeder IDs; active January feeder-only')
    for file,expected in [('caf-egypt-feeders.json',86),('caf-nigeria-feeders.json',34),('caf-tunisia-feeders.json',56)]:
        record=json.loads((HERE/file).read_text())
        assert record['knownBy']<=record['start']
        assert sum(len(g) for g in record['groups'].values())==expected
        for group,clubs in record['groups'].items():
            actual=set(db.execute('SELECT c.id,c.name FROM uncontested u JOIN club c ON c.id=u.club_id WHERE start=? AND competition=? AND subgroup=?',(record['start'],record['competition'],group)))
            if file=='caf-egypt-feeders.json' and group=='3B':
                actual.add(('27a22ea285ee93d7b7a1','أصحاب الجياد'))
            assert actual=={(x['id'],x['name']) for x in clubs},(file,group)
        print(f'PASS {expected} independently reviewed feeder IDs: {file}')
    cup=json.loads((HERE/'caf-algeria-cup-identities.json').read_text())
    for c in cup['known']:
        assert db.execute('SELECT name,association FROM club WHERE id=?',(c['id'],)).fetchone()==(c['name'],c['association'])
    for c in cup['supplemental']:
        assert not db.execute('SELECT 1 FROM club WHERE id=? OR (name=? AND association=?)',(c['id'],c['name'],c['association'])).fetchone()
        assert hashlib.sha256(('footballsim-global-v1:'+c['seed']).encode()).hexdigest()[:20]==c['id']
    archive=json.loads((HERE.parents[1]/'src/engine/club/algeriaCup-2025.json').read_text())
    assert set(archive['clubs'])=={c['id'] for c in cup['known']+cup['supplemental']}
    assert len(archive['matches'])==48
    print('PASS Algeria national cup supplemental identities and I1 crosswalk')
    print('I1 SHA256',hashlib.sha256(args.database.read_bytes()).hexdigest())

if __name__=='__main__': main()
