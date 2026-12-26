// Exercise real calendar projections, not independent fixtures or mock player identities.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/engine/'+name+'.ts')
try{
 const {create,apply,current,clubEngine,competitionProgress,playMatch}=await load('club/index')
 const {clubMatchReport,clubMatchStats}=await load('club/report')
 const {teamDiscipline,cardPoints}=await load('club/discipline')
 const {liveMatchStats,matchHighlights}=await load('matchEvents')
 const {shootoutFinished}=await load('shootout')
 const {matchDuration}=await load('matchDuration')
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const copy=x=>JSON.parse(JSON.stringify(x))
 const seed=1404
 const scoring=process.argv.includes('--v4')?{scoringPolicy:'club-goals-v4'}:
   process.argv.includes('--v3')?{scoringPolicy:'club-goals-v3'}:
   process.argv.includes('--refined')?{scoringPolicy:'club-goals-v2'}:
   process.argv.includes('--calibrated')?{scoringPolicy:'club-goals-v1'}:{}
 const totals={reports:0,named:0,assists:0,subs:0,shootouts:0,aet:0,saved:0,missed:0,scored:0}
 function audit(f,e,state){
   const before=JSON.stringify(f)
   const m=clubMatchReport(f,e,state)
   if(!f.score||f.source==='historical'||f.historicalUnknown||!f.counts){assert.equal(m,undefined);return}
   assert(m?.stats,f.id)
   assert.equal(JSON.stringify(f),before)
   assert.deepEqual(m,clubMatchReport(f,e,state))
   const end=matchDuration(m),stats=m.stats
   const events=matchHighlights(m)
   const {incidents,savedShots,possessionSequence,...numbers}=stats
   assert.deepEqual(clubMatchStats(f,e,state),numbers)
   assert.equal(end,f.score.regulation?120:90)
   assert.equal(stats.possessionSequence.length,100)
   assert.equal([...stats.possessionSequence].filter(x=>x==='H').length,stats.homePossession)
   assert.equal(stats.homePossession+stats.awayPossession,100)
   if(f.detail){
     assert.deepEqual([stats.homeXg,stats.awayXg,stats.homePossession],[...f.detail.xg,f.detail.possession])
   }
   assert(events.every(x=>x.minute>0&&x.minute<=end))
   const simulated=liveMatchStats(m,end,end+0.01).slice(1)
   assert.deepEqual(simulated,liveMatchStats(m,end,end).slice(1))
   for(const [i,id] of [f.home,f.away].entries()){
     const goals=m.goals.filter(g=>g.teamId===id)
     assert.equal(goals.length,i?f.score.ag:f.score.hg)
     if(f.score.regulation)assert.equal(goals.filter(g=>g.minute<=90).length,f.score.regulation[i])
     const shots=i?stats.awayShots:stats.homeShots,target=i?stats.awayShotsOnTarget:stats.homeShotsOnTarget
     assert(shots>=target&&target>=goals.length)
     if(f.players){
       const apps=stats.lineups[id]
       const ids=new Set(state.options.realRosters[id].map(a=>a.id))
       assert.equal(apps.filter(a=>a.on===0).length,11)
       assert(apps.every(a=>ids.has(a.playerId)&&!a.generated))
       for(const ev of [...stats.incidents,...stats.savedShots].filter(x=>x.teamId===id&&['wide','corner',undefined].includes(x.kind)))
         assert(apps.some(a=>a.playerId===ev.playerId&&a.on<=ev.minute&&(a.off??Infinity)>ev.minute))
       assert.deepEqual(m.cards,f.players.cards)
       assert.deepEqual(goals.map(g=>[g.scorerId,g.assistId]),f.players.goals.filter(g=>g.teamId===id).map(g=>[g.scorerId,g.assistId]))
     }else{
       assert(stats.teamOnly&&!stats.lineups&&!m.sheets)
       assert(events.every(x=>!x.player&&!x.playerId))
       assert(m.shootout?.every(k=>!k.taker&&!k.keeper)??true)
       const cards=teamDiscipline(state.seed,[e.competition,e.season,f.id].join('/'),id)
       assert.equal(cardPoints(m.cards,id),cards.yellow+3*cards.red)
     }
   }
   for(const k of m.penalties){
     totals[k.outcome]++
     if(k.outcome==='scored')assert(m.goals.some(g=>g.isPenalty&&!g.assistName&&g.minute===k.minute&&g.teamId===k.teamId&&g.scorerId===k.takerId))
   }
   if(f.score.kicks){
     const sums=[0,0],kicks=m.shootout
     assert(kicks?.length)
     for(const [i,k] of kicks.entries()){
       const side=Number(k.teamId!==kicks[0].teamId)
       if(f.players){
         const eligible=(id,player)=>stats.lineups[id].some(a=>a.playerId===player&&a.on<=end&&(a.off??Infinity)>end)
         assert(eligible(k.teamId,k.takerId)&&eligible(k.teamId===f.home?f.away:f.home,k.keeperId))
       }
       assert.equal(side,i%2)
       sums[side]+=Number(k.outcome==='scored')
       assert.equal(shootoutFinished(i+1,...sums),i===kicks.length-1)
     }
     assert.deepEqual(kicks[0].teamId===f.home?sums:sums.reverse(),f.score.kicks)
     totals.shootouts++
   }
   totals.reports++;totals.named+=Number(!!f.players);totals.aet+=Number(end===120)
   totals.assists+=m.goals.filter(g=>g.assistId).length
   totals.subs+=stats.incidents.filter(g=>g.kind==='substitution').length
   return m
 }
 for(const start of ['2026-01-01','2026-07-01']){
   const read=path=>JSON.parse(readFileSync('club-data/c0-18/'+path+'.json'))
   const db=new ClubDatabase()
   db.json=async (date,path)=>read(date+'/'+path)
   const codes=['ENG.1','ENG.2','ENG.FA','ENG.EFL']
   const settings=Object.fromEntries(codes.map(c=>[c,c==='ENG.1'?'detailed':'background']))
   const {rosters}=read('slices/'+start+'/ENG.1')
   const opts={...scoring,realRosters:rosters,eloPolicy:'half-year-v6',substitutionPolicy:'starter-first-v1'}
   const packs=await db.load(start,settings)
   const initial=create(packs,seed,settings,opts)
   const league=current(initial,'ENG.1')
   const f=competitionProgress(league).ready[0]
   const historic=league.fixtures.find(x=>x.source==='historical')
   if(historic){
     assert.equal(clubMatchReport({...historic,source:'edited'},league,initial),undefined)
     audit(historic,league,initial)
   }
   const command={type:'simulate',competition:'ENG.1',match:f.id}
   const played=apply(initial,command),edition=current(played,'ENG.1')
   const fixture=edition.fixtures.find(x=>x.id===f.id)
   const original=audit(fixture,edition,played)
   assert(fixture.players)
   for(const patch of [{counts:false},{historicalUnknown:true},{source:'historical'},{score:undefined}])
     assert.equal(clubMatchReport({...fixture,...patch},edition,played),undefined)
   const restored=copy(played)
   clubEngine.validate(restored,start,settings)
   const saved=current(restored,'ENG.1')
   assert.deepEqual(copy(original),copy(clubMatchReport(saved.fixtures.find(x=>x.id===f.id),saved,restored)))
   const empty=create(packs,seed,settings,{...opts,realRosters:{[f.home]:rosters[f.home]}})
   const missing=apply(empty,command),unavailable=current(missing,'ENG.1')
   const anonymous=unavailable.fixtures.find(x=>x.id===f.id)
   assert(!anonymous.players)
   assert.deepEqual(anonymous.score,fixture.score)
   audit(anonymous,unavailable,missing)
   const changed=apply(played,{...command,type:'edit',score:{hg:7,ag:1}})
   const edited=current(changed,'ENG.1')
   assert.equal(audit(edited.fixtures.find(x=>x.id===f.id),edited,changed).goals.length,8)
   assert.notDeepEqual(edition.table,edited.table)
   let done=initial
   for(const competition of codes){
     done=apply(done,{type:'simulateCompetition',competition,season:current(done,competition).season})
     const e=current(done,competition)
     for(const game of e.fixtures)audit(game,e,done)
   }
   const cup=current(done,'ENG.FA')
   const game=cup.fixtures.find(g=>g.deciding&&rosters[g.home]&&rosters[g.away]&&!g.firstLeg)
   if(start==='2026-01-01'){
     assert(game)
     const detailed=apply(done,{type:'edit',competition:'ENG.FA',match:game.id,score:{hg:1,ag:1,regulation:[0,0],kicks:[6,5]}},
       {...settings,'ENG.FA':'detailed'})
     const e=current(detailed,'ENG.FA')
     const m=audit(e.fixtures.find(x=>x.id===game.id),e,detailed)
     assert(m.stats.lineups&&m.shootout.length>=12)
   }else{
     const e=current(done,'ENG.EFL')
     const direct=e.fixtures.find(g=>g.directKicks&&g.deciding)
     assert(direct)
     const penalties=apply(done,{type:'edit',competition:e.competition,match:direct.id,score:{hg:0,ag:0,kicks:[4,3]}})
     const updated=current(penalties,e.competition)
     const m=audit(updated.fixtures.find(x=>x.id===direct.id),updated,penalties)
     assert(!m.wentToExtraTime&&m.shootout.length>=7)
   }
   const playoffs=current(done,'ENG.2')
   const second=playoffs.fixtures.find(x=>x.firstLeg&&x.winner)
   assert(second)
   const leg=playoffs.fixtures.find(x=>x.id===second.firstLeg)
   const score={hg:leg.score.hg+1,ag:leg.score.ag+1,regulation:[leg.score.hg,leg.score.ag],kicks:[3,5]}
   const result=apply(done,{type:'edit',competition:'ENG.2',match:second.id,score})
   const tie=current(result,'ENG.2')
   const updated=tie.fixtures.find(x=>x.id===second.id)
   assert.equal(updated.winner,second.away)
   audit(updated,tie,result)
   const corrected=apply(result,{type:'edit',competition:'ENG.2',match:leg.id,score:{hg:leg.score.hg+1,ag:leg.score.ag}})
   const after=current(corrected,'ENG.2')
   const resolved=after.fixtures.find(x=>x.id===second.id)
   assert(!resolved.score.regulation&&!resolved.score.kicks)
   audit(resolved,after,corrected)
   clubEngine.validate(copy(corrected),start,settings)
   // A dated XI can only be used by one side. Both clubs sharing all IDs must fail closed.
   const oneRoster={[f.home]:rosters[f.home],[f.away]:rosters[f.home]}
   assert(!playMatch(f,league.clubs,seed,f.id,{realRosters:oneRoster},true).players)
 }
 const start='2026-07-01',codes=['UEFA.cl','UEFA.el','UEFA.co','ENG.1','ENG.2','SWE.1']
 const read=file=>JSON.parse(readFileSync('club-data/c0-18/'+start+'/'+file+'.json'))
 const settings=Object.fromEntries(codes.map(c=>[c,'background']))
 const linked=create(codes.map(c=>read('core/'+c)),1701,settings,{...scoring,reserve:read('reserve').clubs})
 const uefa=apply(linked,{type:'simulateUefa',competition:'UEFA.co',season:current(linked,'UEFA.co').season})
 for(const code of codes.slice(0,3)){
   const e=current(uefa,code)
   assert(e.complete&&e.fixtures.some(x=>x.firstLeg))
   for(const f of e.fixtures)audit(f,e,uefa)
 }
 assert(Object.values(totals).every(n=>n>0))
 console.log('PASS',totals)
}finally{await server.close()}
