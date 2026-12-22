import type {DrawPot,TimelineState} from '../types';
import {NationFlag} from './NationFlag';

export function PotGrid({pots,state,year,method,original}:{
  pots:DrawPot[];state:TimelineState;year:number;method?:string;original?:string[][];
}) {
  const name=(id:string)=>state.nations[id]?.name??id;
  const entrants=new Set(pots.flatMap(p=>p.nationIds));
  const recordedIds=new Set(original?.flat());
  const recorded=!!original && !method?.startsWith('Simulated') &&
    (method?/historical|recorded/i.test(method):pots.every(p=>!p.seedMetricLabel && p.nationIds.every(id=>recordedIds.has(id))));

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
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer py-1 font-semibold text-accent-ink">{pot.label} · Names and seeding</summary>
        <p className="py-1 text-muted">{pot.historicalRanks
          ? 'Recorded FIFA ranking'+(pot.rankDate?' · '+pot.rankDate:'')
          : recorded?'Recorded pot · no dated ranks':pot.seedMetricLabel?'Simulated seeding · '+pot.seedMetricLabel:
            method?.startsWith('Simulated')?method:method&& !/historical|recorded|saved/i.test(method)?
              'Simulated seeding · '+method:'Saved pot · ranking source unavailable'}</p>
        <ul className="divide-y divide-line">{pot.nationIds.map(id=><li key={id} className="flex flex-wrap justify-between gap-1 py-1">
          <span>{name(id)}</span>
          <strong>{pot.historicalRanks?.[id]!=null?'#'+pot.historicalRanks[id]:pot.seedValues?.[id]??''}</strong>
        </li>)}</ul>
        {recorded&&pot.nationIds.some(id=>!recordedIds.has(id))&&<p className="mt-1 text-muted">
          {pot.nationIds.filter(id=>!recordedIds.has(id)).map(name).join(', ')} entered this pot because the replay field differs from the recorded field.
          {original?.[pot.potNumber-1]?.some(id=>!entrants.has(id))&&
            ' Original entrants missing here · '+original[pot.potNumber-1].filter(id=>!entrants.has(id)).map(name).join(', ')+'.'}
        </p>}
      </details>
    </section>)}
  </div>;
}
