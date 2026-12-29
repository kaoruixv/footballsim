"""Reproduce the exact locally reviewed import. Run from crest worktree root.
The sibling CAF research audit is a source inventory, not an automatic importer.
"""
import csv, hashlib, json, pathlib, shutil
from urllib.parse import urlparse
from PIL import Image
root=pathlib.Path('.').resolve()
here=pathlib.Path(__file__).resolve().parent
work=root.parent
audit=work/'160-cups-caf/research/caf-cups160/crest-audit'
rows=list(csv.DictReader((audit/'local-candidates.csv').open()))
selection=json.loads((here/'selection.json').read_text())
manifest=[]
for item in selection:
    id=item['id'];sha=item['sha256']
    matches=[r for r in rows if r['id']==id and r['sha256']==sha]
    assert len(matches)==1,(id,len(matches))
    r=matches[0]
    assert r['hashVerified']=='True' and r['identityHold']=='False' and r['registryName']==r['name']
    assert bool(r['continental'] or r['leagues'])
    if id=='9f3264b34bbd88e6c964':
        assert r['blockers']=='PNG edge quality threshold'
    else:
        assert r['quality']=='PASS hash/decode'
        assert r['availability'] in ('exact-id-local-candidate','manifest-local-candidate') or id=='0ffb0702749700e8c737'
    src=work/r['localPath'];dest=here/(id+'.png')
    assert hashlib.sha256(src.read_bytes()).hexdigest()==sha
    with Image.open(src) as im:
        assert im.format=='PNG'
        im.verify()
    with Image.open(src) as im:
        im.load()
        assert im.size==(int(r['width']),int(r['height']))
    assert r['source'].startswith('https://') and 'https://' in r['sourcePage']
    shutil.copyfile(src,dest)
    host=urlparse(r['source']).netloc
    manifest.append(dict(id=id,kind='club',name=r['name'],association=r['association'],
        target='club-data/c0-18/crests/'+id+'.png',path=str(dest.relative_to(root)),sha256=sha,
        source=r['source'],sourcePage=r['sourcePage'],author=f"{r['name']} club mark, via {host}; original artist not independently established",
        rights=r['rights']+'; local identification preview; publication permission not established.',
        publicationCleared=False,sourceInventoryPath=r['localPath'],sourceInventoryMethod=r['method'],sourceInventoryEvidence=r['evidenceStatus'],
        presentation=r['presentation'] or 'manually verified tight white mount',dimensions=[int(r['width']),int(r['height'])],
        continental=r['continental'].split(';') if r['continental'] else [],associatedLeagues=r['leagues'].split(';') if r['leagues'] else [],
        anchors=r['anchors'].split(';'),identityEvidence=f"Exact stable club ID {id}; {r['evidenceStatus']}. Source page: {r['sourcePage']}. {item['reason']}"))
(here/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(f'Prepared {len(manifest)} reviewed exact-ID crest bytes; {sum(bool(r["continental"]) for r in manifest)} continental participants.')
