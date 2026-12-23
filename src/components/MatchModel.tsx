import type {SimSettings} from '../types';

type Model=NonNullable<SimSettings['matchModel']>;
const details:Record<Model,string>={
  classic:'Uses the previous scoring and home advantage settings with updated match laws and eligibility.',
  calibrated:'Experimental era and draw rates, repeat penalties and stronger crowds. Travel settings stay independent. A zero home boost still disables venue effects.',
  neutral:'Uses classic scoring without squad rating or positional adjustments. Players still take penalties and receive match credit.'
};

export function MatchModel({value='classic',change}:{value?:Model;change:(model:Model)=>void}){
  return <label className="block min-w-0 text-xs font-semibold text-ink">
    Match model
    <select className="my-1 block w-full rounded-md border border-line bg-inset p-2 text-heading"
      aria-label="Match model" value={value} onChange={e=>change(e.target.value as Model)}>
      <option value="classic">Classic</option>
      <option value="calibrated">Experimental calibration</option>
      <option value="neutral">Roster-neutral</option>
    </select>
    <span className="block text-[11px] font-normal text-muted">{details[value]}</span>
  </label>;
}
