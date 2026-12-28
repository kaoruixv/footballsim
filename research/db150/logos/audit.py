"""Import the offline artwork catalogue. No network or runtime dependencies."""
from collections import defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re

D = Path(__file__).resolve().parent
R = D.parents[1]
ROOT = R.parent
BASE = ROOT/'club-data/c0-18'
PUBLIC = ROOT/'public/competition-logos'


def read(path):
    return json.loads(path.read_text())


def regional(db, ids, names):
    parents = defaultdict(set)
    leads = set()

    def parent(child, owner, source):
        if child in ids and owner in ids:
            parents[ids[child]].add((ids[owner], source))

    def lead(child, url, source):
        if child in ids and url and url.startswith('https://'):
            leads.add((ids[child], url, source))

    for k, x in read(ROOT/'src/engine/club/reserveIdentities.json').items():
        parent(k, x.get('parent'), 'registry')
    for k, x in read(R/'west/west.json')['clubs'].items():
        f = x.get('family', {})
        if f.get('status') in ('registry', 'matched'):
            for owner in [f.get('parent'), *f.get('parentByDate', {}).values()]:
                parent(k, owner, 'west')
        lead(k, x.get('crestSource', {}).get('url'), 'west')
    for child, by_date in read(D/'east-parents.json').items():
        for owner in by_date.values():
            parent(child, owner, 'uefa-east/logos')
    for line in (R/'uefa-east/members.jsonl').read_text().splitlines():
        x = json.loads(line)
        parent(x['id'], (x.get('family') or {}).get('parent'), 'uefa-east')
    for k, row in read(R/'uefa-east/crest-sources.json').items():
        lead(k, row[0], 'uefa-east')
    for k, url in read(R/'caf/caf.json')['crest_discovery_pages'].items():
        lead(k, url, 'caf')
    for region in ['afc-west/regional', 'conmebol/archive']:
        d = read(R/(region+'.json'))
        for x in d['clubs']:
            k = x['club_id']
            parent(k, x.get('parent_id'), region)
            for ref in x.get('crest_leads', []):
                lead(k, d['sources'][ref]['url'], region)
            if x.get('crest_directory'):
                lead(k, d['sources'][x['crest_directory']], region)
    d = read(R/'afc-east/evidence.json')
    for x in read(R/'afc-east/region.json')['clubs']:
        ref = d['crest_directory_leads'].get(x['association_code'])
        if ref:
            lead(x['club_id'], d['references'][ref], 'afc-east')
    d = read(R/'global-clubs/ofc/context.json')
    sources = read(R/'global-clubs/ofc/evidence.json')['sources']
    for x in d['reserves']:
        parent(x['club_id'], x['parent_id'], 'ofc')
    for x in d['crests']:
        lead(x['club_id'], sources[x['source_id'][4:]][0], 'ofc')
    dirs = read(R/'concacaf/competitions.json')['crest_directories']
    sources = read(R/'concacaf/sources.json')
    seniors = {name:k for k, (a,name) in names.items() if a=='USA'}
    for line in (R/'concacaf/memberships.jsonl').read_text().splitlines():
        comp, _, _, k, label, _, status, _, affiliate = json.loads(line)
        if comp in dirs:
            lead(k, sources[str(dirs[comp])], 'concacaf')
        if comp=='mlsnp' and status=='affiliate' and affiliate:
            base = re.sub(r' (II|2)$', '', label)
            if base != label and affiliate in (base, base+' FC'):
                parent(k, seniors.get(base), 'concacaf')
    db.executemany('INSERT INTO crest_lead VALUES(?,?,?)', sorted(leads))
    db.executemany('INSERT INTO crest_family VALUES(?,?,?)',
                   sorted((k,v,source) for k, entries in parents.items() for v,source in entries))
    return parents


def audit(db):
    db.executescript("""
    CREATE TABLE artwork(path TEXT PRIMARY KEY,sha256 TEXT,bytes INTEGER,pixels TEXT,
        webp TEXT,webp_bytes INTEGER,url TEXT,rights TEXT,source TEXT,label TEXT);
    CREATE TABLE crest_decision(club_id TEXT PRIMARY KEY REFERENCES club,reason TEXT,
        selected_sha256 TEXT,decision TEXT);
    CREATE TABLE crest_family(club_id TEXT REFERENCES club,parent TEXT REFERENCES club,source TEXT);
    CREATE TABLE crest_lead(club_id TEXT REFERENCES club,url TEXT,source TEXT);
    CREATE TABLE crest(club_id TEXT PRIMARY KEY REFERENCES club,path TEXT REFERENCES artwork,
        method TEXT,owner TEXT REFERENCES club,review TEXT);
    CREATE TABLE competition_logo(code TEXT PRIMARY KEY,path TEXT REFERENCES artwork,kind TEXT);
    """)
    ids = dict(db.execute('SELECT * FROM identity'))
    names = {k:(a,n) for k,a,n in db.execute('SELECT * FROM club')}
    parents = regional(db, ids, names)
    assets = read(D/'assets.json')
    additions = read(D/'additions.json')
    records = read(D/'baseline.json')
    manifest = read(ROOT/'src/data/competitionLogos.json')
    notices = (ROOT/'public/THIRD-PARTY-NOTICES.txt').read_text().split(
        'Sources by file in competition-logos/\n')[1].split('\n\n')[0]
    sources = dict(line.split('  ',1) for line in notices.splitlines())
    assert set(sources)==set(manifest.values())=={x.name for x in PUBLIC.iterdir()}
    assert set(assets)=={str(p.relative_to(ROOT)) for folder in (BASE/'crests', PUBLIC, D/'new')
                         for p in folder.iterdir() if not p.name.startswith('.')}
    assert additions.keys() <= assets.keys()
    direct = defaultdict(list)
    sharing = defaultdict(set)
    flags = defaultdict(set)
    for path, row in assets.items():
        p = ROOT/path
        assert row[0]==hashlib.sha256(p.read_bytes()).hexdigest() and row[1]==p.stat().st_size, path
        assert row[2] and row[3] and row[4]>0, path
        if path in additions:
            x = additions[path]
            assert row[0]==x['file_sha256']
            info = [x['url'],x.get('rights','no documented redistribution grant'),x['page'],x['name']]
            if p.parent==PUBLIC:
                assert sources[p.name]==x['url']
                assert sorted(x['name'].split())==sorted(k for k,v in manifest.items() if v==p.name)
            else:
                assert x['id']==p.stem and names[p.stem][1]==x['name']
        elif p.parent==PUBLIC:
            info = [sources[p.name],'owner identification use, third-party rights unverified','1.4.2',p.name]
        else:
            sha,*info = records[p.stem]
            assert sha==row[0]
        if p.parent!=PUBLIC:
            k = ids[p.stem]
            direct[k].append(path)
            sharing[row[3]].add(k)
        db.execute('INSERT INTO artwork VALUES(?,?,?,?,?,?,?,?,?,?)',(path,*row,*info))

    for row in read(D/'identity-review.json'):
        for field in ['linkedClub','requestedClub']:
            if row[field] in ids:
                flags[ids[row[field]]].add('identity')
    for candidates, in db.execute('SELECT candidates FROM review'):
        for k in candidates.split('|'):
            if k in ids:
                flags[ids[k]].add('alias')
    for date in ('2026-01-01','2026-07-01'):
        for p in [BASE/date/'reserve.json', *sorted((BASE/date/'core').glob('*.json'))]:
            clubs = read(p)['clubs']
            for x in clubs.values() if isinstance(clubs,dict) else clubs:
                profile = x.get('profile') or {}
                raw = x['id']
                if profile.get('identityReview'):
                    flags[ids[raw]].add('profile')
                if profile.get('crest'):
                    assert 'club-data/c0-18/crests/'+raw+'.'+profile['crest'] in assets, raw
    owners = {}
    for k, refs in parents.items():
        candidates = {v for v,_ in refs}
        v = min(candidates)
        if len(candidates)!=1 or k==v or names[k][0]!=names[v][0]:
            flags[k].add('parent')
        else:
            owners[k]=v
    for group in sharing.values():
        if len({owners.get(k,k) for k in group})>1:
            for k in group:
                flags[k].add('shared')
    for k, paths in direct.items():
        if len({assets[p][3] for p in paths})>1:
            flags[k].add('conflicting-art')
        paths.sort(key=lambda p:(Path(p).stem!=k,p))
    # Decisions approve only the exact assignment reviewed. They never clear
    # identity holds for parent reuse, player data or membership consolidation.
    decisions = read(D/'decisions.json')
    approved = set()
    # Four former alias flags were removed by explicit regional B-team evidence.
    # The old badge review is still tied to exactly the reviewed senior artwork.
    confirmed = read(D.parent/'identity-decisions.json')['reserves']
    resolved_parents = {r['parent'] for r in confirmed.values()} | {
        r['parent'] for r in read(D.parent/'identity-decisions.json')['distinct']
        if r.get('parent') and r['parent'] in decisions and decisions[r['parent']]['reason']=='alias'}
    for k,x in decisions.items():
        if not direct.get(k):
            continue
        path = direct[k][0]
        review = ','.join(sorted(flags[k]))
        sha, _, _, digest, _ = assets[path]
        candidates = sorted(assets[p][0] for p in direct[k])
        peers = sorted(sharing[digest]) if 'shared' in flags[k] else []
        resolved_alias = not review and x['reason']=='alias' and k in resolved_parents
        if ((review==x['reason'] or resolved_alias) and sha==x['selected'] and candidates==x['candidates']
                and peers==x['shared'] and names[k]==(x['association'],x['name'])
                and db.execute('SELECT label FROM artwork WHERE path=?',(path,)).fetchone()==(x['label'],)):
            db.execute('INSERT INTO crest_decision VALUES(?,?,?,?)',(k,'resolved-alias' if resolved_alias else review,sha,x['decision']))
            approved.add(k)
            if review=='conflicting-art':
                flags[k].remove(review)
    for k in sorted(names):
        v = owners.get(k)
        path = owner = None
        method = 'missing'
        if direct[k]:
            path = direct[k][0]
            owner = k
            method = 'direct' if Path(path).stem==k else 'alias'
        elif v and direct[v] and not flags[k] and not flags[v] and (v not in resolved_parents or confirmed.get(k,{}).get('parent')==v):
            path,owner,method = direct[v][0],v,'parent'
        elif v and direct[v]:
            flags[k].add('parent-review')
        review = '' if k in approved else ','.join(sorted(flags[k]))
        db.execute('INSERT INTO crest VALUES(?,?,?,?,?)',(k,path,method,owner,review))
    competitions(db, manifest, additions)
    reports(db)


def competitions(db, manifest, additions):
    scope = set(db.execute("""SELECT DISTINCT host,coalesce(tier,''),role,competition
        FROM membership WHERE role!='pool'"""))
    registered = {x[-1] for x in scope}
    with (R/'R3-COMPETITION-AUDIT.csv').open() as f:
        for row in csv.DictReader(f):
            code = row['competition']
            if code not in registered and row['anchor_or_status'].startswith(('active','2026')):
                role = 'supercup' if 'Supercup' in code else 'cup'
                scope.add((row['association'],'',role,code))
    codes = {x[-1] for x in scope}
    for code in sorted(codes | manifest.keys()):
        path = 'public/competition-logos/'+manifest[code] if code in manifest else None
        kind = additions[path]['type'] if path in additions else ('baseline' if path else 'missing')
        if code=='MDA.3':
            assert manifest[code]==manifest['MDA.3.nord']==manifest['MDA.3.sud']
            kind = 'shared-league'
        db.execute('INSERT INTO competition_logo VALUES(?,?,?)',(code,path,kind))
        if code not in codes:
            scope.add((code.split('.')[0] if '.' in code else 'INT','','other',code))
    db.execute('CREATE TABLE logo_scope(host TEXT,tier TEXT,role TEXT,code TEXT REFERENCES competition_logo)')
    db.executemany('INSERT INTO logo_scope VALUES(?,?,?,?)', sorted(scope))


def reports(db):
    def write(name, sql):
        cur = db.execute(sql)
        with (D/(name+'.csv')).open('w',newline='') as f:
            writer = csv.writer(f,lineterminator='\n')
            writer.writerow([r[0] for r in cur.description])
            writer.writerows(cur)
    write('associations', """WITH teams AS (
        SELECT host, start, count(DISTINCT club_id) clubs,
            count(DISTINCT CASE WHEN path IS NULL THEN club_id END) missing,
            count(DISTINCT CASE WHEN role='feeder' THEN club_id END) feeders,
            count(DISTINCT CASE WHEN role='feeder' AND path IS NULL THEN club_id END) missing_feeders
        FROM membership JOIN crest USING(club_id) WHERE role NOT IN ('pool','playoff')
        GROUP BY host,start
    ), marks AS (
        SELECT host,count(DISTINCT code) codes,
            count(DISTINCT CASE WHEN kind='missing' THEN code END) missing_codes,
            count(DISTINCT CASE WHEN kind='organizer' THEN code END) organizer
        FROM logo_scope JOIN competition_logo USING(code) GROUP BY host
    )
    SELECT host,start,clubs,missing,feeders,missing_feeders,codes,missing_codes,organizer
    FROM teams LEFT JOIN marks USING(host) ORDER BY host,start""")
    write('coverage', """WITH placements AS (
        SELECT DISTINCT host,coalesce(tier,'') tier,role,start,club_id FROM membership
    ), levels AS (
        SELECT host,tier,role,start FROM coverage UNION SELECT host,tier,role,start FROM placements
    )
    SELECT host,tier,role,start,count(club_id) clubs,
        count(CASE WHEN method='direct' THEN 1 END) direct,
        count(CASE WHEN method='alias' THEN 1 END) alias,
        count(CASE WHEN method='parent' THEN 1 END) parent,
        count(CASE WHEN path IS NOT NULL AND review!='' THEN 1 END) flagged_mapped,
        count(CASE WHEN method='missing' THEN 1 END) missing
    FROM levels LEFT JOIN placements USING(host,tier,role,start) LEFT JOIN crest USING(club_id)
    GROUP BY host,tier,role,start ORDER BY host,tier,role,start""")
    write('competitions', """SELECT host,tier,role,code,kind,path FROM logo_scope
        JOIN competition_logo USING(code) ORDER BY host,tier,role,code""")
    write('resolved', """SELECT association,name,club_id,reason,selected_sha256,decision
        FROM crest_decision JOIN club ON id=club_id ORDER BY association,club_id""")
    write('review', """SELECT association,name,club_id,method,review,path,webp FROM crest
        JOIN club ON id=club_id LEFT JOIN artwork USING(path)
        WHERE review!='' ORDER BY webp,association,club_id""")
    write('duplicates', """SELECT webp,path,label,source FROM artwork
        WHERE webp IN (SELECT webp FROM artwork GROUP BY webp HAVING count(*)>1)
        ORDER BY webp,path""")
    write('gaps', """SELECT association,name,club_id,review,count(url) discovery_links
        FROM crest JOIN club ON id=club_id LEFT JOIN crest_lead USING(club_id)
        WHERE method='missing' GROUP BY club_id ORDER BY association,club_id""")
    def counts(sql):
        return dict(db.execute(sql))
    summary = dict(reviewed=db.execute('SELECT count(*) FROM crest_decision').fetchone()[0],
                   clubs=counts('SELECT method,count(*) FROM crest GROUP BY method'),
                   competition_codes=counts('SELECT kind,count(*) FROM competition_logo GROUP BY kind'),
                   assets=counts("""SELECT 'files',count(*) FROM artwork UNION ALL
                       SELECT 'original_bytes',sum(bytes) FROM artwork UNION ALL
                       SELECT 'unique_webp',count(DISTINCT webp) FROM artwork UNION ALL
                       SELECT 'pack_bytes',sum(size) FROM (SELECT webp,max(webp_bytes) size FROM artwork GROUP BY webp)"""),
                   leads=counts('SELECT source,count(DISTINCT club_id) FROM crest_lead GROUP BY source'),
                   flagged_mapped=db.execute("SELECT count(*) FROM crest WHERE review!='' AND path IS NOT NULL").fetchone()[0])
    (D/'summary.json').write_text(json.dumps(summary,indent=2,sort_keys=True)+'\n')
