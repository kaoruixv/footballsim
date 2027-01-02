import {southCups,south} from '../engine/club/southData'
import {playableSouthLower,playableAmericas161} from '../engine/club/americas161Codes'
import {isExpansionLeague,expansionRules,legacyAustriaState} from '../engine/club/domesticExpansion'
import {earlyMembershipOpening} from '../engine/club/calendarOrigin'
import {registryOpening} from '../engine/club/registryRules'
import {upstream,continental} from '../engine/club/global/catalogue'
import {isGlobal} from '../engine/club/global/qualification'
import {sharedRoute} from '../engine/club/federations'
import {matchId, seasonId, type Club, type ClubEngine, type Edition, type Fixture, type Pack, type Score, type Settings, type Start} from './contract';
import {check, validScore} from './database';

// This import stays inside the lazy ClubApp chunk. Let TypeScript check
// the adapter against the actual engine whenever either contract changes.
import {clubEngine, defaultDomesticVersion, leagueRulesFor, pilotRules, domesticRules, cupDefinition, cupEntries, type State} from '../engine/club'
export const engine:ClubEngine<State> = clubEngine;
// Format availability must follow the saved rules even on a newer engine.
export function rulesFamily(simulation?:Snapshot['simulation']) {
  if (!simulation) return 'C4.5';
  const version=simulation.state.options.domesticVersion;
  if (version===undefined) return 'C2';
  if (version===1) return 'C3B';
  if (version===2) return 'C4';
  return 'C4.5';
}

const definitions = new Set([...Object.keys(pilotRules(2026)), 'ENG.FA','ENG.EFL','UEFA.cl','UEFA.el','UEFA.co']);
const additional = {
  '2026-01-01':domesticRules('2026-01-01',2025),
  '2026-07-01':domesticRules('2026-07-01',2026)
}
type SelectionPolicy='selective-v4'|'selective-v9'
const openingRules = (start:Start,domesticPolicy:SelectionPolicy)=>leagueRulesFor(start,start==='2026-01-01'?2025:2026,
  {domesticVersion:defaultDomesticVersion,domesticPolicy})
const catalogue=(policy:SelectionPolicy)=>({'2026-01-01':openingRules('2026-01-01',policy),'2026-07-01':openingRules('2026-07-01',policy)})
const current=catalogue('selective-v9')
const earlier=catalogue('selective-v4')
const c4 = {
  '2026-01-01':domesticRules('2026-01-01',2025,true,false),
  '2026-07-01':domesticRules('2026-07-01',2026,true,false)
}
export const hasFormat = (code:string,start?:Start,legacy:boolean|'c3b'|'c4'=false)=>isGlobal(code)&&!legacy || definitions.has(code) ||
  (legacy==='c4' && !!start && (!!cupDefinition(code,start,true) || !!c4[start][code])) ||
  (legacy==='c3b' && !!start && (!!cupDefinition(code,start,false) || !!domesticRules(start,2026,false)[code])) || !legacy && (
  code==='NZL.Cup' || !!cupDefinition(code,start) ||
  (start ? !!current[start][code] : Object.values(current).some(rules=>!!rules[code])));

export function earlyLeagueAvailable(code:string,season:string,teams:number,date:string){
  return earlyMembershipOpening(code,season,teams,date,current['2026-01-01'][code])
}

export function opensLater(start:Start, season:string, results:number, code:string) {
  if(south[code]&&!playableSouthLower.has(code)||registryOpening(code,start,season)?.matches?.length)return false
  return !results && (!!current[start][code] || !!cupDefinition(code,start)?.special) &&
    (season.length===4 ? start==='2026-07-01' : start==='2026-01-01')
}

export function requiredBackground(settings:Settings,start:Start='2026-01-01'):Settings {
  const extra:Settings={};
  for(const code of Object.keys(settings))if(continental(code))for(const target of upstream[code]??[])
    if(!settings[target])extra[target]='background'
  const uefa=uefaBundle;
  if (uefa.some(code=>settings[code])||Object.keys(settings).some(c=>isGlobal(c)&&!continental(c))) for(const code of uefa) {
    if (!settings[code]) extra[code]='background';
  }
  if (settings['ENG.EFL'] && !settings['ENG.1']) extra['ENG.1']='background';
  if (settings['ENG.FA'] && !Object.keys(settings).some(code=>/^ENG\.[1-5]$/.test(code))) {
    extra['ENG.1']='background';
  }
  const rules={...additional[start],...expansionRules(start)};
  const pending=Object.keys(settings);
  function link(code:string) {
    if(!settings[code] && !extra[code] && (rules[code] || definitions.has(code) || cupDefinition(code,start))) {
      extra[code]='background';
      pending.push(code);
    }
  }
  if(pending.some(code=>code.startsWith('NZL.'))) {
    for(const code of Object.keys(rules))if(code.startsWith('NZL.'))link(code)
    if(!settings['NZL.Cup'])extra['NZL.Cup']='background'
  }
  for(const code of pending) {
    const cup=cupDefinition(code,start);
    if(cup) {
      const host=code.split('.')[0];
      if(cup.from) cup.from.forEach(link);
      else link(host+'.1');
      if(cup.previousTop) for(const division of Object.keys(rules)) {
        if(division.startsWith(host+'.') && Number(division.split('.')[1])<=cup.previousTop.length) link(division);
      }
    }
    const zone=rules[code]?.interzone;
    if(zone) link(zone)
    if(rules[code]?.feederTarget)link(rules[code].feederTarget!);
    const route=rules[code]?.promotion;
    if(route) link(route.to);
  }
  return extra;
}

// Expand only when starting a simulation. Preview and old replay logs
// retain their original pack lists. UEFA needs the complete domestic field,
// while a local save needs only the selected associations and linked pyramids.
export function fullBackground(settings:Settings,start:Start,federations=false,policy:SelectionPolicy='selective-v9'):Settings {
  const extra=requiredBackground(settings,start)
  const hosts=new Set([...Object.keys(settings),...Object.keys(extra)].map(c=>c.split('.')[0]))
  const all=hosts.has('UEFA')
  const include=(code:string)=>{
    if(!settings[code])extra[code]='background'
  }
  const leagues=federations?(policy==='selective-v9'?current:earlier)[start]:leagueRulesFor(start,start==='2026-01-01'?2025:2026,{domesticVersion:defaultDomesticVersion})
  // UEFA selection already includes the legacy European pyramids. Include their
  // reviewed new divisions on the first pass; otherwise resolving the same
  // settings twice adds Swiss feeders on the second pass. Other confederations
  // still require explicit local selection.
  const europeanHosts=new Set(Object.keys(leagues).filter(c=>!isExpansionLeague(c,start)).map(c=>c.split('.')[0]))
  const legacyAustria=Object.keys(settings).some(legacyAustriaState)
  for(const code of Object.keys(leagues)){
    if(legacyAustriaState(code)&&!legacyAustria||legacyAustria&&code.startsWith('AUT.4.pool.'))continue
    const host=code.split('.')[0]
    if(code==='MEX.2'&&!settings[code])continue // closed, independent sporting boundary
    if(code==='BRA.4'&&!settings[code]&&(!settings['BRA.3']||settings['BRA.3']==='database-only'))continue
    if((['CHI.3','URU.3','ECU.3','PER.3'].includes(code)||code.startsWith('ARG.3.'))&&!settings[code]&&(!settings[host+'.2']||settings[host+'.2']==='database-only')&&!(host==='ARG'&&Object.keys(settings).some(c=>c.startsWith('ARG.3.'))))continue
    if(host==='USA'&&!settings[code])continue // independent closed competitions
    if(!hosts.has(host)&&(!all||!europeanHosts.has(host)))continue
    include(code)
    if(code!==host+'.1')continue
    if(policy==='selective-v9'&&cupDefinition(host+'.Supercup',start)?.special&&['ANG','ALG','GHA','EGY','TUN','TAN'].includes(host))include(host+'.Supercup')
    if(host==='EGY'&&policy==='selective-v9'&&cupDefinition('EGY.LeagueCup',start))include('EGY.LeagueCup')
    if(host==='RSA'&&policy==='selective-v9'){include('RSA.LeagueCup');include('RSA.MTN8')}
    if(south[code])for(const cup of southCups)if(cup.competition.startsWith(host+'.'))include(cup.competition)
    if(host==='ENG'){
      include('ENG.FA')
      include('ENG.EFL')
    }else if(!['RUS','USA','CAN'].includes(host)&&(!(['RSA','NGA','MAR','TUN','ANG','TAN'].includes(host)||start==='2026-07-01'&&['ALG','EGY','GHA'].includes(host))||policy==='selective-v9')&&cupDefinition(host+'.Cup',start))include(host+'.Cup')
  }
  if(all||hosts.has('SUI'))include('LIE.Cup')
  if(all)for(const entry of cupEntries(start))if(entry.competition!=='RUS.Cup')include(entry.competition)
  return extra
}

export const uefaBundle=['UEFA.cl','UEFA.el','UEFA.co'] as const

// Resolve one depth per pyramid. Parallel groups must agree on whether
// their boundary uses real matches or a pool. Never upgrade to detailed.
export function resolveSelection(requested:Settings,start:Start,policy:SelectionPolicy='selective-v9'):Settings {
  const settings={...requested,...fullBackground(requested,start,true,policy)}
  const rules=(policy==='selective-v9'?current:earlier)[start]
  const depths=new Map<string,number>()
  const firstPool=new Map<string,number>()
  for(const [code,level] of Object.entries(requested)){
    const [host,tier]=code.split('.')
    if(rules[code]?.feederOnly) {
      firstPool.set(host,Math.min(firstPool.get(host)??Infinity,Number(tier)))
    } else if(level==='database-only') {
      check(Number(tier)>1&&!!rules[code],'Only lower leagues can supply a database pool.')
      firstPool.set(host,Math.min(firstPool.get(host)??Infinity,Number(tier)))
    } else if(Number.isInteger(Number(tier))){
      depths.set(host,Math.max(depths.get(host)??0,Number(tier)))
    }
  }
  // These cup fields require the linked league memberships, not an invented
  // pool ranking. Selecting the competition pins its minimum league depth.
  for(const [code,depth] of [
    ['MLT.NationalCup',4],['CYP.LowerCup',4],['VIE.Cup',2],
    ['THA.LeagueCup',2],['THA.Cup',2],['CHN.Cup',3],['BRA.Cup',2],
    ['UAE.Cup',2],['QAT.Cup',2],['ISL.LeagueCupA',2],['SCO.ChallengeCup',4],
    ['WAL.SecondTierCup',2],['ITA.SerieCCup',3],['ENG.NationalLeagueCup',5],['ENG.FATrophy',8],
    ['ENG.EFLTrophy',4],['NIR.LeagueCup',2],['POR.LeagueCup',2],['KOR.K34Championship',4],
    ['KOR.Cup',4],['JPN.LeagueCup',3],['KSA.Cup',2],['KSA.Supercup',2]
  ] as const)if(requested[code]){
    const host=code.split('.')[0];depths.set(host,Math.max(depths.get(host)??0,depth))
  }
  // Division A phases exchange clubs with four parallel summer fields.
  // Keep the entire linked sporting boundary active on explicit selection.
  if((requested['RUS.Cup']||(depths.get('RUS')??0)>=3)&&['RUS.3.gold','RUS.3.silver','RUS.4.1','RUS.4.2','RUS.4.3','RUS.4.4'].every(code=>rules[code]))depths.set('RUS',Math.max(depths.get('RUS')??0,4));
  for(const host of new Set(Object.keys(settings).map(c=>c.split('.')[0]))){
    if(host==='USA')continue // no shared sporting pyramid or automatic pool conversion
    const depth=depths.get(host)??0
    let active=Math.max(1,depth,(firstPool.get(host)??(depth+2))-1)
    const divisions=Object.keys(rules).filter(code=>code.startsWith(host+'.')&&settings[code])
    // Joint draws and statutory reserve playoffs require actual standings.
    // Retain their native builders when they touch the playable boundary.
    while(divisions.some(code=>Number(code.split('.')[1])===active+1 &&
      (sharedRoute(code) || ['BUL','SRB','MKD'].includes(host) || (policy==='selective-v9' && (host==='WAL'||['ARM.2','GRE.2','NIR.3'].includes(code)||(start==='2026-01-01'&&['CRO','NIR','GRE'].includes(host)))) || (host==='ALB'&&start==='2026-01-01') || (rules[code].promotion?.combined||rules[code].promotion?.survivalPool) || ['KOS.2','KAZ.2','EST.3','NED.2','NED.3','LTU.4','FRO.3'].includes(code) ||
       /^ENG\.[78]\./.test(code)))) active++
    for(const code of divisions) {
      // The 2026 championship requires real regional tables, never pool ranks.
      if(host==='NZL'&&code.startsWith('NZL.2.')){if(settings[code]!=='detailed')settings[code]='background';continue}
      // These newly playable tiers are opt-in: merely choosing a higher
      // division retains its legacy lower-tier pool, including Brazil B/C.
      const requestedDepth=Math.max(depth,(firstPool.get(host)??1)-1)
      if(rules[code].feederOnly||playableAmericas161.has(code)&&Number(code.split('.')[1])>requestedDepth||south[code]&&code.endsWith('.2')&&!playableSouthLower.has(code)||Number(code.split('.')[1])>active) settings[code]='database-only'
      else if(settings[code]!=='detailed') settings[code]='background'
    }
  }
  return settings
}

export function seasonBackground(settings:Settings,start:Start):Settings {
  return Object.fromEntries(Object.entries(resolveSelection(settings,start)).filter(([code])=>!settings[code]))
}

export type Snapshot = {packs:Pack[]; edits:Record<string,Score>; simulation?:{version:string; state:State}};

// A C0 table is provisional. For a pack without engine support show the source
// totals with only the user's changes applied. Never infer fixtures or awards.
export function preview(pack:Pack, edits:Record<string,Score>):Edition {
  const {competition,season,clubs} = pack;
  const key = seasonId(competition,season);
  const rows = pack.standings && structuredClone(pack.standings);
  const fixtures:Fixture[] = pack.results.map(r=>{
    const id = matchId(key,r.id);
    const score = edits[id];
    if (score && rows && r.counts) {
      function adjust(club:string, before:number, against:number, after:number, conceded:number) {
        const row = rows![club];
        row.gf+=after-before;
        row.ga+=conceded-against;
        row.gd=row.gf-row.ga;
        row[before>against?'won':before===against?'drawn':'lost']--;
        row[after>conceded?'won':after===conceded?'drawn':'lost']++;
        row.points=row.won*3+row.drawn+row.adjustment;
      }
      adjust(r.home,r.hg,r.ag,score.hg,score.ag);
      adjust(r.away,r.ag,r.hg,score.ag,score.hg);
    }
    return {id,home:r.home,away:r.away,date:r.date,counts:r.counts,round:r.round,
      source:score?'edited':'historical',score:score??{hg:r.hg,ag:r.ag,regulation:r.regulation,kicks:r.kicks}};
  });
  for (const f of pack.scheduled??[]) {
    fixtures.push({...f,publishedPairing:true,publishedDate:pack.opening?.provisional.includes(f.home+'/'+f.away)?undefined:true,counts:true,source:'scheduled',id:matchId(key,[f.round,f.home,f.away].join('-'))});
  }
  if(pack.opening?.postponed){
    const f=pack.opening.postponed;
    fixtures.push({...f,publishedPairing:true,counts:true,source:'scheduled',id:matchId(key,[f.round,f.home,f.away].join('-'))});
  }
  for (const tie of pack.opening?[]:pack.ties??[]) {
    if (Array.isArray(tie)) {
      const [home,away]=tie;
      fixtures.push({home,away,publishedPairing:true,id:matchId(key,home+'-'+away),source:'scheduled',counts:true});
    } else {
      const draw=tie as {id:string;first:{club?:string};second:{club?:string}};
      if (draw.first.club && draw.second.club) fixtures.push({publishedPairing:true,id:matchId(key,draw.id),home:draw.first.club,
        away:draw.second.club,source:'scheduled',counts:true});
    }
  }
  const table = rows && Object.entries(rows).map(([club,row])=>({club,...row}))
    .sort((a,b)=>b.points-a.points || b.gd-a.gd || b.gf-a.gf || a.club.localeCompare(b.club));
  return {competition,season,clubs,fixtures,table,movements:[]};
}

export function editPreview(snapshot:Snapshot, pack:Pack, id:string, score:Score) {
  check(!snapshot.simulation && validScore(score),'Invalid score.');
  const result = pack.results.find(r=>id===matchId(seasonId(pack.competition,pack.season),r.id));
  check(result?.counts,'This result cannot be edited.');
  const edits = {...snapshot.edits};
  if (score.hg===result.hg && score.ag===result.ag) delete edits[id];
  else edits[id]=score;
  return {...snapshot,edits};
}

export function begin(snapshot:Snapshot, seed:number, settings:Settings, reserve:Club[]=[],eloPolicy?:State['options']['eloPolicy'],realRosters?:import('../engine/club/realRosters').RealRosters,substitutionPolicy?:State['options']['substitutionPolicy'],eligibilityPolicy?:State['options']['eligibilityPolicy'],suspensionPolicy?:State['options']['suspensionPolicy'],historicalCutoff?:string,domesticPolicy?:State['options']['domesticPolicy'],scoringPolicy?:State['options']['scoringPolicy'],russiaAccess?:State['options']['russiaAccess'],qualificationPolicy?:State['options']['qualificationPolicy'],reservePolicy?:State['options']['reservePolicy'],geographyPolicy?:State['options']['geographyPolicy'],compactReports?:true,resultPolicy?:State['options']['resultPolicy'],gapFillPolicy?:State['options']['gapFillPolicy'],movementPolicy?:State['options']['movementPolicy'],rivalryPolicy?:State['options']['rivalryPolicy'],survivalPolicy?:State['options']['survivalPolicy'],schedulePolicy?:State['options']['schedulePolicy']):Snapshot {
  check(!snapshot.simulation,'Simulation already started.');
  check(snapshot.packs.some(p=>hasFormat(p.competition,p.start)),'No playable competitions selected.');
  check(!Object.keys(requiredBackground(settings,snapshot.packs[0].start)).length,'Load the linked competitions before starting.');
  let state = engine.create(snapshot.packs,seed,settings,{reserve,...(schedulePolicy?{schedulePolicy}:{}),...(survivalPolicy?{survivalPolicy}:{}),...(rivalryPolicy?{rivalryPolicy}:{}),...(movementPolicy?{movementPolicy}:{}),...(compactReports?{compactReports}:{}),...(geographyPolicy?{geographyPolicy}:{}),...(reservePolicy?{reservePolicy}:{}),...(qualificationPolicy?{qualificationPolicy}:{}),...(russiaAccess?{russiaAccess}:{}),...(scoringPolicy?{scoringPolicy}:{}),...(domesticPolicy?{domesticPolicy}:{}),...(historicalCutoff?{historicalCutoff}:{}),...(resultPolicy?{resultPolicy}:{}),...(gapFillPolicy?{gapFillPolicy}:{}),...(eloPolicy?{eloPolicy}:{}),...(realRosters!==undefined?{realRosters}:{}),...(substitutionPolicy?{substitutionPolicy,gridPolicy:'adaptive-v1' as const}:{}),...(eligibilityPolicy?{eligibilityPolicy}:{}),...(suspensionPolicy?{suspensionPolicy}:{})});
  for (const pack of snapshot.packs) {
    for (const original of pack.results) {
      const score = snapshot.edits[matchId(seasonId(pack.competition,pack.season),original.id)];
      if (!score) continue;
      const match = engine.current(state,pack.competition).fixtures.find(f=>
        f.id===original.id);
      check(match,'Cannot map a historical edit to the simulation.');
      state=engine.apply(state,{type:'edit',competition:pack.competition,match:match.id,score},settings);
    }
  }
  // Share the immutable source packs with C2 inside the saved object graph.
  // IndexedDB structured clone preserves shared references.
  return {packs:state.packs as Pack[],edits:{},simulation:{version:state.version,state}};
}

// C2 may include an edition without a verified format. Retain the C0 totals
// and overlay the engine's edited historical scores for these read-only formats.
export function view(snapshot:Snapshot, pack:Pack) {
  if(!snapshot.simulation) return preview(pack,snapshot.edits);
  const e=engine.current(snapshot.simulation.state,pack.competition);
  if(snapshot.simulation.state.settings[pack.competition]==='database-only'||e.table || !pack.standings || e.season!==pack.season) return e;
  const edits:Record<string,Score>={};
  for(const f of e.fixtures) if(f.source==='edited' && f.score) {
    edits[matchId(seasonId(e.competition,e.season),f.id)]=f.score;
  }
  // A January fallback table contains scores that may still be playable.
  if(snapshot.simulation.state.options.resultPolicy&&snapshot.simulation.state.options.historicalCutoff!<pack.start)return e;
  return {...e,table:preview(pack,edits).table};
}
