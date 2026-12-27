import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const read=f=>JSON.parse(readFileSync(f,'utf8'))
try{
  const {annexRows,localRegulationReviewV3,localSelectorApproved,openingDomesticResult,contestedDomesticRoute,resolveSporting,annexPlan}=await server.ssrLoadModule('/src/engine/club/qualification.ts')
  const {norwayTransitionOutcome,northernIrelandLeagueCup}=await server.ssrLoadModule('/src/engine/club/qualificationFeeders.ts')
  const {federationPlayoffs,gibraltarPlayoff}=await server.ssrLoadModule('/src/engine/club/access.ts')
  const {domesticAwards}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
  const options={qualificationPolicy:'annex-v3'}
  const order=annexRows(2026).map(r=>r.host)
  assert.equal(localRegulationReviewV3.length,16)
  for(const row of localRegulationReviewV3){
    assert(row.sources.length&&row.sources.every(s=>s.startsWith('https://')))
    assert(['rule','official-explanation','observed-route'].includes(row.grade))
    assert(localSelectorApproved(row.host,2026,options))
    assert(!localSelectorApproved(row.host,row.fromEntryYear-1,options))
  }
  for(const host of order)for(const year of [2026,2027])assert(localSelectorApproved(host,year,options),host+'/'+year)
  assert(!localSelectorApproved('SRB',2028,options))
  assert(!localSelectorApproved('ISR',2026,{qualificationPolicy:'annex-v2'}))
  assert(!localSelectorApproved('LTU',2026,{qualificationPolicy:'annex-v2'}))
  const opening=read('src/engine/club/qualification-opening-2025.json')
  const clubs={}
  for(const [host,row] of Object.entries(opening.associations)){
    assert.equal(new Set(row.ranked).size,row.ranked.length)
    assert(row.ranked.length>=10)
    for(const id of [...row.ranked,row.cupWinner,row.transitionCupWinner].filter(Boolean))clubs[id]={id,association:host,name:id,elo:1500}
  }
  const cal={clubs,input:{start:'2026-01-01',options,packs:[]},c45:true,c453:false,regulation:()=>undefined}
  for(const [host,row] of Object.entries(opening.associations)){
    assert.deepEqual(openingDomesticResult(cal,host,2026).ranked,row.ranked)
    assert.equal(openingDomesticResult(cal,host,2027),undefined)
    assert.equal(openingDomesticResult({...cal,input:{...cal.input,start:'2026-07-01'}},host,2026),undefined)
    assert.equal(openingDomesticResult({...cal,input:{...cal.input,options:{qualificationPolicy:'annex-v2'}}},host,2026),undefined)
    const plan=annexPlan(host,order,2026,options)
    if(row.cupWinner){
      const {awards,unresolved}=resolveSporting({host,plan,ranked:row.ranked,eligible:id=>clubs[id]?.association===host,cup:{winner:row.cupWinner}})
      assert.equal(unresolved.length,0)
      assert(awards.some(a=>a.id===row.cupWinner))
      assert.equal(new Set(awards.map(a=>a.id)).size,awards.length)
    }
  }
  const malta=read('src/engine/club/qualification-malta-opening.json')
  assert.equal(malta.recorded.length,84)
  assert.equal(malta.schedule.length,12)
  assert(malta.recorded.every(f=>f.source==='historical'&&f.date<malta.cutoff&&f.score))
  assert(malta.schedule.every(f=>f.date>=malta.cutoff&&!f.score&&f.publishedDate&&f.publishedPairing))
  assert.equal(malta.recorded.filter(f=>f.stage==='opening').length,66)
  for(const phase of ['opening-top','opening-bottom']){
    const matches=[...malta.recorded,...malta.schedule].filter(f=>f.stage===phase)
    assert.equal(matches.length,15)
    assert.equal(new Set(matches.map(f=>[f.home,f.away].sort().join('/'))).size,15)
  }
  const high=new Set(['a','b'])
  assert.deepEqual(norwayTransitionOutcome('a','b',high),{passDown:true})
  assert.deepEqual(norwayTransitionOutcome('a','c',high),{winner:'c'})
  assert.deepEqual(norwayTransitionOutcome('c','b',high),{winner:'c'})
  assert.deepEqual(norwayTransitionOutcome('c','c',high),{winner:'c'})
  assert.equal(norwayTransitionOutcome('c','d',high),undefined)
  // The GFA playoff was introduced in 2026/27, not in the opening winter.
  assert(!contestedDomesticRoute('GIB',2025,['a','b','c'],'a',3,true))
  assert(contestedDomesticRoute('GIB',2026,['a','b','c'],'a',3,true))
  assert(!contestedDomesticRoute('GIB',2026,['a','b','c'],'c',3,true))
  assert(contestedDomesticRoute('GIB',2026,['a','b','c'],'c',4,true))
  // Verify projected committee path excludes all existing entrants,
  // and never makes a second award to a duplicated League Cup holder.
  for(const holder of [1,4,9])for(const leagueCup of [1,3,8]){
    const ids=Array.from({length:12},(_,i)=>'NIR'+(i+1))
    const cc=Object.fromEntries(ids.map(id=>[id,{id,name:id,association:'NIR',elo:1500}]))
    const e={competition:'NIR.1',season:'2025-26',complete:true,table:ids.map(club=>({club})),fixtures:[{date:'2026-05-10'}],warnings:[],clubs:cc}
    const cup={competition:'NIR.Cup',complete:true,champion:ids[holder-1],fixtures:[]}
    const lc={competition:'NIR.LeagueCup',complete:true,champion:ids[leagueCup-1]}
    const prior=new Map([[e.competition,e],[cup.competition,cup],[lc.competition,lc]])
    const games=[]
    const c={...cal,clubs:cc,round(_,stage,pairs){games.push(...pairs.map(p=>({...p,stage})));return pairs.map(p=>p.home)},tie(_,stage,home,away){games.push({stage,home,away});return {winner:home}}}
    federationPlayoffs(c,prior,2025,order)
    const awards=domesticAwards(c,prior,order,2026).awards.filter(a=>a.host==='NIR')
    assert.equal(awards.length,4)
    assert.equal(new Set(awards.map(a=>a.id)).size,4)
    const automatic=awards.filter(a=>a.route!=='playoff').map(a=>a.id)
    assert(games.every(g=>!automatic.includes(g.home)&&!automatic.includes(g.away)&&g.home!==g.away))
    if(!automatic.includes(lc.champion))assert(games.some(g=>g.stage==='europe-final'&&[g.home,g.away].includes(lc.champion)))
    assert(e.continentalWinner)
  }
  console.log('PASS: 55 association selectors for 2026/27, cutoff ranks, Malta 96 pairings, five Norwegian transition scenarios, Gibraltar effective season, nine Northern Ireland overlap scenarios')
}finally{await server.close()}
