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
    '2026-01-01':'FIN.RegionsCup FIN.RootsCup BIH.Supercup QAT.QatarCup ALB.Supercup AND.Supercup BEL.Supercup CYP.Supercup GIB.PepeReyes ISR.Supercup KOR.Supercup MEX.Supercup POL.Supercup POR.Supercup ROU.Supercup SMR.Supercup'.split(' '),
    '2026-07-01':'NIR.JuniorCup ENG.FAVase NIR.IntermediateCup ESP.FederacionCup EST.Supercup ISL.LeagueCupA ISL.Supercup LTU.Supercup LVA.Supercup SCO.ChallengeCup'.split(' '),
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
    const {settledCup,rollingOrder,regionalPlan}=await server.ssrLoadModule('/src/engine/club/global/regional.ts')
    const {brazilAccess}=await server.ssrLoadModule('/src/engine/club/global/south.ts')
    for(const {competition:code,season} of registryEntries(start).filter(p=>newDomesticCup(p.competition))){
      try{
        const s=await open([code])
        assert.equal(s.options.registryPolicy,'registry-v2')
        assert(!Object.keys(s.settings).some(key=>key.startsWith('ENG.10')))
        assert(codes.includes('ENG.FAVase'))
        assert(codes.includes(code))
        const listed=s.editions.filter(e=>e.competition===code)
        if(code==='SCO.ChallengeCup'&&start==='2026-07-01'){
          // Synthetic registration exercises the admission path. It must not
          // become the default field and a July 16 decision is too late.
          const guests=[
            'bac98346179b2c488f19',
            '801d5ab57e53753330ff',
            'e4b3aefa2a432330ccf7',
            'd92c8732aaf076152cc8',
            'cdcf902418d7d2e209b1',
            '3468ac637587d202aafd',
            '3d35f29efbf6ac315c5d',
            '415c4f70fdb3efe26ad8',
            '38ffdf6319dce6441a0e',
            '0dd1935dc17fe9661486',
          ]
          const colts=[
            'a19352550e9ab43fe2b9',
            '89d0081b57c1434adb00',
            'fd2b5d0b1eac7335571f',
            '159c7a46951288c41c77',
            '1f6a6f4746151d65ce68',
            'a22085f9df26dfad8199',
            '8d4ab90f096075efbd7b',
            'd4d687663d1e175a6c86',
            '877e2602e24f19590b1f',
            'c93a0ba909a18e360d3f',
          ]
          assert(!s.options.reserve?.some(c=>colts.includes(c.id)))
          const packet=(knownBy,guestsIn=guests)=>create(s.packs,61,s.settings,{...options,
            regulations:{[code+'/'+season]:{registryField:{source:'QA only',knownBy,groups:[guestsIn,colts]}}}})
          const accepted=packet('2026-06-30')
          const league=accepted.editions.find(l=>l.competition===code&&l.season===season)
          assert.equal(Object.keys(league.clubs).length,50)
          assert.equal(new Set(colts.map(id=>accepted.options.reserveParents[id])).size,10)
          assert(league.fixtures.length===120)
          for(const rejected of [packet('2026-07-16'),packet('2026-02-29'),packet('2026-06-30',guests.slice(1)),
            packet('2026-06-30',[guests[1],...guests.slice(1)])]){
            assert(rejected.editions.find(l=>l.competition===code&&l.season===season).deferred)
            assert(!rejected.options.reserve?.some(c=>colts.includes(c.id)))
            for(const id of colts)assert.equal(rejected.options.reserveParents?.[id],s.options.reserveParents?.[id])
          }
          clubEngine.validate(JSON.parse(JSON.stringify(accepted)),start,accepted.settings)
        }
        if(code.startsWith('GER.StateCups.')){
          const previous=listed.find(l=>l.season==='2025-26')
          if(start==='2026-01-01'){
            assert(['GER.StateCups.BER','GER.StateCups.NDS','GER.StateCups.BAD'].includes(code))
            const fixed=code==='GER.StateCups.NDS'
            assert.equal(Object.keys(previous.clubs).length,4)
            assert.equal(new Set(previous.fixtures.flatMap(f=>[f.home,f.away])).size,4)
            assert(previous.fixtures.every(f=>f.deciding&&!f.directKicks&&!f.neutral))
            if(fixed){
              assert(previous.fixtures.every(f=>f.date==='2026-04-06'))
              assert(Object.keys(previous.clubs).every(id=>id.startsWith('r3-GER.5-')))
            }
            if(code==='GER.StateCups.BAD'){
              const [first,second]=previous.fixtures
              const name=id=>previous.clubs[id].name
              assert.deepEqual([name(first.home),name(first.away),name(second.home),name(second.away)],
                ['SV Sandhausen','VfR Mannheim','1. FC Bruchsal','SV Waldhof Mannheim'])
              assert.equal(previous.clubs[second.home].elo,null)
            }
            assert.equal(previous.fixtures.length,2)
            assert(previous.fixtures.every(f=>f.publishedPairing&&!!f.publishedDate===fixed&&!f.score))
            const won=finish(s,code,season)
            assert.equal(won.fixtures.length,3)
            const last=won.fixtures.at(-1)
            assert(last.neutral&&!last.directKicks)
            assert.deepEqual(new Set([last.home,last.away]),new Set(won.fixtures.slice(0,2).map(f=>f.winner)))
          }else{
            assert.equal(listed.length,2)
            assert(previous.complete&&previous.champion&&previous.fixtures.length===1)
            const f=previous.fixtures[0]
            assert(f.source==='historical'&&f.date==='2026-05-23'&&f.winner===previous.champion)
            assert(listed.find(l=>l.season===season).deferred)
          }
          clubEngine.validate(JSON.parse(JSON.stringify(s)),start,s.settings)
          continue
        }
        const e=['NIR.JuniorCup','ENG.FAVase','NIR.IntermediateCup'].includes(code)?listed.find(e=>e.season===season):listed[0]
        assert(e,code)
        assert.equal(Boolean(e.deferred),holds[start].includes(code),code+' opening availability')
        if(code==='FIN.RegionsCup'||code==='FIN.RootsCup'){
          const roots=code==='FIN.RootsCup'
          if(start==='2026-01-01'){
            assert(e.deferred&&!e.fixtures.length&&!Object.keys(e.clubs).length)
          }else{
            assert.equal(Object.keys(e.clubs).length,8)
            const history=e.fixtures.filter(f=>f.source==='historical')
            assert.equal(history.length,roots?3:4)
            assert(history.every(f=>f.date<start&&f.score&&f.directKicks))
            assert.deepEqual(history.find(f=>f.score.kicks).score.kicks,roots?[3,1]:[4,3])
            if(roots){
              const live=e.fixtures.find(f=>!f.score)
              assert(live.date==='2026-07-04'&&live.publishedDate&&live.publishedPairing)
            }
          }
        }
        if(code==='AUS.Cup'){
          assert.equal(start,'2026-07-01')
          assert.equal(Object.keys(e.clubs).length,32)
          assert.equal(e.fixtures.length,16)
          assert(e.fixtures.every(f=>f.publishedDate&&f.publishedPairing&&!f.score&&f.date>start&&f.date<='2026-07-30'))
          assert(Object.values(e.clubs).every(c=>c.association==='AUS'&&!c.placeholder))
        }
        if(code==='NIR.JuniorCup'){
          const archive=listed.find(l=>l.season==='2025-26')
          const cup=s.packs.find(p=>p.competition===code)
          assert.equal(Object.keys(cup.clubs).length,start==='2026-01-01'?31:32)
          assert(Object.values(cup.clubs).every(c=>c.association==='NIR'&&c.elo===null&&!c.placeholder))
          if(start==='2026-01-01'){
            assert.equal(e.fixtures.length,15)
            assert(e.fixtures.every(f=>f.date==='2026-01-03'&&f.publishedPairing&&f.publishedDate&&f.extraMinutes===20&&!f.score))
            const held=apply(s,{type:'advance',through:'2026-05-15'})
            const field=held.editions.find(l=>l.competition===code)
            assert(field.deferred&&!field.champion&&field.fixtures.every(f=>f.score))
            clubEngine.validate(JSON.parse(JSON.stringify(held)),start,held.settings)
          }else{
            assert.equal(archive.fixtures.length,29)
            assert(archive.complete&&archive.fixtures.every(f=>f.source==='historical'))
            assert.equal(archive.clubs[archive.champion].name,'Enniskillen Town United')
            assert.deepEqual(archive.fixtures.at(-1).score,{hg:4,ag:0})
          }
          continue
        }
        if(code==='ENG.FAVase'){
          const cup=s.packs.find(p=>p.competition===code)
          assert(!cup.tier)
          assert(Object.values(cup.clubs).every(c=>c.association==='ENG'&&c.elo===null&&!c.placeholder))
          if(start==='2026-01-01'){
            assert.equal(e.fixtures.length,16)
            assert.equal(Object.keys(e.clubs).length,32)
            assert.equal(Object.keys(cup.clubs).length,32)
            assert(e.fixtures.every(f=>f.date==='2026-01-17'&&!f.score&&f.publishedPairing&&f.publishedDate&&f.directKicks))
          }else{
            const archive=listed.find(l=>l.season==='2025-26')
            assert.equal(Object.keys(cup.clubs).length,2)
            assert.equal(archive.fixtures.length,5)
            assert(archive.complete&&archive.champion&&archive.fixtures.every(f=>f.source==='historical'))
            assert.deepEqual(archive.fixtures.at(-1).score,{hg:0,ag:0,kicks:[4,2]})
            assert.equal(archive.clubs[archive.champion].name,'AFC Stoneham')
          }
        }
        if(code==='NIR.IntermediateCup'){
          const jan=start==='2026-01-01'
          assert.equal(listed.length,jan?1:2)
          const opening=listed.find(c=>c.season==='2025-26')
          const cup=s.packs.find(p=>p.competition===code)
          const ids=Object.keys(opening.clubs)
          assert.equal(ids.length,32)
          assert.equal(new Set(ids).size,32)
          assert.equal(Object.keys(cup.clubs).length,24)
          assert.deepEqual(Object.keys(s.settings).filter(id=>id.startsWith('NIR.')&&/^NIR\.\d/.test(id)).sort(),['NIR.1','NIR.2','NIR.3'])
          assert(!s.editions.some(l=>l.competition.startsWith('ENG.10')))
          assert.equal(Object.values(opening.clubs).filter(c=>c.name==='St James Swifts').length,1)
          assert(!Object.values(cup.clubs).some(c=>c.name==='St James Swifts'))
          assert(Object.values(cup.clubs).every(c=>c.association==='NIR'&&c.elo===null&&
            !s.packs.some(p=>p.tier&&p.clubs[c.id])))
          const exists=name=>Object.values(opening.clubs).find(c=>c.name===name)
          for(const [name,owner] of [['Cliftonville Olympic','Cliftonville FC'],['Coleraine Reserves','Coleraine FC']]){
            const id=exists(name).id
            const parent=s.options.reserveParents[id]
            assert.notEqual(id,parent)
            assert(!opening.clubs[parent])
            assert.equal(s.packs.find(p=>p.competition==='NIR.1').clubs[parent].name,owner)
          }
          assert(exists('St James Swifts')&&exists('Cliftonville Olympic')&&exists('Coleraine Reserves'))
          assert(exists('Lisburn Rangers')&&!exists('Lisburn Distillery FC'))
          const ties=opening.fixtures.filter(f=>f.stage==='R32')
          assert.equal(ties.length,16)
          assert.deepEqual(ties.flatMap(f=>[f.home,f.away]).sort(),ids.sort())
          if(jan){
            assert.equal(opening.fixtures.length,16)
            const {playMatch,playedMinutes,extraFactor}=await server.ssrLoadModule('/src/engine/club/match.ts')
            const {clubMatchReport}=await server.ssrLoadModule('/src/engine/club/report.ts')
            const {matchDuration}=await server.ssrLoadModule('/src/engine/matchDuration.ts')
            // Explicit edits exercise early ET, the shootout and the archived-save defaults.
            const score={hg:1,ag:1,regulation:[0,0],kicks:[4,3]}
            const tie=ties[0]
            assert.equal(playedMinutes(tie),90)
            assert.equal(playedMinutes({...tie,extraMinutes:undefined},score),120)
            assert.equal(extraFactor({...tie,extraMinutes:undefined}),.31)
            assert.equal(extraFactor(tie),.31*2/3)
            for(const detailed of [false,true]){
              const minutes=new Set()
              for(let seed=1;seed<=48;seed++){
                const match=playMatch(tie,opening.clubs,seed,'qa-ifa-'+seed,{},detailed,undefined,score)
                assert.equal(playedMinutes(match),110)
                assert.equal(match.winner,match.home)
                const report=clubMatchReport(match,opening,{...s,seed})
                assert.equal(matchDuration(report),110)
                assert(report.cards.every(c=>c.minute<=110))
                for(const goal of report.goals){
                  assert(goal.minute>90&&goal.minute<=110)
                  minutes.add(goal.minute)
                }
              }
              assert(minutes.has(91)&&minutes.has(110))
            }
            assert(ties.every(f=>f.date==='2026-01-24'&&f.publishedDate&&f.publishedPairing&&!f.score))
            assert(!opening.complete&&!opening.champion)
            const ordered=ties.slice().sort((a,b)=>a.tie.localeCompare(b.tie,'en',{numeric:true}))
            assert.deepEqual(ordered.map(f=>[opening.clubs[f.home].name,opening.clubs[f.away].name].join('|')),[
              'Desertmartin|Dundonald','Ballymacash Rangers|Dunmurry YM',
              'East Belfast|Dromara Village','Cliftonville Olympic|Sirocco Works',
              'Coleraine Reserves|Rathfriland Rangers','Crewe United|St James Swifts',
              'Islandmagee|Oxford Sunnyside','Kilmore Rec.|Crumlin United',
              'Lisburn Rangers|Dergview','Moyola Park|Dromore Amateurs',
              'Seagoe|Newtowne','St Mary’s (Newtownabbey)|Ballyclare Comrades',
              'St Mary’s YC|Holywood','Ballymoney United|Crumlin Star',
              'Strabane Athletic|Wellington Rec.','Malachians|Comber Rec.',
            ])
          }else{
            assert.equal(opening.fixtures.length,31)
            assert.equal(opening.clubs[opening.champion].name,'Crumlin Star')
            assert(opening.fixtures.every(f=>f.source==='historical'&&f.publishedPairing&&f.publishedDate))
            const last=opening.fixtures.at(-1)
            assert.deepEqual([last.date,last.score.hg,last.score.ag],['2026-04-21',3,1])
            const removed=exists('Strabane Athletic').id
            const tie=opening.fixtures.find(f=>f.stage==='QF'&&f.home===removed)
            assert(tie.winner===removed&&tie.away===opening.champion)
            assert.deepEqual(tie.score.kicks,[4,3])
            assert(opening.fixtures.some(f=>f.stage==='SF'&&f.away===opening.champion))
            assert(!opening.fixtures.some(f=>f.stage==='SF'&&[f.home,f.away].includes(removed)))
            assert(s.editions.find(l=>l.competition===code&&l.season==='2026-27').deferred)
          }
        }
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
        if(code==='FIN.RegionsCup'||code==='FIN.RootsCup'){
          assert.deepEqual(['QF','SF','final'].map(stage=>byStage(stage).length),[4,2,1])
          const [a,b,c,d]=byStage('QF')
          assert.deepEqual(byStage('SF').map(f=>[f.home,f.away]),[[a.winner,b.winner],[c.winner,d.winner]])
          assert(done.fixtures.every(f=>f.deciding&&!!f.directKicks===(f.stage==='QF'||code==='FIN.RootsCup')))
          assert(byStage('final')[0].neutral&&!done.movements.length)
        }
        if(code==='AUS.Cup'){
          assert.deepEqual(['R32','R16','QF','SF','final'].map(stage=>byStage(stage).length),[16,8,4,2,1])
          const pros=new Set([4,5,6,8,9,11,12,13,14,15].map(i=>byStage('R32')[i].away))
          assert(done.fixtures.every(f=>f.deciding&&!f.directKicks&&f.leg===1))
          assert.equal(done.fixtures.filter(f=>f.neutral).length,1)
          assert(byStage('final')[0].neutral)
          assert(done.fixtures.every(f=>f.neutral||!pros.has(f.home)||pros.has(f.away)))
          const winner=done.champion
          const eligible=[...Object.keys(done.clubs).filter(id=>id!==winner).slice(0,9),winner]
          const regional={pools:{AUS:eligible},nominationPools:[],allocation:{East:{AUS:[1,1,1,0,0,0]}}}
          const plan=(cup,mode='background')=>regionalPlan({editions:[cup],input:{start,settings:{[code]:mode},packs:s.packs}},
            regional,'AFC.two',2028)
          assert.equal(plan(done).pools[0].settledOrder[0],winner)
          assert.equal(plan(done).slots.length,1)
          assert.equal(plan({...done,complete:false}).pools[0].settledOrder,undefined)
          assert.equal(plan(done,'database-only').pools[0].settledOrder,undefined)
          assert.equal(plan({...done,fixtures:done.fixtures.slice(1)}).pools[0].settledOrder,undefined)
          assert.equal(eligible.at(-1),winner,'Never mutate the shared licensing pool')
        }
        if(code==='ENG.FAVase'){
          assert.deepEqual(['R32','R16','QF','SF','final'].map(stage=>byStage(stage).length),[16,8,4,4,1])
          for(const first of byStage('SF').filter(f=>f.leg===1)){
            const back=byStage('SF').find(f=>f.firstLeg===first.id)
            assert(!first.deciding&&back.deciding&&back.directKicks&&!back.awayGoalsRule)
            assert.deepEqual([first.home,first.away],[back.away,back.home])
          }
          assert(done.fixtures.filter(f=>f.stage!=='SF').every(f=>f.directKicks&&f.leg===1&&!!f.neutral===(f.stage==='final')))
          assert(!done.movements.length&&!done.fixtures.some(f=>f.score.regulation))
        }
        if(code==='NIR.IntermediateCup'){
          assert.equal(done.fixtures.length,31)
          assert.deepEqual(['R32','R16','QF','SF','final'].map(stage=>byStage(stage).length),[16,8,4,2,1])
          assert(!done.movements.length)
          assert(done.fixtures.every(f=>f.leg===1&&f.deciding&&f.extraMinutes===20&&!f.directKicks&&
            !!f.neutral===(f.stage==='SF'||f.stage==='final')))
          if(start==='2026-01-01'){
            assert(done.fixtures.every(f=>f.source==='simulated'&&!!f.publishedPairing===(f.stage==='R32')))
            assert.equal(done.fixtures.at(-1).winner,done.champion)
          }
        }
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
          // The approved Spanish expansion links tier-five feeder fields
          // without making them playable; the historical Cup route is unchanged.
          assert.equal(s.settings['ESP.5.1'],'database-only')
          assert(Object.entries(s.settings).filter(([id])=>id.startsWith('ESP.5.')).every(([,level])=>level==='database-only'))
          assert(!Object.keys(s.settings).some(id=>/^ESP\.6(?:\.|$)/.test(id)))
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
    if(start==='2026-07-01')additions.push('AUS.Cup','LUX.Supercup','EST.SmallCup')
    additions.push('FIN.RegionsCup','FIN.RootsCup','NIR.JuniorCup','ENG.FAVase','NIR.IntermediateCup','NIR.CharityShield','BLR.Supercup','KAZ.Supercup','BIH.Supercup','KOS.Supercup','ESP.FederacionCup','MLT.NationalCup','HUN.AmateurCup','QAT.QatarCup')
    if(start==='2026-01-01')additions.push('HKG.LeagueCup','MAS.Supercup')
    additions.push(...codes.filter(c=>c.startsWith('GER.StateCups.')))
    const rolled=await resume(additions)
    for(const code of additions){
      const editions=rolled.editions.filter(e=>e.competition===code)
      assert(editions.length>1,code+' missing rollover')
      if(['FIN.RegionsCup','FIN.RootsCup'].includes(code)||code.startsWith('GER.StateCups.')||code==='AUS.Cup'||code==='NIR.JuniorCup'||code==='ENG.FAVase'||code==='EST.SmallCup'||code==='NIR.IntermediateCup')assert(editions.slice(1).every(e=>e.deferred&&!e.fixtures.length))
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
