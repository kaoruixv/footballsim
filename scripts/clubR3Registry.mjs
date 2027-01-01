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
  for(const [start,baselineCount,expandedCount] of [['2026-01-01',318,623],['2026-07-01',262,550]]){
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
    for(const code of [...registryCodes,...extra.map(e=>e.competition),'UAE.LeagueCup','KSA.1','KSA.2','BRA.1','BRA.2','BRA.3','EGY.1','EGY.2','KOR.1','KOR.2','TUN.1','UKR.3.a','UKR.3.b','TUR.3.red','TUR.3.white']){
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
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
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
  // Structural only. No regional nominations are inferred for the real July draw.
  {
    const {reyField}=await server.ssrLoadModule('/src/engine/club/spanishFederation160.ts')
    const {rights}=JSON.parse(await readFile(new URL('../src/engine/club/spanishFederation160.json',import.meta.url)))
    const host='ESP',code='ESP.FederacionCup',start='2026-07-01',label='2026-27'
    const ids=[...rights,...Array.from({length:21},(_,i)=>(i+91).toString(16).padStart(20,'0'))]
    const cs=ids.map((id,i)=>({id,name:'QA Spanish entrant '+i,association:host,elo:null,estimate:1450}))
    const groups=Array.from({length:4},(_,i)=>ids.slice(i*8,(i+1)*8))
    const p={competition:code,season:label,title:host+' cup',start,releaseReady:false,status:'generated',source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}
    const pack=(packet)=>new Calendar({start,date:'2027-06-30',seed:61,packs:[p],options:{domesticVersion:7,registryPolicy:'registry-v2',reserve:cs,regulations:{[code+'/'+label]:{registryField:packet}}},settings:{[code]:'background'},played:[],edits:{}})
    const packet={source:'QA simulated regional notifications',knownBy:start,groups}
    const play=packet=>registryCup(pack(packet),p,2026,new Map(),new Map(),new Set())
    const cup=play(packet)
    assert(cup.complete&&cup.champion,JSON.stringify(cup.warnings))
    assert.equal(cup.fixtures.length,31)
    for(const f of cup.fixtures.filter(f=>['R32','R16','QF'].includes(f.stage)))
      assert(groups.some(g=>g.includes(f.home)&&g.includes(f.away)))
    const four=cup.fixtures.filter(f=>f.stage==='QF').map(f=>f.winner)
    const routes=reyField(cup,ids)
    assert.deepEqual(routes.slice().sort(),[...four,ids[32]].sort())
    assert.equal(reyField({...cup,movements:cup.movements.slice(1)},ids),undefined)
    assert.deepEqual(reyField(undefined,ids),ids)
    for(const invalid of [{...packet,knownBy:'2026-07-02'},{...packet,groups:groups.slice(1)},
      {...packet,groups:groups.map(g=>g.map(id=>id===ids[0]?ids[32]:id))},
      {...packet,groups:groups.map(g=>g.map(id=>id===ids[0]?ids[1]:id))}]){
      const held=play(invalid)
      assert(held.deferred&&!held.fixtures.length&&!held.champion&&!held.movements.length)
    }
  }
  {
    const code='EST.SmallCup',start='2026-07-01'
    const clubs=Array.from({length:16},(_,i)=>({id:(i+21).toString(16).padStart(20,'0'),name:'QA Estonia '+i,association:'EST',elo:null,estimate:808}))
    const ids=clubs.map(c=>c.id)
    const p={competition:code,season:'2026',title:code,start,releaseReady:false,status:'generated',source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}
    const play=(field,knownBy=start,leagues=new Map())=>{
      const packet={source:'QA only EJL entries',knownBy,groups:[field]}
      const cal=new Calendar({start,date:'2027-12-01',seed:61,packs:[p],options:{...options,registryPolicy:'registry-v2',reserve:clubs,
        regulations:{[code+'/2027']:{registryField:packet}}},settings:{[code]:'background'},played:[],edits:{}})
      return registryCup(cal,p,2027,leagues,new Map(),new Set())
    }
    const team={clubs:{[ids[0]]:clubs[0]}}
    const done=play(ids,start,new Map([['EST.4',team]]))
    assert(done.complete&&done.champion&&done.fixtures.length===15)
    assert(done.fixtures.every(f=>f.date.startsWith('2027-')&&f.directKicks&&!f.publishedPairing))
    for(const bad of [play(ids.slice(1)),play(ids.slice(1).concat(ids[1])),play(ids,'2026-07-02'),play(ids,start,new Map([['EST.3',team]]))]){
      assert(bad.deferred&&!bad.fixtures.length&&!bad.champion)
    }
  }
  {
    const code='NIR.IntermediateCup',start='2026-07-01',season='2026-27'
    const clubs=Array.from({length:32},(_,i)=>({id:(i+79).toString(16).padStart(20,'0'),name:'QA squad '+i,association:'NIR',elo:null,estimate:1019}))
    const groups=Array.from({length:16},(_,i)=>clubs.slice(i*2,i*2+2).map(c=>c.id))
    const p={competition:code,season,title:code,start,releaseReady:false,status:'generated',source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}
    const play=(draw,knownBy=start,tier='NIR.3')=>{
      const packet={source:'QA only approved Intermediate ties',knownBy,groups:draw}
      const cal=new Calendar({start,date:'2027-06-30',seed:61,packs:[p],options:{...options,registryPolicy:'registry-v2',reserve:clubs,
        regulations:{[code+'/'+season]:{registryField:packet}}},settings:{[code]:'background'},played:[],edits:{}})
      return registryCup(cal,p,2026,new Map([[tier,{clubs:{[clubs[0].id]:clubs[0]}}]]),new Map(),new Set())
    }
    const games=play(groups)
    assert(games.complete&&games.champion&&games.fixtures.length===31)
    assert.deepEqual(games.fixtures.filter(f=>f.stage==='R32').map(f=>[f.home,f.away]),groups)
    for(const invalid of [play(groups.slice(1)),play(groups.slice(1).concat([groups[2]])),play(groups,'2026-07-02'),
      play(groups,start,'NIR.2'),play([groups.flat()])]){
      assert(invalid.deferred&&!invalid.fixtures.length&&!invalid.champion)
    }
  }
  for(const [code,required] of [['HUN.AmateurCup',2],['MLT.NationalCup',4]]){
    const host=code.slice(0,3),start='2026-07-01',label='2026-27'
    const cs=Array.from({length:required},(_,i)=>({id:(i+1).toString(16).padStart(20,'0'),name:'QA entrant '+i,association:host,elo:null,estimate:1110}))
    const p={competition:code,season:label,title:host+' cup',start,releaseReady:false,status:'generated',source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}
    const pack=(packet)=>new Calendar({start,date:'2027-06-30',seed:61,packs:[p],options:{domesticVersion:7,registryPolicy:'registry-v2',reserve:cs,regulations:{[code+'/'+label]:{registryField:packet}}},settings:{[code]:'background'},played:[],edits:{}})
    const ids=cs.map(c=>c.id)
    const play=(list,knownBy=start,current=new Map())=>registryCup(pack({source:'QA admissions',knownBy,groups:[list]}),p,2026,current,new Map(),new Set())
    assert.equal(play(ids).fixtures.length,required-1)
    const top=new Map([[host+'.1',{season:label,clubs:{[ids[0]]:cs[0]}}]])
    assert(play(ids,start,top).deferred,code+' top-flight nomination rejected')
    assert(play(ids,start,new Map([[host+'.2',{season:label,clubs:{[ids[1]]:cs[1]}}]])).deferred)
    for(const blocked of [play(ids,'2026-07-02'),play(ids.slice(1)),play(ids.map(()=>ids[0]))]){
      assert(blocked.deferred&&!blocked.champion&&!blocked.fixtures.length)
    }
  }
  // These synthetic declarations exercise membership changes without
  // treating a later acceptance list as historical evidence.
  for(const [code,divisions,max] of [['CYP.LowerCup',['CYP.3','CYP.4'],32],['VIE.Cup',['VIE.1','VIE.2'],16]]){
    const association=code.slice(0,3)
    const entrants=Array.from({length:max+1},(_,i)=>({id:(i+1).toString(16).padStart(20,'0'),name:'QA entrant '+i,association,elo:null,estimate:1450}))
    const active=entrants.slice(0,max)
    const start='2026-01-01',label='2026-27'
    const p={competition:code,season:label,title:code,start,releaseReady:false,status:'generated',tier:null,source:'simulation',rules:{},clubs:{},results:[],estimates:{},details:[]}
    const current=new Map(divisions.map((id,i)=>[id,{season:label,clubs:Object.fromEntries(active.filter((_,k)=>k%2===i).map(c=>[c.id,c]))}]))
    const groups=ids=>association==='CYP'?[ids]:Array.from({length:8},(_,i)=>ids.slice(i*2,i*2+2))
    const play=(ids,knownBy=start)=>{
      const field={source:'QA declared admissions',knownBy,groups:groups(ids)}
      const cal=new Calendar({start,date:'2027-06-30',seed:61,packs:[p],options:{domesticVersion:7,registryPolicy:'registry-v2',reserve:entrants,
        regulations:{[code+'/'+label]:{registryField:field}}},settings:{[code]:'background'},played:[],edits:{}})
      return registryCup(cal,p,2026,current,new Map(),new Set())
    }
    const ids=active.map(c=>c.id)
    const projected=play(ids)
    assert(projected.complete&&projected.champion,code+JSON.stringify(projected.warnings))
    assert.equal(projected.fixtures.length,max-1+(association==='CYP'?2:0))
    assert(projected.fixtures.every(f=>!f.publishedDate&&!f.publishedPairing&&f.source==='simulated'))
    for(const bad of [play(ids,'2026-01-02'),play(ids,'2025-02-29'),play(ids.slice(1,15)),play([ids[1],...ids.slice(1)]),play([...ids.slice(1),entrants[max].id])])
      assert(bad.deferred&&!bad.fixtures.length&&!bad.champion,code+' invalid declaration')
    if(association==='CYP'){
      assert.equal(play(ids.slice(0,25)).fixtures.length,26)
      assert.equal(play(ids.slice(0,16)).fixtures.length,17)
    }
    console.log('PASS',code,'live membership and dated projected admissions')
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
  const july='2026-07-01'
  const states=generatedEntries(july,true).map(x=>x.competition).filter(c=>c.startsWith('GER.StateCups.'))
  assert.equal(states.length,21)
  const germanPacks=resolveSelection({'GER.Cup':'background'},july)
  const german=await open(july,[...Object.keys(germanPacks),...states])
  const draw=ed(german,'GER.Cup')
  assert.equal(draw.fixtures.length,32,JSON.stringify(draw.warnings))
  assert.equal(new Set(draw.fixtures.flatMap(t=>[t.home,t.away])).size,64)
  assert(draw.fixtures.every(t=>t.publishedPairing&&t.publishedDate&&t.home!==t.away&&!t.score))
  assert.deepEqual(draw.fixtures.map(t=>t.date).sort(),[...Array(4).fill('2026-08-21'),...Array(11).fill('2026-08-22'),
    ...Array(11).fill('2026-08-23'),...Array(4).fill('2026-08-24'),'2026-09-01','2026-09-02'])
  for(const code of states){
    const title=ed(german,code,'2025-26')
    assert(title.complete&&title.champion&&draw.fixtures.some(t=>t.home===title.champion),code+' state route')
    if(code==='GER.StateCups.NR'){
      const second=title.fixtures[0].away
      assert.notEqual(title.champion,second)
      assert(draw.fixtures.some(t=>t.home===second),'Niederrhein runner-up replaces top-four Duisburg')
    }
  }
  const [,won]=finish(german,'GER.Cup','2026-27')
  assert.equal(won.fixtures.length,63)
  assert(won.fixtures.at(-1).date>='2027-05-29'&&!won.fixtures.at(-1).publishedDate)
  assert(won.fixtures.at(-1).neutral)
  const domestic=await open(july,Object.keys(germanPacks))
  assert.deepEqual(fixtures(ed(domestic,'GER.Cup')),fixtures(draw))
  const legacyGermany=structuredClone(domestic.packs)
  delete legacyGermany.find(p=>p.competition==='GER.Cup').rules.dfbJuneDraw
  const previousGermany=create(legacyGermany,61,domestic.settings,domestic.options)
  assert.deepEqual(previousGermany.editions.find(e=>e.competition==='GER.Cup')?.fixtures.filter(f=>f.publishedPairing)??[],[])
  console.log('PASS 21 independent association winners, 64 unique national entrants, dated draw, standalone and prior pack')
  const italian=await open('2026-07-01',['ITA.Supercup','ITA.1','ITA.Cup'])
  const single=ed(italian,'ITA.Supercup')
  assert.equal(single.fixtures.length,1)
  const [decider]=single.fixtures
  assert.deepEqual([decider.home,decider.away],['bfbd1dde8e9b89dbe4e9','83ec789fa7d1fea23a3b'])
  assert(decider.publishedPairing&&!decider.publishedDate&&decider.neutral&&!decider.directKicks&&!decider.score)
  const oldItaly=structuredClone(italian.packs)
  delete oldItaly.find(p=>p.competition==='ITA.Supercup').rules.singleFinal2026
  const saved=create(oldItaly,italian.seed,italian.settings,italian.options)
  assert(ed(saved,'ITA.Supercup').deferred)
  assert.equal(ed(saved,'ITA.Supercup').fixtures.length,0)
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
