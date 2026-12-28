"""Extract eligible domestic pools without importing later winners or draws."""
import json, sqlite3
from pathlib import Path
root = Path(__file__).resolve().parents[2]
db = sqlite3.connect(f'file:{root}/research/db150/FootballSim-1.5.0.sqlite?mode=ro', uri=True)
registry = {i:(a,n) for i,a,n in db.execute("SELECT id,association,name FROM club")}
base = root/'research/global-clubs/ofc'
members = json.loads((base/'delta.json').read_text())['memberships']
reserves = {r['club_id'] for r in json.loads((base/'context.json').read_text())['reserves']}
data = {}
for start in ('2026-01-01','2026-07-01'):
    pools, clubs = {}, {}
    for host, codes in dict(FIJ='fij_premier',PNG='png_psl',NCL='ncl_super',SOL='sol_s',
        NZL='nzl_northern nzl_central nzl_southern',VAN='van_vff_cl',TAH='tah_l1',
        ASA='asa_ffas',COK='cok_rarotonga',SAM='sam_upolu',TGA='tga_major').items():
        rows = [r for r in members if r['competition_id'] in codes.split()]
        # Samoa and Tonga have only retrospective membership. Use the set
        # as a frozen scenario with no historical status or table ordering.
        edition = max((r['edition'] for r in rows if r['known_by']<start),default='2026')
        ids = sorted(r['club_id'] for r in rows if r['edition']==edition and r['club_id'] not in reserves)
        assert ids and len(ids)==len(set(ids))
        assert all(registry[i][0]==host and 'Reserves' not in registry[i][1] for i in ids)
        if start=='2026-07-01' and host=='TAH':
            ids = [i for i in ids if registry[i][1]=='AS Tefana']
            assert len(ids)==1
        clubs.update({i:registry[i] for i in ids})
        pools[host]=ids
    data[start]=dict(clubs=clubs,pools=pools)
(root/'src/engine/club/global/oceania.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
