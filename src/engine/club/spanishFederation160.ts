import {editionKey,warning,type Calendar} from './calendar'
import {shuffle} from './match'
import {seniorEntrant} from './reserveRules'
import type {Club,Edition,Score,Start} from './types'
import type {RegistryField} from './registryRules'
import ledger from './spanishFederation160.json'

const code='ESP.FederacionCup'
const lower=ledger.clubs as Record<string,Club>

export function federationGuests(start:Start):Record<string,Club>{
  const ids=start==='2026-01-01'?ledger.entrants:ledger.rights.filter(id=>lower[id])
  return Object.fromEntries(ids.map(id=>[id,{...lower[id]}]))
}

function recordAccess(e:Edition,qualified:string[]){
  for(const club of qualified)e.movements.push({club,kind:'qualification',target:'ESP.Cup',entry:'first round'})
}

function archive(cal:Calendar,e:Edition){
  const first=ledger.matches.filter(g=>g.stage==='R32')
  const ids=first.flatMap(g=>[g.home,g.away])
  if(ids.length!==32||new Set(ids).size!==32||!ids.every(id=>cal.clubs[id]?.association==='ESP'&&!cal.clubs[id].placeholder)){
    e.deferred=true
    warning(e,'Incomplete 2025 national stage. Results require all 32 registered senior identities.')
    return e
  }
  for(const id of ids)cal.add(e,id)
  const alive=new Set(ids)
  for(const [i,row] of ledger.matches.entries()){
    const {home,away,stage,date}=row
    const score=row.score as Score
    const margin=score.hg-score.ag||(score.kicks?score.kicks[0]-score.kicks[1]:0)
    if(!margin||!alive.has(home)||!alive.has(away)||date>=cal.input.start)
      throw new Error('Invalid RFEF elimination record '+i)
    const winner=margin>0?home:away
    alive.delete(winner===home?away:home)
    cal.game(e,{home,away,stage,date,score,winner,tie:stage+'.'+(i+1),leg:1,deciding:true,
      source:'historical',publishedDate:true,publishedPairing:true},undefined,true)
  }
  const qualified=e.fixtures.filter(f=>f.stage==='QF').map(f=>f.winner!)
  if(alive.size!==1||qualified.length!==4||!ledger.qualifiers.every(id=>qualified.includes(id)))
    throw new Error('RFEF archive disagrees with Copa del Rey circular 30')
  recordAccess(e,qualified)
  e.champion=e.fixtures.at(-1)!.winner
  e.complete=true
  warning(e,'Complete RFEF national phase. Four quarterfinal winners earned first-round Copa del Rey admission on 1 October. Territorial qualifying omitted.')
  return e
}

export function federationCup(cal:Calendar,e:Edition,year:number,packet?:RegistryField){
  if(year===2025)return archive(cal,e)
  const groups=packet?.groups??[]
  const field=groups.flat()
  const annex=year===2026&&cal.input.start==='2026-07-01'?ledger.rights:[]
  const hold=(reason:string)=>{e.deferred=true;warning(e,reason);return e}
  if(groups.length!==4||groups.some(group=>group.length!==8)||new Set(field).size!==32||
    !annex.every(id=>field.includes(id))||field.some(id=>cal.clubs[id]?.association!=='ESP'||
      cal.clubs[id].placeholder||!seniorEntrant(cal.clubs[id],cal.input.options)||cal.input.options.reserveParents?.[id]))
    return hold(annex.length?'RFEF Annex 3 confirms twelve sporting rights. Awaiting twenty territorial admissions and four official geographic groups.':
      'Requires four published groups of eight eligible seniors, including territorial admissions. Reserve sides and independent Copa del Rey entrants are excluded.')
  for(const id of field)cal.add(e,id)
  warning(e,'Verified geographic field. Provisional seeded simulation of separate open draws, venues and dates. Extra time then kicks.')
  let pots=groups
  const draw=(ids:string[],key:string)=>shuffle(ids.slice().sort(),cal.input.seed,editionKey(e)+'/'+key)
  const ties=(ids:string[])=>Array.from({length:ids.length/2},(_,i)=>({home:ids[2*i],away:ids[2*i+1]}))
  for(const [stage,on] of [['R32','09-09'],['R16','09-16'],['QF','09-30']]){
    const games=pots.flatMap((ids,i)=>ties(draw(ids,stage+'/'+i)))
    const winners=cal.round(e,stage,games,year+'-'+on)
    if(!winners)return e
    const size=winners.length/4
    pots=pots.map((_,i)=>winners.slice(size*i,(i+1)*size))
  }
  const four=pots.flat()
  recordAccess(e,four)
  const semi=cal.round(e,'SF',[...ties(draw(four.slice(0,2),'AB')),...ties(draw(four.slice(2),'CD'))],year+'-10-14')
  if(!semi)return e
  const winner=cal.round(e,'final',ties(draw(semi,'final')),year+'-11-07')?.[0]
  if(winner){e.champion=winner;e.complete=true}
  return e
}

// These four places replace any generated admissions for the same national
// phase. The old pack-only Rey builder is preserved on unlinked timelines.
export function reyField(e:Edition|undefined,generated:string[]){
  if(!e)return generated
  const qualifiers=e.movements.filter(m=>m.kind==='qualification'&&m.target==='ESP.Cup').map(m=>m.club)
  if(qualifiers.length!==4||new Set(qualifiers).size!==4)return
  return [...generated.filter(id=>!e.clubs[id]),...qualifiers]
}
