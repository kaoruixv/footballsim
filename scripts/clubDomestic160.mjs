import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const fetchOriginal=globalThis.fetch
globalThis.fetch=async url=>{
  let path=String(url).split('/clubs/')[1]
  path=path?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try {
  const {create,apply,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const db=new ClubDatabase()
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const options={domesticVersion:7,domesticPolicy:'selective-v9',eloPolicy:'half-year-v8',eligibilityPolicy:'final-parent-v1'}
  // Closed opening editions and outstanding invitation/title dependencies.
  const holds={
    '2026-01-01':'ALB.Supercup AND.Supercup BEL.Supercup CYP.Supercup GIB.PepeReyes ISR.Supercup KOR.Supercup MEX.Supercup POL.Supercup POR.Supercup ROU.Supercup SMR.Supercup'.split(' '),
    '2026-07-01':'EST.Supercup ISL.LeagueCupA ISL.Supercup LTU.Supercup LVA.Supercup SCO.ChallengeCup'.split(' '),
  }
  for(const start of ['2026-01-01','2026-07-01']){
    const codes=[...(await db.index(start)).competitions,...generatedEntries(start,true)].map(c=>c.competition)
    const open=async codes=>{
      const settings=resolveSelection(Object.fromEntries(codes.map(c=>[c,'background'])),start)
      return create(await db.load(start,settings),61,settings,options)
    }
    const finish=(s,code,label)=>{
      const next=apply(s,{type:'simulateCompetition',competition:code,season:label})
      const e=next.editions.find(e=>e.competition===code&&e.season===label)
      assert(e.complete&&e.champion,code+JSON.stringify(e.warnings))
      assert(!e.fixtures.some(f=>f.date<start&&f.source==='simulated'))
      clubEngine.validate(JSON.parse(JSON.stringify(next)),start,next.settings)
      return e
    }
    const checkReplay=(initial,through)=>{
      const result=apply(initial,{type:'advance',through})
      const decoded=JSON.parse(JSON.stringify(result))
      clubEngine.validate(decoded,start,decoded.settings)
      return result
    }
    const resume=async codes=>{
      const s=await open(codes)
      const first=checkReplay(s,'2026-12-31')
      const decoded=JSON.parse(JSON.stringify(first))
      const checkpoint=checkReplay(decoded,'2027-06-30')
      const next=checkReplay(checkpoint,'2028-07-01')
      const oneShot=apply(s,{type:'advance',through:'2028-07-01'})
      assert.deepEqual(next.editions.map(e=>[e.competition,e.season,e.champion,e.fixtures.map(f=>[f.id,f.date,f.home,f.away,f.score])]),
        oneShot.editions.map(e=>[e.competition,e.season,e.champion,e.fixtures.map(f=>[f.id,f.date,f.home,f.away,f.score])]))
      return next
    }
    // Exercise both earlier policies with a catalogue ID shared across anchors.
    if(start==='2026-01-01'){
      const archive=await open(['TUN.Supercup'])
      assert.equal(archive.options.registryPolicy,undefined)
      const shield=archive.editions.find(e=>e.competition==='TUN.Supercup')
      assert(shield.complete&&shield.fixtures.length===1&&shield.fixtures[0].source==='historical')
      clubEngine.validate(JSON.parse(JSON.stringify(archive)),start,archive.settings)
    }
    const original=await open(['FIN.LeagueCup'])
    assert.equal(original.options.registryPolicy,'registry-v1')
    clubEngine.validate(JSON.parse(JSON.stringify(original)),start,original.settings)
    assert(!Object.keys(original.settings).includes('ISL.LeagueCupA'))
    const {newDomesticCup,registryEntries}=await server.ssrLoadModule('/src/engine/club/registryRules.ts')
    const {settledCup,rollingOrder}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
    const {brazilAccess}=await server.ssrLoadModule('/src/engine/club/global/south.ts')
    for(const {competition:code,season} of registryEntries(start).filter(p=>newDomesticCup(p.competition))){
      try{
        const s=await open([code])
        assert.equal(s.options.registryPolicy,'registry-v2')
        assert(!Object.keys(s.settings).some(key=>key.startsWith('ENG.10')))
        assert(!codes.includes('ENG.FAVase'))
        assert(codes.includes(code))
        const e=s.editions.find(e=>e.competition===code)
        assert(e,code)
        assert.equal(Boolean(e.deferred),holds[start].includes(code),code+' opening availability')
        if(e.deferred){
          clubEngine.validate(JSON.parse(JSON.stringify(s)),start,s.settings)
          assert(!e.champion&&!e.fixtures.length&&e.warnings.length,code)
          continue
        }
        const done=e.complete?e:finish(s,code,season)
        assert(done.champion&&done.complete&&done.clubs[done.champion],code)
        assert(!done.fixtures.some(f=>f.home===f.away||!f.score||f.date<start&&f.source!=='historical'),code)
        assert(!done.fixtures.some(f=>f.publishedDate&&f.date!==f.originalDate&&f.originalDate),code)
        if(code==='ENG.FATrophy'){
          assert.equal(done.fixtures.length,start==='2026-01-01'?31:335)
          assert.equal(new Set(done.fixtures.flatMap(f=>[f.home,f.away])).size,done.fixtures.length+1)
          assert.equal(new Set(done.fixtures.filter(f=>f.source==='simulated').map(f=>f.stage)).size,start==='2026-01-01'?5:12)
        }
        if(start==='2026-07-01'&&['BRA.Supercup','KOR.Supercup','CHN.Supercup'].includes(code)){
          assert.equal(done.fixtures.length,1)
          assert.equal(done.fixtures[0].source,'historical')
          assert(done.fixtures[0].date<start)
          assert.equal(done.fixtures[0].winner,done.champion)
        }
        if(code==='MAS.Cup'){
          assert.equal(done.fixtures.length,29)
          assert.equal(done.fixtures.filter(f=>f.leg===2).length,14)
          assert.equal(Object.keys(done.clubs).length,16)
          assert.equal(done.fixtures.filter(f=>f.publishedPairing).length,0)
        }
        if(code==='THA.LeagueCup'){
          assert.equal(done.fixtures.length,15)
          assert.equal(done.fixtures.filter(f=>f.publishedPairing).length,0)
          assert.equal(Object.keys(done.clubs).length,16)
        }
        if(code==='HKG.Cup'){
          assert.equal(done.fixtures.length,7)
          assert.equal(done.fixtures.filter(f=>f.publishedPairing).length,2)
        }
        const knockoutSize={'QAT.Cup':20,'UAE.Cup':8,'THA.Cup':16,'HKG.Cup':8,'JOR.Cup':6,'SGP.Cup':2,'CHN.Cup':16}[code]
        if(knockoutSize){
          const host=code.split('.')[0],league=host+'.1'
          const cutoff=start==='2026-01-01'?'2026-07-01':'2027-07-01'
          assert(settledCup(done,cutoff,knockoutSize),code+' complete bracket')
          assert(!settledCup(done,done.fixtures.at(-1).date,knockoutSize))
          assert(!settledCup({...done,complete:false},cutoff,knockoutSize))
          const pack=s.packs.find(p=>p.competition===league)
          const ids=Object.keys(pack.clubs).sort((a,b)=>Number(a===done.champion)-Number(b===done.champion))
          const clubs=Object.assign({},...s.packs.map(p=>p.clubs))
          const link={competition:league,season:done.season,result:'table'}
          const leagueEdition={...pack,table:ids.map(club=>({club})),complete:true,fixtures:[],movements:[]}
          const pool={id:league,kind:'league',association:host,members:ids,expected:ids.length,complete:true,source:league}
          const elite=['QAT','UAE','CHN'].includes(host)
          const plan={competition:elite?'AFC.elite':'AFC.two',year:2028,confederation:'AFC',ruleSource:'AFC provisional'}
          const project=(cup,competition=plan.competition)=>rollingOrder({input:{packs:s.packs,settings:s.settings},editions:[leagueEdition,cup],clubs},
            {...plan,competition},pool,link,{})
          const order=project(done)?.settledOrder
          assert(order,code+' sporting pool')
          assert.equal(new Set(order).size,order.length)
          assert.equal(order[elite||host==='HKG'?1:0],done.champion)
          assert(!project({...done,complete:false}),code+' unresolved')
          if(!elite)assert.deepEqual(project(done,'AFC.elite').settledOrder,ids)
        }
        if(code==='BRA.Cup'){
          assert.equal(done.fixtures.length,29)
          assert.equal(done.fixtures.filter(f=>f.leg===2).length,14)
          assert.equal(done.fixtures.filter(f=>f.stage==='final').length,1)
          const ids=Object.keys(done.clubs)
          const league={competition:'BRA.1',season:'2026',movements:[],table:ids.map(club=>({club}))}
          const access=brazilAccess(league,done,[],'2027-01-01')
          assert(access&&new Set(access).size===ids.length)
          assert(access.slice(0,5).includes(done.champion))
          const final=done.fixtures.at(-1)
          const runner=final.home===done.champion?final.away:final.home
          const others=ids.filter(id=>id!==runner&&id!==done.champion)
          const qualification=(list,excluded=[])=>brazilAccess({...league,table:list.map(club=>({club}))},done,
            [{competition:'BRA.1',season:'2027',clubs:Object.fromEntries(ids.filter(id=>!excluded.includes(id)).map(id=>[id,{}]))}],'2027-01-01')
          assert.deepEqual(qualification([...others,runner,done.champion]).slice(4,7),[done.champion,runner,others[4]])
          assert.deepEqual(qualification([done.champion,...others,runner]).slice(4,7),[runner,others[3],others[4]])
          assert.deepEqual(qualification([...others,runner,done.champion],[done.champion]).slice(4,7),[runner,others[4],others[5]])
          assert.equal(brazilAccess(league,{...done,complete:false},[],'2027-01-01'),undefined)
        }
        console.log('PASS',start,code,done.fixtures.length)
      }catch(err){console.error('FAIL',start,code,err.stack?.split('\n').slice(0,4));process.exitCode=1}
    }
    for(const code of ['ENG.FATrophy','ITA.SerieCCup','ISL.LeagueCupA','MEX.Supercup']){
      const resumed=await resume([code])
      const future=resumed.editions.filter(e=>e.competition===code&&e.season>=(code==='ISL.LeagueCupA'?'2027':'2026')&&e.complete)
      assert(future.length,code+' missing completed second season')
      for(const competition of future)assert(competition.champion&&competition.clubs[competition.champion])
      assert(!resumed.editions.some(e=>e.competition.startsWith('ENG.10')))
      console.log('REPLAY',start,code,future.length)
    }
  }
}finally{globalThis.fetch=fetchOriginal;await server.close()}
