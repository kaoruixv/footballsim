import type {Match} from '../types';

export function matchHighlights(match:Match) {
  const events=[
    ...(match.goals ?? []).map(g=>({minute:g.minute,teamId:g.teamId,text:
      (g.isPenalty?'Penalty goal':g.isOwnGoal?'Own goal':'Goal')+' · '+g.scorerName+(g.assistName?' · Assist: '+g.assistName:'')})),
    ...(match.cards ?? []).map(c=>({minute:c.minute,teamId:c.teamId,text:
      (c.secondYellow?'Second yellow · Sent off':c.type==='RED'?'Red card':'Yellow card')+' · '+c.playerName})),
    ...(match.penalties ?? []).flatMap(k=>k.minute!==undefined && k.outcome!=='scored'
      ? [{minute:k.minute,teamId:k.teamId,text:'Penalty '+k.outcome+' · '+k.taker+(k.outcome==='saved'?' · Save: '+k.keeper:'')}] : []),
    ...(match.stats?.savedShots ?? []).map(s=>({...s,text:'Shot on target · '+(s.player?s.player+' · ':'')+'Saved'})),
    ...(match.stats?.incidents ?? []).map(e=>({...e,text:e.kind==='substitution'?'Substitution · '+e.replacement+' on / '+e.player+' off':
      (e.kind==='corner'?'Corner':e.kind==='injury'?'Injury':'Shot off target')+' · '+e.player})),
  ];
  return events.sort((a,b)=>a.minute-b.minute);
}

export function liveMatchStats(match:Match,minute:number,end:number) {
  const stats=match.stats;
  if(!stats) return [];
  const complete=minute>=end;
  const rows=[match.homeId,match.awayId].map((id,i)=>{
    const cards=(match.cards ?? []).filter(c=>c.teamId===id && c.minute<=minute);
    const kicks=(match.penalties ?? []).filter(k=>k.teamId===id && k.minute!==undefined && k.minute<=minute);
    const incidents=(stats.incidents ?? []).filter(e=>e.teamId===id && e.minute<=minute);
    const onTarget=(match.goals ?? []).filter(g=>g.teamId===id && g.minute<=minute).length+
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
  return [possession,...['Shots','On target','Corners','Yellow cards','Red cards'].map((label,i)=>({label,home:rows[0][i],away:rows[1][i]}))];
}
