import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup as render} from 'react-dom/server'
import assert from 'node:assert/strict'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name)
const original=Math.random
try{
  const {TournamentView}=await load('components/TournamentView.tsx')
  const {PotGrid}=await load('components/PotGrid.tsx')
  const {createCustomYearState}=await load('engine/worldBuilder.ts')
  const {createTournament}=await load('engine/simulator.ts')
  const draws=await load('data/historicalDraws.ts')
  let starts=0,pots=0
  let seed=713
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const qual of [true,false]){
    for(const spec of qual?draws.getAllCuratedQualifyingDraws():draws.getAllCuratedFinalsDraws()){
      const {year,competition}=spec
      const state=createCustomYearState(year)
      const t=createTournament(year,competition,state.nations,'AUTO',undefined,qual,undefined,[],35,'ERA_AUTO','HISTORICAL_DRAW')
      assert(t,competition+' '+year)
      state.activeTournament=t
      const page=render(createElement(TournamentView,{state}))
      assert(page.includes('cup-header'),t.name)
      starts++
      const zones=t.qualificationZones??[]
      for(const draw of [...zones.map(z=>({pots:z.drawPots,method:z.drawMethodLabel,original:spec.zones?.find(s=>s.id===z.id)?.pots})),
        {pots:t.finalsDrawPots,method:t.finalsDrawMethodLabel,original:spec.pots}]){
        if(!draw.pots?.length) continue
        const html=render(createElement(PotGrid,{state,year,...draw}))
        assert.equal((html.match(/Names and seeding/g)??[]).length,draw.pots.length,t.name)
        for(const pot of draw.pots){
          if(pot.rankDate) assert(html.includes(pot.rankDate))
          pots++
        }
      }
    }
  }
  assert(pots>0)
  console.log({starts,pots})
}finally{Math.random=original;await server.close()}
