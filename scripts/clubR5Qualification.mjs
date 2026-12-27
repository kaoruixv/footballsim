import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const q=await server.ssrLoadModule('/src/engine/club/qualification.ts')
  const {resolveSporting,annexAllocation,annexRows,annexOrder,annexPlan,assignTitleholder,assignPerformanceSpot,minimumLeagueCompetition}=q
  const {seasonScores}=await server.ssrLoadModule('/src/engine/club/coefficients.ts')
  const {startingHistory}=await server.ssrLoadModule('/src/engine/club/uefaHistory.ts')
  const {create,apply,current,clubEngine,versionFor}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {domesticAwards,pathways}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
  const {accessView}=await server.ssrLoadModule('/src/club/tableInsights.ts')
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  const counts=(values)=>Object.fromEntries([...new Set(values)].sort().map(s=>[s,values.filter(x=>x===s).length]))
  for(const year of [2025,2026]){
    const rows=annexRows(year),order=annexOrder([],year)
    assert.equal(new Set(order).size,55)
    assert.equal(rows.length,55)
    assert.deepEqual(rows.map(r=>r.rank),Array.from({length:55},(_,i)=>i+1))
    for(const r of rows){
      const plan=r.host==='LIE'?{slots:[],cup:'co.Q1',league:[]}:annexAllocation(r.rank)
      assert.deepEqual(counts([...plan.slots,plan.cup,...plan.league]),counts(Object.values(r.base)),year+' '+r.host)
    }
    const entrants=rows.flatMap(r=>Object.values(r.actual))
    assert.equal(entrants.length,year===2025?236:237)
    const totals=counts(entrants)
    assert.equal(totals['cl.direct'],29);assert.equal(totals['el.direct'],13)
    assert.equal(totals['cl.Q1'],28);assert.equal(totals['cl.Q2C'],10)
    assert.equal(totals['cl.Q2L'],year===2025?6:4);assert.equal(totals['el.Q1'],year===2025?16:12)
    assert.equal(totals['co.Q1'],year===2025?48:52)
    assert.deepEqual(totals,{'cl.PC':4,'cl.Q1':28,'cl.Q2C':10,'cl.Q2L':year===2025?6:4,
      'cl.Q3L':year===2025?5:6,'cl.direct':29,'co.PM':5,'co.Q1':year===2025?48:52,
      'co.Q2M':year===2025?56:54,'el.P':5,'el.Q1':year===2025?16:12,'el.Q2':year===2025?8:12,
      'el.Q3M':3,'el.direct':13})
    assert.equal(Object.keys(rows.find(r=>r.host==='RUS').actual).length,0)
    assert.equal(Object.keys(rows.find(r=>r.host==='LIE').actual).length,1)
    assert.equal(annexPlan('RUS',order,year,{russiaAccess:'from-2027-v1'}),undefined)
    assert.equal(annexPlan('LIE',order,year,{}).league.length,0)
  }
  const future=annexOrder(startingHistory('2026-07-01'),2027)
  assert.equal(new Set(future).size,55)
  assert.equal(annexPlan('RUS',future,2027,{}),undefined)
  assert(annexPlan('RUS',future,2027,{russiaAccess:'from-2027-v1'}))
  const league=Array.from({length:20},(_,i)=>'ENG'+(i+1)),plan=annexAllocation(1)
  const resolve=(fa,efl,extra={})=>resolveSporting({host:'ENG',plan,ranked:league,eligible:id=>id!=='reserve',cup:fa,lastRoute:efl,lastRouteKind:'league-cup',...extra})
  for(const [fa,efl,uel,co] of [
    ['ENG12','ENG10',['ENG12','ENG5'],'ENG10'],
    ['ENG5','ENG10',['ENG5','ENG6'],'ENG10'],
    ['ENG3','ENG10',['ENG5','ENG6'],'ENG10'],
    ['ENG12','ENG12',['ENG12','ENG5'],'ENG6'],
    ['lower-tier','ENG1',['lower-tier','ENG5'],'ENG6'],
  ]){
    const result=resolve({winner:fa},{winner:efl})
    assert.deepEqual(result.unresolved,[])
    assert.equal(new Set(result.awards.map(a=>a.id)).size,7)
    assert.deepEqual(result.awards.filter(a=>a.slot==='el.direct').map(a=>a.id),uel)
    assert.equal(result.awards.find(a=>a.slot==='co.PM').id,co)
  }
  assert.equal(resolve({pending:true},{winner:'ENG10'}).awards.length,4)
  assert(resolve({winner:'reserve'},{winner:'ENG10'}).unresolved.length)
  assert.equal(resolve({winner:'ENG12'},{pending:true}).awards.length,6)
  const lie=resolveSporting({host:'LIE',plan:{slots:[],cup:'co.Q1',league:[]},ranked:[],eligible:()=>true,cup:{winner:'Vaduz'},cupOnly:true})
  assert.deepEqual(lie.awards.map(a=>a.id),['Vaduz'])
  assert.equal(minimumLeagueCompetition(plan,4,true),'cl.direct')
  assert.equal(minimumLeagueCompetition(plan,5,true),'el.direct')
  assert.equal(minimumLeagueCompetition(plan,6,true),undefined)
  // Titleholder champion path candidate beats a league-path club even
  // when that club has the higher individual coefficient.
  const awards=[{id:'winner',host:'ENG',slot:'cl.direct',rank:0},{id:'champ',host:'CYP',slot:'cl.Q2C',rank:0},{id:'league',host:'NED',slot:'cl.Q3L',rank:1}]
  assert(assignTitleholder(awards,{id:'winner',host:'ENG',rank:0,slot:''},'UEFA.cl',{champ:70,league:99}))
  assert.equal(awards.find(x=>x.id==='champ').slot,'cl.direct')
  assert(assignTitleholder(awards,{id:'outside',host:'ENG',rank:100,slot:''},'UEFA.el',{}))
  assert.equal(awards.length,4)
  assert(assignTitleholder(awards,{id:'league',host:'NED',rank:1,slot:''},'UEFA.el',{}))
  assert.equal(awards.length,4)
  // Distinct FA/EFL cup winners do not lose their places to an EPS.
  const field=resolve({winner:'ENG12'},{winner:'ENG10'}).awards.map(a=>({...a,host:'ENG',cup:a.route==='cup'}))
  assert(assignPerformanceSpot(field,'ENG',league,(id,slot,rank)=>({id,slot,rank,host:'ENG',route:slot==='cl.direct'?'eps':'league'})))
  assert.equal(field.length,8)
  assert.equal(new Set(field.map(a=>a.id)).size,8)
  assert.equal(field.find(a=>a.id==='ENG5').slot,'cl.direct')
  assert.equal(field.find(a=>a.id==='ENG12').slot,'el.direct')
  assert.equal(field.find(a=>a.id==='ENG10').slot,'co.PM')
  assert.equal(field.find(a=>a.id==='ENG6').slot,'el.direct')
  // One divisor across transfers; explicitly entitled denominator can
  // include a refused berth. Award a secured R16 bonus once, before play.
  const clubs={a:{association:'ENG'},b:{association:'ENG'},c:{association:'ESP'}}
  const fixture={home:'a',away:'c',stage:'Q1',counts:true,score:{hg:1,ag:1},leg:1}
  const old=seasonScores(2027,[{competition:'UEFA.cl',clubs,fixtures:[fixture]}])
  const entitled=seasonScores(2027,[{competition:'UEFA.cl',clubs,fixtures:[fixture]}],undefined,false,{entitledDivisors:{ENG:2}})
  assert.equal(old.associations.ENG,.5);assert.equal(entitled.associations.ENG,.25)
  const secured=seasonScores(2027,[{competition:'UEFA.cl',clubs,fixtures:[{...fixture,stage:'R16',score:undefined},{...fixture,stage:'R16',leg:2,score:undefined}]}],undefined,true,{securedBonuses:true})
  assert.equal(secured.associations.ENG,1.5)
  // Full synthetic (not historical) 55-association contractual field.
  // Explicit test approvals supply the four unresolved domestic selectors.
  // All capacity checks exercise the real pathway resolver.
  function projected(year,russiaAccess){
    const calendar={input:{start:'2026-07-01',options:{uefaPolicy:'linked-v1',qualificationPolicy:'annex-v1',russiaAccess},packs:[]},clubs:{},c45:true,c453:false,
      regulation(code){return {qualificationNomination:{source:'synthetic QA approval',...(code==='NOR.1'?{cup:{winner:'NORsenior9'}}:{}),...(code==='NIR.1'?{lastRoute:{winner:'NIRsenior10'}}:{})}}}}
    const prior=new Map(),hist=startingHistory('2026-07-01')
    if(year>2026)hist.push({year:2026,clubs:{},associations:{ENG:10,ESP:9}})
    for(const host of annexOrder(hist,year)){
      const ids=Array.from({length:14},(_,i)=>host+'senior'+(i+1))
      for(const id of ids)calendar.clubs[id]={id,association:host,name:id,elo:1500}
      prior.set(host+'.1',{competition:host+'.1',season:String(year-1),complete:true,table:ids.map((club,i)=>({club,rank:i+1})),movements:[]})
      prior.set(host==='ENG'?'ENG.FA':host+'.Cup',{competition:host==='ENG'?'ENG.FA':host+'.Cup',season:String(year-1),complete:true,champion:ids[8],movements:[]})
      if(host==='ENG')prior.set('ENG.EFL',{competition:'ENG.EFL',season:String(year-1),complete:true,champion:ids[9],movements:[]})
    }
    for(const [code,holder] of [['UEFA.cl','ENGsenior1'],['UEFA.el','ESPsenior1'],['UEFA.co','GERsenior1']])
      prior.set(code,{competition:code,complete:true,champion:holder,movements:[]})
    if(year===2026){
      const approved=calendar.regulation
      calendar.regulation=()=>({qualificationNomination:{source:'',cup:{passDown:true},lastRoute:{passDown:true}}})
      const blocked=pathways(calendar,prior,hist,year)
      assert(blocked.unresolved.some(s=>s.includes('local nomination regulation')))
      assert.deepEqual(blocked.routes,{})
      calendar.regulation=approved
    }
    const result=pathways(calendar,prior,hist,year)
    assert.deepEqual(result.unresolved,[],JSON.stringify(result.unresolved))
    const a=result.routes,n=s=>a[s].length
    const entries=Object.values(a).flat()
    assert.equal(new Set(entries).size,entries.length)
    assert.equal(n('cl.direct'),29);assert.equal(n('el.direct'),13)
    assert.equal(n('cl.Q1')/2+n('cl.Q2C'),24)
    assert.equal(n('cl.Q2L')/2+n('cl.Q3L'),8)
    const el2=n('el.Q1')/2+n('el.Q2')
    assert.equal(el2/2+n('cl.Q2L')/2+n('el.Q3M'),14)
    assert.equal(n('co.Q1')/2+n('el.Q1')/2+n('co.Q2M')+el2,104)
    assert.equal(n('co.PM'),5)
    const russianPlan=annexPlan('RUS',annexOrder(hist,year),year,calendar.input.options)
    assert.equal(entries.filter(id=>id.startsWith('RUS')).length,russianPlan?russianPlan.slots.length+1+russianPlan.league.length:0)
    assert.equal(entries.filter(id=>id.startsWith('LIE')).length,1)
    return result
  }
  projected(2026,undefined)
  projected(2027,'from-2027-v1')
  // Existing historical fixtures and entrants exactly match the old
  // policy on both start dates. Future annex information is never injected.
  const codes=['UEFA.cl','UEFA.el','UEFA.co'],settings=Object.fromEntries(codes.map(c=>[c,'background']))
  for(const start of ['2026-01-01','2026-07-01']){
    const read=f=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+f+'.json','utf8'))
    const packs=codes.map(c=>read('core/'+c)),reserve=read('reserve').clubs
    const legacy=create(packs,19,settings,{reserve}),newState=create(packs,19,settings,{reserve,qualificationPolicy:'annex-v1'})
    assert.notEqual(newState.version,legacy.version)
    assert.deepEqual(newState.editions,legacy.editions,'historical opening '+start)
    clubEngine.validate(JSON.parse(JSON.stringify(newState)),start,settings)
    assert.equal(accessView(startingHistory(start),2026,newState).length,55)
    const cal=new Calendar(newState)
    const review=pathways(cal,new Map(),startingHistory(start),2026+Number(start==='2026-07-01'))
    assert(review.unresolved.length>0)
    assert.deepEqual(review.routes,{})
    // No arbitrary reserve fallback or fabricated unknown fixtures.
    console.log(start,'opening replay identical; unresolved domestic outcomes blocked')
  }
  assert.throws(()=>versionFor({domesticVersion:7,qualificationPolicy:'misspelled'}))
  console.log('PASS: 110 association/season rows; rank bands, domestic cases, titleholders, EPS, coefficients, cutoffs and saved policy')
}finally{await server.close()}
