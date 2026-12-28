import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const saves=await server.ssrLoadModule('/src/club/saves.ts')
  const {changeCombined}=await server.ssrLoadModule('/src/club/combinedSaves.ts')
  const {validateTimeline}=await server.ssrLoadModule('/src/save/validate.ts')
  for(const start of ['2026-01-01','2026-07-01']){
    const pack=JSON.parse(readFileSync('club-data/c0-18/'+start+'/core/ENG.1.json'))
    for(const experimental of [false,true])for(const enableCnl of [false,true]){
      const t=saves.create('Feature policy integration',start,[pack],{'ENG.1':'background'},91,saves.currentEloPolicy,undefined,undefined,experimental)
      const opened=changeCombined(t,{type:'beginCombined',date:start,reserve:[],realRosters:{},enableCnl})
      assert.equal(opened.scoringPolicy,experimental?'club-goals-v6':'club-goals-v5')
      assert.equal(opened.national.world.settings.matchDynamics,experimental?'shared-v1':undefined)
      assert.equal(Boolean(opened.national.world.settings.enableConcacafNationsLeague),enableCnl)
      const reopened=JSON.parse(JSON.stringify(opened))
      saves.validate(reopened);validateTimeline(reopened.national.world)
      if(experimental&&enableCnl){
        const advanced=changeCombined(reopened,{type:'advance',through:'2027-07-01'})
        assert(advanced.national.world.tournaments.some(t=>t.type==='CONCACAF_NATIONS_LEAGUE'&&t.year===2027))
        assert.equal(advanced.national.world.settings.matchDynamics,'shared-v1')
        saves.validate(JSON.parse(JSON.stringify(advanced)))
      }
    }
    console.log('PASS',start,'four independent feature combinations and combined save replay')
  }
}finally{await server.close()}
