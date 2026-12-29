import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
globalThis.fetch=async url=>{
  const path=String(url).split('/clubs/')[1]?.replace(/^(c0-18)\/catalogue\/(2026-\d\d-01)\.json$/, '$1/$2/index.json')
  assert(path&&!path.includes('..'),String(url))
  return new Response(await readFile(new URL('../club-data/'+path,import.meta.url)),{headers:{'Content-Type':'application/json'}})
}
try{
  const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {create,apply,clubEngine,defaultDomesticVersion}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {finalStandings}=await server.ssrLoadModule('/src/engine/club/domesticSeason.ts')
  const opts={domesticVersion:defaultDomesticVersion,domesticPolicy:'selective-v9',fixturePolicy:'future-template-v1'}
  const db=new ClubDatabase(),code='RSA.LeagueCup',jan='2026-01-01',jul='2026-07-01'
  const ed=(s,c,season)=>s.editions.find(e=>e.competition===c&&e.season===season)
  for(const start of [jan,jul]){
    assert(generatedEntries(start,true).some(e=>e.competition===code))
    assert(!generatedEntries(start,false).some(e=>e.competition===code))
    const selection=resolveSelection({'RSA.1':'detailed','ANG.1':'background','GHA.1':'background','ALG.1':'background',...(start===jan?{'TAN.1':'background'}:{})},start)
    assert.equal(selection[code],'background')
    assert.equal(selection['RSA.MTN8'],'background')
    assert(!resolveSelection({'UEFA.cl':'background'},start)[code])
    const packs=await db.load(start,selection)
    const initial=create(packs,73,selection,opts)
    const end=apply(initial,{type:'advance',through:'2029-06-30'})
    const anchors=start===jul?['2026-27','2027-28','2028-29']:['2027-28','2028-29']
    if(start===jan){const archive=ed(end,code,'2025-26');assert(archive.complete&&archive.fixtures.length===15&&archive.fixtures.every(f=>f.source==='historical'));assert.equal(archive.champion,'e6be7245bedc7ae4ef7a');const e=ed(end,code,'2026-27');assert(e.deferred&&!e.champion&&!e.fixtures.length)}
    for(const season of anchors){
      const e=ed(end,code,season);assert(e.complete&&e.champion)
      const league=ed(end,'RSA.1',season)
      const prevYear=Number(season.slice(0,4))-1,prior=ed(end,'RSA.1',prevYear+'-'+String(prevYear+1).slice(-2))
      const seeds=start===jul&&season==='2026-27' ? ['Orlando Pirates','Mamelodi Sundowns','Kaizer Chiefs','AmaZulu','Sekhukhune United','Golden Arrows','Polokwane City','Durban City'].map(n=>Object.values(league.clubs).find(c=>c.name===n).id):prior.table.slice(0,8).map(r=>r.club)
      const first=e.fixtures.filter(f=>f.stage==='R16');assert.equal(first.length,8)
      assert.equal(new Set(first.flatMap(f=>[f.home,f.away])).size,16)
      assert(first.every(f=>seeds.includes(f.home)!==seeds.includes(f.away)))
      assert(e.fixtures.every(f=>f.leg===1&&f.score&&f.date>=start))
      assert.deepEqual(['QF','SF','final'].map(stage=>e.fixtures.filter(f=>f.stage===stage).length),[4,2,1])
      assert.equal(e.fixtures.find(f=>f.stage==='final').winner,e.champion)
      assert(e.fixtures.find(f=>f.stage==='final').neutral)
    }
        for(const host of ['ALG','ANG','GHA']){
      const opening=ed(end,host+'.Supercup',start===jan?'2025-26':'2026-27')
      assert(opening.complete&&opening.champion&&opening.fixtures.length===1)
      if(start===jan&&host!=='ALG')assert.equal(opening.fixtures[0].source,'historical')
      if(start===jan&&host==='ALG')assert.equal(opening.fixtures[0].date,'2026-01-17')
      assert(ed(end,host+'.Supercup','2027-28').deferred)
    }
    const mtn=ed(end,'RSA.MTN8',start===jan?'2025-26':'2026-27')
    assert(mtn.complete&&mtn.champion&&mtn.fixtures.length===9)
    if(start===jan){assert(mtn.fixtures.every(f=>f.source==='historical'));assert.equal(mtn.champion,'e6be7245bedc7ae4ef7a')}
    for(const season of anchors){
      const e=ed(end,'RSA.MTN8',season)
      assert(e.complete&&e.fixtures.length===9)
      assert.deepEqual(['QF','SF','final'].map(s=>e.fixtures.filter(f=>f.stage===s).length),[4,4,1])
      assert(e.fixtures.filter(f=>f.leg===2).every(f=>f.awayGoalsRule&&f.directKicks&&!f.score.regulation))
      assert(e.fixtures.find(f=>f.stage==='final').neutral)
    }
    for(const host of start===jan?['ANG','TAN']:['ANG']){
      const e=ed(end,host+'.1','2027-28');assert(e.complete&&e.champion&&e.table.length===16)
      assert(e.table.every(r=>r.played===30));assert(e.fixtures.every(f=>f.source!=='historical'))
      if(host==='TAN'){
        for(const season of ['2026-27','2027-28','2028-29']){
          const top=ed(end,'TAN.1',season),pool=ed(end,'TAN.2',season)
          const down=top.movements.filter(m=>m.kind==='relegation'),up=pool.movements.filter(m=>m.kind==='promotion')
          assert([2,3].includes(down.length));assert.equal(up.length,down.length)
          const ties=top.fixtures.filter(f=>f.stage.startsWith('survival'))
          assert.equal(ties.length,4);assert(ties.filter(f=>f.leg===2).every(f=>f.awayGoalsRule&&f.directKicks))
          assert(!pool.fixtures.length&&!pool.champion)
          assert.equal(new Set([...top.table.map(r=>r.club),...Object.keys(pool.clubs)]).size,32)
        }
      }else assert(!e.movements.length);assert.deepEqual(finalStandings(end,host+'.1',2027),e.table)
    }
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2028-06-30'}),{type:'advance',through:'2029-06-30'}).editions,end.editions)
    console.log('PASS',start,'CAF reviewed fields, cup seeding, rollover, no invented history, qualification standings and save replay')
  }
  assert(generatedEntries(jan,true).some(e=>e.competition==='EGY.Cup'))
  assert(generatedEntries(jul,true).some(e=>e.competition==='EGY.Cup'))
  assert.equal(resolveSelection({'EGY.1':'background'},jul)['EGY.Cup'],'background')
  const egyptSelection=resolveSelection({'EGY.Cup':'detailed'},jan)
  const egyptPacks=await db.load(jan,egyptSelection)
  const egyptInitial=create(egyptPacks,73,egyptSelection,opts)
  const egyptOpening=ed(egyptInitial,'EGY.Cup','2025-26')
  assert.equal(egyptOpening.fixtures.filter(f=>f.source==='historical').length,18)
  assert.equal(Object.keys(egyptOpening.clubs).length,32)
  assert.equal(egyptOpening.fixtures.filter(f=>f.stage==='R32').length,16)
  assert.equal(egyptOpening.fixtures.find(f=>f.home==='70f4030d7eb6ccd441a9').winner,'d6652addcd19da1726e9')
  assert(!egyptOpening.champion)
  const egyptEnd=apply(egyptInitial,{type:'advance',through:'2027-06-30'})
  const egyptFinal=ed(egyptEnd,'EGY.Cup','2025-26')
  assert(egyptFinal.complete&&egyptFinal.champion)
  assert.deepEqual(['R32','R16','QF','SF','final'].map(stage=>egyptFinal.fixtures.filter(f=>f.stage===stage).length),[16,8,4,2,1])
  assert.equal(egyptFinal.fixtures.filter(f=>f.source==='historical').length,18)
  assert(egyptFinal.fixtures.filter(f=>f.source!=='historical').every(f=>f.date>=jan))
  assert(ed(egyptEnd,'EGY.Cup','2026-27').deferred)
  clubEngine.validate(JSON.parse(JSON.stringify(egyptEnd)),egyptEnd.start,egyptEnd.settings)
  assert.deepEqual(apply(apply(egyptInitial,{type:'advance',through:'2026-06-30'}),{type:'advance',through:'2027-06-30'}).editions,egyptEnd.editions)
  console.log('PASS Egypt Cup official opening bracket, historical 18 matches, progression and save replay')
  {
    const selection=resolveSelection({'ALG.2.ce':'detailed'},jan)
    const codes=['ce','e','se','cw','w','sw-a','sw-b'].map(g=>'ALG.3.'+g)
    assert(codes.every(c=>selection[c]==='database-only'))
    const packs=await db.load(jan,selection)
    assert.equal(codes.reduce((n,c)=>n+Object.keys(packs.find(p=>p.competition===c).clubs).length,0),96)
    assert(packs.find(p=>p.competition==='ALG.3.se').clubs['732ad95194cc2adaa783'])
    const initial=create(packs,73,selection,opts)
    const end=apply(initial,{type:'advance',through:'2029-07-01'})
    for(const year of [2026,2027,2028]){
      const season=year+'-'+String(year+1).slice(-2),following=(year+1)+'-'+String(year+2).slice(-2)
      const lower=codes.map(c=>ed(end,c,season)),upper=['ALG.2.ce','ALG.2.cw'].map(c=>ed(end,c,season))
      const up=lower.flatMap(e=>e.movements.filter(m=>m.kind==='promotion')),down=upper.flatMap(e=>e.movements.filter(m=>m.kind==='relegation'&&codes.includes(m.target)))
      assert.equal(up.length,6);assert.equal(down.length,6)
      assert(lower.every(e=>!e.fixtures.length&&!e.table&&!e.champion))
      for(const m of [...up,...down])assert(ed(end,m.target,following).clubs[m.club])
      const ids=[...codes.flatMap(c=>Object.keys(ed(end,c,following).clubs)),...['ALG.1','ALG.2.ce','ALG.2.cw'].flatMap(c=>ed(end,c,following).table?.map(r=>r.club)??Object.keys(ed(end,c,following).clubs))]
      assert.equal(ids.length,144);assert.equal(new Set(ids).size,ids.length)
    }
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    const julSelection=resolveSelection({'ALG.2.ce':'detailed'},jul)
    const julPacks=await db.load(jul,julSelection)
    assert(julPacks.find(p=>p.competition==='ALG.2.ce').clubs['72735e9216c3ecc80e7f'])
    const julEnd=apply(create(julPacks,73,julSelection,opts),{type:'advance',through:'2028-07-01'})
    assert(ed(julEnd,'ALG.2.ce','2026-27').complete)
    clubEngine.validate(JSON.parse(JSON.stringify(julEnd)),julEnd.start,julEnd.settings)
    console.log('PASS January Algerian 96-club feeder field, six-way exchange and July Ligue 2 restoration')
  }
  for(const start of [jan,jul]){
    const settings=resolveSelection({'RSA.2':'detailed'},start)
    const codes=Object.keys(settings).filter(c=>c.startsWith('RSA.3.'))
    assert.equal(codes.length,start===jan?16:0)
    assert(codes.every(c=>settings[c]==='database-only'))
    const packs=await db.load(start,settings)
    const lower=packs.find(p=>p.competition==='RSA.2')
    assert(lower.clubs['af1dac03cb2eb815d6c3']&&!lower.clubs['fbd89ec7b68486880d01'])
    const initial=create(packs,73,settings,opts),end=apply(initial,{type:'advance',through:'2029-06-30'})
    for(const year of [2027,2028]){
      const season=year+'-'+String(year+1).slice(-2)
      assert.equal(ed(end,'RSA.2',season).table.length,16)
      const groups=codes.map(c=>ed(end,c,season)),upper=ed(end,'RSA.2',season)
      assert(groups.every(g=>!g.fixtures.length&&!g.table&&!g.champion))
      const up=groups.flatMap(g=>g.movements.filter(m=>m.kind==='promotion')),down=upper.movements.filter(m=>m.kind==='relegation'&&codes.includes(m.target))
      assert.equal(up.length,down.length);assert([0,2].includes(up.length))
      if(start===jan){
        const ids=[...groups.flatMap(g=>Object.keys(g.clubs)),...['RSA.1','RSA.2'].flatMap(c=>ed(end,c,season).table.map(r=>r.club))]
        assert.equal(ids.length,231);assert.equal(new Set(ids).size,ids.length)
      }
    }
    if(start===jan)assert(end.editions.some(e=>e.competition.startsWith('RSA.3.')&&e.movements.some(m=>m.target==='RSA.2')))
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
  }
  console.log('PASS South Africa both second tiers, all dated provincial feeder pools, two-way national exchange and July hold')
  for(const [host,champ,count] of [['EGY','70f4030d7eb6ccd441a9',4],['TUN','500532becce9d0aaf3f8',1],['TAN','ea933b75fce100270efd',1]]){
    const code=host+'.Supercup'
    assert(generatedEntries(jan,true).some(e=>e.competition===code));assert.equal(generatedEntries(jul,true).some(e=>e.competition===code),host==='TUN')
    const settings=resolveSelection({[code]:'detailed'},jan)
    const initial=create(await db.load(jan,settings),73,settings,opts),end=apply(initial,{type:'advance',through:'2027-06-30'})
    const opening=ed(end,code,'2025-26')
    assert(opening.complete&&opening.champion===champ&&opening.fixtures.length===count&&opening.fixtures.every(f=>f.source==='historical'))
    assert(ed(end,code,'2026-27').deferred)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
  }
  console.log('PASS Egypt, Tunisia and Tanzania verified opening supercup archives and future holds')
  {
    const settings=resolveSelection({'GHA.Cup':'detailed'},jan)
    const initial=create(await db.load(jan,settings),73,settings,opts)
    const opening=ed(initial,'GHA.Cup','2025-26')
    assert.equal(opening.fixtures.filter(f=>f.source==='historical').length,10)
    assert.equal(new Set(opening.fixtures.flatMap(f=>[f.home,f.away])).size,32)
    const end=apply(initial,{type:'advance',through:'2027-06-30'}),cup=ed(end,'GHA.Cup','2025-26')
    assert(cup.complete&&cup.champion)
    assert.deepEqual(['R32','R16','QF','SF','final'].map(s=>cup.fixtures.filter(f=>f.stage===s).length),[16,8,4,2,1])
    assert.equal(cup.fixtures.filter(f=>f.source==='historical').length,10)
    assert(cup.fixtures.filter(f=>['R32','R16'].includes(f.stage)).every(f=>f.directKicks))
    assert(ed(end,'GHA.Cup','2026-27').deferred&&resolveSelection({'GHA.1':'background'},jul)['GHA.Cup']==='background')
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2026-06-30'}),{type:'advance',through:'2027-06-30'}).editions,end.editions)
  }
  console.log('PASS Ghana FA Cup dated R32 field, 10 historical results, seeded later draws and save replay')
  {
    const settings=resolveSelection({'ALG.Cup':'detailed'},jan)
    const initial=create(await db.load(jan,settings),73,settings,opts)
    const opening=ed(initial,'ALG.Cup','2025-26')
    assert.equal(opening.fixtures.filter(f=>f.source==='historical').length,48)
    assert.equal(Object.keys(opening.clubs).length,64)
    const end=apply(initial,{type:'advance',through:'2027-06-30'}),cup=ed(end,'ALG.Cup','2025-26')
    assert(cup.complete&&cup.champion)
    assert.deepEqual(['R64','R32','R16','QF','SF','final'].map(s=>cup.fixtures.filter(f=>f.stage===s).length),[32,16,8,4,2,1])
    assert(ed(end,'ALG.Cup','2026-27').deferred&&resolveSelection({'ALG.1':'background'},jul)['ALG.Cup']==='background')
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2026-06-30'}),{type:'advance',through:'2027-06-30'}).editions,end.editions)
  }
  console.log('PASS Algeria Cup complete December national field, 48 results, seeded later rounds, future hold and replay')
  {
    const settings=resolveSelection({'EGY.LeagueCup':'detailed'},jan)
    const initial=create(await db.load(jan,settings),73,settings,opts)
    const opening=ed(initial,'EGY.LeagueCup','2025-26')
    assert.equal(opening.fixtures.filter(f=>f.source==='historical').length,33)
    assert.equal(Object.keys(opening.clubs).length,21)
    const end=apply(initial,{type:'advance',through:'2027-06-30'}),cup=ed(end,'EGY.LeagueCup','2025-26')
    assert(cup.complete&&cup.champion)
    assert.deepEqual(cup.splits.map(g=>g.length),[7,7,7])
    assert.equal(cup.table.length,21);assert(cup.table.every(r=>r.played===6))
    for(const club of Object.keys(cup.clubs))assert.equal(cup.fixtures.filter(f=>f.stage.startsWith('group-')&&f.home===club).length,3)
    assert.deepEqual(['group-1','group-2','group-3','QF','SF','third-place','final'].map(s=>cup.fixtures.filter(f=>f.stage===s).length),[21,21,21,8,4,1,1])
    assert(ed(end,'EGY.LeagueCup','2026-27').deferred&&!resolveSelection({'EGY.1':'background'},jul)['EGY.LeagueCup'])
    clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
    assert.deepEqual(apply(apply(initial,{type:'advance',through:'2026-06-30'}),{type:'advance',through:'2027-06-30'}).editions,end.editions)
  }
  console.log('PASS Egypt Capital Cup three opening groups, 33 results, two-leg knockout and save replay')
  const {playMatch}=await server.ssrLoadModule('/src/engine/club/match.ts')
  const clubs={a:{id:'a',name:'A',association:'RSA',elo:1500},b:{id:'b',name:'B',association:'RSA',elo:1500}}
  const first={id:'leg1',home:'b',away:'a',tie:'SF.1',score:{hg:1,ag:1},source:'simulated'}
  const f={id:'leg2',home:'a',away:'b',tie:'SF.1',firstLeg:'leg1',deciding:true,directKicks:true,awayGoalsRule:true,source:'scheduled',date:'2026-09-05',counts:true}
  assert.equal(playMatch(f,clubs,73,'test',{},false,first,{hg:0,ag:0}).winner,'a')
  assert.equal(playMatch(f,clubs,73,'test',{},false,first,{hg:2,ag:2}).winner,'b')
  assert(playMatch(f,clubs,73,'test',{},false,first,{hg:1,ag:1}).score.kicks)
  const gs=['GHA.2.1a','GHA.2.1b','GHA.2.2','GHA.2.3']
  const ns=['NGA.2.a','NGA.2.b','NGA.2.c','NGA.2.d']
  const es=['EGY.3.1a','EGY.3.1b','EGY.3.2a','EGY.3.2b','EGY.3.3a','EGY.3.3b']
  const selection=resolveSelection({'GHA.1':'background','EGY.1':'background','EGY.3.1a':'detailed','NGA.1':'background'},jan)
  for(const code of [...gs,...es,...ns])assert.equal(selection[code],'database-only')
  const packs=await db.load(jan,selection)
  assert.deepEqual(gs.map(c=>Object.keys(packs.find(p=>p.competition===c).clubs).length),[8,8,16,16])
  assert.deepEqual(es.map(c=>Object.keys(packs.find(p=>p.competition===c).clubs).length),[14,14,15,14,14,15])
  assert.deepEqual(ns.map(c=>Object.keys(packs.find(p=>p.competition===c).clubs).length),[9,10,8,7])
  assert(packs.find(p=>p.competition==='EGY.3.3b').clubs['27a22ea285ee93d7b7a1'])
  const initial=create(packs,73,selection,opts)
  const end=apply(initial,{type:'advance',through:'2029-07-01'})
  for(const [target,groups] of [['GHA.1',gs],['EGY.2',es],['NGA.1',ns]]){
    for(const code of groups){
      const opening=ed(end,code,'2025-26')
      assert(opening.deferred&&!opening.movements.length)
    }
    for(let y=2026;y<=2028;y++){
      const season=y+'-'+String(y+1).slice(-2),next=(y+1)+'-'+String(y+2).slice(-2)
      const upper=ed(end,target,season),following=ed(end,target,next)
      const pools=groups.map(c=>ed(end,c,season)),after=groups.map(c=>ed(end,c,next))
      assert(pools.every(e=>!e.table&&!e.champion&&!e.fixtures.length))
      const up=pools.flatMap(e=>e.movements.filter(m=>m.kind==='promotion'))
      const down=upper.movements.filter(m=>m.kind==='relegation'&&groups.includes(m.target))
      assert.equal(up.length,target==='NGA.1'?4:3)
      assert.equal(down.length,target==='NGA.1'||target==='EGY.2'&&y===2026?4:3)
      for(const m of up)assert(following.clubs[m.club]&&!after.some(e=>e.clubs[m.club]))
      for(const m of down)assert(!following.clubs[m.club]&&after.find(e=>e.competition===m.target).clubs[m.club])
      const ids=[...Object.keys(following.clubs),...after.flatMap(e=>Object.keys(e.clubs))]
      assert.equal(new Set(ids).size,ids.length)
    }
  }
  clubEngine.validate(JSON.parse(JSON.stringify(end)),end.start,end.settings)
  assert.deepEqual(apply(apply(initial,{type:'advance',through:'2028-06-30'}),{type:'advance',through:'2029-07-01'}).editions,end.editions)
  const restricted=create(packs,73,selection,{...opts,regulations:{'GHA.1/2026-27':{promotionLicensed:[]},'EGY.2/2026-27':{promotionLicensed:[]},'NGA.1/2026-27':{promotionLicensed:[]}}})
  const blocked=apply(restricted,{type:'advance',through:'2027-07-01'})
  for(const c of [...gs,...es,...ns])assert(!ed(blocked,c,'2026-27').movements.length)
  console.log('PASS Ghana, Egypt and Nigeria verified regional pools, geographic exchanges, licensing hold, rollover and save replay')
}finally{globalThis.fetch=original;await server.close()}
