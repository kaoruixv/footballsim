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
    '2026-01-01':'BIH.Supercup QAT.QatarCup ALB.Supercup AND.Supercup BEL.Supercup CYP.Supercup GIB.PepeReyes ISR.Supercup KOR.Supercup MEX.Supercup POL.Supercup POR.Supercup ROU.Supercup SMR.Supercup'.split(' '),
    '2026-07-01':'ESP.FederacionCup EST.Supercup ISL.LeagueCupA ISL.Supercup LTU.Supercup LVA.Supercup SCO.ChallengeCup'.split(' '),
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
    if(start==='2026-01-01')assert(!codes.includes('EST.SmallCup'))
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
        if(code==='EST.SmallCup'){
          assert.equal(start,'2026-07-01')
          assert.equal(Object.keys(e.clubs).length,16)
          assert(!s.settings['EST.6']&&!s.settings['EST.10'])
          const guests=s.packs.find(p=>p.competition===code).clubs
          for(const guest of Object.values(guests)){
            assert.equal(guest.elo,null)
            assert.equal(guest.association,'EST')
            assert(!s.packs.some(p=>p.tier&&p.clubs[guest.id]))
          }
          assert.deepEqual(Object.keys(guests).sort(),
            ['c59acad171bd7d987bfd','26acca8f94b96c298820','7ad43f365c025675be36','739001888635c1c8993f'].sort())
          const played=e.fixtures.filter(f=>f.source==='historical').sort((a,b)=>a.tie.localeCompare(b.tie))
          assert.deepEqual(played.map(f=>[f.date,f.score.hg,f.score.ag]),[
            ['2026-06-16',2,2],['2026-06-18',4,1],['2026-06-18',0,1],['2026-06-18',4,0],['2026-06-28',1,3]
          ])
          assert.deepEqual(played[0].score.kicks,[5,4])
          assert.equal(played[0].winner,played[0].home)
          const pending=e.fixtures.filter(f=>!f.score).sort((a,b)=>a.tie.localeCompare(b.tie))
          assert.equal(pending.length,2)
          assert.deepEqual(pending.map(f=>[f.home,f.away]),[
            ['26acca8f94b96c298820','c818f8650808a76795f8'],['c59acad171bd7d987bfd','795c25c2b0178f173295']])
          assert(pending.every(f=>f.publishedPairing&&!f.publishedDate&&f.date>=start))
          assert(!e.champion&&!e.complete)
        }
        if(code==='LUX.Supercup'||code==='NIR.CharityShield'){
          const lux=code==='LUX.Supercup'
          const [tie]=e.fixtures
          assert.equal(e.fixtures.length,1)
          assert(tie.publishedDate&&tie.publishedPairing&&tie.directKicks)
          if(lux||start==='2026-01-01'){
            assert.equal(tie.date,lux?'2026-06-28':'2025-07-04')
            assert.equal(tie.source,'historical')
            assert.deepEqual(tie.score,lux?{hg:1,ag:1}:{hg:0,ag:0})
            assert.equal(e.champion,lux?tie.home:tie.away)
            assert.equal(tie.winner,e.champion)
          }else{
            assert.equal(tie.date,'2026-07-03')
            assert(!e.champion&&!tie.score&&!tie.neutral)
            assert.deepEqual([tie.home,tie.away],['26f646b9131a1685fbc4','842b1526b3cf1e9cbd6c'])
          }
        }
        if(code==='BLR.Supercup'||code==='KAZ.Supercup'){
          assert.equal(e.season,'2026')
          assert.equal(e.fixtures.length,1)
          const [tie]=e.fixtures
          assert(tie.neutral&&tie.directKicks&&tie.publishedPairing)
          assert.deepEqual([tie.home,tie.away],code==='BLR.Supercup'?
            ['693c7f4a2efe13d7eadc','6def1fad34c7d101d5b6']:['f0d978648bc630d7c0b4','40e339f2d7fd7e09ea49'])
          if(start==='2026-07-01'){
            assert.equal(tie.source,'historical')
            assert.equal(tie.date,'2026-02-28')
            assert.deepEqual(tie.score,{hg:2,ag:2,kicks:[4,5]})
            assert.equal(e.champion,tie.away)
          }else assert(!tie.publishedDate&&!tie.score&&!e.complete)
        }
        if(code==='KOS.Supercup'||code==='BIH.Supercup'){
          const bih=code==='BIH.Supercup'
          const past=s.editions.find(l=>l.competition===code&&l.season==='2025-26')
          const match=past.fixtures[0]
          if(start==='2026-07-01'){
            assert.equal(match.source,'historical')
            assert.equal(match.date,bih?'2026-03-18':'2026-01-25')
            assert.deepEqual(match.score,bih?{hg:0,ag:0,kicks:[4,1]}:{hg:2,ag:1})
            assert.equal(past.champion,match.home)
            const projected=s.editions.find(l=>l.competition===code&&l.season==='2026-27')
            assert(projected&&!projected.deferred&&projected.fixtures.length===1)
            const [next]=projected.fixtures
            assert(next.date>=start&&!next.publishedDate&&next.publishedPairing)
            assert.equal(next.neutral,!bih)
            assert.equal(next.directKicks,bih)
            assert.deepEqual(Object.keys(past.clubs).sort(),bih?['0e22e74bf8c66bdf4781', '28229599659b6ad2e7c4'].sort():['276907df3b764d35853f', '905d3f27cc2ddfca0b77'].sort())
            assert.deepEqual([next.home,next.away],bih?['94ea74269f3d5b8474fb', '0e22e74bf8c66bdf4781']:['276907df3b764d35853f', '71426a54db5073beb655'])
          }else if(bih){
            assert.equal(Object.keys(past.clubs).length,2)
            assert(!past.fixtures.length&&!past.champion&&past.deferred)
          }else{
            assert.equal(match.date,'2026-01-25')
            assert(match.publishedDate&&match.publishedPairing&&match.neutral&&!match.score)
          }
        }
        if(code==='ESP.FederacionCup'&&start==='2026-07-01'){
          assert(e.deferred&&!e.champion&&!e.fixtures.length&&!e.movements.length)
          assert(s.editions.find(x=>x.competition==='ESP.Cup'&&x.season===season).deferred)
        }
        if(e.deferred){
          clubEngine.validate(JSON.parse(JSON.stringify(s)),start,s.settings)
          assert(!e.champion&&!e.fixtures.length&&e.warnings.length,code)
          continue
        }
        const done=e.complete?e:finish(s,code,season)
        assert(done.champion&&done.complete&&done.clubs[done.champion],code)
        assert(!done.fixtures.some(f=>f.home===f.away||!f.score||f.date<start&&f.source!=='historical'),code)
        assert(!done.fixtures.some(f=>f.publishedDate&&f.date!==f.originalDate&&f.originalDate),code)
        // Calendar order follows individual club availability. Bracket positions
        // follow the match number regardless of rescheduling or same-day order.
        const byStage=stage=>done.fixtures.filter(f=>f.stage===stage)
          .sort((a,b)=>a.tie.localeCompare(b.tie,'en',{numeric:true})||a.leg-b.leg)
        if(code==='EST.SmallCup'){
          assert.equal(done.fixtures.length,14)
          assert(done.fixtures.filter(f=>f.stage==='R16').every(f=>f.publishedPairing))
          assert(done.fixtures.filter(f=>f.stage!=='R16').every(f=>!f.publishedPairing&&!f.publishedDate))
          assert(done.fixtures.every(f=>f.directKicks&&f.deciding&&f.leg===1&&!f.score.regulation&&!!f.neutral===(f.stage==='final')))
          assert(!done.fixtures.some(f=>[f.home,f.away].includes('739001888635c1c8993f')))
          const progression=(stage)=>byStage(stage).map(f=>f.winner)
          const entrants=stage=>byStage(stage).flatMap(f=>[f.home,f.away]).sort()
          assert.deepEqual(entrants('QF'),[...progression('R16'),'7ad43f365c025675be36'].sort())
          assert.deepEqual(entrants('SF'),progression('QF').sort())
          assert.deepEqual(entrants('final'),progression('SF').sort())
          assert.equal(done.champion,progression('final')[0])
          assert(!done.movements.length)
        }
        if(code==='MLT.NationalCup'||code==='HUN.AmateurCup'){
          const malta=code.startsWith('MLT.')
          assert.equal(done.season,'2025-26')
          assert.equal(done.fixtures.length,malta?12:1)
          assert.equal(Object.keys(done.clubs).length,malta?16:2)
          const last=done.fixtures.filter(f=>f.stage==='SF'||f.stage==='final')
          assert(last.every(f=>f.neutral&&!f.directKicks))
          if(malta){
            assert.equal(byStage('R16').length,8)
            assert.equal(byStage('QF').length,1)
            assert.equal(done.fixtures.filter(f=>f.date<'2026-01-01'&&f.source==='historical').length,9)
            assert.deepEqual(byStage('R16')[4].score,{hg:4,ag:4,regulation:[3,3],kicks:[4,5]})
            assert.equal(byStage('QF')[0].winner,byStage('R16')[4].winner)
          }
          const final=byStage('final')[0]
          if(start==='2026-01-01'){
            assert(last.every(f=>f.source==='simulated'&&!f.publishedDate))
            assert.equal(!!final.publishedPairing,!malta)
            assert.equal(Boolean(s.settings['MLT.3']),malta)
            assert(!s.settings['HUN.4'])
          }else{
            assert(done.fixtures.every(f=>f.source==='historical'&&f.publishedDate))
            assert.deepEqual([final.date,final.score.hg,final.score.ag],['2026-05-09',malta?4:2,0])
            assert.equal(done.champion,final.home)
            if(malta){
              assert.deepEqual(byStage('SF').map(f=>[f.date,f.score.hg,f.score.ag]),
                [['2026-04-14',1,0],['2026-04-15',1,4]])
              assert.deepEqual(byStage('SF')[0].score.regulation,[0,0])
              assert(!s.settings['MLT.3'])
            }
            const following=s.editions.find(l=>l.competition===code&&l.season==='2026-27')
            assert(following?.deferred&&!following.fixtures.length&&!following.champion)
          }
          assert(!done.movements.some(m=>m.kind==='qualification'))
          const national=code.slice(0,3)+'.Cup'
          const snapshot=await open(Object.keys(s.settings).filter(id=>id!==code))
          const nationalField=state=>state.editions.filter(item=>item.competition===national).map(item=>
            [item.season,Object.keys(item.clubs).sort(),item.fixtures.filter(f=>f.source==='historical').map(f=>[f.id,f.home,f.away,f.score])])
          assert(nationalField(s).length)
          assert.deepEqual(nationalField(s),nationalField(snapshot),national+' retained opening field')
        }
        if(code==='MAS.Supercup'){
          assert.equal(done.fixtures.length,1)
          const [match]=done.fixtures
          assert.deepEqual([match.date,match.source,match.score.hg,match.score.ag],['2025-08-08','historical',3,0])
          assert.equal(done.champion,match.home)
          assert.equal(s.editions.flatMap(l=>l.fixtures).filter(f=>f.date===match.date&&f.home===match.home&&f.away===match.away).length,1)
          assert(!done.movements.some(m=>m.kind==='qualification'))
        }
        if(code==='ESP.FederacionCup'){
          assert.equal(start,'2026-01-01')
          assert.equal(Object.keys(done.clubs).length,32)
          assert.deepEqual(['R32','R16','QF','SF','final'].map(k=>byStage(k).length),[16,8,4,2,1])
          assert(done.fixtures.every(f=>f.source==='historical'&&f.date<start&&f.publishedDate&&f.publishedPairing))
          assert.equal(done.fixtures.filter(f=>f.score.regulation).length,12)
          assert.equal(done.fixtures.filter(f=>f.score.kicks).length,6)
          assert.equal(done.clubs[done.champion].name,'Ourense CF')
          const slots=byStage('QF').map(f=>f.winner).sort()
          assert.equal(new Set(slots).size,4)
          assert.deepEqual(done.movements.map(m=>m.club).sort(),slots)
          assert(done.movements.every(m=>m.kind==='qualification'&&m.target==='ESP.Cup'))
          const national=s.editions.find(l=>l.competition==='ESP.Cup'&&l.season===done.season)
          assert(national&&slots.every(id=>national.clubs[id]))
          assert.deepEqual(Object.keys(national.clubs).filter(id=>done.clubs[id]).sort(),slots)
          assert(!s.settings['ESP.5.1']&&!s.settings['ESP.6'])
        }
        if(code==='QAT.QatarCup'){
          assert.equal(done.fixtures.length,3)
          assert.equal(Object.keys(done.clubs).length,4)
          assert(done.fixtures.every(f=>f.date>=start&&f.neutral&&!f.publishedDate&&!f.directKicks))
          const names=byStage('SF').flatMap(f=>[done.clubs[f.home].name,done.clubs[f.away].name])
          assert.deepEqual(names,['Al Sadd SC','Al Gharafa SC','Al Shamal SC','Al-Rayyan'])
          assert(!s.settings['QAT.Cup'])
        }
        if(code==='HKG.LeagueCup'){
          assert.deepEqual(['R1','QF','SF','final'].map(k=>byStage(k).length),[2,4,2,1])
          const past=done.fixtures.filter(f=>f.source==='historical')
          assert.equal(past.length,6)
          assert.deepEqual(past.map(f=>[f.score.hg,f.score.ag]),[[3,1],[1,4],[3,0],[2,1],[0,3],[1,2]])
          assert.deepEqual(past[5].score.regulation,[1,1])
          assert.deepEqual(byStage('SF').map(f=>[done.clubs[f.home].name,done.clubs[f.away].name]),
            [['Lee Man','Tai Po FC'],['Kitchee','Kowloon City']])
          assert(byStage('SF').every(f=>f.publishedPairing&&!f.publishedDate))
          assert.equal(Object.keys(done.clubs).length,10)
        }
        if(code==='CYP.LowerCup'){
          assert.deepEqual(['R1','R16','QF','SF','final'].map(stage=>byStage(stage).length),[9,8,4,4,1])
          assert.equal(Object.keys(done.clubs).length,25)
          const past=byStage('R1')
          assert(past.every(f=>f.source==='historical'&&f.date<'2026-01-01'))
          assert.deepEqual(past.map(f=>[f.score.hg,f.score.ag]),[[0,1],[2,3],[0,2],[1,2],[1,3],[3,0],[4,0],[2,4],[3,1]])
          assert.deepEqual(past[2].score.regulation,[0,0])
          const round=byStage('R16')
          assert.deepEqual([round[0].home,round[0].away],[past[3].winner,past[8].winner])
          assert.deepEqual([round[4].home,round[4].away],[past[7].winner,past[2].winner])
          const q=byStage('QF')
          assert.deepEqual(q.flatMap(f=>[f.home,f.away]),[6,5,0,2,4,1,3,7].map(i=>round[i].winner))
          assert([...round,...q].every(f=>f.publishedPairing&&!f.publishedDate))
          for(const first of byStage('SF').filter(f=>f.leg===1)){
            const back=byStage('SF').find(f=>f.firstLeg===first.id)
            assert(back&&back.home===first.away&&back.away===first.home&&back.date>first.date)
          }
          assert.equal(byStage('SF').filter(f=>f.leg===2).length,2)
          assert.equal(byStage('final')[0].neutral,true)
          assert(!done.movements.some(m=>m.kind==='qualification'))
        }
        if(code==='VIE.Cup'){
          assert.equal(done.fixtures.length,8)
          assert.equal(Object.keys(done.clubs).length,9)
          const [late]=done.fixtures
          assert.equal(late.date,'2026-01-28')
          assert(late.publishedPairing&&late.publishedDate)
          assert(done.fixtures.every(f=>f.directKicks&&f.leg===1&&f.source==='simulated'))
          const q=byStage('QF')
          assert.equal(q.length,4)
          assert(q.every(f=>f.publishedPairing&&!f.publishedDate))
          assert.equal(q[3].away,late.winner)
          const sf=byStage('SF')
          assert.deepEqual(sf.flatMap(f=>[f.home,f.away]),q.map(f=>f.winner))
          assert(!done.movements.some(m=>m.kind==='qualification'), 'AFF nomination cannot allocate an AFC slot')
        }
        if(code==='VIE.Supercup'){
          const [game]=done.fixtures
          assert.equal(done.fixtures.length,1)
          if(start==='2026-01-01'){
            assert.equal(game.source,'historical')
            assert.equal(game.date,'2025-08-09')
            assert.deepEqual([game.score.hg,game.score.ag],[2,3])
            assert.equal(done.champion,game.away)
          }else{
            assert.equal(game.source,'simulated')
            assert(!game.publishedDate&&game.date>=start)
            assert(game.directKicks)
            assert.deepEqual([done.clubs[game.home].name,done.clubs[game.away].name],['Cong An Ha Noi FC','Cong An Ho Chi Minh City'])
          }
        }
        if(code==='FIJ.Supercup'){
          const [first,second]=done.fixtures
          assert.equal(done.fixtures.length,2)
          assert.equal(second.firstLeg,first.id)
          assert.equal(done.champion,first.home)
          assert.equal(second.away,first.home)
          assert.equal(second.winner,done.champion)
          assert.deepEqual(done.fixtures.map(f=>[f.date,f.score.hg,f.score.ag,f.source]),[
            ['2026-02-08',1,0,'historical'],['2026-02-14',0,0,'historical']])
        }
        if(code==='VEN.SuperCup'){
          assert.equal(done.fixtures.length,0)
          assert.equal(done.clubs[done.champion].name,'Universidad Central')
          assert.deepEqual(Object.keys(done.clubs),[done.champion])
          assert.equal(done.movements.length,0)
        }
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
    const additions=start==='2026-01-01'?['CYP.LowerCup','VIE.Cup','VIE.Supercup']:['VIE.Supercup','FIJ.Supercup','VEN.SuperCup']
    if(start==='2026-07-01')additions.push('LUX.Supercup','EST.SmallCup')
    additions.push('NIR.CharityShield','BLR.Supercup','KAZ.Supercup','BIH.Supercup','KOS.Supercup','ESP.FederacionCup','MLT.NationalCup','HUN.AmateurCup','QAT.QatarCup')
    if(start==='2026-01-01')additions.push('HKG.LeagueCup','MAS.Supercup')
    const rolled=await resume(additions)
    for(const code of additions){
      const editions=rolled.editions.filter(e=>e.competition===code)
      assert(editions.length>1,code+' missing rollover')
      if(code==='EST.SmallCup')assert(editions.slice(1).every(e=>e.deferred&&!e.fixtures.length))
      for(const cup of editions.slice(1)){
        assert(!cup.fixtures.some(f=>f.source==='historical'),code+' archive leakage')
        if(cup.deferred)assert(!cup.champion&&!cup.fixtures.length&&cup.warnings.length)
      }
    }
    for(const host of ['BLR','KAZ']){
      const champion=(id,label)=>rolled.editions.find(e=>e.competition===host+id&&e.season===label)?.champion
      for(const cup of rolled.editions.filter(e=>e.competition===host+'.Supercup'&&e.season>'2026')){
        const before=Number(cup.season)-1
        const league=champion('.1',String(before))
        const holder=champion('.Cup',host==='BLR'?(before-1)+'-'+String(before).slice(-2):String(before))
        if(!league||!holder||league===holder)assert(cup.deferred)
        else assert.deepEqual([cup.fixtures[0].home,cup.fixtures[0].away],[league,holder])
      }
    }
    const topFour=rolled.editions.find(e=>e.competition==='QAT.QatarCup'&&e.season==='2026-27')
    assert(topFour.complete&&topFour.fixtures.length===3)
    if(start==='2026-01-01'){
      const league=rolled.editions.find(e=>e.competition==='QAT.1'&&e.season===topFour.season)
      const ranked=league.table.slice(0,4).map(r=>r.club)
      const order=topFour.fixtures.filter(f=>f.stage==='SF').sort((a,b)=>a.tie.localeCompare(b.tie))
      assert.deepEqual(order.flatMap(f=>[f.home,f.away]),[ranked[0],ranked[3],ranked[1],ranked[2]])
      assert(rolled.editions.filter(e=>e.competition==='MAS.Supercup'&&e.season>='2026-27').every(e=>e.deferred&&!e.champion&&!e.fixtures.length))
      const next=rolled.editions.find(e=>e.competition==='HKG.LeagueCup'&&e.season==='2026-27')
      assert(next.complete&&next.fixtures.length===9&&!next.fixtures.some(f=>f.source==='historical'))
    }
    for(const cup of rolled.editions.filter(e=>e.competition==='VIE.Supercup'&&e.season>='2026-27'&&start==='2026-01-01')){
      const edition=code=>rolled.editions.find(l=>l.competition===code&&Number(l.season.slice(0,4))+1===Number(cup.season.slice(0,4)))
      const domestic=edition('VIE.Cup'),league=edition('VIE.1')
      if(!domestic?.champion||!league?.champion||domestic.champion===league.champion)assert(cup.deferred)
      else assert.deepEqual([cup.fixtures[0].home,cup.fixtures[0].away],[league.champion,domestic.champion])
    }
    console.log('REPLAY',start,additions.join(' '),'through July 2028')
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
