import archive from './coefficientArchive.json'
import type {Edition} from '../types'
import type {Regional} from './regional'

export type Region='AFC'|'CAF'
type Scores=Record<string,number>
const round=(n:number)=>Math.round(n*1000)/1000
const codes={AFC:['AFC.elite','AFC.two','AFC.challenge'],CAF:['CAF.cl','CAF.cc']}
const afcYears=[2025,2024,2022,2021,2019,2018,2017,2016]
const cafYears=[2025,2024,2023,2022,2021]
const group=(s:string)=>s==='West'||s==='East'||s.startsWith('Group ')
const prelim=(s:string)=>/preliminary|first qualifying/i.test(s)

export function continentalSeasonScores(region:Region,editions:Edition[]):Scores {
  const sums:Scores={},main:Scores={},participants=new Map<string,Set<string>>()
  const add=(map:Scores,host:string,n:number)=>{map[host]=(map[host]??0)+n}
  for(const e of editions){
    const host=(id:string)=>e.clubs[id]?.association
    const index=codes[region].indexOf(e.competition)
    if(index<0)continue
    if(region==='CAF'){
      const points:Scores={}
      for(const rows of Object.values(e.phaseTables??{}))for(const row of rows){
        if(row.rank===3)points[row.club]=index===0?2:1
        if(row.rank===4)points[row.club]=index===0?1:0.5
      }
      for(const f of e.fixtures)if(f.score){
        const value=f.stage==='QF'?3:f.stage==='SF'?4:f.stage==='final'?5:0
        if(value)for(const id of [f.home,f.away])points[id]=Math.max(points[id]??0,value-index)
      }
      if(e.champion)points[e.champion]=6-index
      for(const [id,n] of Object.entries(points))if(host(id))add(sums,host(id),n)
      continue
    }
    const weight=[1,2/3,1/3][index],scale=weight*(index===2?49.5/33:1)
    const bonuses=new Map<string,Set<string>>()
    for(const f of e.fixtures){
      if(!f.score||f.historicalUnknown)continue
      const [h,a]=f.score.regulation??[f.score.hg,f.score.ag]
      const pre=prelim(f.stage)
      for(const [id,won] of [[f.home,h>a],[f.away,a>h]] as const){
        const association=host(id)
        if(!association)continue
        if(pre){add(sums,association,(h===a?.15:won?.3:0)*weight);continue}
        const clubs=participants.get(association)??new Set<string>()
        clubs.add(id);participants.set(association,clubs)
        add(main,association,(h===a?1:won?3:0)*scale)
        const stage=group(f.stage)?'group':f.stage
        const stages=bonuses.get(id)??new Set<string>()
        if(stages.has(stage))continue
        stages.add(stage);bonuses.set(id,stages)
        const bonus=stage==='group'||stage==='R16'||stage==='QF'&&index===2?3:['QF','SF','final'].includes(stage)?1.5:0
        add(main,association,bonus*scale)
      }
    }
    // ACGL preliminary-only participation bonus, paid once to eliminated clubs.
    if(index===2)for(const id of new Set(e.fixtures.filter(f=>f.score&&prelim(f.stage)).flatMap(f=>[f.home,f.away])))
      if(!bonuses.has(id)&&host(id))add(sums,host(id),.5)
  }
  for(const [host,n] of Object.entries(main))add(sums,host,n/(participants.get(host)?.size??1))
  return Object.fromEntries(Object.entries(sums).map(([host,n])=>[host,round(n)]))
}

export function continentalHistory(region:Region,start:string,editions:Edition[],end:number){
  const history=new Map<number,Scores>()
  const years=region==='AFC'?afcYears:cafYears
  const source=region==='AFC'?archive.afc:archive.caf
  years.forEach((y,i)=>{if(y<=end)history.set(y,Object.fromEntries(Object.entries(source).map(([host,ns])=>[host,ns[i]])))})
  if(region==='AFC'&&start==='2026-07-01'&&end>=2026)history.set(2026,archive.afc2026)
  for(let y=2026;y<=end;y++){
    if(history.has(y))continue
    const label=(y-1)+'-'+String(y).slice(-2)
    const fields=codes[region].map(code=>editions.find(e=>e.competition===code&&e.season===label))
    if(fields.every(e=>e?.complete&&!e.deferred))history.set(y,continentalSeasonScores(region,fields as Edition[]))
  }
  return history
}
export function continentalRanking(region:Region,start:string,editions:Edition[],end:number,hosts:string[]){
  const history=continentalHistory(region,start,editions,end)
  const years:number[]=[]
  // AFC's 2023/24 season follows the 2022 calendar season; 2020 excluded.
  for(let y=end;years.length<(region==='CAF'?5:8);y--)if(region==='CAF'||y!==2020&&y!==2023)years.push(y)
  const complete=years.every(y=>history.has(y))
  const rows=hosts.map(host=>({
    host,points:round(years.reduce((n,y,i)=>n+(history.get(y)?.[host]??0)*(region==='CAF'?5-i:1-i/10),0))
  })).sort((a,b)=>b.points-a.points||years.reduce((n,y)=>n||(history.get(y)?.[b.host]??0)-(history.get(y)?.[a.host]??0),0)||a.host.localeCompare(b.host))
  return {history,years,complete,rows}
}

// Use the same calculation for the allocator and the visible access table.
// Pinned lists remain authoritative for 2026/27 and AFC 2027/28.
export function coefficientAccess(data:Regional,start:string,editions:Edition[],year:number){
  const region:Region=data.caf?'CAF':'AFC',end=year-(region==='CAF'?1:2)
  const zones=data.caf?{Africa:Object.fromEntries([...new Set([...Object.values(data.caf).flatMap(x=>Object.keys(x)),...Object.keys(data.pools),...Object.keys(archive.caf),'CPV','ERI'])].map(h=>[h,[] as number[]]))}:data.allocation!
  const groups=Object.entries(zones).map(([zone,alloc])=>{
    const ranking=continentalRanking(region,start,editions,end,Object.keys(alloc))
    return {zone,...ranking}
  })
  const dynamic=!!data.coefficientPolicy&&year>=(region==='CAF'?2028:2029)&&groups.every(g=>g.complete)
  let allocation=data.allocation,caf=data.caf
  if(dynamic&&caf){
    // Preserve each competition's existing admission footprint; allocate extra
    // berths to the best ranked associations with an eligible sporting pool.
    const top=new Set(groups[0].rows.filter(r=>Object.values(caf!).every(v=>v[r.host])&&data.pools[r.host]?.length>=4).slice(0,12).map(r=>r.host))
    caf=Object.fromEntries(Object.entries(caf).map(([code,hosts])=>[code,Object.fromEntries(Object.keys(hosts).map(host=>[host,top.has(host)?2:1]))]))
  }else if(dynamic&&allocation){
    allocation=Object.fromEntries(groups.map(g=>{
      const base=allocation![g.zone],keys=Object.keys(base)
      // Keep unsupported association positions intact rather than moving
      // unavailable pools into a high-entry position.
      const available=g.rows.filter(r=>data.pools[r.host]).map(r=>r.host)
      let i=0
      return [g.zone,Object.fromEntries(keys.map((host,j)=>[data.pools[host]?available[i++]:host,base[keys[j]]]))]
    }))
  }
  return {region,end,dynamic,groups,allocation,caf}
}
