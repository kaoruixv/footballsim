import {useEffect,useRef,useState} from 'react';
import type {Fixture,Score} from './contract';
import {reachableShootout} from '../engine/shootout';

export function ScoreEditor({fixture:f,first,save,cancel,regenerate,busy}:{fixture:Fixture;first?:Score;save:(s:Score)=>void;cancel:()=>void;regenerate?:(s:Score)=>void;busy?:boolean}) {
  const score:Score=f.score??{hg:0,ag:0};
  const [hg,setHome]=useState(String(score.hg));
  const [ag,setAway]=useState(String(score.ag));
  const carry=first?first.ag-first.hg:0;
  const tied=f.deciding && !f.drawWinner && Number(hg)-Number(ag)+carry===0 && (!f.awayGoalsRule||first?.ag===Number(ag));
  const allowExtra=f.deciding&&!f.directKicks&&!f.noExtraTime;
  const [extra,setExtra]=useState(!!score.regulation);
  const [error,setError]=useState('');
  const submitting=useRef(false);
  useEffect(()=>{if(!busy)submitting.current=false;},[busy]);
  return <form className="flex flex-wrap justify-center gap-2 py-2" onSubmit={e=>{
    if(busy||submitting.current){e.preventDefault();return;}
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const next:Score={hg:Number(hg),ag:Number(ag)};
    const unchanged=next.hg===score.hg && next.ag===score.ag;
    if(allowExtra&&extra){
      const home=Number(data.get('home90')),away=Number(data.get('away90'));
      if(home-away+carry!==0||home>next.hg||away>next.ag){
        setError('The tie must be level after 90 minutes. Final goals must include all regulation goals.');
        return;
      }
      next.regulation=[home,away];
    }
    if(tied) {
      const h=data.get('homeKicks'), a=data.get('awayKicks');
      if(h || a){
        if(!h || !a || Number(h)===Number(a)) {
          setError('Enter two different shootout scores or leave both blank.');
          return;
        }
        next.kicks=[Number(h),Number(a)];
        if(!reachableShootout(next.kicks)&&String(next.kicks)!==String(score.kicks)){
          setError('That shootout would have ended earlier. Check the penalty totals.');
          return;
        }
      }
    }
    if(regenerate&&(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='regenerate'){submitting.current=true;regenerate(next);return;}
    if (f.score && unchanged && String(next.regulation)===String(score.regulation) && String(next.kicks)===String(score.kicks)) return cancel();
    submitting.current=true;
    save(next);
  }}>
    <input type="number" inputMode="numeric" name="hg" aria-label="Home goals" className="fm-control w-20"
      min={0} max={99} required value={hg} onChange={e=>{setHome(e.target.value);setError('')}}/>
    <input type="number" inputMode="numeric" name="ag" aria-label="Away goals" className="fm-control w-20"
      min={0} max={99} required value={ag} onChange={e=>{setAway(e.target.value);setError('')}}/>
    {allowExtra&&<label className="w-full text-xs"><input type="checkbox" checked={extra}
      onChange={e=>{setExtra(e.target.checked);setError('')}}/> After extra time · enter final goals above</label>}
    {allowExtra&&extra&&<fieldset className="w-full space-x-2">
      <legend className="mb-1 text-xs">90 minutes</legend>
      {['home90','away90'].map((name,i)=><input key={name} name={name} type="number" required
        aria-label={i?'Away goals at 90 minutes':'Home goals at 90 minutes'} inputMode="numeric" min={0} max={99}
        defaultValue={score.regulation?.[i]??Math.max(0,i?carry:-carry)} className="fm-control w-20" onChange={()=>setError('')}/>)}
    </fieldset>}
    {tied && <fieldset className="w-full space-x-2">
      <legend className="mb-1 w-full text-xs text-muted">Shootout · Leave both blank to simulate</legend>
      {['homeKicks','awayKicks'].map((name,i)=><input key={name} name={name} type="number"
        aria-label={i?'Away shootout goals':'Home shootout goals'} inputMode="numeric" min={0} max={99}
        className="fm-control w-20" defaultValue={score.kicks?.[i]} onChange={()=>setError('')}/>)}
    </fieldset>}
    {error && <p role="alert" className="w-full text-red-ink">{error}</p>}
    <button disabled={busy} className="fm-btn fm-btn-primary">Save score</button>
    {regenerate&&<button disabled={busy} type="submit" value="regenerate" className="fm-btn">Regen Stats for Score</button>}
    <button type="button" className="fm-btn" onClick={cancel}>Cancel</button>
  </form>;
}

