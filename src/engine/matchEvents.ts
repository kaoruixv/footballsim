import type {Match} from '../types';
import {liveChanceXg} from './matchAnalytics';

export type MatchHighlight={
  minute:number; teamId?:string; label:string; player?:string; detail?:string;
  kind:'goal'|'yellow'|'red'|'penalty'|'save'|'corner'|'wide'|'substitution'|'injury'|'period'|'shootout'|'tactics';
};

export function matchHighlights(match:Match, incidents=match.stats?.incidents) {
  const events:MatchHighlight[]=[];
  for(const [teamId,sheet] of Object.entries(match.sheets??{})){
    if(sheet.switchAt)events.push({minute:sheet.switchAt,teamId,kind:'tactics',label:'Tactical change'})
  }
  for(const g of match.goals??[]) events.push({minute:g.minute,teamId:g.teamId,kind:'goal',
    label:g.isPenalty?'Penalty goal':g.teamOnly?'Team goal':g.isOwnGoal?'Own goal':'Goal',player:g.scorerName,detail:g.assistName?'Assist · '+g.assistName:undefined});
  for(const c of match.cards??[]) events.push({minute:c.minute,teamId:c.teamId,kind:c.type==='RED'||c.secondYellow?'red':'yellow',
    label:c.secondYellow?'Second yellow · Sent off':c.type==='RED'?'Red card':'Yellow card',player:c.playerName,detail:c.emergencyKeeper?'Emergency goalkeeper · '+c.emergencyKeeper:undefined});
  for(const k of match.penalties??[]) if(k.minute!==undefined&&k.outcome!=='scored')
    events.push({minute:k.minute,teamId:k.teamId,kind:'penalty',label:'Penalty '+k.outcome,player:k.taker,detail:k.outcome==='saved'&&k.keeper?'Save · '+k.keeper:undefined});
  for(const s of match.stats?.savedShots??[]) events.push({...s,kind:'save',label:'Shot saved',detail:s.keeper?'Save · '+s.keeper:undefined});
  for(const e of incidents??[]) events.push({...e,label:e.kind==='substitution'?'Substitution':e.kind==='corner'?'Corner':e.kind==='injury'?'Injury':'Shot off target',
    player:e.kind==='substitution'?e.replacement:e.player,detail:e.kind==='substitution'?'Off · '+e.player+(e.opportunity==='interval'?' · Interval':e.opportunity==='extra'?' · Extra change':''):
      e.kind==='injury'&&e.forcedExit!==undefined?(e.forcedExit?'Forced off':'Continues')+(e.emergencyKeeper?' · Emergency goalkeeper · '+e.emergencyKeeper:''):undefined});
  return events.sort((a,b)=>a.minute-b.minute).map(e=>({
    ...e, text:[e.label,e.player,e.detail].filter(Boolean).join(' · '),
  }));
}

export function liveMatchStats(match:Match,minute:number,end:number) {
  const stats=match.stats;
  if(!stats) return [];
  const complete=minute>=end;
  const rows=[match.homeId,match.awayId].map((id,i)=>{
    const cards=(match.cards ?? []).filter(c=>c.teamId===id && c.minute<=minute);
    const kicks=(match.penalties ?? []).filter(k=>k.teamId===id && k.minute!==undefined && k.minute<=minute);
    const incidents=(stats.incidents ?? []).filter(e=>e.teamId===id && e.minute<=minute);
    const onTarget=(match.goals ?? []).filter(g=>!g.isOwnGoal && g.teamId===id && g.minute<=minute).length+
      (stats.savedShots ?? []).filter(s=>s.teamId===id && s.minute<=minute).length+kicks.filter(k=>k.outcome==='saved').length;
    return complete ? [i?stats.awayShots:stats.homeShots,i?stats.awayShotsOnTarget:stats.homeShotsOnTarget,
      i?stats.awayCorners:stats.homeCorners,i?stats.awayYellows:stats.homeYellows,i?stats.awayReds:stats.homeReds]
    : [stats.incidents ? onTarget+incidents.filter(e=>e.kind==='wide').length+kicks.filter(k=>k.outcome==='missed').length : null,
      stats.savedShots ? onTarget : null,stats.incidents ? incidents.filter(e=>e.kind==='corner').length : null,
      cards.filter(c=>c.type==='YELLOW'||c.secondYellow).length,cards.filter(c=>c.type==='RED').length];
  });
  const elapsed=stats.possessionSequence?.slice(0,Math.floor(100*Math.min(1,minute/end)));
  const homeShare=complete ? stats.homePossession : elapsed?.length
    ? Math.round(100*[...elapsed].filter(s=>s==='H').length/elapsed.length) : null;
  const possession={label:'Possession %',home:homeShare,away:homeShare==null?null:100-homeShare};
  const hasChanceXg=stats.homeChanceXg!==undefined&&stats.awayChanceXg!==undefined;
  const xgRow=hasChanceXg
    ? [{label:'xG',home:complete?stats.homeChanceXg!:liveChanceXg(match,match.homeId!,minute),away:complete?stats.awayChanceXg!:liveChanceXg(match,match.awayId!,minute)}]
    : [];
  return [possession,...xgRow,...['Shots','On target','Corners','Yellow cards','Red cards'].map((label,i)=>({label,home:rows[0][i],away:rows[1][i]}))];
}
