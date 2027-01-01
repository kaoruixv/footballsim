import {realisedScore} from './realised'
import {fixtureScorers} from '../engine/club/lightweight'
import {styleName} from '../engine/club/styles'
import {isRivalry,namedRivalry} from '../engine/club/confidence'
import {localDerby} from '../engine/club/locality'
import {useMemo,useRef,useState} from 'react';
import {X,Play} from 'lucide-react';
import {Modal} from '../components/Modal';
import {FixtureScoreline} from '../components/FixtureScoreline';
import {MatchReport,MatchFeed,MatchNumbers,MatchPlayback,playbackEvents} from '../components/MatchPlayback';
import {ScoreEditor} from './ScoreEditor';
import {MatchSheets} from '../components/TeamEditor';
import {clubMatchReport} from '../engine/club/report';
import {clubPreMatchPreview} from '../engine/matchAnalytics';
import {MatchPreview} from '../components/MatchPreview';
import type {State} from '../engine/club/types';
import type {Match} from '../types';
import type {Club,Edition,Fixture,Score} from './contract';
import {Crest} from './Crest';
import {ClubLink,CompetitionLink,GroundLink} from './profiles/context';
import {useProfileData,referenceGround,recordedVenue} from './profiles/data';

const team=(club?:Club)=> <ClubLink className="club-side min-w-0" club={club}/>;
export function fixtureStatus(f:Fixture){
  if(f.historicalUnknown)return f.publishedDate?'Published fixture · result unknown':
    f.publishedPairing?'Published pairing · result unknown':'Historical fixture unknown'
  if(!f.counts)return 'Annulled'
  if(f.source==='simulated'||f.source==='edited'){
    const pairing=f.publishedDate?'published fixture':f.publishedPairing?'published pairing · provisional date':'generated fixture'
    return f.source+' result · '+pairing
  }
  if(f.source!=='scheduled')return f.source
  return f.publishedDate?'Published fixture':f.publishedPairing?'Published pairing · provisional date':'Simulation schedule'
}
export function ClubFixtureCard({fixture:f,clubs,select}:{fixture:Fixture;clubs:Edition['clubs'];select:()=>void}){
  return <div className="fixture-tile club-fixture-tile fm-card w-full rounded-md border p-3 text-left" onClick={select}>
    <div className="mb-2 flex flex-wrap justify-between gap-1 text-[11px] text-muted">
      <span>{f.historicalUnknown&&!f.publishedDate?'Date unknown':f.date??'Date unknown'}{f.stage?' · '+f.stage:''}{f.leg?' · Leg '+f.leg:''}</span>
      <span>{fixtureStatus(f)}</span>
    </div>
    <FixtureScoreline home={team(f.historicalUnknown&&!f.publishedDate&&!f.publishedPairing?undefined:clubs[f.home])} away={team(f.historicalUnknown&&!f.publishedDate&&!f.publishedPairing?undefined:clubs[f.away])}
      score={<span className="fixture-score rounded border border-line bg-canvas px-2 py-1 text-center font-bold text-heading">{f.historicalUnknown?'—':f.score?f.score.hg+' – '+f.score.ag:'vs'}{f.score?.kicks&&<small className="block text-amber-ink">({f.score.kicks.join('–')}p)</small>}</span>}/>
    <div className="mt-2 flex flex-wrap justify-between gap-1 border-t border-line pt-2 text-[11px] text-muted">
      <span>{f.historicalUnknown?'Historical result unknown':f.compact?'Score & scorers':f.score&&!f.players?(f.source==='simulated'?'Team report':'Team score only'):f.score?'Match report':f.date?'Scheduled':'Date unknown'}</span>
      <button type="button" className="font-semibold text-accent-ink" onClick={e=>{e.stopPropagation();select()}}>{f.score?'Match report →':f.historicalUnknown?'View status →':'Open match →'}</button>
    </div>
  </div>
}

// Without a timeline (e.g. a detached player report), only replay recorded events.
export function replayMatch(f:Fixture,edition?:Edition,state?:State):Match|undefined{
  if(state&&edition)return clubMatchReport(f,edition,state);
  const p=f.players,s=f.score;
  if(!s||!p?.goals||f.historicalUnknown||!f.counts||f.source==='historical')return;
  if(p.goals.filter(g=>g.teamId===f.home).length!==s.hg||p.goals.filter(g=>g.teamId===f.away).length!==s.ag)return;
  return {id:f.id,homeId:f.home,awayId:f.away,homeScore:s.hg,awayScore:s.ag,played:true,stage:'GROUP',groupName:f.stage,
    homePen:s.kicks?.[0],awayPen:s.kicks?.[1],wentToExtraTime:p.duration>90,...(p.duration===110?{extraMinutes:20 as const}:{}),goals:p.goals,cards:p.cards,sheets:p.sheets,formations:p.formations};
}
export function ClubMatchCentre({fixture:f,edition,state,close,edit,regenerate,play,blocked,busy,initialEditing=false,initialWatch=false,editor}:{
  editor?:(club:Club)=>React.ReactNode;
  fixture:Fixture;edition:Edition;state?:State;close:()=>void;edit?:(score:Score)=>void;regenerate?:(score?:Score)=>void;play?:()=>void;blocked:boolean;busy?:boolean;initialEditing?:boolean;initialWatch?:boolean
}){
  const [tab,setTab]=useState('Overview');
  const [managing,setManaging]=useState(false);
  const [side,setSide]=useState(f.home);
  const body=useRef<HTMLDivElement>(null);
  const [editing,setEditing]=useState(initialEditing);
  const venueData=useProfileData(!f.historicalUnknown&&!f.neutral?f.home:undefined);
  const ground=referenceGround(venueData?.data,f.date);
  const observed=venueData?.data?.profile?.providerGrounds;
  const recorded=recordedVenue(venueData?.data?.profile,edition.competition,f);
  const reference=ground??(observed?.length===1?observed[0]:undefined);
  const [watch,setWatch]=useState(initialWatch);
  const lightweight=!!f.compact||!!state?.options?.compactReports&&state.settings[edition.competition]==='background';
  const match=useMemo(()=>replayMatch(f,edition,state),[f,edition,state]);
  const preview=useMemo(()=>clubPreMatchPreview(f,edition,state),[f,edition,state]);
  const playerReport=useMemo(()=>match&&f.players?{...f.players,goals:match.goals,award:match.stats?.manOfTheMatch?.playerId}:undefined,[match,f.players]);
  const teams=useMemo(()=>Object.fromEntries([f.home,f.away].flatMap(id=>edition.clubs[id]?[ [id,{id,name:edition.clubs[id].name,code:edition.clubs[id].name.slice(0,3).toUpperCase()}] ]:[])),[edition.clubs,f.home,f.away]);
  const badge=(t:{id:string}|undefined,size:'xs'|'xl')=>size==='xl'?<ClubLink club={t?edition.clubs[t.id]:undefined} size={44} iconOnly/>:<Crest club={t?edition.clubs[t.id]:undefined} size={20}/>;
  const incidents=match?.stats?.incidents??f.players?.incidents;
  const events=useMemo(()=>match?playbackEvents(match,incidents):[],[match,incidents]);
  const year=Number(f.date?.slice(0,4)??edition.season.slice(0,4));
  const first=edition.fixtures.find(x=>x.id===f.firstLeg)?.score;
  const derbyCity=localDerby(f.home,f.away);
  const established=namedRivalry(f.home,f.away,state?.options?.rivalryPolicy);
  const rivalry=isRivalry(f.home,f.away,state?.options?.rivalryPolicy);
  const derbyLabel=established?.label??(derbyCity?'Local derby · '+derbyCity:rivalry?'Rivalry':undefined);
  const status=f.historicalUnknown?'Historical result unknown':f.score&&!realisedScore(f,state?.date)?'Predetermined':f.score?.regulation?'After extra time':f.score?'Full time':blocked?'Play the first leg first':f.date?'Scheduled':'Date unknown';
  if(watch&&match)return <MatchPlayback match={match} nations={teams} competition={edition.competition} year={year}
    close={()=>setWatch(false)} renderBadge={badge} incidents={incidents} playerReport={playerReport}
    firstLeg={first?[first.hg,first.ag]:undefined}/>;
  return <Modal title="Club match centre" onClose={close} className="match-room club-match-centre">
      <div className="match-layout">
        <header className="scoreboard">
          <div className="competition-line"><div><CompetitionLink code={edition.competition} season={edition.season} label={edition.competition}/> · {edition.season}<small>{f.historicalUnknown&&!f.publishedDate?'Date unknown':f.date??'Date unknown'} · {fixtureStatus(f)}{derbyLabel&&(!f.historicalUnknown||f.publishedPairing)&&' · '+derbyLabel}{f.seededClub&&' · Seeded slot: '+edition.clubs[f.seededClub]?.name}</small></div><button onClick={close} aria-label="Close match centre"><X size={19}/></button></div>
          <div className="scores">
            <div><ClubLink className="flex-col text-center" size={44} club={f.historicalUnknown&&!f.publishedDate&&!f.publishedPairing?undefined:edition.clubs[f.home]}/></div>
            <div><strong>{f.historicalUnknown?'—':f.score?f.score.hg+' – '+f.score.ag:'vs'}</strong><small>{status}</small>{f.score?.kicks&&<b>Pen. {f.score.kicks.join('–')}</b>}{first&&f.score&&<b>Aggregate {first.ag+f.score.hg}–{first.hg+f.score.ag}</b>}</div>
            <div><ClubLink className="flex-col text-center" size={44} club={f.historicalUnknown&&!f.publishedDate&&!f.publishedPairing?undefined:edition.clubs[f.away]}/></div>
          </div>
        </header>
        <div className="club-match-actions" role="group" aria-label="Match actions">
          {edit&&<button className="fm-btn" disabled={busy||blocked} onClick={()=>{setEditing(true);setTab('Overview');body.current?.scrollTo(0,0)}}>{f.score?'Edit result':'Enter result'}</button>}
          {regenerate&&<button className="fm-btn" disabled={busy||blocked} onClick={()=>regenerate()}>{f.compact?'Regenerate result':'Regen Full Result'}</button>}
          {regenerate&&!editing&&!f.compact&&<button className="fm-btn" disabled={busy||blocked} onClick={()=>regenerate(f.score)}>Regen Stats for Score</button>}
          {play&&<button className="fm-btn" disabled={busy||blocked} onClick={play}>Sim Match</button>}
          {play&&state&&!lightweight&&<button className="fm-btn fm-btn-primary" disabled={busy||blocked} onClick={()=>{setWatch(true);play()}}><Play size={14}/>Watch Match</button>}
          {match&&<button className="fm-btn fm-btn-primary" onClick={()=>setWatch(true)}><Play size={14}/>Watch replay</button>}
          <button className="fm-btn" onClick={close}>Close</button>
          {busy&&<span role="status" className="text-xs text-muted" aria-live="polite">Updating match…</span>}
        </div>
        <div ref={body} className="p-3">
          {editing&&edit&&<div className="px-3"><ScoreEditor key={f.id+'/'+(f.regeneration??0)} fixture={f} first={first} save={score=>{edit(score);setEditing(false)}} cancel={()=>setEditing(false)} regenerate={regenerate} busy={busy}/></div>}
          {tab==='Overview'&&f.kickoff&&<section className="px-3 pt-3 text-xs">
            <strong>Kickoff tactics and morale{rivalry?established?.kind==='regional-derby'?' · Regional derby':' · Rivalry':derbyCity&&state?.options?.rivalryPolicy?' · Local derby':''}</strong>
            <div className="grid grid-cols-2 gap-2">{[f.home,f.away].map((id,i)=>{
              const t=f.kickoff!.plans[i].tactics??{},m=f.kickoff!.morale[i],fatigue=f.kickoff!.fatigue?.[i],survival=f.kickoff!.survival?.[i]
              return <p key={id}><ClubLink club={edition.clubs[id]} crest={false}/> · {styleName(t)} · Morale {m>=.05?'+':''}{m.toFixed(1)}{fatigue!==undefined&&<> · Congestion {(100*fatigue).toFixed(1)}%</>}{!!survival&&<> · Survival motivation +{100*survival}%</>}</p>
            })}</div>
            <p>Morale ranges from −30 to +30. Recent results against expectations affect confidence.</p>
          </section>}
          <nav className="feed-switch club-match-tabs" aria-label="Match centre views">{(f.compact?['Overview']:['Overview','Lineups','Highlights','All events','Stats']).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
          {play&&editor&&edition.clubs[side]&&<details className="fm-disclosure my-2" onToggle={e=>{if(e.currentTarget.open)setManaging(true)}}>
            <summary>Squad &amp; tactics</summary>
            <div className="flex flex-wrap gap-2 py-2">
              {[f.home,f.away].map(id=><button key={id} className="fm-btn" aria-pressed={side===id}
                onClick={()=>setSide(id)}>{edition.clubs[id]?.name}</button>)}
            </div>
            {managing&&editor(edition.clubs[side])}
          </details>}
          {f.compact&&<section className="p-3"><h3 className="font-semibold">Goalscorers</h3><div className="grid grid-cols-2 gap-3">{[f.home,f.away].map(id=><div key={id}><ClubLink club={edition.clubs[id]}/>{fixtureScorers(f).filter(g=>g.teamId===id).map((g,i)=><p key={i}>{g.name}{g.ownGoal?' (OG)':''}</p>)}{!fixtureScorers(f).some(g=>g.teamId===id)&&<p className="text-xs text-muted">{(id===f.home?f.score?.hg:f.score?.ag)?'Scorers unavailable':'No goals'}</p>}</div>)}</div><p className="text-xs text-muted">Lightweight result · detailed report not retained.</p></section>}
          {tab==='Overview'&&!f.compact&&<div className="p-3 text-sm text-muted">{f.historicalUnknown?status:f.score?(match?.stats?(f.players?'Simulated match · Individual report available.':'Team simulation · No individual match report available.'):'Team-level result · No individual match report available.'):status}{f.score?.regulation&&<p>90 minutes · {f.score.regulation.join(' – ')}</p>}{match?.stats&&<p>Events and statistics are simulated from the result.</p>}<p className="mt-2">{f.neutral?'Neutral site · ':''}Match venue: {recorded?<a className="underline" href={recorded.source} target="_blank" rel="noreferrer">{recorded.name} ↗</a>:'not recorded.'}</p>
            {!recorded&&reference&&<p>{ground?'Home ground reference':'Undated home ground observation'} (not a confirmed match venue): <GroundLink ground={reference}/> · {[reference.city,reference.capacity&&reference.capacity.toLocaleString()+' seats',reference.coordinates?.join(', ')].filter(Boolean).join(' · ')} · <a className="underline" href={reference.source} target="_blank" rel="noreferrer">Source ↗</a></p>}
            {f.originalDate&&<p>Moved from {f.originalDate}</p>}{f.winner&&<p>Tie winner · <ClubLink club={edition.clubs[f.winner]}/></p>}</div>}
          {tab==='Overview'&&preview&&!f.compact&&<div className="px-3 pb-2"><MatchPreview preview={preview} compact={!!f.score}/></div>}
          {tab==='Overview'&&match&&<div className="space-y-3">
            <MatchReport match={match} nations={teams} year={year} renderBadge={badge} events={events} playerReport={playerReport}/></div>}
          {tab==='Lineups'&&(playerReport?<MatchSheets report={playerReport} names={edition.clubs}/>:<p className="p-3 text-sm text-muted">Lineups unavailable.</p>)}
          {(tab==='Highlights'||tab==='All events')&&(match&&events.length?<MatchFeed match={match} nations={teams} year={year} renderBadge={badge} events={tab==='Highlights'?events.filter(e=>!['save','wide','corner'].includes(e.kind)):events}/>:<p className="p-3 text-sm text-muted">Match events unavailable.</p>)}
          {tab==='Stats'&&(match?.stats?<MatchNumbers match={match} nations={teams} playerReport={playerReport}/>:<p className="p-3 text-sm text-muted">Match statistics unavailable.</p>)}
        </div>
      </div>
    </Modal>;
}
