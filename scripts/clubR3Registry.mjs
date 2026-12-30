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
  const {registryCompetitions,registryOpening,registryEntries,originalRegistry}=await server.ssrLoadModule('/src/engine/club/registryRules.ts')
  const {supercupField,registryNationalCup,registryCup}=await server.ssrLoadModule('/src/engine/club/registryCups.ts')
  const db=new ClubDatabase()
  const registry=JSON.parse(await readFile(new URL('../research/FootballSim-UEFA-Competition-Registry.json',import.meta.url)))
  const options={domesticVersion:7,domesticPolicy:'selective-v9',eloPolicy:'half-year-v8',eligibilityPolicy:'final-parent-v1'}
  const open=async(start,codes,extra={})=>{
    const settings=Object.fromEntries([...new Set(codes)].map(c=>[c,'background']))
    return create(await db.load(start,settings),61,settings,{...options,...extra})
  }
  const ed=(s,c,label)=>s.editions.find(e=>e.competition===c&&(!label||e.season===label))
  const fixtures=(e)=>e.fixtures.map(f=>[f.id,f.home,f.away,f.date,f.score])
  const finish=(s,code,label)=>{
    const before=ed(s,code,label)
    assert(before,code)
    assert(before.fixtures.length,code+': '+JSON.stringify(before.warnings))
    const other=s.editions.filter(e=>e.competition!==code&&e.fixtures.length).map(e=>[e.competition,e.season,fixtures(e).filter(f=>f[4])])
    const next=apply(s,{type:'simulateCompetition',competition:code,season:before.season})
    const done=ed(next,code,before.season)
    assert(done.complete&&done.champion,code+': '+JSON.stringify(done.warnings))
    for(const [c,l,results] of other)assert.deepEqual(fixtures(ed(next,c,l)).filter(f=>f[4]),results,c+' independent progression')
    clubEngine.validate(JSON.parse(JSON.stringify(next)),next.start,next.settings)
    assert(!done.fixtures.some(f=>f.date<next.start&&f.source==='simulated'))
    return [next,done]
  }
  assert.equal(registry.associationProfiles.length,55)
  assert.equal(registry.baselineCatalogueRows.length,550)
  assert.equal(registry.additionalCompetitionCandidates.length,94)
  // R3 owns eight cups. The expanded catalogue also includes regional cups and leagues.
  const registryCodes=Object.keys(originalRegistry)
  assert.equal(registryCodes.length,8)
  for(const [start,baselineCount,expandedCount] of [['2026-01-01',318,499],['2026-07-01',262,414]]){
    const index=await db.index(start)
    const baseline=[...index.competitions,...generatedEntries(start)].map(e=>e.competition)
    const catalogue=new Set(baseline)
    assert.equal(catalogue.size,baseline.length,start+' duplicate baseline IDs')
    assert.equal(catalogue.size,baselineCount,start+' baseline catalogue')
    const missing=registry.baselineCatalogueRows.filter(r=>r.start===start&&!catalogue.has(r.competition))
    assert.deepEqual(missing,[])
    const expanded=[...index.competitions,...generatedEntries(start,true)].map(e=>e.competition)
    const ids=new Set(expanded)
    assert.equal(ids.size,expanded.length,start+' duplicate expanded IDs')
    const extra=registryEntries(start).filter(e=>!registryCodes.includes(e.competition))
    const nationalCups=['RSA.Cup','NGA.Cup','MAR.Cup','TUN.Cup','ANG.Cup','TAN.Cup',...(start==='2026-07-01'?['EGY.Cup','GHA.Cup','ALG.Cup']:[])]
    for(const code of nationalCups)assert(ids.has(code)&&!catalogue.has(code),start+' missing new CAF cup '+code)
    for(const code of nationalCups)assert(index.associations[code.split('.')[0]],start+' missing association label for '+code)
    assert.equal(index.associations.TAN,'Tanzania')
    assert.equal(index.associations.MAR,'Morocco')
    assert.equal(ids.size,expandedCount+extra.length,start+' expanded catalogue')
    assert.deepEqual(baseline.filter(code=>!ids.has(code)),[])
    const additions=new Set(expanded.filter(code=>!catalogue.has(code)))
    for(const code of [...registryCodes,...extra.map(e=>e.competition),'UAE.LeagueCup','KSA.1','KSA.2','BRA.1','BRA.2','BRA.3','EGY.1','EGY.2','KOR.1','KOR.2','TUN.1']){
      assert(additions.has(code),start+' missing expansion '+code)
    }
    if(start==='2026-07-01')for(const code of ['CHN.1','CHN.2','PNG.1'])assert(additions.has(code),code)
    console.log('PASS catalogue',start,catalogue.size,'+',additions.size,'=',ids.size)
  }
  for(const [start,codes] of [
    ['2026-01-01',['NIR.LeagueCup','POR.LeagueCup','FIN.LeagueCup','IRL.PresidentsCup']],
    ['2026-07-01',['NIR.LeagueCup','POR.LeagueCup','NED.Supercup','FRA.Supercup','ENG.EFLTrophy']],
  ]){
    for(const code of codes){
      const s=await open(start,[code,...registryCompetitions[code].from])
      const e=ed(s,code)
      const source=registryOpening(code,start,e.season)
      if(source?.matches)for(const match of source.matches){
        const f=e.fixtures.find(f=>f.home===match.home&&f.away===match.away)
        assert(f,JSON.stringify(match));assert(f.publishedPairing)
        if(match.date){assert.equal(f.date,match.date);assert(f.publishedDate)}
        assert(!f.score)
      }
      const [,done]=finish(s,code)
      const count=done.fixtures.length
      if(code==='FIN.LeagueCup'){assert.equal(count,33);assert.equal(done.splits.length,2);assert.equal(done.phaseTables['group-1'].length,6)}
      if(code==='NIR.LeagueCup')assert.equal(count,start.endsWith('01-01')?3:27)
      if(code==='POR.LeagueCup')assert.equal(count,start.endsWith('01-01')?3:7)
      if(code==='ENG.EFLTrophy'){
        assert.equal(count,127);assert.equal(Object.keys(done.clubs).length,64);assert.equal(done.splits.length,16)
        const ids=new Set(source.academies.map(a=>a.id))
        const groupGames=done.fixtures.filter(f=>f.stage.startsWith('group-'))
        assert.equal(groupGames.length,96)
        for(const id of ids){assert.equal(groupGames.filter(f=>f.away===id).length,3);assert.equal(groupGames.filter(f=>f.home===id).length,0)}
        for(const f of done.fixtures.filter(f=>f.stage.startsWith('R32-')))assert(!done.splits.some(g=>g.includes(f.home)&&g.includes(f.away)))
      }
      console.log('PASS',start,code,count)
    }
  }
  // Structural packets only (synthetic test identities, never production data).
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  for(const [host,seedCount,total] of [['GER',32,64],['CRO',16,48]]){
    const cs=Array.from({length:total},(_,i)=>({id:(i+1).toString(16).padStart(20,'0'),name:'QA club '+i,association:host,elo:null,estimate:1450}))
    const groups=[cs.slice(0,seedCount).map(c=>c.id),cs.slice(seedCount).map(c=>c.id)]
    const code=host+'.Cup',start='2026-07-01',label='2026-27'
    const p={competition:code,season:label,title:host+' cup',start,releaseReady:false,status:'generated',source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}
    const pack=(packet)=>new Calendar({start,date:'2027-06-30',seed:61,packs:[p],options:{domesticVersion:7,registryPolicy:'registry-v1',reserve:cs,regulations:{[code+'/'+label]:{registryField:packet}}},settings:{[code]:'background'},played:[],edits:{}})
    const packet={source:'QA structural fixture, not historical data',knownBy:start,groups}
    const result=registryNationalCup(pack(packet),p,2026)
    assert(result.complete&&result.champion)
    assert.equal(result.fixtures.length,total-1)
    for(const f of result.fixtures.filter(f=>f.stage===(host==='GER'?'R64':'R32')))assert(groups[0].includes(f.away)&&groups[1].includes(f.home))
    for(const bad of [{...packet,knownBy:'2026-07-02'},{...packet,knownBy:'2026-02-30'},{...packet,groups:[groups[0],groups[1].slice(1)]},{...packet,groups:[groups[0],[groups[0][0],...groups[1].slice(1)]]}]){
      const blocked=registryNationalCup(pack(bad),p,2026)
      assert(blocked.deferred&&!blocked.fixtures.length)
    }
    console.log('PASS',host,'declared field; bad/late/incomplete packets refused')
  }
  // A projected one-match edition reads previous settled outcomes, rather
  // than live table position or a future historical announcement.
  for(const [host,code,expected] of [['NED','NED.Supercup',true],['ITA','ITA.Supercup',false]]){
    const start='2026-07-01'
    const ids=['00000000000000000001','00000000000000000002','00000000000000000003']
    const p={competition:code,season:'2026-27',title:code,start,releaseReady:false,status:'generated',source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}
    const cal=new Calendar({start,date:'2027-12-31',seed:61,packs:[p],options:{domesticVersion:7,registryPolicy:'registry-v1',reserve:ids.map((id,i)=>({id,name:'QA club '+i,association:host,elo:null,estimate:1450}))},settings:{[code]:'background'},played:[],edits:{}})
    const prior=new Map([[host+'.1',{complete:true,table:ids.map(club=>({club}))}],[host+'.Cup',{complete:true,champion:ids[0],fixtures:[{stage:'final',home:ids[0],away:ids[2],score:{hg:1,ag:0}}]}]])
    const cup=registryCup(cal,p,2027,new Map(),prior,new Set())
    assert(cup.complete&&cup.champion)
    assert.equal(cup.fixtures.length,1)
    assert.equal(cup.fixtures[0].home,ids[0]);assert.equal(cup.fixtures[0].away,host==='ITA'?ids[2]:ids[1])
    assert.equal(!!cup.fixtures[0].directKicks,expected)
    assert(!cup.fixtures[0].publishedDate&&!cup.fixtures[0].publishedPairing)
    console.log('PASS',host,'projected supercup double fallback and tie law')
  }
  // Elapsed editions are intentionally unavailable when no sourced history exists.
  const elapsed=await open('2026-07-01',['FIN.LeagueCup','FIN.1'])
  assert(ed(elapsed,'FIN.LeagueCup').deferred)
  assert.equal(ed(elapsed,'FIN.LeagueCup').fixtures.length,0)
  const italian=await open('2026-07-01',['ITA.Supercup','ITA.1','ITA.Cup'])
  assert(ed(italian,'ITA.Supercup').deferred)
  assert.equal(ed(italian,'ITA.Supercup').fixtures.length,0)
  assert.deepEqual(supercupField(['a','b'],'a','runner-up'),['a','b'])
  assert.deepEqual(supercupField(['a','b'],'a','cup-finalist','c'),['a','c'])
  assert.deepEqual(supercupField(['a','b'],'a','defer'),[])
  assert.deepEqual(supercupField(['a','b'],'c','runner-up'),['a','c'])
  console.log('PASS cutoff and double-winner cases')
  const norway=await open('2026-01-01',['NOR.1','NOR.2','NOR.3.1','NOR.3.2','NOR.Cup'],{registryPolicy:'registry-v1'})
  const nor=ed(norway,'NOR.Cup','2025-26')
  assert(nor)
  assert.equal(nor.fixtures.filter(f=>f.stage==='R16').length,8)
  const [,done]=finish(norway,'NOR.Cup','2025-26')
  assert.equal(done.fixtures.length,15)
  console.log('PASS Norway native cup / R5 handoff')
  const legacy=await open('2026-01-01',['NIR.1'])
  assert(!legacy.options.registryPolicy)
  clubEngine.validate(JSON.parse(JSON.stringify(legacy)),legacy.start,legacy.settings)
  console.log('PASS existing save policy')
  if(process.argv.includes('--r5')){
    // Run on the disposable R3 + R5 integration tree only.
    const review={qualificationPolicy:'annex-v3',uefaPolicy:'linked-v1',registryPolicy:'registry-v1'}
    const coupled=await open('2026-01-01',['NIR.1','NIR.2','NIR.LeagueCup','NOR.1','NOR.2','NOR.3.1','NOR.3.2','NOR.Cup'],review)
    assert.equal(coupled.editions.filter(e=>e.competition==='NIR.LeagueCup'&&e.season==='2025-26').length,1)
    assert.equal(coupled.editions.filter(e=>e.competition==='NOR.Cup'&&e.season==='2025-26').length,1)
    const [n,ni]=finish(coupled,'NIR.LeagueCup','2025-26')
    assert(ni.champion)
    const norNext=apply(n,{type:'simulateCompetition',competition:'NOR.Cup',season:'2025-26'})
    const nc=ed(norNext,'NOR.Cup','2025-26')
    assert(nc.complete&&nc.champion&&nc.qualificationCup)
    assert.equal(nc.fixtures.filter(f=>f.stage==='final')[0].winner,nc.champion)
    assert.equal(ed(norNext,'NIR.LeagueCup','2025-26').champion,ni.champion)
    assert(norNext.version.includes('annex-v3')&&norNext.version.endsWith('registry-v1'))
    clubEngine.validate(JSON.parse(JSON.stringify(norNext)),norNext.start,norNext.settings)
    console.log('PASS R5 native NIR/NOR nonduplicate editions and distinct qualification outcome; joint save replay')
  }
} finally {globalThis.fetch=fetchOriginal;await server.close()}
