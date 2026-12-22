import {useMemo} from 'react';
import {computeFifaRankingScores} from '../engine/seeding';
import type {DrawPot,TimelineState} from '../types';
import {NationFlag} from './NationFlag';

export function PotGrid({pots,state,year}:{pots:DrawPot[];state:TimelineState;year:number}) {
  const ranks=useMemo(()=>{
    const {scores}=computeFifaRankingScores(state.nations,state.currentYear,state.tournaments);
    const teams=Object.values(state.nations).filter(n=>n.active).sort((a,b)=>scores[b.id]-scores[a.id] || a.name.localeCompare(b.name));
    return new Map(teams.map((n,i)=>[n.id,i+1]));
  },[state.nations,state.currentYear,state.tournaments]);
  return <div className="grid gap-2.5 rounded-lg border border-line bg-inset p-3 sm:grid-cols-2 lg:grid-cols-3">
    {pots.map(pot=><section key={pot.potNumber} className="rounded border border-line bg-surface p-2.5">
      <div className="mb-1.5 flex flex-wrap justify-between gap-1 text-[10px] uppercase">
        <strong className="text-amber-ink">{pot.label}</strong>
        <span className="text-muted">{pot.historicalRanks?'FIFA rank · '+pot.rankDate:'Sim world rank · '+state.currentYear}</span>
      </div>
      <div className="flex flex-wrap gap-1">{pot.nationIds.map(id=>{
        const rank=pot.historicalRanks ? pot.historicalRanks[id] : ranks.get(id);
        const nation=state.nations[id];
        return <span key={id} title={nation?.name} className="inline-flex items-center gap-1 rounded bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-heading">
          <NationFlag nation={nation} year={year} size="xs"/>{nation?.code ?? id}
          <span className="font-mono-num text-muted">{rank?'#'+rank:'—'}</span>
        </span>;
      })}</div>
    </section>)}
  </div>;
}
