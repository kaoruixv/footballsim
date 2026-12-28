"""Independent placement proofs. Keep raw lists and the source time available for audit."""
import csv
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def register(db):
    db.executescript("""
        CREATE TABLE placement_proof(ref TEXT REFERENCES observation, start TEXT, known_by TEXT,
            basis TEXT, locator TEXT, url TEXT, PRIMARY KEY(ref,start),
            FOREIGN KEY(start,ref) REFERENCES snapshot ON DELETE CASCADE);
        CREATE TABLE squad_assignment(ref TEXT PRIMARY KEY REFERENCES observation,
            team TEXT REFERENCES club, senior TEXT REFERENCES club, team_role TEXT,
            eligibility TEXT, sources TEXT, reason TEXT);
    """)


def recover(db,rows):
    # A source key can denote a division slot rather than the same squad next season.
    decisions={}
    for row in rows:
        for m in row['placements']:
            key=m['start'],m['competition'],m['raw_id']
            assert key not in decisions
            decisions[key]=row,m['team']
    claims=db.execute("""SELECT ref,edition,competition,raw_id FROM observation
                         WHERE host='DEN' AND status='review-collision' ORDER BY ref""").fetchall()
    assert len(claims)==len(decisions)==15
    for ref,start,code,i in claims:
        row,team=decisions.pop((start,code,i))
        parent=row['senior']
        assert team in (parent,row['regional'])
        assert row['sources'] and row['note']
        db.execute('INSERT INTO squad_assignment VALUES(?,?,?,?,?,?,?)',
                   (ref,team,parent,'senior' if team==parent else 'reserve',
                    'review before movement',json.dumps(row['sources']),row['note']))
        db.execute("UPDATE observation SET status='squad-reviewed' WHERE ref=?",(ref,))
        db.execute('INSERT INTO snapshot VALUES(?,?)',(start,ref))
    assert not decisions


def corroborate(db):
    # Extract a dated appearance only for the actual participants of a completed game.
    registered={(s,c,i):ref for s,c,i,ref in db.execute("""
        SELECT start,competition,raw_id,ref FROM evidence_rows
        WHERE ref LIKE 'west:%' OR ref LIKE 'uefa-east:%'""")}
    first={}

    def result(start,code,game,link,locator):
        day=game['date']
        if date.fromisoformat(day)>=date.fromisoformat(start):
            return
        assert game['home']!=game['away'] and link.startswith('https://')
        for i in (game['home'],game['away']):
            ref=registered.get((start,code,i))
            if ref:
                record=(day,locator,link)
                if (start,ref) not in first or record<first[start,ref]:
                    first[start,ref]=record

    for p in sorted((ROOT/'club-data/c0-18').glob('*/core/*.json')):
        d=json.loads(p.read_text())
        if d.get('membershipEvidence')!='pre_start_results':
            continue
        assert p.parents[1].name==d['start']
        for j,r in enumerate(d['results']):
            if r.get('counts') and r.get('date') and all(type(r.get(k)) is int and r[k]>=0 for k in ('hg','ag')):
                result(d['start'],p.stem,r,d['source'],str(p.relative_to(ROOT))+'#results/'+str(j))
    with (Path(__file__).parent/'denmark-results.csv').open() as f:
        for row in csv.DictReader(f):
            assert '2025-07-01'<=row['date']<'2026-01-01'
            code=row['competition']
            for key in ('home','away'):
                assert ('2026-01-01',code,row[key]) in registered
            result('2026-01-01',code,row,row['url'],'DBU fixture '+row['fixture'])
    for (start,ref),(day,loc,url) in sorted(first.items()):
        db.execute('INSERT INTO placement_proof VALUES(?,?,?,?,?,?)',
                   (ref,start,day,'completed match',loc,url))
