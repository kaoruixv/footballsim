import type {DrawPot,TimelineState} from '../types';
import {NationFlag} from './NationFlag';

export function PotGrid({pots,state,year}:{pots:DrawPot[];state:TimelineState;year:number}) {
  return <div className="grid gap-2.5 rounded-lg border border-line bg-inset p-3 sm:grid-cols-2 lg:grid-cols-3">
    {pots.map(pot=><section key={pot.potNumber} className="rounded border border-line bg-surface p-2.5">
      <div className="mb-1.5 flex flex-wrap justify-between gap-1 text-[10px] uppercase">
        <strong className="text-amber-ink">{pot.label}</strong>
      </div>
      <div className="flex flex-wrap gap-1">{pot.nationIds.map(id=>{
        const nation=state.nations[id];
        return <span key={id} title={nation?.name} className="inline-flex items-center gap-1 rounded bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-heading">
          <NationFlag nation={nation} year={year} size="xs"/>{nation?.code ?? id}
        </span>;
      })}</div>
    </section>)}
  </div>;
}
