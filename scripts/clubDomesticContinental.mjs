import assert from 'node:assert/strict'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {resolveContinentalAccess,reviewedDomesticPool}=await server.ssrLoadModule('/src/engine/club/global/continental.ts')
  const {regionalPlan,regionalDraw}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const jan='2026-01-01',jul='2026-07-01'
  const db=new ClubDatabase()
  for(const [host,start] of [['EGY',jan],['GHA',jan],['ALG',jan],['TUN',jan],['TUN',jul],['RSA',jul]]){
    const code=host+'.Cup'
    const selection=resolveSelection({[code]:'background'},start)
    selection['CAF.cc']='background'
    const packs=await db.load(start,selection),cup=packs.find(p=>p.competition==='CAF.cc')
    const initial=create(packs,73,selection,opts)
    const finish=start===jul?initial:apply(initial,{type:'advance',through:'2026-06-30'})
    const source=finish.editions.find(e=>e.competition===code&&e.season==='2025-26')
    assert(source?.complete&&source.champion)
    const cal=new Calendar(finish);cal.editions.push(...finish.editions)
    const members=Object.keys(source.clubs)
    const plan={competition:'CAF.cc',year:2027,confederation:'CAF',policy:'explicit-frozen-scenario',expected:1,ruleSource:'QA only; no inferred official allocation',
      pools:[{id:'egypt-cup',kind:'cup',association:host,members,expected:members.length,complete:true,source:'Verified opening cup field'}],
      slots:[{stage:'regional',pool:'egypt-cup',rank:1,source:host+' Cup champion',passDown:false}],
      domestic:{'egypt-cup':{competition:code,season:'2025-26',result:'champion'}}}
    assert.equal(resolveContinentalAccess(cal,cup,plan)?.[0].club,source.champion)
    assert.equal(resolveContinentalAccess(cal,cup,{...plan,year:2026}),undefined)
    assert.equal(resolveContinentalAccess(cal,cup,{...plan,excluded:[source.champion]}),undefined)
    assert.equal(resolveContinentalAccess(cal,cup,{...plan,licensed:members.filter(id=>id!==source.champion)}),undefined)
    assert.equal(resolveContinentalAccess(cal,cup,{...plan,pools:[{...plan.pools[0],members:members.slice(1),expected:members.length-1}]}),undefined)
    const before=new Calendar(initial);before.editions.push(...initial.editions)
    if(start===jan)assert.equal(resolveContinentalAccess(before,cup,plan),undefined)
    // Automatic access uses the completed cup rather than sampling the league.
    const regional={pools:{[host]:members},caf:{'CAF.cc':{[host]:1}},nominationPools:[]}
    if(host==='RSA'){
      const settings=resolveSelection({'NGA.Cup':'background'},jul)
      const nigeriaState=create(await db.load(jul,settings),73,settings,opts)
      const nigeria=nigeriaState.editions.find(e=>e.competition==='NGA.Cup'&&e.season==='2026')
      assert(nigeria&&!nigeria.complete)
      const nigeriaCal=new Calendar(nigeriaState)
      nigeriaCal.editions.push(...nigeriaState.editions)
      const ngaPlan=regionalPlan(nigeriaCal,{pools:{NGA:Object.keys(nigeria.clubs)},caf:{'CAF.cc':{NGA:1}},nominationPools:[]},'CAF.cc',2027)
      assert.equal(ngaPlan.slots[0].pool,'NGA.1')
    }
    const auto=regionalPlan(cal,regional,'CAF.cc',2027)
    assert.equal(auto.slots.length,1)
    assert.equal(auto.slots[0].pool,code)
    assert.equal(resolveContinentalAccess(cal,cup,auto)?.[0].club,source.champion)
    assert.equal(resolveContinentalAccess(cal,cup,regionalPlan(cal,{...regional,licences:{[host]:{}}},'CAF.cc',2027)),undefined)
    const holder=members.find(id=>id!==source.champion)
    const previous={...source,competition:'CAF.cc',season:'2026-27',champion:holder}
    cal.editions.push(previous)
    const entries=[{club:source.champion,stage:'regional',source:auto.slots[0].source}]
    regionalDraw(cal,regional,'CAF.cc',2028,entries,[0,0],true)
    assert.equal(entries[0].club,source.champion,'title defence must not overwrite the protected cup slot')
    const nominee=members.find(id=>id!==holder&&id!==source.champion)
    entries.push({club:nominee,stage:'regional',source:'Association slot '+host})
    regionalDraw(cal,regional,'CAF.cc',2028,entries,[0,0],true)
    assert.deepEqual(entries.map(e=>e.club),[source.champion,holder])
    cal.editions.pop()
    const final=source.fixtures.find(f=>f.stage==='final')
    for(const change of [{score:final.winner===final.home?{hg:0,ag:1}:{hg:1,ag:0}},{score:undefined},{date:'2026-07-01'},{winner:undefined}]){
      const invalid=new Calendar(finish)
      invalid.editions.push({...source,fixtures:source.fixtures.map(f=>f===final?{...f,...change}:f)})
      assert.equal(resolveContinentalAccess(invalid,cup,plan),undefined)
      assert.equal(resolveContinentalAccess(invalid,cup,regionalPlan(invalid,regional,'CAF.cc',2027)),undefined)
    }
    const wrong={...plan,domestic:{'egypt-cup':{...plan.domestic['egypt-cup'],membership:'rolling-edition'}}}
    assert.equal(resolveContinentalAccess(cal,cup,wrong),undefined)
    cal.editions.push({...source,competition:'CAF.cl',season:'2026-27'})
    assert.equal(resolveContinentalAccess(cal,cup,auto),undefined)
    cal.editions.pop()
    if(start===jan)assert.equal(regionalPlan(before,regional,'CAF.cc',2027).slots[0].pool,host+'.1')
    console.log('PASS '+start+' '+host+' Cup actual champion to explicit CAF Confederation Cup route, cutoff and licence gates')
  }
  {
    // The verified July Nedbank Cup main bracket is a valid sporting route;
    // open provincial qualifiers and truncated Nigeria archives are not.
    const code='RSA.Cup',selection=resolveSelection({[code]:'background','NGA.Cup':'background'},jul)
    selection['CAF.cc']='background'
    const packs=await db.load(jul,selection),cup=packs.find(p=>p.competition==='CAF.cc')
    const initial=create(packs,73,selection,opts),source=initial.editions.find(e=>e.competition===code&&e.season==='2025-26')
    assert(source?.complete&&source.champion)
    const cal=new Calendar(initial);cal.editions.push(...initial.editions)
    const regional={pools:{RSA:Object.keys(source.clubs)},caf:{'CAF.cc':{RSA:1}},nominationPools:[]}
    const plan=regionalPlan(cal,regional,'CAF.cc',2027)
    assert.equal(plan.slots[0].pool,code)
    assert.equal(resolveContinentalAccess(cal,cup,plan)?.[0].club,source.champion)
    assert.equal(resolveContinentalAccess(cal,cup,regionalPlan(cal,{...regional,licences:{RSA:{}}},'CAF.cc',2027)),undefined)
    const final=source.fixtures.at(-1),bad=new Calendar(initial)
    bad.editions.push(...initial.editions.map(e=>e===source?{...e,fixtures:e.fixtures.map(f=>f===final?{...f,date:'2026-07-01'}:f)}:e))
    assert.equal(resolveContinentalAccess(bad,cup,regionalPlan(bad,regional,'CAF.cc',2027)),undefined)
    const nigeria=initial.editions.find(e=>e.competition==='NGA.Cup'&&e.season==='2026')
    assert(nigeria&&!nigeria.complete)
    const ngaPlan=regionalPlan(cal,{pools:{NGA:Object.keys(nigeria.clubs)},caf:{'CAF.cc':{NGA:1}},nominationPools:[]},'CAF.cc',2027)
    assert.equal(ngaPlan.slots[0].pool,'NGA.1')
    console.log('PASS RSA national cup to CAF CC with cutoff and licence gates; Nigeria remains unresolved')
  }
  for(const start of [jan,jul]){
    const code='TUN.Cup',selection=resolveSelection({[code]:'background'},start)
    selection['CAF.cc']='background'
    const packs=await db.load(start,selection),cup=packs.find(p=>p.competition==='CAF.cc')
    const initial=create(packs,73,selection,opts),finish=start===jan?apply(initial,{type:'advance',through:'2026-06-30'}):initial
    const source=finish.editions.find(e=>e.competition===code&&e.season==='2025-26')
    assert(source?.complete&&source.champion)
    const cal=new Calendar(finish);cal.editions.push(...finish.editions)
    const regional={pools:{TUN:Object.keys(source.clubs)},caf:{'CAF.cc':{TUN:1}},nominationPools:[]}
    const plan=regionalPlan(cal,regional,'CAF.cc',2027)
    assert.equal(plan.slots[0].pool,code)
    assert.equal(resolveContinentalAccess(cal,cup,plan)?.[0].club,source.champion)
    assert.equal(resolveContinentalAccess(cal,cup,regionalPlan(cal,{...regional,licences:{TUN:{}}},'CAF.cc',2027)),undefined)
    console.log('PASS',start,'Tunisian Cup to CAF CC with exact dated field and licence gate')
  }
  // QA-only frozen other-country entrants: not a 2028 access-list claim.
  const settings=resolveSelection({'BRA.2':'detailed'},jan)
  settings['CONM.lib']='background'
  const packs=await db.load(jan,settings)
  const lib=packs.find(p=>p.competition==='CONM.lib')
  const brazil=packs.find(p=>p.competition==='BRA.1')
  const opening=lib.global.qualifications.filter(r=>r.target_competition_id==='conmebol_lib'&&r.target_edition==='2026')
  assert.equal(opening.length,47)
  const slots=[]
  const brazilRoute=reviewedDomesticPool(jan,'BRA.1','2027','table','brazil')
  const pools=[brazilRoute.pool]
  let rank=0
  for(const entrant of opening){
    const c=lib.clubs[entrant.club_id]
    if(c.association==='BRA'){
      slots.push({stage:entrant.entry_stage,pool:'brazil',rank:++rank,source:'QA-only 2026 shape',passDown:false})
    }else{
      const id='fixed-'+entrant.club_id
      pools.push({id,kind:'league',members:[entrant.club_id],expected:1,source:'QA-only 2026 entrant',complete:true,settledOrder:[entrant.club_id]})
      slots.push({stage:entrant.entry_stage,pool:id,rank:1,source:'QA-only 2026 shape',passDown:false})
    }
  }
  const plan={competition:'CONM.lib',year:2028,confederation:'CONMEBOL',policy:'explicit-frozen-scenario',expected:47,ruleSource:'QA only, not a future access rule',pools,slots,
    domestic:{brazil:brazilRoute.link}}
  lib.continental.access=[plan]
  const initial=create(packs,884,settings,opts)
  const unfinished=apply(initial,{type:'advance',through:'2027-06-01'})
  const incompleteCal=new Calendar(unfinished)
  incompleteCal.editions.push(...unfinished.editions)
  assert(incompleteCal.editions.some(e=>e.competition==='BRA.1'&&e.season==='2027'&&!e.complete))
  assert.equal(resolveContinentalAccess(incompleteCal,lib,plan),undefined)
  const finished=apply(initial,{type:'advance',through:'2028-12-31'})
  const source=finished.editions.find(e=>e.competition==='BRA.1'&&e.season==='2027')
  const cup=finished.editions.find(e=>e.competition==='CONM.lib'&&e.season==='2028')
  assert(source.complete&&cup.complete)
  const order=source.table.map(r=>r.club)
  const promoted=order.filter(id=>!brazil.clubs[id])
  assert.equal(promoted.length,4)
  assert.deepEqual(cup.globalQualification.filter(r=>finished.editions.find(e=>e.competition==='BRA.1'&&e.season==='2027').clubs[r.club]).map(r=>r.club),order.slice(0,rank))
  // Every promoted team can be selected via actual final rankings, even
  // though none belonged to the opening top-tier pool.
  const full={...plan,expected:20,pools:pools.slice(0,1),slots:order.map((_,i)=>({stage:'test',pool:'brazil',rank:i+1,source:'QA',passDown:false}))}
  const cal=new Calendar(finished)
  // Calendar constructor registers packs; the test uses the actual projected editions.
  cal.editions.push(...finished.editions)
  assert.deepEqual(resolveContinentalAccess(cal,lib,full).map(x=>x.club),order)
  const old={...full,domestic:{brazil:{competition:'BRA.1',season:'2027',result:'table'}}}
  assert.equal(resolveContinentalAccess(cal,lib,old),undefined)
  const blocked={...full,excluded:[order[0]]}
  assert.equal(resolveContinentalAccess(cal,lib,blocked),undefined)
  const licensed={...full,licensed:order.slice(1)}
  assert.equal(resolveContinentalAccess(cal,lib,licensed),undefined)
  const wrong={...full,year:2027}
  assert.equal(resolveContinentalAccess(cal,lib,wrong),undefined)
  clubEngine.validate(JSON.parse(JSON.stringify(finished)),finished.start,finished.settings)
  assert.deepEqual(apply(apply(initial,{type:'advance',through:'2027-12-31'}),{type:'advance',through:'2028-12-31'}).editions,finished.editions)
  console.log('PASS real Brazil promoted IDs, 47-team QA scenario, cutoff, exclusions, licences and deterministic replay')

  const poolSettings=resolveSelection({'BRA.1':'detailed','BRA.2':'database-only','CONM.lib':'background'},jan)
  assert.equal(poolSettings['BRA.2'],'database-only')
  const poolPacks=await db.load(jan,poolSettings)
  const poolEnd=apply(create(poolPacks,424,poolSettings,opts),{type:'advance',through:'2027-12-31'})
  const poolCal=new Calendar(poolEnd)
  poolCal.editions.push(...poolEnd.editions)
  const poolEdition=poolEnd.editions.find(e=>e.competition==='BRA.2'&&e.season==='2027')
  assert(poolEdition.complete&&!poolEdition.table&&!poolEdition.fixtures.length)
  const route=reviewedDomesticPool(jan,'BRA.2','2027','pool')
  const poolPlan={...plan,expected:20,pools:[route.pool],slots:Array.from({length:20},(_,i)=>({stage:'test',pool:route.pool.id,rank:i+1,source:'QA',passDown:false})),domestic:{[route.pool.id]:route.link}}
  const poolCup=poolPacks.find(p=>p.competition==='CONM.lib')
  const poolResult=resolveContinentalAccess(poolCal,poolCup,poolPlan)
  assert.equal(poolResult.length,20)
  assert.deepEqual(poolResult.map(r=>r.club).sort(),Object.keys(poolEdition.clubs).sort())
  assert.equal(resolveContinentalAccess(poolCal,poolCup,{...poolPlan,domestic:{[route.pool.id]:{...route.link,result:'table'}}}),undefined)
  console.log('PASS database-only rolling field uses live members, not a fabricated league table')

  // A real complete July source can nominate an OFC representative even
  // when that winning club wasn't registered in the original R6 catalogue.
  const fs={'FIJ.1':'detailed','OFC.cl':'background'}
  const fp=await db.load(jul,fs)
  const ofc=fp.find(p=>p.competition==='OFC.cl'),fiji=fp.find(p=>p.competition==='FIJ.1')
  const rest=ofc.continental.field.filter(id=>ofc.clubs[id].association!=='FIJ')
  assert.equal(rest.length,7)
  const fijiRoute=reviewedDomesticPool(jul,'FIJ.1','2026','champion','fiji')
  const fplan={competition:'OFC.cl',year:2027,confederation:'OFC',policy:'explicit-frozen-scenario',expected:8,ruleSource:'QA-only frozen seven other nominations',
    pools:[fijiRoute.pool,...rest.map(id=>({id,kind:'league',members:[id],expected:1,source:'QA-only 2026 participant',complete:true,settledOrder:[id]}))],
    slots:[{stage:'group',pool:'fiji',rank:1,source:'QA',passDown:false},...rest.map(id=>({stage:'group',pool:id,rank:1,source:'QA',passDown:false}))],
    domestic:{fiji:fijiRoute.link}}
  ofc.continental.access=[fplan]
  const fInitial=create(fp,321,fs,opts)
  const fEnd=apply(fInitial,{type:'advance',through:'2027-12-31'})
  const champion=fEnd.editions.find(e=>e.competition==='FIJ.1'&&e.season==='2026').champion
  const fCup=fEnd.editions.find(e=>e.competition==='OFC.cl'&&e.season==='2027')
  assert(fCup.complete&&fCup.clubs[champion])
  assert(fCup.globalQualification.some(r=>r.club===champion))
  assert.equal(Object.keys(fCup.clubs).length,8)
  assert(!Object.hasOwn(ofc.global.confederations,champion),'Seed must exercise a new I3-only affiliate')
  clubEngine.validate(JSON.parse(JSON.stringify(fEnd)),fEnd.start,fEnd.settings)
  console.log('PASS actual completed Fiji league nominates a new I3-only ID into an eight-team OFC QA tournament')
  // League table and playoff champion are distinct Canadian qualification
  // sources. A pass-down is used only when explicitly supplied by the plan.
  const regionalSettings={'CAN.1':'detailed','NGA.1':'background','CCAF.cc':'background','CAF.cl':'background'}
  const regionalPacks=await db.load(jul,regionalSettings)
  const regionalEnd=apply(create(regionalPacks,69,regionalSettings,opts),{type:'advance',through:'2027-06-30'})
  const rc=new Calendar(regionalEnd)
  rc.editions.push(...regionalEnd.editions)
  const canada=regionalEnd.editions.find(e=>e.competition==='CAN.1'&&e.season==='2026')
  const championRoute=reviewedDomesticPool(jul,'CAN.1','2026','champion','cup')
  const shieldRoute=reviewedDomesticPool(jul,'CAN.1','2026','table','shield')
  const caPlan={competition:'CCAF.cc',year:2027,confederation:'CONCACAF',policy:'explicit-frozen-scenario',expected:2,ruleSource:'QA only',
    pools:[championRoute.pool,shieldRoute.pool],slots:[{stage:'test',pool:'cup',rank:1,source:'QA',passDown:false},{stage:'test',pool:'shield',rank:1,source:'QA',passDown:true}],
    domestic:{cup:championRoute.link,shield:shieldRoute.link}}
  const caEntries=resolveContinentalAccess(rc,regionalPacks.find(p=>p.competition==='CCAF.cc'),caPlan)
  assert.deepEqual(caEntries.map(e=>e.club),[canada.champion,canada.table.find(r=>r.club!==canada.champion).club])
  const nigeria=regionalEnd.editions.find(e=>e.competition==='NGA.1'&&e.season==='2026-27')
  const nigeriaRoute=reviewedDomesticPool(jul,'NGA.1','2026-27','table','nigeria')
  const ngPlan={competition:'CAF.cl',year:2028,confederation:'CAF',policy:'explicit-frozen-scenario',expected:1,ruleSource:'QA only',
    pools:[nigeriaRoute.pool],slots:[{stage:'test',pool:'nigeria',rank:1,source:'QA',passDown:false}],domestic:{nigeria:nigeriaRoute.link}}
  assert.equal(resolveContinentalAccess(rc,regionalPacks.find(p=>p.competition==='CAF.cl'),ngPlan)[0].club,nigeria.table[0].club)
  console.log('PASS separate Canadian regular/playoff qualification and Nigerian CAF standings')
  // CAF additions use the same explicit rolling contract. No real quota or
  // licensing award is established by these test-only access plans.
  for(const [start,league] of [[jan,'ANG.1'],[jul,'ANG.1'],[jan,'TAN.1']]){
    const settings=resolveSelection({[league]:'detailed'},start)
    settings['CAF.cl']='background'
    const packs=await db.load(start,settings),cup=packs.find(p=>p.competition==='CAF.cl')
    const initial=create(packs,86,settings,opts)
    const end=apply(initial,{type:'advance',through:'2027-06-30'})
    const cal=new Calendar(end);cal.editions.push(...end.editions)
    const source=end.editions.find(e=>e.competition===league&&e.season==='2026-27')
    assert(source.complete&&source.table.length===16)
    const route=reviewedDomesticPool(start,league,'2026-27','table','league')
    assert(route)
    const plan={competition:'CAF.cl',year:2028,confederation:'CAF',policy:'explicit-frozen-scenario',expected:1,ruleSource:'QA only, not a quota',pools:[route.pool],slots:[{stage:'test',pool:'league',rank:1,source:'QA',passDown:false}],domestic:{league:route.link}}
    assert.equal(resolveContinentalAccess(cal,cup,plan)[0].club,source.table[0].club)
    assert.equal(resolveContinentalAccess(cal,cup,{...plan,licensed:source.table.slice(1).map(r=>r.club)}),undefined)
    assert.equal(resolveContinentalAccess(cal,cup,{...plan,confederation:'AFC'}),undefined)
    assert.equal(resolveContinentalAccess(cal,cup,{...plan,year:2027}),undefined)
    assert.equal(reviewedDomesticPool(start,'RSA.LeagueCup','2026-27','champion'),undefined)
    console.log('PASS',start,league,'CAF table route, cutoff, licence and confederation guards')
  }
  // Feeder-promoted Ghana/Nigeria IDs can qualify and must have an
  // unbroken movement ledger; explicit licence refusal still blocks them.
  for(const league of ['GHA.1','NGA.1']){
    const settings=resolveSelection({[league]:'background'},jan)
    settings['CAF.cl']='background'
    const packs=await db.load(jan,settings),cup=packs.find(p=>p.competition==='CAF.cl')
    const end=apply(create(packs,73,settings,opts),{type:'advance',through:'2028-07-01'})
    const cal=new Calendar(end);cal.editions.push(...end.editions)
    const source=end.editions.find(e=>e.competition===league&&e.season==='2027-28')
    const route=reviewedDomesticPool(jan,league,'2027-28','table','league')
    const entrant=source.table.find(r=>!route.pool.members.includes(r.club))
    assert(entrant)
    const plan={competition:'CAF.cl',year:2029,confederation:'CAF',policy:'explicit-frozen-scenario',expected:1,ruleSource:'QA only',pools:[route.pool],
      slots:[{stage:'test',pool:'league',rank:source.table.indexOf(entrant)+1,source:'QA',passDown:false}],domestic:{league:route.link}}
    assert.equal(resolveContinentalAccess(cal,cup,plan)?.[0].club,entrant.club)
    assert.equal(resolveContinentalAccess(cal,cup,{...plan,excluded:[entrant.club]}),undefined)
    const feeder=cal.editions.find(e=>e.movements.some(m=>m.club===entrant.club&&m.kind==='promotion'&&m.target===league))
    const prior=feeder.movements;feeder.movements=prior.filter(m=>m.club!==entrant.club)
    assert.equal(resolveContinentalAccess(cal,cup,plan),undefined)
    feeder.movements=prior
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    console.log('PASS',league,'new feeder ID enters CAF access, licence and movement tamper guards')
  }
  // New AFC lower tiers must not change the top-flight access fields.
  for(const [league,edition,year] of [['CHN.1','2027',2029],['JPN.1','2026-27',2028],['KOR.1','2028',2030]]){
    const settings=resolveSelection({[league]:'detailed'},jul)
    settings['AFC.elite']='background'
    const packs=await db.load(jul,settings)
    const end=apply(create(packs,41,settings,opts),{type:'advance',through:year+'-01-01'})
    const cal=new Calendar(end);cal.editions.push(...end.editions)
    const source=end.editions.find(e=>e.competition===league&&e.season===edition)
    assert(source.complete)
    const route=reviewedDomesticPool(jul,league,edition,'table','league')
    const plan={competition:'AFC.elite',year,confederation:'AFC',policy:'explicit-frozen-scenario',expected:2,ruleSource:'QA only, not a quota',
      pools:[route.pool],slots:[1,2].map(rank=>({stage:'test',pool:'league',rank,source:'QA',passDown:false})),domestic:{league:route.link}}
    const resolved=resolveContinentalAccess(cal,packs.find(p=>p.competition==='AFC.elite'),plan)
    assert.deepEqual(resolved?.map(e=>e.club),source.table.slice(0,2).map(r=>r.club))
    assert(resolved.every(e=>Object.hasOwn(source.clubs,e.club)))
    console.log('PASS',league,'AFC access from settled top flight with new lower tiers selected')
  }
  // The Egypt and Korea transition changes the number of top-flight members.
  // A rolling I5 plan must follow the verified movements, not freeze the anchor size.
  for(const [start,league,cup,confederation,edition,size] of [[jul,'EGY.1','CAF.cl','CAF','2027-28',19],[jan,'KOR.1','AFC.elite','AFC','2027',14]]){
    const settings=resolveSelection({[league]:'detailed'},start)
    settings[cup]='background'
    const packs=await db.load(start,settings)
    const end=apply(create(packs,41,settings,opts),{type:'advance',through:'2028-07-01'})
    const cal=new Calendar(end);cal.editions.push(...end.editions)
    const source=end.editions.find(e=>e.competition===league&&e.season===edition)
    assert(source.complete);assert.equal(source.table.length,size)
    const route=reviewedDomesticPool(start,league,edition,'table','league')
    assert.notEqual(route.pool.expected,size)
    const plan={competition:cup,year:2029,confederation,policy:'explicit-frozen-scenario',expected:size,ruleSource:'QA only, not a quota',pools:[route.pool],slots:source.table.map((_,i)=>({stage:'test',pool:'league',rank:i+1,source:'QA',passDown:false})),domestic:{league:route.link}}
    const cupPack=packs.find(p=>p.competition===cup)
    const resolved=resolveContinentalAccess(cal,cupPack,plan)
    assert.deepEqual(resolved?.map(e=>e.club),source.table.map(r=>r.club))
    assert(resolved.some(e=>!route.pool.members.includes(e.club)))
    assert.equal(resolveContinentalAccess(cal,cupPack,{...plan,year:2027}),undefined)
    // Tamper only the historical movement ledger; even a valid live ID may
    // not be accepted without a genuine preceding promotion.
    const prior=cal.editions.find(e=>e.competition===league&&e.season<edition&&e.movements.some(m=>m.kind==='relegation'))
    const original=prior.movements;prior.movements=original.filter(m=>m.kind!=='relegation')
    assert.equal(resolveContinentalAccess(cal,cupPack,plan),undefined);prior.movements=original
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    console.log('PASS',league,'I5 rolling qualification after field-size change and ledger tamper rejection')
  }

  for(const start of [jan,jul]){
    const settings=resolveSelection({'MEX.1':'detailed'},start)
    settings['CCAF.cc']='background'
    const packs=await db.load(start,settings),cup=packs.find(p=>p.competition==='CCAF.cc')
    const initial=create(packs,41,settings,opts)
    const early=apply(initial,{type:'advance',through:'2026-12-31'})
    const ec=new Calendar(early);ec.editions.push(...early.editions)
    const end=apply(initial,{type:'advance',through:'2028-06-30'})
    const cal=new Calendar(end);cal.editions.push(...end.editions)
    const edition='2026-27',source=end.editions.find(e=>e.competition==='MEX.1'&&e.season===edition)
    assert(source.complete)
    for(const result of ['apertura','clausura','table','champion']){
      const route=reviewedDomesticPool(start,'MEX.1',edition,result,'mexico')
      const plan={competition:'CCAF.cc',year:2028,confederation:'CONCACAF',policy:'explicit-frozen-scenario',expected:1,ruleSource:'QA only, not a quota',pools:[route.pool],slots:[{stage:'test',pool:'mexico',rank:1,source:'QA',passDown:false}],domestic:{mexico:route.link}}
      const expected=result==='apertura'?source.periodChampions.opening:result==='clausura'?source.periodChampions.closing:result==='table'?source.table[0].club:undefined
      const entries=resolveContinentalAccess(cal,cup,plan)
      assert.equal(entries?.[0]?.club,expected)
      const earlyPlan={...plan,year:2027}
      assert.equal(resolveContinentalAccess(cal,cup,earlyPlan)?.[0]?.club,result==='apertura'?expected:undefined)
      assert.equal(resolveContinentalAccess(ec,cup,earlyPlan)?.[0]?.club,result==='apertura'?expected:undefined)
    }
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    console.log('PASS',start,'I5 Mexico explicit short-tournament champions, aggregate and cutoff')
  }


  for(const start of [jan,jul]){
    const settings={'USA.1':'background','CCAF.cc':'background'}
    const packs=await db.load(start,settings),cup=packs.find(p=>p.competition==='CCAF.cc')
    const initial=create(packs,91,settings,opts)
    const end=apply(initial,{type:'advance',through:'2029-01-01'})
    const cal=new Calendar(end);cal.editions.push(...end.editions)
    for(const season of ['2026','2027']){
      const source=end.editions.find(e=>e.competition==='USA.1'&&e.season===season)
      const year=Number(season)+1
      const route=reviewedDomesticPool(start,'USA.1',season,'mls-qualifiers','mls')
      const plan={competition:'CCAF.cc',year,confederation:'CONCACAF',policy:'explicit-frozen-scenario',expected:5,ruleSource:'MLS 2027/2028 five domestic places; test-only partial continental plan',
        pools:[route.pool],slots:Array.from({length:5},(_,i)=>({stage:i===0?'bye':'first round',pool:'mls',rank:i+1,source:'MLS',passDown:i>0})),domestic:{mls:route.link}}
      const other=[source.phaseTables.East[0].club,source.phaseTables.West[0].club].find(id=>id!==source.supportersShield)
      const expected=[...new Set([source.champion,source.supportersShield,other,...source.table.map(r=>r.club)])].slice(0,5)
      const entries=resolveContinentalAccess(cal,cup,plan)
      assert.deepEqual(entries.map(e=>e.club),expected)
      assert.equal(entries[0].stage,'bye')
      const Canadian=source.table.find(r=>source.clubs[r.club].association==='CAN')
      const canadianRoute=reviewedDomesticPool(start,'USA.1',season,'table','canadian')
      const canadaPlan={...plan,expected:1,pools:[canadianRoute.pool],domestic:{canadian:canadianRoute.link},licensed:[Canadian.club],
        slots:[{stage:'test',pool:'canadian',rank:Canadian.rank,source:'QA Canadian MLS club',passDown:false}]}
      assert.equal(resolveContinentalAccess(cal,cup,canadaPlan)[0].club,Canadian.club)
      assert.equal(resolveContinentalAccess(cal,cup,{...canadaPlan,licensed:[]}),undefined)
      assert.equal(resolveContinentalAccess(cal,cup,{...canadaPlan,pools:[{...canadianRoute.pool,association:'USA'}]}),undefined)
      assert.equal(new Set(entries.map(e=>e.club)).size,5)
      const excluded=expected[2]
      assert(!resolveContinentalAccess(cal,cup,{...plan,excluded:[excluded]}).some(e=>e.club===excluded))
      const blocked=new Calendar(initial);blocked.editions.push(...initial.editions)
      assert.equal(resolveContinentalAccess(blocked,cup,plan),undefined)
      assert.equal(resolveContinentalAccess(cal,cup,{...plan,year:year+1}),undefined)
      const winter=reviewedDomesticPool(start,'USA.1','2027-28','mls-qualifiers','mls')
      assert.equal(resolveContinentalAccess(cal,cup,{...plan,year:2029,pools:[winter.pool],domestic:{mls:winter.link}}),undefined)
    }
    console.log('PASS MLS I5 settled Cup / Shield / conference / pass-down access',start)
  }
}finally{await server.close()}
