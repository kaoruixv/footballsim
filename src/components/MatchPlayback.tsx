import {venueLabel} from '../data/stadiums';
import {ArrowLeftRight,Award,CircleDot,Flag,HeartPulse,Pause,Play,SkipForward,Target,X} from 'lucide-react';
import {matchHighlights,liveMatchStats,type MatchHighlight} from '../engine/matchEvents';
import {matchDuration} from '../engine/matchDuration';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {Match,Nation} from '../types';
import {NationFlag} from './NationFlag';

type Fixture={match:Match; nations:Record<string,Nation>};
const score=(m:Match,id:string|null,time:number)=>(m.goals??[]).filter(g=>g.teamId===id&&g.minute<=time).length;
const important=(event:MatchHighlight)=>!['save','wide','corner'].includes(event.kind);

function highlights(m:Match){
  const end=matchDuration(m);
  const events:MatchHighlight[]=[
    {minute:0,label:'Kickoff',kind:'period'},
    {minute:46,label:'Second half',kind:'period'},
    ...matchHighlights(m),
    {minute:45,label:'Half-time · '+score(m,m.homeId,45)+'–'+score(m,m.awayId,45),kind:'period'},
    {minute:end,label:(m.wentToExtraTime?'After extra time':'Full-time')+' · '+m.homeScore+'–'+m.awayScore,kind:'period'},
  ];
  if(m.wentToExtraTime) events.unshift({minute:91,label:'Extra time',kind:'period'});
  m.shootout?.forEach((k,i)=>events.push({minute:end+i+1,teamId:k.teamId,kind:'shootout',label:'Penalty '+k.outcome,player:k.taker}));
  return events.sort((a,b)=>a.minute-b.minute);
}

export function MatchFeed({match,nations,year,events=highlights(match)}:Fixture&{year:number;events?:MatchHighlight[]}){
  const end=matchDuration(match);
  return <ol className="match-feed">{[...events].reverse().map((e,i)=>{
    if(!e.teamId) return <li className="period" key={i}>{e.label}</li>;
    const Icon=e.kind==='substitution'?ArrowLeftRight:e.kind==='corner'?Flag:e.kind==='injury'?HeartPulse:e.kind==='goal'?CircleDot:Target;
    return <li key={i} data-event={e.kind}>
      <time>{e.minute>end?'P'+(e.minute-end):e.minute+'′'}</time>
      {['yellow','red'].includes(e.kind)?<i/>:<Icon size={17}/>}
      <div><b>{e.player}</b> <span>{e.label}</span>{e.detail&&<small>{e.detail}</small>}</div>
      <span className="team-tag">{nations[e.teamId]?.code}<NationFlag nation={nations[e.teamId]} year={year} size="xs"/></span>
    </li>;
  })}</ol>;
}

export function MatchNumbers({match,nations,tick=Infinity}:Fixture&{tick?:number}){
  const end=matchDuration(match);
  const stats=match.stats;
  if(!stats) return null;
  const award=stats.manOfTheMatch;
  const rows=liveMatchStats(match,Math.min(end,tick),end);
  if(tick>=end&&Number.isFinite(stats.homeXg)&&Number.isFinite(stats.awayXg))
    rows.splice(1,0,{label:'Expected goals',home:stats.homeXg,away:stats.awayXg});
  return <section className="match-numbers" aria-label="Live match statistics">
    <header><span>{nations[match.homeId!]?.code}</span>Match stats<span>{nations[match.awayId!]?.code}</span></header>
    {rows.map(({home,away,label})=>{
      const total=(home??0)+(away??0);
      const format=(n:number|null)=>n==null?'—':label==='Expected goals'?n.toFixed(2):n+(label==='Possession %'?'%':'');
      return <div className="comparison" key={label}>
        <div><b>{format(home)}</b>{label.replace(' %','')}<b>{format(away)}</b></div>
        <div aria-hidden="true">{total>0&&<><i style={{width:(home??0)/total*100+'%'}}/><i style={{width:(away??0)/total*100+'%'}}/></>}</div>
      </div>;
    })}
    {tick>=end+(match.shootout?.length??0)&&award&&<div className="match-award">
      <Award size={22}/><div>Player of the match<b>{award.name} · {nations[award.teamId]?.code}</b>
      <small>{award.reason}</small></div><strong>{award.rating}</strong>
    </div>}
    {stats.attendance>0&&!match.venueId?.startsWith('nat_ground_')&&<small>Attendance · {stats.attendance.toLocaleString()}</small>}
  </section>;
}

export function MatchPlayback({match,nations,competition,year,close,remaining}:Fixture&{
  competition:string;year:number;close:()=>void;remaining?:()=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [tick,setTick]=useState(0);
  const [speed,setSpeed]=useState(1);
  const [paused,setPaused]=useState(false);
  const [view,setView]=useState<'Highlights'|'All events'|'Stats'>('Highlights');
  const events=useMemo(()=>highlights(match),[match]);
  const end=matchDuration(match);
  const kicks=match.shootout??[];
  const finish=end+kicks.length;
  const complete=tick>=finish;
  const home=nations[match.homeId!],away=nations[match.awayId!];
  const penalty=(id:string)=>kicks.slice(0,tick-end).filter(k=>k.teamId===id&&k.outcome==='scored').length;
  const filtered=view==='All events'?events:events.filter(important);
  useEffect(()=>{
    const modal=dialog.current!;
    modal.showModal();
    return ()=>modal.close();
  },[]);
  useEffect(()=>{
    if(paused||complete) return;
    const timer=window.setInterval(()=>setTick(t=>Math.min(finish,t+1)),500/speed);
    return ()=>window.clearInterval(timer);
  },[paused,complete,finish,speed]);
  return <dialog ref={dialog} aria-label="Fixture playback" onCancel={e=>{e.preventDefault();close()}} className="match-room">
    <div className="match-layout">
      <header className="scoreboard">
        <div className="competition-line">
          <div>{competition} · {match.groupName??match.stage} · {year}
            {match.venueName&&<small>{venueLabel(match.venueId,match.venueName,match.venueCity)}</small>}</div>
          <button onClick={close} aria-label="Close playback"><X size={19}/></button>
        </div>
        <div className="scores">
          {[home,null,away].map((team,i)=>team?
            <div key={i}><NationFlag nation={team} year={year} size="xl"/><b>{team.name}</b></div>:
            <div key={i}>
              <strong>{tick>=end?match.homeScore:score(match,match.homeId,tick)} <span>–</span> {tick>=end?match.awayScore:score(match,match.awayId,tick)}</strong>
              <small role="status">{complete?(match.wentToExtraTime?'After extra time':'Full-time'):tick>=end?'Shootout':(paused?'Paused · ':'')+tick+'′'}</small>
              {((tick>=end&&kicks.length>0)||(complete&&match.homePen!=null))&&
                <b>Pen. {complete?match.homePen??penalty(home.id):penalty(home.id)}–{complete?match.awayPen??penalty(away.id):penalty(away.id)}</b>}
              {complete&&match.replayScore&&<b>Replay · {match.replayScore}</b>}
            </div>)}
        </div>
        {!complete&&<><div className="player-controls">
          <button onClick={()=>setPaused(!paused)}>{paused?<Play size={14}/>:<Pause size={14}/>}{paused?'Resume':'Pause'}</button>
          <button onClick={()=>setSpeed(speed===4?1:speed*2)} title="Playback speed">{speed}×</button>
          <button onClick={()=>setTick(filtered.find(e=>e.minute>tick)?.minute??finish)}>Next highlight<SkipForward size={14}/></button>
        </div><div className="clock-line"><i style={{width:tick/finish*100+'%'}}/></div></>}
      </header>
      <div className="match-body" data-view={view}>
        <section>
          <div className="feed-switch">
            {(['Highlights','All events','Stats'] as const).map(tab=>(tab!=='Stats'||match.stats)&&
              <button key={tab} aria-pressed={view===tab} onClick={()=>setView(tab)}>{tab}</button>)}
          </div>
          <div className="feed-scroll">
            {complete&&match.narrative&&<p>{match.narrative}</p>}
            <MatchFeed match={match} nations={nations} year={year} events={filtered.filter(e=>e.minute<=tick)}/>
          </div>
        </section>
        <MatchNumbers match={match} nations={nations} tick={tick}/>
      </div>
      <footer>
        {remaining&&<button className="fm-btn" onClick={remaining}>Sim remaining matchday</button>}
        <button className="fm-btn fm-btn-primary" onClick={()=>complete?close():setTick(finish)}>{complete?'Match report':'Skip to result'}</button>
      </footer>
    </div>
  </dialog>;
}
