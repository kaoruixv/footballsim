import type {Access} from './continental'
import type {Calendar} from '../calendar'

export function oceaniaPlan(cal:Calendar,pools:Record<string,string[]>,year:number):Access{
  const previous=String(year-1)
  const plan:Access={competition:'OFC.cl',year,confederation:'OFC',policy:'explicit-frozen-scenario',
    expected:11,ruleSource:'continental/sources.json#of27b',domestic:{},affiliations:{},pools:[],slots:[]}
  for(const [association,members] of Object.entries(pools)){
    const id=association+'.1'
    if(association==='TAH'&&year===2027&&cal.input.start==='2026-07-01'){
      const champion=members.find(id=>id==='6cd630d5ef6b09c46971')
      if(champion){
        plan.pools.push({id,kind:'league',association,members:[champion],expected:1,complete:true,source:'ta27 TAH champion'})
        plan.affiliations![champion]='OFC'
        plan.slots.push({pool:id,stage:'group',rank:1,source:'Domestic representative',passDown:false})
        continue
      }
    }
    const live=cal.editions.some(e=>e.competition===id)
    if(live)plan.domestic![id]={competition:id,season:previous,result:'champion',membership:'rolling-edition'}
    for(const club of members)plan.affiliations![club]='OFC'
    plan.pools.push({id,kind:'league',association,members,expected:members.length,complete:true,
      source:live?id+'/'+previous:'ofc/delta.json '+association+(members.length===1?' champion':' projected')})
    const stage=['ASA','COK','SAM','TGA'].includes(association)?'qualifying':'group'
    plan.slots.push({pool:id,stage,rank:1,source:'Domestic representative',passDown:false})
  }
  return plan
}
