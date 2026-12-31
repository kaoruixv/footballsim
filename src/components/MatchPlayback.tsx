import {RecordedPlayerLink} from './RecordedPlayerLink';
import {MatchGoals} from './MatchGoals'
import type {PlayerReport} from '../engine/management'
import {MatchSheets} from './TeamEditor'
import {nationalReport} from '../engine/fixtures'
import {HelpText} from './FeatureHelp';
import {venueLabel} from '../data/stadiums';
import {ArrowLeftRight,Award,CircleDot,Flag,HeartPulse,Pause,Play,SkipForward,Target,X} from 'lucide-react';
import {matchHighlights,liveMatchStats,type MatchHighlight} from '../engine/matchEvents';
import {matchDuration} from '../engine/matchDuration';
import {Modal} from './Modal';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {Match,Nation,MatchIncident} from '../types';
import type {ReactNode} from 'react';
import {NationFlag} from './NationFlag';

type PlaybackTeam=Pick<Nation,'id'|'name'|'code'>;
type BadgeRenderer=(team:PlaybackTeam|undefined,size:'xs'|'xl')=>ReactNode;
type Fixture={match:Match; nations:Record<string,PlaybackTeam>; renderBadge?:BadgeRenderer;playerReport?:PlayerReport};
const badge=(team:PlaybackTeam|undefined,year:number,size:'xs'|'xl',renderBadge?:BadgeRenderer)=>renderBadge?renderBadge(team,size):<NationFlag nation={team&&'flag' in team?team as Nation:undefined} year={year} size={size}/>;
const score=(m:Match,id:string|null,time:number)=>(m.goals??[]).filter(g=>g.teamId===id&&g.minute<=time).length;
const important=(event:MatchHighlight)=>!['save','wide','corner'].includes(event.kind);

export function playbackEvents(m:Match,incidents?:MatchIncident[]){
  const end=matchDuration(m);
  const events:MatchHighlight[]=[
    {minute:0,label:'Kickoff',kind:'period'},
    {minute:46,label:'Second half',kind:'period'},
    ...matchHighlights(m,incidents),
    {minute:45,label:'Half-time · '+score(m,m.homeId,45)+'–'+score(m,m.awayId,45),kind:'period'},
    {minute:end,label:(m.wentToExtraTime?'After extra time':'Full-time')+' · '+m.homeScore+'–'+m.awayScore,kind:'period'},
  ];
  if(m.wentToExtraTime) events.unshift({minute:91,label:'Extra time',kind:'period'});
  m.shootout?.forEach((k,i)=>events.push({minute:end+i+1,teamId:k.teamId,kind:'shootout',label:'Penalty '+k.outcome,player:k.taker}));
  return events.sort((a,b)=>a.minute-b.minute);
}

export function MatchReport(props:Fixture&{year:number;events?:MatchHighlight[]}){
  const {match}=props
  return <>
    <MatchGoals match={match} names={props.nations}/>
    {match.played&&<details className="rounded-md border border-line bg-inset p-3 text-xs">
      <summary className="cursor-pointer font-bold">Match events</summary>
      <div className="mt-2 max-h-64 overflow-auto"><MatchFeed {...props}/></div>
    </details>}
    {match.played&&match.stats&&<MatchNumbers {...props}/>}
  </>
}

export function MatchFeed({match,nations,year,renderBadge,events=playbackEvents(match)}:Fixture&{year:number;events?:MatchHighlight[]}){
  const end=matchDuration(match);
  const list=useRef<HTMLOListElement>(null);
  const previous=useRef<{count:number;last?:MatchHighlight}>({count:0});
  useLayoutEffect(()=>{
    const feed=list.current!;
    const old=previous.current;
    previous.current={count:events.length,last:events[events.length-1]};
    const added=events.length-old.count;
    if(!old.count||added<=0||old.last!==events[old.count-1]||!feed.closest('.match-body')||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches||!feed.animate) return;
    const rows=Array.from(feed.children) as HTMLElement[];
    // Start from the current position even when two events arrive within 210 ms.
    const transform=getComputedStyle(feed).transform;
    const moving=transform==='none'?0:new DOMMatrixReadOnly(transform).m42;
    for(const animation of feed.getAnimations()) animation.cancel();
    const offset=rows[added].offsetTop-rows[0].offsetTop-moving;
    if(!offset||feed.parentElement!.scrollTop>2||feed.closest('.match-body')!.scrollTop>2) return;
    const timing={duration:210,easing:'cubic-bezier(.22,.75,.28,1)'};
    // Move the existing feed as one layer, keeping already-read rows stable.
    feed.animate([{transform:'translateY('+(-offset)+'px)'},{transform:'translateY(0)'}],timing);
    for(const row of rows.slice(0,added)) row.animate([{opacity:0},{opacity:1}],timing);
  },[events]);
  return <ol ref={list} className="match-feed">{[...events].reverse().map((e,i)=>{
    const key=[events.length-i,e.kind,e.minute,e.teamId].join('-');
    if(!e.teamId) return <li className="period" key={key}>{e.label}</li>;
    const Icon=e.kind==='substitution'?ArrowLeftRight:e.kind==='corner'?Flag:e.kind==='injury'?HeartPulse:e.kind==='goal'?CircleDot:Target;
    return <li key={key} data-event={e.kind}>
      <time>{e.minute>end?'P'+(e.minute-end):e.minute+'′'}</time>
      {['yellow','red'].includes(e.kind)?<i/>:<Icon size={17}/>}
      <div><b>{e.player}</b> <span>{e.label}</span>{e.detail&&<small>{e.detail}</small>}</div>
      <span className="team-tag">{nations[e.teamId]?.code}{badge(nations[e.teamId],year,'xs',renderBadge)}</span>
    </li>;
  })}</ol>;
}

export function MatchNumbers({match,nations,playerReport,tick=Infinity}:Fixture&{tick?:number}){
  const end=matchDuration(match);
  const stats=match.stats;
  if(!stats) return null;
  const award=stats.manOfTheMatch;
  const rows=liveMatchStats(match,Math.min(end,tick),end);
  const hasLiveXg=rows.some(r=>r.label==='xG');
  if(!hasLiveXg&&tick>=end&&Number.isFinite(stats.homeXg)&&Number.isFinite(stats.awayXg))
    rows.splice(1,0,{label:'Derived xG',home:stats.homeXg,away:stats.awayXg});
  return <section className="match-numbers" aria-label="Live match statistics">
    <header><span>{nations[match.homeId!]?.code}</span>Match stats<span>{nations[match.awayId!]?.code}</span></header>
    {rows.map(({home,away,label})=>{
      const total=(home??0)+(away??0);
      const isXg=label==='xG'||label==='Derived xG';
      const format=(n:number|null)=>n==null?'—':isXg?n.toFixed(2):n+(label==='Possession %'?'%':'');
      return <div className="comparison" key={label}>
        <div><b>{format(home)}</b><HelpText>{label.replace(' %','')}</HelpText><b>{format(away)}</b></div>
        <div aria-hidden="true">{total>0&&<><i style={{width:(home??0)/total*100+'%'}}/><i style={{width:(away??0)/total*100+'%'}}/></>}</div>
      </div>;
    })}
    {tick>=end+(match.shootout?.length??0)&&award&&<div className="match-award">
      <Award size={22}/><div>Player of the match<b><RecordedPlayerLink id={award.playerId} name={award.name} team={nations[award.teamId]?.name} record="Player of the match"/> · {nations[award.teamId]?.code}</b>
      <small>{award.reason}</small></div><strong>{award.rating}</strong>
    </div>}
    {(match.sheets||match.formations)&&tick>=end&&<MatchSheets report={playerReport??nationalReport(match)} names={nations}/>}
    {stats.attendance>0&&!match.venueId?.startsWith('nat_ground_')&&<small>Attendance · {stats.attendance.toLocaleString()}</small>}
  </section>;
}

export function MatchPlayback({match,nations,competition,year,close,remaining,renderBadge,incidents,playerReport,firstLeg}:Fixture&{
  competition:string;year:number;close:()=>void;remaining?:()=>void;incidents?:MatchIncident[];firstLeg?:[number,number];
}){

  const [tick,setTick]=useState(0);
  const progress=useRef<HTMLElement>(null);
  const elapsed=useRef(0);
  const seek=(minute:number)=>{
    elapsed.current=minute;
    if(progress.current) progress.current.style.transform='scaleX('+minute/finish+')';
    setTick(minute);
  };
  const [speed,setSpeed]=useState(1);
  const [paused,setPaused]=useState(false);
  const [view,setView]=useState<'Highlights'|'All events'|'Stats'>('Highlights');
  const events=useMemo(()=>playbackEvents(match,incidents),[match,incidents]);
  const end=matchDuration(match);
  const kicks=match.shootout??[];
  const finish=end+kicks.length;
  const complete=tick>=finish;
  const home=nations[match.homeId!],away=nations[match.awayId!];
  const penalty=(id:string)=>kicks.slice(0,tick-end).filter(k=>k.teamId===id&&k.outcome==='scored').length;
  const filtered=useMemo(()=>view==='All events'?events:events.filter(important),[view,events]);
  const upcoming=filtered.findIndex(e=>e.minute>tick);
  const visible=useMemo(()=>upcoming<0?filtered:filtered.slice(0,upcoming),[filtered,upcoming]);

  useEffect(()=>{
    if(paused||complete) return;
    // One game minute now takes 125 ms at 1× (previously 500 ms).
    // Only the compositor bar needs a frame update. Render stats on whole minutes.
    let last=performance.now(),frame=0;
    const reset=()=>{last=performance.now()};
    const advance=(now:number)=>{
      const prior=Math.floor(elapsed.current);
      if(!document.hidden) elapsed.current=Math.min(finish,elapsed.current+Math.max(0,now-last)*speed/125);
      last=now;
      const minute=Math.floor(elapsed.current);
      if(progress.current) progress.current.style.transform='scaleX('+elapsed.current/finish+')';
      if(prior!==minute) setTick(minute);
      if(minute<finish) frame=requestAnimationFrame(advance);
    };
    document.addEventListener('visibilitychange',reset);
    frame=requestAnimationFrame(advance);
    return ()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',reset)};
  },[paused,complete,finish,speed]);
  const homeGoals=tick>=end?match.homeScore:score(match,match.homeId,tick);
  const awayGoals=tick>=end?match.awayScore:score(match,match.awayId,tick);
  return <Modal title="Fixture playback" onClose={close} className="match-room">
    <div className="match-layout">
    {match.stats?.teamOnly&&<p role="status" className="shrink-0 p-3 text-xs">
      {renderBadge?'Team-level simulation · No individual report available.':match.legacyDetailsUnavailable?'Legacy player details unavailable. Team scores retained.':
        'Team scores only · An eligible starting XI was unavailable.'}
    </p>}
      <header className="scoreboard">
        <div className="competition-line">
          <div>{competition} · {match.groupName??match.stage}{!competition.includes(String(year)) && ' · '+year}
            {match.venueName&&<small>{venueLabel(match.venueId,match.venueName,match.venueCity)}</small>}</div>
          <button onClick={close} aria-label="Close playback"><X size={19}/></button>
        </div>
        <div className="scores">
          {[home,null,away].map((team,i)=>team?
            <div key={i}>{badge(team,year,'xl',renderBadge)}<b>{team.name}</b></div>:
            <div key={i}>
              <strong><em key={'h'+homeGoals}>{homeGoals}</em> <span>–</span> <em key={'a'+awayGoals}>{awayGoals}</em></strong>
              <small aria-live={complete||paused?"polite":"off"}>{complete?(match.wentToExtraTime?'After extra time':'Full-time'):tick>=end?'Shootout':(paused?'Paused · ':'')+tick+'′'}</small>
              {((tick>=end&&kicks.length>0)||(complete&&match.homePen!=null))&&
                <b role="status" aria-atomic="true">Pen. {complete?match.homePen??penalty(home.id):penalty(home.id)}–{complete?match.awayPen??penalty(away.id):penalty(away.id)}</b>}
              {firstLeg&&<b>Aggregate {firstLeg[1]+(homeGoals??0)}–{firstLeg[0]+(awayGoals??0)}</b>}
              {complete&&match.replayScore&&<b>Replay · {match.replayScore}</b>}
            </div>)}
        </div>
        {!complete&&<><div className="player-controls">
          <button onClick={()=>setPaused(!paused)}>{paused?<Play size={14}/>:<Pause size={14}/>}{paused?'Resume':'Pause'}</button>
          <button onClick={()=>setSpeed(speed===4?1:speed*2)} title="Playback speed">{speed}×</button>
          <button onClick={()=>seek(filtered.find(e=>e.minute>tick)?.minute??finish)}>Next highlight<SkipForward size={14}/></button>
        </div><div className="clock-line"><i ref={progress}/></div></>}
      </header>
      <div className="match-body" data-view={view}>
        <section>
          <div className="feed-switch">
            {(['Highlights','All events','Stats'] as const).map(tab=>(tab!=='Stats'||match.stats)&&
              <button key={tab} aria-pressed={view===tab} onClick={()=>setView(tab)}>{tab}</button>)}
          </div>
          <div className="feed-scroll">
            {complete&&match.narrative&&<p>{match.narrative}</p>}
            <MatchFeed match={match} nations={nations} year={year} renderBadge={renderBadge} events={visible}/>
          </div>
        </section>
        <MatchNumbers match={match} nations={nations} tick={tick} playerReport={playerReport}/>
      </div>
      <footer>
        {remaining&&<button className="fm-btn" onClick={remaining}>Sim remaining matchday</button>}
        <button className="fm-btn fm-btn-primary" onClick={()=>complete?close():seek(finish)}>{complete?'Match report':'Skip to result'}</button>
      </footer>
    </div>
  </Modal>;
}
