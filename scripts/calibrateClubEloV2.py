import csv,statistics,collections,re,json,sys
from pathlib import Path
if len(sys.argv)!=5: raise SystemExit('usage: calibrateClubEloV2.py ORIGINAL_CSV EDITED_CSV OUTPUT_JSON AUDIT_CSV')
original=list(csv.DictReader(Path(sys.argv[1]).open(encoding='utf-8-sig')))
edited=list(csv.DictReader(Path(sys.argv[2]).open(encoding='utf-8-sig')))
old={x['club_id']:x for x in original}; assert len(edited)==len(old)==4152 and {x['club_id'] for x in edited}==set(old)
dates=['2026-01-01','2026-07-01']; values={x['club_id']:[] for x in edited}; audit=[]
for date in dates:
 key='elo_'+date; source='source_'+date; comp='competitions_'+date
 tiers=collections.defaultdict(list); places={}
 for x in edited:
  id=x['club_id']; ks=[(m[1],int(m[2])) for k in x[comp].split('; ') if (m:=re.match(r'^([A-Z]+)\.(\d+)(?:\.|$)',k))]
  if ks:
   place=min(ks,key=lambda k:k[1]);tiers[place].append(x);places[id]=place
 raw={x['club_id']:float(x[key]) for x in edited}; manual={x['club_id'] for x in edited if x[key]!=old[x['club_id']][key]}
 targets={}; shifts={}
 for (fa,t), group in sorted(tiers.items()):
  med=statistics.median(raw[x['club_id']] for x in group)
  known=[raw[x['club_id']] for x in group if x[source]=='clubelo_previous_close' or x['club_id'] in manual]
  anchor=statistics.median(known) if len(known)>=max(3,len(group)*.45) else med
  # Tier distance is a prior, not a hard ordering of individual clubs.
  upper=targets.get((fa,t-1))
  gap=100 if t<=3 else 85
  target=min(anchor,upper-gap) if upper is not None else anchor
  # Tier-one direct observations anchor each association; don't artificially inflate weak leagues.
  targets[fa,t]=target;shifts[fa,t]=target-med
 for x in edited:
  id=x['club_id'];v=raw[id];reason='manual' if id in manual else 'unchanged';place=places.get(id)
  if id not in manual and place:
   fa,t=place; target=targets[place];weak=x[source]!='clubelo_previous_close'
   if t>1 and (weak or (fa=='ENG' and t>=5)):
    # Re-centre dubious lower-tier estimates with modest dispersion. Allow a standout to overlap
    # the tier above, but don't let an estimated lower-tier club exceed its median by 100+.
    candidate=v+min(0,shifts[place])
    candidate=min(candidate,target+(120 if t<=2 else 100))
    if fa=='POL' and 'Miedź Legnica'==x['club_name'] and x[source]=='archive_snapshot':candidate=max(candidate,target-95)
    v=round(candidate);reason='tier_calibration' if v!=raw[id] else reason
   if fa=='ENG' and t==1 and x['club_name']=='Manchester City FC':
    v=min(v,1990);reason='elite_balance' if v!=raw[id] else reason
  if id in manual:assert v==raw[id]
  values[id].append(v)
  if v!=raw[id] or id in manual:audit.append([id,x['club_name'],date,raw[id],v,reason,place or ''])
 print(date,'manual',len(manual),'auto',sum(row[2]==date and row[5]!='manual' for row in audit))
 for fa in ['ENG','CZE','BUL','FIN','HUN','ISR','SRB','SCO','SVK','SVN','SWE','WAL','POL','ITA','KAZ','KOS','LTU','LUX','MKD']:
  print(fa,[(t,round(statistics.median(values[x['club_id']][-1] for x in g))) for (a,t),g in sorted(tiers.items()) if a==fa])
out=Path(sys.argv[3])
# [Jan, July, Jan estimated, July estimated]; manual edits count as calibrated/known for narrower swing.
for x in edited:
 id=x['club_id']
 for date in dates:
  values[id].append(x['source_'+date]!='clubelo_previous_close' and x['elo_'+date]==old[id]['elo_'+date])
out.write_text(json.dumps(values,ensure_ascii=False,separators=(',',':'))+'\n')
with Path(sys.argv[4]).open('w',newline='',encoding='utf-8-sig') as f:
 w=csv.writer(f);w.writerow(['club_id','club','date','user_input','calibrated','reason','tier']);w.writerows(audit)
print('rows',len(values),'audit rows',len(audit))
