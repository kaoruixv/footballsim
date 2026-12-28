"""Top-flight scenario inputs for 2027. Do not pin results beyond each start."""
import json, sqlite3
from pathlib import Path
root = Path(__file__).resolve().parents[2]
db = sqlite3.connect(f'file:{root}/research/db150/FootballSim-1.5.0.sqlite?mode=ro', uri=True)
data = {}
for start in ('2026-01-01','2026-07-01'):
    clubs, pools = {}, {}
    for host,n in [('MEX',18),('CAN',8),('USA',30)]:
        rows = db.execute("""SELECT id,association,name FROM uncontested JOIN club ON id=club_id
            WHERE start=? AND host=? AND tier=1 ORDER BY id""",(start,host)).fetchall()
        assert len(rows)==n
        clubs.update({i:(a,name) for i,a,name in rows})
        pools[host]=[i for i,_,_ in rows]
    byname = {name:i for i,(a,name) in clubs.items()}
    def ids(names):
        return [byname[name] for name in names.split('|')]
    east = ids('Atlanta United|Charlotte FC|Chicago Fire FC|FC Cincinnati|Columbus Crew|DC United|Inter Miami CF|CF Montréal|Nashville SC|New England Revolution|New York City FC|New York Red Bulls|Orlando City SC|Philadelphia Union|Toronto FC')
    playoffs = ids('Philadelphia Union|FC Cincinnati|Inter Miami CF|Charlotte FC|New York City FC|Nashville SC|Columbus Crew|Chicago Fire FC|Orlando City SC|San Diego FC|Vancouver Whitecaps FC|Los Angeles FC|Minnesota United FC|Seattle Sounders FC|Austin FC|FC Dallas|Portland Timbers|Real Salt Lake')
    mex = ids('Deportivo Toluca FC|Tigres UANL') if start=='2026-01-01' else ids('Cruz Azul|Deportivo Toluca FC|CD Guadalajara|Tigres UANL|Club América|Pumas UNAM|CF Pachuca|CF Monterrey|Club Tijuana')
    data[start]=dict(clubs=clubs,pools=pools,east=sorted(east),playoffs=sorted(playoffs),mex=mex)
(root/'src/engine/club/global/north.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
