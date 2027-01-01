import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
try{
 const {create,apply,clubEngine}=await server.ssrLoadModule('/src/engine/club/index.ts')
 const {validatePack}=await server.ssrLoadModule('/src/club/database.ts')
 const {calibratedRating,snapshotRating}=await server.ssrLoadModule('/src/engine/club/eloCalibration.ts')
 const {settleRatings}=await server.ssrLoadModule('/src/engine/club/seasonalElo.ts')
 const path='src/engine/club/eloSnapshotsV10.json',bytes=readFileSync(path), rows=JSON.parse(bytes)
 const audit=JSON.parse(readFileSync('research/elo161/agent-c-audit.json'))
 assert.equal(createHash('sha256').update(bytes).digest('hex'),audit.snapshot_sha256)
 assert.equal(Object.keys(rows).length,16049)
 const old='half-year-v9',next='half-year-v10'
 for(const [id,v] of Object.entries(rows)){
   for(const date of ['2026-01-01','2026-07-01'])assert.equal(calibratedRating(id,date,next),calibratedRating(id,date,old))
   for(const [i,date] of ['2025-07-01','2027-01-01'].entries())assert.equal(snapshotRating(id,date),v[i]??undefined)
 }
 const code='ENG.1', settings={[code]:'background'},load=start=>validatePack(JSON.parse(readFileSync(`club-data/c0-18/${start}/core/${code}.json`)),start,code)
 const jan=load('2026-01-01'),jul=load('2026-07-01'),id=Object.keys(jul.clubs).find(i=>rows[i]?.[1]!=null)
 const early=create([jan],42,settings,{eloPolicy:next,domesticPolicy:'selective-v9',historicalCutoff:'2025-07-01',resultPolicy:'europe-v7'})
 assert.equal(early.date,'2025-07-01');assert.equal(early.ratingHistory[0].date,early.date)
 for(const [i,c] of Object.entries(early.ratingHistory[0].changes))if(rows[i]?.[0]!=null)assert.equal(c.after,rows[i][0])
 const earlyEnd=apply(early,{type:'advance',through:'2026-01-01'});assert.equal(earlyEnd.ratingHistory.length,2);assert.deepEqual(settleRatings(earlyEnd),earlyEnd.ratingHistory)
 const opts={eloPolicy:next,domesticPolicy:'selective-v9',historicalCutoff:'2027-01-01',resultPolicy:'europe-v7'}
 const opening=create([jul],42,settings,opts),end=apply(opening,{type:'advance',through:'2027-01-01'})
 assert.equal(end.ratingHistory.at(-1).date,'2027-01-01')
 for(const [i,c] of Object.entries(end.ratingHistory.at(-1).changes))if(rows[i]?.[1]!=null)assert.equal(c.after,rows[i][1])
 assert.deepEqual(settleRatings(end),end.ratingHistory)
 const direct=create([jul],42,settings,{eloPolicy:next,domesticPolicy:'selective-v9'}),sim=apply(direct,{type:'advance',through:'2027-01-01'})
 assert.notEqual(sim.ratingHistory.at(-1).changes[id].after,rows[id][1],'ordinary simulated timelines must not adopt the historical snapshot')
 const legacy=create([jul],42,settings,{eloPolicy:old,domesticPolicy:'selective-v9'});assert.deepEqual(legacy.ratingHistory,direct.ratingHistory)
 assert.deepEqual(settleRatings(sim),sim.ratingHistory)
 console.log('PASS 16,049 snapshot IDs, untouched 2026 anchors, early opening/settlement, direct 2027 snapshot, ordinary simulated timeline isolation, deterministic replay')
}finally{await server.close()}
