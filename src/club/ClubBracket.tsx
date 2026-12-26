import {BracketCard,BracketPanel,BracketRound,BracketTieCard} from '../components/KnockoutBracket'
import type {Draw,Slot} from '../engine/club'
import {Crest} from './Crest'
import {matchId,seasonId,type Edition,type Fixture,type Pack} from './contract'
import {fixtureStatus} from './ClubMatch'

const labels:Record<string,string>={R16:'Round of 16',QF:'Quarter-finals',SF:'Semi-finals',final:'Final',PO:'Qualifying playoffs'}
const label=(stage:string)=>labels[stage]??stage.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())
export const visibleFixture=(f:Fixture)=>!f.historicalUnknown||!!f.publishedDate||!!f.publishedPairing
export const knockout=(f:Fixture)=>!!f.leg||!!f.firstLeg

export function ClubBracket({edition:e,fixtures,open,pack}:{edition:Edition;fixtures:Fixture[];open:(f:Fixture)=>void;pack?:Pack}){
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
  return <section className="club-bracket min-w-0 p-2">
    <h4 className="mb-2 text-sm font-bold">Knockout bracket</h4>
    <BracketPanel>
      {Array.from(rounds,([stage,ties])=><BracketRound key={stage} label={label(stage)}>
        {ties.map(f=>{
          const second=returns.get(f.id),final=stage==='final'||stage.endsWith('-final')
          if(!second)return <BracketCard key={f.id} final={final} game={game(f)}
            heading={[f.date,f.leg===2?'Leg 2':f.deciding===false?'Leg 1':undefined].filter(Boolean).join(' · ')}/>
          const a=f.score,b=second.score
          const summary=a&&b&&!f.historicalUnknown&&!second.historicalUnknown&&f.counts&&second.counts&&<>
            <span>Aggregate · {e.clubs[f.home]?.name} {a.hg+b.ag}–{a.ag+b.hg} {e.clubs[f.away]?.name}</span>
            {second.winner&&<span>Tie winner · {e.clubs[second.winner]?.name}</span>}
          </>
          return <BracketTieCard key={f.id} final={final} summary={summary} legs={[game(f),game(second)]}/>
        })}
      </BracketRound>)}
      {!!pending.length&&<BracketRound label="Pending draw">
        {pending.map(t=><BracketCard key={t.id} heading={'Round '+t.round+' · '+t.id}
          game={{id:t.id,home:{team:slot(t.first)},away:{team:slot(t.second)}}}/>)}
      </BracketRound>}
    </BracketPanel>
  </section>
}
