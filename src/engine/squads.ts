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
import playerDatabaseCsv from '../data/player_database.csv?raw';
import worldCupSquadCsv from '../data/historical/worldCupSquadPlayers.csv?raw';
import extraSquadCsv from '../data/historical/extraSquadPlayers.csv?raw';
import { getNationNamePool } from '../data/nationNamePools';
import { EASTERN_BLOC_STATE_AMATEUR_IDS, getOlympicEligibilityRule } from './rules';

function parseCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (ch === ',' && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

const HISTORICAL_PLAYERS: HistoricalPlayer[] = (() => {
  const list: HistoricalPlayer[] = [];
  const lines = [...playerDatabaseCsv.split(/\r?\n/), ...worldCupSquadCsv.split(/\r?\n/).slice(1), ...extraSquadCsv.split(/\r?\n/).slice(1)];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = parseCsvRow(line);
    if (cols.length < 7) continue;
    const [id, name, nationId, pos, startStr, endStr, ratingStr] = cols;
    const eraStart = Number(startStr);
    const eraEnd = Number(endStr);
    const rating = Number(ratingStr);
    if (!id || !name || !nationId || !Number.isFinite(eraStart) || !Number.isFinite(eraEnd) || !Number.isFinite(rating)) {
      continue;
    }
    list.push({
      id,
      name,
      nationId,
      position: pos as PlayerPosition,
      eraStart,
      eraEnd,
      rating,
      isLegend: true,
    });
  }
  return list;
})();

export const NEWGEN_START_YEAR = 2027;

let activePlayerRatingOffsets: Record<string, number> = {};

export function setActivePlayerRatingOffsets(offsets: Record<string, number> = {}): void {
  activePlayerRatingOffsets = offsets;
}

export function computeAnnualPlayerRatingUpdates(
  tournaments: Tournament[],
  year: number,
  prevOffsets: Record<string, number> = {}
): Record<string, number> {
  const perfByKey = new Map<string, number>();
  const addPerf = (nationId: string | undefined, name: string | undefined, pts: number) => {
    if (!nationId || !name) return;
    const key = `${nationId}::${name.trim().toLowerCase()}`;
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
    ];
    for (const m of allMatches) {
      if (!m.played || (m.matchYear ?? t.year) !== year) continue;
      for (const g of m.goals ?? []) {
        addPerf(g.teamId, g.scorerName, 1.0);
        if (g.assistName) addPerf(g.teamId, g.assistName, 0.6);
      }
      if (m.stats?.manOfTheMatch?.name && m.stats.manOfTheMatch.teamId) {
        addPerf(m.stats.manOfTheMatch.teamId, m.stats.manOfTheMatch.name, 1.4);
      }
    }
  }

  const nextOffsets: Record<string, number> = { ...prevOffsets };
  for (const hp of HISTORICAL_PLAYERS) {
    if (year < hp.eraStart || year > hp.eraEnd) continue;
    const key = `${hp.nationId}::${hp.name.trim().toLowerCase()}`;
    const perf = perfByKey.get(key) ?? 0;
    const cur = nextOffsets[hp.id] ?? 0;
    let delta = 0;
    if (perf >= 4.0) delta = 2;
    else if (perf >= 1.5) delta = 1;
    else if (year >= hp.eraEnd - 1 && perf === 0 && cur > -2) delta = -1;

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
  const span = hp.eraEnd - hp.eraStart;
  if (span < 6) return hp.rating;
  const t = Math.max(0, Math.min(1, (year - hp.eraStart) / span));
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

const playersByNation = new Map<string,HistoricalPlayer[]>();
for (const player of HISTORICAL_PLAYERS) {
  const pool = playersByNation.get(player.nationId) ?? [];
  pool.push(player);
  playersByNation.set(player.nationId, pool);
}

export function getSquadForNation(
  nation: Nation,
  year: number,
  competitionType?: CompetitionType,
  ratingOffsets: Record<string, number> = activePlayerRatingOffsets,
  suspendedKeys?: Set<string>
): ActivePlayer[] {
  const constituentSet = new Set<string>(nation.constituentIds ?? []);
  // Preserve original ordering when merging historical associations.
  const nationPool = !constituentSet.size ? playersByNation.get(nation.id) ?? [] : HISTORICAL_PLAYERS.filter(
    (p) => p.nationId === nation.id || constituentSet.has(p.nationId)
  );
  const synthetic = (p:HistoricalPlayer) => Number(p.id.startsWith('db_'));
  const matchingRealUnfiltered = nationPool
    .filter((p) => year >= p.eraStart && (year <= p.eraEnd || (year >= 2026 && p.eraEnd >= 2026 && !p.id.startsWith('wc_') && !p.id.startsWith('obs_'))))
    .sort((a, b) => synthetic(a)-synthetic(b) || computeCareerCurveRating(b, year) - computeCareerCurveRating(a, year));
  const matchingRealRaw = suspendedKeys && suspendedKeys.size > 0
    ? matchingRealUnfiltered.filter(
        (p) => !suspendedKeys.has(`${p.nationId}::${p.name}`) && !suspendedKeys.has(`${nation.id}::${p.name}`)
      )
    : matchingRealUnfiltered;

  const olRule = competitionType === 'OLYMPICS' ? getOlympicEligibilityRule(year) : null;
  let matchingReal = matchingRealRaw;
  let ratingOffset = 0;
  let idPrefix = 'gen';

  if (olRule && olRule.mode !== 'SENIOR_FIFA') {
    if (olRule.mode === 'AMATEUR_ONLY') {
      if (!olRule.easternBlocStateAmateur || !EASTERN_BLOC_STATE_AMATEUR_IDS.has(nation.id)) {
        matchingReal = matchingRealRaw.slice(0, olRule.maxSeniorStars);
        ratingOffset = -7;
        idPrefix = 'amateur';
      }
    } else if (olRule.mode === 'NON_WC_PROS') {
      matchingReal = matchingRealRaw.slice(2, 2 + olRule.maxSeniorStars);
      ratingOffset = -5;
      idPrefix = 'olpro';
    } else if (olRule.mode === 'U23_ONLY') {
      matchingReal = matchingRealRaw.filter((p) => year <= p.eraStart + 2);
      ratingOffset = -6;
      idPrefix = 'u23';
    } else if (olRule.mode === 'U23_PLUS_3') {
      const youngReal = matchingRealRaw.filter((p) => year <= p.eraStart + 2);
      const oaWildcards = matchingRealRaw
        .filter((p) => year > p.eraStart + 2)
        .slice(0, olRule.maxSeniorStars);
      matchingReal = [...youngReal, ...oaWildcards].sort((a, b) => b.rating - a.rating);
      ratingOffset = -5;
      idPrefix = 'u23oa';
    }
    if (year < NEWGEN_START_YEAR && matchingReal.length === 0 && matchingRealRaw.length > 0) {
      matchingReal = [...matchingRealRaw]
        .sort((a, b) => b.eraStart - a.eraStart || b.rating - a.rating)
        .slice(0, 6);
    }
  }

  const squad: ActivePlayer[] = [];
  const counts: Record<PlayerPosition, number> = { GK: 0, DF: 0, MF: 0, FW: 0 };
  const usedIds = new Set<string>();
  const usedNames = new Set<string>();
  const canonicalNames = new Set<string>();
  const nameKey = (name:string) => name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');

  const pushRealPlayer = (hp: HistoricalPlayer) => {
    if (suspendedKeys?.has(nation.id+'::'+hp.name) || suspendedKeys?.has(hp.nationId+'::'+hp.name)) return false;
    if (usedIds.has(hp.id) || canonicalNames.has(nameKey(hp.name)) || squad.length >= 25) return false;
    usedIds.add(hp.id);
    usedNames.add(hp.name);
    canonicalNames.add(nameKey(hp.name));
    counts[hp.position]++;
    const dynOffset = ratingOffsets[hp.id] ?? 0;
    const curvedRating = computeCareerCurveRating(hp, year);
    const baseRating = ratingOffset < 0 ? Math.max(50, curvedRating + ratingOffset) : curvedRating;
    squad.push({
      id: hp.id,
      name: hp.name,
      position: hp.position,
      rating: Math.max(45, Math.min(97, baseRating + dynOffset)),
      // Bulk db_ rows are synthetic squad fillers, not verified historical players.
      isReal: !hp.id.startsWith('db_'),
      originNationId: hp.nationId !== nation.id ? hp.nationId : undefined,
    });
    return true;
  };

  for (const hp of matchingReal) {
    if (squad.length >= 25) break;
    const cap = hp.position === 'GK' ? 3 : 9;
    if (counts[hp.position] < cap) {
      pushRealPlayer(hp);
    }
  }

  const order: Record<PlayerPosition, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };
  const sortSquad = (list: ActivePlayer[]) =>
    list.sort((a, b) => {
      if (order[a.position] !== order[b.position]) return order[a.position] - order[b.position];
      return b.rating - a.rating;
    });

  if (nationPool.length > 0) {
    // Never pull retired players into 2026+ or players >2y early / >1y retired in historical years
    const isPlausibleForYear = (p: HistoricalPlayer) =>
      year >= 2026
        ? p.eraStart <= year && p.eraEnd >= 2025
        : p.eraStart <= year + 2 && year - p.eraEnd <= 1;
    const eraDist = (p: HistoricalPlayer) =>
      year < p.eraStart ? p.eraStart - year : year > p.eraEnd ? year - p.eraEnd : 0;

    if (squad.length < 20) {
      const remaining = nationPool
        .filter((p) => !usedIds.has(p.id) && !usedNames.has(p.name) && isPlausibleForYear(p))
        .sort((a, b) => synthetic(a)-synthetic(b) || eraDist(a) - eraDist(b) || b.rating - a.rating);

      for (const hp of remaining) {
        if (squad.length >= 20) break;
        const cap = hp.position === 'GK' ? 3 : 8;
        if (counts[hp.position] < cap) {
          pushRealPlayer(hp);
        }
      }
    }
  }

  if (squad.length >= (year>=1970?16:11) && counts.GK > 0 && squad.length-counts.GK>=10) {
    return sortSquad(squad);
  }

  const epoch = Math.floor(year / 8);
  const rng = createRng(`${nation.id}_${epoch}_${idPrefix}`);
  const pool = getNationNamePool(nation.id, nation.namePool);
  const baseOvr = Math.max(
    52,
    Math.min(88, Math.round(55 + (nation.elo - 1200) * 0.036 + ratingOffset))
  );

  const minSquadTarget = year>=1970 ? 16 : year < NEWGEN_START_YEAR ? 12 : 15;
  const positions: PlayerPosition[] = ['GK', 'DF', 'MF', 'FW'];
  for (const pos of positions) {
    while (counts[pos] < TARGET_QUOTAS[pos] && (squad.length < minSquadTarget || (pos==='GK' && counts.GK===0))) {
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
        isReal: false,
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
  let r = Math.random() * total;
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
      const minute = Math.max(1, Math.min(maxMin, Math.floor(Math.random() * maxMin) + 1));
      const hasAssist = squad.length > 1 && Math.random() < 0.76;
      const assister = hasAssist ? pickWeightedPlayer(squad, 'ASSISTER', scorer.name) : undefined;
      goals.push({
        minute,
        scorerName: scorer.name,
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

export function penaltyKick(teamId: string, attackers: ActivePlayer[], defenders: ActivePlayer[], index: number): PenaltyKick {
  const startingKeeper = attackers.filter(p=>p.position==='GK').sort((a,b)=>b.rating-a.rating)[0];
  const outfield = attackers.filter(p=>p.position!=='GK').sort((a,b)=>b.rating-a.rating).slice(0,10);
  const eleven = startingKeeper ? [...outfield,startingKeeper] : outfield;
  const order = eleven.sort((a,b) => estimatedSkill(b,'penalties') - estimatedSkill(a,'penalties')).slice(0,11);
  const taker = order[index % order.length];
  const keeper = defenders.filter(p => p.position === 'GK').sort((a,b)=>b.rating-a.rating)[0] ?? defenders[0];
  const accuracy = estimatedSkill(taker,'penalties');
  const onTarget = Math.random() < Math.min(.98,.91 + (accuracy-75)*.002);
  const saveChance = Math.max(.05,Math.min(.48,.17 + (estimatedSkill(keeper,'saving')-accuracy)*.007));
  return {teamId,taker:taker.name,keeper:keeper.name,outcome:!onTarget?'missed':Math.random()<saveChance?'saved':'scored'};
}

export function matchAward(sides: {id:string; squad:ActivePlayer[]; shotsFaced:number; conceded:number}[], goals: GoalEvent[], kicks:PenaltyKick[] = []) {
  const candidates = sides.flatMap(side => {
    const keeper = side.squad.filter(p => p.position==='GK').sort((a,b)=>b.rating-a.rating)[0];
    return side.squad.map(p => {
      const scored = goals.filter(g=>g.teamId===side.id && !g.isOwnGoal && g.scorerName===p.name).length;
      const assists = goals.filter(g=>g.teamId===side.id && g.assistName===p.name).length;
      const saves = p===keeper ? Math.max(0,side.shotsFaced-side.conceded) : 0;
      const stops = kicks.filter(k=>k.teamId!==side.id && k.keeper===p.name && k.outcome==='saved').length;
      const defense = p.position==='DF' ? Math.max(0,1.6-side.conceded*.75-side.shotsFaced*.055) : 0;
      const keeping = p===keeper ? saves*.31 - side.conceded*.65 : 0;
      const points = scored*1.65 + assists*1.05 + keeping + stops*.9 + defense;
      const reasons = [scored && scored+' goals',assists && assists+' assists',saves && saves+' estimated saves ('+side.conceded+' conceded)',stops && stops+' penalty stops',defense && 'team conceded '+side.conceded].filter(Boolean);
      return {name:p.name,teamId:side.id,points,ability:p.rating,rating:Math.min(9.9,Math.round((6+points)*10)/10),reason:reasons.join(', ') || 'Level contributions, selected on ability'};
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
  const rawHomePoss = 50 + Math.max(-26, Math.min(26, diff / 20)) + (Math.random() * 8 - 4);
  const homePossession = Math.max(22, Math.min(78, Math.round(rawHomePoss)));
  const awayPossession = 100 - homePossession;

  const attempts=(id:string,outcome:'missed'|'saved')=>kicks.filter(k=>k.minute!==undefined && k.teamId===id && k.outcome===outcome).length;
  const homeSaved=attempts(home.id,'saved'), awaySaved=attempts(away.id,'saved');
  const homeMissed=attempts(home.id,'missed'), awayMissed=attempts(away.id,'missed');
  const homeShots = Math.max(
    homeScore + Math.max(2,homeSaved+homeMissed),
    Math.round(lambdaHome * 6.4 + homePossession * 0.08 + Math.random() * 5)
  );
  const awayShots = Math.max(
    awayScore + Math.max(2,awaySaved+awayMissed),
    Math.round(lambdaAway * 6.4 + awayPossession * 0.08 + Math.random() * 5)
  );

  const homeShotsOnTarget = Math.min(
    homeShots-homeMissed,
    Math.max(homeScore+homeSaved, Math.round(homeShots * (0.32 + Math.random() * 0.16)))
  );
  const awayShotsOnTarget = Math.min(
    awayShots-awayMissed,
    Math.max(awayScore+awaySaved, Math.round(awayShots * (0.32 + Math.random() * 0.16)))
  );

  // Diminishing xG curve: routs (e.g. 10-0) do not require 10+ xG; clinical finishing & big-chance conversion keep xG realistic (~3.8-5.8 on 10-0).
  const calcRealisticXg = (score: number, lambda: number) => {
    if (score <= 0) {
      return Number(Math.max(0.05, lambda * 0.65 + Math.random() * 0.25).toFixed(2));
    }
    const raw = lambda * 0.62 + Math.sqrt(score) * 0.92 + Math.random() * 0.32;
    return Number(Math.min(6.4, Math.max(0.25, Math.min(score * 0.88 + 0.35, raw))).toFixed(2));
  };
  const homeXg = calcRealisticXg(homeScore, lambdaHome);
  const awayXg = calcRealisticXg(awayScore, lambdaAway);

  const homeCorners = Math.max(1, Math.round(homeShots * 0.38 + Math.random() * 2));
  const awayCorners = Math.max(1, Math.round(awayShots * 0.38 + Math.random() * 2));

  const plans=lineups ?? [home,away].map((team,i)=>planLineup(team,year,competitionType,
    (i===0?forcedReds?.home:forcedReds?.away) ?? Number(Math.random()<0.015),suspendedKeys));
  const savedShots:NonNullable<MatchStats['savedShots']>=[];
  const incidents=plans.flatMap(p=>p.incidents);
  const sides=[home,away].map((team,i)=>{
    const plan=plans[i];
    const total=i===0?homeShots:awayShots, target=i===0?homeShotsOnTarget:awayShotsOnTarget;
    for(const g of goals.filter(g=>g.teamId===team.id)) {
      const available=onPitch(plan,g.minute);
      if(!available.some(p=>p.name===g.scorerName)){
        const scorer=pickWeightedPlayer(available,'SCORER');g.scorerName=scorer.name;g.isReal=scorer.isReal;
      }
      if(g.assistName && (g.assistName===g.scorerName || !available.some(p=>p.name===g.assistName)))
        g.assistName=pickWeightedPlayer(available,'ASSISTER',g.scorerName).name;
    }
    const counts={saved:target-(i===0?homeScore+homeSaved:awayScore+awaySaved),
      wide:total-target-(i===0?homeMissed:awayMissed), corner:i===0?homeCorners:awayCorners};
    for(const kind of ['saved','wide','corner'] as const) for(let n=0;n<counts[kind];n++){
      const minute=1+Math.floor(Math.random()*minutes);
      const player=pickWeightedPlayer(onPitch(plan,minute),kind==='corner'?'ASSISTER':'SCORER').name;
      if(kind==='saved') savedShots.push({minute,teamId:team.id,player});
      else incidents.push({minute,teamId:team.id,kind,player});
    }
    return {id:team.id,squad:plan.squad.filter(p=>plan.appearances.some(a=>a.name===p.name)),
      shotsFaced:i===0?awayShotsOnTarget:homeShotsOnTarget,conceded:i===0?awayScore:homeScore};
  });
  const [homeYellows,awayYellows]=plans.map(p=>p.cards.filter(c=>c.type==='YELLOW'||c.secondYellow).length);
  const [homeReds,awayReds]=plans.map(p=>p.cards.filter(c=>c.type==='RED').length);
  const baseAttendance = year < 1930 ? 18000 : year < 1960 ? 36000 : 54000;
  const attendance = Math.round(baseAttendance + Math.random() * 28000);
  const award=matchAward(sides,goals,kicks);
  // Store equal-duration possession samples so playback sums to the recorded percentage.
  const possession:string[]=Array.from({length:100},(_,i)=>i<homePossession?'H':'A');
  for(let i=possession.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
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
  return lineup.squad.filter(p=>names.has(p.name));
}

export function planLineup(nation:Nation, year:number, competition:CompetitionType|undefined, red:number, suspended?:Set<string>):MatchLineup {
  const squad=getSquadForNation(nation,year,competition,undefined,suspended).slice().sort((a,b)=>b.rating-a.rating);
  const starters:ActivePlayer[]=[];
  for(const [position,count] of [['GK',1],['DF',4],['MF',4],['FW',2]] as const)
    starters.push(...squad.filter(p=>p.position===position).slice(0,count));
  starters.push(...squad.filter(p=>p.position!=='GK' && !starters.includes(p)).slice(0,11-starters.length));
  const bench=squad.filter(p=>p.position!=='GK' && !starters.includes(p));
  const plan:MatchLineup={squad,appearances:starters.map(p=>({name:p.name,on:0})),incidents:[],cards:[]};
  const pick=<T,>(list:T[])=>list[Math.floor(Math.random()*list.length)];
  const booked=new Set<string>();
  const second=year>=1970 && red && Math.random()<0.55;
  const dismissal=30+Math.floor(Math.random()*59);
  const first=second ? 5+Math.floor(Math.random()*(dismissal-5)) : 0;
  let dismissedName='';
  const limit=year<1970?0:year<1995?2:year<2020?3:5;
  const changes=Math.min(limit,bench.length,2+Math.floor(Math.random()*4));
  const injury=Math.random()<0.12 ? 12+Math.floor(Math.random()*70) : 0;
  const subs=Array.from({length:changes},(_,i)=>i===0 && injury ? injury : 50+Math.floor(Math.random()*38));
  const bookings=year<1970?[]:Array.from({length:Math.floor(Math.random()*4)},()=>8+Math.floor(Math.random()*80));
  for(const minute of [...new Set([first,dismissal,injury,...subs,...bookings])].filter(Boolean).sort((a,b)=>a-b)) {
    const outfield=()=>onPitch(plan,minute).filter(p=>p.position!=='GK');
    if(second && minute===first) {
      const player=pick(outfield().filter(p=>!booked.has(p.name)));
      if(player){dismissedName=player.name; booked.add(player.name);
        plan.cards.push({minute,teamId:nation.id,playerName:player.name,type:'YELLOW'});}
    }
    if(red && minute===dismissal) {
      const player=dismissedName ? squad.find(p=>p.name===dismissedName) : pick(outfield());
      if(player) {
        plan.cards.push({minute,teamId:nation.id,playerName:player.name,type:'RED',secondYellow:!!dismissedName});
        plan.appearances.find(p=>p.name===player.name)!.off=minute;
      }
    }
    for(const _ of bookings.filter(m=>m===minute)) {
      const player=pick(outfield().filter(p=>!booked.has(p.name)));
      if(player){booked.add(player.name);plan.cards.push({minute,teamId:nation.id,playerName:player.name,type:'YELLOW'});}
    }
    const injured=minute===injury ? pick(outfield().filter(p=>p.name!==dismissedName)) : undefined;
    if(injured) plan.incidents.push({minute,teamId:nation.id,kind:'injury',player:injured.name});
    let firstChange=true;
    for(const _ of subs.filter(m=>m===minute)) {
      const outgoing=(firstChange && injured) || pick(outfield().filter(p=>p.name!==dismissedName && plan.appearances.find(a=>a.name===p.name)!.on<minute));
      firstChange=false;
      const incoming=bench.find(p=>p.position===outgoing?.position) ?? bench[0];
      if(!outgoing || !incoming) continue;
      bench.splice(bench.indexOf(incoming),1);
      plan.appearances.find(p=>p.name===outgoing.name)!.off=minute;
      plan.appearances.push({name:incoming.name,on:minute});
      plan.incidents.push({minute,teamId:nation.id,kind:'substitution',player:outgoing.name,replacement:incoming.name});
    }
  }
  return plan;
}
