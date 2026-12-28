"""Independent placement proofs. Keep raw lists and the source time available for audit."""
import csv
import json
import unicodedata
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
    registered.update({(s,c,i):ref for s,c,i,ref in db.execute(
        "SELECT start,competition,raw_id,ref FROM evidence_rows WHERE host='BRA' AND tier IN ('3','4')")})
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
        assert p.parents[1].name==d['start'] and d['source']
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


    def placement(start,code,i,day,locator,url):
        ref=registered[start,code,i]
        assert date.fromisoformat(day)<date.fromisoformat(start)
        db.execute('INSERT INTO placement_proof VALUES(?,?,?,?,?,?)',
                   (ref,start,day,'reported field',locator,url))

    directory=Path(__file__).parent
    for code,group in json.loads((directory/'greek-placements.json').read_text()).items():
        for i,name in group['clubs'].items():
            assert db.execute('SELECT name FROM club WHERE id=?',(i,)).fetchone()==(name,)
            placement('2026-01-01',code,i,group['day'],group['note'],group['url'])

    brazil(db,placement,directory)

    # Step 5 is the tier-nine feeder. Ignore proposals that moved to another field.
    fa=json.loads((directory/'fa-sources.json').read_text())
    west=json.loads((ROOT/'research/west/west.json').read_text())
    labels={(r['group'],r['id']):r['label'] for r in west['memberships']}
    january=json.loads((directory/'english-feeders.json').read_text())
    occupied=set()
    with (directory/'english-feeders.csv').open() as stream:
        for row in csv.DictReader(stream):
            code=row['competition']
            key=row['source']
            i=row['raw_id']
            assert (code,key) in {('ENG.9.ccln','CC'),('ENG.9.ccls','CC'),('ENG.9.ccls','BFC'),('ENG.9.nwcp','NW')}
            assert (code,key,row['slot']) not in occupied and 'TBC' not in row['listing']
            occupied.add((code,key,row['slot']))
            if code=='ENG.9.ccls' and key=='CC':
                assert 1<=int(row['slot'])<=17
            source=january['sources'][key]
            listed=january['labels'].get(row['listing'],row['listing'])
            assert english_key(listed)==english_key(row['label'])
            assert labels['2026-01-01/'+code,i]==row['label']
            loc=f"{source['position']}, {code}, entry {row['slot']}, {row['listing']}"
            placement('2026-01-01',code,i,source['date'],loc,source['url'])
    with (directory/'fa-allocations.csv').open() as stream:
        for row in csv.DictReader(stream):
            code=row['competition']
            i=row['raw_id']
            tier=int(code.split('.')[1])
            assert (code,row['page'],row['row']) not in occupied
            occupied.add((code,row['page'],row['row']))
            assert code.startswith('ENG.') and 5<=tier<=9
            assert english_key(row['label'])==english_key(row['listing'])
            assert labels['2026-07-01/'+code,i]==row['label']
            loc=f"Step {tier-4}, page {row['page']}, row {row['row']}, {row['listing']}. Published via {fa['release']}"
            placement('2026-07-01',code,i,fa['published'],loc,fa['steps5_6' if tier==9 else 'steps1_4'])


def english_key(label):
    return ''.join(c for c in unicodedata.normalize('NFD',label).casefold() if c.isalnum()).removesuffix('fc')


def brazil(db,placement,directory):
    sections=json.loads((directory/'cbf-fields.json').read_text())
    for key,data in sections.items():
        code='conmebol_bra3' if key=='serie_c' else 'conmebol_bra4'
        step=code[-1]
        field=list(db.execute("""SELECT raw_id,name,subgroup FROM evidence_rows
              JOIN club ON id=club_id WHERE start='2026-07-01'
              AND competition=? AND role='feeder' AND edition='2026'""",(code,)))
        entries=data.get('draw')
        if entries is None:
            assert len(data['fixtures'])==10
            entries=[('',team) for game in data['fixtures'] for team in game]
        applied=set()
        for group,label in entries:
            listed=data['aliases'].get(label,label)
            # Association suffixes in the pinned archive distinguish state namesakes.
            matches=[]
            for i,n,g in field:
                name,state=n.rsplit(' (',1)
                state=state.rstrip(')')
                if g==group and listed in (name,name+'-'+state):
                    matches.append(i)
            assert len(matches)==1,(code,label,group,matches)
            i=matches.pop()
            assert i not in applied
            applied.add(i)
            placement('2026-07-01',code,i,data['published'],(group or 'Round 1')+' / '+label,data['url'])
        assert len(field)==len(applied)==(20 if step=='3' else 96)
