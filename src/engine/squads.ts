import {simulationRandom,simulationRules} from './simulationContext';
import {estimatedXg, possession as possessionShare} from './metrics';
import {
  ActivePlayer,
  CardEvent,
  Appearance,
  MatchIncident,
  PenaltyKick,
  CompetitionType,
  GoalEvent,
  HistoricalPlayer,
  MatchStats,
  Nation,
  PlayerPosition,
  Tournament,
} from '../types';
import aliases from '../data/historical/internationalPlayerAliases.json';
import {HISTORICAL_PLAYERS,playersByNation} from '../data/players';
import { getNationNamePool } from '../data/nationNamePools';
import { EASTERN_BLOC_STATE_AMATEUR_IDS, getOlympicEligibilityRule } from './rules';

// The first selected spelling wins, preserving World Cup priority and the original save IDs.
const playerAliases = new Map(Object.entries(aliases));

export const NEWGEN_START_YEAR = 2027;

let activePlayerRatingOffsets: Record<string, number> = {};

export function getActivePlayerRatingOffsets(){
  return simulationRules()?.ratings ?? activePlayerRatingOffsets;
}

export function setActivePlayerRatingOffsets(offsets: Record<string, number> = {}): void {
  activePlayerRatingOffsets = offsets;
}

function careerEnd(player: HistoricalPlayer): number {
  return player.internationalCareer?.finalCapYear ?? Math.max(
    player.eraEnd, player.internationalCareer?.debutYear ?? player.eraStart,
    player.capYears?.at(-1) ?? player.eraEnd,
  );
}

function isWithinCareer(player: HistoricalPlayer, year: number): boolean {
  return !player.uncapped && year >= (player.internationalCareer?.debutYear ?? player.eraStart) && year <= careerEnd(player);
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
    for (const m of allMatches) {
      if (!m.played || m.sharedFrom || (m.matchYear ?? t.year) !== year) continue;
      for (const g of m.goals ?? []) {
        if(g.isOwnGoal) continue;
        addPerf(g.teamId, g.scorerName, 1.0,g.scorerId);
        if (g.assistName) addPerf(g.teamId, g.assistName, 0.6,g.assistId);
      }
      if (m.stats?.manOfTheMatch?.name && m.stats.manOfTheMatch.teamId) {
        addPerf(m.stats.manOfTheMatch.teamId, m.stats.manOfTheMatch.name, 1.4,m.stats.manOfTheMatch.playerId);
      }
    }
  }

  const nextOffsets: Record<string, number> = { ...prevOffsets };
  for (const hp of HISTORICAL_PLAYERS) {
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
  const start = hp.internationalCareer?.debutYear ?? hp.eraStart;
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
const playerOrder=new Map(HISTORICAL_PLAYERS.map((player,i)=>[player,i]));
function playerPool(nation:Nation){
  if(!nation.constituentIds?.length) return playersByNation.get(nation.id) ?? [];
  const members=new Set([nation.id,...nation.constituentIds]);
  return Array.from(members).flatMap(id=>playersByNation.get(id)??[])
    .sort((a,b)=>playerOrder.get(a)!-playerOrder.get(b)!);
}

export function getSquadForNation(
  nation: Nation,
  year: number,
  competitionType?: CompetitionType,
  ratingOffsets: Record<string, number> = getActivePlayerRatingOffsets(),
  suspendedKeys?: Set<string>
): ActivePlayer[] {
  const nationPool=playerPool(nation);
  const worldCupSquad=(p:HistoricalPlayer)=>p.observations?.[year];
  const capped=(p:HistoricalPlayer)=>p.capYears?.includes(year) ||
    p.internationalCareer?.debutYear===year || p.internationalCareer?.finalCapYear===year;
  const rosterEvidence=(p:HistoricalPlayer)=>(competitionType==='WORLD_CUP'&&worldCupSquad(p)?2:0)+
    (competitionType!=='OLYMPICS'&&capped(p)?1:0);
  // Olympic selection has its own age and amateur rules. Senior caps do not bound it.
  const available=(p:HistoricalPlayer)=>competitionType==='OLYMPICS'
    ? p.eraStart<=year && year<=p.eraEnd
    : isWithinCareer(p,year) || (competitionType==='WORLD_CUP' && worldCupSquad(p));
  // A suspension applies to every spelling of the same player, including World Cup IDs.
  const suspendedIds = new Set<string>();
  if (suspendedKeys?.size) {
    for (const p of nationPool) {
      if (suspendedKeys.has(nation.id+'::'+p.name) || suspendedKeys.has(p.nationId+'::'+p.name)) {
        suspendedIds.add(playerAliases.get(p.id) ?? p.id);
      }
    }
  }
  const matchingRealRaw=nationPool.filter(p=>
    p.id!=='fcls_bra_ronaldo' &&
    available(p) &&
    (!suspendedIds.size || !suspendedIds.has(playerAliases.get(p.id) ?? p.id))
  ).sort((a,b)=>Number(b.source!=='placeholder')-Number(a.source!=='placeholder') ||
    rosterEvidence(b)-rosterEvidence(a) ||
    computeCareerCurveRating(b,year)-computeCareerCurveRating(a,year));
  const olRule=competitionType==='OLYMPICS'?getOlympicEligibilityRule(year):null;
  const cutoff=olympicCutoff(year);
  const youth=olRule?.mode==='U23_ONLY'||olRule?.mode==='U23_PLUS_3';
  const overAge=(p:HistoricalPlayer)=>youth && !!p.birthDate && p.birthDate<cutoff;
  let matchingReal=matchingRealRaw;
  let ratingOffset=0, wildcards=0;
  let idPrefix='gen';
  if(olRule?.mode==='AMATEUR_ONLY'){
    if(!olRule.easternBlocStateAmateur||!EASTERN_BLOC_STATE_AMATEUR_IDS.has(nation.id)){
      matchingReal=[];ratingOffset=-7;idPrefix='amateur';
    }
  } else if(olRule?.mode==='NON_WC_PROS' && ['UEFA','CONMEBOL'].includes(nation.confederation)){
    matchingReal=matchingRealRaw.filter(p=>p.sourceId && !p.olympicExclusions?.includes(year));
    ratingOffset=-5;idPrefix='olpro';
  } else if(youth){
    // Unknown ages cannot qualify as youth, including through bench selection.
    matchingReal=matchingRealRaw.filter(p=>p.birthDate && (!overAge(p)||olRule!.maxSeniorStars>0));
    ratingOffset=year===1992?-6:-5;idPrefix=year===1992?'u23':'u23oa';
  }

  const squad: ActivePlayer[] = [];
  const counts: Record<PlayerPosition, number> = { GK: 0, DF: 0, MF: 0, FW: 0 };
  const usedIds = new Set<string>();
  const usedNames = new Set<string>();
  const canonicalNames = new Set<string>();
  const nameKey = (name:string) => name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');

  const pushRealPlayer = (hp: HistoricalPlayer) => {
    if(overAge(hp)&&wildcards>=olRule!.maxSeniorStars)return false;
    const identity = playerAliases.get(hp.id) ?? hp.id;
    if (usedIds.has(identity) || canonicalNames.has(nameKey(hp.name)) || squad.length >= 25) return false;
    usedIds.add(identity);
    usedNames.add(hp.name);
    canonicalNames.add(nameKey(hp.name));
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
      lastRecordedCapYear:hp.capYears?.at(-1),
      source:worldCupSquad(hp)||capped(hp)?'documented':hp.source,
      rating: Math.max(45, Math.min(97, baseRating + dynOffset)),
      // Bulk db_ rows are synthetic squad fillers, not verified historical players.
      isReal: !hp.id.startsWith('db_'),
      originNationId: hp.nationId !== nation.id ? hp.nationId : undefined,
    });
    return true;
  };

  for (const hp of matchingReal) {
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
  const candidates = squad.filter((p) => p.name !== excludeName && p.position !== 'GK');
  const list = candidates.length > 0 ? candidates : squad;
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

export function penaltyKick(teamId: string, attackers: ActivePlayer[], defenders: ActivePlayer[], index: number): PenaltyKick {
  const order=kickOrder(attackers);
  const taker = order[index % order.length];
  const keeper = defenders.find(p=>p.position==='GK');
  if(!keeper||!taker)throw new Error('Missing eligible kicker or goalkeeper');
  const accuracy = estimatedSkill(taker,'penalties');
  const onTarget = simulationRandom() < Math.min(.98,.91 + (accuracy-75)*.002);
  const saveChance = Math.max(.05,Math.min(.48,.17 + (estimatedSkill(keeper,'saving')-accuracy)*.007));
  return {teamId,taker:taker.name,takerId:taker.id,isReal:taker.isReal,keeper:keeper.name,keeperId:keeper.id,outcome:!onTarget?'missed':simulationRandom()<saveChance?'saved':'scored'};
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
  const homePossession = possessionShare(diff, simulationRandom());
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
  const incidents=plans.flatMap(p=>p.incidents);
  const sides=[home,away].map((team,i)=>{
    const plan=plans[i];
    const total=i===0?homeShots:awayShots, target=i===0?homeShotsOnTarget:awayShotsOnTarget;
    for(const g of goals.filter(g=>g.teamId===team.id&&!g.isOwnGoal)) {
      const available=onPitch(plan,g.minute);
      if(!available.some(p=>p.name===g.scorerName)){
        const scorer=pickWeightedPlayer(available,'SCORER');g.scorerName=scorer.name;g.scorerId=scorer.id;g.isReal=scorer.isReal;
      }
      if(g.assistName && (g.assistName===g.scorerName || !available.some(p=>p.name===g.assistName)))
        g.assistName=pickWeightedPlayer(available,'ASSISTER',g.scorerName).name;
      g.assistId=available.find(p=>p.name===g.assistName)?.id;
    }
    const counts={saved:target-(i===0?homeScore+homeSaved:awayScore+awaySaved),
      wide:total-target-(i===0?homeMissed:awayMissed), corner:i===0?homeCorners:awayCorners};
    for(const kind of ['saved','wide','corner'] as const) for(let n=0;n<counts[kind];n++){
      const minute=1+Math.floor(simulationRandom()*minutes);
      const {name:player,id:playerId}=pickWeightedPlayer(onPitch(plan,minute),kind==='corner'?'ASSISTER':'SCORER');
      if(kind==='saved') savedShots.push({minute,teamId:team.id,player,playerId});
      else incidents.push({minute,teamId:team.id,kind,player,playerId});
    }
    return {id:team.id,lineup:plan,minutes,squad:plan.squad.filter(p=>plan.appearances.some(a=>a.name===p.name)),
      shotsFaced:i===0?awayShotsOnTarget:homeShotsOnTarget,conceded:i===0?awayScore:homeScore};
  });
  const [homeYellows,awayYellows]=plans.map(p=>p.cards.filter(c=>c.type==='YELLOW'||c.secondYellow).length);
  const [homeReds,awayReds]=plans.map(p=>p.cards.filter(c=>c.type==='RED').length);
  const baseAttendance = year < 1930 ? 18000 : year < 1960 ? 36000 : 54000;
  const attendance = Math.round(baseAttendance + simulationRandom() * 28000);
  const award=matchAward(sides,goals,kicks);
  // Store equal-duration possession samples so playback sums to the recorded percentage.
  const possession:string[]=Array.from({length:100},(_,i)=>i<homePossession?'H':'A');
  for(let i=possession.length-1;i>0;i--){
    const j=Math.floor(simulationRandom()*(i+1));
    [possession[i],possession[j]]=[possession[j],possession[i]];
  }
  return {
    possessionSequence:possession.join(''),
    lineups:{[home.id]:plans[0].appearances,[away.id]:plans[1].appearances},
    savedShots,incidents,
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

export interface MatchLineup {
  squad:ActivePlayer[];
  appearances:Appearance[];
  incidents:MatchIncident[];
  cards:CardEvent[];
}

export function onPitch(lineup:MatchLineup, minute:number) {
  const names=new Set(lineup.appearances.filter(p=>p.on<=minute && (p.off===undefined || minute<p.off)).map(p=>p.name));
  const keeper=lineup.appearances.find(a=>names.has(a.name)&&a.keeperFrom!==undefined&&a.keeperFrom<=minute);
  return lineup.squad.filter(p=>names.has(p.name)).map(p=>p.name===keeper?.name && p.position!=='GK'?{...p,position:'GK' as const}:p);
}

export function changeRules(year:number, competition?:CompetitionType) {
  const modern=year>=2020;
  const extra=modern || (competition==='WORLD_CUP' && year===2018);
  return {limit:year<1970?0:year<1995?2:modern?5:3, windows:modern?3:Infinity,extra,
    reserveKeeper:year===1994 && competition==='WORLD_CUP'};
}

const pick=<T,>(list:T[])=>list[Math.floor(simulationRandom()*list.length)];
function substitute(plan:MatchLineup,teamId:string,minute:number,out:ActivePlayer,incoming:ActivePlayer,opportunity:MatchIncident['opportunity']){
  plan.appearances.find(a=>a.playerId===out.id)!.off=minute;
  plan.appearances.push({name:incoming.name,playerId:incoming.id,on:minute,keeperFrom:incoming.position==='GK'?minute:undefined});
  plan.incidents.push({minute,teamId,kind:'substitution',player:out.name,playerId:out.id,replacement:incoming.name,replacementId:incoming.id,opportunity});
}

// The change belongs to the interval after the ninetieth minute. Never schedule
// a late change before knowing whether a golden or silver goal ends play.
export function extraTimeChange(plan:MatchLineup,teamId:string,year:number,type:CompetitionType) {
  const rule=changeRules(year,type);
  const used=plan.incidents.filter(e=>e.kind==='substitution').length;
  if(used>=rule.limit+Number(rule.extra)||simulationRandom()>.60)return;
  const bench=plan.squad.filter(p=>p.position!=='GK'&&!plan.appearances.some(a=>a.playerId===p.id));
  const outgoing=pick(onPitch(plan,91).filter(p=>p.position!=='GK'));
  if(outgoing && bench.length)substitute(plan,teamId,91,outgoing,bench.find(p=>p.position===outgoing.position)??bench[0],used===rule.limit?'extra':'interval');
}

export function planLineup(nation:Nation, year:number, competition:CompetitionType|undefined, red:number, suspended?:Set<string>,
  roster:readonly ActivePlayer[]=getSquadForNation(nation,year,competition,undefined,suspended)):MatchLineup {
  const squad=roster.slice().sort((a,b)=>b.rating-a.rating);
  const starters:ActivePlayer[]=[];
  for(const [position,count] of [['GK',1],['DF',4],['MF',4],['FW',2]] as const)
    starters.push(...squad.filter(p=>p.position===position).slice(0,count));
  starters.push(...squad.filter(p=>p.position!=='GK' && !starters.includes(p)).slice(0,11-starters.length));
  const bench=squad.filter(p=>!starters.includes(p));
  const plan:MatchLineup={squad,appearances:starters.map(p=>({name:p.name,playerId:p.id,on:0,keeperFrom:p.position==='GK'?0:undefined})),incidents:[],cards:[]};
  const teamId=nation.id;
  const booked=new Set<string>();
  const second=year>=1970 && red && simulationRandom()<0.55;
  const dismissal=red?30+Math.floor(simulationRandom()*59):0;
  const first=second?5+Math.floor(simulationRandom()*(dismissal-5)):0;
  let protectedId:string|undefined;
  const rule=changeRules(year,competition);
  const count=Math.min(rule.limit,2+Math.floor(simulationRandom()*4));
  const injury=simulationRandom()<.12?12+Math.floor(simulationRandom()*78):0;
  const forced=!!injury&&simulationRandom()<.55;
  const windows=new Set<number>();
  while(windows.size<Math.min(count,rule.windows)){
    const minute=50+Math.floor(simulationRandom()*38);
    // Linear probing keeps deterministic test streams from stalling.
    let slot=minute;
    while(windows.has(slot))slot=50+(slot-49)%38;
    windows.add(slot);
  }
  const slots=[...windows];
  const subs=Array.from({length:count},(_,i)=>slots[i%slots.length]);
  if(count && simulationRandom()<.12)subs[0]=46;
  const used=new Set<number>();
  let changes=0,keeperException=false;
  const bookings=year<1970?[]:Array.from({length:Math.floor(simulationRandom()*4)},()=>8+Math.floor(simulationRandom()*80));
  for(const minute of [...new Set([first,dismissal,injury,...subs,...bookings])].filter(Boolean).sort((a,b)=>a-b)){
    const available=()=>onPitch(plan,minute).filter(p=>plan.appearances.some(a=>a.playerId===p.id && a.on<minute));
    const change=(out:ActivePlayer,keeper=false)=>{
      const reserve=keeper&&rule.reserveKeeper&&!keeperException;
      if((changes>=rule.limit&&!reserve)||(minute!==46&&!used.has(minute)&&used.size>=rule.windows))return false;
      const incoming=bench.find(p=>p.position===(keeper?'GK':out.position))??(!keeper?bench.find(p=>p.position!=='GK'):undefined);
      if(!incoming)return false;
      bench.splice(bench.indexOf(incoming),1);
      substitute(plan,teamId,minute,out,incoming,minute===46?'interval':'window');
      if(minute!==46)used.add(minute);
      if(reserve)keeperException=true;else changes++;
      return true;
    };
    const ensureKeeper=(incident:MatchIncident|CardEvent)=>{
      const field=onPitch(plan,minute);
      if(field.some(p=>p.position==='GK'))return;
      const replacement=field.find(p=>p.id!==protectedId)!;
      plan.appearances.find(a=>a.playerId===replacement.id)!.keeperFrom=minute;
      incident.emergencyKeeper=replacement.name;
    };
    const caution=()=>{
      const p=pick(available().filter(p=>!booked.has(p.id)));
      if(p){booked.add(p.id);plan.cards.push({minute,teamId,playerName:p.name,playerId:p.id,type:'YELLOW'});}
      return p?.id;
    };
    if(first===minute)protectedId=caution();
    if(dismissal===minute){
      const p=available().find(p=>p.id===protectedId)??pick(available());
      const card:CardEvent={minute,teamId,playerName:p.name,playerId:p.id,type:'RED',secondYellow:!!protectedId};
      plan.cards.push(card);
      plan.appearances.find(a=>a.playerId===p.id)!.off=minute;
      if(p.position==='GK'){
        change(pick(available()),true);
        ensureKeeper(card);
      }
    }
    for(const _ of bookings.filter(m=>m===minute))caution();
    const injured=minute===injury?pick(available().filter(p=>p.id!==protectedId)):undefined;
    if(injured){
      const event:MatchIncident={minute,teamId,kind:'injury',player:injured.name,playerId:injured.id,forcedExit:forced};
      plan.incidents.push(event);
      if(forced&&!change(injured,injured.position==='GK')){
        plan.appearances.find(a=>a.playerId===injured.id)!.off=minute;
        ensureKeeper(event);
      }
    }
    for(const _ of subs.filter(m=>m===minute)){
      const outgoing=pick(available().filter(p=>p.position!=='GK'&&p.id!==protectedId));
      if(outgoing)change(outgoing);
    }
  }
  return plan;
}
