import {futureAccess} from './access'
import type {Club,Edition} from '../types'
import type {Confederation} from './qualification'
import {shuffle} from '../match'

export type JanuaryPools={pools:Record<string,string[]>;fixed:Record<string,string[]>}

// January has incomplete domestic seasons. Sample the remaining finishing
// orders once per seed through R6, without creating domestic matches.
export function regionalProjection(data:JanuaryPools,central:boolean,clubs:Record<string,Club>,seed:number,year=2026,jamaica?:string[],centralExtras?:string[]){
  const {pools,fixed}=data
  const affiliations:Record<string,Confederation>={}
  const order=(host:string,members=pools[host])=>{
    for(const id of members)affiliations[id]='CONCACAF'
    const source='January 2026 regional pool '+host
    return futureAccess({year,confederation:'CONCACAF',policy:'explicit-frozen-scenario',ruleSource:source,
      expected:members.length,pools:[{id:host,kind:'league',members,expected:members.length,source,complete:true}],
      slots:members.map((_,i)=>({pool:host,rank:i+1,source,stage:'ranking',passDown:false}))},
      clubs,affiliations,seed).summaries[host]
  }
  const draw=(ids:string[],key:string)=>shuffle(ids.slice().sort(),seed,'january/'+year+'/'+key)
  if(central){
    const pots:string[][]=[[],[],[],[],[]]
    const entrants:string[]=[]
    for(const [host,count] of Object.entries(centralQuotas(centralExtras))){
      // Honduras had two finalists. Belize's berth depends on the annual
      // table comparison between its two champions.
      const known=year>2026?[]:host==='HON'?order('HON-final',fixed.HON).slice(0,1):fixed[host]
      const ranked=order(host)
      const belize=host==='BLZ'?order('BLZ-champions',[...new Set([...known,ranked[0]])])[0]:undefined
      const seats=belize?[belize,...ranked.filter(id=>id!==belize)].slice(0,count):
        [...known,...ranked.filter(id=>!known.includes(id))].slice(0,count)
      entrants.push(...seats)
    }
    // Project five pots by domestic route priority. Club rankings are not
    // published at the January anchor.
    if(year===2026)entrants.sort((a,b)=>Number(fixed[clubs[b].association].includes(b))-Number(fixed[clubs[a].association].includes(a)))
    entrants.forEach((id,i)=>pots[Math.floor(i/4)].push(id))
    const seeded=pots.map((pot,i)=>draw(pot,'central/'+i))
    return [0,1,2,3].flatMap(i=>seeded.map(pot=>pot[i]))
  }
  const [jam,tri,hai,sur,dom]=['JAM','TRI','HAI','SUR','DOM'].map(a=>order(a))
  if(jamaica)jam.splice(0,jam.length,...jamaica)
  const champion=year===2026?fixed.DOM[0]:dom[0]
  const dominican=dom.filter(id=>id!==champion)
  const direct=draw([jam[0],jam[1],tri[0],tri[1],hai[0],sur[0],champion,dominican[0]],'caribbean')
  const amateur=draw([...pools.shield,order('CUW')[0]],'shield')
  return [...direct,...amateur.slice(0,12),...draw([jam[2],tri[2],hai[1],sur[1],dominican[1]],'shield-byes'),...amateur.slice(12)]
}


// 18 base berths plus two separate performance berths. Future editions
// project the published 2023 distinct-association rule, not a new coefficient.
export function centralQuotas(extras=['CRC','GUA']){
  return Object.fromEntries(Object.entries({CRC:3,GUA:3,HON:3,SLV:3,PAN:3,NCA:2,BLZ:1}).map(([host,n])=>[host,n+Number(extras.includes(host))]))
}
export function centralPerformance(previous:Edition){
  if(!previous.complete||previous.deferred)return
  const finalists=previous.fixtures.filter(f=>f.stage==='final').flatMap(f=>[f.home,f.away])
  const eligible=new Set(Object.keys(centralQuotas()))
  const hosts=[...new Set(finalists.map(id=>previous.clubs[id]?.association))].filter(h=>eligible.has(h))
  const rank=(id:string)=>{
    const matches=previous.fixtures.filter(f=>f.score&&(f.home===id||f.away===id))
    const depth=matches.some(f=>f.stage==='final')?3:matches.some(f=>f.stage==='SF')?2:matches.some(f=>f.stage==='QF')?1:0
    let points=0,gd=0,gf=0
    for(const f of matches){
      const [h,a]=f.score!.regulation??[f.score!.hg,f.score!.ag]
      const [forGoals,against]=f.home===id?[h,a]:[a,h]
      points+=forGoals>against?3:forGoals===against?1:0;gd+=forGoals-against;gf+=forGoals
    }
    return {id,depth,points,gd,gf}
  }
  for(const r of Object.keys(previous.clubs).map(rank).sort((a,b)=>b.depth-a.depth||b.points-a.points||b.gd-a.gd||b.gf-a.gf||a.id.localeCompare(b.id))){
    const host=previous.clubs[r.id].association
    if(hosts.length===2)break
    if(eligible.has(host)&&!hosts.includes(host))hosts.push(host)
  }
  return hosts.length===2?hosts:undefined
}
