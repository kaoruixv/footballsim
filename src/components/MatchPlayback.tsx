import {useEffect,useState} from 'react';
import type {Match,Nation} from '../types';

export function MatchPlayback({match,nations,close,remaining}:{match:Match;nations:Record<string,Nation>;close:()=>void;remaining?:()=>void}) {
  const [minute,setMinute]=useState(0);
  const [speed,setSpeed]=useState(1);
  const [paused,setPaused]=useState(false);
  const goals=match.goals ?? [];
  const events=[
    ...goals.map(g=>({minute:g.minute,text:g.scorerName+' · Goal'})),
    ...(match.cards ?? []).map(c=>({minute:c.minute,text:c.playerName+' · '+c.type.toLowerCase()+' card'})),
    ...(match.penalties ?? []).filter(k=>k.outcome!=='scored').map(k=>({minute:k.minute!,text:k.taker+' · penalty '+k.outcome}))
  ].sort((a,b)=>a.minute-b.minute);
  const end=match.wentToExtraTime?120:90;
  useEffect(()=>{
    if (paused || minute>=end) return;
    const timer=window.setInterval(()=>setMinute(m=>Math.min(end,m+1)),400/speed);
    return ()=>window.clearInterval(timer);
  },[paused,speed,end,minute]);
  const score=(id:string|null)=>goals.filter(g=>g.teamId===id && g.minute<=minute).length;
  return <div role="dialog" aria-label="Fixture playback" className="fixed inset-0 z-50 overflow-y-auto bg-inset p-4">
    <header className="sticky top-0 mx-auto max-w-3xl space-y-2 border-b border-line bg-inset py-3">
      <h3 className="font-mono-num text-xl font-bold">{nations[match.homeId!]?.code} {minute===end?match.homeScore:score(match.homeId)} – {minute===end?match.awayScore:score(match.awayId)} {nations[match.awayId!]?.code} · {minute}′</h3>
      <div className="flex flex-wrap gap-2">
        <button className="fm-btn" onClick={()=>setPaused(!paused)}>{paused?'Resume':'Pause'}</button>
        <button className="fm-btn" onClick={()=>setSpeed(speed===4?1:speed*2)}>{speed}×</button>
        <button className="fm-btn" onClick={()=>setMinute(events.find(e=>e.minute>minute)?.minute ?? end)}>Next highlight</button>
        <button className="fm-btn" onClick={close}>Match report</button>
      </div>
    </header>
    {events.filter(e=>e.minute<=minute).map((e,i)=><p key={i} className="fm-card mx-auto my-1 max-w-3xl rounded-md px-3 py-2 text-sm">{e.minute}′ · {e.text}</p>)}
    {minute===end && match.shootout?.map((k,i)=><p key={i} className="fm-card mx-auto my-1 max-w-3xl rounded-md px-3 py-2 text-sm">Shootout {i+1} · {k.taker} · {k.outcome}</p>)}
    {remaining && <button className="fm-btn mt-3" onClick={remaining}>Sim remaining matchday</button>}
  </div>;
}
