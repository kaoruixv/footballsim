import {useState} from 'react'
import {BracketCard,BracketTieCard} from '../components/KnockoutBracket'
import type {Draw,Slot} from '../engine/club'
import {Crest} from './Crest'
import {matchId,seasonId,type Edition,type Fixture,type Pack} from './contract'
import {fixtureStatus} from './ClubMatch'

const labels:Record<string,string>={'round-one':'Round One · best of three','MLS-Cup':'MLS Cup',Q1:'First qualifying round',Q2:'Second qualifying round',Q2C:'Second qualifying round · Champions path',Q2L:'Second qualifying round · League path',Q2M:'Second qualifying round · Main path',Q3:'Third qualifying round',Q3C:'Third qualifying round · Champions path',Q3L:'Third qualifying round · League path',Q3M:'Third qualifying round · Main path',PC:'Qualifying playoffs · Champions path',PL:'Qualifying playoffs · League path',PM:'Qualifying playoffs · Main path','PO-C':'Qualifying playoffs · Champions path','PO-L':'Qualifying playoffs · League path','PO-M':'Qualifying playoffs · Main path',R128:'Round of 128',R64:'Round of 64',R32:'Round of 32',R16:'Round of 16',QF:'Quarter-finals',SF:'Semi-finals',final:'Final',PO:'Qualifying playoffs'}
const label=(stage:string)=>labels[stage]??stage.replace(/^rpl-/,'').replace(/^regions-/,'').replace(/^(R16|QF|SF)(?:-(\d))?$/,(all,round,step)=>labels[round]+(step?' · Stage '+step:'')).replace(/^qual-(\d)$/,'Qualifying round $1').replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())
export const visibleFixture=(f:Fixture)=>!f.historicalUnknown||!!f.publishedDate||!!f.publishedPairing
export const knockout=(f:Fixture)=>!!f.leg||!!f.firstLeg

export function ClubBracket({edition:e,fixtures,open,pack}:{edition:Edition;fixtures:Fixture[];open:(f:Fixture)=>void;pack?:Pack}){
  const [selected,setSelected]=useState('')
  const games=fixtures.filter(visibleFixture)
  const returns=new Map(games.filter(f=>f.firstLeg).map(f=>[f.firstLeg,f]))
  const ids=new Set(games.map(f=>f.id))
  const rounds=new Map<string,Fixture[]>()
  for(const f of games){
    if(f.firstLeg&&ids.has(f.firstLeg))continue
    const stage=f.stage??'Draw'
    if(!rounds.has(stage))rounds.set(stage,[])
    rounds.get(stage)!.push(f)
  }
  // Only published draw slots can name future opponents. Never construct a fixture for them.
  const drawn=new Set(games.map(f=>f.tie))
  const pending=pack?.season===e.season&&!e.complete?pack.ties?.filter((t):t is Draw=>
    !!t&&typeof t==='object'&&'first' in t&&'second' in t&&'id' in t&&!drawn.has(String(t.id))&&!ids.has(matchId(seasonId(e.competition,e.season),String(t.id))))??[]:[]
  if(!rounds.size&&!pending.length)return null
  const slot=(s:Slot)=>'club' in s?(e.clubs[s.club]??pack?.clubs[s.club])?.name??'TBD':label(s.take)+' of '+s.tie
  function game(f:Fixture){
    const score=f.historicalUnknown?undefined:f.score
    const side=(id:string,i:number)=>{
      const club=e.clubs[id]?.placeholder?undefined:e.clubs[id]
      return {team:club?<><Crest club={club} size={18}/><span>{club.name}</span></>:'TBD',
        score:i?score?.ag:score?.hg,penalty:score?.kicks?.[i],won:f.winner===id}
    }
    return {id:f.id,date:f.historicalUnknown&&!f.publishedDate?undefined:f.date,home:side(f.home,0),away:side(f.away,1),
      open:e.clubs[f.home]&&e.clubs[f.away]&&!e.clubs[f.home].placeholder&&!e.clubs[f.away].placeholder?()=>open(f):undefined,
      decision:[score?.regulation&&'AET · 90 min '+score.regulation.join('–'),score?.kicks&&'Penalties '+score.kicks.join('–'),
        (f.historicalUnknown||!f.counts||f.publishedPairing&&!f.publishedDate)&&fixtureStatus(f)].filter(Boolean).join(' · ')}
  }
  const russian=e.competition==='RUS.Cup';
  const panels=russian?[{heading:'RPL path',rounds:[...rounds].filter(([stage])=>stage.startsWith('rpl-'))},
    {heading:'Regions path',rounds:[...rounds].filter(([stage])=>stage.startsWith('regions-'))},
    {heading:'Superfinal',rounds:[...rounds].filter(([stage])=>stage==='final')}]:[{heading:'Knockout stages',rounds:[...rounds]}];
  const stageOptions=[...rounds.keys()]
  const pendingStages=new Map<string,Draw[]>()
  for(const t of pending){const key=String(t.round);pendingStages.set(key,[...pendingStages.get(key)??[],t])}
  const stageName=(stage:string)=>stage.startsWith('rpl-')?'RPL path · '+label(stage):stage.startsWith('regions-')?'Regions path · '+label(stage):label(stage)
  const active=stageOptions.includes(selected)||selected==='pending'&&pending.length?selected:''
  return <section className="club-bracket min-w-0 p-2">
    {(stageOptions.length>1||!!pending.length&&!!stageOptions.length)&&<label className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold">Knockout stage
      <select className="fm-control max-w-full" value={active} onChange={event=>setSelected(event.target.value)}>
        <option value="">All stages</option>{stageOptions.map(stage=><option key={stage} value={stage}>{stageName(stage)}</option>)}
        {!!pending.length&&<option value="pending">Pending draw</option>}
      </select>
    </label>}
    {russian&&<p className="mb-3 text-xs text-muted">RPL group third-place teams and losers of the first two RPL knockout rounds transfer into the Regions path. The path winners meet in the final.</p>}
    {panels.map(panel=>(panel.rounds.some(([stage])=>!active||active===stage)||!russian&&pending.length&&(!active||active==='pending'))?<div key={panel.heading} className="mb-3"><h4 className="mb-2 text-sm font-bold">{panel.heading}</h4>
      {panel.rounds.filter(([stage])=>!active||active===stage).map(([stage,ties])=><section key={stage} data-stage={stage} className="mb-3 rounded-lg border border-line bg-surface p-3">
        <h5 className="mb-2 border-b border-line pb-2 text-xs font-bold"><span>{label(stage)}</span> <span className="font-normal text-muted">· {ties.length} {stage==='round-one'?'games':ties.length===1?'tie':'ties'}</span></h5>
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {ties.map(f=>{
          const second=returns.get(f.id),final=stage==='final'||stage==='MLS-Cup'||stage.endsWith('-final')
          if(!second)return <BracketCard key={f.id} final={final} game={game(f)}
            heading={[f.date,stage==='round-one'?'Game '+f.leg:f.leg===2?'Leg 2':f.deciding===false?'Leg 1':undefined].filter(Boolean).join(' · ')}/>
          const a=f.score,b=second.score
          const summary=a&&b&&!f.historicalUnknown&&!second.historicalUnknown&&f.counts&&second.counts&&<>
            <span>Aggregate · {e.clubs[f.home]?.name} {a.hg+b.ag}–{a.ag+b.hg} {e.clubs[f.away]?.name}</span>
            {second.winner&&<span>Tie winner · {e.clubs[second.winner]?.name}</span>}
          </>
          return <BracketTieCard key={f.id} final={final} summary={summary} legs={[game(f),game(second)]}/>
        })}
      </div></section>)}
      {!russian&&!!pending.length&&(!active||active==='pending')&&<section className="rounded-lg border border-line p-3"><h5 className="mb-2 font-bold text-xs">Pending draw</h5>{[...pendingStages].map(([round,ties])=><div key={round} className="mb-3"><h6 className="mb-2 text-xs font-semibold">Round {round}</h6><div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {ties.map(t=><BracketCard key={t.id} heading={'Round '+t.round+' · '+t.id}
          game={{id:t.id,home:{team:slot(t.first)},away:{team:slot(t.second)}}}/>)}
      </div></div>)}</section>}
    </div>:null)}
  </section>
}
