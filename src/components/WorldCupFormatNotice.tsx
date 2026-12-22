import {useState} from 'react';
import {editionMode,fieldSize,resolveWorldCupSizeForYear} from '../engine/schedule';
import {getEligibleNations} from '../engine/simulator';
import type {DrawMode,TimelineState,TournamentSize} from '../types';

function Field({label,size,detail}:{label:string;size:number;detail?:string}) {
  return <div className="min-w-0 rounded bg-[#141724] p-2">
    <div className="text-xs text-slate-300">{label}</div>
    <strong>{size} teams</strong>
    <div aria-hidden="true" className="my-1 grid max-w-36 grid-cols-8 gap-1">
      {Array.from({length:size},(_,i)=><i key={i} className="h-1.5 rounded-sm bg-violet-400"/>)}
    </div>
    {detail && <div className="text-xs">{detail}</div>}
  </div>;
}

export function WorldCupFormatNotice({year,state,onChoose}:{year:number;state:TimelineState;onChoose:(mode:DrawMode)=>void}) {
  const [options,setOptions]=useState(false);
  const previous=state.tournaments.filter(t=>t.type==='WORLD_CUP' && t.year<year).sort((a,b)=>b.year-a.year)[0];
  const eligible=getEligibleNations(state.nations,'WORLD_CUP',year,[],state.settings.ignoreHistoricalBans,state.settings.ignoreWw2Pause).length;
  const priorMode=editionMode(state,year-4);
  const baseline=previous?.teamCount ?? fieldSize(priorMode) ?? (priorMode==='TIMELINE'?16:resolveWorldCupSizeForYear(year-4,eligible,state.settings));
  const proposed=year===1982?24:year===1998?32:48;
  const saved=state.settings.editionRules?.[year];
  const effective=saved ?? editionMode(state,year);
  const currentDetail=previous?.finalsFormat==='STRAIGHT_KNOCKOUT'?'Straight knockout':
    priorMode==='HISTORICAL_DRAW' && year===1982 && baseline===16?'4 groups of 4 → second group stage → final':
    baseline===32?'8 groups of 4 → round of 16':baseline===24?'6 groups of 4 → round of 16':
    baseline===16?'4 groups of 4 → quarterfinals':undefined;
  const keep:DrawMode=baseline===16 && (previous?.drawMode==='TIMELINE' || priorMode==='TIMELINE')?'TIMELINE':`FIELD_${baseline as TournamentSize}`;
  const detail=year===1982?'6 groups of 4 → second group stage → semifinals':year===1998?'8 groups of 4 → round of 16':'12 groups of 4 → round of 32';
  return <section className="fm-panel space-y-2 rounded p-3" aria-label={year+' World Cup format'}>
    <h3 className="font-bold">{year} World Cup · {baseline<proposed?'Expand the field?':'Review the format'}</h3>
    <div className="grid grid-cols-2 gap-2"><Field label={previous?previous.year+' finals':'Current field'} size={baseline} detail={currentDetail}/>
      <Field label="Historical proposal" size={proposed} detail={detail}/></div>
    <p role="status" className="text-xs">{saved?'Selected':'Default'} for {year}: {effective==='HISTORICAL_DRAW'?'historical format':(fieldSize(effective) ?? 16)+' teams · alternate format'}</p>
    <div className="flex flex-wrap gap-2">
      <button className="fm-btn" onClick={()=>onChoose('HISTORICAL_DRAW')}>Apply change</button>
      <button className="fm-btn" onClick={()=>onChoose(keep)}>Keep {baseline} teams</button>
      <button className="fm-btn" aria-expanded={options} onClick={()=>setOptions(!options)}>Other formats</button>
    </div>
    {options && <div className="flex flex-wrap gap-2">{([16,24,32,48,64] as const).filter(n=>n<=eligible).map(n=>
      <button className="fm-btn" key={n} onClick={()=>onChoose(n===16?'TIMELINE':`FIELD_${n}`)}>{n} teams</button>)}</div>}
    <p className="text-xs text-slate-300">Applies to this edition. Alternate fields use simulated qualifying draws.</p>
  </section>;
}
