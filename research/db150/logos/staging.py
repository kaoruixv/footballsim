"""Index private regional originals separately from approved db150 mappings."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def index(db):
    def read(name):
        return json.loads((ROOT/name).read_text())

    db.executescript("""
        CREATE TABLE private_art(sha256 TEXT PRIMARY KEY, path TEXT, bytes INTEGER, existing_webp TEXT);
        CREATE TABLE art_claim(sha256 TEXT REFERENCES private_art, entity TEXT, kind TEXT,
          manifest TEXT, locator TEXT, url TEXT, terms TEXT, status TEXT,
          PRIMARY KEY(manifest, locator));
        CREATE VIEW private_candidates AS
          SELECT club_id,art_claim.*,p.path,p.bytes,p.existing_webp
          FROM art_claim JOIN private_art p USING(sha256) LEFT JOIN identity ON raw_id=entity;
    """)
    raw=dict(db.execute('SELECT * FROM identity'))
    prior=dict(db.execute('SELECT sha256,webp FROM artwork'))
    seen=set()

    def add(manifest,key,entity,r,file,sha,kind=None,hold='private review'):
        p=ROOT/file
        assert p.is_relative_to(ROOT) and '..' not in p.parts
        b=p.read_bytes()
        assert hashlib.sha256(b).hexdigest()==sha,file
        url=r.get('url') or r.get('page') or r.get('source')
        rights=r.get('rights') or r.get('license') or r.get('restriction') or r.get('declared')
        if kind in ('crest','wordmark'):
            kind='club'
        assert entity and url and rights,(file,entity)
        kind=kind or ('club' if entity in raw else 'competition')
        assert kind!='club' or entity in raw,entity
        assert len(sha)==64
        if prior.get(sha):
            assert db.execute('SELECT 1 FROM artwork WHERE sha256=? AND webp=?',(sha,prior[sha])).fetchone()
        seen.add(p)
        db.execute('INSERT OR IGNORE INTO private_art VALUES(?,?,?,?)',(sha,file,len(b),prior.get(sha)))
        db.execute('INSERT INTO art_claim VALUES(?,?,?,?,?,?,?,?)',
                   (sha,entity,kind,manifest,key,url,rights,hold))

    for area in ['afc-east','caf','conmebol','concacaf','global-clubs/ofc']:
        name=area+'/logo-manifest.json'
        m=read(name)
        for field in ['assets','historical_variants']:
            rows=m.get(field,{})
            for k,r in (rows.items() if isinstance(rows,dict) else enumerate(rows)):
                i=r.get('id') or r.get('entity_id') or k
                path=area+'/'+(r.get('path') or r['file'])
                role='historical' if field!='assets' else r.get('kind')
                add(name,field+'/'+str(k),i,r,path,r['sha256'],role)
    name='concacaf/review-artwork.json'
    for j,r in enumerate(read(name)['assets']):
        add(name,'assets/'+str(j),r['id'],r,'concacaf/'+r['path'],r['sha256'],r['kind'],'private preview')
    name='afc-west/logos/manifest.json'
    for i,v in read(name)['entities'].items():
        r=v.get('commons',{})
        if r.get('asset'):
            add(name,'entities/'+i,i,r,'afc-west/logos/'+r['asset'],r['sha256'],v.get('kind'),v['state']+' review')
    name='uefa-east/logos/assets.jsonl'
    for j,line in enumerate((ROOT/name).read_text().splitlines()):
        r=json.loads(line)
        if r['path'].startswith('research/uefa-east/logos/assets/'):
            add(name,str(j),r['id'],r,r['path'].removeprefix('research/'),r['sha256'],r.get('role'))
    name='west/logos/manifest.json'
    m=read(name)
    for field in ['clubs','competitions']:
        for i,row in m[field].items():
            sha=row.get('preferredAsset') or row.get('asset')
            if not sha or row.get('method')=='parent':
                continue
            r=m['assets'][sha]
            if r['path'].startswith('research/west/logos/assets/'):
                add(name,field+'/'+i,i,r,r['path'].removeprefix('research/'),sha,'club' if field=='clubs' else 'competition')
    # Include original variants with no current direct selection, preserving provenance.
    for sha,r in m['assets'].items():
        if r['path'].startswith('research/west/logos/assets/') and ROOT/r['path'].removeprefix('research/') not in seen:
            add(name,'assets/'+sha,sha,r,r['path'].removeprefix('research/'),sha,'variant')
    folders=['afc-east/logos','afc-west/logos/assets','caf/logos','concacaf/logos',
             'concacaf/review-artwork','conmebol/logos','global-clubs/ofc/assets',
             'west/logos/assets','uefa-east/logos/assets']
    images={p for d in folders for p in (ROOT/d).iterdir() if p.suffix.lower() in ('.png','.webp','.jpg','.jpeg','.svg')}
    assert seen==images, (sorted(images-seen)[:3],sorted(seen-images)[:3])
