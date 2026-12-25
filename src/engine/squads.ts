import {additionalPlayers,observationDistance} from '../data/selections'
import {FIRST_GENERATED_YEAR,hasStartingXI,possessionShift} from './management'
import {onPitch, buildLineup, addExtra, outfieldPlayers, type MatchLineup} from './lineups'
export {onPitch,changeRules,type MatchLineup} from './lineups'
import {simulationRandom,simulationRules} from './simulationContext';
import {estimatedXg, possession as possessionShare} from './metrics';
import {
  ActivePlayer,
  PenaltyKick,
  CompetitionType,
  GoalEvent,
  HistoricalPlayer,
  Match,
  MatchStats,
  Nation,
  PlayerPosition,
  Tournament,
} from '../types';
import aliases from '../data/historical/internationalPlayerAliases.json';
import {getPlayerIndex} from '../data/players';
import { getNationNamePool } from '../data/nationNamePools';
import { EASTERN_BLOC_STATE_AMATEUR_IDS, getOlympicEligibilityRule } from './rules';

// The first selected spelling wins, preserving World Cup priority and the original save IDs.
const playerAliases = new Map(Object.entries(aliases));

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
    const y=match.matchYear??t.year;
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
      if (!m.played || m.sharedFrom || (m.matchYear ?? t.year) !== year) continue;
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
    if (!isWithinCareer(hp, year)) continue;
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

function createRng(seedStr: string): () => number {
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
const candidates = new Map<string, {eligible: HistoricalPlayer[]; identities: Map<string, string[]>}>();
function squadCandidates(nation: Nation, year: number, competitionType?: CompetitionType) {
  const key = JSON.stringify([nation.id, nation.constituentIds, year, competitionType]);
  const cached = candidates.get(key);
  if (cached) return cached;
  const historical=playerPool(nation)
  const nationPool=[...historical,...additionalPlayers(
    [...new Set([nation.id,...nation.constituentIds??[]])],year,competitionType==='OLYMPICS')];
  const worldCupSquad=(p:HistoricalPlayer)=>p.observations?.[year];
  const capped=(p:HistoricalPlayer)=>p.capYears?.includes(year) ||
    p.internationalCareer?.debutYear===year || p.internationalCareer?.finalCapYear===year;
  // The representative squads include amateurs and pre-debut club
  // selections. Never prefer them over an eligible senior international.
  const evidenceTier=(p:HistoricalPlayer)=>!('years' in p)?0:
    competitionType!=='OLYMPICS'&&(p.id.startsWith('pr_')||p.id.startsWith('ol'))?2:1
  const rosterEvidence=(p:HistoricalPlayer)=>(competitionType==='WORLD_CUP'&&worldCupSquad(p)?2:0)+
    (competitionType!=='OLYMPICS'&&capped(p)?1:0);
  // Olympic selection has its own age and amateur rules. Senior caps do not bound it.
  const available=(p:HistoricalPlayer)=>{
    if(p.source==='placeholder'||p.id.startsWith('db_'))return false
    if('years' in p)return true
    if (competitionType==='WORLD_CUP' && worldCupSquad(p)) return true;
    if (competitionType==='OLYMPICS') return !p.worldCupOnly && p.eraStart<=year && year<=p.eraEnd;
    return isWithinCareer(p,year);
  };
  const eligible=nationPool.filter(p=>
    p.id!=='fcls_bra_ronaldo' &&
    available(p)
  ).sort((a,b)=>evidenceTier(a)-evidenceTier(b) ||
    observationDistance(a,year)-observationDistance(b,year) ||
    rosterEvidence(b)-rosterEvidence(a) ||
    computeCareerCurveRating(b,year)-computeCareerCurveRating(a,year));
  const identities = new Map<string, string[]>();
  for (const p of nationPool) {
    const id = playerAliases.get(p.id) ?? p.id;
    for (const team of p.nationId === nation.id ? [nation.id] : [nation.id, p.nationId]) {
      const name = team + '::' + p.name;
      const ids = identities.get(name);
      if (ids) ids.push(id);
      else identities.set(name, [id]);
    }
  }
  const result = {eligible, identities};
  if (candidates.size >= 768) candidates.clear();
  candidates.set(key, result);
  return result;
}

export function getSquadForNation(
  nation: Nation,
  year: number,
  competitionType?: CompetitionType,
  ratingOffsets: Record<string, number> = getActivePlayerRatingOffsets(),
  suspendedKeys?: Set<string>
): ActivePlayer[] {
  const worldCupSquad=(p:HistoricalPlayer)=>p.observations?.[year];
  const capped=(p:HistoricalPlayer)=>p.capYears?.includes(year) ||
    p.internationalCareer?.debutYear===year || p.internationalCareer?.finalCapYear===year;
  const {eligible, identities} = squadCandidates(nation, year, competitionType);
  // Include aliases even when a suspended spelling falls outside this year's pool.
  const suspendedIds = new Set<string>();
  for (const key of suspendedKeys ?? []) {
    for (const id of identities.get(key) ?? []) suspendedIds.add(id);
  }
  const matchingRealRaw = suspendedIds.size
    ? eligible.filter(p => !suspendedIds.has(playerAliases.get(p.id) ?? p.id))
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

  const squad: ActivePlayer[] = [];
  const counts: Record<PlayerPosition, number> = { GK: 0, DF: 0, MF: 0, FW: 0 };
  const usedIds = new Set<string>();
  const usedNames = new Set<string>();
  const canonicalNames = new Set<string>();
  const nameKey = (name:string) => name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');

  const pushRealPlayer = (hp: HistoricalPlayer) => {
    if(overAge(hp)&&wildcards>=olRule!.maxSeniorStars)return false;
    const identity = playerAliases.get(hp.id) ?? hp.id;
    const canonical = nameKey(hp.name);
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
      source:worldCupSquad(hp)||capped(hp)||('years' in hp && Array.isArray(hp.years) && hp.years.includes(year))?'documented':hp.source,
      rating: Math.max(45, Math.min(97, baseRating + dynOffset)),
      // Bulk db_ rows are synthetic squad fillers, not verified historical players.
      isReal: !hp.id.startsWith('db_'),
      originNationId: hp.nationId !== nation.id ? hp.nationId : undefined,
    });
    return true;
  };

  // Reserve one overage place when every eligible keeper needs it.
  // Otherwise the first three senior outfield picks can strand a full XI.
  if (youth && olRule.maxSeniorStars && !matchingReal.some(p=>p.position==='GK' && !overAge(p))) {
    const keeper=matchingReal.find(p=>p.position==='GK');
    if(keeper)pushRealPlayer(keeper);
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

  if(year<NEWGEN_START_YEAR)return sortSquad(squad)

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
        id: `${idPrefix}_${nation.id}_${epoch}_${squad.length}`,
        name: fullName,
        position: pos,
        rating,
        isReal: false, source:'generated',
        birthDate:youth?String((year===2021?2020:year)-18-squad.length%5)+'-01-01':undefined,
      });
    }
  }

  return sortSquad(squad);
}

export function pickWeightedPlayer(
  squad: ActivePlayer[],
  mode: 'SCORER' | 'ASSISTER',
  excludeName?: string
): ActivePlayer {
  const candidates = outfieldPlayers(squad).filter(p=>p.name!==excludeName);
  if(!candidates.length)throw new Error('No eligible outfield player')
  const list = candidates;
  const weights = list.map((p) => {
    const posMult =
      mode === 'SCORER'
        ? p.position === 'FW'
          ? 5.0
          : p.position === 'MF'
            ? 2.2
            : 0.55
        : p.position === 'MF'
          ? 4.4
          : p.position === 'FW'
            ? 2.4
            : 1.2;
    const ratingMult = Math.pow(Math.max(1, estimatedSkill(p,mode==='SCORER'?'finishing':'creation') - 45) / 30, 1.7);
    const starBoost = p.isReal ? 1.8 : 1.0;
    return posMult * ratingMult * starBoost;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = simulationRandom() * total;
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r <= 0) return list[i];
  }
  return list[list.length - 1];
}

export function openPlayGoal(teamId:string, minute:number, available:ActivePlayer[], ownGoalBy?:string):GoalEvent {
  const scorer=ownGoalBy?available[Math.floor(simulationRandom()*available.length)]:pickWeightedPlayer(available,'SCORER');
  const assist=!ownGoalBy&&simulationRandom()<.76?pickWeightedPlayer(available,'ASSISTER',scorer.name):undefined;
  return {teamId,minute,scorerName:scorer.name,scorerId:scorer.id,isReal:scorer.isReal,
    isOwnGoal:ownGoalBy?true:undefined,responsibleTeamId:ownGoalBy,assistName:assist?.name,assistId:assist?.id};
}

export function generateMatchGoals(
  homeNation: Nation,
  awayNation: Nation,
  homeScore: number,
  awayScore: number,
  wentToExtraTime: boolean,
  year: number,
  competitionType?: CompetitionType,
  suspendedKeys?: Set<string>
): GoalEvent[] {
  const homeSquad = getSquadForNation(homeNation, year, competitionType,undefined,suspendedKeys);
  const awaySquad = getSquadForNation(awayNation, year, competitionType,undefined,suspendedKeys);
  if(!hasStartingXI(homeSquad)||!hasStartingXI(awaySquad))return []
  const goals: GoalEvent[] = [];
  const maxMin = wentToExtraTime ? 120 : 90;

  const pushGoals = (count: number, squad: ActivePlayer[], teamId: string) => {
    for (let i = 0; i < count; i++) {
      const scorer = pickWeightedPlayer(squad, 'SCORER');
      const minute = Math.max(1, Math.min(maxMin, Math.floor(simulationRandom() * maxMin) + 1));
      const hasAssist = squad.length > 1 && simulationRandom() < 0.76;
      const assister = hasAssist ? pickWeightedPlayer(squad, 'ASSISTER', scorer.name) : undefined;
      goals.push({
        minute,
        scorerName: scorer.name, scorerId:scorer.id,
        assistName: assister && assister.name !== scorer.name ? assister.name : undefined,
        teamId,
        isReal: scorer.isReal,
      });
    }
  };

  pushGoals(homeScore, homeSquad, homeNation.id);
  pushGoals(awayScore, awaySquad, awayNation.id);

  return goals.sort((a, b) => a.minute - b.minute);
}

export function estimatedSkill(player: ActivePlayer, skill: string): number {
  const variation = createRng(player.id + '/' + skill)() * 8 - 4;
  return Math.max(1, Math.min(99, player.rating + variation));
}

export function kickOrder(players:ActivePlayer[]) {
  const keeper=players.filter(p=>p.position==='GK').sort((a,b)=>b.rating-a.rating)[0];
  const out=players.filter(p=>p.position!=='GK').sort((a,b)=>b.rating-a.rating).slice(0,10);
  return [...out,...(keeper?[keeper]:[])].sort((a,b)=>estimatedSkill(b,'penalties')-estimatedSkill(a,'penalties'));
}

// A separate regular-penalty model: overall ability is only one input; the
// deterministic specialist variation and positional prior are modeled, not sourced.
export function regularPenaltySkill(player:ActivePlayer) {
  const natural=('natural' in player ? player.natural : player.position) as PlayerPosition;
  const prior=natural==='FW'?6:natural==='MF'?3:natural==='GK'?-12:0;
  const variation=createRng(player.id+'/regular-penalties')()*20-10;
  return Math.max(1,Math.min(99,70+(player.rating-70)*.5+prior+variation));
}

export function regularPenaltyTaker(attackers:ActivePlayer[], designated?:string) {
  const explicit=designated?attackers.find(p=>p.id===designated):undefined;
  if(explicit)return explicit;
  return outfieldPlayers(attackers).sort((a,b)=>regularPenaltySkill(b)-regularPenaltySkill(a))[0];
}

export function penaltyKick(teamId: string, attackers: ActivePlayer[], defenders: ActivePlayer[], index: number,
  regular?:{designated?:string}): PenaltyKick {
  const order=regular?[]:kickOrder(attackers);
  const taker = regular?regularPenaltyTaker(attackers,regular.designated):order[index % order.length];
  return takePenalty(teamId,taker,defenders,undefined,regular!==undefined);
}

export function takePenalty(teamId:string,taker:ActivePlayer,defenders:ActivePlayer[],convert?:boolean,regular=false):PenaltyKick{
  const keeper = defenders.find(p=>p.position==='GK');
  if(!keeper||!taker)throw new Error('Missing eligible kicker or goalkeeper');
  const accuracy = regular?regularPenaltySkill(taker):estimatedSkill(taker,'penalties');
  const onTarget = Math.min(.98,.91 + (accuracy-75)*.002);
  const saveChance = Math.max(.05,Math.min(.48,.17 + (estimatedSkill(keeper,'saving')-accuracy)*.007));
  // For a fixed non-goal, sample saved versus wide using their relative probabilities.
  const outcome=convert===undefined
    ?simulationRandom()>=onTarget?'missed':simulationRandom()<saveChance?'saved':'scored'
    :convert?'scored':simulationRandom()*(1-onTarget+onTarget*saveChance)<1-onTarget?'missed':'saved';
  return {teamId,taker:taker.name,takerId:taker.id,isReal:taker.isReal,keeper:keeper.name,keeperId:keeper.id,outcome};
}

export function matchAward(sides: {id:string; squad:ActivePlayer[]; shotsFaced:number; conceded:number; lineup?:MatchLineup; minutes?:number}[], goals: GoalEvent[], kicks:PenaltyKick[] = []) {
  const candidates = sides.flatMap(side => {
    const keeper = side.squad.filter(p => p.position==='GK').sort((a,b)=>b.rating-a.rating)[0];
    return side.squad.map(p => {
      const scored = goals.filter(g=>g.teamId===side.id && !g.isOwnGoal && g.scorerName===p.name).length;
      const assists = goals.filter(g=>g.teamId===side.id && g.assistName===p.name).length;
      const appearance=side.lineup?.appearances.find(a=>a.playerId===p.id||(!a.playerId&&a.name===p.name));
      const duration=side.minutes??90;
      const end=appearance?.off??duration;
      const exposure=(end-(appearance?.on??0))/duration;
      const keeperShare=appearance?.keeperFrom!=null?(end-appearance.keeperFrom)/duration:Number(p===keeper)*exposure;
      const saves=Math.round(Math.max(0,side.shotsFaced-side.conceded)*keeperShare);
      const stops = kicks.filter(k=>k.teamId!==side.id && k.keeper===p.name && k.outcome==='saved').length;
      const defense = p.position==='DF' ? Math.max(0,exposure-keeperShare)*Math.max(0,1.6-side.conceded*.75-side.shotsFaced*.055) : 0;
      const keeping = saves*.31 - side.conceded*.65*keeperShare;
      const points = scored*1.65 + assists*1.05 + keeping + stops*.9 + defense;
      const reasons = [scored && scored+' goals',assists && assists+' assists',saves && saves+' estimated saves ('+side.conceded+' conceded)',stops && stops+' penalty stops',defense && 'estimated defensive credit, team conceded '+side.conceded].filter(Boolean);
      return {playerId:p.id,name:p.name,teamId:side.id,points,ability:p.rating,rating:Math.min(9.9,Math.round((6+points)*10)/10),reason:reasons.join(', ') || 'Level contributions, selected on ability'};
    });
  });
  return candidates.sort((a,b)=>b.points-a.points || b.ability-a.ability || a.name.localeCompare(b.name))[0];
}

export function generateMatchStats(
  home: Nation,
  away: Nation,
  homeScore: number,
  awayScore: number,
  effHome: number,
  effAway: number,
  lambdaHome: number,
  lambdaAway: number,
  year: number,
  goals: GoalEvent[],
  competitionType?: CompetitionType,
  forcedReds?: { home: number; away: number },
  kicks: PenaltyKick[] = [], suspendedKeys?: Set<string>, minutes = 90, lineups?: MatchLineup[]
): MatchStats {
  const diff = effHome - effAway;
  const sheets=lineups?.map(p=>p.selection?.sheet);
  const shift=sheets?.[0]?possessionShift(sheets):0;
  const homePossession = Math.max(18,Math.min(82,possessionShare(diff, simulationRandom())+shift));
  const awayPossession = 100 - homePossession;

  const attempts=(id:string,outcome:'missed'|'saved')=>kicks.filter(k=>k.minute!==undefined && k.teamId===id && k.outcome===outcome).length;
  const homeSaved=attempts(home.id,'saved'), awaySaved=attempts(away.id,'saved');
  const homeMissed=attempts(home.id,'missed'), awayMissed=attempts(away.id,'missed');
  // An own goal is a score for the beneficiary, never a shot by them.
  homeScore-=goals.filter(g=>g.teamId===home.id&&g.isOwnGoal).length;
  awayScore-=goals.filter(g=>g.teamId===away.id&&g.isOwnGoal).length;
  const homeShots = Math.max(
    homeScore + homeSaved+homeMissed,
    Math.round(lambdaHome * 6.4 + homePossession * 0.08 + simulationRandom() * 8 - 3)
  );
  const awayShots = Math.max(
    awayScore + awaySaved+awayMissed,
    Math.round(lambdaAway * 6.4 + awayPossession * 0.08 + simulationRandom() * 8 - 3)
  );

  const homeShotsOnTarget = Math.min(
    homeShots-homeMissed,
    Math.max(homeScore+homeSaved, Math.round(homeShots * (0.32 + simulationRandom() * 0.16)))
  );
  const awayShotsOnTarget = Math.min(
    awayShots-awayMissed,
    Math.max(awayScore+awaySaved, Math.round(awayShots * (0.32 + simulationRandom() * 0.16)))
  );

  // Diminishing xG curve: routs (e.g. 10-0) do not require 10+ xG; clinical finishing & big-chance conversion keep xG realistic (~3.8-5.8 on 10-0).
  const homeXg = estimatedXg(homeScore, lambdaHome, simulationRandom());
  const awayXg = estimatedXg(awayScore, lambdaAway, simulationRandom());

  const homeCorners = Math.max(0, Math.round(homeShots * 0.34 + simulationRandom() * 4 - 2));
  const awayCorners = Math.max(0, Math.round(awayShots * 0.34 + simulationRandom() * 4 - 2));

  const plans=lineups ?? [home,away].map((team,i)=>planLineup(team,year,competitionType,
    (i===0?forcedReds?.home:forcedReds?.away) ?? Number(simulationRandom()<0.015),suspendedKeys));
  const savedShots:NonNullable<MatchStats['savedShots']>=[];
  const incidents=plans.flatMap(p=>p.incidents)
  const sides=[home,away].map((team,i)=>{
    const plan=plans[i]
    if(!plan.appearances.length)return
    const total=i===0?homeShots:awayShots, target=i===0?homeShotsOnTarget:awayShotsOnTarget;
    for(const g of goals.filter(g=>g.teamId===team.id&&!g.isOwnGoal)) {
      const available=onPitch(plan,g.minute);
      if(!available.some(p=>p.name===g.scorerName&&(g.isPenalty||p.position!=='GK'))){
        const scorer=pickWeightedPlayer(available,'SCORER');g.scorerName=scorer.name;g.scorerId=scorer.id;g.isReal=scorer.isReal;
      }
      if(g.assistName && (g.assistName===g.scorerName || !available.some(p=>p.name===g.assistName&&p.position!=='GK')))
        g.assistName=pickWeightedPlayer(available,'ASSISTER',g.scorerName).name;
      g.assistId=available.find(p=>p.name===g.assistName)?.id;
    }
    const counts={saved:target-(i===0?homeScore+homeSaved:awayScore+awaySaved),
      wide:total-target-(i===0?homeMissed:awayMissed), corner:i===0?homeCorners:awayCorners};
    for(const kind of ['saved','wide','corner'] as const) for(let n=0;n<counts[kind];n++){
      const minute=1+Math.floor(simulationRandom()*minutes);
      const {name:player,id:playerId}=pickWeightedPlayer(onPitch(plan,minute),kind==='corner'?'ASSISTER':'SCORER');
      if(kind==='saved'){
        const keeper=sheets?.[i]?onPitch(plans[1-i],minute).find(p=>p.position==='GK'):undefined
        savedShots.push({minute,teamId:team.id,player,playerId,...keeper?{keeper:keeper.name,keeperId:keeper.id}:{}})
      }
      else incidents.push({minute,teamId:team.id,kind,player,playerId});
    }
    return {id:team.id,lineup:plan,minutes,squad:plan.squad.filter(p=>plan.appearances.some(a=>a.name===p.name)),
      shotsFaced:i===0?awayShotsOnTarget:homeShotsOnTarget,conceded:i===0?awayScore:homeScore};
  });
  const [homeYellows,awayYellows]=plans.map(p=>p.cards.filter(c=>c.type==='YELLOW'||c.secondYellow).length);
  const [homeReds,awayReds]=plans.map(p=>p.cards.filter(c=>c.type==='RED').length);
  const baseAttendance = year < 1930 ? 18000 : year < 1960 ? 36000 : 54000;
  const attendance = Math.round(baseAttendance + simulationRandom() * 28000);
  const availableSides=sides.filter(side=>side!==undefined)
  const complete=availableSides.length===2
  const award=complete?matchAward(availableSides,goals,kicks):undefined
  // Store equal-duration possession samples so playback sums to the recorded percentage.
  const possession:string[]=Array.from({length:100},(_,i)=>i<homePossession?'H':'A');
  for(let i=possession.length-1;i>0;i--){
    const j=Math.floor(simulationRandom()*(i+1));
    [possession[i],possession[j]]=[possession[j],possession[i]];
  }
  return {
    possessionSequence:possession.join(''),
    teamOnly:!complete||undefined,
    lineups:availableSides.length?Object.fromEntries(availableSides.map(s=>[s.id,s.lineup.appearances])):undefined,
    savedShots:availableSides.length?savedShots:undefined,incidents:availableSides.length?incidents:undefined,
    homePossession,
    awayPossession,
    homeShots,
    awayShots,
    homeShotsOnTarget,
    awayShotsOnTarget,
    homeXg,
    awayXg,
    homeCorners,
    awayCorners,
    homeYellows,
    awayYellows,
    homeReds,
    awayReds,
    attendance,
    manOfTheMatch: award,
  };
}

export function extraTimeChange(plan:MatchLineup,teamId:string,year:number,type:CompetitionType) {
  addExtra(plan,teamId,year,type,simulationRandom)
}

export function planLineup(nation:Nation, year:number, competition:CompetitionType|undefined, red:number, suspended?:Set<string>,
  roster:readonly ActivePlayer[]=getSquadForNation(nation,year,competition,undefined,suspended),selection?:import('./management').Selection):MatchLineup {
  return buildLineup(nation.id,year,competition,red,roster,simulationRandom,selection)
}
