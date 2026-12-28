import type {Access} from './continental'
import type {Calendar} from '../calendar'
import {futureAccess} from './access'

export type NorthScenario={pools:{USA:string[];CAN:string[];MEX:string[]};east:string[];playoffs:string[];mex:string[]}

// Slots from the two regional cups are appended only after both brackets settle.
// This is a top-flight projection for unloaded competitions, not a cup roster.
export function northPlan(cal:Calendar,data:NorthScenario):Access{
  const {USA,CAN,MEX}=data.pools
  const affiliations=Object.fromEntries([...USA,...CAN,...MEX].map(id=>[id,'CONCACAF' as const]))
  const plan:Access={competition:'CCAF.cc',year:2027,confederation:'CONCACAF',policy:'explicit-frozen-scenario',
    expected:18,ruleSource:'continental/sources.json#cc27',affiliations,pools:[],slots:[]}
  const pool=(id:string,members:string[],count:number,bye=false,settledOrder?:string[])=>{
    plan.pools.push({id,kind:'regional',members,expected:members.length,complete:true,source:'db150/88cf9287 '+id,settledOrder})
    for(let rank=1;rank<=count;rank++)plan.slots.push({pool:id,rank,source:'Projected '+id,
      stage:bye&&rank===1?'round_of_16':'round_one',passDown:true})
  }
  const order=(id:string,members:string[])=>futureAccess({...plan,expected:0,slots:[],
    pools:[{id,members,expected:members.length,kind:'league',complete:true,source:id}]},
    cal.clubs,affiliations,cal.input.seed).summaries[id]
  const mls=order('MLS',USA)
  const east=data.east.includes(mls[0])
  const other=mls.find(id=>data.east.includes(id)!==east)!
  const shield=[mls[0],other,...mls.slice(1).filter(id=>id!==other)]
  const mex=data.mex.slice()
  if(mex.length===2){
    const aggregate=order('Liga MX',MEX)
    const clausura=order('Clausura',MEX)
    const champions=[mex[0],clausura[0]].sort((a,b)=>aggregate.indexOf(a)-aggregate.indexOf(b))
    mex.splice(0,2,...new Set([...champions,mex[1],clausura[1],...aggregate]))
  }
  pool('Leagues Cup',[...data.playoffs,...MEX],3,true)
  pool('Liga MX',mex,6,true,mex)
  pool('MLS Cup',USA,1,true)
  pool('Canadian Championship',[...CAN,...USA.filter(id=>cal.clubs[id].association==='CAN')],1)
  pool('US Open Cup',USA.filter(id=>cal.clubs[id].association==='USA'),1)
  pool('CPL playoffs',CAN,1)
  pool('CPL Shield',CAN,1)
  pool('MLS standings',USA,4,false,shield)
  return plan
}
