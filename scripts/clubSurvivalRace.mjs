import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {readFileSync} from 'node:fs'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,ws:false,hmr:false},appType:'custom'})
try{
  const load=n=>server.ssrLoadModule('/src/engine/club/'+n+'.ts')
  const {survivalLedger,survivalBoost}=await load('survival')
  const {create,apply,current,clubEngine}=await load('index')
  const {currentScoringPolicy,experimentalScoringPolicy}=await load('match')
  const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
  const start='2026-07-01',season='2026-27',code='ENG.1'
  const db=new ClubDatabase(); db.json=async(date,path)=>JSON.parse(readFileSync('club-data/c0-18/'+date+'/'+path+'.json'))
  const settings={'ENG.1':'detailed','ENG.2':'background'}
  const packs=await db.load(start,settings)
  const options={scoringPolicy:currentScoringPolicy,eloPolicy:'half-year-v9',domesticPolicy:'selective-v9',survivalPolicy:'survival-race-v1'}
  const initial=create(packs,1404,settings,options)
  const e=current(initial,code),key=f=>code+'/'+season+'/'+f.id
  const ids=e.table.map(r=>r.club),top=ids[0],bottom=ids.at(-1)
  const ordered=[...e.fixtures].sort((a,b)=>a.date.localeCompare(b.date))
  // Manufacture a deterministic test-only table, never write invented history into packs.
  // All teams except the runaway leader and doomed bottom share points.
  const score=(_k,f)=>f.home===top||f.away===bottom?{hg:1,ag:0}:f.away===top||f.home===bottom?{hg:0,ag:1}:{hg:0,ag:0}
  const ledger=survivalLedger(initial,[e],score)
  assert.equal(ledger(ordered[0],key(ordered[0])),undefined)
  const final=ordered.filter(f=>f.date===ordered.at(-1).date)
  assert(final.some(f=>ledger(f,key(f))?.some(Boolean)),'survival boost never triggered')
  for(const f of final){
    const boost=ledger(f,key(f))??[0,0]
    if(f.home===top||f.home===bottom)assert.equal(boost[0],0)
    if(f.away===top||f.away===bottom)assert.equal(boost[1],0)
  }
  const f=final.find(f=>ledger(f,key(f))?.some(Boolean))
  assert.equal(ledger({...f,stage:'cup'},key(f)),undefined)
  const hidden=survivalLedger({...initial,kickoffWindows:[{date:start,matches:[key(f)]}]},[e],score,new Map([[key(f),0]]))
  assert.equal(hidden(f,key(f)),undefined,'future results leaked into early kickoff')
  const {playMatch}=await load('match')
  for(const scoringPolicy of [currentScoringPolicy,experimentalScoringPolicy]){
    const opts={...options,scoringPolicy},prep={teams:{},forms:{},day:0,morale:[0,0],teamOnly:true}
    const base=playMatch(f,e.clubs,1404,key(f),opts,true,undefined,undefined,prep)
    const boosted=playMatch(f,e.clubs,1404,key(f),opts,true,undefined,undefined,{...prep,survival:[survivalBoost,0]})
    assert.deepEqual(boosted.kickoff.survival,[survivalBoost,0]);assert(boosted.kickoff.rates[0]>base.kickoff.rates[0])
  }
  const advance=(s,through)=>apply(s,{type:'advance',through})
  const late=advance(initial,'2027-05-18')
  const games=current(late,code).fixtures.filter(g=>g.kickoff?.survival)
  assert(games.length,'real league replay did not produce survival motivation')
  clubEngine.validate(JSON.parse(JSON.stringify(late)),start,settings)
  const telemetry=await load('replayTelemetry')
  telemetry.setReplayTelemetryEnabled(true);telemetry.clearReplayTelemetry()
  const survivor=games.at(-1)
  const corrected=apply(late,{type:'edit',competition:code,season,match:survivor.id,score:{hg:survivor.score.hg+1,ag:survivor.score.ag}})
  assert.equal(telemetry.getReplayTelemetry().at(-1)?.mode,'full-project','Late survival updates must use dependency-aware replay')
  clubEngine.validate(JSON.parse(JSON.stringify(corrected)),start,settings)
  telemetry.setReplayTelemetryEnabled(false)
  const before=advance(initial,'2027-05-01')
  const next=current(before,code).fixtures.find(g=>!g.score&&!g.historicalUnknown&&g.date>=before.date)
  assert(next)
  const manual=apply(before,{type:'simulate',competition:code,match:next.id})
  clubEngine.validate(JSON.parse(JSON.stringify(manual)),start,settings)
  const early=apply(initial,{type:'simulate',competition:code,match:f.id})
  const earlyLater=advance(early,'2027-05-18')
  assert.equal(current(earlyLater,code).fixtures.find(g=>g.id===f.id).kickoff?.survival,undefined)
  clubEngine.validate(JSON.parse(JSON.stringify(earlyLater)),start,settings)
  console.log('PASS survival race gates, no future leakage, both scoring models, actual England replay:',games.length,'boosted fixtures')
}finally{await server.close()}
