"""Freeze I2's explicitly staged, dated field peer estimates without recalibration.
Usage: python3 research/domestic150/uefa-i2-priors.py ../150-elo
"""
import csv
import importlib.util
import json
import sys
from pathlib import Path
sys.dont_write_bytecode = True
root=Path(__file__).resolve().parents[2]
elo=Path(sys.argv[1]).resolve()
spec=importlib.util.spec_from_file_location('i2pack',elo/'research/elo150/pack.py')
pack=importlib.util.module_from_spec(spec)
spec.loader.exec_module(pack)
peers=pack.staged_peers()
start='2026-07-01'
fields=json.loads((root/'src/engine/club/domesticExpansion.json').read_text())[start]
v8=json.loads((elo/'src/engine/club/eloRatingsV8.json').read_text())
v9=json.loads((elo/'src/engine/club/eloGlobalV9.json').read_text())
out={}
for code in ('CRO.3','CZE.3.a','CZE.3.b','CZE.3.msfl','NIR.3','SVK.3.zapad','SVK.3.stred','SVK.3.vychod','CZE.4.a','CZE.4.b','CZE.4.c','CZE.4.d','CZE.4.e','CZE.4.f','MDA.3'):
    field=fields[code]
    for club in field['clubs']:
        ident=club['id']
        if v8.get(ident,[None,None])[1] is not None or v9.get(ident,[None,None])[1] is not None:
            continue
        c=pack.opening_club(peers,{**club,'elo':None},start=start,competition=field['sourceCompetition'],
                            group='',known_by=field['knownBy'],source=field['sources'][0])
        assert c['expansionPrior']=='peer-v1'
        out.setdefault(code,{})[ident]=c['estimate']
assert sum(map(len,out.values()))==63
print(json.dumps(out,sort_keys=True,indent=2))
