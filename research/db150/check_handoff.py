"""Independent I2/I3/I5 checks. Optional first argument points to the private preview pack."""
import csv
import hashlib
import json
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

out = Path(__file__).resolve().parent
root = out.parents[1]
baseline = '88cf9287'
db = sqlite3.connect((out/'FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True)


def git(*args):
    return subprocess.check_output(['git', *args], cwd=root)


def scalar(sql, *params):
    return db.execute(sql, params).fetchone()[0]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


assert __debug__
assert not db.execute('SELECT host FROM audit WHERE jan+jul>0 EXCEPT SELECT host FROM pathway').fetchall()
assert not db.execute("SELECT host FROM pathway WHERE host NOT IN (SELECT host FROM association) AND host!='OFC'").fetchall()
assert not scalar('SELECT count(*) FROM pathway WHERE NOT json_valid(evidence)')
assert not scalar('SELECT count(*) FROM boundary_review WHERE dated>clubs')
assert not scalar("SELECT count(*) FROM boundary_review WHERE host='BRA' AND tier IN ('3','4') AND role<>'feeder'")
for line in (out/'revisions.txt').read_text().splitlines()[1:]:
    region, commit = line.split()
    folder = {'ofc':'global-clubs/ofc','uefa-west':'west'}.get(region,region)
    git('diff','--exit-code','--stat',commit,'--','research/'+folder)
geo = json.loads((out/'geography/inputs.json').read_text())
for path, sha in geo['files'].items():
    assert hashlib.sha256(git('show',geo['commit']+':'+path)).hexdigest()==sha
    assert digest(out/'geography'/Path(path).name)==sha

with tempfile.TemporaryDirectory() as tmp:
    previous=Path(tmp)/'prev.sqlite'
    previous.write_bytes(git('show',baseline+':research/db150/FootballSim-1.5.0.sqlite'))
    db.execute('ATTACH DATABASE ? AS prev',(previous.as_uri()+'?mode=ro',))
    assert not scalar('SELECT count(*) FROM (SELECT * FROM prev.seed_id EXCEPT SELECT * FROM main.seed_id)')
    assert not scalar('SELECT count(*) FROM (SELECT raw_id FROM prev.identity EXCEPT SELECT raw_id FROM main.identity)')
    assert not scalar("""SELECT count(*) FROM (
        SELECT start,raw_id,competition FROM prev.evidence_rows
        EXCEPT SELECT start,raw_id,competition FROM main.evidence_rows
        ) missing JOIN main.identity USING(raw_id)
        LEFT JOIN main.membership_decision d ON d.club_id=identity.club_id
          AND d.start=missing.start AND d.excluded=missing.competition WHERE d.club_id IS NULL""")
    assert not scalar("""SELECT count(*) FROM prev.identity p JOIN main.identity i USING(raw_id)
        LEFT JOIN main.identity t ON t.raw_id=p.club_id
        WHERE p.club_id<>i.club_id AND (t.club_id IS NOT i.club_id OR p.raw_id<>p.club_id)""")
    db.execute('DETACH DATABASE prev')

assert not scalar("""SELECT count(*) FROM dated_membership m WHERE NOT EXISTS (
    SELECT 1 FROM evidence_rows e WHERE m.start=e.start AND m.club_id=e.club_id
    AND m.competition=e.competition AND m.edition=e.edition AND m.subgroup=e.subgroup
    AND ((e.evidence IN ('baseline','dated_source','conservative_historical_bound')
         AND date(e.known_by)<=m.start) OR EXISTS (
        SELECT 1 FROM placement_proof p WHERE p.ref=e.ref AND p.start=e.start
          AND date(p.known_by)<m.start)))""")
assert not scalar("SELECT count(*) FROM placement_proof WHERE date(known_by) IS NULL OR known_by>=start")
assert scalar("SELECT count(*) FROM squad_assignment")==15
assert not scalar("""SELECT count(*) FROM squad_assignment a JOIN evidence_rows e USING(ref)
    WHERE a.team!=e.club_id OR (a.team_role='reserve' AND a.senior=e.club_id)""")
assert not scalar("SELECT count(*) FROM held WHERE reason='review-collision'")
assert not scalar("SELECT count(*) FROM review WHERE association='DEN'")
assert not scalar("""SELECT count(*) FROM venue_evidence WHERE (latitude IS NULL)!=(longitude IS NULL)
    OR abs(latitude)>90 OR abs(longitude)>180 OR source IS NULL""")
assert not scalar("""SELECT count(*) FROM strength_evidence WHERE disposition!='research only'
    OR source IS NULL OR (category='rating' AND (observed IS NULL OR provider IS NULL))""")
assert scalar("SELECT count(*) FROM rating_review")==2*scalar("SELECT count(*) FROM strength_evidence WHERE category='rating'")
assert not scalar("""SELECT count(*) FROM rating_review WHERE timing='review cutoff and permission'
    AND (date(known_by) IS NULL OR date(observed) IS NULL OR known_by>start OR observed>start)""")
assert not scalar("SELECT count(*) FROM review WHERE association='GRE'")
assert scalar("SELECT count(*) FROM dated_membership WHERE host='GRE' AND role='feeder' AND start='2026-01-01'")>=54
assert not scalar("""SELECT count(*) FROM placement_proof JOIN observation USING(ref)
    WHERE host='ENG' AND url LIKE '%thefa.com/%' AND (tier>'9' OR start!='2026-07-01')""")
assert scalar("""SELECT count(*) FROM dated_membership WHERE start='2026-07-01'
    AND host='BRA' AND role='feeder' AND tier IN ('3','4')""")==116
assert not scalar("""SELECT count(*) FROM placement_proof p JOIN evidence_rows e USING(ref,start)
    WHERE e.host='BRA' AND p.start='2026-01-01'""")
assert scalar("""SELECT count(*) FROM dated_membership WHERE start='2026-07-01'
    AND host='ENG' AND tier='9' AND role='feeder'""")>=293
assert scalar("""SELECT count(*) FROM dated_membership WHERE start='2026-01-01'
    AND host='DEN' AND competition IN ('DEN.5.1','DEN.5.2','DEN.5.3','DEN.5.4','DEN.6.fyn')""")==54
assert not scalar("""SELECT count(*) FROM venue_evidence WHERE locator LIKE '../club-data/profiles/%'
    AND json_extract(detail,'$.basis')='grounds' AND json_extract(detail,'$.venue') IS NULL""")
assert not scalar("""SELECT count(*) FROM boundary_review
    WHERE (host='ENG' AND tier='9' OR host='ITA' AND tier='5') AND role!='feeder'""")
assert not scalar("SELECT count(*) FROM private_candidates WHERE coalesce(url,'')='' OR coalesce(terms,'')=''")
assert not scalar("""SELECT count(*) FROM private_candidates p JOIN artwork a ON p.sha256=a.sha256
    WHERE p.existing_webp IS NOT a.webp""")
for sha,path in db.execute('SELECT sha256,path FROM private_art'):
    assert digest(out.parent/path)==sha, path
if len(sys.argv)>1:
    pack=Path(sys.argv[1])
    with (pack/'manifest.csv').open() as f:
        rows=list(csv.reader(f))[1:]
    expected=dict(db.execute('SELECT sha256,existing_webp FROM private_art'))
    assert len(rows)==len(expected)==len({r[0] for r in rows})
    for sha,key,size,action in rows:
        if expected[sha]:
            assert key==expected[sha]+'.webp' and int(size)==0
        else:
            assert digest(pack/key)==Path(key).stem and (pack/key).stat().st_size==int(size)
            assert action=='thumbnail' or Path(key).stem==sha
    assert {p.name for p in pack.iterdir()}=={'manifest.csv'} | {r[1] for r in rows if int(r[2])}

with (out/'handoff.csv').open() as f:
    report=list(csv.DictReader(f))
dates={'2026-01-01','2026-07-01'}
assert len(report)==2*scalar('SELECT count(*) FROM association')
assert {(r['host'],r['start']) for r in report}=={(a,s) for a, in db.execute('SELECT host FROM association') for s in dates}
for row in report:
    group=(row['host'],row['start'])
    n,dated=db.execute("""SELECT count(DISTINCT club_id),count(DISTINCT CASE WHEN dated THEN club_id END)
        FROM membership WHERE host=? AND start=? AND role NOT IN ('pool','playoff')""",group).fetchone()
    assert int(row['clubs'])==n==int(row['crest_links'])+int(row['crest_gaps']),group
    assert int(row['dated'])==dated and int(row['conflicts'])==0,group
    for field in ('feeders','grounds','cities','locations','capacities','coordinates','travel_areas',
                  'affiliation_records','licence_records','rating_records','other_strength','private_gap_leads'):
        assert 0<=int(row[field])<=n,(group,field)
    assert int(row['private_gap_leads'])<=int(row['crest_gaps'])
print('PASS pinned trees, stable IDs, prior placements, dated evidence, profiles, ratings, private hashes and',len(report),'association/start rows')
