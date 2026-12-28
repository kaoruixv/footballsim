"""Expose regional policies with their original scope and provenance."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def index(db):
    def read(name):
        return json.loads((ROOT / name).read_text())

    db.execute("""CREATE TABLE pathway(host TEXT, scope TEXT, locator TEXT, evidence TEXT,
        PRIMARY KEY(host,locator))""")

    def add(host, scope, locator, row):
        db.execute('INSERT INTO pathway VALUES(?,?,?,?)',
                   (host,scope,locator,json.dumps(row,ensure_ascii=False,sort_keys=True)))

    for name,key in [('west/west.json','policies'),('uefa-east/rules.json',''),
                     ('afc-west/regional.json','competitions'),('caf/caf.json','competitions')]:
        data=read(name)
        for host,row in (data[key] if key else data).items():
            add(host,'association',name+'#'+(key+'/' if key else '')+host,row)
    name='FootballSim-UEFA-Competition-Registry.json'
    for j,row in enumerate(read(name)['associationProfiles']):
        add(row['association'],'prior review',f'{name}#associationProfiles/{j}',row)
    name='afc-east/boundaries.json'
    for phase in ('phase1','phase2'):
        for host,row in read(name)[phase].items():
            add(host,phase,name+'#'+phase+'/'+host,row)
    name='conmebol/archive.json'
    for j,row in enumerate(read(name)['structure']):
        add(row['code'],'association',f'{name}#structure/{j}',row)
    name='global-clubs/ofc/context.json'
    for j,row in enumerate(read(name)['rules']):
        competition=row['competition_id']
        add(competition[:3].upper(),competition,f'{name}#rules/{j}',row)
    name='concacaf/association-index.json'
    systems=read('concacaf/competitions.json')
    for host,row in read(name)['associations'].items():
        closed=sorted(set(row['systems']) & set(systems['closed_or_disconnected']))
        code={'BES':'BON','MAF':'SMA'}.get(host,host)
        assert db.execute('SELECT 1 FROM association WHERE host=?',(code,)).fetchone()
        add(code,'competition scope',name+'#associations/'+host,
            dict(systems=row['systems'],scope=row['scope'],closed_or_disconnected=closed,
                 policy='concacaf/competitions.json'))
    # Explicit holds prevent gaps in the rule index from being interpreted as open movement.
    for host,region in db.execute("""SELECT host,region FROM association JOIN audit USING(host)
            WHERE jan+jul>0 AND host NOT IN (SELECT host FROM pathway) ORDER BY host""").fetchall():
        guide={'OFC':'global-clubs/ofc/README.md','AFC West':'afc-west/README.md'}[region]
        add(host,'unconfirmed',guide,dict(hold='Edition-specific eligibility and movement unverified'))
    db.execute("""CREATE VIEW boundary_review AS
        SELECT host,competition,tier,role,start,count(DISTINCT club_id) clubs,
            count(DISTINCT CASE WHEN dated THEN club_id END) dated,
            group_concat(DISTINCT CASE WHEN subgroup!='' THEN subgroup END) groups_seen
        FROM (SELECT * FROM membership ORDER BY host,start,competition,subgroup,club_id)
        WHERE role NOT IN ('pool','playoff')
        GROUP BY host,start,competition,tier,role""")
