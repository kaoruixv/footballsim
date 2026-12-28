import type {GoalEvent,PenaltyKick,CardEvent} from '../types'
import {estimatedXg} from './metrics'

// Keep the international draw order. Club reports pass a fixture-local stream.
export function shotStats(home:{id:string},away:{id:string},homeScore:number,awayScore:number,
  lambdaHome:number,lambdaAway:number,homePossession:number,goals:GoalEvent[],kicks:PenaltyKick[],random:()=>number){
  const awayPossession=100-homePossession
  const attempts=(id:string,outcome:'missed'|'saved')=>kicks.filter(k=>k.minute!==undefined && k.teamId===id && k.outcome===outcome).length;
  const homeSaved=attempts(home.id,'saved'), awaySaved=attempts(away.id,'saved');
  const homeMissed=attempts(home.id,'missed'), awayMissed=attempts(away.id,'missed');
  // An own goal is a score for the beneficiary, never a shot by them.
  homeScore-=goals.filter(g=>g.teamId===home.id&&g.isOwnGoal).length;
  awayScore-=goals.filter(g=>g.teamId===away.id&&g.isOwnGoal).length;
  const homeShots = Math.max(
    homeScore + homeSaved+homeMissed,
    Math.round(lambdaHome * 6.4 + homePossession * 0.08 + random() * 8 - 3)
  );
  const awayShots = Math.max(
    awayScore + awaySaved+awayMissed,
    Math.round(lambdaAway * 6.4 + awayPossession * 0.08 + random() * 8 - 3)
  );

  const homeShotsOnTarget = Math.min(
    homeShots-homeMissed,
    Math.max(homeScore+homeSaved, Math.round(homeShots * (0.32 + random() * 0.16)))
  );
  const awayShotsOnTarget = Math.min(
    awayShots-awayMissed,
    Math.max(awayScore+awaySaved, Math.round(awayShots * (0.32 + random() * 0.16)))
  );

  // Diminishing xG curve: routs (e.g. 10-0) do not require 10+ xG; clinical finishing & big-chance conversion keep xG realistic (~3.8-5.8 on 10-0).
  const homeXg = estimatedXg(homeScore, lambdaHome, random());
  const awayXg = estimatedXg(awayScore, lambdaAway, random());

  const homeCorners = Math.max(0, Math.round(homeShots * 0.34 + random() * 4 - 2));
  const awayCorners = Math.max(0, Math.round(awayShots * 0.34 + random() * 4 - 2));

  return {homeScore,awayScore,homeShots,awayShots,homeShotsOnTarget,awayShotsOnTarget,homeXg,awayXg,homeCorners,awayCorners,homeSaved,awaySaved,homeMissed,awayMissed}
}

export function chanceEvents(shots:ReturnType<typeof shotStats>,side:number,
  minutes:number,random:()=>number,emit:(minute:number,kind:'saved'|'wide'|'corner')=>void, minuteFor?:()=>number){
  const total=side?shots.awayShots:shots.homeShots
  const target=side?shots.awayShotsOnTarget:shots.homeShotsOnTarget
  const counts={
    saved:target-(side?shots.awayScore+shots.awaySaved:shots.homeScore+shots.homeSaved),
    wide:total-target-(side?shots.awayMissed:shots.homeMissed),
    corner:side?shots.awayCorners:shots.homeCorners
  }
  for(const kind of ['saved','wide','corner'] as const)for(let n=0;n<counts[kind];n++)
    emit(minuteFor?minuteFor():1+Math.floor(random()*minutes),kind)
}

export function possessionSequence(homePossession:number,random:()=>number){
  // Store equal-duration possession samples so playback sums to the recorded percentage.
  const possession:string[]=Array.from({length:100},(_,i)=>i<homePossession?'H':'A');
  for(let i=possession.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [possession[i],possession[j]]=[possession[j],possession[i]];
  }
  return possession.join('')
}

// A dismissal affects possession only for the remaining time, not retroactively.
export function manpowerPossessionShift(cards:readonly CardEvent[],home:string,minutes:number){
  const lost=cards.filter(c=>c.type==='RED').reduce((sum,c)=>sum+(c.teamId===home?-1:1)*Math.max(0,minutes-c.minute)/minutes,0)
  return Math.round(Math.max(-15,Math.min(15,lost*10)))
}
