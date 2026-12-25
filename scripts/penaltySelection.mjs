import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
const originalRandom=Math.random
try{
  const [sq,sim,world,mg,lu]=await Promise.all(['squads','simulator','worldBuilder','management','lineups'].map(load))
  const player=(id,position,rating)=>({id,name:id,position,rating,isReal:true})
  const keeper=player('Karl Hein','GK',98), striker=player('Forward','FW',51), midfielder=player('Midfielder','MF',55)
  const defenders=[player('Other goalkeeper','GK',80)]
  const attackers=[keeper,striker,midfielder]
  assert.notEqual(sq.regularPenaltyTaker(attackers).id,keeper.id)
  assert.equal(sq.regularPenaltyTaker(attackers,keeper.id).id,keeper.id)
  assert.notEqual(sq.regularPenaltyTaker(attackers,'unavailable').id,keeper.id)
  assert.equal(sq.regularPenaltyTaker([keeper,striker],midfielder.id).id,striker.id)
  assert.equal(sq.regularPenaltyTaker([keeper]),undefined)
  assert.throws(()=>sq.pickWeightedPlayer([keeper],'SCORER'),/outfield/)
  assert.throws(()=>sq.pickWeightedPlayer([keeper,striker],'ASSISTER',striker.name),/outfield/)
  assert.throws(()=>sq.penaltyKick('h',[keeper],defenders,0,{}))
  assert.equal(sq.penaltyKick('h',attackers,defenders,0,{designated:keeper.id}).takerId,keeper.id)
  assert.equal(sq.penaltyKick('h',attackers,defenders,0,{designated:striker.id}).takerId,striker.id)
  const order=sq.kickOrder(attackers)
  const keeperIndex=order.findIndex(p=>p.id===keeper.id)
  assert(keeperIndex>=0)
  assert.equal(sq.penaltyKick('h',attackers,defenders,keeperIndex).takerId,keeper.id)
  assert.equal(sq.kickOrder(attackers).filter(p=>p.position==='GK').length,1)
  assert(mg.validPlan({penaltyTaker:keeper.id}))
  assert(!mg.validPlan({penaltyTaker:42}))
  assert(!mg.validPlan({penaltyTaker:''}))
  assert.equal(mg.selectTeam('h',attackers,{penaltyTaker:keeper.id}).penaltyTaker,undefined)
  const actual=sq.getSquadForNation(world.createCustomYearState(2026).nations.estonia,2026)
  assert.equal(mg.selectTeam('estonia',actual,{penaltyTaker:'est_hein'}).penaltyTaker,'est_hein')
  // An outfielder serving as emergency keeper must be ineligible too.
  const emergency={squad:attackers,appearances:[{name:striker.name,playerId:striker.id,on:0,keeperFrom:50},{name:midfielder.name,playerId:midfielder.id,on:0}],incidents:[],cards:[]}
  assert.equal(sq.regularPenaltyTaker(lu.onPitch(emergency,51)).id,midfielder.id)

  let seed=98273
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
  const state=world.createCustomYearState(2026)
  const fixture={id:'penalty-regression',stage:'GROUP',homeId:'estonia',awayId:'italy'}
  let kicks=0,designated=0,saved=0,missed=0,scored=0
  const checkKicks=(m,explicit=false)=>{
    for(const g of m.goals.filter(g=>!g.isOwnGoal&&!g.isPenalty)){
      for(const id of [g.scorerId,g.assistId].filter(Boolean)){
        const a=m.stats.lineups[g.teamId].find(p=>p.playerId===id&&p.on<=g.minute&&(p.off??121)>g.minute)
        assert(a&&(a.keeperFrom===undefined||a.keeperFrom>g.minute),'open play requires an active outfielder')
      }
    }
    for(const k of m.penalties??[]){
      const a=m.stats.lineups[k.teamId].find(p=>p.playerId===k.takerId&&p.on<=k.minute&&(p.off??121)>k.minute)
      assert(a,'kicker must be on pitch')
      const isKeeper=a.keeperFrom!==undefined&&a.keeperFrom<=k.minute
      if(isKeeper) {assert(explicit&&k.takerId==='est_hein');designated++}
      if(k.outcome==='scored'){
        assert(m.goals.some(g=>g.isPenalty&&g.scorerId===k.takerId&&g.teamId===k.teamId&&g.minute===k.minute))
        scored++
      } else if(k.outcome==='saved')saved++;else missed++
      kicks++
    }
  }
  for(const managed of [false,true]){
    const settings={...state.settings,...managed?{management:{enabled:true,teams:{estonia:{}}}}:{}}
    for(let i=0;i<600;i++){
      const m=sim.simulateMatch(fixture,state.nations,[],2026,settings,false,'WORLD_CUP').updatedMatch
      checkKicks(m)
    }
  }
  const designatedSettings={...state.settings,management:{enabled:true,teams:{estonia:{penaltyTaker:'est_hein'}}}}
  for(let i=0;i<300;i++)checkKicks(sim.simulateMatch(fixture,state.nations,[],2026,designatedSettings,false,'WORLD_CUP').updatedMatch,true)
  const banned=new Set(['estonia::Karl Hein'])
  for(let i=0;i<200;i++)checkKicks(sim.simulateMatch(fixture,state.nations,[],2026,designatedSettings,false,'WORLD_CUP',banned).updatedMatch)
  assert(kicks>200&&designated>5&&scored>0&&saved>0&&missed>0)
  console.log('National: 1,700 simulated matches; kicks',kicks,'explicit keeper kicks',designated,'scored/saved/missed',scored,saved,missed)
} finally {Math.random=originalRandom;await server.close()}
