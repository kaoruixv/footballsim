import { venueLabel } from '../data/stadiums';
import {matchHighlights,liveMatchStats} from '../engine/matchEvents';
import {matchDuration} from '../engine/matchDuration';
import {useEffect,useRef,useState} from 'react';
import type {Match,Nation} from '../types';
import {NationFlag} from './NationFlag';

type Highlight = {minute:number; text:string; teamId?:string};

export function MatchPlayback({match,nations,competition,year,close,remaining}:{
  match:Match; nations:Record<string,Nation>; competition:string; year:number; close:()=>void; remaining?:()=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [tick,setTick]=useState(0);
  const [speed,setSpeed]=useState(1);
  const [paused,setPaused]=useState(false);
  const goals=match.goals ?? [];
  const end=matchDuration(match);
  const kicks=match.shootout ?? [];
  const finish=end+kicks.length;
  const minute=Math.min(tick,end);
  const complete=tick>=finish;
  const home=nations[match.homeId!], away=nations[match.awayId!];
  const score=(id:string|null,time:number)=>goals.filter(g=>g.teamId===id && g.minute<=time).length;
  const events:Highlight[]=[
    {minute:0,text:'First half · Kickoff'},
    {minute:46,text:'Second half · Kickoff'},
    ...(match.wentToExtraTime?[{minute:91,text:'Extra time · Kickoff'}]:[]),
    ...matchHighlights(match),
    {minute:45,text:'Half-time · '+score(match.homeId,45)+'–'+score(match.awayId,45)},
    {minute:end,text:'Full-time · '+match.homeScore+'–'+match.awayScore},
    ...kicks.map((k,i)=>({minute:end+i+1,teamId:k.teamId,text:'Shootout · '+k.taker+' · '+k.outcome})),
  ].sort((a,b)=>a.minute-b.minute);
  useEffect(()=>{
    const modal=dialog.current!;
    modal.showModal();
    return ()=>modal.close();
  },[]);
  useEffect(()=>{
    if (paused || complete) return;
    const timer=window.setInterval(()=>setTick(t=>Math.min(finish,t+1)),500/speed);
    return ()=>window.clearInterval(timer);
  },[paused,complete,finish,speed]);
  const award=match.stats?.manOfTheMatch;
  return <dialog ref={dialog} aria-label="Fixture playback" onCancel={e=>{e.preventDefault();close()}}
    className="m-auto w-[calc(100%-1rem)] max-w-2xl overflow-hidden rounded-xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/90 backdrop:backdrop-blur-md">
    <div className="flex max-h-[88dvh] flex-col">
      <header className="shrink-0 space-y-3 border-b border-line p-3 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs text-muted">{competition} · {match.groupName ?? match.stage} · {year}
            {match.venueName && <span className="block">{venueLabel(match.venueId,match.venueName,match.venueCity)}</span>}</p>
          <button className="fm-btn" onClick={close} aria-label="Close playback">×</button>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
          {[home,null,away].map((team,i)=>team
            ? <div key={i} className="min-w-0 text-sm font-bold text-heading"><NationFlag nation={team} year={year}/><div>{team.name}</div></div>
            : <div key={i}><strong className="font-mono-num text-2xl text-heading">{minute===end?match.homeScore:score(match.homeId,minute)} – {minute===end?match.awayScore:score(match.awayId,minute)}</strong>
              <div className="text-xs font-semibold text-muted">{complete?'Full-time':tick>end?'Penalties':minute+'′'}</div></div>)}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button className="fm-btn" disabled={complete} onClick={()=>setPaused(!paused)}>{paused?'Resume':'Pause'}</button>
          <button className="fm-btn" disabled={complete} onClick={()=>setSpeed(speed===4?1:speed*2)}>{speed}×</button>
          <button className="fm-btn" disabled={complete} onClick={()=>setTick(events.find(e=>e.minute>tick)?.minute ?? finish)}>Next highlight</button>
        </div>
      </header>
      <div className="min-h-0 overflow-y-auto p-3 sm:p-5">
        {match.stats && <section aria-label="Live match statistics" className="mb-3 rounded-md border border-line bg-inset p-2">
          <div className="mb-1 flex justify-between text-xs font-bold"><span>{home.code}</span><span>Match stats</span><span>{away.code}</span></div>
          {liveMatchStats(match,minute,end).map(r=><div key={r.label} className="grid grid-cols-[1fr_auto_1fr] text-xs">
            <span className="font-mono-num text-emerald-ink">{r.home ?? '—'}</span><span className="text-muted">{r.label}</span>
            <span className="text-right font-mono-num text-sky-ink">{r.away ?? '—'}</span>
          </div>)}
        </section>}
        {complete && <div className="mb-3 rounded-md border border-line bg-inset p-3 text-sm">
          {match.homePen!=null && <p>Penalties · {home.code} {match.homePen}–{match.awayPen} {away.code}</p>}
          {match.replayScore && <p>Replay · {match.replayScore}</p>}
          {match.stats && <p>Shots on target · {home.code} {match.stats.homeShotsOnTarget}–{match.stats.awayShotsOnTarget} {away.code}</p>}
          {award && <p className="font-semibold text-amber-ink">Man of the Match · {award.name}{award.reason && ' · '+award.reason}</p>}
          {match.narrative && <p>{match.narrative}</p>}
        </div>}
        <ol className="space-y-1">{events.filter(e=>e.minute<=tick).reverse().map((e,i)=>
          <li key={i} className={'grid gap-2 text-xs '+(e.teamId?'grid-cols-[1fr_2.5rem_1fr] items-center':'rounded bg-raised p-1.5 text-center font-semibold text-muted')}>
            {e.teamId ? <>
              <span className="text-left font-semibold text-emerald-ink">{e.teamId===home.id && e.text}</span>
              <span className="text-center font-mono-num text-muted">{e.minute>end?'P'+(e.minute-end):e.minute+'′'}</span>
              <span className="text-right font-semibold text-sky-ink">{e.teamId===away.id && e.text}</span>
            </> : e.text}
          </li>)}</ol>
      </div>
      <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line p-3">
        {remaining && <button className="fm-btn" onClick={remaining}>Sim remaining matchday</button>}
        <button className="fm-btn fm-btn-primary" onClick={close}>{complete?'Match report':'Skip to result'}</button>
      </footer>
    </div>
  </dialog>;
}
