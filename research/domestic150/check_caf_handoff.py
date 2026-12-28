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
    for start, fields in reviewed.items():
        for code, field in fields.items():
            if code.split('.')[0] not in ASSOCIATIONS: continue
            club_tuples = {(c['id'],c['name'],c['association']) for c in field['clubs']}
            groups = db.execute('SELECT DISTINCT subgroup FROM uncontested WHERE start=? AND competition=?',(start, field['sourceCompetition'])).fetchall()
            assert any(club_tuples == set(db.execute('SELECT c.id,c.name,c.association FROM uncontested u JOIN club c ON c.id=u.club_id WHERE start=? AND competition=? AND subgroup=?',(start,field['sourceCompetition'],group))) for group, in groups), (start,code)
            matches += 1
    print(f'PASS {matches} CAF reviewed fields match I1 stable ID/name/association tuples')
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
    print('PASS 48 independently reviewed Ghana feeder IDs; staged only')
    print('I1 SHA256',hashlib.sha256(args.database.read_bytes()).hexdigest())

if __name__=='__main__': main()
