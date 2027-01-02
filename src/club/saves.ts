import {resultPolicyForDate} from '../engine/club/leagueResults'
import type {ReportProgress} from './timelineProgress';
import {currentScoringPolicy,supportedScoringPolicy,usesMatchDynamics,experimentalScoringPolicy} from '../engine/club/match';
import {isGlobal} from '../engine/club/global/qualification'
import {day} from '../engine/club/calendar';
import {prepareSelections} from '../data/selectionSource'
import {starts, catalogueForDate, firstStartDate, lastStartDate, lastCombinedDate, matchId, seasonId, type Club, type Command, type Level, type Pack, type Settings, type Start} from './contract';
import {begin, editPreview, engine, requiredBackground, resolveSelection, fullBackground, type Snapshot} from './bridge';
import {type ClubDatabase, check, databaseVersion, rosterDatabase, supportsDatabase, validDate, validScore, validatePack} from './database';
import type {RealRosters} from '../engine/club/realRosters';
import type {CombinedNational} from '../engine/combinedNational';

export type Summary = {
  id:string; name:string; start:Start; date:string; seed:number; revision:number;
  parent?:{id:string; revision:number}; settings:Settings; saved:number;
  geographyPolicy?:import('../engine/club/types').Options['geographyPolicy'];
  movementPolicy?:import('../engine/club/types').Options['movementPolicy'];
  survivalPolicy?:import('../engine/club/types').Options['survivalPolicy'];
  schedulePolicy?:import('../engine/club/types').Options['schedulePolicy'];
  // New-save default; legacy timelines without this pin keep their original replay.
  openingFallbackPolicy?:'deterministic-v2';
  rivalryPolicy?:import('../engine/club/types').Options['rivalryPolicy'];
  reservePolicy?:import('../engine/club/types').Options['reservePolicy'];
  domesticPolicy?:'selective-v9';
  russiaAccess?:'from-2027-v1';
  qualificationPolicy?:'annex-v1'|'annex-v2'|'annex-v3';
  scoringPolicy?:import('../engine/club/types').MatchOptions['scoringPolicy'];
  compactReports?:true;
  combinedStart?:string; eloPolicy?:import('../engine/club/types').Options['eloPolicy'];
};
export type Timeline = Summary & {kind:'club'; schema:1; database:string; snapshot:Snapshot; national?:CombinedNational};

export function create(name:string, start:Start, packs:Pack[], settings:Settings, seed:number,eloPolicy?:Timeline['eloPolicy'],russiaAccess?:Timeline['russiaAccess'],qualificationPolicy?:Timeline['qualificationPolicy'],experimental=false,compactReports=false):Timeline {
  const timeline:Timeline = {id:crypto.randomUUID(), kind:'club', schema:1, database:databaseVersion,
    name:name.trim(), start, date:start, revision:0, saved:0, seed,
    settings:{...settings}, snapshot:{packs,edits:{}}, ...(compactReports&&playableClubSave({eloPolicy})?{compactReports:true as const}:{}), ...(eloPolicy?{eloPolicy}:{}), ...(russiaAccess?{russiaAccess}:{}), ...(qualificationPolicy?{qualificationPolicy}:{}),
    // Pin once at creation. Branch, begin, restore and replay never infer a model.
    ...(!eloPolicy||playableClubSave({eloPolicy})?{domesticPolicy:'selective-v9' as const}:{}),
    ...((eloPolicy===currentEloPolicy||eloPolicy==='half-year-v15'||eloPolicy==='half-year-v14'||eloPolicy==='half-year-v13'||eloPolicy==='half-year-v12'||eloPolicy==='half-year-v11'||eloPolicy==='half-year-v10'||eloPolicy==='half-year-v9')?{geographyPolicy:'geography-v1' as const,movementPolicy:'verified-movement-v1' as const}:{}),
    ...((eloPolicy===currentEloPolicy||eloPolicy==='half-year-v15'||eloPolicy==='half-year-v14'||eloPolicy==='half-year-v13'||eloPolicy==='half-year-v12'||eloPolicy==='half-year-v11'||eloPolicy==='half-year-v10'||eloPolicy==='half-year-v9'||eloPolicy==='half-year-v8')?{reservePolicy:'reserves-v2' as const}:{}),
    ...((eloPolicy===currentEloPolicy||eloPolicy==='half-year-v15'||eloPolicy==='half-year-v14'||eloPolicy==='half-year-v13')?{schedulePolicy:'published-2027-v3' as const,openingFallbackPolicy:'deterministic-v2' as const}:{}),
    ...(eloPolicy===currentEloPolicy||eloPolicy==='half-year-v15'||eloPolicy==='half-year-v14'||eloPolicy==='half-year-v13'||eloPolicy==='half-year-v12'?{geographyPolicy:'geography-v2' as const,rivalryPolicy:'city-derby-v2' as const,survivalPolicy:'survival-race-v1' as const}:{}),
    ...(playableClubSave({eloPolicy})?{scoringPolicy:experimental?experimentalScoringPolicy:currentScoringPolicy}:{})};
  validate(timeline);
  return timeline;
}

export function branch(source:Timeline, name:string):Timeline {
  return branchFromRead(structuredClone(source), name, crypto.randomUUID());
}

// The worker's IndexedDB read is already detached from both the parent
// record and the UI. Transfer that single-use copy directly to the child.
export function branchFromRead(source:Timeline, name:string, destination:string):Timeline {
  check(name.trim() && name.trim().length<=64,'Enter a branch name of up to 64 characters.');
  return {...source, id:destination, name:name.trim(), saved:0, revision:0,
    parent:{id:source.id,revision:source.revision}};
}

export function validate(t:Timeline) {
  check(t.kind==='club' && t.schema===1 && supportsDatabase(t.database) && starts.includes(t.start),
    'Unsupported club save or database version.');
  check(t.id && t.name.trim() && t.name.length<=64 && Number.isInteger(t.seed) && t.seed>=0 && t.seed<=0xffffffff
    && Number.isSafeInteger(t.revision) && t.revision>=0 && validDate(t.date) && t.date>=firstStartDate);
  check(t.eloPolicy===undefined||['half-year-v1','half-year-v2','half-year-v3','half-year-v4','half-year-v5','half-year-v6','half-year-v7','half-year-v8','half-year-v9','half-year-v10','half-year-v11','half-year-v12','half-year-v13','half-year-v14','half-year-v15','half-year-v16'].includes(t.eloPolicy),'Unsupported club Elo policy.');
  check(t.compactReports===undefined||t.compactReports===true&&usesMatchDynamics(t.scoringPolicy),'Invalid lightweight policy');
  check(t.scoringPolicy===undefined||supportedScoringPolicy(t.scoringPolicy),'Unsupported club scoring policy.');
  check(t.domesticPolicy===undefined||t.domesticPolicy==='selective-v9','Unsupported domestic save policy.');
  check(t.movementPolicy===undefined||t.movementPolicy==='verified-movement-v1'&&t.domesticPolicy==='selective-v9','Invalid movement policy');
  check(t.openingFallbackPolicy===undefined||t.openingFallbackPolicy==='deterministic-v2','Invalid opening fallback policy');
  check(t.schedulePolicy===undefined||t.schedulePolicy==='published-2027-v1'||t.schedulePolicy==='published-2027-v2'||t.schedulePolicy==='published-2027-v3','Invalid dated schedule policy');
  check(t.survivalPolicy===undefined||t.survivalPolicy==='survival-race-v1'&&usesMatchDynamics(t.scoringPolicy),'Invalid survival race policy');
  check(t.rivalryPolicy===undefined||['city-derby-v1','city-derby-v2'].includes(t.rivalryPolicy)&&usesMatchDynamics(t.scoringPolicy),'Invalid city derby policy');
  check(t.geographyPolicy===undefined||['geography-v1','geography-v2'].includes(t.geographyPolicy)&&t.domesticPolicy==='selective-v9','Invalid geography policy');
  check(t.reservePolicy===undefined||['reserves-v1','reserves-v2'].includes(t.reservePolicy)&&t.domesticPolicy==='selective-v9'&&
    (t.eloPolicy==='half-year-v8'||t.eloPolicy==='half-year-v9'||t.eloPolicy==='half-year-v10'||t.eloPolicy==='half-year-v11'||t.eloPolicy==='half-year-v12'||(t.eloPolicy==='half-year-v13'||(t.eloPolicy==='half-year-v14'||(t.eloPolicy==='half-year-v15'||t.eloPolicy==='half-year-v16'))))&&t.database===databaseVersion,'Unsupported club reserve policy.');
  check(t.russiaAccess===undefined||t.russiaAccess==='from-2027-v1'&&t.domesticPolicy==='selective-v9'&&['UEFA.cl','UEFA.el','UEFA.co'].every(c=>t.settings[c]),'Invalid Russia access setting');
  check(t.qualificationPolicy===undefined||(t.qualificationPolicy==='annex-v1'||t.qualificationPolicy==='annex-v2'||t.qualificationPolicy==='annex-v3')&&['UEFA.cl','UEFA.el','UEFA.co'].every(c=>t.settings[c]),'Invalid qualification save policy');
  const {packs,edits,simulation} = t.snapshot;
  if(t.combinedStart!==undefined){
    check(validDate(t.combinedStart) && t.combinedStart>=firstStartDate && t.combinedStart<=t.date &&
      catalogueForDate(t.combinedStart)===t.start && t.date<=lastCombinedDate && simulation && t.national,
      'Invalid shared timeline date.');
    check(t.national.historicalCutoff===undefined||t.national.historicalCutoff===t.combinedStart,'Invalid historical cutoff');
    check(simulation.state.options.historicalCutoff===undefined||simulation.state.options.historicalCutoff===t.combinedStart,'Invalid club historical cutoff');
    const year=Number(t.date.slice(0,4));
    check(t.national.calendarYear===year && t.national.world?.currentYear===year,'National calendar is out of sync.');
    check(t.national.world.nationalDate===undefined&&t.national.world.nationalCalendar===undefined,'Unexpected standalone national clock.');
    check(t.national.qualificationDrawPolicy===undefined||t.national.qualificationDrawPolicy==='seeded-v1','Unsupported national qualification policy.');
  } else check(!t.national,'Unexpected national calendar.');
  const keys = new Set(Object.keys(t.settings));
  check(keys.size && keys.size===packs.length);
  const editable = new Set<string>();
  for (const p of packs) {
    check(keys.delete(p.competition) && ['background','detailed','database-only'].includes(t.settings[p.competition]));
    validatePack(p,t.start,p.competition);
    for (const r of p.results) if (r.counts) editable.add(matchId(seasonId(p.competition,p.season),r.id));
  }
  for (const [id,score] of Object.entries(edits)) check(editable.has(id) && validScore(score));
  if (simulation) {
    check(!Object.keys(edits).length,'Unexpected preview edits after simulation began.');
    check(simulation.state.version===simulation.version,'This timeline needs its matching club engine.');
    engine.validate(simulation.state,t.start,t.settings);
    const input=simulation.state;
    check(input.options.compactReports===t.compactReports,'Mismatched lightweight policy');
    check(input.options.movementPolicy===t.movementPolicy,'Mismatched movement policy');
    if(t.openingFallbackPolicy&&input.options.resultPolicy&&input.options.historicalCutoff&&input.options.historicalCutoff>t.start)
      check(input.options.gapFillPolicy===t.openingFallbackPolicy,'Mismatched opening fallback policy');
    check(input.options.schedulePolicy===t.schedulePolicy,'Mismatched dated schedule policy');
    check(input.options.survivalPolicy===t.survivalPolicy,'Mismatched survival race policy');
    check(input.options.rivalryPolicy===t.rivalryPolicy,'Mismatched city derby policy');
    check(input.options.geographyPolicy===t.geographyPolicy,'Mismatched geography policy');
    check(input.options.reservePolicy===t.reservePolicy,'Mismatched club reserve policy.');
    check(input.options.russiaAccess===t.russiaAccess,'Mismatched Russia access policy');
    check(input.options.qualificationPolicy===t.qualificationPolicy,'Mismatched qualification policy');
    check(input.options.scoringPolicy===t.scoringPolicy,'Mismatched club scoring policy.');
    check(!t.domesticPolicy||input.options.domesticPolicy===t.domesticPolicy,'Mismatched domestic save policy.');
    check(input.options.eloPolicy===t.eloPolicy,'Mismatched club Elo policy.');
    check(input.seed===t.seed && (input.packs===packs || JSON.stringify(input.packs)===JSON.stringify(packs)),'Mismatched simulation origin.');
    check(t.date>=t.start||input.options.resultPolicy,'Invalid calendar origin.');
    if(input.options.resultPolicy){
      const cutoff=input.options.historicalCutoff
      check(cutoff&&validDate(cutoff)&&catalogueForDate(cutoff)===t.start&&cutoff>=firstStartDate&&cutoff<=lastStartDate&&cutoff<=t.date,
        'Invalid recorded league start date.')
    }
    check(t.date===engine.date(simulation.state));
  } else check(t.date===t.start);
}

// Generated cups have no roster slice of their own.
function rosterKeys(packs:Pack[],detailed:Pack[]){
  const keys=new Set<string>();
  for(const p of detailed){
    if(p.competition!=='RUS.Cup'&&p.source!=='simulation'&&!(p.opening&&!p.tier&&!['ENG.FA','ENG.EFL'].includes(p.competition)))keys.add(p.competition);
    else {
      const host=p.competition==='LIE.Cup'?'SUI':p.competition.split('.')[0];
      for(const league of packs)if(league.tier&&league.competition.startsWith(host+'.'))keys.add(league.competition);
    }
  }
  return [...keys].sort();
}

// Unmarked 1.3.1 previews and R4 v1–3 used the full pyramid even with v6 Elo.
// Keep that field on begin, including after branching a saved preview.
const selective=(t:Timeline)=>t.database===databaseVersion&&(!t.eloPolicy||
  (playableClubSave(t)&&(t.scoringPolicy==='club-goals-v4'||usesMatchDynamics(t.scoringPolicy))));

function previewDomesticPolicy(t:Timeline){
  if(selective(t))return t.domesticPolicy??(usesMatchDynamics(t.scoringPolicy)?'selective-v4':'selective-v3');
  return t.database===databaseVersion?'background-v1':undefined;
}

// Load only at the original start and leave the preview intact on error.
// Simulations never depend on database files after this transaction.
export async function prepareSimulation(t:Timeline, db:Pick<ClubDatabase,'load'|'reserve'>&Partial<Pick<ClubDatabase,'realRosters'>>, realOnly=false) {
  check(!t.snapshot.simulation,'Simulation already started.');
  const requested=t.russiaAccess&&!t.settings['RUS.Cup']?{...t.settings,'RUS.Cup':'background' as const}:t.settings;
  const settings=selective(t)?resolveSelection(requested,t.start,t.domesticPolicy??'selective-v4'):
    {...t.settings,...(t.database===databaseVersion?fullBackground:requiredBackground)(t.settings,t.start)};
  const missing=Object.fromEntries(Object.entries(settings).filter(([code])=>!t.settings[code]));
  const strict=realOnly&&rosterDatabase(t.database);

  const [extra,reserve]=await Promise.all([
    Object.keys(missing).length ? db.load(t.start,missing,t.database,t.snapshot.packs[0]?.fixtureRevision??false) : [],
    db.reserve(t.start,settings,t.database)
  ]);
  const packs=[...t.snapshot.packs,...extra];
  let realRosters:RealRosters|undefined;
  if(strict){
    // An empty index retains real-only scoring without downloading players.
    const detailed=packs.filter(p=>settings[p.competition]==='detailed'||t.compactReports&&t.settings[p.competition]==='background'&&p.tier!==null);
    const keys=rosterKeys(packs,detailed);
    if(keys.length)check(db.realRosters,'Real roster index unavailable');
    realRosters=!keys.length?{}:await db.realRosters!(t.start,t.database,keys);
    if(t.database!==databaseVersion){
      const ids=new Set([...packs.flatMap(p=>Object.keys(p.clubs)),...reserve.map(c=>c.id)]);
      realRosters=Object.fromEntries(Object.entries(realRosters).filter(([id])=>ids.has(id)));
    }
  }
  return {timeline:{...t,settings,snapshot:{...t.snapshot,packs}},reserve,realRosters};
}

export async function startSimulation(t:Timeline, db:Pick<ClubDatabase,'load'|'reserve'>&Partial<Pick<ClubDatabase,'realRosters'>>,realOnly=false):Promise<Timeline> {
  const {timeline,reserve,realRosters}=await prepareSimulation(t,db,realOnly);
  return change(timeline,{type:'begin',reserve,realRosters});
}

type LevelChange={type:'level';competition:string;level:Level;rosters?:RealRosters};

// Opening a background table needs no I/O. An explicit detail upgrade can
// request the dated slices for its current field, including promoted clubs.
export async function prepareLevel(t:Timeline,action:LevelChange,db:Pick<ClubDatabase,'realRosters'>):Promise<LevelChange>{
  const state=t.snapshot.simulation?.state;
  if(action.level!=='detailed'||!state?.options.domesticPolicy||!state.options.realRosters)return action;
  const ids=new Set(Object.keys(engine.current(state,action.competition).clubs)
    .filter(id=>!state.options.realRosters![id]));
  const keys:string[]=[];
  const packs=t.snapshot.packs.slice().sort((a,b)=>Number(b.competition===action.competition)-Number(a.competition===action.competition));
  for(const pack of packs){
    if(pack.competition==='RUS.Cup'||isGlobal(pack.competition))continue;
    const members=Object.keys(pack.clubs).filter(id=>ids.has(id));
    if(!members.length)continue;
    keys.push(pack.competition);
    for(const id of members)ids.delete(id);
  }
  if(!keys.length)return action;
  const source=await db.realRosters(t.start,t.database,keys);
  const clubs=engine.current(state,action.competition).clubs;
  return {...action,rosters:Object.fromEntries(Object.entries(source).filter(([id])=>Object.hasOwn(clubs,id)))};
}

export function change(t:Timeline, action:Command | {type:'begin';reserve?:Club[];realRosters?:RealRosters;historicalCutoff?:string;startDate?:string;gapFillPolicy?:import('../engine/club/types').Options['gapFillPolicy']} | LevelChange,report?:ReportProgress):Timeline {
  let {snapshot,settings,date}=t;
  if ('competition' in action) check(Object.hasOwn(settings,action.competition));
  if (action.type==='level') {
    check(settings[action.competition]!=='database-only','Pool membership is fixed at creation.');
    check(action.level==='background'||action.level==='detailed','Unknown simulation level.');
    settings={...settings,[action.competition]:action.level};
    const sim=snapshot.simulation;
    if(action.rosters&&sim&&Object.keys(action.rosters).length){
      const {options}=sim.state;
      check(action.level==='detailed'&&options.domesticPolicy&&options.realRosters,'Unexpected roster upgrade');
      const realRosters={...action.rosters,...options.realRosters};
      let state:typeof sim.state={...sim.state,options:{...options,realRosters}};
      if(usesMatchDynamics(t.scoringPolicy)){
        // Pin only fixtures where the missing roster had previously forced
        // team-level scoring. Replaying with the new XI would change history.
        const locked={...options.teamLevelResults}
        const added=(id:string)=>Object.hasOwn(action.rosters!,id)&&!options.realRosters![id]
        for(const e of state.editions)for(const f of e.fixtures){
          if((f.kickoff||f.compact)&&!f.players&&!f.compact?.load&&(added(f.home)||added(f.away)))
            locked[matchId(seasonId(e.competition,e.season),f.id)]=1
        }
        if(Object.keys(locked).length)state.options.teamLevelResults=locked
      }else if(state.editions.some(e=>state.settings[e.competition]==='detailed'&&
        Object.keys(e.clubs).some(id=>action.rosters![id]&&!options.realRosters![id])))
        state=engine.apply(state,{type:'advance',through:day(date,-1)},state.settings);
      snapshot={...snapshot,simulation:{...sim,state}};
    }
    // Commit a level change immediately. Pin previously compact games when
    // upgrading to Detailed so the deleted report cannot reappear on replay.
    if(snapshot.simulation&&usesMatchDynamics(t.scoringPolicy)&&(snapshot.simulation.state.options.compactReports||action.level==='background')){
      const sim=snapshot.simulation,old=sim.state;
      const pinned={...old.options.compactPinned};
      if(action.level==='detailed')for(const e of old.editions)if(e.competition===action.competition)for(const f of e.fixtures)
        if(f.compact)pinned[matchId(seasonId(e.competition,e.season),f.id)]=1;
      const options={...old.options,compactReports:true as const,...Object.keys(pinned).length?{compactPinned:pinned}:{}};
      const state=engine.apply({...old,options},{type:'advance',through:day(date,-1)},settings,report);
      snapshot={...snapshot,simulation:{version:state.version,state}};
      t={...t,compactReports:true};
    }
  } else if (action.type==='begin') {
    const cutoff=action.startDate;
    if(cutoff!==undefined)check(validDate(cutoff)&&cutoff>=firstStartDate&&cutoff<=lastStartDate&&catalogueForDate(cutoff)===t.start,
      'Choose a date supported by the club catalogue.');
    const adaptive=t.database==='c0-17'||t.database===databaseVersion;
    const gapFill=cutoff&&cutoff>t.start?t.openingFallbackPolicy??action.gapFillPolicy:action.gapFillPolicy;
    snapshot=begin(snapshot,t.seed,settings,action.reserve,t.eloPolicy,action.realRosters,
      adaptive&&action.realRosters!==undefined?'starter-first-v1':undefined,
      adaptive?'final-parent-v1':undefined,t.database===databaseVersion?'played-fixture-v1':undefined,cutoff??action.historicalCutoff,
      previewDomesticPolicy(t),t.scoringPolicy,t.russiaAccess,t.qualificationPolicy,t.reservePolicy,t.geographyPolicy,t.compactReports,cutoff?resultPolicyForDate(cutoff):undefined,gapFill,t.movementPolicy,t.rivalryPolicy,t.survivalPolicy,t.schedulePolicy);
    if(cutoff&&cutoff<t.start)date=engine.date(snapshot.simulation!.state);
    if(cutoff&&cutoff>t.start)return change({...t,snapshot},{type:'advance',through:day(cutoff,-1)},report);
  } else if (snapshot.simulation) {
    check(snapshot.simulation.state.version===snapshot.simulation.version);
    let source=snapshot.simulation.state;
    // Existing modern saves remain readable unchanged. Activate archive
    // pruning on a normal mutation once a full calendar year can be pruned.
    const target=action.type==='advance'?day(action.through,1):date;
    if(action.type==='advance'&&!source.options.compactReports&&usesMatchDynamics(t.scoringPolicy)&&target.slice(0,4)>String(Number(t.start.slice(0,4))+1)){
      source={...source,options:{...source.options,compactReports:true}};
      t={...t,compactReports:true};
      if(target.slice(0,4)===date.slice(0,4))source=engine.apply(source,{type:'advance',through:day(date,-1)},source.settings,report);
    }
    const state=engine.apply(source,action,settings,report);
    snapshot={...snapshot,simulation:{version:state.version,state}};
    date=engine.date(state);
  } else {
    check(action.type==='edit','Start the competition engine first.');
    const pack=snapshot.packs.find(p=>p.competition===action.competition)!;
    snapshot=editPreview(snapshot,pack,action.match,action.score);
  }
  return {...t,date,settings,snapshot};
}

// Keep the picker cheap even for a long history. Both stores commit atomically.
// A stale tab must never overwrite a later save or silently re-create a timeline.
function open() {
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('chronicle_pitch_clubs',1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('list',{keyPath:'id'});
      req.result.createObjectStore('timelines',{keyPath:'id'});
    };
    let blocked=false;
    req.onblocked=()=>{blocked=true;reject(new Error('Close older tabs to unlock club saves.'))};
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{if(blocked)return req.result.close();req.result.onversionchange=()=>req.result.close();resolve(req.result)};
  });
}
async function read<T>(store:string, query:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
  const db=await open();
  try {
    return await new Promise<T>((resolve,reject)=>{
      const req=query(db.transaction(store).objectStore(store));
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  } finally {db.close()}
}
export async function list() {
  return (await read<Summary[]>('list',s=>s.getAll())).sort((a,b)=>b.saved-a.saved);
}
export const currentEloPolicy='half-year-v16' as const;
export const playableClubSave=(t:Pick<Summary,'eloPolicy'>)=>t.eloPolicy===currentEloPolicy||t.eloPolicy==='half-year-v15'||t.eloPolicy==='half-year-v14'||t.eloPolicy==='half-year-v13'||t.eloPolicy==='half-year-v12'||t.eloPolicy==='half-year-v11'||t.eloPolicy==='half-year-v10'||t.eloPolicy==='half-year-v9'||t.eloPolicy==='half-year-v8'||t.eloPolicy==='half-year-v6'||t.eloPolicy==='half-year-v7';
export async function readClubBackup(id:string) {
  const t=await read<Timeline>('timelines',s=>s.get(id));
  check(t,'Club save unavailable. Reopen the timeline list.');
  return t;
}
export async function resume(id:string) {
  const t=await readClubBackup(id);
  check(playableClubSave(t),'This timeline uses superseded club Elo ratings. Download its backup and start a new timeline.');
  // Restore independently editable scorelines after reading shared storage.
  for(const edition of t.snapshot.simulation?.state.editions??[])
    for(const f of edition.fixtures)if(f.source==='simulated'&&f.score)f.score={...f.score};
  validate(t);
  if(t.national){
    const [{reviewNationalHistory}]=await Promise.all([import('../save/nationalIdentities'),prepareSelections()])
    t.national.world=reviewNationalHistory(t.national.world)
  }
  return t;
}
// IndexedDB preserves shared references. Pool plain scorelines only in the
// storage copy, keeping live match objects, aggregate ties and edits independent.
export function storageCopy(t:Timeline):Timeline {
  const simulation=t.snapshot.simulation;
  if(!simulation)return t;
  const state=simulation.state;
  const scores=new Map<string,ScoreLine>();
  type ScoreLine=NonNullable<(typeof state.editions)[number]['fixtures'][number]['score']>;
  const editions=state.editions.map(e=>({...e,fixtures:e.fixtures.map(f=>{
    const s=f.score;
    if(!s||f.source!=='simulated'||Object.keys(s).length!==2)return f;
    const key=s.hg+':'+s.ag;
    const shared=scores.get(key);
    if(shared)return {...f,score:shared};
    scores.set(key,s);
    return f;
  })}));
  return {...t,snapshot:{...t.snapshot,simulation:{...simulation,state:{...state,editions}}}};
}

export async function commit(t:Timeline) {
  const db=await open();
  try {
    return await new Promise<Timeline>((resolve,reject)=>{
      const tx=db.transaction(['list','timelines'],'readwrite',{durability:'strict'});
      const index=tx.objectStore('list');
      const next={...t,revision:t.revision+1,saved:Date.now()};
      const {kind,schema,database,snapshot,national,...summary}=next;
      const req=index.get(t.id);
      tx.oncomplete=()=>resolve(next);
      let failure:unknown;
      tx.onabort=()=>{
        const cause=failure??tx.error;
        if (cause instanceof DOMException && cause.name==='QuotaExceededError') {
          reject(new Error('Club save storage is full. The last saved revision is still available.'));
        } else reject(cause??new Error('The club save was interrupted. Retry the action.'));
      };
      req.onsuccess=()=>{
        try {
          if ((req.result?.revision??0)!==t.revision || (req.result && t.revision===0)) {
            throw new Error('This save changed in another tab. Reopen it from Club timelines.');
          }
          index.put(summary);
          tx.objectStore('timelines').put(storageCopy(next));
        } catch(error) {
          failure=error;
          tx.abort();
        }
      };
    });
  } finally {db.close()}
}
