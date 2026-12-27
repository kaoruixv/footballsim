import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {localRegulationReview,localSelectorApproved,annexRows,localEvidence}=await server.ssrLoadModule('/src/engine/club/qualification.ts')
  const {domesticAwards}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
  const {federationPlayoffs}=await server.ssrLoadModule('/src/engine/club/access.ts')
  const {create,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const options={qualificationPolicy:'annex-v2'}
  assert.deepEqual(localRegulationReview.map(r=>r.host).sort(),annexRows(2026).filter(r=>localEvidence(r.host)!=='explicit').map(r=>r.host).sort())
  assert.equal(new Set(localRegulationReview.map(r=>r.host)).size,36)
  for(const r of localRegulationReview){
    assert(r.sources.length&&r.sources.every(s=>s.startsWith('https://')))
    assert.equal(localSelectorApproved(r.host,2027,{qualificationPolicy:'annex-v1'}),false)
    const supported=['rule','official-explanation'].includes(r.grade)
    assert.equal(localSelectorApproved(r.host,2027,options),supported)
    if(supported)assert(!localSelectorApproved(r.host,r.fromEntryYear-1,options))
  }
  assert(!localSelectorApproved('SRB',2028,options))
  assert(!localSelectorApproved('LTU',2026,options))
  assert(localSelectorApproved('LTU',2027,options))
  // Synthetic field to test exact contract and ordering; never an entrant import.
  function field(host,holder,year=2026){
    const ids=Array.from({length:12},(_,i)=>host+(i+1)),clubs=Object.fromEntries(ids.map(id=>[id,{id,name:id,association:host,elo:1500}]))
    const league={competition:host+'.1',season:'2025-26',complete:true,table:ids.map(club=>({club})),fixtures:[{date:'2026-05-10'}],movements:[],warnings:[],clubs}
    const cup={competition:host+'.Cup',season:league.season,complete:true,champion:ids[holder-1],fixtures:[],clubs}
    const prior=new Map([[league.competition,league],[cup.competition,cup]])
    const order=annexRows(2026).map(r=>r.host),matches=[]
    const calendar={input:{start:'2026-01-01',options,packs:[]},clubs,c45:true,c453:false,regulation:()=>undefined,
      round(e,stage,pairs){matches.push(...pairs.map(p=>({stage,...p})));return pairs.map(p=>p.home)},
      tie(e,stage,home,away){matches.push({stage,home,away});return {winner:home}}}
    const awards=(planning=false)=>domesticAwards(calendar,prior,order,year,false,planning).awards.filter(a=>a.host===host)
    const route=()=>awards().find(a=>a.route==='playoff')
    return {ids,league,cup,calendar,prior,matches,order,awards,route}
  }
  // National-cup winner from outside normal league qualification remains protected.
  for(const host of ['ESP','CRO','LVA','ALB','SMR']){
    const f=field(host,10)
    assert(f.awards().some(a=>a.id===f.ids[9]&&a.route==='cup'),host)
  }
  const unknown=field('ISR',10)
  assert.equal(unknown.awards().length,0)
  unknown.calendar.regulation=()=>({qualificationNomination:{source:'synthetic approval'}})
  assert(unknown.awards().length)
  // In Bulgaria the fifth-placed cup winner sends sixth to the European tie.
  for(const holder of [5,9]){
    const f=field('BUL',holder)
    assert(!f.route())
    federationPlayoffs(f.calendar,f.prior,2025,f.order)
    assert(f.matches.some(m=>m.stage==='europe-final'&&m.away===f.ids[holder===5?5:4]))
    assert.equal(f.route().id,f.league.continentalWinner)
  }
  for(const holder of [4,9]){
    const f=field('NIR',holder)
    assert.equal(f.awards().length,0)
    federationPlayoffs(f.calendar,f.prior,2025,f.order)
    assert.equal(f.matches.length,0)
    f.prior.set('NIR.LeagueCup',{complete:false,champion:f.ids[10]})
    assert.equal(f.awards().length,0)
    f.prior.set('NIR.LeagueCup',{complete:true,champion:f.ids[10]})
    assert(!f.route())
    assert(!f.awards().some(a=>a.id===f.ids[10]))
    federationPlayoffs(f.calendar,f.prior,2025,f.order)
    assert.equal(f.matches.filter(m=>m.stage==='europe-QF').length,holder===4?0:1)
    assert.equal(f.matches.filter(m=>m.stage==='europe-SF').length,2)
    assert(f.matches.some(m=>m.stage==='europe-final'&&[m.home,m.away].includes(f.ids[10])))
    assert.equal(f.route().id,f.league.continentalWinner)
  }
  // An overlapping Irish Cup or League Cup winner needs a committee decision.
  const overlap=field('NIR',1)
  overlap.prior.set('NIR.LeagueCup',{complete:true,champion:overlap.ids[4]})
  federationPlayoffs(overlap.calendar,overlap.prior,2025,overlap.order)
  assert(!overlap.route())
  assert.equal(overlap.matches.length,0)
  overlap.calendar.regulation=()=>({qualificationNomination:{source:'synthetic committee ruling',lastRoute:{winner:overlap.ids[8]}}})
  assert.equal(overlap.route().id,overlap.ids[8])
  // Historical starting editions unchanged even for the new version.
  const codes=['UEFA.cl','UEFA.el','UEFA.co'],settings=Object.fromEntries(codes.map(c=>[c,'background']))
  for(const start of ['2026-01-01','2026-07-01']){
    const read=f=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+f+'.json','utf8'))
    const packs=codes.map(c=>read('core/'+c)),reserve=read('reserve').clubs
    const old=create(packs,19,settings,{reserve,qualificationPolicy:'annex-v1'})
    const next=create(packs,19,settings,{reserve,qualificationPolicy:'annex-v2'})
    assert.notEqual(old.version,next.version)
    assert.deepEqual(next.editions,old.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(old)),start,settings)
    clubEngine.validate(JSON.parse(JSON.stringify(next)),start,settings)
  }
  console.log('PASS: 36 source records, scoped selectors, dated rules, NIR cup/European playoff dependencies, BUL playoff, both historical starts and replay versions')
}finally{await server.close()}
