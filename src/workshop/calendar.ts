import {day} from '../engine/workshop/calendar'
import {leaguePhase,roundRobin} from '../engine/workshop/formats'
import {shuffle} from '../engine/workshop/match'
import {knockout,type Stage} from './schema'

// An odd field needs a bye in every round. Keep complete distance classes
// on the circle so everyone plays exactly k/2 home and k/2 away games.
export function phaseSchedule(ids:string[],games:number,seed:number,key:string){
  const n=ids.length
  if(n%2===0 && games%2===0)return leaguePhase(ids,games,seed,key)
  const ring=shuffle(ids.slice().sort(),seed,key)
  const rounds=roundRobin(ring,1)
  if(n%2===0){
    const paired=games===1?[]:leaguePhase(ids,games-1,seed,key)
    return [...paired,rounds[games-1]]
  }
  const index=new Map(ring.map((id,i)=>[id,i]))
  return rounds.map(round=>round.flatMap(({home,away})=>{
    const gap=(index.get(away)!-index.get(home)!+n)%n
    if(gap<=games/2)return [{home,away}]
    if(n-gap<=games/2)return [{home:away,away:home}]
    return []
  }))
}

// Reserve every possible replay. A named ground can host one game per day.
// The same slot calculation is used by the preview and the fixture runner.
export function roundLoads(s:Stage,sizes:number[]){
  const n=sizes[0]
  if(s.kind==='phase')return Array(n%2?n:s.games).fill(n%2?s.games/2:n/2) as number[]
  if(knockout(s)){
    const loads:number[]=[]
    let field=n
    do{
      const winners=s.kind==='playoff'?Math.ceil(n/2):2**Math.ceil(Math.log2(field)-1)
      const ties=field-winners+Number(field===2&&s.third)
      loads.push(ties)
      if(s.legs===2||s.replay)loads.push(ties)
      field=winners
    }while(s.kind==='cup'&&field>1)
    return loads
  }
  const rounds=sizes.map(size=>(size-1+size%2)*s.legs)
  return Array.from({length:Math.max(...rounds)},(_,i)=>
    sizes.reduce((sum,size,j)=>sum+(i<rounds[j]?Math.floor(size/2):0),0))
}

export function fixtureDate(start:string,round:number,interval:number,slot:number,venues:number){
  return day(start,round*interval+(venues?Math.floor(slot/venues):0))
}

// Resolve known pairings once for both the editor and table simulation.
// Winners, replays and other conditional entrants remain unknown here.
export function scheduledRounds(s:Stage,groups:string[][],seed:number){
  if(knockout(s)){
    const opening=groups.flatMap(([home,away],table)=>away?[{home,away,table}]:[])
    return s.legs===1?[opening]:[opening,opening.map(({home,away,table})=>({home:away,away:home,table}))]
  }
  const schedules=groups.map(ids=>s.kind==='phase'?phaseSchedule(ids,s.games,seed,s.id):roundRobin(ids,s.legs))
  return Array.from({length:Math.max(...schedules.map(list=>list.length))},(_,r)=>
    schedules.flatMap((rounds,table)=>(rounds[r]??[]).map(pair=>({...pair,table}))))
}
