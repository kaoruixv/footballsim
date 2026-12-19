import {entryDecisions} from '../data/participation';
import type { TimelineState } from '../types';

export function forkRussiaPlayoff(state: TimelineState, idx: number) {
  const branch = structuredClone(state);
  const zone = branch.activeTournament?.qualificationZones?.[idx];
  const tie = zone?.groups.find(g => g.nationIds.includes('russia'));
  if (!zone?.reviewPlayoffEligibility || zone.currentRound !== 2 || !tie ||
      zone.groups.some(g => g.matches.some(m => m.played))) return;
  const fixture = tie.cancelledPlayoffFixture ?? tie.matches[0];
  if (!fixture || fixture.played) return;
  const allow = Boolean(tie.walkoverWinnerId);
  if (allow) {
    zone.playoffExclusions = zone.playoffExclusions?.filter(id => id !== 'russia');
    tie.matches = [fixture];
    delete tie.walkoverWinnerId;
    delete tie.cancelledPlayoffFixture;
  } else {
    zone.playoffExclusions = [...(zone.playoffExclusions ?? []), 'russia'];
    tie.cancelledPlayoffFixture = fixture;
    tie.walkoverWinnerId = tie.nationIds.find(id => id !== 'russia');
    tie.matches = [];
  }
  return { branch, allow };
}

export function setEligibilityDecision(prev: TimelineState, idx: number, suspend: boolean, team = 'russia') {
  const t=prev.activeTournament;
  const decision=entryDecisions.find(d=>d.team===team && d.competition===t?.type && d.year===t.year);
  if(!t?.qualificationZones || !decision) return prev;
  const zones=t.qualificationZones.map((z,i)=>{
    if(i!==idx) return z;
    if(decision.afterMatches!==undefined){
      const lateDecisions=(z.lateDecisions ?? []).filter(d=>d.team!==team);
      if(suspend)lateDecisions.push({team,round:decision.round!,afterMatches:decision.afterMatches});
      return {...z,lateDecisions};
    }
    const field=decision.phase==='FINALS_EXCLUSION'?'finalsExcludedIds':decision.phase==='PLAYOFF_SUSPENSION'?'playoffExclusions':'qualifyingSuspensions';
    const ids=(z[field] ?? []).filter(id=>id!==team);
    return {...z,[field]:suspend?[...ids,team]:ids};
  });
  return {...prev,activeTournament:{...t,qualificationZones:zones}};
}
