import {useEffect, useMemo, useRef, useState} from 'react';
import {CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp} from 'lucide-react';
import type {Match, TimelineState} from '../types';
import {publishedFixtureDate} from '../data/historical/combinedFixtureRecords';
import {day} from '../engine/dateMath';
import {canPlayLeg} from '../engine/fixtures';
import {nationalDate, validNationalDate} from '../engine/nationalCalendar';
import {calendarFixtureDate} from '../engine/nationalFixtureDates';
import {getAllTournamentMatches} from '../engine/simulator';
import {nationalResultPhase} from '../engine/temporal';
import {careerEditions} from '../engine/timelineStats';
import {FixtureScoreline} from './FixtureScoreline';
import './nationalCalendar.css';

type Props = {
  state: TimelineState;
  busy: boolean;
  onAdvance: (date:string)=>void;
  onOpen: (id:string)=>void;
};
const first='1904-01-01', last='9999-12-31';
const dateLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const monthLabel=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
const stages:Partial<Record<Match['stage'],string>>={
  QUAL:'Qualifying', PLAYOFF:'Playoff', GROUP:'Group stage', QF:'Quarter-final',
  SF:'Semi-final', THIRD:'Third place', FINAL:'Final',
};

function fixtures(state:TimelineState) {
  return careerEditions({...state,abandonedTournaments:[]}).flatMap(t=>
    getAllTournamentMatches(t).filter(m=>m.homeId&&m.awayId&&(m.played||!t.historicalIncomplete)).map(m=>({
      t,m,date:calendarFixtureDate(t,m,nationalDate(state)),
    }))
  ).filter(row=>validNationalDate(row.date)).sort((a,b)=>a.date.localeCompare(b.date));
}

export function NationalCalendar({state,busy,onAdvance,onOpen}:Props) {
  const today=nationalDate(state);
  const active=!!(state.nationalCalendar||state.nationalDate);
  const [selected,select]=useState(today);
  const selectedDay=useRef<HTMLButtonElement>(null);
  const moving=useRef(false);
  useEffect(()=>{
    if(moving.current)selectedDay.current?.focus();
    moving.current=false;
  },[selected]);
  const [teamId,setTeam]=useState('');
  const [expanded,setExpanded]=useState(true);
  useEffect(()=>select(today),[today]);
  const name=(id:string)=>state.nations[id]?.name??id;
  const rows=useMemo(()=>fixtures(state),[state]);
  const teams=useMemo(()=>Array.from(new Set(rows.flatMap(({m})=>[m.homeId!,m.awayId!])))
    .sort((a,b)=>name(a).localeCompare(name(b))),[rows]);
  const team=teams.includes(teamId)?teamId:'';
  const filtered=team?rows.filter(({m})=>m.homeId===team||m.awayId===team):rows;
  const next=filtered.find(({m,t})=>!m.played&&canPlayLeg(t,m));
  const nextDay=next&&next.date<today?today:next?.date;
  const start=selected.slice(0,7)+'-01';
  const date=new Date(start);
  const offset=(date.getUTCDay()+6)%7;
  const count=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  const dates=new Set(filtered.map(r=>r.date));
  // Unresolved qualifiers can share a projected day. Keep keyboard access
  // to the rest of the tournament independent of the size of that draw.
  const pageSize=24;
  const [limit,setLimit]=useState(pageSize);
  useEffect(()=>setLimit(pageSize),[selected,team]);
  const matches=filtered.filter(r=>r.date===selected);
  const previous=filtered.filter(r=>r.date<selected).at(-1);
  const following=filtered.find(r=>r.date>selected);
  const advanceThrough=(target:string)=>onAdvance(day(target,1));

  return <section aria-label="National calendar" className="national-calendar fm-panel mx-3.5 mt-3.5 rounded-lg text-xs lg:mx-4">
    <div className="flex flex-wrap items-center justify-between gap-2 p-3">
      <div>
        <button type="button" className="flex items-center gap-2 text-sm font-bold text-heading"
          aria-label={expanded?'Hide calendar':'Show calendar'} aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
          <CalendarDays size={16} className="text-accent-ink"/> National calendar
          <time dateTime={today} className="text-accent-ink">{dateLabel.format(new Date(today))}</time>
          {expanded?<ChevronUp size={15}/>:<ChevronDown size={15}/>}
        </button>
        <p className="mt-1 text-muted">{active?'Future scores count after matchday.':
          'Independent play · Open the schedule to reserve future scores until matchday.'}</p>
      </div>
      <div className="flex flex-wrap gap-1">
        {!active&&<button className="fm-btn fm-btn-primary" disabled={busy} onClick={()=>onAdvance(today)}>Open schedule</button>}
        <button className="fm-btn" disabled={busy||today>=last} onClick={()=>advanceThrough(today)}>Advance 1 day</button>
        <button className="fm-btn" disabled={busy||!nextDay||nextDay>=last}
          title={nextDay?'Advance all competitions through '+nextDay:'No pending fixtures'}
          onClick={()=>nextDay&&advanceThrough(nextDay)}>Next fixture</button>
      </div>
    </div>
    {expanded&&<div className="national-calendar__body border-t border-line">
      <div className="min-w-0 bg-inset p-2">
        <div className="flex items-center justify-between gap-1">
          <button className="fm-btn" aria-label="Previous month" disabled={start<=first}
            onClick={()=>select(day(start,-1).slice(0,7)+'-01')}><ChevronLeft size={14}/></button>
          <strong>{monthLabel.format(date)}</strong>
          <button className="fm-btn" aria-label="Next month" disabled={start>='9999-12-01'}
            onClick={()=>select(day(start,count))}><ChevronRight size={14}/></button>
          <button className="fm-btn" onClick={()=>select(today)}>Today</button>
        </div>
        <div className="national-calendar__month mt-1 grid grid-cols-7 text-center">
          {['Mo','Tu','We','Th','Fr','Sa','Su'].map(d=><span className="text-[10px] text-muted" key={d}>{d}</span>)}
          {Array.from({length:count},(_,i)=>{
            const key=day(start,i);
            return <button key={key} style={i===0?{gridColumnStart:offset+1}:undefined}
              ref={key===selected?selectedDay:undefined} tabIndex={key===selected?0:-1}
              onKeyDown={event=>{
                const delta=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:
                  event.key==='ArrowDown'?7:event.key==='ArrowUp'?-7:0;
                if(!delta)return;
                event.preventDefault();
                const target=day(key,delta);
                if(validNationalDate(target)){
                  moving.current=true;
                  select(target);
                }
              }}
              aria-pressed={key===selected} aria-current={key===today?'date':undefined}
              aria-label={key+(dates.has(key)?' · Fixtures':'')} className={dates.has(key)?'has-fixtures':''}
              onClick={()=>select(key)}>{i+1}</button>;
          })}
        </div>
      </div>
      <div className="min-w-0 p-2">
        <div className="flex flex-wrap items-center gap-1">
          <input type="date" aria-label="Calendar date" className="fm-control" min={first} max={last} value={selected}
            onChange={e=>{if(e.target.value&&e.target.validity.valid)select(e.target.value)}}/>
          <button className="fm-btn fm-btn-primary" disabled={busy||selected<today||selected>=last}
            onClick={()=>advanceThrough(selected)}>Advance through date</button>
          <select aria-label="Filter by team" className="fm-control min-w-0 flex-1"
            value={team} onChange={e=>setTeam(e.target.value)}>
            <option value="">All teams</option>
            {teams.map(id=><option key={id} value={id}>{name(id)}</option>)}
          </select>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-muted">
          <strong>{matches.length} {matches.length===1?'fixture':'fixtures'} · {dateLabel.format(new Date(selected))}</strong>
          {previous&&<button className="font-semibold text-accent-ink hover:underline" onClick={()=>select(previous.date)}>
            ← {dateLabel.format(new Date(previous.date))}</button>}
          {following&&<button className="font-semibold text-accent-ink hover:underline" onClick={()=>select(following.date)}>
            {dateLabel.format(new Date(following.date))} →</button>}
        </div>
        <div key={selected+team} className="mt-1 max-h-40 overflow-auto">
          {!matches.length&&<p className="py-3 text-muted">{rows.length?
            'Select a marked day to view fixtures. Projected dates may change after draws or rest days.':
            'No fixtures scheduled. Open a competition from the annual schedule below.'}</p>}
          {matches.slice(0,limit).map(({t,m,date})=>{
            const phase=nationalResultPhase(m);
            const score=m.predetermined&&!m.played?m.predetermined:m;
            const projected=!m.played&&publishedFixtureDate(t,m)!==date&&(m.fixtureDate!==date||m.projectedFixtureDate);
            return <button className="national-calendar__fixture w-full border-t border-line px-1 py-2 hover:bg-raised" key={t.id+'/'+m.id}
              disabled={busy} onClick={()=>onOpen(t.id)}>
              <div className="mb-1 text-[11px] text-muted">
                {t.name} · {stages[m.stage]??m.stage}{m.zoneName?' · '+m.zoneName:''}
                {projected?' · Projected date':''}
                {phase==='predetermined'&&<span className="text-amber-ink"> · Predetermined</span>}
                {phase==='realised'&&<span className="text-accent-ink"> · Played</span>}
              </div>
              <FixtureScoreline className="font-semibold text-heading"
                home={<span className="text-right">{name(m.homeId!)}</span>}
                away={<span className="text-left">{name(m.awayId!)}</span>}
                score={<span className="rounded bg-inset px-2 py-1 tabular-nums">
                  {score.homeScore==null?'vs':score.homeScore+'–'+score.awayScore}
                  {score.homePen!=null?' ('+score.homePen+'–'+score.awayPen+' pens)':''}
                </span>}/>
            </button>;
          })}
          {matches.length>limit&&<button type="button" className="fm-btn" onClick={event=>{
            const list=event.currentTarget.parentElement;
            setLimit(limit+pageSize);
            requestAnimationFrame(()=>list?.querySelectorAll<HTMLButtonElement>('.national-calendar__fixture')[limit]?.focus());
          }}>Show more fixtures ({matches.length-limit} remaining)</button>}
        </div>
      </div>
    </div>}
  </section>;
}
