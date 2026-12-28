import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Test the actual integrated continental resolver, not a sibling overlay.
export async function checkAccess(server,state){
    const scenario=JSON.parse(readFileSync('src/engine/club/global/south.json','utf8'))
    const {southPlan}=await server.ssrLoadModule('/src/engine/club/global/south.ts')
    const {resolveContinentalAccess}=await server.ssrLoadModule('/src/engine/club/global/continental.ts')
    const clubs=Object.assign({},...state.packs.map(p=>p.clubs))
    for(const id of scenario.pools.BRA)clubs[id]={id,association:'BRA',elo:1500}
    for(const year of [2027,2028,2029]){
      const previous=String(year-1)
      const cal={clubs,input:state,editions:[...state.editions]}
      // Fixture holders exercise duplicate suppression without asserting
      // historical winners or requiring a full continental simulation.
      for(const [i,competition] of ['CONM.lib','CONM.sud'].entries())
        cal.editions.push({competition,season:previous,complete:true,champion:scenario.pools.BRA[i]})
      const seen=new Set()
      for(const competition of ['CONM.lib','CONM.sud']){
        const plan=southPlan(cal,scenario,competition,year)
        const entries=resolveContinentalAccess(cal,{global:{confederations:{}}},plan)
        assert.equal(entries?.length,competition==='CONM.lib'?47:44,competition+year)
        const field={}
        for(const {club} of entries){
          assert(!seen.has(club))
          seen.add(club)
          field[club]=clubs[club]
        }
        const prior=code=>state.editions.find(e=>e.competition===code&&e.season===previous)
        if(competition==='CONM.lib'){
          for(const h of ['ARG','COL','PAR'])for(const id of Object.values(prior(h+'.1').periodChampions))assert(field[id])
          for(const h of ['ECU','CHI','BOL','PER','VEN','URU'])assert(field[prior(h+'.1').champion])
          assert(field[prior('ARG.Cup').champion])
          assert(field[prior('CHI.LeagueCup').champion])
        }else{
          assert(seen.has(prior('COL.Cup').champion))
          assert(seen.has(prior('ECU.1').south.middle))
        }
        cal.editions.push({competition,season:String(year),clubs:field})
      }
      assert.equal(seen.size,91)
    }
    console.log(state.start,'I5 2027–29 allocations passed')
}
