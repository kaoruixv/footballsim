import type {Calendar} from '../calendar'
import type {Access} from './continental'

export type SouthScenario={pools:Record<string,string[]>;ranking:Record<string,number>}

// The two editions share the same projected standings. If a domestic league
// is loaded, require its actual final order, including a deferred July start.
// The scenario models unavailable cup and split-season routes by league rank.
export function southPlan(cal:Calendar,scenario:SouthScenario,competition:'CONM.lib'|'CONM.sud',year:number):Access|undefined{
  const lib=competition==='CONM.lib'
  const previous=String(year-1)
  const plan:Access={competition,year,confederation:'CONMEBOL',policy:'explicit-frozen-scenario',
    expected:lib?47:44,ruleSource:'continental/sources.json#'+(lib?'lib27':'sud27'),
    domestic:{},affiliations:{},pools:[],slots:[]}
  if(lib){
    for(const code of ['CONM.lib','CONM.sud']){
      const holder=cal.editions.find(e=>e.competition===code&&e.season===previous&&e.complete)?.champion
      if(!holder)return
      plan.affiliations![holder]='CONMEBOL'
      plan.pools.push({id:code,kind:'continental',members:[holder],expected:1,complete:true,source:code+'/'+previous})
      plan.slots.push({pool:code,stage:'group_stage_direct',rank:1,source:'Titleholder',passDown:false})
    }
  }else if(!cal.editions.some(e=>e.competition==='CONM.lib'&&e.season===String(year)&&Object.keys(e.clubs).length===47))return
  for(const [association,members] of Object.entries(scenario.pools)){
    const id=association+'.1'
    const live=cal.editions.some(e=>e.competition===id)
    if(live)plan.domestic![id]={competition:id,season:previous,result:'table',membership:'rolling-edition'}
    for(const club of members)plan.affiliations![club]='CONMEBOL'
    plan.pools.push({id,kind:'league',association,members,expected:members.length,complete:true,
      source:live?id+'/'+previous:'db150/88cf9287/'+id+' projected'})
    const major=association==='ARG'||association==='BRA'
    const count=lib?(association==='BRA'?7:major?6:4):major?6:4
    for(let rank=1;rank<=count;rank++){
      const stage=!lib?(major?'direct':'first'):rank<=(major?5:2)?'group_stage_direct':
        !major&&rank===4&&!['CHI','COL'].includes(association)?'phase_1':'phase_2'
      plan.slots.push({pool:id,stage,rank,source:(live?'Domestic allocation ':'Projected league allocation ')+rank,passDown:true})
    }
  }
  return plan
}
