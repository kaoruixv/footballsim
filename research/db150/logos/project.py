"""One-time projection of local C0 provenance for offline builds."""
import csv,json
from pathlib import Path
base = Path(__file__).resolve().parent
src = base.parents[3]/'club-c0-18/club-c0/build'
assets = json.loads((base/'assets.json').read_text())
records = {}
for name in ['crest-assets','c05-badge','c17-badges','c18-badges']:
    for r in csv.DictReader((src/(name+'.csv')).open()):
        key = r.get('club',r.get('club_id'))
        records[key,r['sha256']] = [r.get('source') or r['url'], r.get('rights') or r.get('redistribution') or 'public_eligible='+r['public_eligible'],name,r.get('name',r.get('label'))]
for r in csv.DictReader((src/'c18-rights.csv').open()):
    records.setdefault((r['club_id'],r['sha256']), [r['url'],r['permission'],r['layer'],None])
review = list(csv.DictReader((src/'crest-identity-review.csv').open()))
out = {}
for path,(sha,*_) in assets.items():
    if path.startswith('club-data/'):
        k = Path(path).stem
        if (k,sha) in records:
            out[k] = [sha,*records[k,sha]]
        else:
            print(path)
print(len(out))
for name,data in [('baseline',out),('identity-review',review)]:
    (base/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False,sort_keys=True).replace('], "','],\n"')+'\n')
