"""Generate frozen January candidate pools. Never use July sporting order."""
import json, sqlite3, hashlib
from pathlib import Path

root = Path(__file__).resolve().parents[2]
db = sqlite3.connect(f'file:{root}/research/db150/FootballSim-1.5.0.sqlite?mode=ro',uri=True)
base = root/'src/engine/club/global'
anchor = json.loads((base/'opening.json').read_text())
registry = {i:(a,n) for i,a,n in db.execute('SELECT id,association,name FROM club')}
registry.update(anchor['additions'])
lock = json.loads(Path(__file__).with_name('identities.json').read_text())
pools = {}
for a in 'CRC SLV GUA HON PAN JAM TRI DOM'.split():
    pools[a] = [r[0] for r in db.execute("SELECT club_id FROM uncontested WHERE start='2026-01-01' AND tier=1 AND host=? ORDER BY club_id",(a,))]

def pool(a, names):
    members = []
    for n in names.split('|'):
        found = [i for i,(b,title) in registry.items() if a==b and title==n]
        assert len(found)<=1
        i = found[0] if found else hashlib.sha256((a+'/'+n).encode()).hexdigest()[:20]
        if not found:
            c=lock[i]
            assert c['association']==a and c['alias']==n
            n,i=c['name'],c['id']
        registry[i] = (a,n)
        members.append(i)
    pools[a] = sorted(members)

pool('BLZ','Verdes|Port Layola|Progresso|Belmopan|Napoles|Wagiya|Benque Viejo United')
pool('NCA','Diriangén|Real Estelí|Managua FC|CS Sébaco|Indígenas de Matagalpa|Walter Ferretti|ART Jalapa|Rancho Santana FC|UNAN Managua|Real Madriz')
pool('HAI','Baltimore SC|Racing FC Gonaïves|AS Capoise|Ouanaminthe FC|Violette AC|Cavaly AS|Juventus FC Cayes|Racing Club Haïtien')
pool('SUR','SV Robinhood|Leo Victor|Inter Moengotapoe|Voorwaarts|Transvaal|Broki|SV Notch|Flora|Inter Wanica')
pool('CUW','RKSV Scherpenheuvel|Jong Holland|Victory Boys|Jong Colombia|Inter Willemstad|Centro Dominguito|Undeba|Barber|Atlétiko Saliña|SUBT')
# The 2025 and 2024/25 champions are candidates, not confirmation of June entry.
pools['shield'] = sorted(i for i in anchor['sh'] if registry[i][0] not in ('HAI','SUR','DOM','TRI','JAM','CUW'))
pools['ofc'] = sorted(anchor['of'][:7])
assert list(map(len,pools.values()))==[10,12,12,11,12,14,12,10,7,10,8,9,10,16,7]
def get(a,n):
    i, = [i for i in pools[a] if registry[i][1]==n]
    return i
fixed = {a:[get(a,n) for n in names] for a,names in {
    'BLZ':['Verdes'],'NCA':['Diriangén'],'CRC':['LD Alajuelense'],'GUA':['Antigua','Municipal'],
    'SLV':['Luis Ángel Firpo'],'PAN':['C. D. Plaza Amador'],'DOM':['Cibao FC'],
    'HON':['CD Olimpia','CD Marathón']}.items()}
payload = {'pools':pools,'fixed':fixed,'clubs':{i:registry[i] for i in sorted(set(sum(pools.values(),[])))}}
(base/'january.json').write_text(json.dumps(payload,indent=2,ensure_ascii=False)+'\n')
