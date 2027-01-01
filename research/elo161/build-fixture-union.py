import json,pathlib,subprocess,collections,hashlib,csv
P=pathlib.Path('src/engine/club'); D=pathlib.Path.home()/'Downloads'; out=pathlib.Path('/tmp/fs161-elo-fixtures.json')
def r(path):return json.loads(path.read_text())
def g(name):return subprocess.check_output(['git','show','6f7753a7:src/engine/club/'+name+'.json'])
hashes={}
def local(name):
 p=P/(name+'.json'); b=p.read_bytes();hashes[str(p)]=hashlib.sha256(b).hexdigest();return json.loads(b)
def branch(name):
 b=g(name);hashes['6f7753a7:src/engine/club/'+name+'.json']=hashlib.sha256(b).hexdigest();return json.loads(b)
def source(name):
 p=D/name;b=p.read_bytes();hashes[str(p)]=hashlib.sha256(b).hexdigest();return json.loads(b)
raw=source('verified_fixtures_2026_07_01_to_2026_12_31.json')
fqueue=source('01_fixture_research.json')
ids=set(local('eloRatingsV8'))|set(local('eloGlobalV9'))
# Retain extra explicit research IDs separately; runtime eligibility is parent policy.
with open(D/'elo_2025_07_01_calibrated.csv') as f:researchids={s['club_id'] for s in csv.DictReader(f)}
roster=collections.defaultdict(set)
for p in pathlib.Path('club-data/c0-18/2026-07-01/core').glob('*.json'):
 dat=r(p);roster[dat['competition']+'/'+dat['season']].update(dat['clubs'])
for s in fqueue['league_queue']:
 k=s['competition']+'/'+s['season'];roster[k].update(s.get('club_ids',[]))
 for variant in s.get('membership_variants',[]):
  if isinstance(variant,dict):roster[k].update(variant.get('club_ids',[]))
allgames={}; exclusions=[]; duplicates=collections.Counter()
def window(date):
 return 2025 if '2025-07-01'<=date<'2026-01-01' else 2026 if '2026-07-01'<=date<'2027-01-01' else None
def exclusion(reason,edition,row,source,**args):
 exclusions.append({'reason':reason,'edition':edition,'row':row,'source':source,**args})
def add(edition,row,source,kind,stage=None,neutral=False,priority=1,details=None):
 date,h,a,hg,ag=row[:5]; yy=window(date)
 if yy is None:return
 if type(hg)!=int or type(ag)!=int or hg<0 or ag<0 or h==a:
  exclusion('invalid_or_unscored',edition,row,source);return
 key=(date,h,a)
 info={'date':date,'home':h,'away':a,'hg':hg,'ag':ag,'competition':edition.split('/')[0],'season':edition.split('/')[1],'kind':kind,'neutral':neutral,'source':source,'stage':stage,'priority':priority}
 if details is not None:info['scoreDetails']=details
 if not all(x in ids|researchids for x in [h,a]):
  # A score can be sourced while club lacks an installed prior. Explicit hold
  # unless both IDs are in current registry or the independent research queue.
  exclusion('unknown_rating_registry_or_research_identity',edition,row,source,missing=[i for i in [h,a] if i not in ids|researchids]);return
 if key in allgames:
  prev=allgames[key]
  if (prev['hg'],prev['ag'])==(hg,ag) and prev['competition']==info['competition']:
   duplicates[source]+=1;return
  if priority>prev['priority']:
   exclusion('conflict_superseded_by_higher_provenance',prev['competition']+'/'+prev['season'],[date,h,a,prev['hg'],prev['ag']],prev['source'],selected=info);allgames[key]=info;return
  exclusion('conflict_with_selected_score',edition,row,source,selected=prev);return
 allgames[key]=info
# H2 2025 base dated score packs.
for p in sorted(pathlib.Path('club-data/c0-18/2026-01-01/core').glob('*.json')):
 dat=r(p); ed=dat['competition']+'/'+dat['season']; used=False
 for row in dat['results']:
  if window(row['date'])!=2025 or not row.get('counts'):continue
  add(ed,[row['date'],row['home'],row['away'],row.get('hg'),row.get('ag')],str(p),'domestic',neutral=bool(row.get('neutral')),priority=3)
  used=True
 if used:hashes[str(p)]=hashlib.sha256(p.read_bytes()).hexdigest()
# Match exact integrated ledger precedence (same as leagueResults.ts).
archive={};orig={}
for n in ['publicLeagueScores','calendarResults','startResults']:
 for ed,rs in local(n).items():
  archive[ed]=rs[:];orig[ed]=[n]*len(rs)
for ed,rs in local('extraLeagueScores').items():
 prior=archive.get(ed,[]);seen={tuple(r[1:3]) for r in prior}
 addrows=[r for r in rs if tuple(r[1:3]) not in seen];archive[ed]=prior+addrows;orig[ed]=orig.get(ed,[])+['extraLeagueScores']*len(addrows)
for ed,rs in local('extraLeagueScoresV3').items():
 prior=archive.get(ed,[]); os=orig.get(ed,[])
 if ed=='UKR.1/2026-27':prior=[];os=[]
 if ed in ['RUS.1/2026-27','ESP.1/2026-27']:
  replacement={tuple(r[1:3]) for r in rs}
  kept=[(r,o) for r,o in zip(prior,os) if tuple(r[1:3]) not in replacement]
  prior=[r for r,o in kept]; os=[o for r,o in kept]
 archive[ed]=prior+rs;orig[ed]=os+['extraLeagueScoresV3']*len(rs)
for n in ['extraLeagueScoresV6','extraLeagueScoresV7']:
 for ed,rs in local(n).items():
  prior=archive.get(ed,[]);seen={tuple(r[:3]) for r in prior}
  addrows=[r for r in rs if tuple(r[:3]) not in seen];archive[ed]=prior+addrows;orig[ed]=orig.get(ed,[])+[n]*len(addrows)
for ed,rs in archive.items():
 for row,src in zip(rs,orig[ed]):
  add(ed,row,src,'domestic',priority=4 if src in ['extraLeagueScoresV6','extraLeagueScoresV7','extraLeagueScoresV3'] else 3)
for ed,rs in local('splitLeagueScoresV3').items():
 for row in rs:add(ed,row,'splitLeagueScoresV3','domestic',stage='split',priority=3)
# Supplemental V4/V5 results, exact uploaded source corroboration plus membership.
# In independently audited V6 cohorts the current full season wins: do not infer unmatched or date-shifted games.
independent=set(local('extraLeagueScoresV6'))
for n in ['extraLeagueScoresV4','extraLeagueScoresV5']:
 for ed,rs in branch(n).items():
  rawset={tuple(row[:5]) for row in raw['results'].get(ed,[])}
  for row in rs:
   if tuple(row[:5]) not in rawset:
    exclusion('v4_v5_upload_date_or_score_conflict',ed,row,n,candidates=[v for v in raw['results'].get(ed,[]) if v[1:3]==row[1:3]]);continue
   if ed in independent:
    k=tuple(row[:3]); prev=allgames.get(k)
    if prev and prev['hg']==row[3] and prev['ag']==row[4]:
     duplicates[n]+=1;continue
    exclusion('v6_independent_audit_precedence',ed,row,n,selected=[g for g in allgames.values() if g['competition']+'/'+g['season']==ed and [g['home'],g['away']]==row[1:3]]);continue
   if ed in roster and not all(id in roster[ed] for id in row[1:3]):
    exclusion('v4_v5_opening_membership_mismatch',ed,row,n,missing=[id for id in row[1:3] if id not in roster[ed]]);continue
   add(ed,row,n,'domestic',priority=2)
# Cups and UEFA ledgers are independently stored with scores; match-level ET and kicks aren't substituted.
for n in ['uefaResults','uefaQualifying2025']:
 for ed,stages in local(n).items():
  for stage,rs in stages.items():
   off=4 if stage=='league' else 3
   for row in rs:
    if window(row[0]) is None:continue
    if len(row)<off+2 or type(row[off])!=int or type(row[off+1])!=int:
     exclusion('unscored_uefa',ed,row,n);continue
    add(ed,row[:3]+row[off:off+2],n,'uefa',stage=stage,neutral=stage=='final',priority=3,details=row[off+2] if len(row)>off+2 and isinstance(row[off+2],dict) else None)
for n in ['europeanCupResults','europeanCupSupplement']:
 for ed,rs in local(n).items():
  for row in rs:
   stage=row[5]['stage']
   neutral=stage=='final' and ed.split('/')[0] in ['ENG.Shield','FRA.Supercup','NED.Supercup','UEFA.Supercup']
   add(ed,row,n,'cup',stage=stage,neutral=neutral,priority=3,details=row[5])
# Detect double bookings and hold lower priority supplemental claims, or both if equal unresolved.
by_day=collections.defaultdict(list)
for key,game in allgames.items():
 for id in key[1:]:by_day[(key[0],id)].append(key)
conflicts=set()
for (day,id),keys in by_day.items():
 if len(keys)<2:continue
 maxp=max(allgames[key]['priority'] for key in keys)
 winners=[key for key in keys if allgames[key]['priority']==maxp]
 conflicts.update([key for key in keys if key not in winners or len(winners)>1])
for key in conflicts:
 game=allgames.pop(key)
 exclusion('same_day_club_conflict',game['competition']+'/'+game['season'],[game[k] for k in ['date','home','away','hg','ag']],game['source'],other=[list(k) for id in key[1:] for k in by_day[(key[0],id)] if k!=key])
games=sorted(allgames.values(),key=lambda x:(x['date'],x['competition'],x['home'],x['away']))
stats={}
for yy in [2025,2026]:
 gs=[g for g in games if window(g['date'])==yy]
 per=collections.Counter(g['kind'] for g in gs)
 stats[str(yy)]={'matches':len(gs),'byKind':dict(per),'clubs':len({g[k] for g in gs for k in ['home','away']}),'competitions':len({g['competition'] for g in gs}),'bySource':dict(collections.Counter(g['source'] for g in gs))}
o={'metadata':{'currentBaseline':'9cb6cd12','supplementalBaseline':'6f7753a7','cutoff':'2027-01-01 exclusive; only H2 2025 and H2 2026','sourceHashes':hashes,'deduplication':'Exact date, home, away occurrence; V3 corrections then V6/V7 precedence; V4/V5 exact uploaded row plus membership; reject double-bookings unless stronger provenance. UEFA league score columns offset 4; cups retain regulation/kicks metadata without rating shootouts.','statistics':stats,'duplicateRowsBySource':dict(duplicates),'exclusionCounts':dict(collections.Counter(x['reason'] for x in exclusions))},'fixtures':games,'exclusions':exclusions}
out.write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n')
print(json.dumps(o['metadata']['statistics'],indent=2));print('duplicateRows',dict(duplicates));print('exclusions',o['metadata']['exclusionCounts'])
