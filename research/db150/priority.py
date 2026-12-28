"""Offline I2/I3 reconciliation. No ratings, licences or automatic movements."""
import csv
import hashlib
import json
from datetime import date
from pathlib import Path

OUT = Path(__file__).parent
pins = json.loads((OUT/'domestic-fields.json').read_text())


def corroborate(db):
    db.executescript("""
        CREATE TABLE domestic_target(start TEXT, code TEXT, competition TEXT,
          club_id TEXT REFERENCES club, ref TEXT, sources TEXT, PRIMARY KEY(start,code,club_id),
          FOREIGN KEY(start,ref) REFERENCES snapshot);
        CREATE TABLE promotion_hold(ref TEXT PRIMARY KEY REFERENCES observation, reason TEXT, source TEXT);
    """)
    rows = {(s,ref):(i,c,e,g,raw,source) for s,ref,i,c,e,g,raw,source in db.execute(
        'SELECT start,ref,club_id,competition,edition,subgroup,raw_id,provenance FROM evidence_rows')}
    refs = {}
    for (s,ref),(i,c,e,g,raw,source) in rows.items():
        refs.setdefault((s,c,e,g,i),[]).append(ref)

    def proof(s,ref,day,basis,locator,url):
        assert date.fromisoformat(day)<date.fromisoformat(s) and url.startswith('https://'),url
        db.execute("""INSERT INTO placement_proof VALUES(?,?,?,?,?,?)
            ON CONFLICT(ref,start) DO NOTHING""",(ref,s,day,basis,locator,url))

    for f in pins['fields']:
        s,c = f['start'],f['competition']
        for i in f['ids']:
            ref, = refs[s,c,f['edition'],f['group'],i]
            db.execute('INSERT INTO domestic_target VALUES(?,?,?,?,?,?)',
                       (s,f['code'],c,i,ref,json.dumps(f['sources'])))
            if f['known']:
                proof(s,ref,f['known'],'I3 reviewed field',pins['i3']+'/'+f['code'],f['sources'][0])
    # Separate membership evidence from the older runtime/artwork projection.
    draws=json.loads((OUT/'uefa-draws.json').read_text())
    s=draws['start']
    for code,field in draws['groups'].items():
        edition='2026/27' if code=='MDA.3' else s
        observed=sorted(i for start,c,e,g,i in refs if start==s and c==code)
        assert observed==field['ids'],code
        for i in observed:
            ref, = refs[s,code,edition,'',i]
            proof(s,ref,field['known'],'I3 UEFA opening review',draws['revision']+'/'+code,field['sources'][0])

    with (OUT/'placement-links.csv').open() as stream:
        for r in csv.DictReader(stream):
            s,ref = r['start'],r['ref']
            i,c,e,g,raw,source = rows[s,ref]
            assert (i,c)==(r['club_id'],r['competition'])
            assert json.loads(source)==r['url'] or (r['basis']=='NFF' and c.startswith('NOR.4.'))
            proof(s,ref,r['known_by'],'I2 '+r['basis'],pins['i2']+'/'+r['previous_ref'],r['url'])
    for (s,ref),(i,c,e,g,raw,source) in rows.items():
        if c.startswith('ROU.3.') and s==e=='2026-01-01' and json.loads(source)=='R3-ADMISSIONS.md':
            proof(s,ref,'2025-12-31','FRF opening draw bound','R3-ADMISSIONS.md / Romania',
                  'https://www.frf.ro/competitii/a-fost-tras-la-sorti-programul-ligii-3-sezon-2025-2026/')
        if c=='jam2' and e=='2026' and 'jamaicaobserver.com/2026/02/07/' in source and s=='2026-07-01':
            proof(s,ref,'2026-02-07','JFF field',ref,json.loads(source))
    with (OUT.parent/'uefa-east/members.jsonl').open() as stream:
        for n,line in enumerate(stream):
            r = json.loads(line)
            if r['promotion'] is not False:
                continue
            ref = 'uefa-east:'+str(n)
            assert db.execute('SELECT raw_id,competition FROM observation WHERE ref=?',(ref,)).fetchone()==(r['id'],r['code'])
            db.execute('INSERT INTO promotion_hold VALUES(?,?,?)',
                       (ref,r['eligibility'],r.get('exclusionSource') or 'uefa-east/members.jsonl:'+str(n+1)))


def reports(db):
    db.executescript("""
        CREATE TABLE staged_target(start TEXT,host TEXT,tier TEXT,role TEXT,competition TEXT,
          subgroup TEXT,raw_id TEXT,PRIMARY KEY(start,raw_id));
        CREATE VIEW staged_status AS
          SELECT t.*,i.club_id,m.role current_role,m.subgroup current_group,CASE WHEN i.club_id IS NULL THEN 'identity review'
            WHEN m.club_id IS NULL THEN 'field review' WHEN m.dated THEN 'dated'
            ELSE 'undated' END placement
          FROM staged_target t LEFT JOIN identity i ON i.raw_id=t.raw_id
          LEFT JOIN uncontested m ON m.start=t.start AND m.club_id=i.club_id AND m.host=t.host
          AND m.competition=t.competition AND coalesce(m.tier,'')=t.tier
          AND (coalesce(m.subgroup,'')=t.subgroup OR (t.competition='jam2' AND t.subgroup='' AND m.subgroup IN ('A','B')))
          AND (m.role=t.role OR (t.competition='conmebol_bra4' AND t.role='league' AND m.role='feeder'));
        CREATE VIEW feeder_review AS
          SELECT m.*,CASE WHEN h.ref IS NOT NULL OR d.disposition='reserve-no-promotion' THEN 'blocked'
            WHEN f.club_id IS NOT NULL OR a.team_role='reserve' THEN 'reserve review'
            WHEN m.dated=0 THEN 'date review' ELSE 'licence and pathway review' END decision,
            h.reason,h.source,e.ref
          FROM evidence_rows e CROSS JOIN membership m USING(start,club_id,competition,edition,subgroup)
          LEFT JOIN promotion_hold h USING(ref) LEFT JOIN squad_assignment a USING(ref)
          LEFT JOIN identity_resolution d ON d.raw_id=e.raw_id
          LEFT JOIN (SELECT DISTINCT club_id FROM crest_family) f ON f.club_id=m.club_id WHERE m.role='feeder';
    """)
    with (OUT/'staged.csv').open() as stream:
        for s,h,t,r,c,g,ids in list(csv.reader(stream))[1:]:
            db.executemany('INSERT INTO staged_target VALUES(?,?,?,?,?,?,?)',
                           [(s,h,t,r,c,g,i) for i in ids.split()])
    artwork(db)
    export(db,'staged-status',"""SELECT start,host,tier,current_role role,competition,current_group subgroup,placement,count(*) clubs
        FROM staged_status GROUP BY 1,2,3,4,5,6,7 ORDER BY 1,2,3,4,5,6,7""")


def export(db,name,sql):
    cursor=db.execute(sql)
    with (OUT/(name+'.csv')).open('w',newline='') as stream:
        w=csv.writer(stream,lineterminator='\n')
        w.writerow([c[0] for c in cursor.description])
        w.writerows(cursor)


def artwork(db):
    db.executescript("""
        CREATE TABLE priority_art(entity TEXT PRIMARY KEY,sha256 TEXT UNIQUE,path TEXT,
          url TEXT,page TEXT,rights TEXT,note TEXT);
        CREATE VIEW playable_art AS
          WITH leads AS (SELECT club_id,count(DISTINCT sha256) n,min(path) candidate
            FROM private_candidates WHERE kind='club' AND club_id IS NOT NULL GROUP BY club_id)
          SELECT t.start,t.code,t.competition,t.club_id,c.name,
            coalesce(l.path,b.path) competition_path,ap.path competition_preview,
            a.path crest,a.review,coalesce(p.path,CASE WHEN n=1 THEN candidate END) private_preview,
            CASE WHEN a.review!='' THEN 'assignment review' WHEN a.path IS NOT NULL THEN 'mapped'
              WHEN n>1 THEN 'multiple candidates' WHEN p.path IS NOT NULL OR n=1 THEN 'private review'
              ELSE 'missing' END status
          FROM domestic_target t JOIN club c ON c.id=t.club_id JOIN crest a USING(club_id)
          LEFT JOIN competition_logo l ON l.code=t.competition LEFT JOIN competition_logo b ON b.code=t.code
          LEFT JOIN priority_art ap ON ap.entity=t.competition LEFT JOIN priority_art p ON p.entity=t.club_id
          LEFT JOIN leads USING(club_id);
    """)
    for entity,r in json.loads((OUT/'priority-art.json').read_text()).items():
        path=Path('logos/priority',entity+'.png')
        data=(OUT/path).read_bytes()
        assert data.startswith(b'\x89PNG') and hashlib.sha256(data).hexdigest()==r['sha256']
        assert r['rights'] and r['url'].startswith('https://') and r['page'].startswith('https://')
        if entity=='chn_one':
            assert db.execute("SELECT path FROM competition_logo WHERE code='chn_one'").fetchone()==(None,)
        else:
            assert db.execute("""SELECT c.name FROM domestic_target t JOIN club c ON c.id=t.club_id
                JOIN crest a USING(club_id) WHERE t.club_id=? AND a.path IS NULL""",(entity,)).fetchone()==(r['name'],)
        db.execute('INSERT INTO priority_art VALUES(?,?,?,?,?,?,?)',
                   (entity,r['sha256'],str(path),r['url'],r['page'],r['rights'],r.get('note','')))
    export(db,'playable-art','SELECT * FROM playable_art ORDER BY start,code,club_id')
