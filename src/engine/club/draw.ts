import { check, randomFor, shuffle } from './match'
import type { Club, Pairing } from './types'
import { unique } from './formats'

export type RankingList = Record<string, number>
export const barredPairs:[string,string][]=[
  ['ARM','AZE'],['GIB','ESP'],['KOS','BIH'],['KOS','SRB'],['KOS','RUS'],['UKR','RUS'],['UKR','BLR']
]
function conflicts(pairs:[string,string][]) {
  const banned=new Set(pairs.flatMap(([a,b])=>[a+'/'+b,b+'/'+a]))
  return (a:string,b:string)=>a===b || banned.has(a+'/'+b)
}
const country = (club: Club) => club.association === 'UNK' ? club.id : club.association
export function seededOrder(ids: string[], scores: RankingList, seed: number, key: string, holder?: string) {
  return shuffle(unique(ids).slice().sort(), seed, key).sort((a,b) =>
    Number(b === holder) - Number(a === holder) || (scores[b] ?? 0) - (scores[a] ?? 0))
}

// Augmenting paths preserve seeding even when a greedy last pairing is illegal.
export function protectedDraw(ids: string[], clubs: Record<string, Club>, scores: RankingList, seed: number, key: string, banned?:[string,string][]) {
  const clash=conflicts(banned??[])
  check(ids.length % 2 === 0, 'Odd qualifying path')
  const ordered = seededOrder(ids, scores, seed, key)
  const high = shuffle(ordered.slice(0, ids.length/2), seed, key+'/high')
  const low = shuffle(ordered.slice(ids.length/2), seed, key+'/low')
  const matches = new Map<string,string>()
  function place(a: string, seen: Set<string>): boolean {
    for (const b of low) {
      if (seen.has(b) || clash(country(clubs[a]),country(clubs[b]))) continue
      seen.add(b)
      if (!matches.has(b) || place(matches.get(b)!, seen)) {
        matches.set(b,a)
        return true
      }
    }
    return false
  }
  for (const id of high) if (!place(id, new Set())) {
    check(!banned,'No compatible seeded draw for '+key)
    matches.set(low.find(b => !matches.has(b))!, id)
  }
  const random = randomFor(seed,key+'/venue')
  return low.map(b => {
    const a = matches.get(b)!
    return random() < .5 ? {home:a,away:b} : {home:b,away:a}
  })
}

type Edge = [number, number]
// An even cycle can be alternately coloured into two matchdays, or
// oriented to give each vertex one home and one away game.
function cycles(edges: Edge[]) {
  const pool = new Set(edges)
  const result: Edge[] = []
  while (pool.size) {
    let v = pool.values().next().value![0]
    for (;;) {
      const edge = edges.find(g => pool.has(g) && g.includes(v))
      if (!edge) break
      const next = edge[0] === v ? edge[1] : edge[0]
      result.push([v,next])
      pool.delete(edge)
      v = next
    }
  }
  return result
}

function layout(conference: boolean, cycleOrder=[0,1,2,3,4,5,6,7,8]) {
  const rounds: Edge[][] = Array.from({length:conference ? 6 : 8},()=>[])
  if (conference) {
    // One matching within each pot, then the five perfect matchings of K6.
    const ring = [0,1,2,3,4,5]
    for (const p of ring) for (let i=0;i<6;i+=2) rounds[0].push([6*p+i,6*p+i+1])
    for (let r=1;r<=5;r++) {
      for (let j=0;j<3;j++) for (let i=0;i<6;i++) rounds[r].push([ring[j]*6+i,ring[5-j]*6+i])
      ring.splice(1,0,ring.pop()!)
    }
    // Each pair of paired pots induces a union of even cycles.
    for (let a=0;a<3;a++) for (let b=a;b<3;b++) {
      const edges = rounds.flat().filter(([x,y]) => Math.floor(Math.min(x,y)/12)===a && Math.floor(Math.max(x,y)/12)===b)
      const oriented = cycles(edges)
      for (const g of edges) if (oriented.some(([x,y])=>x===g[1] && y===g[0])) g.reverse()
    }
  } else {
    // Two 9-cycles and two cross-pot matchings per pair of pots. Use the
    // cross edges at 0 and 8 to cover the two odd-cycle byes.
    for (const a of [0,18]) {
      const b = a+9
      for (let i=0;i<8;i++) for (const p of [a,b]) rounds[i%2].push([p+cycleOrder[i],p+cycleOrder[i+1]])
      rounds[0].push([a+8,b+8])
      rounds[1].push([a,b])
      const rest: Edge[] = [[a+8,a],[b+8,b]]
      for (let i=0;i<9;i++) {
        if (i>0 && i<8) rest.push([a+i,b+i])
        rest.push([b+i,a+(i+1)%9])
      }
      cycles(rest).forEach(([x,y],i)=>rounds[2+i%2].push(rest.find(g=>g.includes(x)&&g.includes(y))!))
    }
    for (const [r,a,b] of [[4,0,18],[4,9,27],[6,0,27],[6,9,18]]) for (let i=0;i<9;i++) {
      rounds[r].push([a+i,b+i])
      rounds[r+1].push([b+i,a+(i+1)%9])
    }
  }
  return rounds
}
const layouts = [layout(false), layout(true)]
// With concentrated associations, adjacent slots sharing cross-pot opponents
// can prevent a legal draw. A stride of three modulo eight changes adjacency
// within each pot but keeps the bye slots (0 and 8) and the cycle orientation.
const staggered = layout(false,[0,3,6,1,4,7,2,5,8])

// Permute only within pots. Every candidate already satisfies all matchday,
// opponent and venue counts. Minimise country conflicts with seeded restarts.
export function phaseDraw(ordered: string[], clubs: Record<string,Club>, conference: boolean, seed: number, key: string, banned?:[string,string][], revised=true) {
  return drawWithinPots(ordered,clubs,conference,seed,key,banned,false,revised)
}

function drawWithinPots(ordered:string[],clubs:Record<string,Club>,conference:boolean,seed:number,
  key:string,banned:[string,string][]|undefined,redistribute:boolean,revised:boolean):{games:Pairing[][];pots:string[][];penalty:number;adjusted:boolean} {
  const clash=conflicts(banned??[])
  check(unique(ordered).length === 36, 'Expected 36 league-phase clubs')
  const size = conference ? 6 : 9
  const pots = Array.from({length:36/size},(_,i)=>ordered.slice(i*size,(i+1)*size))
  // Every club from X needs two opponents in EACH pot (one in CO).
  // Each non-X club can supply at most two such games. If this capacity
  // is exceeded the official pot boundaries have no legal solution.
  const hosts=ordered.map(id=>country(clubs[id]))
  const limit=(h:string)=>Math.min(Math.floor(size/2),size-Math.ceil(hosts.filter(x=>x===h).length/(conference?2:1)))
  const inPot=(p:string[],h:string)=>p.filter(id=>country(clubs[id])===h).length
  let adjusted=false
  for (const [i,pot] of pots.entries()) for (const h of new Set(hosts)) {
    while (inPot(pot,h)>limit(h)) {
      const candidates=pots.flatMap((other,j)=>{
        if (j===i || inPot(other,h)>=limit(h)) return []
        const slot=j<i?pot.findIndex(id=>country(clubs[id])===h):pot.map(id=>country(clubs[id])).lastIndexOf(h)
        return other.flatMap((id,k)=>{
          const host=country(clubs[id])
          if (host===h || inPot(pot,host)>=limit(host)) return []
          return [{other,slot,k,crowding:inPot(pot,host),distance:Math.abs((j-i)*size+k-slot)}]
        })
      }).sort((a,b)=>(redistribute?a.crowding-b.crowding:0)||a.distance-b.distance)
      if (!candidates.length) break
      const {other,slot,k}=candidates[0]
      ;[pot[slot],other[k]]=[other[k],pot[slot]]
      adjusted=true
    }
  }
  function schedule(rounds:Edge[][]) {
    const neighbours: number[][] = ordered.map(()=>[])
    for (const [a,b] of rounds.flat()) { neighbours[a].push(b); neighbours[b].push(a) }
    const random = randomFor(seed,key+'/swap')
    let best = ordered, penalty = Infinity
    for (let attempt=0;attempt<80 && penalty;attempt++) {
      const field = pots.flatMap((p,i)=>shuffle(p,seed,key+'/'+attempt+'/'+i))
      const hosts = field.map(id=>country(clubs[id]))
      function cost(i:number) {
        const seen = new Map<string,number>()
        let n = 0
        for (const j of neighbours[i]) {
          const h = hosts[j]
          if (clash(hosts[i],h)) n+=4
          const count = (seen.get(h) ?? 0)+1
          seen.set(h,count)
          if (count>2) n++
        }
        return n
      }
      const costs = field.map((_,i)=>cost(i))
      for (let step=0;step<160;step++) {
        const total = costs.reduce((a,b)=>a+b,0)
        if (total<penalty) { best=field.slice(); penalty=total }
        if (!total || new Set(hosts).size===1) break
        const bad = costs.flatMap((v,i)=>v?[i]:[])
        let a = bad[Math.floor(random()*bad.length)]
        if (random()<.55) a = neighbours[a][Math.floor(random()*neighbours[a].length)]
        let b = a, delta = Infinity
        const affected = (j:number)=>new Set([a,j,...neighbours[a],...neighbours[j]])
        for (let j=a-a%size;j<a-a%size+size;j++) {
          if (hosts[a]===hosts[j]) continue
          ;[hosts[a],hosts[j]]=[hosts[j],hosts[a]]
          let diff=0
          for (const v of affected(j)) diff+=cost(v)-costs[v]
          ;[hosts[a],hosts[j]]=[hosts[j],hosts[a]]
          if (diff<delta || (diff===delta && random()<.5)) { b=j; delta=diff }
        }
        if (delta>0 && random()>.08) continue
        ;[hosts[a],hosts[b]]=[hosts[b],hosts[a]]
        ;[field[a],field[b]]=[field[b],field[a]]
        for (const v of affected(b)) costs[v]=cost(v)
      }
    }
    const games: Pairing[][] = shuffle(rounds,seed,key+'/dates').map(r=>r.map(([a,b])=>({home:best[a],away:best[b]})))
    return {games,penalty}
  }

  const blocked=(games:Pairing[][])=>games.some(round=>
    round.some(({home,away})=>clash(country(clubs[home]),country(clubs[away]))))
  let draw=schedule(layouts[Number(conference)])
  // Retry only a prohibited pairing that would otherwise abort the season.
  // Previously successful projections keep their original matches and dates.
  if(revised && banned && blocked(draw.games) && adjusted && !redistribute)
    return drawWithinPots(ordered,clubs,conference,seed,key,banned,true,revised)
  if(banned && !conference && blocked(draw.games))draw=schedule(staggered)
  if(banned)check(!blocked(draw.games),'Unresolved association conflict in '+key)
  return {...draw,pots,adjusted}
}
