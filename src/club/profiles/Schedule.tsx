import {realisedScore} from '../realised'
import {fixtureScorers} from '../../engine/club/lightweight'
import {matchFormResult} from '../recentForm'
import {useEffect,useMemo,useRef,useState} from 'react'
import {ChevronDown} from 'lucide-react'
import {CompetitionLogo} from '../../components/CompetitionLogo'
import {ClubLink,CompetitionLink,GroundLink} from './context'
import type {Edition,Fixture,Pack} from '../contract'
import {seasonLabel} from '../tableInsights'
import {recordedVenue,referenceGround,type ProfileData} from './data'
import type {clubProfileRecord} from './model'

type Entry={edition:Edition;fixture:Fixture}
const months=new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'})
const key=({edition:e,fixture:f}:Entry)=>[e.competition,e.season,f.id].join('/')
export function matchSummary(id:string,{edition,fixture:f}:Entry,pack?:Pack,firstUnplayed?:string){
  const home=f.home===id,opponent=edition.clubs[home?f.away:f.home]
  const date=f.historicalUnknown&&!f.publishedDate?undefined:f.date
  const original=pack?.season===edition.season?pack.opening?.postponed:undefined
  const delayed=original?.home===f.home&&original.away===f.away&&original.round===f.round||
    f.originalDate&&(!date||date>f.originalDate)
  const s=f.counts&&!f.historicalUnknown?f.score:undefined
  const pending=s&&!realisedScore(f,firstUnplayed)
  const status=!f.counts?f.score?'Annulled':'Cancelled':f.historicalUnknown?'Result unknown':pending?'Predetermined':s?'Completed':delayed?'Postponed':'Upcoming'
  const pair=(a:number,b:number)=>home?a+'–'+b:b+'–'+a
  const first=f.firstLeg?edition.fixtures.find(g=>g.id===f.firstLeg&&!g.historicalUnknown&&g.counts)?.score:undefined
  const extras=s?[s.regulation&&'AET',s.kicks&&'Pens '+pair(...s.kicks),first&&'Agg '+pair(first.ag+s.hg,first.hg+s.ag)].filter(Boolean).join(' · '):''
  return {date,status,opponent,extras,venue:f.neutral?'N':home?'H':'A',
    result:s&&!pending?matchFormResult(s,home):undefined,score:s&&pair(s.hg,s.ag)}
}

// Display only retained goal events, never infer a scorer or minute from a score.
export function scheduleScorers(id:string,f:Fixture,firstUnplayed?:string){
  if(!f.counts||f.historicalUnknown||!realisedScore(f,firstUnplayed))return ''
  const goals=f.compact?fixtureScorers(f).map(g=>({...g,minute:undefined})):
    (f.players?.goals??[]).filter(g=>g.scorerName&&!g.teamOnly).map(g=>({teamId:g.teamId,name:g.scorerName,id:g.scorerId,ownGoal:g.isOwnGoal,minute:g.minute}))
  const groups=new Map<string,{name:string;minutes:number[];count:number}>()
  for(const g of goals){
    if(g.teamId!==id||!g.name)continue
    const key=JSON.stringify([g.id??g.name,!!g.ownGoal])
    const group=groups.get(key)??{name:g.name+(g.ownGoal?' (OG)':''),minutes:[],count:0}
    group.count++
    if(typeof g.minute==='number'&&Number.isFinite(g.minute))group.minutes.push(g.minute)
    groups.set(key,group)
  }
  return [...groups.values()].map(g=>g.name+(g.minutes.length?' '+g.minutes.sort((a,b)=>a-b).map(m=>m+'′').join(', '):g.count>1?' ×'+g.count:'')).join('; ')
}

const roundNames:Record<string,string>={QF:'Quarter-finals',SF:'Semi-finals',final:'Final',R128:'Round of 128',R64:'Round of 64',R32:'Round of 32',R16:'Round of 16',Q1:'First qualifying round',Q2:'Second qualifying round',Q3:'Third qualifying round',PO:'Playoffs'}
export function scheduleCompetitionTitle(title:string,f:Fixture){
  const stage=f.stage
  if(!stage||stage==='league'||!f.tie&&!f.leg&&!Object.hasOwn(roundNames,stage))return title
  const round=roundNames[stage]??stage.replace(/^round-(\d+)$/,'Round $1').replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())
  return title+' · '+round
}

export function Schedule({id,record,data,open,today}:{id:string;record:ReturnType<typeof clubProfileRecord>;data?:ProfileData;open:(m:Entry)=>void;today?:string}){
  const [chosen,choose]=useState('')
  const [competition,filter]=useState('')
  const [expanded,expand]=useState('')
  const list=useRef<HTMLDivElement>(null)
  const all=useMemo(()=>{
    const packs=new Map(record.packs.map(p=>[p.competition,p]))
    const annual=record.current[0]?.season.length===4
    return record.editions.flatMap(edition=>edition.fixtures.flatMap(fixture=>{
      if(fixture.home!==id&&fixture.away!==id||fixture.historicalUnknown&&!fixture.publishedPairing&&!fixture.publishedDate)return []
      const entry={edition,fixture}
      const info=matchSummary(id,entry,packs.get(edition.competition),record.state?.date)
      // A calendar-year continental cup may span two domestic seasons.
      let season=edition.season
      if(record.current.length&&info.date&&annual!==(season.length===4)){
        const y=Number(info.date.slice(0,4))-Number(!annual&&info.date.slice(5)<'07-01')
        season=annual?String(y):y+'-'+String(y+1).slice(-2)
      }
      return [{...entry,...info,season,key:key(entry)}]
    })).sort((a,b)=>(a.date??'9999').localeCompare(b.date??'9999')||a.key.localeCompare(b.key))
  },[id,record])
  const seasons=[...new Set(all.map(m=>m.season))].sort().reverse()
  const current=record.current.find(e=>seasons.includes(e.season))?.season??seasons[0]
  const season=seasons.includes(chosen)?chosen:current
  const matches=all.filter(m=>m.season===season)
  const codes=[...new Set(matches.map(m=>m.edition.competition))]
  const code=codes.includes(competition)?competition:''
  const shown=matches.filter(m=>!code||code===m.edition.competition)
  const next=season===current&&shown.find(m=>m.date&&(!today||m.date>=today)&&(m.status==='Upcoming'||m.status==='Predetermined'||m.status==='Postponed'))
  const groups=new Map<string,typeof shown>()
  for(const m of shown){
    const month=m.date?.slice(0,7)??''
    if(!groups.has(month))groups.set(month,[])
    groups.get(month)!.push(m)
  }
  useEffect(()=>{
    const box=list.current,el=box?.querySelector<HTMLElement>('[data-next]')
    if(box)box.scrollTop=el?el.offsetTop-(el.closest('section')?.querySelector('h3')?.offsetHeight??28):0
  // Playing a fixture changes data-next. Keep the report's opener in view
  // until the user changes the schedule filters or advances the calendar.
  },[season,code,today])
  if(!seasons.length)return <p>No available fixtures.</p>
  return <section className="min-w-0">
    <div className="mb-2 flex flex-wrap gap-2">
      <select className="fm-control max-w-full" aria-label="Fixture season" value={season} onChange={ev=>{choose(ev.target.value);filter('')}}>
        {seasons.map(s=><option key={s} value={s}>{seasonLabel(s)}</option>)}</select>
      <select className="fm-control min-w-0 max-w-full flex-1 basis-40" aria-label="Filter profile fixtures by competition" value={code} onChange={ev=>filter(ev.target.value)}>
        <option value="">All competitions</option>{codes.map(c=><option key={c} value={c}>{record.title(c)}</option>)}</select>
    </div>
    <div className="relative max-h-[48dvh] overflow-y-auto rounded border border-line" ref={list} aria-label="Club schedule" role="region" tabIndex={0}>
      {Array.from(groups,([month,entries])=><section key={month}>
        <h3 className="sticky top-0 z-10 bg-raised px-2 py-1.5 text-xs font-bold">{month?months.format(new Date(month+'-01')):'Date unknown'}</h3>
        <ul>{entries.map(m=>{
          const {edition:e,fixture:f,opponent,status,result,score,date,extras,venue}=m
          const title=record.title(e.competition),competitionTitle=scheduleCompetitionTitle(title,f),name=opponent?.name??'Unknown'
          const scorers=scheduleScorers(id,f,record.state?.date)
          const recorded=recordedVenue(data?.profile,e.competition,f)
          const ground=venue==='H'?referenceGround(data,date):undefined
          const active=expanded===m.key
          return <li key={m.key} data-next={m===next||undefined} className="border-t border-line text-xs">
            <div className="flex items-center">
              <div className="club-schedule-row">
                <span className="text-center tabular-nums">{date?.slice(-2)??'—'}</span>
                <span className="text-muted">{venue}</span>
                <span className="min-w-0"><ClubLink club={opponent} size={20}/>
                  <span className="club-schedule-competition"><CompetitionLink code={e.competition} season={e.season} label={title}><span className="inline-flex min-w-0 items-center gap-1.5"><CompetitionLogo code={e.competition} size={16}/><span className="min-w-0">{competitionTitle}</span></span></CompetitionLink></span>
                  {scorers&&<span className="club-schedule-scorers" title={scorers}>{scorers}</span>}
                </span>
                <button type="button" aria-label={['Match details',name,date??'Date unknown',title,venue,status,result,score,extras].filter(Boolean).join(' · ')} onClick={()=>open(m)}
                  className="text-right tabular-nums hover:underline">{result?<span className="club-form items-center"><b>{score}</b><span className={result}>{result}</span></span>:
                  <span className={m===next?'font-bold text-accent-ink':'text-muted'}>{status}{score&&<b className="block">{score}</b>}</span>}
                  {extras&&<small className="hidden sm:block">{extras}</small>}</button>
              </div>
              <button className="p-2" aria-label={'Fixture information · '+name} aria-expanded={active} onClick={()=>expand(active?'':m.key)}>
                <ChevronDown size={15} className={active?'rotate-180':''}/></button>
            </div>
            <div hidden={!active} className="px-3 pb-2 text-muted">
              <p>{date??'Date unknown'} · <CompetitionLink code={e.competition} season={e.season} label={title}><span className="inline-flex items-center gap-1"><CompetitionLogo code={e.competition} size={16}/>{competitionTitle}</span></CompetitionLink> · <ClubLink club={opponent} crest={false}/> · {status}</p>
              <p>{[f.publishedPairing&&!f.publishedDate&&!f.score?'Provisional date':undefined,f.stage,f.round&&(f.projectedMatchday?'Projected round ':'Matchday ')+f.round,f.leg&&'Leg '+f.leg,extras,f.gapFallback&&'Simulated opening gap',f.originalDate&&'Moved from '+f.originalDate].filter(Boolean).join(' · ')}</p>
              {scorers&&<p className="mt-1 break-words"><strong>Goalscorers:</strong> {scorers}</p>}
              {recorded?<a href={recorded.source} target="_blank" rel="noreferrer" className="underline">{recorded.name}</a>:
                ground&&<p>Home ground reference · <GroundLink ground={ground}/> · Match venue unconfirmed</p>}
            </div>
          </li>
        })}</ul>
      </section>)}
    </div>
    <p className="mt-2 text-xs text-muted">Scores from the club’s perspective. Shootouts are listed separately.</p>
  </section>
}
