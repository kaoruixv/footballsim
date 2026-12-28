import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const mode=process.argv[2]??'legacy', experimental=mode==='experimental'
assert(['legacy','experimental'].includes(mode))
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
try{
  const {advanceCombinedNational}=await load('engine/combinedNational')
  const {validateTimeline}=await load('save/validate')
  const {createCustomYearState}=await load('engine/worldBuilder')
  const {startTimeline}=await load('engine/simulationContext')
  const {getAllTournamentMatches}=await load('engine/simulator')
  const {ClubDatabase}=await load('club/database')
  const saves=await load('club/saves')
  const start='2026-07-01',end='2028-07-01',seed=1506
  // Use an entirely fictional future calendar, not blocked historical editions.
  const nationalStart='2032-01-01',nationalEnd='2033-01-01'
  const original={world:startTimeline(()=>createCustomYearState(2032),seed),qualificationDrawPolicy:'seeded-v1'}
  if(experimental)original.world.settings={...original.world.settings,matchDynamics:'shared-v1'}
  const settings={'ENG.1':'background','ENG.2':'background'}
  const db=new ClubDatabase();db.json=async (date,path)=>JSON.parse(readFileSync('club-data/c0-18/'+date+'/'+path+'.json'))
  const packs=await db.load(start,settings)
  const preview=saves.create('Match policy bench',start,packs,settings,seed,saves.currentEloPolicy,undefined,undefined,experimental)
  const club=saves.change(preview,{type:'begin',realRosters:{}})
  const nationalCount=state=>[...state.world.tournaments,...state.world.ongoingTournaments??[]].flatMap(getAllTournamentMatches).filter(m=>m.played&&!m.awardedScore).length
  const clubCount=state=>state.snapshot.simulation.state.editions.flatMap(e=>e.fixtures).filter(f=>f.score&&f.source!=='historical').length
  const results=[]
  for(let i=0;i<3;i++){
    global.gc?.()
    const nationalInput=structuredClone(original), clubInput=structuredClone(club)
    const t=performance.now()
    const national=advanceCombinedNational(nationalInput,nationalStart,nationalEnd,true)
    const nationalMs=Math.round(performance.now()-t)
    const startClub=performance.now()
    const next=saves.change(clubInput,{type:'advance',through:'2028-06-30'})
    const clubMs=Math.round(performance.now()-startClub)
    const nationalHash=hash(national.world),clubHash=hash(next.snapshot.simulation.state)
    validateTimeline(national.world);saves.validate(next)
    if(results.length){assert.equal(results[0].nationalHash,nationalHash);assert.equal(results[0].clubHash,clubHash)}
    const nationalFixtures=nationalCount(national)-nationalCount(original),clubFixtures=clubCount(next)-clubCount(club)
    assert(nationalFixtures>0&&clubFixtures>0)
    results.push({nationalMs,clubMs,nationalFixtures,clubFixtures,nationalHash,clubHash})
  }
  console.log(JSON.stringify({mode,start,end,nationalStart,nationalEnd,results,peakRSS:process.resourceUsage().maxRSS}))
} finally {await server.close()}
