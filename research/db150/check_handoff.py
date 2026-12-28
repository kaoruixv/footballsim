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
# Cover the two allocations and the later league table independently by source.
january=json.loads((out/'english-feeders.json').read_text())
for key,expected in [('NW',24),('CC',37),('BFC',3)]:
    source=january['sources'][key]
    assert scalar("""SELECT count(DISTINCT e.club_id) FROM placement_proof p
        JOIN evidence_rows e USING(ref,start)
        WHERE e.host='ENG' AND e.tier='9' AND p.start='2026-01-01'
          AND p.url=? AND p.known_by=? AND instr(p.locator,e.competition)>0
          AND instr(p.locator,'TBC')=0""",source['url'],source['date'])==expected,key
assert scalar("""SELECT count(DISTINCT club_id) FROM dated_membership
    WHERE host='ENG' AND competition IN ('ENG.9.ccln','ENG.9.ccls','ENG.9.nwcp')
    AND start='2026-01-01'""")==64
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
# Only the two December-published senior fields may have January Brazil proofs.
# The July C/D feeder documents must never be backdated.
assert db.execute("""SELECT e.competition,e.tier,e.role,p.known_by,p.basis,count(*)
    FROM placement_proof p JOIN evidence_rows e USING(ref,start)
    WHERE e.host='BRA' AND p.start='2026-01-01'
    GROUP BY 1,2,3,4,5 ORDER BY 2""").fetchall()==[
        ('bra_seriea','1','league','2025-12-29','I3 reviewed field',20),
        ('conmebol_bra2','2','league','2025-12-29','I3 reviewed field',20)]
assert not scalar("""SELECT count(*) FROM dated_membership WHERE start='2026-01-01'
    AND host='BRA' AND tier IN ('3','4') AND role='feeder'""")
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

# Compare complete July ID sets and source chronology with the frozen I3 review.
draws=json.loads((out/'uefa-draws.json').read_text())
start=draws['start']
review=json.loads(git('show',draws['revision']+':src/engine/club/domesticExpansion.json'))[start]
assert start=='2026-07-01' and len(draws['groups'])==15
assert sum(len(f['ids']) for f in draws['groups'].values())==234
assert {c for c in draws['groups'] if c.startswith('CZE.4.')}=={'CZE.4.'+g for g in 'abcdef'}
assert {c:len(f['ids']) for c,f in draws['groups'].items() if c.startswith('SVK.3.')}=={
    'SVK.3.zapad':16,'SVK.3.stred':14,'SVK.3.vychod':14}
for code,field in draws['groups'].items():
    original=review[code]
    assert (original['knownBy'],original['sources'])==(field['known'],field['sources'])
    ids=sorted(c['id'] for c in original['clubs'])
    assert ids==field['ids']==[r[0] for r in db.execute('''SELECT club_id FROM dated_membership
        WHERE start=? AND competition=? ORDER BY club_id''',(start,code))]
    assert all(c['association']==db.execute('SELECT association FROM club WHERE id=?',(c['id'],)).fetchone()[0]
               for c in original['clubs'])
assert '5d81be83dd034791ba9d' in draws['groups']['MDA.3']['ids']

ledger=git('show',draws['revision']+':research/domestic150/uefa-feeder-evidence.csv').decode().splitlines()
rows=list(csv.DictReader(ledger))
placements=[(r['competition'],r['stable_id']) for r in rows if r['scope']=='membership']
assert sorted(placements)==sorted((code,i) for code,f in draws['groups'].items() for i in f['ids'])
licences=[r for r in rows if r['scope']=='licence']
assert len(licences)==len(draws['licences'])==24
for r in licences:
    ident=r['stable_id']
    decision=draws['licences'][ident]
    assert r['start']==start and all(r[k]==v for k,v in decision.items())
    assert r['name']==db.execute('SELECT name FROM club WHERE id=?',(ident,)).fetchone()[0]
    record,=db.execute('''SELECT detail FROM club_evidence WHERE club_id=? AND category='licence'
        AND edition='2026/27' AND source=? AND locator=?''',(ident,r['source'],'db150/uefa-draws.json#licences/'+ident))
    assert json.loads(record[0])==decision
assert {(start,r['competition'],r['stable_id']) for r in licences}==set(
    db.execute('SELECT start,competition,club_id FROM uefa_licence_review'))
assert scalar('SELECT count(*) FROM uefa_licence_review')==24

# Check the I2 and I3 projections against their original, independently pinned inputs.
pins=json.loads((out/'domestic-fields.json').read_text())
i3=json.loads(git('show',pins['i3']+':src/engine/club/domesticExpansion.json'))
targets=set()
for f in pins['fields']:
    s,c=f['start'],f['code']
    original=i3[s][c]
    assert (original['sourceCompetition'],original.get('knownBy'),original['sources'])==(f['competition'],f['known'],f['sources'])
    assert sorted(x['id'] for x in original['clubs'])==f['ids']
    targets.update((s,c,f['competition'],i) for i in f['ids'])
assert len(pins['fields'])==sum(map(len,i3.values()))==49
assert targets==set(db.execute("""SELECT start,code,competition,club_id FROM domestic_target
    JOIN dated_membership USING(start,competition,club_id)"""))
assert len(targets)==scalar('SELECT count(*) FROM playable_art')==771
assert not scalar('SELECT count(*) FROM playable_art WHERE competition_path IS NULL AND competition_preview IS NULL')
assert not scalar('SELECT count(*) FROM priority_art JOIN artwork USING(sha256)')
for path,sha in db.execute('SELECT path,sha256 FROM priority_art'):
    assert digest(out/path)==sha

def elo(name):
    return git('show',pins['i2']+':research/elo150/'+name).decode().splitlines()

staged={(r['start'],r['host'],r['tier'],r['role'],r['competition'],r['group'],r['id'])
        for r in csv.DictReader(elo('openings.csv')) if r['method']=='staged'}
assert staged==set(db.execute('SELECT * FROM staged_target'))
assert len(staged)==scalar('SELECT count(*) FROM staged_status')==17239
assert not scalar("SELECT count(*) FROM staged_status WHERE placement NOT IN ('dated','undated')")
matches=dict(list(csv.reader(elo('first-round.csv')))[1:])
entrants=set(elo('entrants.txt'))
def observations(conn):
    return {r[0]:r[1:] for r in conn.execute('SELECT ref,raw_id,competition,edition,subgroup,provenance FROM observation')}
current=observations(db)
with tempfile.TemporaryDirectory() as tmp:
    for sha in (baseline,'a3046a4c'):
        path=Path(tmp)/(sha+'.sqlite')
        path.write_bytes(git('show',sha+':research/db150/FootballSim-1.5.0.sqlite'))
        old=sqlite3.connect(path)
        if sha==baseline:
            prior=observations(old)
        else:
            for query in ("SELECT * FROM membership WHERE host='DEN'","SELECT * FROM squad_assignment","SELECT * FROM identity"):
                assert set(db.execute(query))==set(old.execute(query))
        old.close()
with (out/'placement-links.csv').open() as stream:
    for r in csv.DictReader(stream):
        previous=r['previous_ref']
        assert prior[previous]==current[r['ref']]
        if r['basis']=='first match':
            assert matches[previous]==r['known_by']
        elif r['basis']=='entrant bound':
            assert previous in entrants and r['known_by']=='2025-12-31'
greek=set()
for pair in json.loads((out/'identity-decisions.json').read_text())['distinct']:
    unions=set()
    for i in pair['ids']:
        for code, in db.execute("""SELECT competition FROM dated_membership
          WHERE club_id=? AND host='GRE' AND start='2026-01-01' AND role='feeder'""",(i,)):
            unions.add(code.split('.')[2].split('%')[0])
            greek.add(i)
    assert not unions or len(unions)==2
assert len(greek)==8
assert scalar('SELECT count(*) FROM promotion_hold')==39
assert not scalar("""SELECT count(*) FROM feeder_review JOIN promotion_hold USING(ref) WHERE decision!='blocked'""")
# Check stream-level audit against a separate per-placement grouping.
with (out/'feeder-audit.csv').open() as f:
    fields=list(csv.DictReader(f))
groups={(r['host'],r['tier'],r['competition'],r['subgroup'],r['start']):r for r in fields}
assert len(fields)==len(groups)
counts={}
for host,tier,code,group,start,n,k in db.execute("""SELECT host,coalesce(tier,''),competition,subgroup,
        start,count(*),sum(eligible) FROM (
        SELECT host,tier,competition,subgroup,start,club_id,max(dated) eligible
        FROM membership WHERE role='feeder' GROUP BY 1,2,3,4,5,6) GROUP BY 1,2,3,4,5"""):
    counts[host,tier,code,group,start]=(n,k)
assert set(groups)=={(*k[:4],date) for k in counts for date in dates}
for key,r in groups.items():
    linked,known=counts.get(key,(0,0))
    assert (int(r['linked']),int(r['dated']),int(r['undated']))==(linked,known,linked-known)
    if r['reported_places']:
        assert int(r['reported_places'])==linked+int(r['unlinked_places'])
        assert r['source'].startswith('https://')
assert scalar('SELECT count(*) FROM feeder_review')==scalar("SELECT count(*) FROM evidence_rows WHERE role='feeder'")
print('PASS Danish continuity, Greek pairs, I2 sources and staged fields, I3 placements, previews and promotion holds')
