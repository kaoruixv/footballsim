import {useEffect,useMemo,useState} from 'react';
import {X,Play} from 'lucide-react';
import {Modal} from '../components/Modal';
import {FixtureScoreline} from '../components/FixtureScoreline';
import {MatchFeed,MatchPlayback} from '../components/MatchPlayback';
import {MatchSheets} from '../components/TeamEditor';
import {matchHighlights} from '../engine/matchEvents';
import type {Match} from '../types';
import type {Club,Edition,Fixture} from './contract';
import {Crest} from './Crest';
import {ClubLink} from './profiles/context';
import {useProfileData,referenceGround} from './profiles/data';

const team=(club?:Club)=> <ClubLink className="club-side min-w-0" club={club}/>;
export function fixtureStatus(f:Fixture){
  if(f.historicalUnknown)return f.publishedDate?'Published fixture · result unknown':
    f.publishedPairing?'Published pairing · result unknown':'Historical fixture unknown'
  if(!f.counts)return 'Annulled'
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
      <span>{f.historicalUnknown?'Historical result unknown':f.score&&!f.players?'Team score only':f.score?'Match report':f.date?'Scheduled':'Date unknown'}</span>
      <button type="button" className="font-semibold text-accent-ink" onClick={e=>{e.stopPropagation();select()}}>{f.score?'Match details →':f.historicalUnknown?'View status →':'Watch or sim →'}</button>
    </div>
  </div>
}

// Read-only adapter for the shared international replay, never used by the
// simulation engine. No national team IDs, invented stats or guessed events.
function reportMatch(f:Fixture):Match|undefined{
  const p=f.players,s=f.score;
  if(!s||!p||f.historicalUnknown||!f.counts)return;
  return {id:f.id,homeId:f.home,awayId:f.away,homeScore:s.hg,awayScore:s.ag,played:true,stage:'GROUP',groupName:f.stage,
    homePen:s.kicks?.[0],awayPen:s.kicks?.[1],wentToExtraTime:p.duration>90,goals:p.goals,cards:p.cards,sheets:p.sheets,formations:p.formations};
}
export function replayMatch(f:Fixture):Match|undefined{
  const match=reportMatch(f);
  if(!match?.goals||match.goals.filter(g=>g.teamId===f.home).length!==f.score!.hg||match.goals.filter(g=>g.teamId===f.away).length!==f.score!.ag)return;
  return match;
}
export function ClubMatchCentre({fixture:f,edition,close,edit,play,blocked,busy,detailed=false}:{fixture:Fixture;edition:Edition;close:()=>void;edit?:()=>void;play?:()=>void;blocked:boolean;busy?:boolean;detailed?:boolean}){
  const [tab,setTab]=useState('Overview');
  const venueData=useProfileData(!f.historicalUnknown&&!f.neutral?f.home:undefined);
  const ground=referenceGround(venueData?.data,f.date);
  const observed=venueData?.data?.profile?.providerGrounds;
  const [watch,setWatch]=useState(false);
  const [watchRequested,setWatchRequested]=useState(false);
  const match=useMemo(()=>replayMatch(f),[f]);
  const report=useMemo(()=>reportMatch(f),[f]);
  useEffect(()=>{if(watchRequested&&f.score&&!busy){setWatchRequested(false);if(match)setWatch(true)}},[watchRequested,f.score,match,busy]);
  const teams=useMemo(()=>Object.fromEntries([f.home,f.away].flatMap(id=>edition.clubs[id]?[ [id,{id,name:edition.clubs[id].name,code:edition.clubs[id].name.slice(0,3).toUpperCase()}] ]:[])),[edition.clubs,f.home,f.away]);
  const badge=(t:{id:string}|undefined,size:'xs'|'xl')=>size==='xl'?<ClubLink club={t?edition.clubs[t.id]:undefined} size={44} iconOnly/>:<Crest club={t?edition.clubs[t.id]:undefined} size={20}/>;
  const events=useMemo(()=>report?matchHighlights(report,f.players?.incidents):[],[report,f.players]);
  const year=Number(f.date?.slice(0,4)??edition.season.slice(0,4));
  const first=edition.fixtures.find(x=>x.id===f.firstLeg)?.score;
  const status=f.historicalUnknown?'Historical result unknown':f.score?'Full time':blocked?'Play the first leg first':f.date?'Scheduled':'Date unknown';
  return <>
    <Modal title="Club match centre" onClose={close} className="match-room club-match-centre">
      <div className="match-layout">
        <header className="scoreboard">
          <div className="competition-line"><div>{edition.competition} · {edition.season}<small>{f.historicalUnknown&&!f.publishedDate?'Date unknown':f.date??'Date unknown'} · {fixtureStatus(f)}{f.seededClub&&' · Seeded slot: '+edition.clubs[f.seededClub]?.name}</small></div><button onClick={close} aria-label="Close match centre"><X size={19}/></button></div>
          <div className="scores">
            <div><ClubLink className="flex-col text-center" size={44} club={f.historicalUnknown&&!f.publishedDate&&!f.publishedPairing?undefined:edition.clubs[f.home]}/></div>
            <div><strong>{f.historicalUnknown?'—':f.score?f.score.hg+' – '+f.score.ag:'vs'}</strong><small>{status}</small>{f.score?.kicks&&<b>Pen. {f.score.kicks.join('–')}</b>}{first&&f.score&&<b>Aggregate {first.ag+f.score.hg}–{first.hg+f.score.ag}</b>}</div>
            <div><ClubLink className="flex-col text-center" size={44} club={f.historicalUnknown&&!f.publishedDate&&!f.publishedPairing?undefined:edition.clubs[f.away]}/></div>
          </div>
        </header>
        <div className="p-3">
          <nav className="feed-switch club-match-tabs" aria-label="Match centre views">{['Overview','Lineups','Highlights','All events','Stats'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
          {tab==='Overview'&&<div className="p-3 text-sm text-muted">{f.historicalUnknown?status:f.score?(f.players?'Recorded match report.':'Team-level result · No individual match report available.'):status}<p className="mt-2">Match venue: not recorded.</p>{ground&&<p>Home ground reference (not a confirmed match venue): {ground.name}{ground.capacity?' · '+ground.capacity.toLocaleString()+' capacity':''} · <a className="underline" href={ground.source} target="_blank" rel="noreferrer">Source ↗</a></p>}{!ground&&observed?.length===1&&<p>Undated home ground observation (not a confirmed match venue): {observed[0].name}{observed[0].capacity?' · '+observed[0].capacity.toLocaleString()+' seats':''} · <a className="underline" href={observed[0].source} target="_blank" rel="noreferrer">Source ↗</a></p>}{f.originalDate&&<p>Moved from {f.originalDate}</p>}{f.winner&&<p>Tie winner · <ClubLink club={edition.clubs[f.winner]}/></p>}</div>}
          {tab==='Lineups'&&(f.players?<MatchSheets report={f.players} names={edition.clubs}/>:<p className="p-3 text-sm text-muted">Lineups unavailable.</p>)}
          {(tab==='Highlights'||tab==='All events')&&(report&&events.length?<MatchFeed match={report} nations={teams} year={year} renderBadge={badge} events={tab==='Highlights'?events.filter(e=>!['save','wide','corner'].includes(e.kind)):events}/>:<p className="p-3 text-sm text-muted">Match events unavailable.</p>)}
          {tab==='Stats'&&(f.detail?<section className="match-numbers"><header>Match stats</header>{[{label:'Possession %',home:f.detail.possession,away:100-f.detail.possession},{label:'xG',home:f.detail.xg[0],away:f.detail.xg[1]}].map(r=><div className="comparison" key={r.label}><div><b>{r.home.toFixed(r.label==='xG'?2:0)}</b><span>{r.label}</span><b>{r.away.toFixed(r.label==='xG'?2:0)}</b></div><div aria-hidden="true"><i style={{width:(r.home+r.away?r.home/(r.home+r.away)*100:0)+'%'}}/><i style={{width:(r.home+r.away?r.away/(r.home+r.away)*100:0)+'%'}}/></div></div>)}</section>:<p className="p-3 text-sm text-muted">Match statistics unavailable.</p>)}
        </div>
        <footer>
          {edit&&<button className="fm-btn" disabled={busy} onClick={edit}>Edit result</button>}
          {play&&<button className="fm-btn fm-btn-primary" disabled={busy||blocked} onClick={play}><Play size={14}/>Play match</button>}
          {play&&detailed&&<button className="fm-btn" disabled={busy||blocked} title="Play and replay if a complete event report is available" onClick={()=>{setWatchRequested(true);play()}}>Play &amp; watch</button>}
          {match&&<button className="fm-btn fm-btn-primary" onClick={()=>setWatch(true)}><Play size={14}/>Watch replay</button>}
          <button className="fm-btn" onClick={close}>Close</button>
        </footer>
      </div>
    </Modal>
    {watch&&match&&<MatchPlayback match={match} nations={teams} competition={edition.competition} year={year} close={()=>setWatch(false)} renderBadge={badge} incidents={f.players?.incidents}/>}
  </>;
}
