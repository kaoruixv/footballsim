import {useEffect,useState} from 'react';
import {loadReputation,reputationAnchor,type ReputationAnchor,type ReputationEstimate} from './reputation';

const membershipLabels={current:'Current',carry:'Carried forward',historical:'Historical',unknown:'Unknown'};
export function ReputationReference({anchor,estimate,error,loading}:{anchor?:ReputationAnchor;estimate?:ReputationEstimate;error?:boolean;loading?:boolean}){
  return <section className="rounded border border-line p-3" aria-label="Opening reputation estimate">
    <h3 className="font-bold">Opening reputation estimate</h3>
    {!anchor?<p className="text-xs text-muted">No dated estimate for this opening.</p>:
      loading?<p role="status" className="text-xs text-muted">Loading reputation estimates…</p>:
      error?<p role="alert" className="text-xs text-muted">Could not load reputation estimates.</p>:
      !estimate?<p className="text-xs text-muted">No estimate available for this club at {anchor}.</p>:<>
        <p className="text-xs text-muted">Research snapshot · {anchor} · {estimate[2]} confidence</p>
        <div className="grid grid-cols-2 gap-2 mt-2">
          {(['Domestic','Worldwide'] as const).map((label,i)=><div key={label} className="rounded bg-inset p-2"><p className="text-xs text-muted">{label}</p><strong>{estimate[i as 0|1].toLocaleString('en-US')}/10,000</strong></div>)}
        </div>
        <p className="text-xs text-muted mt-2">Opening membership evidence: {membershipLabels[estimate[3]]}.{estimate[4]?' Model prior only; no direct reputation evidence.':''}</p>
        <p className="text-xs text-muted">Fixed opening reference, not a verified rating or a match simulation input.</p>
      </>}
  </section>;
}
export function ClubReputation({id,start}:{id:string;start?:string}){
  const anchor=reputationAnchor(start);
  const [result,set]=useState<{id:string;anchor:ReputationAnchor;estimate?:ReputationEstimate;error?:boolean}>();
  useEffect(()=>{
    if(!anchor)return;
    const controller=new AbortController();
    loadReputation(id,anchor,controller.signal).then(estimate=>{
      if(!controller.signal.aborted)set({id,anchor,estimate});
    },()=>{
      if(!controller.signal.aborted)set({id,anchor,error:true});
    });
    return ()=>controller.abort();
  },[id,anchor]);
  const current=result?.id===id&&result.anchor===anchor?result:undefined;
  return <ReputationReference anchor={anchor} estimate={current?.estimate} error={current?.error} loading={!!anchor&&!current}/>;
}
