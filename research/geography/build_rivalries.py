"""Generate pinned, sourced non-geographic rivalry pairs; never infer from region."""
import json,pathlib,sqlite3,sys
root=pathlib.Path(__file__).resolve().parents[2]
def read(p):return json.loads((root/p).read_text())
with sqlite3.connect((root/'research/db150/FootballSim-1.5.0.sqlite').as_uri()+'?mode=ro',uri=True) as db:
    uefa={r[0] for r in db.execute("select host from association where region like 'UEFA%'")}
profiles={}
for p in sorted((root/'club-data/profiles/records').glob('*.json')):profiles.update(json.loads(p.read_text()))
pairs={}
for r in read('research/geography/derby-rivalry-evidence.json')['pairs']:
    ids=sorted(r['clubs'])
    assert len(ids)==2 and ids[0]!=ids[1] and all(i in profiles for i in ids)
    assert r['association'] in uefa and all(profiles[i]['association']==r['association'] for i in ids)
    assert r['label'] and r['kind'] in ('rivalry','regional-derby')
    assert r['source'].startswith('https://'),r
    key='/'.join(ids)
    assert key not in pairs,key
    pairs[key]=dict(clubs=ids,label=r['label'],kind=r['kind'])
out=[v for _,v in sorted(pairs.items())]
path=root/'src/engine/club/rivalriesV1.json'
data=json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n'
if sys.argv[1:]==['--check']:assert path.read_text()==data,'Pinned rivalry index drifted'
else:path.write_text(data)
print(len(out),'additional named rivalry/derby pairs')
