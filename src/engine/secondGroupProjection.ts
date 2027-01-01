import type { Nation, SimSettings, Tournament, TournamentGroup } from '../types';
import { needsFinalsSecondGroupStage, resolveFinalsGroupPlayoffs, startFinalRounds } from './simulator';
import { withPrediction } from './simulationContext';

/**
 * Draw the next finals group stage from a detached table of provisional and
 * realised scores. This is a projected-path transition, not a live transition:
 * the source matches remain exactly as they were (including reservations),
 * and no official table, title, discipline or nation state is published.
 */
export function projectSecondGroupStep(
  t: Tournament,
  nations: Record<string, Nation>,
  settings: SimSettings,
): Tournament {
  if(!needsFinalsSecondGroupStage(t)||!t.groups.length||
    t.groups.some(g=>g.matches.some(m=>!m.played&&!m.predetermined)))return t;

  const shadowGroups:TournamentGroup[]=t.groups.map(g=>({
    ...g,officialTable:undefined,matches:g.matches.map(m=>m.predetermined??m),
  }));
  const resolved=resolveFinalsGroupPlayoffs(shadowGroups,t,nations,settings,m=>m,true);

  // Some historical group formats require a tied-place runoff. Expose just
  // the extra fixture shell to the forecast runner, never its assumed winner.
  // Keep the original group metadata and reservation/played status intact.
  if(resolved.some(g=>g.matches.some(m=>!m.played))){
    const groups=t.groups.map((g,i)=>{
      const added=resolved[i].matches.filter(m=>!g.matches.some(old=>old.id===m.id));
      return added.length?{...g,matches:[...g.matches,...added]}:g;
    });
    return groups.some((g,i)=>g!==t.groups[i])?{...t,groups}:t;
  }

  const next=withPrediction(t.id+'/projected-second-groups',0,()=>
    startFinalRounds({...t,groups:resolved,knockoutMatches:[]},nations));
  if(next.status!=='GROUPS'||!next.firstStageGroups?.length||!next.groups.length)return t;
  // startFinalRounds stamps official tables on the shadow. Keep the raw
  // first-stage rows instead, so live readers never count a reserved score.
  return {...t,firstStageGroups:t.groups,groups:next.groups,
    secondStageLabel:next.secondStageLabel,knockoutMatches:[]};
}
