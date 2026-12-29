#!/usr/bin/env python3
"""Build separate Russian openings from sporting projections and dated observations."""
import csv,json,sys,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
OUT=ROOT/'src/engine/club/russianDivisionB.json'
rows=list(csv.DictReader((HERE/'membership-fields.csv').open()))
ratings=json.loads((ROOT/'src/engine/club/eloGlobalV9.json').read_text())
start='2026-07-01'
observations=list(csv.DictReader((HERE/'membership-next-t4-july-results.csv').open()))
fields={}
for group,count in enumerate((15,15,16,12),1):
 code=f'RUS.4.{group}'
 members=[r for r in rows if r['start']==start and r['code']==code and r['status']=='dated-field']
 assert len(members)==count and all(r['known_by']<start for r in members)
 assert len({r['id'] for r in members})==count
 rule={'calendar':'summer','size':count,'legs':2,'provisional':True,'order':['headPoints','headGd','headGoals','won','gd','gf']}
 if group==4:rule['split']={'sizes':[6,6],'legs':2,'carry':'full'}
 results=[r for r in observations if r['competition']==code and r['status'] in ('played-observation','awarded-observation')]
 assert len(results)==[98,99,112,84][group-1]
 ids={r['id'] for r in members}
 assert all(r['home_id'] in ids and r['away_id'] in ids and r['date']<start and r['known_by']<start for r in results)
 assert len({(r['home_id'],r['away_id']) for r in results})==len(results)
 fixtures=[{'id':hashlib.sha1(f"rus-b-2026-{group}-{r['round']}-{r['home_id']}-{r['away_id']}".encode()).hexdigest()[:20],'home':r['home_id'],'away':r['away_id'],'date':r['date'],'round':int(r['round']),'hg':int(r['hg']),'ag':int(r['ag']),'counts':True} for r in results]
 priors={r['id']:ratings[r['id']][1] for r in members}
 assert all(isinstance(v,(int,float)) for v in priors.values())
 fields[code]={'code':code,'title':f'Second League Division B — Group {group}','associationName':'Russia','season':'2026','tier':4,'rule':rule,
 'clubs':[{k:r[k] for k in ('id','name')}|{'association':'RUS'} for r in members], 'priors':priors,'results':fixtures,
 'sources':sorted({u for r in members for u in r['source_urls'].split(' | ')}|{'https://www.rfs.ru/subject/1/documents/preview?documentId=2034#page=14'}|{r['source'] for r in results}),
 'note':'2026 July active field with dated score observations, including one administrative award (Group 2). PSK observations excluded from the active table. Remaining fixtures and future formats projected. Cross-tier admissions await linked phase and licence evidence.'}
assert len({c['id'] for f in fields.values() for c in f['clubs']})==58
# Preserve locked V8 ratings and V9 calibrated ratings; use existing, explicitly
# staged peer estimates only where the global rating catalogue has no entry.
v8=json.loads((ROOT/'src/engine/club/eloRatingsV8.json').read_text())
opening={r['id']:r for r in csv.DictReader((ROOT/'research/elo150/openings.csv').open()) if r['start']==start}
for group,count in [('gold',10),('silver',8)]:
 code='RUS.3.'+group
 members=[r for r in rows if r['start']==start and r['code']==code and r['status']=='declared-provisional']
 assert len(members)==count and all(r['known_by']<start for r in members)
 priors={r['id']: (ratings[r['id']][1] if r['id'] in ratings else v8[r['id']][1] if r['id'] in v8 else int(opening[r['id']]['estimate'])) for r in members}
 fields[code]={'code':code,'title':'Second League Division A — '+group.title(),'associationName':'Russia','season':'2026-27','tier':3,
 'rule':{'calendar':'winter','size':count,'legs':2,'opens':'07-18','closes':'06-05','provisional':True,'order':['headPoints','headGd','headGoals','won','gd','gf']},
 'clubs':[{k:r[k] for k in ('id','name')}|{'association':'RUS'} for r in members], 'priors':priors,
 'sources':sorted({u for r in members for u in r['source_urls'].split(' | ')}|{'https://www.rfs.ru/subject/1/documents/preview?documentId=1520#page=16'}),
 'note':'June 24 declared provisional field. Includes Chayka as declared before July 1. Projected phases use last confirmed regulations. Prior-only ratings where calibrated ratings unavailable; cross-tier licensing and admission holds remain.'}
assert len({c['id'] for f in fields.values() for c in f['clubs']})==76
# Three complete contemporaneously dated amateur regional fields. They are
# database-only; no automatic amateur-to-professional quotas are assumed.
from urllib.parse import unquote
feeder=list(csv.DictReader((HERE/'membership-next-t5-july-fields.csv').open()))
names={'золотое кольцо':('golden-ring','Golden Ring',8),'сибирь':('siberia','Siberia — Gold',11),'урал и западная сибирь':('ural-west-siberia','Ural and West Siberia',11)}
for region,(slug,title,count) in names.items():
 code='RUS.5.'+slug
 members=[r for r in feeder if unquote(r['code'].split('.',2)[2])==region]
 assert len(members)==count and all(r['known_by']<start for r in members)
 priors={r['id']:ratings[r['id']][1] for r in members}
 fields[code]={'code':code,'title':'Third League — '+title,'associationName':'Russia','season':'2026','tier':5,
 'rule':{'calendar':'summer','size':count,'feederOnly':True,'provisional':True},
 'clubs':[{k:r[k] for k in ('id','name')}|{'association':'RUS'} for r in members], 'priors':priors,
 'sources':sorted({u for r in members for u in r['source_urls'].split(' | ')}),
 'note':'Dated amateur feeder pool. Regional sporting qualification offers a right to apply for professional status, not automatic promotion. Attestation and parent-team identity review remain required.'}
assert len({c['id'] for f in fields.values() for c in f['clubs']})==106
from opening import assemble, JAN
january=assemble(rows,fields)
content=json.dumps({JAN:january,start:fields},ensure_ascii=False,indent=2,sort_keys=True)+'\n'
if '--check' in sys.argv:assert OUT.read_text()==content
else:OUT.write_text(content)
for anchor,groups in [(JAN,january),(start,fields)]:
 print(anchor, {tier:sum(len(f['clubs']) for f in groups.values() if f['tier']==tier) for tier in [3,4,5]})
