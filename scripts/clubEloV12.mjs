import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
const original=globalThis.fetch
try{
 const {create,apply}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {ClubDatabase}=await server.ssrLoadModule('/src/club/database.ts')
 const {calibratedRating,calibratedClub,snapshotRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
 const {settleRatings,ratingExpectation}=await server.ssrLoadModule('/src/engine/club/seasonalElo.ts')
 const saves=await server.ssrLoadModule('/src/club/saves.ts')
 const read=p=>JSON.parse(readFileSync(p)),path='src/engine/club/eloSnapshotsV12.json',rows=read(path),audit=read('research/elo161/v12-audit.json'),input=read('research/elo161/v12-reviewed-input.json'),base=read('src/engine/club/eloSnapshotsV10.json'),v8=read('src/engine/club/eloRatingsV8.json')
 const old='half-year-v11',next='half-year-v12'
 assert.equal(saves.currentEloPolicy,'half-year-v14');assert(saves.playableClubSave({eloPolicy:old}));assert(saves.playableClubSave({eloPolicy:next}))
 assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),audit.overlay_sha256)
 assert.equal(Object.keys(rows).length,1301);assert.equal(Object.keys(base).length,16049)
 const dates=['2025-07-01','2026-01-01','2026-07-01','2027-01-01'],counts=[0,0,0,0]
 for(const [id,r] of Object.entries(rows)){assert(id in base);assert(!(id in v8));assert.deepEqual(r,input.reviewed[id].after)}
 for(const id of Object.keys(base))for(const [j,date] of dates.entries()){
   const get=p=>j===0||j===3?snapshotRating(id,date,p):calibratedRating(id,date,p)
   const prior=get(old),proposed=get(next)
   assert.equal(proposed,rows[id]?.[j]??prior,id+' '+date)
   assert.equal(prior===undefined,proposed===undefined)
   if(prior!==proposed)counts[j]++
 }
 assert.deepEqual(counts,audit.changed_per_date)
 const median=xs=>{xs.sort((a,b)=>a-b);const i=Math.floor(xs.length/2);return xs.length%2?xs[i]:(xs[i-1]+xs[i])/2}
 const group=g=>Object.keys(input.reviewed).filter(i=>input.reviewed[i].group===g).map(i=>calibratedRating(i,dates[2],next)).filter(v=>v!==undefined)
 assert.equal(median(group('ASA / Unknown')),690)
 assert.equal(median(group('GUM / gum_haya')),800)
 assert.equal(median(group('GUM / gum_lagu')),650)
 assert.equal(median(group('MAC / mac_elite')),925)
 assert.equal(median(group('MAC / mac_second')),775)
 assert.equal(median(group('COL / conmebol_col3')),1100)
 assert(ratingExpectation(690,1090,0)<.1 && Math.abs(ratingExpectation(690,1090,0)-1/11)<1e-10)
 // Dated observations retain their priority even for a reviewed prior ID.
 const probe=Object.keys(rows).find(i=>rows[i][2]!=null)
 const observed={id:probe,name:'Probe',association:'GUM',elo:1550,eloDate:dates[2],expansionPrior:'peer-v1'}
 assert.deepEqual(calibratedClub(observed,dates[2],next),calibratedClub(observed,dates[2],old))
 // Exercise a real playable field with revised ratings and historical settlement.
 globalThis.fetch=async url=>new Response(await readFile('club-data/'+String(url).split('/clubs/')[1].replace(/catalogue\/(20\d\d-\d\d-\d\d)\.json$/,'$1/index.json')),{headers:{'Content-Type':'application/json'}})
 const code='CAN.1',settings={[code]:'background'},db=new ClubDatabase()
 const options={eloPolicy:next,domesticPolicy:'selective-v9'}
 let jul
 for(const [j,date] of [[1,dates[1]],[2,dates[2]]]){
  const p=(await db.load(date,settings)).find(p=>p.competition===code)
  assert(p);if(j===2)jul=p
  const s=create([p],42,settings,options),legacy=create([p],42,settings,{...options,eloPolicy:old})
  const ids=Object.keys(p.clubs).filter(i=>rows[i]?.[j]!=null)
  assert(ids.length>=6)
  for(const id of ids){
   assert.equal(s.ratingHistory[0].changes[id].before,rows[id][j])
   assert.equal(legacy.ratingHistory[0].changes[id].before,input.reviewed[id].before[j])
  }
  assert.equal(s.options.chaos,25)
  assert.deepEqual(settleRatings(s),s.ratingHistory)
 }
 const opening=create([jul],42,settings,{...options,historicalCutoff:dates[3],resultPolicy:'europe-v7'})
 const end=apply(opening,{type:'advance',through:dates[3]})
 assert.equal(end.ratingHistory.at(-1).date,dates[3])
 for(const [i,c] of Object.entries(end.ratingHistory.at(-1).changes)){
  const rating=snapshotRating(i,dates[3],next)
  if(rating!==undefined)assert.equal(c.after,rating)
 }
 assert.deepEqual(settleRatings(end),end.ratingHistory)
 const normal=apply(create([jul],42,settings,options),{type:'advance',through:dates[3]})
 assert(Object.entries(normal.ratingHistory.at(-1).changes).some(([i,c])=>rows[i]?.[3]!=null&&c.played>0&&c.after!==rows[i][3]))
 assert.deepEqual(settleRatings(normal),normal.ratingHistory)
 console.log('PASS 16,049 registry IDs, 1,301 cross-league prior revisions, protected locks/observations, corrected group medians, real Canadian field, historical vs ordinary settlement, deterministic replay')
}finally{globalThis.fetch=original;await server.close()}
