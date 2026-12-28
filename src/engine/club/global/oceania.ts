import type {Access} from './continental'
import type {Calendar} from '../calendar'

export function oceaniaPlan(cal:Calendar,pools:Record<string,string[]>):Access{
  const plan:Access={competition:'OFC.cl',year:2027,confederation:'OFC',policy:'explicit-frozen-scenario',
    expected:11,ruleSource:'continental/sources.json#of27b',domestic:{},affiliations:{},pools:[],slots:[]}
  for(const [association,members] of Object.entries(pools)){
    const id=association+'.1'
    const live=cal.editions.some(e=>e.competition===id)
    if(live)plan.domestic![id]={competition:id,season:'2026',result:'champion'}
    for(const club of members)plan.affiliations![club]='OFC'
    plan.pools.push({id,kind:'league',association,members,expected:members.length,complete:true,
      source:live?id+'/2026':'ofc/delta.json '+association+(members.length===1?' champion':' projected')})
    const stage=['ASA','COK','SAM','TGA'].includes(association)?'qualifying':'group'
    plan.slots.push({pool:id,stage,rank:1,source:'Domestic representative',passDown:false})
  }
  return plan
}
