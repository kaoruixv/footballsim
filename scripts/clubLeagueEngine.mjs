import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'

const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
  const {standings,apply,create,current,leaguePhases,clubEngine,qualifiedClubs,competitionProgress}=await server.ssrLoadModule('/src/engine/club/index.ts')
  // Three teams draw level on points. Head GD separates A from B and C,
  // whose mutual game must then replace the original three-team mini-table.
  const tie=[['A','B',3,0],['B','C',2,0],['C','A',5,4]].map(([home,away,hg,ag])=>
    ({home,away,score:{hg,ag},counts:true}))
  const order=['headPoints','headGd','headGoals']
  assert.deepEqual(standings(['C','B','A'],tie,{}, {order}).map(r=>r.club),['A','B','C'])
  const {resolveSelection}=await server.ssrLoadModule('/src/club/bridge.ts')
  const {poolOrder,poolPlaces}=await server.ssrLoadModule('/src/engine/club/pools.ts')
  const {Calendar}=await server.ssrLoadModule('/src/engine/club/calendar.ts')
  const {strength}=await server.ssrLoadModule('/src/engine/club/match.ts')
  const options={domesticPolicy:'selective-v1',eloPolicy:'half-year-v6',eligibilityPolicy:'final-parent-v1'}
  const pack=(start,code)=>readFile('club-data/c0-18/'+start+'/core/'+code+'.json','utf8').then(JSON.parse)
  const background=codes=>Object.fromEntries(codes.map(c=>[c,'background']))
  const checkPhases=e=>{
    const {completedRounds,current,currentRound}=leaguePhases(e)
    assert.equal(currentRound,completedRounds.length+1)
    assert(completedRounds.every(r=>r.groups.every(g=>g.fixtures.every(f=>f.score||!f.counts))))
    const rounds=[...completedRounds,current]
    assert.deepEqual(rounds.flatMap(r=>r.groups.flatMap(g=>g.fixtures.map(f=>f.id))).sort(),e.fixtures.map(f=>f.id).sort())
    return rounds
  }
  for(const start of ['2026-01-01','2026-07-01']){
    const codes=['ENG.1','ENG.2','ENG.3']
    const packs=await Promise.all(codes.map(c=>pack(start,c)))
    const selection=resolveSelection({'ENG.1':'detailed','ENG.2':'database-only'},start)
    assert.equal(selection['ENG.2'],'database-only')
    assert.equal(selection['ENG.3'],'database-only')
    assert.equal(resolveSelection({'ENG.2':'detailed'},start)['ENG.1'],'background')
    assert.equal(resolveSelection({'ENG.3':'detailed','ENG.2':'database-only'},start)['ENG.2'],'background')
    const settings={...background(codes),'ENG.2':'database-only','ENG.3':'database-only'}
    const initial=create(packs,83,settings,options)
    const first=current(initial,'ENG.1')
    const done=apply(initial,{type:'simulateCompetition',competition:'ENG.1',season:first.season})
    assert.equal(done.date,start)
    assert.equal(first.movements.length,0)
    const pool=current(done,'ENG.2')
    assert.equal(pool.table,undefined)
    assert.equal(pool.fixtures.length,packs[1].results.length)
    assert.equal(pool.movements.filter(m=>m.kind==='promotion').length,3)
    assert.equal(current(done,'ENG.1').movements.filter(m=>m.kind==='relegation').length,3)
    assert.throws(()=>apply(done,{type:'advance',through:start},background(codes)),/fixed/)
    const end=apply(initial,{type:'advance',through:'2028-06-30'})
    const split=apply(apply(initial,{type:'advance',through:'2027-06-30'}),{type:'advance',through:'2028-06-30'})
    assert.deepEqual(split.editions,end.editions)
    clubEngine.validate(JSON.parse(JSON.stringify(end)),start,settings)
    const participants=codes.flatMap(c=>Object.keys(current(end,c).clubs))
    assert.equal(new Set(participants).size,68)
    assert.deepEqual(codes.map(c=>Object.keys(current(end,c).clubs).length),[20,24,24])
    const cl=await pack(start,'UEFA.cl')
    assert.throws(()=>create([cl],19,background(['UEFA.cl']),options),/bundle/)
    const leagues=['ROU.1','ALB.1','CZE.1','GRE.1','MLT.1','MDA.1']
    const origins=await Promise.all(leagues.map(c=>pack(start,c)))
    const seed=create(origins,31,background(leagues),options)
    const played=apply(seed,{type:'advance',through:'2027-06-30'})
    for(const code of leagues){
      const edition=played.editions.find(e=>e.competition===code&&e.season==='2026-27')
      assert(edition.complete,code)
      const rounds=checkPhases(edition)
      assert(rounds.length>=2,code)
      if(code==='MLT.1')assert.deepEqual(rounds.slice(0,4).map(r=>r.label),['Opening','Opening split','Closing','Closing split'])
      if(code==='CZE.1')assert.equal(rounds[1].groups[1].fixtures.length,6)
      if(code==='ALB.1')assert(rounds.slice(1).some(r=>r.groups.some(g=>g.fixtures.some(f=>f.stage==='title-final'))))
    }
    console.log(start,'independent play, replay, pool membership, linked selection and phase history passed')
  }
  const start='2026-07-01', code='ROU.1', season='2026-27'
  const source=await pack(start,code)
  for(const carry of ['reset','full','half','floor','meetings-half']){
    let s=create([source],71,background([code]),{...options,regulations:{[code+'/'+season]:{league:{split:{sizes:[6,10],legs:1,carry}}}}})
    while(!current(s,code).splits){
      const group=competitionProgress(current(s,code)).rounds[0]
      assert(group)
      s=apply(s,{type:'simulateRound',season,competition:code,group})
    }
    const [regular,split]=checkPhases(current(s,code))
    for(const g of split.groups)for(const row of g.table){
      const r1=regular.groups[0].table.find(r=>r.club===row.club)
      const meetings=regular.groups[0].fixtures.filter(f=>g.clubs.includes(f.home)&&g.clubs.includes(f.away)&&(f.home===row.club||f.away===row.club))
      const points=meetings.reduce((n,f)=>n+(f.score.hg===f.score.ag?1:(f.score.hg>f.score.ag)===(f.home===row.club)?3:0),0)
      const expected={reset:0,full:r1.points,half:Math.ceil(r1.points/2),floor:Math.floor(r1.points/2),'meetings-half':Math.ceil(points/2)}
      assert.equal(row.points,expected[carry],carry)
    }
    if(carry!=='half')continue
    const completed=apply(s,{type:'simulateCompetition',competition:code,season})
    const previous=qualifiedClubs(completed,2027).map(a=>a.club)
    assert(previous.length)
    let changed=completed
    const outsider=regular.groups[0].table.at(-1).club
    for(const f of regular.groups[0].fixtures.filter(f=>[f.home,f.away].includes(outsider))){
      changed=apply(changed,{type:'edit',season,competition:code,match:f.id,score:f.home===outsider?{hg:8,ag:0}:{hg:0,ag:8}})
      if(changed.invalidated.length)break
    }
    assert(changed.invalidated.length)
    assert.notDeepEqual(current(changed,code).splits,current(completed,code).splits)
    assert.deepEqual(qualifiedClubs(changed,2027),[])
    const resolved=apply(changed,{type:'simulateCompetition',competition:code,season})
    assert(qualifiedClubs(resolved,2027).length)
    assert.notDeepEqual(checkPhases(current(resolved,code))[0],regular)
    clubEngine.validate(resolved,start,resolved.settings)
  }
  // Compare paired draws so every non-rating input is identical.
  const lower=await pack(start,'ENG.2'),upper=await pack(start,'ENG.1')
  const ids=Object.keys(lower.clubs),club=ids[0]
  const counts=[0,0,0]
  for(let seed=1;seed<=256;seed++){
    const cal=new Calendar({packs:[upper,lower],settings:{},start,seed,options:{...options,domesticVersion:7},date:start,edits:{},played:[]})
    const e=cal.open('ENG.2','Championship','2027-28',ids)
    const hit=(rating)=>Number(poolOrder(cal,e,ids,rating).slice(0,3).includes(club))
    counts[0]+=hit()
    counts[1]+=hit((c)=>strength(c)+(c.id===club?180:0))
    cal.open('ENG.1','Premier League',season,[]).movements.push({club,kind:'relegation',target:'ENG.2'})
    counts[2]+=hit()
    cal.input.options.reserveParents={[club]:Object.keys(upper.clubs)[0]}
    e.table=ids.map(club=>({club}))
    poolPlaces(cal,e,{to:'ENG.1',automatic:3},new Map([['ENG.1',Object.keys(upper.clubs)],['ENG.2',ids]]))
    assert(!e.promoted.includes(club))
  }
  assert(counts[0]>0&&counts[1]>counts[0]&&counts[2]>counts[0]&&counts[2]<256)
  console.log('Five carry policies, upstream edit invalidation, reserve veto and paired draws passed',counts)
}finally{await server.close()}
