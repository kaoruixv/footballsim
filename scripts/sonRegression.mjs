import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({cacheDir:'node_modules/.vite-son-'+process.pid,server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})
try {
  const [sim,sq,ctx,world]=await Promise.all(['simulator','squads','simulationContext','worldBuilder'].map(x=>server.ssrLoadModule('/src/engine/'+x+'.ts')))
  const state=ctx.startTimeline(()=>world.createCustomYearState(2025),20301231)
  const {canonicalPlayerId:id}=await server.ssrLoadModule('/src/engine/nationalRoster.ts')
  for(const [a,b] of [
    ['arg_aguero','nt89559'],['glb_hkg_yapp','nt57944'],['glb_mac_ho_mf','nt71170'],
    ['m26_kor_lee_js','wc_south_korea_P-93920_2018'],['wc_south_korea_P-48433_2010','ol2012_south_korea_6'],
    ['wc_china_P-28870_2002','as2000_china_5'],['wc_north_korea_P-47780_2010','nt57145']
  ]) assert.equal(id(a),id(b),a)
  for(const [a,b] of [
    ['wc_north_korea_P-47780_2010','wc_north_korea_P-56547_2010'],
    ['y17_2013_uae_2','y17_2013_uae_5'],['y20_2017_vietnam_379','nt56013'],
    ['fcls_ned_de_boer_f','wc_netherlands_P-92804_1994']
  ]) assert.notEqual(id(a),id(b),a)
  const korea=state.nations.south_korea
  const names=['Son Heung-min','Heung-min Son']
  const sons=(year,suspended)=>sq.getSquadForNation(korea,year,'WORLD_CUP',{},suspended).filter(p=>names.includes(p.name))
  for(const year of [2025,2014,2018,2022,2026]){
    assert.equal(sons(year).length,1,year+' '+sons(year).map(p=>p.name))
    for(const name of names)assert.deepEqual(sons(year,new Set(['south_korea::'+name])),[])
  }
  let appearances=0
  ctx.runCommand(state,()=>{
    for(let i=0;i<100;i++){
      const m=sim.simulateMatch({id:'son'+i,stage:'QUAL',homeId:'bahrain',awayId:'south_korea',matchYear:2025},state.nations,[],2025,state.settings,false,'WORLD_CUP').updatedMatch
      const players=m.stats.lineups.south_korea.filter(p=>names.includes(p.name))
      assert(players.length<=1)
      appearances+=players.length
      for(const g of m.goals??[])if(names.includes(g.scorerName))assert.equal(g.scorerId,players[0].playerId)
    }
    return state
  })
  assert(appearances>0)
  console.log('100 Bahrain–South Korea fixtures passed, Son appearances:',appearances)
} finally {await server.close()}
