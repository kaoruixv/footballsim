import {observationDistance,additionalPlayers,supplementalName} from '../data/selections'
import {simulationRules} from './simulationContext'
import type {ActivePlayer,CompetitionType,HistoricalPlayer,Match,Nation,PlayerPosition,Tournament} from '../types'
import {seniorName} from '../data/players'
import aliases from '../data/historical/nationalAliases.csv?raw';
import {getPlayerIndex} from '../data/players';
import { getNationNamePool } from '../data/nationNamePools';
import { EASTERN_BLOC_STATE_AMATEUR_IDS, getOlympicEligibilityRule } from './rules';

// The first selected spelling wins, preserving World Cup priority and the original save IDs.
// Club-only sessions and the launcher do not resolve national identities.
// Publish the lookup only after validating every source row.
let playerAliases:Map<string,string>|undefined
function readAliases(){
  const index=new Map<string,string>()
  for(const line of aliases.trim().split(/\r?\n/).slice(1)){
    const [alias,canonical]=line.split(',')
    if(!alias||!canonical||index.has(alias))throw Error('Invalid national alias '+alias)
    index.set(alias,canonical)
  }
  return index
}

export const FIRST_GENERATED_YEAR=2031
export function fixtureYear(match:{fixtureDate?:string;matchYear?:number},edition:number){
  return Number(match.fixtureDate?.slice(0,4))||match.matchYear||edition
}

// Imported objects cannot grant themselves eligibility. Only the local, dated
// catalogue query issues national players. Workers rebuild them from team IDs.
export function createRosterRegistry(){
  const issued=new WeakMap<ActivePlayer,{team:string;year:number;id:string;name:string;position:string;real:boolean;origin?:string;birth?:string;source?:string}>()
  function registerRoster(team:string,year:number,players:ActivePlayer[]){
    for(const p of players){
      if(year<FIRST_GENERATED_YEAR&&!eligibleIdentity(p))throw Error('Synthetic national player '+p.id)
      issued.set(p,{team,year,id:p.id,name:p.name,position:p.position,real:p.isReal,origin:p.originNationId,birth:p.birthDate,source:p.source})
    }
    return players
  }
  function eligibleIdentity(p:ActivePlayer){
    return p.isReal && (p.source==='documented'||p.source==='reconstructed') &&
      !!p.name && (seniorName(p.id)??supplementalName(p.id))===p.name &&
      !/^(db_|gen_|amateur_|olpro_|u23(?:oa)?_)|\/cover\//.test(p.id)
  }

  function issuedFor(p:ActivePlayer,team:string,year:number){
      const row=issued.get(p)
      return row&&row.team===team&&row.year===year&&row.id===p.id&&row.name===p.name&&row.position===p.position&&
        row.origin===p.originNationId&&row.birth===p.birthDate&&row.source===p.source&&row.real===p.isReal&&(year>=FIRST_GENERATED_YEAR||eligibleIdentity(p))
  }

  return {registerRoster,issuedFor}
}
const catalogue=createRosterRegistry()
export const catalogueIssuedFor=catalogue.issuedFor

export const NEWGEN_START_YEAR = FIRST_GENERATED_YEAR;

let activePlayerRatingOffsets: Record<string, number> = {};

export function getActivePlayerRatingOffsets(){
  return simulationRules()?.ratings ?? activePlayerRatingOffsets;
}

export function setActivePlayerRatingOffsets(offsets: Record<string, number> = {}): void {
  activePlayerRatingOffsets = offsets;
}

// If the debut is unknown, bound selection by recorded appearances without claiming a debut.
function careerStart(player: HistoricalPlayer): number {
  return player.internationalCareer?.debutYear ?? player.capYears?.[0] ?? player.eraStart;
}

function careerEnd(player: HistoricalPlayer): number {
  if (player.internationalCareer?.finalCapYear !== undefined) return player.internationalCareer.finalCapYear;
  if (!player.internationalCareer?.debutYear && player.capYears?.length) return player.capYears.at(-1)!;
  return Math.max(
    player.eraEnd, player.internationalCareer?.debutYear ?? player.eraStart,
    player.capYears?.at(-1) ?? player.eraEnd,
  );
}

function isWithinCareer(player: HistoricalPlayer, year: number): boolean {
  return !player.worldCupOnly && !player.uncapped && year >= careerStart(player) && year <= careerEnd(player);
}

// Completed editions are immutable snapshots. A corrected result produces
// a new object. Index actual fixture years (including spillovers and replays)
// without changing their iteration order or retaining old timelines.
const archivedMatches = new WeakMap<Tournament,Map<number, Match[]>>();
function ratingMatches(t:Tournament,year:number){
  const cached=archivedMatches.get(t);
  if(cached) return cached.get(year)??[];
  const allMatches = [
    ...(t.qualificationZones ?? []).flatMap((z) => [
      ...(z.completedRounds ?? []).flatMap((r) => r.groups.flatMap((g) => g.matches)),
      ...z.groups.flatMap((g) => g.matches),
    ]),
    ...(t.playoffMatches ?? []),
    ...(t.firstStageGroups ?? []).flatMap((g) => g.matches),
    ...t.groups.flatMap((g) => g.matches),
    ...t.knockoutMatches,
  ].flatMap(m=>m.replay?[m,m.replay]:[m]);
  if(t.status!=='FINISHED') return allMatches;
  const years=new Map<number,Match[]>();
  for(const match of allMatches){
    const y=fixtureYear(match,t.year);
    const list=years.get(y);
    if(list) list.push(match);
    else years.set(y,[match]);
  }
  archivedMatches.set(t,years);
  return years.get(year)??[];
}

export function computeAnnualPlayerRatingUpdates(
  tournaments: Tournament[],
  year: number,
  prevOffsets: Record<string, number> = {}
): Record<string, number> {
  const perfByKey = new Map<string, number>();
  const addPerf = (nationId: string | undefined, name: string | undefined, pts: number,id?:string) => {
    if (!nationId || !name) return;
    const key = id ?? `${nationId}::${name.trim().toLowerCase()}`;
    perfByKey.set(key, (perfByKey.get(key) ?? 0) + pts);
  };

  for (const t of tournaments) {
    for (const m of ratingMatches(t,year)) {
      if (!m.played || m.sharedFrom || fixtureYear(m,t.year) !== year) continue;
      for (const g of m.goals ?? []) {
        if(g.teamOnly||g.isOwnGoal) continue;
        addPerf(g.teamId, g.scorerName, 1.0,g.scorerId);
        if (g.assistName) addPerf(g.teamId, g.assistName, 0.6,g.assistId);
      }
      if (m.stats?.manOfTheMatch?.name && m.stats.manOfTheMatch.teamId) {
        addPerf(m.stats.manOfTheMatch.teamId, m.stats.manOfTheMatch.name, 1.4,m.stats.manOfTheMatch.playerId);
      }
    }
  }

  const nextOffsets: Record<string, number> = { ...prevOffsets };
  for (const hp of getPlayerIndex().players) {
    if (hp.source==='placeholder'||!isWithinCareer(hp, year)) continue;
    const key = `${hp.nationId}::${hp.name.trim().toLowerCase()}`;
    const perf = (perfByKey.get(hp.id)??0)+(perfByKey.get(key)??0);
    const cur = nextOffsets[hp.id] ?? 0;
    let delta = 0;
    if (perf >= 4.0) delta = 2;
    else if (perf >= 1.5) delta = 1;
    else if (year >= careerEnd(hp) - 1 && perf === 0 && cur > -2) delta = -1;

    if (delta !== 0) {
      const clamped = Math.max(-5, Math.min(5, cur + delta));
      if (clamped === 0) delete nextOffsets[hp.id];
      else nextOffsets[hp.id] = clamped;
    }
  }
  return nextOffsets;
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seedStr: string): () => number {
  let a = hashStr(seedStr) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeCareerCurveRating(hp: HistoricalPlayer, year: number): number {
  const start = careerStart(hp);
  const span = careerEnd(hp) - start;
  if (span < 6) return hp.rating;
  const t = Math.max(0, Math.min(1, (year - start) / span));
  let earlyPenalty = 0;
  if (t < 0.2) {
    earlyPenalty = Math.round(((0.2 - t) / 0.2) * Math.min(7, span * 0.35));
  }
  let latePenalty = 0;
  if (t > 0.68) {
    const maxDecline = hp.position === 'GK' ? Math.min(5, span * 0.28) : Math.min(11, span * 0.5);
    latePenalty = Math.round(((t - 0.68) / 0.32) * maxDecline);
  }
  return Math.max(45, hp.rating - earlyPenalty - latePenalty);
}

const TARGET_QUOTAS: Record<PlayerPosition, number> = {
  GK: 1,
  DF: 4,
  MF: 5,
  FW: 6,
};

export const olympicCutoff=(year:number)=>year===1992?'1969-08-01':String((year===2021?2020:year)-23)+'-01-01';

// Keep source-order ties stable even for unions that list one member twice.
let playerOrder:Map<HistoricalPlayer,number>|undefined;
function playerPool(nation:Nation){
  const {players,byNation:playersByNation}=getPlayerIndex();
  if(!nation.constituentIds?.length) return playersByNation.get(nation.id) ?? [];
  const order=playerOrder??=new Map(players.map((player,i)=>[player,i]));
  const members=new Set([nation.id,...nation.constituentIds]);
  return Array.from(members).flatMap(id=>playersByNation.get(id)??[])
    .sort((a,b)=>order.get(a)!-order.get(b)!);
}

// Cache the ordered candidates only. Build a fresh squad using the caller's
// suspensions, ratings, Olympic rules and generated replacements each time.
const candidates = new Map<string, {eligible: HistoricalPlayer[]; nationPool: HistoricalPlayer[]}>();
// Squad membership changes each season. Historical spellings do not. Share
// the lookup by source pool, including distinct pools for different unions.
const aliasesByPool = new WeakMap<HistoricalPlayer[],Map<string,string[]>>();
function suspendedIdentities(nation: Nation, nationPool: HistoricalPlayer[]) {
  const known=aliasesByPool.get(nationPool);
  if(known)return known;
  const identities = new Map<string, string[]>();
  for (const p of nationPool) {
    const id = canonicalPlayerId(p.id);
    for (const team of p.nationId === nation.id ? [nation.id] : [nation.id, p.nationId]) {
      const name = team + '::' + p.name;
      const ids = identities.get(name);
      if (ids) ids.push(id);
      else identities.set(name, [id]);
    }
  }
  aliasesByPool.set(nationPool,identities);
  return identities;
}

const LAST_SENIOR_SEASON=2026
function carrySeniorPool(year:number,type?:CompetitionType){
  return year>LAST_SENIOR_SEASON&&year<FIRST_GENERATED_YEAR&&type!=='OLYMPICS'
}

function squadCandidates(nation: Nation, year: number, competitionType?: CompetitionType): {eligible:HistoricalPlayer[];nationPool:HistoricalPlayer[]} {
  const key = JSON.stringify([nation.id, nation.constituentIds, year, competitionType]);
  const cached = candidates.get(key);
  if (cached) return cached;
  // Reuse the last senior pool, including reserves, never a tournament-only
  // or saved XI. Resolve the roster again for this fixture and its bans.
  if(carrySeniorPool(year,competitionType)){
    const base=squadCandidates(nation,LAST_SENIOR_SEASON)
    // Retired spellings can already be absent from the 2026 selection.
    const ended=new Set(base.nationPool.filter(p=>
      (p.internationalCareer?.finalCapYear??Infinity)<year
    ).map(p=>canonicalPlayerId(p.id)))
    const result={nationPool:base.nationPool,eligible:base.eligible.filter(p=>!ended.has(canonicalPlayerId(p.id)))}
    if(candidates.size>=768)candidates.clear()
    candidates.set(key,result)
    return result
  }
  const historical=playerPool(nation)
  const nationPool=[...historical,...additionalPlayers(
    [...new Set([nation.id,...nation.constituentIds??[]])],year,competitionType==='OLYMPICS')];
  const worldCupSquad=(p:HistoricalPlayer)=>p.observations?.[year];
  const capped=(p:HistoricalPlayer)=>p.capYears?.includes(year) ||
    p.internationalCareer?.debutYear===year || p.internationalCareer?.finalCapYear===year;
  const evidenceTier=(p:HistoricalPlayer)=>!('years' in p)?0:
    competitionType!=='OLYMPICS'&&(p.id.startsWith('pr_')||p.id.startsWith('ol'))?2:1
  const rosterEvidence=(p:HistoricalPlayer)=>(competitionType==='WORLD_CUP'&&worldCupSquad(p)?2:0)+
    (competitionType!=='OLYMPICS'&&capped(p)?1:0);
  // Olympic selection has its own age and amateur rules. Senior caps do not bound it.
  const available=(p:HistoricalPlayer)=>{
    if(p.source==='placeholder'||p.id.startsWith('db_'))return false
    const association=p.internationalCareer?.capNationId
    if(association&&association!==nation.id&&!nation.constituentIds?.includes(association))return false
    // Olympic projections still need age evidence for the actual Games.
    if(year>LAST_SENIOR_SEASON&&year<FIRST_GENERATED_YEAR){
      if(!p.birthDate||year-Number(p.birthDate.slice(0,4))>(p.position==='GK'?40:36))return false
    }
    // A year of birth alone cannot establish Olympic eligibility.
    if(p.birthDate&&year<Number(p.birthDate.slice(0,4))+14)return false
    if(p.uncapped&&!worldCupSquad(p))return false
    if('years' in p)return true
    if (competitionType==='WORLD_CUP' && worldCupSquad(p)) return true;
    if (competitionType==='OLYMPICS') return !p.worldCupOnly && p.eraStart<=year && year<=p.eraEnd &&
      (!p.internationalCareer?.finalCapYear||year<=p.internationalCareer.finalCapYear);
    return isWithinCareer(p,year);
  };
  const eligible=nationPool.filter(p=>
    p.id!=='fcls_bra_ronaldo' &&
    available(p)
  ).sort((a,b)=>evidenceTier(a)-evidenceTier(b) ||
    observationDistance(a,year)-observationDistance(b,year) ||
    rosterEvidence(b)-rosterEvidence(a) ||
    computeCareerCurveRating(b,year)-computeCareerCurveRating(a,year));
  const result = {eligible, nationPool};
  if (candidates.size >= 768) candidates.clear();
  candidates.set(key, result);
  return result;
}

// Generated players recur across many fixtures. Share just their immutable
// strings, never their changing ratings, selection or availability.
const generatedText=new Map<string,string>();
const nameKey = (name:string) => name.normalize('NFKD').toLowerCase().replace(/ð/g,'d').replace(/ı/g,'i').replace(/ł/g,'l').replace(/ø/g,'o').replace(/[^\p{L}\p{N}]/gu,'');
const cachedNames=new WeakMap<HistoricalPlayer,string>()
function canonicalName(player:HistoricalPlayer){
  let name=cachedNames.get(player)
  if(name===undefined){
    name=nameKey(player.name)
    cachedNames.set(player,name)
  }
  return name
}
function playerText(value:string){
  const prior=generatedText.get(value);
  if(prior!==undefined)return prior;
  if(generatedText.size>=8192)generatedText.clear();
  generatedText.set(value,value);
  return value;
}

export function getSquadForNation(
  nation: Nation,
  year: number,
  competitionType?: CompetitionType,
  ratingOffsets: Record<string, number> = getActivePlayerRatingOffsets(),
  suspendedKeys?: Set<string>
): ActivePlayer[] {
  return resolveNation(nation,year,competitionType,ratingOffsets,suspendedKeys,false)
}

// A ban or omission can admit a reserve outside the first 25. Verify saved
// appearances against the dated catalogue, not today's preferred 25.
export function datedIdentities(nation:Nation,year:number,type?:CompetitionType){
  return new Map(datedRoster(nation,year,type).map(p=>[p.id,p.name]))
}

export function datedRoster(nation:Nation,year:number,type?:CompetitionType){
  return resolveNation(nation,year,type,{},undefined,true)
}
// A member association playing in its own right keeps its players. If
// two unions claim the same third association, neither may use it here.
export function fixtureAssociation(nation:Nation,rival?:Nation){
  if(!nation.constituentIds?.length||!rival)return nation
  const members=nation.constituentIds.filter(id=>id!==rival.id&&!rival.constituentIds?.includes(id))
  return members.length===nation.constituentIds.length?nation:{...nation,constituentIds:members}
}

export function canonicalPlayerId(id:string){
  return (playerAliases??=readAliases()).get(id)??id
}

function resolveNation(nation:Nation,year:number,competitionType:CompetitionType|undefined,
    ratingOffsets:Record<string,number>,suspendedKeys:Set<string>|undefined,evidenceOnly:boolean):ActivePlayer[]{
  const worldCupSquad=(p:HistoricalPlayer)=>p.observations?.[year];
  const capped=(p:HistoricalPlayer)=>p.capYears?.includes(year) ||
    p.internationalCareer?.debutYear===year || p.internationalCareer?.finalCapYear===year;
  if(!Number.isInteger(year)||year<1904)return []
  const {eligible, nationPool} = squadCandidates(nation, year, competitionType);
  // Include aliases even when a suspended spelling falls outside this year's pool.
  const suspendedIds = new Set<string>();
  if(suspendedKeys?.size){
    const identities=suspendedIdentities(nation,nationPool);
    for(const key of suspendedKeys){
      for(const id of identities.get(key)??[])suspendedIds.add(id);
    }
  }
  const matchingRealRaw = suspendedIds.size
    ? eligible.filter(p => !suspendedIds.has(canonicalPlayerId(p.id)))
    : eligible;
  const olRule=competitionType==='OLYMPICS'?getOlympicEligibilityRule(year):null;
  const cutoff=olympicCutoff(year);
  const youth=olRule?.mode==='U23_ONLY'||olRule?.mode==='U23_PLUS_3';
  const overAge=(p:HistoricalPlayer)=>youth && !!p.birthDate && p.birthDate<cutoff;
  let matchingReal=matchingRealRaw;
  let ratingOffset=0, wildcards=0;
  let idPrefix='gen';
  if(olRule?.mode==='AMATEUR_ONLY'){
    if(!olRule.easternBlocStateAmateur||!EASTERN_BLOC_STATE_AMATEUR_IDS.has(nation.id)){
      matchingReal=matchingRealRaw.filter(p=>p.id.startsWith('ol'+year+'_'));ratingOffset=-7;idPrefix='amateur';
    }
  } else if(olRule?.mode==='NON_WC_PROS' && ['UEFA','CONMEBOL'].includes(nation.confederation)){
    matchingReal=matchingRealRaw.filter(p=>p.id.startsWith('ol'+year+'_')||p.sourceId && !p.olympicExclusions?.includes(year));
    ratingOffset=-5;idPrefix='olpro';
  } else if(youth){
    // Unknown ages cannot qualify as youth, including through bench selection.
    matchingReal=matchingRealRaw.filter(p=>p.birthDate && (!overAge(p)||olRule!.maxSeniorStars>0));
    ratingOffset=year===1992?-6:-5;idPrefix=year===1992?'u23':'u23oa';
  }

  // The recorded Olympic roster has priority over hypothetical selections.
  if(olRule)matchingReal=[...matchingReal].sort((a,b)=>Number(b.id.startsWith('ol'+year+'_'))-Number(a.id.startsWith('ol'+year+'_')))

  if(evidenceOnly&&year<NEWGEN_START_YEAR)return matchingReal.map(p=>({
    id:p.id,name:p.name,position:worldCupSquad(p)??p.position,overAge:overAge(p),isReal:p.source==='reconstructed'||p.source==='documented',rating:p.rating,source:carrySeniorPool(year,competitionType)?'reconstructed' as const:p.source
  }))
  const squad: ActivePlayer[] = [];
  const counts: Record<PlayerPosition, number> = { GK: 0, DF: 0, MF: 0, FW: 0 };
  const usedIds = new Set<string>();
  const usedNames = new Set<string>();
  const canonicalNames = new Set<string>();


  const pushRealPlayer = (hp: HistoricalPlayer) => {
    if(overAge(hp)&&wildcards>=olRule!.maxSeniorStars)return false;
    const identity = canonicalPlayerId(hp.id);
    const canonical = canonicalName(hp);
    if(hp.birthDate&&squad.some(other=>other.birthDate===hp.birthDate&&
      (other.originNationId??nation.id)===hp.nationId&&
      nameKey(other.name.split(' ').at(-1)!)===nameKey(hp.name.split(' ').at(-1)!)))return false;
    if (usedIds.has(identity) || canonicalNames.has(canonical) || squad.length >= 25) return false;
    usedIds.add(identity);
    usedNames.add(hp.name);
    canonicalNames.add(canonical);
    if(overAge(hp))wildcards++;
    const position=competitionType==='WORLD_CUP'?worldCupSquad(hp)??hp.position:hp.position;
    counts[position]++;
    const dynOffset = ratingOffsets[hp.id] ?? 0;
    const curvedRating = computeCareerCurveRating(hp, year);
    const baseRating = ratingOffset < 0 ? Math.max(50, curvedRating + ratingOffset) : curvedRating;
    squad.push({
      id: hp.id,
      name: hp.name,
      position, birthDate:hp.birthDate, sourceId:hp.sourceId, overAge:overAge(hp),
      internationalCareer:hp.internationalCareer,
      uncapped:hp.uncapped,
      worldCupOnly:hp.worldCupOnly,
      lastRecordedCapYear:hp.capYears?.at(-1),
      recordedYearsWithoutDebut:hp.internationalCareer?.debutYear===undefined ? hp.capYears : undefined,
      source:carrySeniorPool(year,competitionType)?'reconstructed':worldCupSquad(hp)||capped(hp)||('years' in hp && Array.isArray(hp.years) && hp.years.includes(year))?'documented':hp.source,
      rating: Math.max(45, Math.min(97, baseRating + dynOffset)),
      // Bulk db_ rows are synthetic squad fillers, not verified historical players.
      isReal: hp.source==='reconstructed'||hp.source==='documented',
      originNationId: hp.nationId !== nation.id ? hp.nationId : undefined,
    });
    return true;
  };

  if(youth && olRule.maxSeniorStars && !matchingReal.some(p=>p.position==='GK' && !overAge(p))){
    const keeper=matchingReal.find(p=>p.position==='GK')
    if(keeper)pushRealPlayer(keeper)
  }
  for (const hp of matchingReal) {
    // Supplements fill actual gaps. Leave established full historical selections intact.
    if(!olRule && 'years' in hp && squad.length>=23 && counts.GK>=2 && squad.length-counts.GK>=10)break
    if (squad.length >= 25) break;
    const recordedPosition = competitionType === 'WORLD_CUP' ? worldCupSquad(hp) : undefined;
    const pos = recordedPosition ?? hp.position;
    // Official World Cup squads can exceed the simulation's outfield position quotas.
    const belowPositionLimit = pos === 'GK' ? counts.GK < 3 : recordedPosition !== undefined || counts[pos] < 9;
    if (belowPositionLimit && (pos==='GK'||squad.length<25-Math.max(0,2-counts.GK))) {
      pushRealPlayer(hp);
    }
  }

  const order: Record<PlayerPosition, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };
  const sortSquad = (list: ActivePlayer[]) =>
    list.sort((a, b) => {
      if (order[a.position] !== order[b.position]) return order[a.position] - order[b.position];
      return b.rating - a.rating;
    });

  if(year<NEWGEN_START_YEAR)return catalogue.registerRoster(nation.id,year,sortSquad(squad))

  if(!(year>=NEWGEN_START_YEAR))throw Error('Early national name generation')
  const epoch = Math.floor(year / 8);
  const rng = createRng(`${nation.id}_${epoch}_${idPrefix}`);
  const pool = getNationNamePool(nation.id, nation.namePool);
  const baseOvr = Math.max(
    52,
    Math.min(88, Math.round(55 + (nation.elo - 1200) * 0.036 + ratingOffset))
  );

  const minSquadTarget=year<1970?12:year>=2018?19:16;
  const targets={...TARGET_QUOTAS,GK:year>=1970?2:1,DF:year>=2018?6:4};
  const positions: PlayerPosition[] = ['GK', 'DF', 'MF', 'FW'];
  for (const pos of positions) {
    while (counts[pos]<targets[pos] && (squad.length<minSquadTarget || (pos==='GK' && counts.GK<targets.GK) || (pos!=='GK' && squad.length-counts.GK<10))) {
      let fullName = '';
      for (let attempt = 0; attempt < 10; attempt++) {
        const fn = pool.first[Math.floor(rng() * pool.first.length)];
        const ln = pool.last[Math.floor(rng() * pool.last.length)];
        const candidate = `${fn} ${ln}`;
        if (!usedNames.has(candidate) && !suspendedKeys?.has(nation.id+"::"+candidate)) {
          fullName = candidate;
          break;
        }
      }
      if (!fullName) {
        const base=`${pool.first[0]} ${pool.last[squad.length % pool.last.length]}`;
        fullName=base;
        for(let suffix=2;usedNames.has(fullName)||suspendedKeys?.has(nation.id+'::'+fullName);suffix++) fullName=base+' '+suffix;
      }
      usedNames.add(fullName);
      counts[pos]++;
      const variance = Math.round((rng() - 0.45) * 8);
      const rating = Math.max(50, Math.min(89, baseOvr + variance));
      squad.push({
        id: playerText(`${idPrefix}_${nation.id}_${epoch}_${squad.length}`),
        name: playerText(fullName),
        position: pos,
        rating,
        isReal: false, source:'generated',
        birthDate:youth?String((year===2021?2020:year)-18-squad.length%5)+'-01-01':undefined,
      });
    }
  }

  return catalogue.registerRoster(nation.id,year,sortSquad(squad));
}
