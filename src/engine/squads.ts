import {createRng,getSquadForNation} from './nationalRoster'
export {NEWGEN_START_YEAR,getActivePlayerRatingOffsets,setActivePlayerRatingOffsets,computeAnnualPlayerRatingUpdates,
  computeCareerCurveRating,olympicCutoff,getSquadForNation,datedIdentities} from './nationalRoster'
import {hasStartingXI,possessionShift} from './management'
import {onPitch, buildLineup, addExtra, outfieldPlayers, type MatchLineup} from './lineups'
export {onPitch,changeRules,type MatchLineup} from './lineups'
import {simulationRandom,simulationRules} from './simulationContext';
import {estimatedXg, possession as possessionShare} from './metrics';
import {
  ActivePlayer,
  PenaltyKick,
  CompetitionType,
  GoalEvent,
  Match,
  MatchStats,
  Nation,
  PlayerPosition,
} from '../types';
// The lineup is final when the report is built. Reuse its eligible players
// and weights between substitutions, dismissals and goalkeeper changes.
function reportPicker(plan:MatchLineup){
  const starts=new Set([0]);
  for(const a of plan.appearances){
    starts.add(a.on);
    if(a.off!==undefined)starts.add(a.off);
    if(a.keeperFrom!==undefined)starts.add(a.keeperFrom);
  }
  const intervals=[...starts].sort((a,b)=>a-b).map(start=>({
    start,SCORER:undefined as (()=>ActivePlayer)|undefined,ASSISTER:undefined as (()=>ActivePlayer)|undefined
  }));
  return (minute:number,mode:'SCORER'|'ASSISTER')=>{
    let i=intervals.length-1;
    while(i&&intervals[i].start>minute)i--;
    const interval=intervals[i];
    const pick=interval[mode]??=weightedPicker(onPitch(plan,minute),mode);
    return pick();
  };
}

export function pickWeightedPlayer(
  squad: ActivePlayer[],
  mode: 'SCORER' | 'ASSISTER',
  excludeName?: string
): ActivePlayer {
  return weightedPicker(squad,mode,excludeName)();
}

function weightedPicker(squad:ActivePlayer[],mode:'SCORER'|'ASSISTER',excludeName?:string){
  const candidates = outfieldPlayers(squad).filter(p=>p.name!==excludeName);
  if(!candidates.length&&simulationRules()?.naturalOnly!==false)throw new Error('No eligible outfield player')
  const list = candidates.length?candidates:squad;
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
  return ()=>{
    let r = simulationRandom() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  };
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
  if(keeper)out.push(keeper);
  return out.map(player=>({player,skill:estimatedSkill(player,'penalties')}))
    .sort((a,b)=>b.skill-a.skill).map(entry=>entry.player);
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
  // A strict comparison preserves the first player on a tie.
  const available=outfieldPlayers(attackers);
  let best=available[0],highest=-Infinity;
  for(const player of available){
    const skill=regularPenaltySkill(player);
    if(skill>highest){best=player;highest=skill}
  }
  return best;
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

export function matchAward(sides: {id:string; squad:ActivePlayer[]; shotsFaced:number; conceded:number; lineup?:Pick<MatchLineup,'appearances'>; minutes?:number}[], goals: GoalEvent[], kicks:PenaltyKick[] = []) {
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
  const complete=plans.every(p=>p.appearances.length)
  const incidents=complete?plans.flatMap(p=>p.incidents):[];
  const sides=!complete?[]:[home,away].map((team,i)=>{
    const plan=plans[i];
    const total=i===0?homeShots:awayShots, target=i===0?homeShotsOnTarget:awayShotsOnTarget;
    for(const g of goals.filter(g=>g.teamId===team.id&&!g.isOwnGoal)) {
      const available=onPitch(plan,g.minute);
      if(!available.some(p=>p.name===g.scorerName&&(simulationRules()?.naturalOnly===false||g.isPenalty||p.position!=='GK'))){
        const scorer=pickWeightedPlayer(available,'SCORER');g.scorerName=scorer.name;g.scorerId=scorer.id;g.isReal=scorer.isReal;
      }
      if(g.assistName && (g.assistName===g.scorerName || !available.some(p=>p.name===g.assistName&&(simulationRules()?.naturalOnly===false||p.position!=='GK'))))
        g.assistName=pickWeightedPlayer(available,'ASSISTER',g.scorerName).name;
      g.assistId=available.find(p=>p.name===g.assistName)?.id;
    }
    const counts={saved:target-(i===0?homeScore+homeSaved:awayScore+awaySaved),
      wide:total-target-(i===0?homeMissed:awayMissed), corner:i===0?homeCorners:awayCorners};
    const pick=reportPicker(plan);
    for(const kind of ['saved','wide','corner'] as const) for(let n=0;n<counts[kind];n++){
      const minute=1+Math.floor(simulationRandom()*minutes);
      const {name:player,id:playerId}=pick(minute,kind==='corner'?'ASSISTER':'SCORER');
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
  const award=matchAward(sides,goals,kicks);
  // Store equal-duration possession samples so playback sums to the recorded percentage.
  const possession:string[]=Array.from({length:100},(_,i)=>i<homePossession?'H':'A');
  for(let i=possession.length-1;i>0;i--){
    const j=Math.floor(simulationRandom()*(i+1));
    [possession[i],possession[j]]=[possession[j],possession[i]];
  }
  return {
    possessionSequence:possession.join(''),
    teamOnly:!complete||undefined,
    lineups:complete?{[home.id]:plans[0].appearances.slice(),[away.id]:plans[1].appearances.slice()}:undefined,
    savedShots:complete?savedShots.slice():undefined,incidents:complete?incidents.slice():undefined,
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
  return buildLineup(nation.id,year,competition,red,roster,simulationRandom,selection,simulationRules()?.naturalOnly!==false)
}
