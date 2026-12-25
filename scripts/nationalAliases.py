"""Build or verify the crosswalk. Keep original IDs on all match sheets."""
import csv, json, re, sys, unicodedata
from pathlib import Path
src=Path('src/data')
history=src/'historical'
def read(name):
    return json.loads((history/name).read_text())

# A spelling alone is insufficient. Require the association, a full date,
# and either the same name (including reversed order) or a reviewed pair.
evidence=read('playerEvidence.json')
careers=read('internationalPlayerCareers.json')
births=read('nationalBirths.json')
parents={}
records={}
spans={}
def root(i):
    while parents[i]!=i:
        i=parents[i]
    return i
def link(a,b):
    parents[root(a)]=root(b)

def normalize(n):
    n=n.casefold().translate(str.maketrans('øłđðþı','olddti'))
    return ''.join(x for x in unicodedata.normalize('NFKD',n) if x.isalnum())

for path in [src/'player_database.csv',history/'worldCupSquadPlayers.csv',history/'extraSquadPlayers.csv',history/'nationalSelections.csv']:
    for row in csv.DictReader(path.open()):
        i=row['id']
        if i.startswith('db_'):continue
        assert i not in parents
        parents[i]=i
        date=row.get('birth',evidence.get(i,[0,None])[1] or careers.get(i,{}).get('birthDate'))
        if i in births:
            assert not date or date=='-'
            date=births[i]
        years=list(map(int,row['years'].split('|'))) if 'years' in row else range(int(row['eraStart']),int(row['eraEnd'])+1)
        spans[i]=years
        records[i]=(row.get('nation',row.get('nationId')),date,row['name'])

for a,b in read('internationalPlayerAliases.json').items():link(a,b)
seen={}
for i,(nation,date,name) in records.items():
    if not date or date=='-':continue
    for signature in (normalize(name),tuple(sorted(filter(None,map(normalize,name.split()))))):
        key=nation,date,signature
        link(i,seen.setdefault(key,i))
for row in csv.DictReader(open('docs/national-name-variants.csv')):
    a,b=row['id'],row['variantId']
    assert records[a]==(row['nation'],row['birth'],row['name'])
    assert records[b]==(row['nation'],row['birth'],row['variantName'])
    link(b,a)
# Only reviewed pairs may bridge missing dates. Require a full name rotation,
# a matching association and nearby selection years. Never bridge two dates
# indirectly through a third record with missing birth evidence.
def rotations(name):
    words=list(filter(None,map(normalize,re.split(r'[\s-]+',name))))
    return {''.join(words[n:]+words[:n]) for n in range(len(words))}
dates={}
for i,(_,date,_) in records.items():
    if date and date!='-':dates.setdefault(root(i),set()).add(date)
for row in csv.DictReader(open('docs/national-identity-links.csv')):
    a,b=row['id'],row['variantId']
    t,d,n=records[a]
    u,e,m=records[b]
    assert t==u==row['nation'] and (n,m)==(row['name'],row['variantName'])
    if row['evidence']=='rotation':
        assert rotations(n)&rotations(m) and normalize(n)!=normalize(m)
        assert min(abs(x-y) for x in spans[a] for y in spans[b])<=3
    else:
        assert row['evidence'] in ('birth-similar','birth-subset') and d==e and d not in (None,'-')
    combined=dates.get(root(a),set())|dates.get(root(b),set())
    assert len(combined)<=1,(a,b,combined)
    dates[root(a)]=combined
    link(b,a)
# Specific tournament/career matches with inconsistent dates or wider gaps.
# Lock both source values. These exceptions cannot seed heuristic links.
for row in csv.DictReader(open('docs/national-rotation-review.csv')):
    a,b=row['id'],row['variantId']
    t,d,n=records[a]
    u,e,m=records[b]
    assert (t,n,d or '')==(row['nation'],row['name'],row['birth'])
    assert (u,m,e or '')==(t,row['variantName'],row['variantBirth'])
    assert rotations(n)&rotations(m) and normalize(n)!=normalize(m)
    link(b,a)
aliases={k:root(k) for k in parents if root(k)!=k}
out=history/'nationalAliases.csv'
data='alias,canonical\n'+''.join(a+','+b+'\n' for a,b in sorted(aliases.items()))
if '--write' in sys.argv:out.write_text(data)
assert out.read_text()==data,'Review the evidence, then regenerate with --write'
print(len(aliases),'national aliases,',len(set(aliases.values())),'distinct canonical targets')
