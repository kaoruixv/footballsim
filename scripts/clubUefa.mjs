import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const codes=['UEFA.cl','UEFA.el','UEFA.co']
const stages=[
  {Q1:['co','Q2C','Q3C'],Q2C:['el','Q3C'],Q2L:['el','Q3M'],Q3C:['el','PO'],Q3L:['el','league'],'PO-C':['el','league'],'PO-L':['el','league']},
  {Q1:['co','Q2M'],Q2:['co','Q3M'],Q3C:['co','PO-C'],Q3M:['co','PO-M'],PO:['co','league']},{}
]
const participants=(e,stage)=>e.fixtures.filter(f=>f.stage===stage&&f.leg===1).flatMap(f=>[f.home,f.away])
function audit(editions) {
  const [cl,el,co]=editions
  const entries=Object.assign({},...editions.map(e=>e.entries))
  const all=Object.values(entries).flat()
  assert.equal(new Set(all).size,all.length)
  assert.equal(new Set(editions.flatMap(e=>e.field)).size,108)
  const sizes=[
    {Q1:entries['cl.Q1'].length,Q2C:24,Q2L:entries['cl.Q2L'].length,Q3C:12,Q3L:8,'PO-C':10,'PO-L':4},
    {Q1:entries['el.Q1'].length,Q2:entries['el.Q2'].length+entries['el.Q1'].length/2,Q3C:12,Q3M:14,PO:24},
    {Q1:entries['co.Q1'].length,Q2C:entries['cl.Q1'].length-16,Q2M:entries['co.Q2M'].length+(entries['co.Q1'].length+entries['el.Q1'].length)/2,Q3C:8,Q3M:52,'PO-C':10,'PO-M':38}
  ]
  for(const [i,e] of editions.entries()){
    for(const [stage,n] of Object.entries(sizes[i])){
      const ids=participants(e,stage)
      assert.equal(ids.length,n,e.competition+stage)
      assert.equal(new Set(ids).size,n)
      assert.equal(e.fixtures.filter(f=>f.stage===stage&&f.leg===2&&f.winner).length,n/2)
    }
    assert.equal(e.field.length,36)
    assert.equal(e.fixtures.filter(f=>f.stage==='league').length,i===2?108:144)
    const transfers=e.transfers??[]
    const ties=e.fixtures.filter(f=>f.leg===2&&stages[i][f.stage])
    assert.equal(transfers.length,ties.length)
    for(const f of ties){
      const loser=f.winner===f.home?f.away:f.home
      const [to,...rounds]=stages[i][f.stage]
      const t=transfers.find(t=>t.club===loser)
      assert.equal(t.target,'UEFA.'+to)
      assert(rounds.includes(t.stage))
      const target=to==='co'?co:el
      assert((t.stage==='league'?target.field:participants(target,t.stage)).includes(loser))
      assert(!e.field.includes(loser))
    }
    if(e.complete)for(const [stage,n] of Object.entries({'knockout-playoff':16,R16:16,QF:8,SF:4,final:2}))
      assert.equal(participants(e,stage).length,n)
  }
  assert.equal(cl.performanceSpots.length,2)
  return sizes
}

try {
  // The July UEFA-only projection with seed 731 used to stop in 2033–34.
  // IDs within a single association are interchangeable for these restrictions.
  const {phaseDraw,barredPairs}=await server.ssrLoadModule('/src/engine/club/draw.ts')
  const field=[
    'ENG','ESP','GER','ESP','GER','ESP','ENG','GER','GER',
    'ESP','ENG','UKR','ITA','CRO','GER','FRA','GER','CZE',
    'BEL','POR','POR','GRE','ENG','ESP','DEN','ITA','IRL',
    'TUR','FRA','ITA','FRA','ITA','SUI','NED','DEN','POL',
  ]
  const roster=Object.fromEntries(field.map((association,i)=>['club-'+i,{association}]))
  const ids=Object.keys(roster)
  const drawLeague=()=>phaseDraw(ids,roster,false,731,'UEFA.cl/2033-34',barredPairs)
  const league=drawLeague()
  assert.deepEqual(drawLeague(),league)
  assert.equal(league.games.length,8)
  assert.deepEqual(league.pots.flat().sort(),[...ids].sort())
  const opponents=new Map(ids.map(id=>[id,[]]))
  for(const round of league.games){
    assert.deepEqual(round.flatMap(g=>[g.home,g.away]).sort(),[...ids].sort())
    for(const {home,away} of round){
      const a=roster[home].association,b=roster[away].association
      assert.notEqual(a,b)
      assert(!barredPairs.some(pair=>pair.includes(a)&&pair.includes(b)))
      opponents.get(home).push(away)
      opponents.get(away).push(home)
    }
  }
  const games=league.games.flat()
  for(const [id,rivals] of opponents){
    assert.equal(new Set(rivals).size,8)
    for(const pot of league.pots){
      assert.equal(rivals.filter(other=>pot.includes(other)).length,2)
      assert.equal(games.filter(g=>g.home===id&&pot.includes(g.away)).length,1)
    }
  }
  const {create,apply,current,clubEngine,uefaCoefficients}=await server.ssrLoadModule('/src/engine/club/index.ts')
  const {seasonScores,rolling,placeBonus,clubRanks}=await server.ssrLoadModule('/src/engine/club/coefficients.ts')
  const {januaryOpening,startingHistory}=await server.ssrLoadModule('/src/engine/club/uefaHistory.ts')
  const {associationOrder,baseline,domesticAwards,pathways}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  // July 2026, seed 731: by 2034 Denmark can earn four CL places.
  // When all six upper-group clubs already qualify, the last berth falls
  // through to the ranked list, with no eligible upper-group finalist.
  const {continentalPlayoffs}=await server.ssrLoadModule('/src/engine/club/access.ts')
  const {allocation}=await server.ssrLoadModule('/src/engine/club/pathways.ts')
  function danishPlayoff(rank,cupRank){
    const table=Array.from({length:12},(_,i)=>({club:'DEN-'+(i+1)}))
    const league={complete:true,table}
    const matches=[]
    const calendar={tie(_league,stage,home,away){
      matches.push([stage,home,away])
      return {winner:away}
    }}
    const editions=new Map([['DEN.1',league],['DEN.Cup',{complete:true,champion:table[cupRank-1].club}]])
    continentalPlayoffs(calendar,editions,2034,()=>allocation(rank))
    assert(league.complete)
    return {matches,winner:league.continentalWinner}
  }
  assert.deepEqual(danishPlayoff(5,1),{matches:[],winner:undefined})
  assert.deepEqual(danishPlayoff(5,7),{matches:[['europe-final','DEN-6','DEN-8']],winner:'DEN-8'})
  assert.deepEqual(danishPlayoff(16,1),{matches:[['europe-final','DEN-4','DEN-7']],winner:'DEN-7'})

  const history=startingHistory('2026-07-01')
  assert.deepEqual(associationOrder(history,2026,0),baseline)
  assert.deepEqual(associationOrder(history,2027,0).slice(5,7),['POR','NED'])
  assert.equal(rolling(history,2025,{x:{association:'ENG'}}).scores.x,23.903)
  assert.equal(rolling(history,2025,{}).associations.ENG,119.519)
  assert.deepEqual(codes.map(c=>[1,9,24,36].map(i=>placeBonus(c,i))),[[12,10,6.25,6],[6,4,.25,0],[4,2,.125,0]])
  const clubs={a:{association:'ENG'},b:{association:'ITA'}}
  const fixture=(stage,hg,ag,extra={})=>({stage,home:'a',away:'b',counts:true,score:{hg,ag},...extra})
  const simulated=[...history,{year:2026,clubs:{a:40,b:35},associations:{ENG:1,ITA:40}}]
  assert.equal(associationOrder(simulated,2027,0)[0],'ENG')
  assert.equal(associationOrder(simulated,2028,0)[0],'ITA')
  const seeds=clubRanks(simulated,2026,clubs,new Map())
  assert(seeds.a>seeds.b)
  const reversed=clubRanks([...simulated,{...simulated.at(-1),clubs:{a:33,b:35}}],2026,clubs,new Map())
  assert(reversed.a<reversed.b)
  const sample=[
    {competition:codes[0],clubs,fixtures:[fixture('Q1',0,0),fixture('Q1',0,1,{winner:'b'})]},
    {competition:codes[2],clubs,fixtures:[fixture('Q2C',1,0),fixture('Q2C',0,2,{winner:'b'}),fixture('league',7,0,{counts:false})]}
  ]
  assert.deepEqual(seasonScores(2026,sample),{year:2026,clubs:{a:1.5,b:0},associations:{ENG:1.5,ITA:2.5}})
  assert.deepEqual(seasonScores(2026,[...sample,...sample]),seasonScores(2026,sample))
  assert.deepEqual(rolling([...history,...history],2025,{}),rolling(history,2025,{}))
  const floor=seasonScores(2026,[{competition:codes[1],clubs,fixtures:[fixture('league',0,1),fixture('knockout-playoff',1,0),fixture('R16',0,0,{leg:1}),fixture('R16',0,0,{leg:2})]}])
  assert.deepEqual(floor.clubs,{a:6,b:6})
  assert.deepEqual(floor.associations,{ENG:5,ITA:5})
  const settings=Object.fromEntries([...codes,'ENG.1','ENG.2','SWE.1'].map(c=>[c,'background']))
  for(const start of ['2026-01-01','2026-07-01']){
    const read=file=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+file+'.json'))
    const packs=Object.keys(settings).map(c=>read('core/'+c))
    const initial=create(packs,1701,settings,{reserve:read('reserve').clubs})
    const january=start==='2026-01-01'
    if(january){
      assert.equal(initial.options.coefficientHistory.at(-1).year,2024)
      const missing=structuredClone(packs)
      missing[0].scheduled.pop()
      const blocked=apply(create(missing,1,settings,{reserve:read('reserve').clubs}),{type:'advance',through:'2026-07-10'})
      assert.equal(current(blocked,codes[0]).fixtures.length,0)
      assert(!blocked.editions.some(e=>e.coefficients))
    }
    const annual=uefaCoefficients(initial,january?2024:2025)
    const bayern=Object.values(packs[0].clubs).concat(initial.options.reserve).find(c=>c.name.includes('Bayern München'))
    assert.equal(annual.scores[bayern.id],january?135.25:147.5)
    const first=january?apply(initial,{type:'advance',through:'2026-06-30'}):initial
    const competition=codes[2],season=current(first,competition).season
    const command={type:'simulateQualifying',competition,season}
    const partial=apply(first,{...command,type:'simulateCompetition'})
    assert(current(partial,competition).fixtures.every(f=>f.stage==='Q1'&&f.score))
    const draw=apply(partial,command)
    const simultaneous=apply(first,{...command,type:'simulateUefa'})
    assert(codes.every(c=>current(simultaneous,c).complete),'All three linked UEFA editions must finish together')
    assert.equal(simultaneous.date,first.date)

    assert.equal(draw.date,first.date)
    assert.equal(apply(draw,command),draw)
    const trio=s=>codes.map(c=>current(s,c))
    assert.deepEqual(trio(draw),trio(apply(first,command)))
    assert(trio(draw).every(e=>e.fixtures.every(f=>!!f.score===(f.stage!=='league'))))
    console.log(start,season,audit(trio(draw)))
    if(!january)for(const [i,e] of trio(draw).entries()){
      for(const t of packs[i].ties){
        const f=e.fixtures.find(f=>f.tie===t.id&&f.leg===1)
        assert(f)
        if(t.first.club)assert.equal(f.home,t.first.club)
        if(t.second.club)assert.equal(f.away,t.second.club)
      }
    }
    clubEngine.validate(JSON.parse(JSON.stringify(draw)),start,settings)
    const tie=current(draw,codes[0]).fixtures.find(f=>f.stage==='Q1'&&f.leg===2)
    const change={type:'edit',competition:codes[0],season,match:tie.id,score:tie.winner===tie.home?{hg:0,ag:12}:{hg:12,ag:0}}
    const changed=apply(draw,change)
    assert(changed.invalidated.length)
    assert(!current(changed,codes[0]).field)
    const rebuilt=apply(changed,command)
    audit(trio(rebuilt))
    assert.deepEqual(trio(rebuilt),trio(apply(apply(apply(first,{type:'simulate',competition:codes[0],match:tie.firstLeg}),change),command)))
    const long=apply(initial,{type:'advance',through:'2033-06-30'})
    const completed=long.editions.filter(e=>e.coefficients)
    assert.equal(completed.length,january?8:7)
    for(const e of completed){
      const group=codes.map(c=>long.editions.find(x=>x.season===e.season&&x.competition===c))
      const year=e.coefficients.year
      assert(group.every(x=>x.complete))
      assert.deepEqual(seasonScores(year,[...group].reverse(),year===2025?januaryOpening:undefined),e.coefficients)
      assert.equal(Object.keys(e.coefficients.associations).length,54)
      if(year===2025)continue
      audit(group)
      const hosts=new Set(group.flatMap(x=>Object.values(x.entries).flat().map(id=>x.clubs[id].association)))
      assert.deepEqual(hosts,new Set([...baseline,'LIE']))
      if(year>2026){
        const prior=long.editions.filter(x=>parseInt(x.season)===year-1&&codes.includes(x.competition))
        for(const x of prior)assert(e.entries['cl.direct'].includes(x.champion)||
          x.competition===codes[2]&&(Object.values(e.entries).flat().includes(x.champion)||group[1].entries['el.direct'].includes(x.champion)))
      }
    }
    const totals=uefaCoefficients(long,2032)
    assert.deepEqual(totals.seasons,[2028,2029,2030,2031,2032])
    assert.equal(totals.associations.ENG,Number(completed.slice(-5).reduce((s,e)=>s+e.coefficients.associations.ENG,0).toFixed(3)))
    const corrected=apply(long,change)
    assert.notDeepEqual(corrected.editions.find(e=>e.season===season&&e.coefficients).coefficients,completed.at(-7).coefficients)
    clubEngine.validate(corrected,start,settings)
    const cal=new Calendar(initial)
    const ids=Object.keys(packs[3].clubs)
    const league={competition:'ENG.1',complete:true,table:ids.map((club,i)=>({club,rank:i+1})),movements:[]}
    const cup={competition:'ENG.FA',complete:true,champion:ids[12],movements:[]}
    const prior=new Map([['ENG.1',league],['ENG.FA',cup]])
    const preview=domesticAwards(cal,prior,baseline,2027,true)
    assert.equal(preview.awards.length,7)
    assert(preview.awards.some(a=>a.id===ids[12]&&a.cup))
    const lower=Object.values(packs[4].clubs).find(c=>c.association==='ENG'&&!ids.includes(c.id));
    assert(lower);
    const lowerCup={...cup,champion:lower.id};
    const lowerAwards=domesticAwards(cal,new Map([['ENG.1',league],['ENG.FA',lowerCup]]),baseline,2027,true);
    assert(lowerAwards.awards.some(a=>a.id===lower.id&&a.cup),'A lower-division domestic cup winner must qualify for Europe');
    for(const [i,c] of codes.entries())prior.set(c,{competition:c,complete:true,champion:ids[[0,10,11][i]],movements:[]})
    const {routes}=pathways(cal,prior,history,2026)
    assert(routes['cl.direct'].includes(ids[10])&&routes['el.direct'].includes(ids[11]))
    assert.equal(routes['cl.direct'].length,29)
    assert.equal(routes['el.direct'].length,13)
    console.log(start,completed.length,'seasons verified through',completed.at(-1).season)
  }
  // Exercise the real background loader, including the Swiss divisions
  // that supply the Liechtenstein Cup in the January snapshot.
  const {ClubDatabase,generatedEntries}=await server.ssrLoadModule('/src/club/database.ts')
  const db=new ClubDatabase()
  db.json=async (start,path)=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+path+'.json','utf8'))
  const {requiredBackground}=await server.ssrLoadModule('/src/club/bridge.ts')
  for(const start of ['2026-01-01','2026-07-01']){
    const path='club-data/c0-18/'+start+'/'
    const read=f=>JSON.parse(readFileSync(path+f+'.json'))
    const selected=[...baseline.map(h=>h+'.1'),...codes,'ENG.FA','ENG.EFL','SUI.2']
    const requested=[...selected.filter(c=>existsSync(path+'core/'+c+'.json')),
      ...generatedEntries(start).map(e=>e.competition).filter(c=>c.endsWith('.Cup'))]
    const background=Object.fromEntries(requested.map(c=>[c,'background']))
    Object.assign(background,requiredBackground(background,start))
    // Include generated regional packs and reconcile the Russian cup field.
    const packs=await db.load(start,background,undefined,false)
    const s=apply(create(packs,19,background,{domesticPolicy:'background-v1',reserve:read('reserve').clubs}),{type:'advance',through:'2029-06-30'})
    for(const year of [2026,2027,2028]){
      const group=codes.map(c=>s.editions.find(x=>parseInt(x.season)===year && x.competition===c))
      assert(group.every(e=>e.complete))
      audit(group)
      if(year>2026){
        const awarded=new Set(group.flatMap(e=>Object.values(e.entries).flat()))
        const champions=s.editions.filter(e=>parseInt(e.season)===year-1 && e.competition.endsWith('.1') && e.complete)
        assert(champions.length>=50)
        for(const e of champions)if(e.clubs[e.champion]?.association===e.competition.slice(0,3))
          assert.equal(awarded.has(e.champion),e.competition!=='RUS.1',e.competition+' '+e.season+' default UEFA eligibility')
      }
    }
    console.log(start,packs.length,'background packs verified through 2028-29')
  }
  db.close()
}finally{await server.close()}
